"""The coast's references (plan S20-WL, Task 1, `astro-wl: the coast integration` and `astro-wl: the gates' measure`),
from the start of ariane64/gto/50's coast recorded at the base commit by record_coast.test.ts.txt (coast-start.json).
Writes coast.json beside itself.

Field: PF-13's Python field (tests/fixtures/astro/evidence/pf13_gravity_precheck.py, its read_gfc and accel_cunningham,
imported unchanged) on tests/fixtures/astro/gravity/EGM2008-to-20.gfc, degree and order 20, its own GM and radius, in
the Earth-fixed frame of a FlightEarth at zero orientation: theta(t) = ERFA gmst82(jd0, t / 86400) (UT1 = UTC, no pole),
r_fixed = R3(theta) r, a = R3(theta)^T accel(r_fixed); t is the flight clock (t0 plus the time into the coast).
Integrator: SciPy DOP853 at refs 4b's tolerances (reintegrate_4b.py: rtol 1e-13, atol 1e-7 m and 1e-10 m/s), and at a
looser (1e-12; 1e-6, 1e-9) and a tighter (3e-14; 1e-8, 1e-11) pair for its own uncertainty.
  - the coast integration: the state at t0 + 6,050 s;
  - the gates' measure: over one osculating period from the start (MU_EARTH of src/physics/constants.ts, as
    physicalApsides forms it), the lowest and the highest radius and their times, found as the roots of r . v on the
    dense output (solve_ivp events) and each radius taken from a fresh integration that ends exactly at its time.

Run:  PYTHONDONTWRITEBYTECODE=1 python3 tests/fixtures/astro/wl/make_coast.py      (about a minute)
"""
import importlib.util, json, math, pathlib, sys
import numpy as np
import erfa
import scipy
from scipy.integrate import solve_ivp

HERE = pathlib.Path(__file__).resolve().parent
REPO = HERE.parents[3]
spec = importlib.util.spec_from_file_location('pf13', REPO / 'tests/fixtures/astro/evidence/pf13_gravity_precheck.py')
pf13 = importlib.util.module_from_spec(spec); spec.loader.exec_module(pf13)
gm_s, R_s, Cs, Ss = pf13.read_gfc(str(REPO / 'tests/fixtures/astro/gravity/EGM2008-to-20.gfc'), 20)
GM, RF = float(gm_s), float(R_s)
Cn = {k: float(v) for k, v in Cs.items()}; Sn = {k: float(v) for k, v in Ss.items()}

START = json.loads((HERE / 'coast-start.json').read_text())
JD0, T0 = START['jd0'], START['start']['t']
Y0 = np.array([START['start']['r'][k] for k in 'xyz'] + [START['start']['v'][k] for k in 'xyz'], float)
MU_EARTH = 3.986004418e14   # src/physics/constants.ts
DUR = 6050.0

def gravity(t, r):
    th = erfa.gmst82(JD0, t / 86400.0)
    c, s = math.cos(th), math.sin(th)
    rf = (c * r[0] + s * r[1], -s * r[0] + c * r[1], r[2])
    a = pf13.accel_cunningham(rf, GM, RF, Cn, Sn, 20)
    return np.array([c * a[0] - s * a[1], s * a[0] + c * a[1], a[2]])

def rhs(t, y):
    return np.concatenate([y[3:], gravity(t, y[:3])])

TOLS = {'refs4b': (1e-13, 1e-7, 1e-10), 'loose': (1e-12, 1e-6, 1e-9), 'tight': (3e-14, 1e-8, 1e-11)}
def dop(t1, tol, dense=False, events=None):
    rtol, ar, av = tol
    return solve_ivp(rhs, (T0, t1), Y0, method='DOP853', rtol=rtol, atol=np.array([ar] * 3 + [av] * 3), dense_output=dense, events=events)

# ---- the coast integration
ends = {name: dop(T0 + DUR, tol).y[:, -1] for name, tol in TOLS.items()}
R0 = ends['refs4b']
unc = [max(float(np.linalg.norm((ends[n] - R0)[:3])) for n in TOLS), max(float(np.linalg.norm((ends[n] - R0)[3:])) for n in TOLS)]

# ---- the gates' measure
r0, v0 = Y0[:3], Y0[3:]
energy = v0 @ v0 / 2 - MU_EARTH / np.linalg.norm(r0)
PERIOD = 2 * math.pi * math.sqrt((-MU_EARTH / (2 * energy)) ** 3 / MU_EARTH)
def ev_low(t, y): return y[:3] @ y[3:]
ev_low.direction = 1
def ev_high(t, y): return y[:3] @ y[3:]
ev_high.direction = -1
aps = {}
for name, tol in TOLS.items():
    sol = dop(T0 + PERIOD, tol, dense=True, events=[ev_low, ev_high])
    assert len(sol.t_events[0]) == 1 and len(sol.t_events[1]) == 1, name
    tl, th = float(sol.t_events[0][0]), float(sol.t_events[1][0])
    aps[name] = {'lowT': tl - T0, 'highT': th - T0,
                 'lowR': float(np.linalg.norm(dop(tl, tol).y[:3, -1])), 'highR': float(np.linalg.norm(dop(th, tol).y[:3, -1])),
                 'lowRdense': float(np.linalg.norm(sol.sol(tl)[:3])), 'highRdense': float(np.linalg.norm(sol.sol(th)[:3])),
                 'rBegin': float(np.linalg.norm(Y0[:3])), 'rEnd': float(np.linalg.norm(sol.y[:3, -1]))}
A = aps['refs4b']
apsUnc = {
    'lowR': max(max(abs(aps[n]['lowR'] - A['lowR']), abs(aps[n]['lowRdense'] - A['lowR'])) for n in TOLS),
    'highR': max(max(abs(aps[n]['highR'] - A['highR']), abs(aps[n]['highRdense'] - A['highR'])) for n in TOLS),
    'lowT': max(abs(aps[n]['lowT'] - A['lowT']) for n in TOLS), 'highT': max(abs(aps[n]['highT'] - A['highT']) for n in TOLS),
}
# the lowest and highest radius of the period are its two roots (the ends are above and below them)
assert A['rBegin'] > A['lowR'] and A['rEnd'] > A['lowR'] and A['rBegin'] < A['highR'] and A['rEnd'] < A['highR']

def f17(o):
    if isinstance(o, float):
        return float(f'{o:.17g}')
    if isinstance(o, dict):
        return {k: f17(v) for k, v in o.items()}
    return [f17(v) for v in o] if isinstance(o, list) else o

out = {
    'generator': 'tests/fixtures/astro/wl/make_coast.py',
    'libraries': 'scipy %s (solve_ivp DOP853), pyerfa %s (gmst82), numpy %s, mpmath %s (imported by pf13_gravity_precheck.py, not used here); Python %s' % (
        scipy.__version__, erfa.__version__, np.__version__, __import__('mpmath').__version__, '.'.join(map(str, sys.version_info[:3]))),
    'field': 'EGM2008 to degree and order 20 (tests/fixtures/astro/gravity/EGM2008-to-20.gfc, GM %r, radius %r), pf13_gravity_precheck.py accel_cunningham, turned by gmst82(jd0, t / 86400): zero Earth orientation' % (GM, RF),
    'start': 'coast-start.json (record_coast.test.ts.txt at %s)' % START['commit'],
    'jd0': JD0, 't0': T0, 'r0': [float(x) for x in Y0[:3]], 'v0': [float(x) for x in Y0[3:]],
    'tolerances': {'rtol': 1e-13, 'atolR': 1e-7, 'atolV': 1e-10},
    'coast': {'duration': DUR, 'r': [float(x) for x in R0[:3]], 'v': [float(x) for x in R0[3:]],
              'uncertainty': {'r': unc[0], 'v': unc[1], 'how': 'largest change of the end state over the three tolerance pairs'}},
    'apsides': {'period': PERIOD, 'mu': MU_EARTH,
                'lowest': {'radius': A['lowR'], 'time': A['lowT']}, 'highest': {'radius': A['highR'], 'time': A['highT']},
                'uncertainty': apsUnc, 'note': 'times after t0, s; radii m, from a fresh integration to each root; the uncertainty over the three tolerance pairs, dense output and fresh integration'},
}
(HERE / 'coast.json').write_text(json.dumps(f17(out), indent=1) + '\n')
print('coast.json: end |r| %.6f m; reference uncertainty %.1e m, %.1e m/s; period %.4f s; lowest %.6f m at %.7f s, highest %.6f m at %.7f s; apsides uncertainty %s' % (
    np.linalg.norm(R0[:3]), unc[0], unc[1], PERIOD, A['lowR'], A['lowT'], A['highR'], A['highT'], {k: '%.1e' % v for k, v in apsUnc.items()}))
