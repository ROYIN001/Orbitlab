"""Claim 5, many digits, at exactly the doubles of c5_cases.json: relativeKepler (exact), the eccentric matrix applied,
the Clohessy-Wiltshire matrix (n = the target's mean motion) applied -> $P3_OUT/c5_ref.json (40 digits)."""
import json, os
from multiprocessing import Pool
from relmp import *
OUT = os.environ['P3_OUT']
def one(c):
    mu = mpf(c['mu']); r0 = [mpf(x) for x in c['t'][:3]]; v0 = [mpf(x) for x in c['t'][3:]]; dt = mpf(c['dt']); rel = [mpf(x) for x in c['rel']]
    t1 = step(mu, r0, v0, dt)
    ex = relative_kepler(mu, r0, v0, rel, dt, t1)
    y = apply(ya(mu, r0, v0, t1[0], t1[1], dt), rel)
    cwv = apply(cw(mean_motion(mu, r0, v0), dt), rel)
    f = lambda v: [mp.nstr(x, 40) for x in v]
    return {'exact': f(ex), 'ya': f(y), 'cw': f(cwv)}
if __name__ == '__main__':
    cases = json.load(open(os.path.join(OUT, 'c5_cases.json')))
    with Pool(4) as pool:
        out = {'table': pool.map(one, cases['table'], chunksize=8), 'noise': pool.map(one, cases['noise'], chunksize=32)}
    json.dump(out, open(os.path.join(OUT, 'c5_ref.json'), 'w'))
    print('done:', len(out['table']), len(out['noise']))
