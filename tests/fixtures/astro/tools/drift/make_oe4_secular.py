"""OE-9 step 2 (S20-3B-OE9 section 9): the four rows of tests/oe4-reference.test.ts whose independent solution is the
secular model, made again to the section's rates. The rows were made by make_oe4.py's `secular` and `meet` in
tests/fixtures/astro/tools/finite/, with J2's first-order rates; here the same construction carries the orbit with
make_drift_fixture.py's high-precision rates (every even zonal to degree 20 at the first order, J2 at the second), the
node with the precession in longitude added, as `secularRates` does after the change.

    python make_oe4_secular.py [out.json]        (Python 3 with mpmath, numpy, scipy; about a minute)

The geometry is the planner's, as before: the elements of a state by vis-viva with MU = 3.986004418e14 and the state of
elements by Kepler's equation with the same MU. The rates are the field's (GM 3.986004415e14, R 6,378,136.3 m), at the
state's a, e and i. In time t the mean anomaly moves by the rate of the anomaly (the mean motion included), the
perigee turns about the orbit's normal by the perigee's rate, and the node about the pole by the node's rate plus
PRECESSION_RATE = (5028.796195 / 3600) deg / (36525 days). A row is two burns: the first at 600 s after the start
(a circle 400 km above 6,378,137 m, at the row's inclination, node 0, phase 0), aimed by Newton's method (scipy's root,
tol 1e-12) to be where the target (a circle 800 km up, inclination + di, node, phase -6 deg) is 2,800 s later; the
second matches the target's velocity there. Burns in m/s, in the planner's inertial axes.
"""
import json, math, sys
from pathlib import Path

import numpy as np
from numpy.linalg import norm
from scipy.optimize import brentq, root
from scipy.spatial.transform import Rotation

import make_drift_fixture as D

R = 6378137.
MU = 398600441800000.
PRECESSION_RATE = (5028.796195 / 3600) * (math.pi / 180) / (36525 * 86400)


def secular(initial, seconds):
    """Advance a state by the averaged rates of its own elements (make_oe4.py's `secular`, the rates exchanged)."""
    r, v = initial[:3], initial[3:]
    h = np.cross(r, v)
    z = h / norm(h)
    a = 1 / (2 / norm(r) - v @ v / MU)
    ev = np.cross(v, h) / MU - r / norm(r)
    e = norm(ev)
    c = z[2]
    n = np.sqrt(MU / a ** 3)
    node, perigee, anomaly = (float(x) for x in D.rates(a, e, math.acos(min(1., max(-1., c)))))
    x = ev / e if e > 1e-12 else r / norm(r)
    y = np.cross(z, x)
    b = np.sqrt(1 - e ** 2)
    E = np.arctan2(r @ y / b, r @ x + a * e)
    m = E - e * np.sin(E) + anomaly * seconds
    E = brentq(lambda u: u - e * np.sin(u) - m, m - 2, m + 2, xtol=1.e-14)
    sn, cs = np.sin(E), np.cos(E)
    turn = Rotation.from_rotvec([0., 0., (node + PRECESSION_RATE) * seconds]) * Rotation.from_rotvec(z * perigee * seconds)
    return np.r_[a * turn.apply((cs - e) * x + b * sn * y), n * a / (1 - e * cs) * turn.apply(-sn * x + b * cs * y)]


def meet(inc, di=0., node=0.):
    def circle(alt, i, raan, phase):
        a = R + alt
        rot = Rotation.from_euler('ZXZ', [raan, i, phase], degrees=True)
        return np.r_[a * rot.apply([1., 0., 0.]), np.sqrt(MU / a) * rot.apply([0., 1., 0.])]
    chaser = secular(circle(400000, inc, 0, 0), 600.)
    target = secular(circle(800000, inc + di, node, -6), 3400.)

    def miss(v):
        return secular(np.r_[chaser[:3], v], 2800.)[:3] - target[:3]
    fit = root(miss, chaser[3:], tol=1e-12)
    left = norm(miss(fit.x))
    assert left < 1.e-5, left
    end = secular(np.r_[chaser[:3], fit.x], 2800.)
    return dict(inc=inc, di=di, node=node, first=(fit.x - chaser[3:]).tolist(),
                last=(target[3:] - end[3:]).tolist(), miss=float(left))


if __name__ == '__main__':
    HERE = Path(__file__).resolve().parent
    OUT = Path(sys.argv[1]) if len(sys.argv) > 1 else HERE / 'oe4-secular.json'
    D.setup(HERE.parents[4])
    rows = [meet(i) for i in [0., 51.6, 98.]] + [meet(51.6, 1., 2.)]
    meta = {'what': 'the secular rows of tests/oe4-reference.test.ts to S20-3B-OE9 section 9 (make_oe4_secular.py)',
            'mu': MU, 'gm': float(D.GM), 'radius': float(D.RF), 'precessionRate': PRECESSION_RATE,
            'units': 'deg; burns m/s; miss m (the position left by the fit)'}
    OUT.write_text(json.dumps({'meta': meta, 'secular': rows}, indent=1) + '\n')
    for r in rows:
        print(r['inc'], r['di'], r['node'], r['first'], r['last'], r['miss'])
