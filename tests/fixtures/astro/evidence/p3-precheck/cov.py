"""Phase 3 pre-check: the reference propagator's covariance (StateCovarianceMatrixProvider), tried once.
(1) it equals Phi P0 Phi^T with the reference's own matrix; (2) turned into radial, along-track, cross-track sigmas
(LOFType.QSW); (3) against a seeded Monte Carlo of 4,000 samples flown by the reference's exact Kepler propagator
(level A only), which measures what the linear model leaves out together with the sampling error."""
import numpy as np
from ok import *
from org.orekit.propagation import StateCovariance, StateCovarianceMatrixProvider
from org.orekit.propagation.analytical import KeplerianPropagator
from org.orekit.frames import LOFType
from org.hipparchus.linear import MatrixUtils

name, a, e, inc, raan, argp, nu, days = ORBITS[0]
o = orbit(a, e, inc, raan, argp, nu)
P0 = np.diag([100.0 ** 2] * 3 + [0.1 ** 2] * 3)


def jmat(M): return MatrixUtils.createRealMatrix(jpype.JArray(jpype.JDouble, 2)(M.tolist()))


def lof(cov, state): return np.array(mat(cov.changeCovarianceFrame(state.getOrbit(), LOFType.QSW).getMatrix()))


for lab, forces in levels(name):
    if lab not in ('A', 'D', 'G'): continue
    for hours in (1.5, 6, 24):
        p = propagator(o, forces, 1e-9)
        h = p.setupMatricesComputation('stm', None, None)
        prov_c = StateCovarianceMatrixProvider('cov', 'stm', h,
                                               StateCovariance(jmat(P0), t0, gcrf, OrbitType.CARTESIAN, PositionAngleType.TRUE))
        p.addAdditionalDataProvider(prov_c)
        s = p.propagate(t0.shiftedBy(hours * 3600.0))
        cov = prov_c.getStateCovariance(s)
        C = np.array(mat(cov.getMatrix())); Phi = np.array(mat(h.getStateTransitionMatrix(s)))
        lin = Phi @ P0 @ Phi.T
        rtn = lof(cov, s); sig = np.sqrt(np.diag(rtn))
        line = f'{name} {lab} {hours:4.1f} h: provider against Phi P0 Phi^T {np.abs(C - lin).max() / np.abs(lin).max():.1e}; sigma R {sig[0]:.1f} m, T {sig[1]:.1f} m, N {sig[2]:.1f} m'
        if lab == 'A':
            rng = np.random.default_rng(20261209)
            y0 = np.array(pv6(SpacecraftState(o)))
            X = rng.multivariate_normal(np.zeros(6), P0, size=4000)
            end = t0.shiftedBy(hours * 3600.0)
            ref = np.array(pv6(KeplerianPropagator(o).propagate(end)))
            # the nominal state's own radial, along-track, cross-track axes
            r, v = ref[:3], ref[3:]; R = r / np.linalg.norm(r); N = np.cross(r, v); N /= np.linalg.norm(N); T = np.cross(N, R)
            D = np.array([np.array(pv6(KeplerianPropagator(cart(y0 + x)).propagate(end))) - ref for x in X])
            d = D[:, :3] @ np.array([R, T, N]).T
            mc = d.std(axis=0, ddof=1); mean = d.mean(axis=0)
            line += f' | Monte Carlo (4,000, Kepler): sigma R {mc[0]:.1f}, T {mc[1]:.1f}, N {mc[2]:.1f}; ratio to linear {mc[0] / sig[0]:.3f} {mc[1] / sig[1]:.3f} {mc[2] / sig[2]:.3f}; mean offset R {mean[0]:.1f}, T {mean[1]:.1f} m (sampling error of a sigma: {1 / np.sqrt(2 * 4000):.3f})'
        print(line, flush=True)
