"""The derivative of a flown state with respect to b = C_D A / m, for `dragSensitivity` (src/astro/tools/drag.ts).

Row G1 of docs/development/plan/S20-3B-followup.md. Independent of the app: the state and its derivative s are
integrated together, s' = (s_v, da/dr s_r + da/dv s_v + da/db), by SciPy's DOP853; the partials of the acceleration
are complex steps of it. The forces are the central term and drag in an exponential atmosphere on the height above
WGS 84 that turns with the Earth about ERFA's pole of date (IAU 2006/2000B, no polar motion, UT1 = UTC).

    python make_drag_fixture.py     writes drag.json beside itself
"""
import json, os
import erfa, numpy as np, scipy
from scipy.integrate import solve_ivp

GM = 3.986004415e14           # EGM2008, m^3/s^2
W = 7.292115146706979e-5      # rad/s
A, F = 6378137.0, 1 / 298.257223563
B = A * (1 - F)
E2, EP2 = F * (2 - F), (A * A - B * B) / (B * B)
RHO0, H0, SCALE = 2e-11, 300e3, 50e3
EPOCH = (2460676.5, 0.25)     # 2025-01-01 06:00 UTC
TT = 37 + 32.184

def pole(t):
    m = erfa.pnm06a(EPOCH[0], EPOCH[1] + (t + TT) / 86400)
    return m[2]

P0, P1 = pole(0.0), pole(86400.0)

def height(z, p):
    """Height above WGS 84 by Newton's method on the latitude; complex numbers pass through."""
    u = np.arctan(z / (p * (1 - E2)))
    for _ in range(8):
        n = A / np.sqrt(1 - E2 * np.sin(u) ** 2)
        u = np.arctan((z + E2 * n * np.sin(u)) / p)
    n = A / np.sqrt(1 - E2 * np.sin(u) ** 2)
    return p * np.cos(u) + z * np.sin(u) - A * A / n

def accel(t, r, v, b):
    k = P0 + (P1 - P0) * t / 86400
    z = r @ k
    q = r - z * k
    h = height(z, np.sqrt(q @ q))
    rho = RHO0 * np.exp(-(h - H0) / SCALE)
    u = v - W * np.cross(k, r)
    return -GM * r / np.sqrt(r @ r) ** 3 - 0.5 * rho * b * np.sqrt(u @ u) * u

def rhs(t, y, b):
    r, v, sr, sv = y[:3], y[3:6], y[6:9], y[9:]
    e = 1e-30
    along = accel(t, r + 1j * e * sr, v + 1j * e * sv, b + 1j * e)     # one complex step along (s, 1)
    return np.concatenate([v, along.real, sv, along.imag / e])

def start(perigee, apogee, inclination, node, argument, anomaly):
    rp, ra = A + perigee, A + apogee
    a, e = (rp + ra) / 2, (ra - rp) / (ra + rp)
    i, O, w, f = np.radians([inclination, node, argument, anomaly])
    p = a * (1 - e * e)
    r = p / (1 + e * np.cos(f)) * np.array([np.cos(f), np.sin(f), 0])
    v = np.sqrt(GM / p) * np.array([-np.sin(f), e + np.cos(f), 0])
    Rz = lambda x: np.array([[np.cos(x), -np.sin(x), 0], [np.sin(x), np.cos(x), 0], [0, 0, 1]])
    Rx = np.array([[1, 0, 0], [0, np.cos(i), -np.sin(i)], [0, np.sin(i), np.cos(i)]])
    m = Rz(O) @ Rx @ Rz(w)
    return np.concatenate([m @ r, m @ v])

ORBITS = {
    "low circle, 300 km, 51.6 deg": (300e3, 300e3, 51.6, 40, 0, 10, 0.022),
    "ellipse, 250 x 900 km, 98 deg": (250e3, 900e3, 98, 200, 70, 300, 0.044),
    "circle, 400 km, 20 deg": (400e3, 400e3, 20, 310, 0, 180, 0.11),
}
TIMES = [600, 5400, 21600, 43200, 86400]
cases = []
for name, (*orbit, b) in ORBITS.items():
    y0 = np.concatenate([start(*orbit), np.zeros(6)])
    def run(tol):
        s = solve_ivp(rhs, (0, TIMES[-1]), y0, "DOP853", t_eval=TIMES, args=(b,), rtol=tol, atol=np.r_[[1e-6] * 3, [1e-9] * 3, [1e-3] * 3, [1e-6] * 3] * tol / 1e-12)
        assert s.success
        return s.y.T
    fine, coarse = run(1e-13), run(1e-11)
    own = max(np.linalg.norm(f[q] - c[q]) / np.linalg.norm(f[q]) for f, c in zip(fine, coarse) for q in (slice(6, 9), slice(9, 12)))
    # the same derivative by two whole runs with b moved: a check of the variational equations themselves
    moved = [solve_ivp(lambda t, y, bb: np.concatenate([y[3:], accel(t, y[:3], y[3:], bb)]), (0, TIMES[-1]), y0[:6], "DOP853", t_eval=TIMES, args=(b * (1 + d),), rtol=1e-13, atol=1e-7).y.T for d in (1e-3, -1e-3)]
    diff = (moved[0] - moved[1]) / (2e-3 * b)
    differences = max(np.linalg.norm(f[q] - d[q2]) / np.linalg.norm(f[q]) for f, d in zip(fine, diff) for q, q2 in ((slice(6, 9), slice(0, 3)), (slice(9, 12), slice(3, 6))))
    print(f"{name}: own accuracy {own:.1e}, against moved runs {differences:.1e}, |s_r| after a day {np.linalg.norm(fine[-1][6:9]) * b / 1000:.1f} km per b")
    cases.append(dict(name=name, b=b, state=y0[:6].tolist(), times=TIMES, states=fine[:, :6].tolist(), sensitivity=fine[:, 6:].tolist(), own=own, differences=differences))

here = os.path.dirname(os.path.abspath(__file__))
with open(os.path.join(here, "drag.json"), "w") as f:
    json.dump(dict(meta=dict(script="make_drag_fixture.py", scipy=scipy.__version__, numpy=np.__version__, erfa=erfa.__version__,
                             gm=GM, rho0=RHO0, h0=H0, scaleHeight=SCALE, epoch=EPOCH), cases=cases), f, indent=1)
    f.write("\n")
