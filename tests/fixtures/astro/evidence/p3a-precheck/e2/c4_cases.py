"""Claim 4 cases as doubles -> $P3_OUT/c4_cases.json.  Targets: Earth 6778 km and 42164 km (circular and e = 0.3), Moon
1838 km; separations 1 mm ... 1000 km; per (target, separation) 40 random relative states: direction of the offset
uniform on the sphere, rate of size n * separation * U(0, 2) in a second uniform direction.
Generator: numpy default_rng(20261209) (PCG64).  The doubles ARE the case: 'chaser' is the many-digit chaser rounded."""
import json, os
import numpy as np
from relmp import *
rng = np.random.default_rng(20261209)
TARGETS = [('Earth 6778 km, e 0', MU_E, 6778e3, '0'), ('Earth 6778 km perigee, e 0.3', MU_E, 6778e3/0.7, '0.3'),
           ('Earth 42164 km, e 0', MU_E, 42164e3, '0'), ('Earth a 42164 km, e 0.3', MU_E, 42164e3, '0.3'), ('Moon 1838 km, e 0', MU_M, 1838e3, '0')]
SEPS = [1e-3, 1.0, 10.0, 1e3, 1e5, 1e6]
def udir():
    v = rng.normal(size=3); return v/np.linalg.norm(v)
out = []
for name, mu, a, e in TARGETS:
    n = float(mp.sqrt(mu/mpf(a)**3))
    for sep in SEPS:
        if name.startswith('Moon') and sep >= 1e6: continue          # 1000 km from an 1838 km orbit can be inside the Moon
        for k in range(40):
            inc, raan, argp, nu = [float(x) for x in rng.uniform(0.1, 6.0, 4)]
            r0, v0 = elements_to_state(mu, a, e, inc, raan, argp, nu)
            t = [float(x) for x in r0+v0]
            rel = [float(x) for x in np.concatenate([sep*udir(), n*sep*rng.uniform(0, 2)*udir()])]
            rc, vc = absolute_state([mpf(x) for x in t[:3]], [mpf(x) for x in t[3:]], [mpf(x) for x in rel])
            out.append({'target': name, 'mu': float(mu), 'sep': sep, 't': t, 'rel': rel, 'chaser': [float(x) for x in rc+vc]})
json.dump(out, open(os.path.join(os.environ['P3_OUT'], 'c4_cases.json'), 'w'))
print('cases:', len(out))
