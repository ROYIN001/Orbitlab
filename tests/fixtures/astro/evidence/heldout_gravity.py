# A held-out set for the gravity field module (the gate of PF-13): points the writers of the
# module never saw, from a seeded pseudo-random sampler (the fixture uses a Halton sequence),
# with hard points added by hand. Reference: the 40-digit route of pf13_gravity_precheck.py
# (normalized Legendre functions, gradient in spherical coordinates).
# Run: python heldout_gravity.py <EGM2008-to-20.gfc or the head of EGM2008.gfc> <out.json>
import json, math, sys, os
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import pf13_gravity_precheck as P

N = 20
gm_s, R_s, C, S = P.read_gfc(sys.argv[1], N)
gm, R = float(gm_s.replace('D','e').replace('d','e')), float(R_s.replace('D','e').replace('d','e'))
rng = np.random.default_rng(20261127)
f17 = lambda x: float(f'{float(x):.17g}')

def point(lat, lon, rad):
    return [rad * math.cos(lat) * math.cos(lon), rad * math.cos(lat) * math.sin(lon), rad * math.sin(lat)]

pts = []
for _ in range(240):                      # uniform on the sphere, height log-uniform 200 km to 40,000 km
    z = rng.uniform(-1, 1); lon = rng.uniform(-math.pi, math.pi)
    h = math.exp(rng.uniform(math.log(200e3), math.log(40000e3)))
    pts.append((point(math.asin(z), lon, R + h), N, N, 'random'))
hard = [(math.radians(89.9999), 1.0, 300e3), (math.radians(-89.9999), -2.5, 300e3),
        (0.0, 0.0, 300e3), (0.0, math.pi, 300e3), (0.0, -math.pi, 300e3), (1e-9, 3.14159, 250e3),
        (0.7, math.pi / 2, 300e3), (-0.7, -math.pi / 2, 300e3),
        (0.3, 1.1, 0.0), (0.3, 1.1, -78136.3), (-1.2, 0.2, -50e3),          # on and below the reference sphere
        (0.0, math.radians(-75.0), 35786e3), (1.0, 2.0, 400000e3)]
for lat, lon, h in hard:
    pts.append((point(lat, lon, R + h), N, N, 'hard'))
for _ in range(120):                      # cuts in degree and order at low height
    z = rng.uniform(-1, 1); lon = rng.uniform(-math.pi, math.pi); h = rng.uniform(200e3, 600e3)
    n = int(rng.integers(0, N + 1)); m = int(rng.integers(0, n + 1))
    pts.append((point(math.asin(z), lon, R + h), n, m, 'cut'))

out = []
for r, n, m, kind in pts:
    if n < 2:
        rr = math.sqrt(sum(c * c for c in r)); a = [-gm * c / rr**3 for c in r]; u = gm / rr
    else:
        a = P.accel_reference(r, n, gm_s, R_s, C, S, m)
        u = P.potential_reference(r, N, gm_s, R_s, C, S) if (n == N and m == N) else None
    out.append({'kind': kind, 'r': [f17(c) for c in r], 'degree': n, 'order': m,
                'a': [f17(c) for c in a], 'u': None if u is None else f17(u)})
json.dump({'seed': 20261127, 'gm': gm, 'radius': R, 'points': out}, open(sys.argv[2], 'w'))
print(len(out), 'points written')
