"""Candidate A: Orekit 13.1.9 IodLambert.estimate and control.heuristics.lambert.LambertSolver.
-> orekit_results.json   (v1/v2 as doubles, or 'null', or the exception)"""
import json, sys, os
from importlib.metadata import version
from pathlib import Path
import orekit_jpype, jpype
orekit_jpype.initVM()
from java.io import File
from java.lang import System
from org.orekit.data import DataContext, ZipJarCrawler
mgr = DataContext.getDefault().getDataProvidersManager()
mgr.addProvider(ZipJarCrawler(File(os.path.abspath(os.environ['P3_DATA']))))
from org.orekit.frames import FramesFactory
from org.orekit.time import AbsoluteDate
from org.orekit.estimation.iod import IodLambert
from org.hipparchus.geometry.euclidean.threed import Vector3D

def jar_of(name):
    return Path(str(jpype.JClass(name).class_.getProtectionDomain().getCodeSource().getLocation().getPath())).name
VERSIONS = dict(orekit=jar_of('org.orekit.time.AbsoluteDate'), hipparchus=jar_of('org.hipparchus.geometry.euclidean.threed.Vector3D'),
                orekit_jpype=version('orekit_jpype'), jpype1=version('jpype1'), java=str(System.getProperty('java.version')))
try:
    from org.orekit.control.heuristics.lambert import LambertSolver, LambertBoundaryConditions
    HAVE_NEW = True
except Exception as ex:
    HAVE_NEW = False; VERSIONS['LambertSolver_import_error'] = repr(ex)
VERSIONS['has_control_heuristics_lambert'] = HAVE_NEW

frame = FramesFactory.getGCRF()
t1 = AbsoluteDate.J2000_EPOCH

def vec(v):
    return [float(v.getX()), float(v.getY()), float(v.getZ())]

def call(fn):
    try:
        return fn()
    except jpype.JException as ex:
        return dict(exception=str(ex.getClass().getName()), message=str(ex.getMessage()))
    except Exception as ex:
        return dict(exception=type(ex).__name__, message=str(ex))

def iod(mu, p1, p2, t2, posigrade, n):
    o = IodLambert(mu).estimate(frame, posigrade, n, p1, t1, p2, t2)
    if o is None:
        return 'null'
    return dict(v1=vec(o.getPVCoordinates().getVelocity()), orbit_type=str(o.getType()))

def new(mu, p1, p2, t2, posigrade, n):
    bv = LambertSolver(mu).solve(posigrade, n, LambertBoundaryConditions(t1, p1, t2, p2, frame))
    if bv is None:
        return 'null'
    return dict(v1=vec(bv.getInitialVelocity()), v2=vec(bv.getTerminalVelocity()))

problems = json.load(open('cases.json'))
res = {}
for p in problems:
    p1 = Vector3D(*p['r1']); p2 = Vector3D(*p['r2'])
    t2 = t1.shiftedBy(p['dt'])
    dt_back = float(t2.durationFrom(t1))
    out = dict(dt_seen_by_orekit=dt_back, dt_exact=(dt_back == p['dt']))
    for posigrade in (True, False):
        for n in (0, 1, 2, 3, -1, -2):
            key = '%s|%d' % ('T' if posigrade else 'F', n)
            out['iod|' + key] = call(lambda: iod(p['mu'], p1, p2, t2, posigrade, n))
            if HAVE_NEW:
                out['new|' + key] = call(lambda: new(p['mu'], p1, p2, t2, posigrade, n))
    res[p['id']] = out

# odd inputs: zero and negative time, identical positions
odd = {}
p = problems[60]
p1 = Vector3D(*p['r1']); p2 = Vector3D(*p['r2'])
for name, a, b, dt in (('dt=0', p1, p2, 0.0), ('dt=-100', p1, p2, -100.0), ('r1==r2, dt=5000', p1, p1, 5000.0)):
    t2 = t1.shiftedBy(dt)
    odd[name] = dict(iod=call(lambda: iod(p['mu'], a, b, t2, True, 0)))
    if HAVE_NEW:
        odd[name]['new'] = call(lambda: new(p['mu'], a, b, t2, True, 0))
json.dump(dict(versions=VERSIONS, results=res, odd_inputs=odd), open('orekit_results.json', 'w'), indent=1)
print(VERSIONS); print(json.dumps(odd, indent=1))
print('dt exact for all:', all(r['dt_exact'] for r in res.values()))
