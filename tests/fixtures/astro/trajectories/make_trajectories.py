"""PF-16 fixtures: reference trajectories of six orbits from Orekit, at six levels of force model, and the
ties that hold the reference to the base's own modules one ingredient at a time (plan S20 wave 2, Task 4).

    python3 -m venv pf16-env        # outside the repository
    pf16-env/bin/pip install -r tests/fixtures/astro/trajectories/requirements-orekit.txt   # it includes ../requirements.txt
    pf16-env/bin/python tests/fixtures/astro/trajectories/make_trajectories.py <orekit-data zip> <a scratch folder>

The zip is the archive of https://gitlab.orekit.org/orekit/orekit-data at commit COMMIT below; its comment holds
the commit id, which is checked. The scratch folder (outside the repository) receives the gravity file Orekit
reads. Java 17 or later must be on the path (Java 21 was used). See README.md beside this script.

Writes, beside this script:
  orekit-<name>.json  for each of the six orbits: the versions, the data set, the elements, the spacecraft, and for
                      each level (A to E; F and G for station and transfer) the GCRF state every 3,600 s from
                      the epoch to the end of the span, with the
                      level's noise (the end state at a position tolerance of 1e-7 m against 1e-9 m);
  orekit-ties.json    (i) the level-C field's acceleration at 200 Earth-fixed points, (ii) Orekit's UT1 - UTC, pole
                      and GCRF -> ITRF matrix at 73 hourly instants, (iii) its geocentric Sun and Moon at the same
                      instants, (iv) the constants of its third-body and radiation terms.
It prints, for each orbit, the eclipses Orekit's own geometry finds on level E (not stored).
"""
import hashlib, json, math, os, shutil, sys, zipfile
from importlib.metadata import version
from pathlib import Path
import erfa
import jpype, orekit_jpype

COMMIT = '2d6edc9118983d95c51303df05db16ada90b7ee2'
HERE = Path(__file__).resolve().parent
GFC = HERE.parent / 'gravity' / 'EGM2008-to-20.gfc'
GFC_SHA256 = 'a11a7dcc6fb9760783819655d195e5459522f7b1f96438ff2550754399b18621'
GFC_NAME = 'pf16-egm2008-to-20.gfc'          # the name Orekit's reader matches; no member of the data set has it
GM_FIELD = 398600441500000.0
STEP = 3600.0
MASS, SRP_AREA, CR, DRAG_AREA, CD = 1000.0, 10.0, 1.5, 10.0, 2.2
ELLIPSOID = dict(equatorialRadius=6378137.0, flattening=1 / 298.257223563)
ATMOSPHERE = dict(model='SimpleExponentialAtmosphere', rho0=3.0e-12, h0=400e3, scaleHeight=60e3)
TOL_FINE, TOL_COARSE = 1e-9, 1e-7
# name, a (m), e, i, node, perigee, true anomaly (deg), span (days); the table of the work plan
ORBITS = [('station', 6778137.0, 0.001, 51.6, 20.0, 60.0, 0.0, 1),
          ('sun-synchronous', 7078137.0, 0.001, 98.19, 80.0, 90.0, 0.0, 1),
          ('gps', 26559800.0, 0.01, 55.0, 120.0, 30.0, 0.0, 3),
          ('geostationary', 42164170.0, 0.0003, 0.05, 0.0, 0.0, 200.0, 3),
          ('transfer', 24396137.0, 0.728312, 27.0, 10.0, 178.0, 0.0, 2),
          ('molniya', 26554000.0, 0.72, 63.4, 250.0, 270.0, 180.0, 2)]
WITH_DRAG = ('station', 'transfer')

data_zip, scratch = Path(sys.argv[1]).resolve(), Path(sys.argv[2]).resolve()

# ---- the data set: the commit in the archive's comment, the archive's hash, and a hash of its contents
with zipfile.ZipFile(data_zip) as z:
    comment = z.comment.decode().strip()
    assert comment == COMMIT, f'{data_zip.name}: the comment is {comment!r}, expected {COMMIT}'
    members = sorted(n for n in z.namelist() if not n.endswith('/'))
    # the hash of the contents leaves out the archive's top folder, which the host names after the ref asked for
    content = hashlib.sha256()
    for n in members:
        content.update(n.split('/', 1)[1].encode() + b'\0' + hashlib.sha256(z.read(n)).hexdigest().encode() + b'\n')
    assert not any(os.path.basename(n) == GFC_NAME for n in members)
raw = data_zip.read_bytes()
DATA = dict(repository='https://gitlab.orekit.org/orekit/orekit-data', commit=COMMIT,
            archive=dict(bytes=len(raw), sha256=hashlib.sha256(raw).hexdigest()),
            contentSha256=content.hexdigest(), files=len(members),
            contentHow='SHA-256 of the files sorted by path, top folder removed: per file the path, NUL, its SHA-256 in hex, newline')

# ---- the field: Task 1's excerpt, max_degree rewritten to 20, in a folder of its own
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
from org.orekit.orbits import CartesianOrbit, KeplerianOrbit, PositionAngleType, OrbitType
from org.orekit.propagation import SpacecraftState
from org.orekit.propagation.numerical import NumericalPropagator
from org.orekit.propagation.sampling import OrekitFixedStepHandler
from org.orekit.propagation.events import EclipseDetector, EventsLogger
from org.orekit.propagation.events.handlers import ContinueOnEvent
from org.orekit.forces.gravity import HolmesFeatherstoneAttractionModel, ThirdBodyAttraction
from org.orekit.forces.gravity.potential import GravityFieldFactory, ICGEMFormatReader, TideSystem
from org.orekit.forces.radiation import SolarRadiationPressure, IsotropicRadiationSingleCoefficient
from org.orekit.forces.drag import DragForce, IsotropicDrag
from org.orekit.models.earth.atmosphere import SimpleExponentialAtmosphere
from org.orekit.bodies import CelestialBodyFactory, OneAxisEllipsoid
from org.orekit.utils import IERSConventions, Constants, OccultationEngine, PVCoordinates
from org.hipparchus.geometry.euclidean.threed import Vector3D
from org.hipparchus.ode.nonstiff import DormandPrince853Integrator


def jar_of(name):
    return Path(str(jpype.JClass(name).class_.getProtectionDomain().getCodeSource().getLocation().getPath())).name


VERSIONS = dict(orekit=jar_of('org.orekit.time.AbsoluteDate').removeprefix('orekit-').removesuffix('.jar'),
                hipparchus=jar_of('org.hipparchus.ode.nonstiff.DormandPrince853Integrator').removeprefix('hipparchus-ode-').removesuffix('.jar'),
                orekit_jpype=version('orekit_jpype'), jpype1=version('jpype1'), java=str(System.getProperty('java.version')),
                pyerfa=version('pyerfa'))
assert VERSIONS['orekit'] == '13.1.9' and VERSIONS['orekit_jpype'] == '13.1.9.0' and VERSIONS['jpype1'] == '1.7.1', VERSIONS

mgr = DataContext.getDefault().getDataProvidersManager()
mgr.clearProviders()
mgr.addProvider(ZipJarCrawler(File(str(data_zip)))); mgr.addProvider(DirectoryCrawler(File(str(gdir))))
GravityFieldFactory.clearPotentialCoefficientsReaders()
GravityFieldFactory.addPotentialCoefficientsReader(ICGEMFormatReader(GFC_NAME, False))
prov = GravityFieldFactory.getNormalizedProvider(20, 20)
prov2 = GravityFieldFactory.getNormalizedProvider(2, 0)
for p in (prov, prov2):
    assert p.getMu() == GM_FIELD and p.getAe() == 6378136.3 and p.getTideSystem() == TideSystem.TIDE_FREE
assert prov.getMaxDegree() == 20 and prov.getMaxOrder() == 20 and prov2.getMaxDegree() == 2 and prov2.getMaxOrder() == 0
GM, RADIUS = float(prov.getMu()), float(prov.getAe())

utc, tt = TimeScalesFactory.getUTC(), TimeScalesFactory.getTT()
gcrf, itrf = FramesFactory.getGCRF(), FramesFactory.getITRF(IERSConventions.IERS_2010, True)
t0 = AbsoluteDate(2024, 3, 20, 12, 0, 0.0, utc)
sun, moon = CelestialBodyFactory.getSun(), CelestialBodyFactory.getMoon()
earth = OneAxisEllipsoid(ELLIPSOID['equatorialRadius'], ELLIPSOID['flattening'], itrf)


def vec(v): return dict(x=float(v.getX()), y=float(v.getY()), z=float(v.getZ()))


def jd2(d, scale, name):
    c = d.getComponents(scale); dd, tc = c.getDate(), c.getTime()
    a, b = erfa.dtf2d(name, dd.getYear(), dd.getMonth(), dd.getDay(), tc.getHour(), tc.getMinute(), float(tc.getSecond()))
    return dict(a=float(a), b=float(b))


def halton(i, b):
    f, r = 1.0, 0.0
    while i > 0: f /= b; r += f * (i % b); i //= b
    return r


# ---- (i) the field at 200 Earth-fixed points: the central term plus Holmes-Featherstone's gradient
hf = HolmesFeatherstoneAttractionModel(itrf, prov)
points = []
for i in range(1, 201):
    lat = math.asin(2 * halton(i, 2) - 1); lon = math.pi * (2 * halton(i, 3) - 1)
    d = RADIUS + 200e3 + 35.8e6 * halton(i, 5) ** 2
    r = (d * math.cos(lat) * math.cos(lon), d * math.cos(lat) * math.sin(lon), d * math.sin(lat))
    g = hf.gradient(t0, Vector3D(*r), GM)
    n3 = math.sqrt(r[0] ** 2 + r[1] ** 2 + r[2] ** 2) ** 3
    points.append(dict(r=dict(x=r[0], y=r[1], z=r[2]), a=dict(x=-GM * r[0] / n3 + g[0], y=-GM * r[1] / n3 + g[1], z=-GM * r[2] / n3 + g[2])))

# ---- (ii) and (iii): hourly for 72 hours
eop = FramesFactory.getEOPHistory(IERSConventions.IERS_2010, True)
frames, sunmoon = [], []
probe = Vector3D(1.0e7, -2.0e6, 3.0e6)
for k in range(73):
    d = t0.shiftedBy(STEP * k)
    rot = gcrf.getTransformTo(itrf, d).getRotation()
    M = [[float(x) for x in row] for row in rot.getMatrix()]
    # the matrix turns GCRF components into ITRF components: checked against the transform itself
    q = gcrf.getStaticTransformTo(itrf, d).transformPosition(probe)
    mq = [sum(M[i][j] * (probe.getX(), probe.getY(), probe.getZ())[j] for j in range(3)) for i in range(3)]
    assert max(abs(mq[0] - q.getX()), abs(mq[1] - q.getY()), abs(mq[2] - q.getZ())) < 1e-6
    pc = eop.getPoleCorrection(d)
    frames.append(dict(utc=jd2(d, utc, 'UTC'), dut1=float(eop.getUT1MinusUTC(d)), xp=float(pc.getXp()), yp=float(pc.getYp()),
                       gcrfToItrf=[x for row in M for x in row]))
    sunmoon.append(dict(tt=jd2(d, tt, 'TT'), sun=vec(sun.getPosition(d, gcrf)), moon=vec(moon.getPosition(d, gcrf))))

# ---- (iv) the constants of the third-body and radiation terms
srp = SolarRadiationPressure(sun, earth, IsotropicRadiationSingleCoefficient(SRP_AREA, CR))
drag = DragForce(SimpleExponentialAtmosphere(earth, ATMOSPHERE['rho0'], ATMOSPHERE['h0'], ATMOSPHERE['scaleHeight']), IsotropicDrag(DRAG_AREA, CD))


def private(cls, obj, name):
    f = jpype.JClass(cls).class_.getDeclaredField(name); f.setAccessible(True)
    return float(f.get(obj))


SRP = 'org.orekit.forces.radiation.SolarRadiationPressure'
d_ref, p_ref, k_ref = private(SRP, None, 'D_REF'), private(SRP, None, 'P_REF'), private(SRP, srp, 'kRef')
assert k_ref == p_ref * d_ref * d_ref
engines = list(srp.getOccultingBodies())
assert len(engines) == 1
eng = engines[0]
occ = eng.getOcculting()
# the pressure as the force applies it: a sunlit state 1e8 m from the Earth, on the side towards the Sun
ps = sun.getPosition(t0, gcrf); us = ps.normalize()
pos =us.scalarMultiply(1.0e8); vel = Vector3D.crossProduct(us, Vector3D.PLUS_K).normalize().scalarMultiply(2000.0)
st = SpacecraftState(CartesianOrbit(PVCoordinates(pos, vel), gcrf, t0, GM)).withMass(MASS)
assert srp.getLightingRatio(st) == 1.0
acc = srp.acceleration(st, srp.getParameters(t0))
dist2 = pos.subtract(ps).getNormSq()
k_measured = acc.getNorm() * MASS / (CR * SRP_AREA) * dist2
CONSTANTS = dict(
    sunGm=dict(value=float(sun.getGM()), unit='m^3/s^2', source='object', how='CelestialBodyFactory.getSun().getGM(), from the DE-440 file of the data set'),
    moonGm=dict(value=float(moon.getGM()), unit='m^3/s^2', source='object', how='CelestialBodyFactory.getMoon().getGM(), from the DE-440 file of the data set'),
    radiation=dict(
        referenceDistance=dict(value=d_ref, unit='m', source='object', how='SolarRadiationPressure.D_REF, a private static field read by reflection'),
        referencePressure=dict(value=p_ref, unit='N/m^2', source='object', how='SolarRadiationPressure.P_REF, a private static field read by reflection'),
        kRef=dict(value=k_ref, unit='N', source='object', how='the field kRef of the force object = P_REF * D_REF^2; the pressure at a distance d is kRef / d^2 times the lighting ratio'),
        kRefFromAcceleration=dict(value=k_measured, unit='N', source='object',
                                  how='|acceleration| * mass / (Cr * area) * d^2 for a sunlit state 1e8 m from the Earth towards the Sun at the epoch'),
        sunRadius=dict(value=float(eng.getOccultedRadius()), unit='m', source='object', how='the occultation engine of the force object: getOccultedRadius() (Constants.SUN_RADIUS)'),
        occultingBody=dict(equatorialRadius=float(occ.getEquatorialRadius()), flattening=float(occ.getFlattening()), source='object',
                           how='the occultation engine of the force object: getOcculting(), the OneAxisEllipsoid given to the force'),
        shadowModel=dict(source='documentation',
                         how='the source of SolarRadiationPressure.java and OccultationEngine.java at the tag 13.1.9 (gitlab.orekit.org/orekit/orekit)',
                         text='conical, with umbra and penumbra; the Earth is the only occulting body. From the spacecraft, the occultation engine takes '
                              'the separation between the directions of the Sun and of the Earth\'s centre, the angular radius of the Earth\'s limb '
                              '(the ellipsoid\'s limb in the plane through the spacecraft and the Sun) and the Sun\'s apparent radius. The lighting '
                              'ratio is 0 in the umbra (separation - limb + sun <= 1e-10 rad), 1 outside the penumbra (separation - limb - sun >= '
                              '-1e-10 rad), and between them 1 minus the area of the overlap of the two discs over the area of the Sun\'s disc. '
                              'The force is lighting ratio * kRef / |r_sat - r_sun|^2 along the Sun-to-spacecraft direction, times Cr * area / mass.')),
)
assert abs(k_measured / k_ref - 1) < 1e-12, (k_measured, k_ref)


# ---- the trajectories
@jpype.JImplements(OrekitFixedStepHandler)
class Recorder:
    def __init__(self): self.states = []

    @jpype.JOverride
    def init(self, s0, t, step): pass

    @jpype.JOverride
    def finish(self, s): pass

    @jpype.JOverride
    def handleStep(self, s):
        pv = s.getPVCoordinates(gcrf); q, w = pv.getPosition(), pv.getVelocity()
        self.states.append([float(q.getX()), float(q.getY()), float(q.getZ()), float(w.getX()), float(w.getY()), float(w.getZ())])


def propagator(o, forces, ptol):
    tol = NumericalPropagator.tolerances(ptol, o, OrbitType.CARTESIAN)
    integ = DormandPrince853Integrator(1e-3, 300.0, jpype.JArray(jpype.JDouble)(tol[0]), jpype.JArray(jpype.JDouble)(tol[1]))
    p = NumericalPropagator(integ); p.setOrbitType(OrbitType.CARTESIAN); p.setMu(GM)
    p.setInitialState(SpacecraftState(o).withMass(MASS))
    for f in forces: p.addForceModel(f)
    return p


def run(o, forces, ptol, end, record):
    p = propagator(o, forces, ptol)
    rec = Recorder()
    if record: p.setStepHandler(STEP, rec)
    pv = p.propagate(end).getPVCoordinates(gcrf); q, w = pv.getPosition(), pv.getVelocity()
    return [float(q.getX()), float(q.getY()), float(q.getZ()), float(w.getX()), float(w.getY()), float(w.getZ())], rec.states


def eclipses(o, forces, end):
    """Orekit's own shadow geometry along the level-E trajectory: time in the penumbra and in the umbra, and crossings."""
    p = propagator(o, forces, TOL_FINE)
    engine = OccultationEngine(sun, Constants.SUN_RADIUS, earth)
    pen = EclipseDetector(engine).withPenumbra().withMaxCheck(10.0).withThreshold(1e-6).withHandler(ContinueOnEvent())
    umb = EclipseDetector(engine).withUmbra().withMaxCheck(10.0).withThreshold(1e-6).withHandler(ContinueOnEvent())
    logs = dict(shadow=EventsLogger(), umbra=EventsLogger())
    p.addEventDetector(logs['shadow'].monitorDetector(pen)); p.addEventDetector(logs['umbra'].monitorDetector(umb))
    s0 = p.getInitialState()
    p.propagate(end)
    total = end.durationFrom(t0)
    out = {}
    for name, det in (('shadow', pen), ('umbra', umb)):
        inside, since, time_in, n = det.g(s0) < 0, 0.0, 0.0, 0
        for ev in logs[name].getLoggedEvents():
            t = ev.getState().getDate().durationFrom(t0); n += 1
            if ev.isIncreasing():                    # leaving
                time_in += t - since; inside = False
            else:
                since, inside = t, True
        if inside: time_in += total - since
        out[name] = (time_in, n, det.g(s0) < 0)
    return out


def f17(o):
    if isinstance(o, float):
        return float(f'{o:.17g}')
    if isinstance(o, dict):
        return {k: f17(v) for k, v in o.items()}
    return [f17(v) for v in o] if isinstance(o, list) else o


def write(path, obj):
    path.write_text(json.dumps(f17(obj), indent=1) + '\n')


COMMON = dict(script='make_trajectories.py', versions=VERSIONS, data=DATA)
tb = [ThirdBodyAttraction(sun), ThirdBodyAttraction(moon)]
hf2 = HolmesFeatherstoneAttractionModel(itrf, prov2)
LEVEL_TEXT = dict(A='two-body, GM of the field', B='A and HolmesFeatherstoneAttractionModel(ITRF, the provider of degree 2, order 0)',
                  C='HolmesFeatherstoneAttractionModel(ITRF, the provider of degree and order 20) in place of B\'s',
                  D='C and ThirdBodyAttraction of the Sun and of the Moon (CelestialBodyFactory, DE-440)',
                  E='D and SolarRadiationPressure(Sun, the ellipsoid, IsotropicRadiationSingleCoefficient(10, 1.5))',
                  F='E and DragForce(SimpleExponentialAtmosphere(the ellipsoid, 3.0e-12, 400e3, 60e3), IsotropicDrag(10, 2.2))',
                  G='D and the DragForce of F, without radiation pressure (drag alone on top of D)')
summary = []
for name, a, e, inc, raan, argp, nu, days in ORBITS:
    # Orekit's constructor takes (a, e, i, argument of perigee, node, anomaly): the node comes after the perigee
    o = KeplerianOrbit(a, e, math.radians(inc), math.radians(argp), math.radians(raan), math.radians(nu), PositionAngleType.TRUE, gcrf, t0, GM)
    end = t0.shiftedBy(days * 86400.0)
    levels = [('A', []), ('B', [hf2]), ('C', [hf]), ('D', [hf] + tb), ('E', [hf] + tb + [srp])]
    if name in WITH_DRAG: levels += [('F', [hf] + tb + [srp, drag]), ('G', [hf] + tb + [drag])]
    out = {}
    for lab, forces in levels:
        fine, states = run(o, forces, TOL_FINE, end, True)
        coarse, _ = run(o, forces, TOL_COARSE, end, False)
        assert len(states) == days * 24 + 1 and states[-1] == fine, (name, lab, len(states))
        noise = dict(position=math.dist(fine[:3], coarse[:3]), velocity=math.dist(fine[3:], coarse[3:]))
        out[lab] = dict(forces=LEVEL_TEXT[lab], noise=noise, states=states)
        summary.append(f'{name:16s} {lab}: noise {noise["position"]:.2e} m {noise["velocity"]:.2e} m/s')
    ecl = eclipses(o, [hf] + tb + [srp], end)
    (ts, ns, s0), (tu, nu_, u0) = ecl['shadow'], ecl['umbra']
    summary.append(f'{name:16s} eclipses (level E, Orekit\'s conical geometry): in shadow at the epoch {s0}; {ns} penumbra edges crossed, '
                   f'{nu_} umbra edges; {ts:.1f} s in shadow, {tu:.1f} s in umbra, {ts - tu:.1f} s in penumbra, '
                   f'{(ts - tu) / (days * 86400.0):.4e} of the span')
    write(HERE / f'orekit-{name}.json', dict(
        generator=f'Orekit {VERSIONS["orekit"]} (orekit_jpype {VERSIONS["orekit_jpype"]}), NumericalPropagator with DormandPrince853Integrator',
        **COMMON, name=name,
        epoch=dict(utc='2024-03-20T12:00:00Z', utcJd=jd2(t0, utc, 'UTC'), ttJd=jd2(t0, tt, 'TT')),
        frame='GCRF', elements=dict(a=a, e=e, i=inc, raan=raan, argp=argp, nu=nu, anomaly='true', unitsOfAngles='deg'),
        gm=GM, spanDays=days, step=STEP,
        spacecraft=dict(mass=MASS, srpArea=SRP_AREA, cr=CR, dragArea=DRAG_AREA, cd=CD),
        earth=ELLIPSOID, atmosphere=ATMOSPHERE,
        integrator=dict(name='DormandPrince853Integrator', minStep=1e-3, maxStep=300.0, orbitType='CARTESIAN',
                        positionTolerance=TOL_FINE, noiseTolerance=TOL_COARSE,
                        tolerances='NumericalPropagator.tolerances(positionTolerance, orbit, OrbitType.CARTESIAN)',
                        states='a fixed-step handler every 3,600 s on the run at positionTolerance (the integrator\'s own interpolation)',
                        noise='|end state at noiseTolerance - end state at positionTolerance|, position and velocity'),
        stateLayout='[x, y, z, vx, vy, vz], GCRF, m and m/s, at the epoch + k * step',
        levels=out))

write(HERE / 'orekit-ties.json', dict(
    generator=f'Orekit {VERSIONS["orekit"]} (orekit_jpype {VERSIONS["orekit_jpype"]})', **COMMON,
    epoch=dict(utc='2024-03-20T12:00:00Z'),
    field=dict(file='../gravity/EGM2008-to-20.gfc', sha256=GFC_SHA256, degree=20, order=20, gm=GM, radius=RADIUS, tideSystem='TIDE_FREE',
               frame='ITRF (the field\'s own frame); positions in m, accelerations in m/s^2',
               how='-GM r / |r|^3 + HolmesFeatherstoneAttractionModel.gradient(epoch, r, GM)',
               sampling='i = 1..200: lat = asin(2 H2(i) - 1), lon = pi (2 H3(i) - 1), distance = radius + 200e3 + 35.8e6 H5(i)^2',
               points=points),
    frames=dict(how='FramesFactory.getEOPHistory(IERS_2010, true): getUT1MinusUTC, getPoleCorrection (rad); '
                    'GCRF.getTransformTo(ITRF(IERS_2010, true)).getRotation().getMatrix(), row-major, GCRF components to ITRF components',
                instants=frames),
    sunMoon=dict(how='CelestialBodyFactory.getSun() / getMoon().getPosition(date, GCRF): geocentric, geometric, m', instants=sunmoon),
    constants=CONSTANTS))

print(f'data set {COMMIT}: archive {DATA["archive"]["bytes"]} bytes, SHA-256 {DATA["archive"]["sha256"]}; contents {DATA["contentSha256"]} ({DATA["files"]} files)')
print('versions', VERSIONS)
print('constants: sun GM', CONSTANTS['sunGm']['value'], 'moon GM', CONSTANTS['moonGm']['value'], 'D_REF', d_ref, 'P_REF', p_ref, 'kRef', k_ref, 'measured', k_measured)
print('\n'.join(summary))
