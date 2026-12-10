"""mpmath catalogue: for every problem, every way, N = 0..3, both branches,
with the Kepler-step residual of each answer.  -> mp_catalogue.json"""
import json, sys, time
from multiprocessing import Pool
from mpmath import mp, mpf
import mp_lambert as L
from common import kepler_residual, S

def do(p):
    exact = p['way'] in ('hz+', 'hz-')
    ways = ('hz+', 'hz-') if exact else ('short', 'long')
    slots = [(0, None)] if p['group'] == 'audit' else [(0, None)] + [(N, b) for N in (1, 2, 3) for b in ('left', 'right')]
    out = {}
    for way in ways:
        for N, br in slots:
            kw = dict(normal=[0, 0, 1 if way == 'hz+' else -1]) if exact else dict(long_way=(way == 'long'))
            s = L.solve(p['mu'], p['r1'], p['r2'], p['dt'], N, br, **kw)
            e = dict(status=s['status'], reason=s.get('reason'), degenerate=s.get('degenerate'))
            for k in ('lam', 'T', 'x', 'a', 'e', 'rp', 'min_radius_on_arc', 'x_min', 'T_min', 'dt_min'):
                if s.get(k) is not None:
                    e[k] = S(s[k], 40)
            if 'passes_periapsis' in s:
                e['passes_periapsis'] = s['passes_periapsis']
            if s['status'] == 'ok':
                e['v1'] = [S(q) for q in s['v1']]; e['v2'] = [S(q) for q in s['v2']]
                try:
                    # residual of the stored 50-digit answer, not of the internal 150-digit one
                    dr, dv = kepler_residual(p['mu'], p['r1'], e['v1'], p['dt'], p['r2'], e['v2'])
                    e['kepler_dr_m'] = S(dr, 5); e['kepler_dv_ms'] = S(dv, 5)
                except Exception as ex:
                    e['kepler_error'] = repr(ex)
            out['%s|%d|%s' % (way, N, br)] = e
    return p['id'], out

if __name__ == '__main__':
    problems = json.load(open('cases.json'))
    t0 = time.time()
    with Pool(8) as pool:
        res = dict(pool.map(do, problems, chunksize=2))
    json.dump(res, open('mp_catalogue.json', 'w'), indent=1)
    print('done', len(res), 'problems in %.0f s' % (time.time() - t0))
