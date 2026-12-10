"""The case families shared by the claim scripts (one place, so every script samples the same orbits)."""
import numpy as np
from relmp import MU_E, MU_M
ES = ['0', '1e-8', '0.001', '0.01', '0.1', '0.3', '0.5', '0.728312', '0.9']
NUS = [0, 60, 135, 180, 270]
# name, mu, how the size is fixed ('rp' perigee radius or 'a' semi-major axis, metres), the eccentricities used
FAMILIES = [('Earth, perigee 6778 km', MU_E, 'rp', 6778e3, ES),
            ('Earth, a = 42164 km', MU_E, 'a', 42164e3, ES[:8]),      # e = 0.9 would put the perigee inside the Earth
            ('Moon, perigee 1838 km', MU_M, 'rp', 1838e3, ES),
            ('Moon, a = 5000 km', MU_M, 'a', 5000e3, ES[:7])]          # perigee 2500 km and above
def orientations():
    """inclination, node, argument of perigee per (family, e): numpy default_rng(20261209) (PCG64), uniform in [0.1, 3.0] rad"""
    rng = np.random.default_rng(20261209)
    out = {}
    for name, mu, kind, size, es in FAMILIES:
        for e in es:
            out[(name, e)] = [float(x) for x in rng.uniform(0.1, 3.0, 3)]
    return out
def semi_major(kind, size, e):
    from mpmath import mpf
    return mpf(size)/(1-mpf(e)) if kind == 'rp' else mpf(size)
