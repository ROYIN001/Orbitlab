"""Runs the double solver (dlambert.py) on every slot, in every configuration and every wrong variant, and measures
each answer against the many-digit catalogue -> $P3_OUT/meas.json  (read by the claim*.py and variants.py scripts).

Slots: the catalogue's 596 (each problem's own way) + E-1's extra slots (helio: 42, tmin-ulp: 230) + E-1's sample (2220).
Per slot and configuration:
  st, tmin           status and minimumTime of the double solver;  tmin_rel = tmin / many-digit minimum time - 1
  x                  its x;  dx = x - many-digit x
  dv1, dv2           |v - many-digit v|, m/s;  dv1_out, dv2_out the part along the orbit normal r1 x v1 (many-digit)
  c_dr               (c) its v1 flown by the many-digit Kepler step: |r(dt) - r2|, m
  c_dv               the same flight: |v(dt) - the solver's own v2|, m/s
  d_dr, d_dv         (d) the same two, flown by the base's keplerUniversal in doubles (Node)
  kep_dr, kep_dv     keplerUniversal's own error on that flight: against the many-digit step from the same doubles
Configurations: finder householder|bisect, cross plain|exact.  Variants: see dlambert.py.
"""
import json, math, os, subprocess, sys, time
from multiprocessing import Pool
from e1common import OUT, load, asked_slots, norm, sub
from mpmath import mp, mpf
import mp_kepler as K
import dlambert as D

HERE = os.path.dirname(os.path.abspath(__file__))
CONFIGS = [('hh-plain', dict(finder='householder', cross='plain')), ('bis-plain', dict(finder='bisect', cross='plain')),
           ('hh-exact', dict(finder='householder', cross='exact')), ('bis-exact', dict(finder='bisect', cross='exact'))]
VARIANTS = ['swap_branch', 'ignore_way', 'fixed_mu', 'flip_vr2', 'tmin_prev', 'zero_rev']


def slots_all():
    from e1common import all_slots
    return all_slots()


def _mpn(v):
    return mp.sqrt(sum(q * q for q in v))


def one(job):
    p, N, br, key, e, kw = job
    rec = dict(pid=p['id'], key=key, group=p['group'], N=N, br=br, ref=e['status'], deg=e.get('degenerate'),
               exact180=p['way'] not in ('short', 'long'))
    if 'dt_min' in e:
        rec['tmin_ref'] = float(mpf(e['dt_min']))
    if rec['exact180']:
        rec['st'] = 'n/a (no way to ask: exactly opposite)'
        # asked as 'short' the interface must say no-unique-plane
        a = D.lambert(p['r1'], p['r2'], p['dt'], p['mu'], 'short', N, br or 'left', **kw)
        rec['st_short'] = a['status']
        return rec
    a = D.lambert(p['r1'], p['r2'], p['dt'], p['mu'], p['way'], N, br or 'left', **kw)
    rec['st'] = a['status']; rec['tmin'] = a['minimumTime']
    if 'dt_min' in e and math.isfinite(a['minimumTime']):
        with mp.workdps(60):
            rec['tmin_rel'] = float(mpf(a['minimumTime']) / mpf(e['dt_min']) - 1)
    if a['status'] != 'ok':
        return rec
    rec['x'] = a['x']; rec['v1'] = a['v1']; rec['v2'] = a['v2']
    with mp.workdps(150):
        r1m = [mpf(q) for q in p['r1']]; r2m = [mpf(q) for q in p['r2']]
        r, v = K.kepler_step(p['mu'], r1m, a['v1'], p['dt'], raw=True)
        rec['c_dr'] = float(_mpn([r[i] - r2m[i] for i in range(3)]))
        rec['c_dv'] = float(_mpn([v[i] - mpf(a['v2'][i]) for i in range(3)]))
        rec['kr'] = [mp.nstr(q, 40) for q in r]; rec['kv'] = [mp.nstr(q, 40) for q in v]
        if e['status'] == 'ok' and e.get('degenerate') not in ('rectilinear', 'rectilinear-through-centre'):
            v1m = [mpf(q) for q in e['v1']]; v2m = [mpf(q) for q in e['v2']]
            h = [r1m[1] * v1m[2] - r1m[2] * v1m[1], r1m[2] * v1m[0] - r1m[0] * v1m[2], r1m[0] * v1m[1] - r1m[1] * v1m[0]]
            hn = _mpn(h); h = [q / hn for q in h]
            d1 = [mpf(a['v1'][i]) - v1m[i] for i in range(3)]; d2 = [mpf(a['v2'][i]) - v2m[i] for i in range(3)]
            rec['dv1'] = float(_mpn(d1)); rec['dv2'] = float(_mpn(d2))
            rec['dv1_out'] = float(abs(sum(d1[i] * h[i] for i in range(3))))
            rec['dv2_out'] = float(abs(sum(d2[i] * h[i] for i in range(3))))
            rec['dx'] = float(mpf(a['x']) - mpf(e['x']))
    return rec


def run(name, kw, pool, S):
    recs = pool.map(one, [(p, N, br, key, e, kw) for p, N, br, key, e in S], chunksize=8)
    jobs = []; idx = []
    for i, (rec, s) in enumerate(zip(recs, S)):
        if rec.get('st') == 'ok':
            jobs.append(dict(r=s[0]['r1'], v=rec['v1'], dt=s[0]['dt'], mu=s[0]['mu'])); idx.append(i)
    fin = os.path.join(OUT, 'kin-%s.json' % name); fout = os.path.join(OUT, 'kout-%s.json' % name)
    json.dump(jobs, open(fin, 'w'))
    subprocess.run(['node', os.path.join(HERE, 'kepler_node.mjs'), fin, fout], check=True)
    ko = json.load(open(fout))
    for i, k in zip(idx, ko):
        rec = recs[i]; p = S[i][0]
        if k['r'][0] is None or k['v'][0] is None:
            rec['d_dr'] = rec['d_dv'] = rec['kep_dr'] = rec['kep_dv'] = float('nan')
        else:
            rec['d_dr'] = norm(sub(k['r'], p['r2'])); rec['d_dv'] = norm(sub(k['v'], rec['v2']))
            with mp.workdps(60):
                rec['kep_dr'] = float(_mpn([mpf(k['r'][j]) - mpf(rec['kr'][j]) for j in range(3)]))
                rec['kep_dv'] = float(_mpn([mpf(k['v'][j]) - mpf(rec['kv'][j]) for j in range(3)]))
            rec['d_r'] = k['r']; rec['d_v'] = k['v']
        del rec['kr'], rec['kv']
    for rec in recs:
        rec.pop('kr', None); rec.pop('kv', None)
    return recs


if __name__ == '__main__':
    S = slots_all()
    t0 = time.time()
    out = {}
    with Pool(4) as pool:
        for name, kw in CONFIGS:
            out[name] = run(name, kw, pool, S)
        for v in VARIANTS:
            out['W-' + v] = run('W-' + v, dict(variant=v), pool, S)
    json.dump(out, open(os.path.join(OUT, 'meas.json'), 'w'))
    from collections import Counter
    print('%d slots, %d runs, %.0f s' % (len(S), len(out), time.time() - t0))
    for name, recs in out.items():
        c = Counter((r['ref'] if not r['deg'] or 'rect' not in r['deg'] else 'rectilinear', r['st'][:20]) for r in recs)
        print(name, ' '.join('%s->%s:%d' % (k[0], k[1], v) for k, v in sorted(c.items())))
