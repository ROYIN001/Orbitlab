"""OE-9 step 1 (S20-3B-OE9 section 8): the reference tool's figures for rows S1 and S6 of tests/astro-tools-sunsync.test.ts.

Run in the reference environment, outside CI: Python with tests/fixtures/astro/trajectories/requirements-orekit.txt
(Orekit 13.1.9 through orekit_jpype), Java 21, Node with the repository's `npm ci`, and the orekit-data archive at the
commit PF-16 pins:

    P3_DATA=/path/to/orekit-data.zip P3_OUT=/scratch/outside/the/repo python make_orekit_fixture.py [out.json]

What the reference tool is given. The field is PF-16's (tests/fixtures/astro/gravity/EGM2008-to-20.gfc, read to degree
20 and **order 0**: the zonals to J20, its GM 3.986004415e14), a Holmes-Featherstone model in ITRF; no Sun, Moon,
radiation or drag; the numerical propagator with Dormand-Prince 8(5,3) at a position tolerance of 1e-9 m, Cartesian,
mass 1,000 kg. **No Earth-orientation data are loaded** (only tai-utc.dat from the archive), so UT1 - UTC, the pole and
the nutation corrections are zero, as section 8's default `eop` is (the reference tool's simple EOP, no tides). Frames:
GCRF, ITRF (IERS 2010) and the reference's TEME (`FramesFactory.getTEME()`). Crossings: the ascending nodes found by the
reference's own `NodeDetector` (threshold 1e-10 s, a check every 60 s) on the equator named, the right ascension the
state's position there, unwrapped. A rate is the least-squares slope of the right ascensions against the instants, the
nodal period that of the instants against their index. Nothing of the app flies here.

The first states are the app's: `oscFromMean({ a, e, i, raan: 0, argp, M: 0 })` of mean elements (first_states.mjs
beside this file, which also codes section 8's `frozenEccentricity` for S6), taken as the reference's TEME of the instant
named and turned to GCRF by the reference's own rotation (the app's `temeToGcrfState` with eop zero gives a state 0.9 m
away: the two TEMEs' poles differ by about 1.4e-7 rad; the README of the folder gives what that moves).

S1. The four orbits of the reference pre-check, docs/development/reports/3B-reference-precheck.md section 7: 705 km at
98.2 deg, 786 km at 98.6 deg, 420 km at 51.6 deg and 1,336 km at 66.04 deg above 6,378,137 m, e 0.001, the perigee at
90 deg, flown 30 days from 2025-01-01T00:00 UTC. **The equator held is the true equator of the run's middle instant,
2025-01-16T00:00 UTC** (the reference's TEME of that instant, frozen), the first state set on it, as that section did:
it is the equator `nodeRate` speaks of ("against an equinox held still"). The node of date (TEME of each instant) is
stored beside it for information; it is faster by about the precession near 98 deg.

S6. The reference's own answer to section 8's conditions for 233 revolutions in 16 days and 143 in 10, sun-synchronous,
frozen: a and i (mean, the state's form above, with e and argp from `frozenEccentricity(a, i)` at the same a and i)
such that, flying the state from 2025-01-01T00:00 UTC as the reference's TEME of that instant, the nodal period read
from the crossings of the true equator of date over days + 0.1 days is 86,400 days / revs s and the node of date's rate
is 2 pi in 365.2422 days. Newton's method on the two residuals, its Jacobian by differences of 2 m and 2e-7 rad, from the
reference pre-check's axes and inclinations, until a step is under 1e-3 m and 1e-10 rad. Stored beside it: the same
conditions read over one day, for what the length of the reading moves.
"""
import hashlib, json, math, os, subprocess, sys, tempfile, zipfile
from pathlib import Path

import jpype
import orekit_jpype

HERE = Path(__file__).resolve().parent
REPO = HERE.parents[4]
DATA_ZIP = Path(os.environ['P3_DATA']).resolve()
OUT = Path(os.environ['P3_OUT']).resolve()
assert REPO != OUT and REPO not in OUT.parents, 'P3_OUT must be outside the repository'
COMMIT = '2d6edc9118983d95c51303df05db16ada90b7ee2'
GFC = REPO / 'tests/fixtures/astro/gravity/EGM2008-to-20.gfc'
GFC_SHA256 = 'a11a7dcc6fb9760783819655d195e5459522f7b1f96438ff2550754399b18621'
GFC_NAME = 'pf16-egm2008-to-20.gfc'

# the data: tai-utc.dat from the archive and the field with max_degree rewritten to 20, nothing else
data = OUT / 'sunsync-data'
data.mkdir(parents=True, exist_ok=True)
with zipfile.ZipFile(DATA_ZIP) as z:
    assert z.comment.decode().strip() == COMMIT
    (data / 'tai-utc.dat').write_bytes(z.read(f'orekit-data-{COMMIT}/tai-utc.dat'))
src = GFC.read_bytes()
assert hashlib.sha256(src).hexdigest() == GFC_SHA256, f'{GFC.name}: SHA-256 changed'
(data / GFC_NAME).write_text(''.join('max_degree                  20\n' if l.split()[:1] == ['max_degree'] else l
                                     for l in src.decode().splitlines(keepends=True)))

orekit_jpype.initVM()
from java.io import File  # noqa: E402
from org.orekit.data import DataContext, DirectoryCrawler  # noqa: E402
from org.orekit.frames import FramesFactory  # noqa: E402
from org.orekit.time import AbsoluteDate, TimeScalesFactory  # noqa: E402
from org.orekit.utils import IERSConventions, PVCoordinates  # noqa: E402
from org.orekit.orbits import CartesianOrbit, OrbitType  # noqa: E402
from org.orekit.propagation import SpacecraftState  # noqa: E402
from org.orekit.propagation.numerical import NumericalPropagator  # noqa: E402
from org.orekit.propagation.events import NodeDetector, EventsLogger  # noqa: E402
from org.orekit.propagation.events.handlers import ContinueOnEvent  # noqa: E402
from org.orekit.forces.gravity import HolmesFeatherstoneAttractionModel  # noqa: E402
from org.orekit.forces.gravity.potential import GravityFieldFactory, ICGEMFormatReader  # noqa: E402
from org.hipparchus.geometry.euclidean.threed import Vector3D  # noqa: E402
from org.hipparchus.ode.nonstiff import DormandPrince853Integrator  # noqa: E402

mgr = DataContext.getDefault().getDataProvidersManager()
mgr.clearProviders()
mgr.addProvider(DirectoryCrawler(File(str(data))))
GravityFieldFactory.clearPotentialCoefficientsReaders()
GravityFieldFactory.addPotentialCoefficientsReader(ICGEMFormatReader(GFC_NAME, False))
FIELD = GravityFieldFactory.getNormalizedProvider(20, 0)
GM = float(FIELD.getMu())
assert GM == 398600441500000.0
utc = TimeScalesFactory.getUTC()
gcrf = FramesFactory.getGCRF()
itrf = FramesFactory.getITRF(IERSConventions.IERS_2010, True)
teme = FramesFactory.getTEME()
assert FramesFactory.getEOPHistory(IERSConventions.IERS_2010, True).getEntries().size() == 0
EPOCH = AbsoluteDate(2025, 1, 1, 0, 0, 0.0, utc)
TAU = 2 * math.pi
SUN_RATE = TAU / (365.2422 * 86400)
R0 = 6378137.0


def app_states(requests):
    with tempfile.TemporaryDirectory(dir=OUT) as tmp:
        q, a = Path(tmp) / 'q.json', Path(tmp) / 'a.json'
        q.write_text(json.dumps(requests))
        subprocess.run(['node', str(HERE / 'first_states.mjs'), str(q), str(a)], check=True, cwd=REPO)
        return json.loads(a.read_text())


def turned(frame_from, frame_to, date, y):
    m = frame_from.getStaticTransformTo(frame_to, date).getRotation().getMatrix()
    rot = lambda v: [sum(float(m[i][j]) * v[j] for j in range(3)) for i in range(3)]
    return rot(y[:3]) + rot(y[3:])


def fly(y, span, equators):
    """GCRF state y at EPOCH flown `span` s; for each named equator frame, its ascending nodes: instants (s) and right ascensions (rad, unwrapped)."""
    o = CartesianOrbit(PVCoordinates(Vector3D(*y[:3]), Vector3D(*y[3:])), gcrf, EPOCH, GM)
    tol = NumericalPropagator.tolerances(1e-9, o, OrbitType.CARTESIAN)
    p = NumericalPropagator(DormandPrince853Integrator(1e-3, 300.0, jpype.JArray(jpype.JDouble)(tol[0]), jpype.JArray(jpype.JDouble)(tol[1])))
    p.setOrbitType(OrbitType.CARTESIAN)
    p.setMu(GM)
    p.setInitialState(SpacecraftState(o).withMass(1000.0))
    p.addForceModel(HolmesFeatherstoneAttractionModel(itrf, FIELD))
    loggers = {}
    for name, frame in equators.items():
        loggers[name] = (EventsLogger(), frame)
        p.addEventDetector(loggers[name][0].monitorDetector(NodeDetector(o, frame).withThreshold(1e-10).withMaxCheck(60.0).withHandler(ContinueOnEvent())))
    p.propagate(EPOCH.shiftedBy(float(span)))
    out = {}
    for name, (logger, frame) in loggers.items():
        tc, ra = [], []
        for ev in logger.getLoggedEvents():
            pv = ev.getState().getPVCoordinates(frame)
            if pv.getVelocity().getZ() <= 0:
                continue
            tc.append(float(ev.getState().getDate().durationFrom(EPOCH)))
            ra.append(math.atan2(float(pv.getPosition().getY()), float(pv.getPosition().getX())))
        for k in range(1, len(ra)):
            ra[k] = ra[k - 1] + (ra[k] - ra[k - 1] + math.pi) % TAU - math.pi
        out[name] = (tc, ra)
    return out


def slope(xs, ys):
    n = len(xs); mx = sum(xs) / n; my = sum(ys) / n
    return sum((x - mx) * (y - my) for x, y in zip(xs, ys)) / sum((x - mx) ** 2 for x in xs)


def period(tc): return slope(list(range(len(tc))), tc)


# ---- S1
s1 = []
MID = EPOCH.shiftedBy(15 * 86400.0)
held = teme.getFrozenFrame(gcrf, MID, 'the true equator of 2025-01-16T00:00 UTC, held')
orbits = [('705 km, 98.2 deg', 705e3, 98.2), ('786 km, 98.6 deg', 786e3, 98.6), ('420 km, 51.6 deg', 420e3, 51.6), ('1,336 km, 66.04 deg', 1336e3, 66.04)]
firsts = app_states([{'a': R0 + h, 'i': math.radians(d), 'e': 0.001, 'argp': math.pi / 2} for _, h, d in orbits])
for (name, h, d), f in zip(orbits, firsts):
    runs = fly(turned(teme, gcrf, MID, f['state']), 30 * 86400.0, {'held': held, 'of date': teme})
    (th, rh), (td, rd) = runs['held'], runs['of date']
    s1.append({'name': name, 'mean': {'a': f['a'], 'e': f['e'], 'i': f['i'], 'argp': f['argp']}, 'firstState': f['state'],
               'crossings': len(th), 'nodeRate': slope(th, rh), 'nodeRateOfDate': slope(td, rd), 'nodalPeriod': period(th)})
    print(f'S1 {name}: {len(th)} crossings, node {slope(th, rh) * 180 / math.pi * 86400:.6f} deg/day held, {slope(td, rd) * 180 / math.pi * 86400:.6f} of date', flush=True)


# ---- S6
def residuals(a, i, revs, days, span):
    f = app_states([{'a': a, 'i': i, 'frozen': True}])[0]
    y = turned(teme, gcrf, EPOCH, f['state'])
    tc, ra = fly(y, span, {'of date': teme})['of date']
    P, W = period(tc), slope(tc, ra)
    return [P - 86400.0 * days / revs, W - SUN_RATE], f, P, W, len(tc)


def solve(revs, days, a, i, span):
    steps = []
    for _ in range(10):
        r, *_ = residuals(a, i, revs, days, span)
        ra_, *_ = residuals(a + 2.0, i, revs, days, span)
        ri_, *_ = residuals(a, i + 2e-7, revs, days, span)
        J = [[(ra_[0] - r[0]) / 2.0, (ri_[0] - r[0]) / 2e-7], [(ra_[1] - r[1]) / 2.0, (ri_[1] - r[1]) / 2e-7]]
        det = J[0][0] * J[1][1] - J[0][1] * J[1][0]
        da = -(J[1][1] * r[0] - J[0][1] * r[1]) / det
        di = -(-J[1][0] * r[0] + J[0][0] * r[1]) / det
        steps.append([da, di])
        a, i = a + da, i + di
        if abs(da) < 1e-3 and abs(di) < 1e-10:
            break
    else:
        raise RuntimeError(f'{revs} in {days}: Newton did not end')
    r, f, P, W, n = residuals(a, i, revs, days, span)
    return {'a': a, 'i': i, 'e': f['e'], 'argp': f['argp'], 'firstState': f['state'], 'nodalPeriod': P, 'nodeRateOfDate': W,
            'residuals': r, 'crossings': n, 'span': span, 'steps': steps}


s6 = []
for revs, days, a0, i0 in ((233, 16, 7077796.6, 98.2099), (143, 10, 7164329.8, 98.5682)):
    cycle = solve(revs, days, a0, math.radians(i0), (days + 0.1) * 86400.0)
    day = solve(revs, days, a0, math.radians(i0), 86400.0)
    s6.append({'revs': revs, 'days': days, 'answer': cycle, 'oneDay': {k: day[k] for k in ('a', 'i', 'e', 'nodalPeriod', 'nodeRateOfDate', 'crossings', 'span')}})
    print(f'S6 {revs} in {days}: a {cycle["a"]:.4f} m, i {math.degrees(cycle["i"]):.8f} deg, e {cycle["e"]:.10f}; read over one day '
          f'{day["a"] - cycle["a"]:+.4f} m, {math.degrees(day["i"] - cycle["i"]):+.2e} deg', flush=True)

out = {
    'what': 'Orekit 13.1.9 figures for OE-9 step 1 (S20-3B-OE9 section 8), rows S1 and S6; m, s, rad, rad/s; see make_orekit_fixture.py',
    'reference': {'tool': 'Orekit 13.1.9', 'field': 'EGM2008 to degree 20, order 0 (PF-16 excerpt), Holmes-Featherstone in ITRF IERS 2010',
                  'gm': GM, 'propagator': 'NumericalPropagator, Dormand-Prince 8(5,3), position tolerance 1e-9 m, Cartesian, mass 1000 kg',
                  'eop': 'none loaded: UT1 - UTC, pole and nutation corrections zero', 'equatorOfDate': 'FramesFactory.getTEME() of each instant',
                  'crossings': 'NodeDetector, threshold 1e-10 s, max check 60 s, ascending only', 'epoch': '2025-01-01T00:00:00 UTC',
                  'sunRate': SUN_RATE},
    's1': {'equator': 'the true equator of 2025-01-16T00:00 UTC (the run\'s middle instant), held: the reference\'s TEME of that instant, frozen; the first state set on it',
           'days': 30, 'orbits': s1},
    's6': {'conditions': 'nodal period from the crossings of the true equator of date over days + 0.1 days equal to 86400 days / revs; node of date at 2 pi in 365.2422 days; first state oscFromMean of the mean elements with frozenEccentricity(a, i), the reference\'s TEME of the epoch',
           'cycles': s6},
}
path = Path(sys.argv[1]) if len(sys.argv) > 1 else HERE / 'orekit-sunsync.json'
path.write_text(json.dumps(out, indent=1) + '\n')
print('->', path)
