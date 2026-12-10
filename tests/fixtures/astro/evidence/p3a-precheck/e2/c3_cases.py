"""Writes the claim-3 grid as doubles to $P3_OUT/c3_cases.json: 33 (family, e) x 5 start anomalies x 10 values of n dt
for the eccentric matrix; 4 circular orbits x 12 values of n dt for cwMatrix.  The doubles ARE the case (the reference
is evaluated at exactly these doubles)."""
import json, os
from relmp import *
import grid
NDT = [1e-6, 1e-4, 1e-2, 0.1, 1.0, 1.5707963267948966, 3.0, 6.283185307179586, 14.5, 31.41592653589793]
OR = grid.orientations()
ya_cases = []
for name, mu, kind, size, es in grid.FAMILIES:
    for e in es:
        a = grid.semi_major(kind, size, e)
        inc, raan, argp = OR[(name, e)]
        n = mp.sqrt(mu/a**3)
        for nu in grid.NUS:
            r0, v0 = elements_to_state(mu, a, e, inc, raan, argp, mp.radians(nu))
            for x in NDT:
                ya_cases.append({'family': name, 'e': e, 'nu': nu, 'ndt': x, 'mu': float(mu),
                                 'rv': [float(c) for c in r0+v0], 'dt': float(x/n)})
cw_cases = []
for name, mu, kind, size, es in grid.FAMILIES:
    n = float(mp.sqrt(mu/mpf(size)**3))
    for x in NDT + [1e-5, 1e-3]:
        cw_cases.append({'family': name, 'mu': float(mu), 'a': size, 'n': n, 'ndt': x, 'dt': x/n})
json.dump({'ya': ya_cases, 'cw': cw_cases}, open(os.path.join(os.environ['P3_OUT'], 'c3_cases.json'), 'w'))
print('eccentric-matrix cases:', len(ya_cases), ' cw cases:', len(cw_cases))
