"""Phase 3 pre-check: the reference tool's batch least-squares estimator, tried once on synthetic observations made
with the reference propagator itself (station, level D, 6 h, one fix a minute).
(1) position fixes without noise, started 1 km and 1 m/s off: is the truth recovered; (2) with seeded noise of
10 m: the residuals' RMS, the error against the formal sigmas; (3) azimuth and elevation from one site."""
import numpy as np
from ok import *
from org.orekit.estimation.leastsquares import BatchLSEstimator
from org.orekit.estimation.measurements import Position, AngularAzEl, ObservableSatellite, GroundStation
from org.orekit.propagation.conversion import NumericalPropagatorBuilder, DormandPrince853IntegratorBuilder
from org.orekit.bodies import GeodeticPoint
from org.orekit.frames import TopocentricFrame
from org.orekit.utils import Constants
from org.hipparchus.optim.nonlinear.vector.leastsquares import GaussNewtonOptimizer, LevenbergMarquardtOptimizer
from org.hipparchus.linear import QRDecomposer

name, a, e, inc, raan, argp, nu, days = ORBITS[0]
o = orbit(a, e, inc, raan, argp, nu)
forces = dict(levels(name))['D']
truth0 = np.array(pv6(SpacecraftState(o)))
SPAN, STEP = 6 * 3600.0, 60.0
p = propagator(o, forces, 1e-9)
truth = []
for k in range(int(SPAN / STEP) + 1):
    s = p.propagate(t0.shiftedBy(k * STEP)); truth.append((k * STEP, s, np.array(pv6(s))))
sat = ObservableSatellite(0)


def estimate(measurements, guess, label, optimizer='gn'):
    b = NumericalPropagatorBuilder(cart(guess), DormandPrince853IntegratorBuilder(1e-3, 300.0, 1e-6), PositionAngleType.TRUE, 1.0)
    b.setMass(MASS)
    for f in forces: b.addForceModel(f)
    opt = GaussNewtonOptimizer(QRDecomposer(1e-11), False) if optimizer == 'gn' else LevenbergMarquardtOptimizer()
    est = BatchLSEstimator(opt, [b])
    for m in measurements: est.addMeasurement(m)
    est.setParametersConvergenceThreshold(1e-4); est.setMaxIterations(30); est.setMaxEvaluations(60)
    out = est.estimate()
    y = np.array(pv6(out[0].getInitialState()))
    cov = np.array(mat(est.getPhysicalCovariances(1e-12)))
    sig = np.sqrt(np.diag(cov))
    res = []
    for em in est.getLastEstimations().values():
        ev = np.array([float(x) for x in em.getEstimatedValue()]); ob = np.array([float(x) for x in em.getObservedValue()])
        res.append(ev - ob)
    res = np.array(res)
    d = y - truth0
    print(f'{label}: iterations {est.getIterationsCount()}, evaluations {est.getEvaluationsCount()}; off the truth {np.linalg.norm(d[:3]):.3e} m, {np.linalg.norm(d[3:]):.3e} m/s; '
          f'formal sigma {np.linalg.norm(sig[:3]):.3e} m, {np.linalg.norm(sig[3:]):.3e} m/s; residual RMS per component {np.sqrt((res ** 2).mean(axis=0))}', flush=True)
    return y, cov


guess = truth0 + np.array([600.0, -600.0, 500.0, 0.6, 0.6, -0.5])
# (1) no noise
ms = [Position(s.getDate(), Vector3D(*[float(x) for x in y[:3]]), 10.0, 1.0, sat) for t, s, y in truth]
estimate(ms, guess, 'position fixes, no noise, Gauss-Newton')
try:
    estimate(ms, guess, 'position fixes, no noise, Levenberg-Marquardt', 'lm')
except Exception as ex:
    print('Levenberg-Marquardt:', type(ex).__name__, str(ex)[:300])
# (2) noise of 10 m, seeded
rng = np.random.default_rng(20261209)
ms = [Position(s.getDate(), Vector3D(*[float(x) for x in (y[:3] + rng.normal(0, 10.0, 3))]), 10.0, 1.0, sat) for t, s, y in truth]
y, cov = estimate(ms, guess, 'position fixes, noise 10 m')
d = y - truth0
print('   error over formal sigma, per component:', np.round(d / np.sqrt(np.diag(cov)), 2), '(a correct estimator gives numbers of order 1)')
# (3) angles from one site
try:
    site = GroundStation(TopocentricFrame(earth, GeodeticPoint(math.radians(13.7), math.radians(100.5), 10.0), 'site'))
    for g in ('PrimeMeridianOffset', 'PrimeMeridianDrift', 'PolarOffsetX', 'PolarDriftX', 'PolarOffsetY', 'PolarDriftY'):
        getattr(site, f'get{g}Driver')().setReferenceDate(t0)
    ms, seen = [], 0
    for t, s, yv in truth:
        el = site.getBaseFrame().getElevation(s.getPosition(gcrf), gcrf, s.getDate())
        if el > math.radians(5.0):
            m0 = AngularAzEl(site, s.getDate(), [0.0, 0.0], [1e-4, 1e-4], [1.0, 1.0], sat)
            val = m0.estimateWithoutDerivatives([s]).getEstimatedValue()
            ms.append(AngularAzEl(site, s.getDate(), [float(val[0]), float(val[1])], [1e-4, 1e-4], [1.0, 1.0], sat)); seen += 1
    print(f'   azimuth and elevation from one site: {seen} observations above 5 degrees in 6 h')
    estimate(ms, truth0 + np.array([60.0, -60.0, 50.0, 0.06, 0.06, -0.05]), 'angles from one site, no noise, started 100 m off')
except Exception as ex:
    print('angles:', type(ex).__name__, str(ex)[:400])
