"""PA-R items 2 and 3: Orekit with NRLMSISE-00 drag, the level-H trajectories and five independent lifetimes
(docs/development/plan/S20-audit-followup.md, section 4, items 2 and 3).

    python3 -m venv pa-r-env        # outside the repository
    pa-r-env/bin/pip install -r tests/fixtures/astro/drag/requirements-drag.txt
    pa-r-env/bin/python tests/fixtures/astro/drag/make_drag_trajectories.py <orekit-data zip> <a scratch folder>

The zip is the archive of https://gitlab.orekit.org/orekit/orekit-data at commit COMMIT below (PF-16's), checked by
its comment; the scratch folder (outside the repository) receives the gravity file Orekit reads, as PF-16 does
(tests/fixtures/astro/trajectories/make_trajectories.py, whose set-up this script repeats line for line). Java 17 or
later on the path. Writes orekit-drag.json beside this script. Nothing is read from the app.

The atmosphere is Orekit's NRLMSISE00, given the app's convention: constant activity (ECSS moderate: F10.7 = 140,
its average 140, Ap 15, through an NRLMSISE00InputParameters written here), the daily Ap (switch 9 = 1, Orekit's
default; all switches 1), the day of the year and the seconds of the day in UTC (the constructor's time scale), the
local solar time UT + longitude / 15 (LocalSolarTimeMode.MEAN, since Orekit 13.1.8), the geodetic place on the
WGS-84 ellipsoid of ITRF (IERS 2010, simple EOP). Orekit's density is GTD7D's (the anomalous oxygen included).
The air turns with ITRF (Orekit's DragForce); the drag is IsotropicDrag: -1/2 rho Cd A/m |v_r| v_r.

What is measured with reference tools only, beside the trajectories:
  - the density ingredient: along each level-H reference orbit, every 10 s for its span, Orekit's density against
    the two implementations of make_msis_density.py (pymsis, the NRL Fortran; nrlmsise00, the C release) given the
    app's convention at the same point and instant (ITRF and the geodetic place from Orekit's frames and ellipsoid,
    the longitude atan2(y, x), UTC, the local solar time UT + lon / 15, no air above 2,500 km), weighted by the drag
    acceleration: sum |rho_orekit - rho_ref| |v_r|^2 / sum rho_ref |v_r|^2; also the same with Orekit's default
    construction (UT1 and the apparent local solar time) for the report;
  - the equation of time at the epoch (the apparent local solar time less the mean one, on the Greenwich meridian);
  - the TEME state of each lifetime object as the app defines TEME (src/astro/base/frames.ts: gcrfToTeme =
    R3(GST - GMST82) . NPB, IAU 2000B; TEME taken as inertial for the velocity), computed with pyerfa (pnm00b,
    gst00b, gmst82; UT1 from UTC and Orekit's UT1 - UTC, TT from UTC), and Orekit's own TEME frame for comparison.
"""
import datetime as dt
import hashlib, json, math, os, shutil, sys, time, zipfile
from importlib.metadata import version
from pathlib import Path
import erfa
import numpy as np
import pymsis
from nrlmsise00._nrlmsise00 import gtd7d
import jpype, orekit_jpype

COMMIT = '2d6edc9118983d95c51303df05db16ada90b7ee2'
HERE = Path(__file__).resolve().parent
GFC = HERE.parent / 'gravity' / 'EGM2008-to-20.gfc'
GFC_SHA256 = 'a11a7dcc6fb9760783819655d195e5459522f7b1f96438ff2550754399b18621'
GFC_NAME = 'pf16-egm2008-to-20.gfc'
GM_FIELD = 398600441500000.0
STEP = 3600.0
EPOCH = (2024, 4, 15, 12, 0, 0.0)            # UTC; the equation of time is under a minute here (checked below)
EPOCH_ISO = '2024-04-15T12:00:00Z'
ACTIVITY = dict(name='ecss-moderate', f107=140.0, f107a=140.0, ap=15.0)
TOL_FINE, TOL_COARSE = 1e-9, 1e-7
TOP_OF_ATMOSPHERE = 2_500_000.0
SAMPLE = 10.0                                 # s, the density ingredient's sampling along the level-H orbits
ELLIPSOID = dict(equatorialRadius=6378137.0, flattening=1 / 298.257223563)
REENTRY = dict(datum=6378137.0, height=60000.0)
# PF-16's station and transfer (make_trajectories.py, ORBITS), at this epoch, one day; spacecraft as PF-16's level G
PF16 = [('station', 6778137.0, 0.001, 51.6, 20.0, 60.0, 0.0), ('transfer', 24396137.0, 0.728312, 27.0, 10.0, 178.0, 0.0)]
PF16_CRAFT = dict(mass=1000.0, dragArea=10.0, cd=2.2)
SPAN_DAYS = 1
# the five lifetime objects: name, a (m), e, i, node, perigee, true anomaly (deg), mass (kg), drag area (m^2), Cd
OBJECTS = [('L05', 6728137.0, 0.001, 5.0, 30.0, 90.0, 0.0, 100.0, 1.6, 2.2),
           ('L28', 6728137.0, 0.001, 28.5, 30.0, 90.0, 0.0, 100.0, 1.6, 2.2),
           ('L52', 6728137.0, 0.001, 51.6, 30.0, 90.0, 0.0, 100.0, 1.6, 2.2),
           ('L98', 6728137.0, 0.001, 98.0, 30.0, 90.0, 0.0, 100.0, 1.6, 2.2),
           ('E02', 6738137.0, 0.02, 51.6, 30.0, 90.0, 0.0, 100.0, 1.0, 2.2)]
LIFE_TOL_FINE, LIFE_TOL_COARSE = 1e-9, 1e-7
LIFE_MIN_STEP = 1e-9                          # PF-16's 1e-3 s is too long for the last seconds of the descent
LIFE_MAX_DAYS = 70
EOP_DAYS = 66                                 # the Earth-orientation table: hourly from the epoch
DAY_SAMPLE = 86400.0

data_zip, scratch = Path(sys.argv[1]).resolve(), Path(sys.argv[2]).resolve()

# ---- the data set (as PF-16)
with zipfile.ZipFile(data_zip) as z:
    comment = z.comment.decode().strip()
    assert comment == COMMIT, f'{data_zip.name}: the comment is {comment!r}, expected {COMMIT}'
    members = sorted(n for n in z.namelist() if not n.endswith('/'))
    content = hashlib.sha256()
    for n in members:
        content.update(n.split('/', 1)[1].encode() + b'\0' + hashlib.sha256(z.read(n)).hexdigest().encode() + b'\n')
    assert not any(os.path.basename(n) == GFC_NAME for n in members)
raw = data_zip.read_bytes()
DATA = dict(repository='https://gitlab.orekit.org/orekit/orekit-data', commit=COMMIT,
            archive=dict(bytes=len(raw), sha256=hashlib.sha256(raw).hexdigest()),
            contentSha256=content.hexdigest(), files=len(members),
            contentHow='SHA-256 of the files sorted by path, top folder removed: per file the path, NUL, its SHA-256 in hex, newline')
assert DATA['contentSha256'] == '4c509a3ce19443585dd1db800a9ba535b2b4423eefa132ae14b73c717322e5e2', DATA

# ---- the field (as PF-16)
src = GFC.read_bytes()
assert hashlib.sha256(src).hexdigest() == GFC_SHA256, f'{GFC.name}: SHA-256 changed'
gdir = scratch / 'pf16-gravity'
shutil.rmtree(gdir, ignore_errors=True); gdir.mkdir(parents=True)
lines = []
for line in src.decode().splitlines(keepends=True):
    p = line.split()
    if p and p[0] == 'max_degree': line = 'max_degree                  20\n'
    assert not (p and p[0] == 'gfc' and int(p[1]) > 20)
    lines.append(line)
(gdir / GFC_NAME).write_text(''.join(lines))

orekit_jpype.initVM()
from java.io import File
from java.lang import System
from org.orekit.data import DataContext, ZipJarCrawler, DirectoryCrawler
from org.orekit.frames import FramesFactory
from org.orekit.time import AbsoluteDate, TimeScalesFactory
from org.orekit.orbits import KeplerianOrbit, PositionAngleType, OrbitType
from org.orekit.propagation import SpacecraftState
from org.orekit.propagation.numerical import NumericalPropagator
from org.orekit.propagation.sampling import OrekitFixedStepHandler
from org.orekit.propagation.events import DateDetector, FunctionalDetector
from org.orekit.propagation.events.handlers import ResetDerivativesOnEvent, StopOnEvent
from org.orekit.time import TimeStamped
from org.orekit.forces.gravity import HolmesFeatherstoneAttractionModel, ThirdBodyAttraction
from org.orekit.forces.gravity.potential import GravityFieldFactory, ICGEMFormatReader, TideSystem
from org.orekit.forces.drag import DragForce, IsotropicDrag
from org.orekit.models.earth.atmosphere import NRLMSISE00, NRLMSISE00InputParameters
from org.orekit.bodies import CelestialBodyFactory, OneAxisEllipsoid
from org.orekit.utils import IERSConventions
from org.hipparchus.geometry.euclidean.threed import Vector3D
from org.hipparchus.ode.nonstiff import DormandPrince853Integrator


def jar_of(name):
    return Path(str(jpype.JClass(name).class_.getProtectionDomain().getCodeSource().getLocation().getPath())).name


VERSIONS = dict(orekit=jar_of('org.orekit.time.AbsoluteDate').removeprefix('orekit-').removesuffix('.jar'),
                hipparchus=jar_of('org.hipparchus.ode.nonstiff.DormandPrince853Integrator').removeprefix('hipparchus-ode-').removesuffix('.jar'),
                orekit_jpype=version('orekit_jpype'), jpype1=version('jpype1'), java=str(System.getProperty('java.version')),
                pyerfa=version('pyerfa'), numpy=version('numpy'), pymsis=version('pymsis'), nrlmsise00=version('nrlmsise00'))
assert VERSIONS['orekit'] == '13.1.9' and VERSIONS['orekit_jpype'] == '13.1.9.0' and VERSIONS['jpype1'] == '1.7.1', VERSIONS
assert VERSIONS['pymsis'] == '0.13.0' and VERSIONS['nrlmsise00'] == '0.1.2' and VERSIONS['pyerfa'] == '2.0.1.5', VERSIONS

mgr = DataContext.getDefault().getDataProvidersManager()
mgr.clearProviders()
mgr.addProvider(ZipJarCrawler(File(str(data_zip)))); mgr.addProvider(DirectoryCrawler(File(str(gdir))))
GravityFieldFactory.clearPotentialCoefficientsReaders()
GravityFieldFactory.addPotentialCoefficientsReader(ICGEMFormatReader(GFC_NAME, False))
prov = GravityFieldFactory.getNormalizedProvider(20, 20)
assert prov.getMu() == GM_FIELD and prov.getAe() == 6378136.3 and prov.getTideSystem() == TideSystem.TIDE_FREE
assert prov.getMaxDegree() == 20 and prov.getMaxOrder() == 20
GM = float(prov.getMu())

utc, tt = TimeScalesFactory.getUTC(), TimeScalesFactory.getTT()
gcrf, itrf = FramesFactory.getGCRF(), FramesFactory.getITRF(IERSConventions.IERS_2010, True)
teme_orekit = FramesFactory.getTEME()
t0 = AbsoluteDate(*EPOCH, utc)
sun, moon = CelestialBodyFactory.getSun(), CelestialBodyFactory.getMoon()
earth = OneAxisEllipsoid(ELLIPSOID['equatorialRadius'], ELLIPSOID['flattening'], itrf)
eop = FramesFactory.getEOPHistory(IERSConventions.IERS_2010, True)


@jpype.JImplements(NRLMSISE00InputParameters)
class FixedActivity:
    """ECSS moderate activity at every date: F10.7 and its average 140, the daily Ap 15 (the seven entries equal)."""
    @jpype.JOverride
    def getMinDate(self): return AbsoluteDate.PAST_INFINITY

    @jpype.JOverride
    def getMaxDate(self): return AbsoluteDate.FUTURE_INFINITY

    @jpype.JOverride
    def getDailyFlux(self, d): return ACTIVITY['f107']

    @jpype.JOverride
    def getAverageFlux(self, d): return ACTIVITY['f107a']

    @jpype.JOverride
    def getAp(self, d): return jpype.JArray(jpype.JDouble)([ACTIVITY['ap']] * 7)


MEAN = NRLMSISE00.LocalSolarTimeMode.MEAN
atm = NRLMSISE00(FixedActivity(), sun, earth, utc).withLocalSolarTimeMode(MEAN)
atm_default = NRLMSISE00(FixedActivity(), sun, earth)      # Orekit's default construction: UT1, apparent solar time
assert str(atm.getLocalSolarTimeMode()) == 'MEAN' and str(atm_default.getLocalSolarTimeMode()) == 'APPARENT'


def private(obj, cls, name):
    f = jpype.JClass(cls).class_.getDeclaredField(name); f.setAccessible(True)
    return f.get(obj)


NRL = 'org.orekit.models.earth.atmosphere.NRLMSISE00'
SW = [int(x) for x in private(atm, NRL, 'sw')]
assert SW == [1] * 24, SW
assert str(private(atm, NRL, 'ut')) == 'UTC'


def vec(v): return [float(v.getX()), float(v.getY()), float(v.getZ())]


def jd2(d, scale, name):
    c = d.getComponents(scale); dd, tc = c.getDate(), c.getTime()
    a, b = erfa.dtf2d(name, dd.getYear(), dd.getMonth(), dd.getDay(), tc.getHour(), tc.getMinute(), float(tc.getSecond()))
    return dict(a=float(a), b=float(b))


# ---- the equation of time at the epoch: apparent less mean local solar time on the Greenwich meridian, in seconds
lst_m = jpype.JClass(NRL).class_.getDeclaredMethod('localSolarTime', AbsoluteDate.class_, Vector3D.class_,
                                                   jpype.JClass('org.orekit.frames.Frame').class_, jpype.JDouble.class_)
lst_m.setAccessible(True)


def eot_seconds(d):
    p = Vector3D(7.0e6, 0.0, 0.0)          # on the Greenwich meridian, in ITRF
    app = float(lst_m.invoke(atm.withLocalSolarTimeMode(NRLMSISE00.LocalSolarTimeMode.APPARENT), d, p, itrf, jpype.JDouble(0.0)))
    mean = float(lst_m.invoke(atm.withLocalSolarTimeMode(MEAN), d, p, itrf, jpype.JDouble(0.0)))
    x = (app - mean) * 3600.0
    return (x + 43200.0) % 86400.0 - 43200.0


EOT = eot_seconds(t0)
assert abs(EOT) < 60.0, EOT
EOT_SPAN = [eot_seconds(t0.shiftedBy(86400.0 * k)) for k in range(0, LIFE_MAX_DAYS + 1, 5)]


# ---- the Earth orientation, hourly from the epoch (what the app's core is to be given)
EOP = dict(dut1=[], xp=[], yp=[])
for k in range(EOP_DAYS * 24 + 1):
    d = t0.shiftedBy(STEP * k)
    pc = eop.getPoleCorrection(d)
    EOP['dut1'].append(float(eop.getUT1MinusUTC(d))); EOP['xp'].append(float(pc.getXp())); EOP['yp'].append(float(pc.getYp()))


@jpype.JImplements(OrekitFixedStepHandler)
class Recorder:
    def __init__(self, until=None): self.states, self.times, self.until = [], [], until

    @jpype.JOverride
    def init(self, s0, t, step): pass

    @jpype.JOverride
    def finish(self, s): pass

    @jpype.JOverride
    def handleStep(self, s):
        t = float(s.getDate().durationFrom(t0))
        if self.until is not None and t > self.until + 1e-6: return
        pv = s.getPVCoordinates(gcrf)
        self.times.append(t); self.states.append(vec(pv.getPosition()) + vec(pv.getVelocity()))


@jpype.JImplements('java.util.function.ToDoubleFunction')
class BelowReentry:
    """The app's re-entry line: the distance from the centre less 6,378,137 m, less 60,000 m (negative below)."""
    @jpype.JOverride
    def applyAsDouble(self, s):
        return float(s.getPosition(gcrf).getNorm()) - REENTRY['datum'] - REENTRY['height']


def propagator(o, forces, ptol, mass, min_step=1e-3):
    tol = NumericalPropagator.tolerances(ptol, o, OrbitType.CARTESIAN)
    integ = DormandPrince853Integrator(min_step, 300.0, jpype.JArray(jpype.JDouble)(tol[0]), jpype.JArray(jpype.JDouble)(tol[1]))
    p = NumericalPropagator(integ); p.setOrbitType(OrbitType.CARTESIAN); p.setMu(GM)
    p.setInitialState(SpacecraftState(o).withMass(mass))
    for f in forces: p.addForceModel(f)
    # NRLMSISE-00 reads the day of the year as a whole number, so the drag steps at each UTC midnight: the
    # integrator is made to end its step there and start afresh (the event resets the derivatives, nothing else)
    midnights = [t0.shiftedBy(43200.0 + 86400.0 * k) for k in range(LIFE_MAX_DAYS + 1)]
    p.addEventDetector(DateDetector(jpype.JArray(TimeStamped)(midnights)).withMaxCheck(3600.0).withHandler(ResetDerivativesOnEvent()))
    return p


def end_state(s):
    pv = s.getPVCoordinates(gcrf)
    return vec(pv.getPosition()) + vec(pv.getVelocity())


hf = HolmesFeatherstoneAttractionModel(itrf, prov)
tb = [ThirdBodyAttraction(sun), ThirdBodyAttraction(moon)]


# ---- the density ingredient along a recorded GCRF trajectory
def app_inputs(d, r_gcrf):
    """The app's MsisInput at a GCRF position, formed with Orekit's frames and ellipsoid (reference tools only)."""
    p = gcrf.getStaticTransformTo(itrf, d).transformPosition(Vector3D(*r_gcrf))
    g = earth.transform(p, itrf, d)
    c = d.getComponents(utc)
    doy = int(c.getDate().getDayOfYear())
    sec = float(d.durationFrom(AbsoluteDate(c.getDate(), jpype.JClass('org.orekit.time.TimeComponents').H00, utc)))
    lon = math.degrees(math.atan2(p.getY(), p.getX()))
    return dict(doy=doy, sec=sec, alt=float(g.getAltitude()) / 1000.0, lat=math.degrees(float(g.getLatitude())), lon=lon,
                lst=((sec / 3600.0 + lon / 15.0) % 24.0 + 24.0) % 24.0, year=int(c.getDate().getYear()))


def ingredient(times, states):
    """Orekit's density along the orbit against the two references given the app's convention, drag-weighted."""
    rows = []
    for t, s in zip(times, states):
        d = t0.shiftedBy(t)
        pos = Vector3D(*s[:3])
        q = app_inputs(d, s[:3])
        pv = gcrf.getTransformTo(itrf, d).transformPVCoordinates(jpype.JClass('org.orekit.utils.PVCoordinates')(pos, Vector3D(*s[3:])))
        vr2 = float(pv.getVelocity().getNormSq())          # the velocity relative to air at rest in ITRF
        rows.append((q, vr2, float(atm.getDensity(d, pos, gcrf)), float(atm_default.getDensity(d, pos, gcrf))))
    above = [q['alt'] * 1000.0 > TOP_OF_ATMOSPHERE for q, *_ in rows]
    c = np.array([0.0 if up else gtd7d(q['year'], q['doy'], q['sec'], q['alt'], q['lat'], q['lon'], q['lst'], ACTIVITY['f107a'],
                                       ACTIVITY['f107'], ACTIVITY['ap'], flags=[1] * 24)[0][5] for (q, *_), up in zip(rows, above)])
    dates = np.array([np.datetime64(dt.datetime(q['year'], 1, 1) + dt.timedelta(days=q['doy'] - 1), 'us') + np.timedelta64(round(q['sec'] * 1e6), 'us')
                      for q, *_ in rows])
    pm = np.asarray(pymsis.calculate(dates, [q['lon'] for q, *_ in rows], [q['lat'] for q, *_ in rows], [q['alt'] for q, *_ in rows],
                                     [ACTIVITY['f107']] * len(rows), [ACTIVITY['f107a']] * len(rows), [[ACTIVITY['ap']] * 7] * len(rows),
                                     version=0))[:, 0]
    pm = np.where(np.array(above), 0.0, pm)
    w = np.array([r[1] for r in rows]); ok = np.array([r[2] for r in rows]); od = np.array([r[3] for r in rows])
    low = ~np.array(above)

    def weighted(x, ref): return float(np.sum(np.abs(x - ref) * w) / np.sum(ref * w))

    def pointwise(x, ref): return float(np.max(np.abs(x[low] / ref[low] - 1)))
    return dict(samples=len(rows), belowTop=int(low.sum()),
                weighted=dict(orekitVsC=weighted(ok, c), orekitVsPymsis=weighted(ok, pm), defaultOrekitVsC=weighted(od, c)),
                pointwise=dict(orekitVsC=pointwise(ok, c), orekitVsPymsis=pointwise(ok, pm), defaultOrekitVsC=pointwise(od, c)),
                heightKm=dict(min=float(min(q['alt'] for q, *_ in rows)), max=float(max(q['alt'] for q, *_ in rows))))


def drag_of(area, cd): return DragForce(atm, IsotropicDrag(area, cd))


# ---- item 2: level D and level H for station and transfer, one day
summary, trajectories = [], []
end = t0.shiftedBy(SPAN_DAYS * 86400.0)
for name, a, e, inc, raan, argp, nu in PF16:
    o = KeplerianOrbit(a, e, math.radians(inc), math.radians(argp), math.radians(raan), math.radians(nu), PositionAngleType.TRUE, gcrf, t0, GM)
    levels = {}
    for lab, forces in (('D', [hf] + tb), ('H', [hf] + tb + [drag_of(PF16_CRAFT['dragArea'], PF16_CRAFT['cd'])])):
        p = propagator(o, forces, TOL_FINE, PF16_CRAFT['mass']); rec = Recorder(); p.setStepHandler(STEP, rec)
        fine = end_state(p.propagate(end))
        coarse = end_state(propagator(o, forces, TOL_COARSE, PF16_CRAFT['mass']).propagate(end))
        assert len(rec.states) == SPAN_DAYS * 24 + 1 and rec.states[-1] == fine, (name, lab, len(rec.states))
        noise = dict(position=math.dist(fine[:3], coarse[:3]), velocity=math.dist(fine[3:], coarse[3:]))
        levels[lab] = dict(noise=noise, states=rec.states)
        summary.append(f'{name:9s} {lab}: noise {noise["position"]:.3e} m {noise["velocity"]:.3e} m/s')
    # the density ingredient along level H, every SAMPLE s
    p = propagator(o, [hf] + tb + [drag_of(PF16_CRAFT['dragArea'], PF16_CRAFT['cd'])], TOL_FINE, PF16_CRAFT['mass'])
    rec = Recorder(); p.setStepHandler(SAMPLE, rec); p.propagate(end)
    assert rec.states[-1] == levels['H']['states'][-1]
    ing = ingredient(rec.times, rec.states)
    hD, hH = levels['D']['states'][-1], levels['H']['states'][-1]
    size = dict(position=math.dist(hD[:3], hH[:3]), velocity=math.dist(hD[3:], hH[3:]))
    summary.append(f'{name:9s} drag term |H - D| at the end: {size["position"]:.4f} m, {size["velocity"]:.6e} m/s; ingredient {ing}')
    trajectories.append(dict(name=name, elements=dict(a=a, e=e, i=inc, raan=raan, argp=argp, nu=nu, anomaly='true', unitsOfAngles='deg'),
                             spacecraft=PF16_CRAFT, spanDays=SPAN_DAYS, step=STEP, dragTermSize=size, density=ing,
                             levels=dict(D=dict(forces='HolmesFeatherstoneAttractionModel(ITRF, degree and order 20) and ThirdBodyAttraction of the Sun and of the Moon (PF-16 level D)',
                                                **levels['D']),
                                         H=dict(forces='D and DragForce(NRLMSISE00 as above, IsotropicDrag(dragArea, cd)); no radiation pressure',
                                                **levels['H']))))


# ---- the TEME state of the epoch as the app defines TEME, with pyerfa
utc_jd = jd2(t0, utc, 'UTC')
DUT1 = float(eop.getUT1MinusUTC(t0))
ut1a, ut1b = erfa.utcut1(utc_jd['a'], utc_jd['b'], DUT1)
taia, taib = erfa.utctai(utc_jd['a'], utc_jd['b'])
tta, ttb = erfa.taitt(taia, taib)
NPB = erfa.pnm00b(tta, ttb)
GCRF_TO_TEME = erfa.rz(erfa.gst00b(ut1a, ut1b) - erfa.gmst82(ut1a, ut1b), NPB)
o2t = gcrf.getStaticTransformTo(teme_orekit, t0).getRotation().getMatrix()
O2T = np.array([[float(x) for x in row] for row in o2t])


def teme_of(s):
    r, v = np.array(s[:3]), np.array(s[3:])
    return [float(x) for x in GCRF_TO_TEME @ r] + [float(x) for x in GCRF_TO_TEME @ v]


# ---- item 3: five lifetimes under level H's forces
objects = []
for name, a, e, inc, raan, argp, nu, mass, area, cd in OBJECTS:
    o = KeplerianOrbit(a, e, math.radians(inc), math.radians(argp), math.radians(raan), math.radians(nu), PositionAngleType.TRUE, gcrf, t0, GM)
    pv0 = o.getPVCoordinates(gcrf)
    s0 = vec(pv0.getPosition()) + vec(pv0.getVelocity())
    period = 2 * math.pi * math.sqrt(float(o.getA()) ** 3 / GM)
    out = {}
    for which, ptol in (('fine', LIFE_TOL_FINE), ('coarse', LIFE_TOL_COARSE)):
        p = propagator(o, [hf] + tb + [drag_of(area, cd)], ptol, mass, LIFE_MIN_STEP)
        rev, day, every = Recorder(until=period * 7 / 8), Recorder(), Recorder()
        if which == 'fine':
            mux = p.getMultiplexer()
            mux.add(period / 8, rev); mux.add(DAY_SAMPLE, day); mux.add(60.0, every)
        p.addEventDetector(FunctionalDetector().withFunction(BelowReentry()).withMaxCheck(60.0).withThreshold(1e-3)
                           .withHandler(StopOnEvent()))
        c = time.time()
        fin = p.propagate(t0.shiftedBy(LIFE_MAX_DAYS * 86400.0))
        life = float(fin.getDate().durationFrom(t0))
        assert life < LIFE_MAX_DAYS * 86400.0 - 1, (name, life)
        h = float(fin.getPosition(gcrf).getNorm()) - REENTRY['datum']
        assert abs(h - REENTRY['height']) < 1.0, (name, h)
        out[which] = dict(lifetime=life, seconds=time.time() - c, rev=rev, day=day, every=every)
    f = out['fine']
    assert len(f['rev'].states) == 8 and abs(f['rev'].times[7] - period * 7 / 8) < 1e-6 and f['rev'].states[0] == s0, (name, f['rev'].times)
    ing = ingredient(f['every'].times, f['every'].states)
    life = f['lifetime']
    assert 20 * 86400 <= life <= 60 * 86400, (name, life / 86400)
    teme = teme_of(s0)
    ot = [float(x) for x in O2T @ np.array(s0[:3])]
    summary.append(f'{name}: lifetime {life:.3f} s ({life / 86400:.5f} d) at {LIFE_TOL_FINE:g}, {out["coarse"]["lifetime"]:.3f} s at {LIFE_TOL_COARSE:g} '
                   f'({abs(life - out["coarse"]["lifetime"]):.3f} s apart); {f["seconds"]:.0f} s; period {period:.3f} s; '
                   f'TEME (erfa, the app\'s) against Orekit\'s TEME frame {math.dist(teme[:3], ot):.4f} m; ingredient over the life {ing}')
    objects.append(dict(
        name=name, elements=dict(a=a, e=e, i=inc, raan=raan, argp=argp, nu=nu, anomaly='true', unitsOfAngles='deg'),
        spacecraft=dict(mass=mass, dragArea=area, cd=cd), areaToMass=area / mass,
        gcrf=s0, teme=teme,
        temeHow='pyerfa 2.0.1.5: gcrfToTeme = rz(gst00b(UT1) - gmst82(UT1), pnm00b(TT)) (the app\'s definition, '
                'src/astro/base/frames.ts), position and velocity turned by the same matrix (TEME taken as inertial, as the '
                'app\'s gcrfToTemeState); UT1 = utcut1(UTC, Orekit\'s UT1 - UTC at the epoch), TT = taitt(utctai(UTC))',
        temeAgainstOrekitTemeFrame=math.dist(teme[:3], ot),
        lifetime=life, lifetimeDays=life / 86400.0, lifetimeCoarse=out['coarse']['lifetime'],
        lifetimeNoise=abs(life - out['coarse']['lifetime']), period=period,
        firstRevolution=dict(times=f['rev'].times, states=f['rev'].states),
        daily=dict(times=f['day'].times, states=f['day'].states),
        density=ing))


def f17(o):
    if isinstance(o, float):
        return float(f'{o:.17g}')
    if isinstance(o, dict):
        return {k: f17(v) for k, v in o.items()}
    return [f17(v) for v in o] if isinstance(o, list) else o


EPOCH_INFO = dict(utc=EPOCH_ISO, utcJd=utc_jd, ttJd=jd2(t0, tt, 'TT'), dut1=DUT1,
                  equationOfTime=dict(seconds=EOT, how='Orekit NRLMSISE00 localSolarTime (time scale UTC), APPARENT less MEAN, at a point on the Greenwich meridian; '
                                                       'the apparent solar time leads the mean one by this'),
                  equationOfTimeEvery5Days=EOT_SPAN)
out = dict(
    script='make_drag_trajectories.py',
    generator=f'Orekit {VERSIONS["orekit"]} (orekit_jpype {VERSIONS["orekit_jpype"]}), NumericalPropagator with DormandPrince853Integrator',
    versions=VERSIONS, data=DATA, epoch=EPOCH_INFO, gm=GM, frame='GCRF',
    earth=ELLIPSOID, activity=ACTIVITY,
    atmosphere=dict(model='NRLMSISE00', construction='NRLMSISE00(FixedActivity, Sun, the ellipsoid, UTC).withLocalSolarTimeMode(MEAN)',
                    switches=SW, timeScale='UTC', localSolarTime='MEAN: UT (h) + longitude / 15', entry='GTD7D (Orekit\'s getDensity)',
                    inputParameters='F10.7 = 140, its average 140, Ap = [15] * 7 at every date',
                    air='turns with ITRF (DragForce, through the atmosphere\'s getVelocity)',
                    drag='DragForce with IsotropicDrag(dragArea, cd): -1/2 rho cd dragArea / mass |v_r| v_r'),
    integrator=dict(name='DormandPrince853Integrator', minStep=1e-3, maxStep=300.0, orbitType='CARTESIAN',
                    positionTolerance=TOL_FINE, noiseTolerance=TOL_COARSE,
                    lifetimes=dict(minStep=LIFE_MIN_STEP, positionTolerance=LIFE_TOL_FINE, noiseTolerance=LIFE_TOL_COARSE),
                    tolerances='NumericalPropagator.tolerances(positionTolerance, orbit, OrbitType.CARTESIAN)',
                    midnights='every run carries a DateDetector at each UTC midnight (ResetDerivativesOnEvent), so that a step ends '
                              'where NRLMSISE-00\'s whole-number day of the year changes the density'),
    densityIngredient=dict(how='every 10 s along the level-H orbit (every 60 s over each lifetime): sum |rho_orekit - rho_ref| |v_r|^2 / '
                               'sum rho_ref |v_r|^2, rho_ref the C release (nrlmsise00) or the NRL Fortran (pymsis) given the app\'s '
                               'convention, zero above 2,500 km; `default` is Orekit\'s default construction (UT1, apparent solar time), '
                               'for the report; pointwise is the largest |rho_orekit / rho_ref - 1| below 2,500 km'),
    eop=dict(how='FramesFactory.getEOPHistory(IERS_2010, true): getUT1MinusUTC (s), getPoleCorrection (rad), at the epoch + k * 3600 s',
             step=STEP, dut1=EOP['dut1'], xp=EOP['xp'], yp=EOP['yp']),
    stateLayout='[x, y, z, vx, vy, vz], m and m/s; GCRF unless named TEME',
    trajectories=trajectories,
    reentry=dict(**REENTRY, how='FunctionalDetector(|r| - datum - height), maxCheck 60 s, threshold 1e-3 s, StopOnEvent'),
    lifetimes=objects)
(HERE / 'orekit-drag.json').write_text(json.dumps(f17(out), indent=1) + '\n')
print(f'data set {COMMIT}: archive {DATA["archive"]["bytes"]} bytes, SHA-256 {DATA["archive"]["sha256"]}; contents {DATA["contentSha256"]}')
print('versions', VERSIONS)
print(f'epoch {EPOCH_ISO}: equation of time {EOT:.2f} s; every 5 days', [round(x, 1) for x in EOT_SPAN])
print('\n'.join(summary))
