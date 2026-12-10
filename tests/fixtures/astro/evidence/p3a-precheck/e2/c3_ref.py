"""The many-digit matrices for the claim-3 grid, evaluated at exactly the doubles of c3_cases.json (closed forms proved
by c1_cw.py and c2_ya.py, exact Kepler step for the target) -> $P3_OUT/c3_ref.json (40 significant digits as strings)."""
import json, os
from multiprocessing import Pool
from relmp import *
OUT = os.environ['P3_OUT']
def s40(x): return mp.nstr(x, 40)
def one(c):
    mu = mpf(c['mu']); r0 = [mpf(x) for x in c['rv'][:3]]; v0 = [mpf(x) for x in c['rv'][3:]]; dt = mpf(c['dt'])
    r1, v1 = step(mu, r0, v0, dt)
    M = ya(mu, r0, v0, r1, v1, dt)
    n = mean_motion(mu, r0, v0)
    h = norm(cross(r0, v0))
    return {'M': [s40(M[i][j]) for i in range(6) for j in range(6)], 'n': s40(n), 't1': [s40(x) for x in r1+v1],
            'om0': s40(h/dot(r0, r0)), 'om1': s40(h/dot(r1, r1))}
if __name__ == '__main__':
    cases = json.load(open(os.path.join(OUT, 'c3_cases.json')))
    with Pool(4) as pool:
        yr = pool.map(one, cases['ya'], chunksize=16)
    cr = []
    for c in cases['cw']:
        M = cw(mpf(c['n']), mpf(c['dt']))
        cr.append({'M': [s40(M[i][j]) for i in range(6) for j in range(6)]})
    json.dump({'ya': yr, 'cw': cr}, open(os.path.join(OUT, 'c3_ref.json'), 'w'))
    print('reference matrices written:', len(yr), len(cr))
