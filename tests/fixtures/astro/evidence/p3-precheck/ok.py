"""Orekit 13.1.9 set up as tests/fixtures/astro/trajectories/make_trajectories.py sets it up (PF-16): the same data set,
field, frames, bodies, spacecraft, orbits and levels of force model. Imported by the scripts of this folder.
P3_DATA is the orekit-data archive, P3_OUT a scratch folder outside the repository (see README.md)."""
import hashlib, json, math, os, shutil, sys, zipfile
from pathlib import Path
import jpype, orekit_jpype

REPO = Path(__file__).resolve().parents[5]
DATA_ZIP = Path(os.environ['P3_DATA']).resolve()      # the archive of orekit-data at COMMIT
OUT = Path(os.environ['P3_OUT']).resolve()            # a scratch folder outside the repository
assert REPO != OUT and REPO not in OUT.parents, 'P3_OUT must be outside the repository'
COMMIT = '2d6edc9118983d95c51303df05db16ada90b7ee2'
GFC = REPO / 'tests/fixtures/astro/gravity/EGM2008-to-20.gfc'
GFC_SHA256 = 'a11a7dcc6fb9760783819655d195e5459522f7b1f96438ff2550754399b18621'
GFC_NAME = 'pf16-egm2008-to-20.gfc'
GM_FIELD = 398600441500000.0
MASS, SRP_AREA, CR, DRAG_AREA, CD = 1000.0, 10.0, 1.5, 10.0, 2.2
ORBITS = [('station', 6778137.0, 0.001, 51.6, 20.0, 60.0, 0.0, 1),
          ('sun-synchronous', 7078137.0, 0.001, 98.19, 80.0, 90.0, 0.0, 1),
          ('gps', 26559800.0, 0.01, 55.0, 120.0, 30.0, 0.0, 3),
          ('geostationary', 42164170.0, 0.0003, 0.05, 0.0, 0.0, 200.0, 3),
          ('transfer', 24396137.0, 0.728312, 27.0, 10.0, 178.0, 0.0, 2),
          ('molniya', 26554000.0, 0.72, 63.4, 250.0, 270.0, 180.0, 2)]
WITH_DRAG = ('station', 'transfer')

with zipfile.ZipFile(DATA_ZIP) as z:
    assert z.comment.decode().strip() == COMMIT
# the field: PF-13's excerpt with max_degree rewritten to 20, in a folder of its own, as the generator writes it
src = GFC.read_bytes()
assert hashlib.sha256(src).hexdigest() == GFC_SHA256, f'{GFC.name}: SHA-256 changed'
gdir = OUT / 'pf16-gravity'
gdir.mkdir(parents=True, exist_ok=True)
lines = []
for line in src.decode().splitlines(keepends=True):
    p_ = line.split()
    if p_ and p_[0] == 'max_degree': line = 'max_degree                  20\n'
    lines.append(line)
(gdir / GFC_NAME).write_text(''.join(lines))

orekit_jpype.initVM()
from java.io import File
from org.orekit.data import DataContext, ZipJarCrawler, DirectoryCrawler
from org.orekit.frames import FramesFactory
from org.orekit.time import AbsoluteDate, TimeScalesFactory
from org.orekit.orbits import CartesianOrbit, KeplerianOrbit, PositionAngleType, OrbitType
from org.orekit.propagation import SpacecraftState
from org.orekit.propagation.numerical import NumericalPropagator
from org.orekit.forces.gravity import HolmesFeatherstoneAttractionModel, ThirdBodyAttraction
from org.orekit.forces.gravity.potential import GravityFieldFactory, ICGEMFormatReader
from org.orekit.forces.radiation import SolarRadiationPressure, IsotropicRadiationSingleCoefficient
from org.orekit.forces.drag import DragForce, IsotropicDrag
from org.orekit.models.earth.atmosphere import SimpleExponentialAtmosphere
from org.orekit.bodies import CelestialBodyFactory, OneAxisEllipsoid
from org.orekit.utils import IERSConventions, PVCoordinates
from org.hipparchus.geometry.euclidean.threed import Vector3D
from org.hipparchus.ode.nonstiff import DormandPrince853Integrator

mgr = DataContext.getDefault().getDataProvidersManager()
mgr.clearProviders()
mgr.addProvider(ZipJarCrawler(File(str(DATA_ZIP)))); mgr.addProvider(DirectoryCrawler(File(str(gdir))))
GravityFieldFactory.clearPotentialCoefficientsReaders()
GravityFieldFactory.addPotentialCoefficientsReader(ICGEMFormatReader(GFC_NAME, False))
prov = GravityFieldFactory.getNormalizedProvider(20, 20)
prov2 = GravityFieldFactory.getNormalizedProvider(2, 0)
GM = float(prov.getMu())
assert GM == GM_FIELD
utc, tt = TimeScalesFactory.getUTC(), TimeScalesFactory.getTT()
gcrf, itrf = FramesFactory.getGCRF(), FramesFactory.getITRF(IERSConventions.IERS_2010, True)
t0 = AbsoluteDate(2024, 3, 20, 12, 0, 0.0, utc)
sun, moon = CelestialBodyFactory.getSun(), CelestialBodyFactory.getMoon()
earth = OneAxisEllipsoid(6378137.0, 1 / 298.257223563, itrf)
hf = HolmesFeatherstoneAttractionModel(itrf, prov)
hf2 = HolmesFeatherstoneAttractionModel(itrf, prov2)
tb = [ThirdBodyAttraction(sun), ThirdBodyAttraction(moon)]
srp = SolarRadiationPressure(sun, earth, IsotropicRadiationSingleCoefficient(SRP_AREA, CR))
drag = DragForce(SimpleExponentialAtmosphere(earth, 3.0e-12, 400e3, 60e3), IsotropicDrag(DRAG_AREA, CD))


def levels(name):
    L = [('A', []), ('B', [hf2]), ('C', [hf]), ('D', [hf] + tb), ('E', [hf] + tb + [srp])]
    if name in WITH_DRAG: L += [('F', [hf] + tb + [srp, drag]), ('G', [hf] + tb + [drag])]
    return L


def orbit(a, e, inc, raan, argp, nu):
    return KeplerianOrbit(a, e, math.radians(inc), math.radians(argp), math.radians(raan), math.radians(nu), PositionAngleType.TRUE, gcrf, t0, GM)


def cart(y):
    return CartesianOrbit(PVCoordinates(Vector3D(float(y[0]), float(y[1]), float(y[2])), Vector3D(float(y[3]), float(y[4]), float(y[5]))), gcrf, t0, GM)


def pv6(s):
    pv = s.getPVCoordinates(gcrf); q, w = pv.getPosition(), pv.getVelocity()
    return [float(q.getX()), float(q.getY()), float(q.getZ()), float(w.getX()), float(w.getY()), float(w.getZ())]


def propagator(o, forces, ptol, mass=MASS, maxstep=300.0):
    tol = NumericalPropagator.tolerances(ptol, o, OrbitType.CARTESIAN)
    integ = DormandPrince853Integrator(1e-3, maxstep, jpype.JArray(jpype.JDouble)(tol[0]), jpype.JArray(jpype.JDouble)(tol[1]))
    p = NumericalPropagator(integ); p.setOrbitType(OrbitType.CARTESIAN); p.setMu(GM)
    p.setInitialState(SpacecraftState(o).withMass(mass))
    for f in forces: p.addForceModel(f)
    return p


def mat(m):
    return [[float(m.getEntry(i, j)) for j in range(m.getColumnDimension())] for i in range(m.getRowDimension())]
