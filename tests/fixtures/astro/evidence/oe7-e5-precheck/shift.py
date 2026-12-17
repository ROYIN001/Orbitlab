"""E-5 pre-check, part 4: a second-order correction from the linear covariance alone, on all three axes.
A sample far along the track is, to first order, the nominal orbit at another time, tau = (v^ . dx) / v. Keeping the
next term, its position is the linear one plus q = dv tau - (1/2) a tau^2 (dv the linear velocity deviation in axes held
still, a the two-body acceleration -GM r / r^3). With Gaussian dx, dv:
    mean(q) = c - (1/2) a s2,     cov(q) = V s2 + c c^T - (a c^T + c a^T) s2 + (1/2) a a^T s2^2
where s2 = var(tau), c = cov(dv, tau), V = cov(dv). On a circle the radial part is the curvature form of curve.py.
Two-body motion, 40,000 samples in antithetic pairs; the first covariance scaled so that the linear sigma along the
velocity is a chosen fraction of the radius at the end.     python shift.py"""
import numpy as np
from curve import kepler, cart, axes, phi, GM, SEED, ORBITS
N = 40000
print('orbit | hours | sV / r | samples over linear, R T W | samples over corrected, R T W | mean of the samples, R T W, m | the form\'s mean, R T W, m')
cases = [(n, cart(*el), h) for n, *el in ORBITS for h in ((24, 168) if n in ('station', 'sun-synchronous') else (72, 168))]
a_ = 12.0e6; per = 2 * np.pi * np.sqrt(a_ ** 3 / GM) / 3600
cases += [(f'e {e:g} +{f:g} rev', cart(a_, e, 40.0, 30.0, 50.0, 10.0), (20 + f) * per) for e in (0.2, 0.4) for f in (0.0, 0.25, 0.5)]
for name, y0, hours in cases:
    dt = hours * 3600.0; ye = kepler(y0[None, :], dt)[0]; A = axes(ye); r, v = np.linalg.norm(ye[:3]), np.linalg.norm(ye[3:]); F = phi(y0, dt); vh = ye[3:] / v
    P1 = np.diag([100.0 ** 2] * 3 + [0.1 ** 2] * 3); C1 = F @ P1 @ F.T; sV1 = np.sqrt(vh @ C1[:3, :3] @ vh)
    X1 = np.random.default_rng(SEED).multivariate_normal(np.zeros(6), P1, size=N // 2); X1 = np.vstack([X1, -X1])
    acc = -GM * ye[:3] / r ** 3
    for frac in (0.02, 0.05, 0.1, 0.2, 0.3):
        k = frac * r / sV1; C = C1 * k * k
        s2 = vh @ C[:3, :3] @ vh / v ** 2; c = C[3:, :3] @ vh / v; V = C[3:, 3:]
        mq = c - 0.5 * acc * s2; Cq = V * s2 + np.outer(c, c) - (np.outer(acc, c) + np.outer(c, acc)) * s2 + 0.5 * np.outer(acc, acc) * s2 * s2
        lin = np.sqrt(np.diag(A @ C[:3, :3] @ A.T)); cor = np.sqrt(np.diag(A @ (C[:3, :3] + Cq) @ A.T)); mean_f = A @ mq
        d = (kepler(y0[None, :] + k * X1, dt)[:, :3] - ye[:3]) @ A.T; mc = d.std(axis=0, ddof=1); mean = d.mean(axis=0)
        print(f'{name:16s} | {hours:6.1f} | {frac:4.2f} | {mc[0] / lin[0]:8.3f} {mc[1] / lin[1]:.3f} {mc[2] / lin[2]:.3f} | {mc[0] / cor[0]:.3f} {mc[1] / cor[1]:.3f} {mc[2] / cor[2]:.3f} | '
              f'{mean[0]:.3e} {mean[1]:.3e} {mean[2]:.3e} | {mean_f[0]:.3e} {mean_f[1]:.3e} {mean_f[2]:.3e}', flush=True)
