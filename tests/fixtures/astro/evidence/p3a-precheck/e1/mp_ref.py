"""Reference data per slot that has a many-digit answer (mpmath, 150 working digits) -> $P3_OUT/ref.json

For the catalogue's 430 answered slots (each problem's own way), E-1's extra slots (helio, tmin-ulp) and E-1's sample:
  floor_dr   (a) the many-digit v1 rounded to the nearest doubles, flown by the many-digit Kepler step: |r(dt) - r2|, m
  floor_dv       the same flight: |v(dt) - v2 many-digit|, m/s
  move_dr    (b) worst of the six flights with one component of the rounded v1 moved to the next double up or down
  phi        the 6x6 state transition matrix d(r2, v2)/d(r1, v1) by central many-digit differences (step 1e-40 relative)
  sens       (e) largest singular value of d r2 / d v1, s;  sens_min the smallest
  k1_r2 = |d v1/d r2| = 1/sens_min (1/s); k1_r1 = |d v1/d r1|; k1_t = |d v1/d dt| (m/s^2)
  k2_r2, k2_r1, k2_t the same for v2
  inv_rv     (d r2/d v1)^-1, many-digit, as doubles
All norms are 2-norms.  Deterministic; no random numbers.
"""
import json, math, os, sys, time
from multiprocessing import Pool
from e1common import OUT, load, asked_slots
from mpmath import mp, mpf
import mp_kepler as K

WORK = 150


def _n(v):
    return mp.sqrt(sum(q * q for q in v))


def _snorm(M):
    return max(mp.svd_r(M, compute_uv=False))


def record(job):
    pid, key, group, mu, r1, r2, dt, v1s, v2s = job
    with mp.workdps(WORK):
        r1m = [mpf(q) for q in r1]; r2m = [mpf(q) for q in r2]
        v1m = [mpf(q) for q in v1s]; v2m = [mpf(q) for q in v2s]
        v1r = [float(q) for q in v1m]
        assert all(abs(mpf(v1r[i]) - v1m[i]) <= mpf(math.ulp(v1r[i])) / 2 for i in range(3))
        r, v = K.kepler_step(mu, r1m, v1r, dt, raw=True)
        floor_dr = _n([r[i] - r2m[i] for i in range(3)])
        floor_dv = _n([v[i] - v2m[i] for i in range(3)])
        move = mpf(0)
        for i in range(3):
            for up in (math.inf, -math.inf):
                w = list(v1r); w[i] = math.nextafter(w[i], up)
                rr, _ = K.kepler_step(mu, r1m, w, dt, raw=True)
                move = max(move, _n([rr[j] - r2m[j] for j in range(3)]))
        R1 = _n(r1m); V1 = _n(v1m); R2 = _n(r2m)
        hr = R1 * mpf(10) ** -40; hv = V1 * mpf(10) ** -40
        phi = mp.zeros(6, 6)
        for j in range(6):
            a = list(r1m); b = list(v1m); c = list(r1m); d = list(v1m)
            if j < 3:
                a[j] += hr; c[j] -= hr; h = hr
            else:
                b[j - 3] += hv; d[j - 3] -= hv; h = hv
            rp, vp = K.kepler_step(mu, a, b, dt, raw=True)
            rm, vm = K.kepler_step(mu, c, d, dt, raw=True)
            for i in range(3):
                phi[i, j] = (rp[i] - rm[i]) / (2 * h)
                phi[i + 3, j] = (vp[i] - vm[i]) / (2 * h)
        Prr = phi[0:3, 0:3]; Prv = phi[0:3, 3:6]; Pvr = phi[3:6, 0:3]; Pvv = phi[3:6, 3:6]
        sv = mp.svd_r(Prv, compute_uv=False)
        sens = max(sv); smin = min(sv)
        inv = mp.inverse(Prv)
        v2c = mp.matrix(v2m)
        a2 = mp.matrix([-mpf(mu) * q / R2 ** 3 for q in r2m])
        k1_r1 = _snorm(inv * Prr)
        k1_t = mp.norm(inv * v2c)
        B = Pvv * inv
        k2_r2 = _snorm(B)
        k2_r1 = _snorm(Pvr - B * Prr)
        k2_t = mp.norm(a2 - B * v2c)
        # symplectic check of the differenced matrix: Prr^T Pvv - Pvr^T Prv = I
        sym = mp.norm(Prr.T * Pvv - Pvr.T * Prv - mp.eye(3), 'inf')
        rec = dict(pid=pid, key=key, group=group, floor_dr=float(floor_dr), floor_dv=float(floor_dv), move_dr=float(move),
                   sens=float(sens), sens_min=float(smin), k1_r2=float(1 / smin), k1_r1=float(k1_r1), k1_t=float(k1_t),
                   k2_r2=float(k2_r2), k2_r1=float(k2_r1), k2_t=float(k2_t),
                   phi=[[float(phi[i, j]) for j in range(6)] for i in range(6)],
                   inv_rv=[[float(inv[i, j]) for j in range(3)] for i in range(3)],
                   V1=float(V1), V2=float(_n(v2m)), R1=float(R1), R2=float(R2), sym=float(sym))
    return rec


if __name__ == '__main__':
    from e1common import all_sets
    jobs = []; counts = []
    for name, P, C in all_sets():
        n0 = len(jobs)
        for p, N, br, key, e in asked_slots(P, C):
            if e['status'] == 'ok' and e.get('degenerate') not in ('rectilinear', 'rectilinear-through-centre'):
                jobs.append((p['id'], key, p['group'], p['mu'], p['r1'], p['r2'], p['dt'], e['v1'], e['v2']))
        counts.append('%d %s slots' % (len(jobs) - n0, name))
    t0 = time.time()
    with Pool(4) as pool:
        recs = pool.map(record, jobs, chunksize=4)
    json.dump({'%s|%s' % (r['pid'], r['key']): r for r in recs}, open(os.path.join(OUT, 'ref.json'), 'w'))
    print(' + '.join(counts), 'in %.0f s' % (time.time() - t0))
    print('worst symplectic defect of a differenced matrix (inf-norm of Prr^T Pvv - Pvr^T Prv - I): %.2e' % max(r['sym'] for r in recs))
    print('largest sens %.3e s, smallest sens_min %.3e s' % (max(r['sens'] for r in recs), min(r['sens_min'] for r in recs)))
