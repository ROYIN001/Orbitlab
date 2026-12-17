"""E-5 pre-check, part 7: shift.py again as Task 2's sample fixture is specified after the fresh reader's pass:
400,000 samples a case (200,000 antithetic pairs), a first covariance that is not the same in every direction
(100, 60, 30 m and 0.1, 0.04, 0.07 m/s on the frame's axes), sizes 0.02, 0.05 and 0.1, two seeds.
Statistics: the mean of position less the nominal end position, in the nominal end state's axes, and the standard
deviation about that mean.     python shift2.py"""
import numpy as np
from curve import kepler, cart, axes, phi, GM, ORBITS
N = 400000
print('orbit | hours | size | seed | samples over linear, R S W | corrected over samples less 1, %: R S W | inward over minus the samples\' radial mean, less 1, %')
cases = [(n, cart(*el), h) for n, *el in ORBITS for h in ((24, 168) if n in ('station', 'sun-synchronous') else (72, 168))]
a_ = 12.0e6; per = 2 * np.pi * np.sqrt(a_ ** 3 / GM) / 3600
cases += [(f'e{e:g} +{f:g}', cart(a_, e, 40.0, 30.0, 50.0, 10.0), (20 + f) * per) for e in (0.2, 0.4) for f in (0.0, 0.25, 0.5)]
P1 = np.diag(np.array([100.0, 60.0, 30.0, 0.1, 0.04, 0.07]) ** 2)
for name, y0, hours in cases:
    dt = hours * 3600.0; ye = kepler(y0[None, :], dt)[0]; A = axes(ye); r, v = np.linalg.norm(ye[:3]), np.linalg.norm(ye[3:]); F = phi(y0, dt); vh = ye[3:] / v
    C1 = F @ P1 @ F.T; sV1 = np.sqrt(vh @ C1[:3, :3] @ vh); acc = -GM * ye[:3] / r ** 3
    for seed in (20261217, 77):
        X1 = np.random.default_rng(seed).multivariate_normal(np.zeros(6), P1, size=N // 2); X1 = np.vstack([X1, -X1])
        for frac in (0.02, 0.05, 0.1):
            k = frac * r / sV1; C = C1 * k * k
            s2 = vh @ C[:3, :3] @ vh / v ** 2; c = C[3:, :3] @ vh / v; V = C[3:, 3:]
            mq = c - 0.5 * acc * s2; Cq = V * s2 + np.outer(c, c) - (np.outer(acc, c) + np.outer(c, acc)) * s2 + 0.5 * np.outer(acc, acc) * s2 * s2
            lin = np.sqrt(np.diag(A @ C[:3, :3] @ A.T)); cor = np.sqrt(np.diag(A @ (C[:3, :3] + Cq) @ A.T)); inward = -(A @ mq)[0]
            d = (kepler(y0[None, :] + k * X1, dt)[:, :3] - ye[:3]) @ A.T; mc = d.std(axis=0, ddof=1); mean = d.mean(axis=0)
            print(f'{name:16s} | {hours:6.1f} | {frac:4.2f} | {seed:8d} | {mc[0] / lin[0]:8.3f} {mc[1] / lin[1]:.3f} {mc[2] / lin[2]:.3f} | {100 * (cor[0] / mc[0] - 1):+.2f} {100 * (lin[1] / mc[1] - 1):+.2f} {100 * (cor[2] / mc[2] - 1):+.2f} | {100 * (inward / -mean[0] - 1):+.2f}', flush=True)
