"""Claim 5 cases as doubles -> $P3_OUT/c5_cases.json: the table (6 targets x 2 start anomalies x 10 relative states x 3
durations) and a noise sample (10 m and 1 km separations in 200 random directions, three targets, three durations).
Orientations and directions: numpy default_rng(20261209) (PCG64)."""
import json, os
import numpy as np
from relmp import *
rng = np.random.default_rng(20261209)
TARGETS = [('perigee 6778 km', 'rp', 6778e3), ('a = 42164 km', 'a', 42164e3)]
ES = ['0', '0.1', '0.728312']
RELS = [('radial 10 m', [10, 0, 0, 0, 0, 0]), ('along-track 10 m', [0, 10, 0, 0, 0, 0]), ('cross-track 10 m', [0, 0, 10, 0, 0, 0]),
        ('radial 1 km', [1e3, 0, 0, 0, 0, 0]), ('along-track 1 km', [0, 1e3, 0, 0, 0, 0]), ('cross-track 1 km', [0, 0, 1e3, 0, 0, 0]),
        ('radial 50 km', [5e4, 0, 0, 0, 0, 0]), ('along-track 50 km', [0, 5e4, 0, 0, 0, 0]), ('cross-track 50 km', [0, 0, 5e4, 0, 0, 0]),
        ('along-track rate 1 m/s', [0, 0, 0, 0, 1, 0])]
REVS = [0.25, 1, 5]
table = []; noise = []
for tname, kind, size in TARGETS:
    for e in ES:
        a = mpf(size)/(1-mpf(e)) if kind == 'rp' else mpf(size)
        inc, raan, argp = [float(x) for x in rng.uniform(0.1, 3.0, 3)]
        P = period(MU_E, a)
        for nu in (0, 135):
            r0, v0 = elements_to_state(MU_E, a, e, inc, raan, argp, mp.radians(nu))
            t = [float(x) for x in r0+v0]
            for rname, rel in RELS:
                for rv in REVS:
                    table.append({'target': tname, 'e': e, 'nu': nu, 'rel_name': rname, 'rel': [float(x) for x in rel], 'rev': rv,
                                  'dt': float(rv*P), 'mu': float(MU_E), 't': t})
        if (tname, e) in (('a = 42164 km', '0'), ('perigee 6778 km', '0'), ('a = 42164 km', '0.728312')):
            r0, v0 = elements_to_state(MU_E, a, e, inc, raan, argp, 0)
            t = [float(x) for x in r0+v0]
            for sep in (10.0, 1000.0):
                for k in range(200):
                    d = rng.normal(size=3); d = sep*d/np.linalg.norm(d)
                    for rv in REVS:
                        noise.append({'target': tname, 'e': e, 'sep': sep, 'rel': [float(x) for x in d]+[0.0, 0.0, 0.0], 'rev': rv,
                                      'dt': float(rv*P), 'mu': float(MU_E), 't': t})
json.dump({'table': table, 'noise': noise}, open(os.path.join(os.environ['P3_OUT'], 'c5_cases.json'), 'w'))
print('table rows:', len(table), ' noise sample:', len(noise))
