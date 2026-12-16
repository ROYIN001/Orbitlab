"""OE-7, E-5: the covariance carried by the linear model, Phi P0 Phi^T, in radial, along-track and cross-track axes,
against a seeded Monte Carlo flown by the reference tool, on PF-16's six orbits, at several sizes of the first
covariance and several spans.
    python e5_cov.py axes      what the reference's turn into the satellite's axes does to the velocity part
    python e5_cov.py kepler    the grid: 6 orbits x 3 sizes x 4 or 5 spans, 4,000 samples each, two-body motion (level A)
    python e5_cov.py forces    station, 24 h, levels B and D flown numerically (1,000 samples), against the same level's Phi
Seed 20261216. The sampling error of a sigma from n samples is 1/sqrt(2n): 1.1 % at 4,000, 2.2 % at 1,000."""
import time
from ref import *
from org.orekit.propagation import StateCovariance
from org.orekit.propagation.analytical import KeplerianPropagator
from org.orekit.frames import LOFType
from org.hipparchus.linear import MatrixUtils

SEED = 20261216
SIZES = [(10.0, 0.01), (100.0, 0.1), (1000.0, 1.0)]          # sigma of each position and each velocity component, GCRF


def spans(name): return [1.5, 6, 24, 72, 168] if name in ('station', 'sun-synchronous') else [6, 24, 72, 168]


def jmat(M): return MatrixUtils.createRealMatrix(jpype.JArray(jpype.JDouble, 2)(np.asarray(M).tolist()))


def phi_at(o, forces, hours_list):
    p = propagator(o, forces, 1e-9); h = p.setupMatricesComputation('stm', None, None); out = {}
    for hours in hours_list:
        s = p.propagate(t0.shiftedBy(hours * 3600.0)); out[hours] = (np.array(mat(h.getStateTransitionMatrix(s))), np.array(pv6(s)), s)
    return out


def rtn_sigmas(C, y):
    A = rtn_axes(y); return np.sqrt(np.diag(A @ C[:3, :3] @ A.T))


def mode_axes():
    print('the reference\'s StateCovariance.changeCovarianceFrame(orbit, LOFType.QSW) against two turns written here, level D, end of each span, P0 = diag(100 m, 0.1 m/s)^2:')
    print('  "held" turns position and velocity by the same matrix (axes held still at the instant); "turning" also takes the axes\' rotation in the orbit\'s plane, h/r^2, out of the velocity;')
    print('  "with the plane" takes out the plane\'s own turn about the radius as well, r (a.N)/h, with the acceleration a the reference\'s state carries')
    P0 = np.diag([100.0 ** 2] * 3 + [0.1 ** 2] * 3)
    for name, a, e, inc, raan, argp, nu, days in ORBITS:
        o = orbit(a, e, inc, raan, argp, nu); Phi, y, s = phi_at(o, dict(levels(name))['D'], [days * 24.0])[days * 24.0]
        C = Phi @ P0 @ Phi.T
        cov = StateCovariance(jmat(C), s.getDate(), gcrf, OrbitType.CARTESIAN, PositionAngleType.TRUE)
        L = np.array(mat(cov.changeCovarianceFrame(s.getOrbit(), LOFType.QSW).getMatrix()))
        A = rtn_axes(y); Z = np.zeros((3, 3))
        held = np.block([[A, Z], [Z, A]])
        r, v = y[:3], y[3:]; w = np.cross(r, v) / (r @ r)          # the axes' rotation rate (its in-plane part)
        W = np.array([[0, -w[2], w[1]], [w[2], 0, -w[0]], [-w[1], w[0], 0]])
        turning = np.block([[A, Z], [-A @ W, A]])
        acc = s.getPVCoordinates(gcrf).getAcceleration(); acc = np.array([float(acc.getX()), float(acc.getY()), float(acc.getZ())])
        hv = np.cross(r, v); w2 = w + A[0] * (np.linalg.norm(r) * (acc @ A[2]) / np.linalg.norm(hv))
        W2 = np.array([[0, -w2[2], w2[1]], [w2[2], 0, -w2[0]], [-w2[1], w2[0], 0]])
        plane = np.block([[A, Z], [-A @ W2, A]])
        Ch, Ct, Cp = held @ C @ held.T, turning @ C @ turning.T, plane @ C @ plane.T
        rel = lambda X: np.abs(L - X).max() / np.abs(L).max()
        sg = lambda X: np.sqrt(np.diag(X))
        print(f'{name:16s} {days} d: reference against held {rel(Ch):.1e}, against turning {rel(Ct):.1e}, against with the plane {rel(Cp):.1e} | sigma R T N (m) {sg(L)[0]:.4f} {sg(L)[1]:.4f} {sg(L)[2]:.4f}; '
              f'velocity sigmas (m/s), reference {sg(L)[3]:.6f} {sg(L)[4]:.6f} {sg(L)[5]:.6f}; held {sg(Ch)[3]:.6f} {sg(Ch)[4]:.6f} {sg(Ch)[5]:.6f}; turning {sg(Ct)[3]:.6f} {sg(Ct)[4]:.6f} {sg(Ct)[5]:.6f}; with the plane {sg(Cp)[3]:.6f} {sg(Cp)[4]:.6f} {sg(Cp)[5]:.6f}', flush=True)


def mode_kepler(n=4000):
    print(f'two-body motion; {n} samples a case, flown by the reference\'s KeplerianPropagator; sampling error of a sigma {1 / np.sqrt(2 * n):.3f}')
    print('orbit | sigma0 m, m/s | hours | linear sigma R T N, m | Monte Carlo over linear, R T N | samples\' mean offset R, T, m | -sigmaT^2/(2r), m | radial ratio expected from the curvature alone, sqrt(1 + sigmaT^4 / (2 r^2 sigmaR^2)) | radius at the end, km')
    for name, a, e, inc, raan, argp, nu, days in ORBITS:
        o = orbit(a, e, inc, raan, argp, nu); y0 = np.array(pv6(SpacecraftState(o)))
        hs = spans(name); lin = phi_at(o, [], hs)
        for (sp, sv) in SIZES:
            P0 = np.diag([sp ** 2] * 3 + [sv ** 2] * 3)
            X = np.random.default_rng(SEED).multivariate_normal(np.zeros(6), P0, size=n)
            D = {h: np.zeros((n, 3)) for h in hs}
            ref = {h: np.array(pv6(KeplerianPropagator(o).propagate(t0.shiftedBy(h * 3600.0)))) for h in hs}
            for k, x in enumerate(X):
                kp = KeplerianPropagator(cart(y0 + x))
                for h in hs:
                    D[h][k] = np.array(pv6(kp.propagate(t0.shiftedBy(h * 3600.0))))[:3] - ref[h][:3]
            for h in hs:
                Phi, yl, _ = lin[h]; sig = rtn_sigmas(Phi @ P0 @ Phi.T, ref[h])
                d = D[h] @ rtn_axes(ref[h]).T; mc = d.std(axis=0, ddof=1); mean = d.mean(axis=0); r = np.linalg.norm(ref[h][:3])
                print(f'{name:16s} | {sp:g}, {sv:g} | {h:5.1f} | {sig[0]:.1f} {sig[1]:.1f} {sig[2]:.1f} | {mc[0] / sig[0]:.3f} {mc[1] / sig[1]:.3f} {mc[2] / sig[2]:.3f} | '
                      f'{mean[0]:.1f} {mean[1]:.1f} | {-sig[1] ** 2 / (2 * r):.1f} | {np.sqrt(1 + sig[1] ** 4 / (2 * r * r * sig[0] ** 2)):.3f} | {r / 1000:.0f}', flush=True)


def mode_forces(n=1000):
    name, a, e, inc, raan, argp, nu, days = ORBITS[0]
    o = orbit(a, e, inc, raan, argp, nu); y0 = np.array(pv6(SpacecraftState(o))); hours = 24.0; end = t0.shiftedBy(hours * 3600.0)
    print(f'{name}, {hours:g} h, {n} samples a case flown by the reference\'s numerical propagator at a position tolerance of 1e-4 m; sampling error of a sigma {1 / np.sqrt(2 * n):.3f}')
    for lab in ('A', 'B', 'D'):
        forces = dict(levels(name))[lab]
        Phi, yl, _ = phi_at(o, forces, [hours])[hours]
        ref = np.array(pv6(propagator(o, forces, 1e-4).propagate(end)))
        for (sp, sv) in SIZES[1:]:
            w = time.time()
            P0 = np.diag([sp ** 2] * 3 + [sv ** 2] * 3)
            X = np.random.default_rng(SEED).multivariate_normal(np.zeros(6), P0, size=n)
            D = np.array([np.array(pv6(propagator(cart(y0 + x), forces, 1e-4).propagate(end)))[:3] - ref[:3] for x in X])
            sig = rtn_sigmas(Phi @ P0 @ Phi.T, ref); d = D @ rtn_axes(ref).T; mc = d.std(axis=0, ddof=1); mean = d.mean(axis=0)
            print(f'level {lab} | {sp:g}, {sv:g} | linear sigma R T N {sig[0]:.1f} {sig[1]:.1f} {sig[2]:.1f} | Monte Carlo over linear {mc[0] / sig[0]:.3f} {mc[1] / sig[1]:.3f} {mc[2] / sig[2]:.3f} | '
                  f'mean offset R {mean[0]:.1f}, T {mean[1]:.1f} m | {time.time() - w:.0f} s', flush=True)


{'axes': mode_axes, 'kepler': mode_kepler, 'forces': mode_forces}[sys.argv[1]]()
