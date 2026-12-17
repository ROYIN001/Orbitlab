"""Task 2's gate: how young a cloud curveOf still describes. The fixture's first covariance (GCRF, sigmas 100, 60, 30 m
and 0.1, 0.04, 0.07 m/s times k), k set so that size at the end is 0.05 or 0.1, at spans from a quarter of a revolution
up: the shorter the span, the larger the first covariance must be to reach the size, and the less of the cloud's length
came from the flight. 200,000 samples in mirrored pairs, seed 99.        python young.py"""
import sys; sys.path.insert(0, '../oe7-e5-precheck')
import numpy as np
from curve import kepler, cart, axes, phi, GM
N = 200000; P1 = np.diag(np.array([100.0, 60.0, 30.0, 0.1, 0.04, 0.07]) ** 2)
X1 = np.random.default_rng(99).multivariate_normal(np.zeros(6), P1, size=N // 2); X1 = np.vstack([X1, -X1])
print('orbit | revs | size at end | at the start: position sigma over r, rate sigma over v | samples over linear R S W | the form over the samples less 1, %: R S(linear) W | inward over minus the radial mean less 1, %')
for name, y0 in (('low', cart(7.0e6, 0.001, 51.6, 10.0, 0.0, 40.0)), ('e02', cart(12.0e6, 0.2, 40.0, 30.0, 50.0, 10.0)), ('geo', cart(42.164e6, 0.0003, 0.05, 80.0, 0.0, 200.0))):
    a = 1 / (2 / np.linalg.norm(y0[:3]) - y0[3:] @ y0[3:] / GM); per = 2 * np.pi * np.sqrt(a ** 3 / GM); r0, v0 = np.linalg.norm(y0[:3]), np.linalg.norm(y0[3:])
    for revs in (0.25, 0.6, 1.3, 2.6, 5.3, 10.6, 20.3):
        dt = revs * per; ye = kepler(y0[None, :], dt)[0]; Ae = axes(ye); r, v = np.linalg.norm(ye[:3]), np.linalg.norm(ye[3:]); F = phi(y0, dt); vh = ye[3:] / v
        C1 = F @ P1 @ F.T; sV1 = np.sqrt(vh @ C1[:3, :3] @ vh); acc = -GM * ye[:3] / r ** 3
        for frac in (0.05, 0.1):
            k = frac * r / sV1; C = C1 * k * k
            s2 = vh @ C[:3, :3] @ vh / v ** 2; c = C[3:, :3] @ vh / v; V = C[3:, 3:]
            mq = c - 0.5 * acc * s2; Cq = V * s2 + np.outer(c, c) - (np.outer(acc, c) + np.outer(c, acc)) * s2 + 0.5 * np.outer(acc, acc) * s2 * s2
            lin = np.sqrt(np.diag(Ae @ C[:3, :3] @ Ae.T)); cor = np.sqrt(np.diag(Ae @ (C[:3, :3] + Cq) @ Ae.T)); inward = -(Ae @ mq)[0]
            d = (kepler(y0[None, :] + k * X1, dt)[:, :3] - ye[:3]) @ Ae.T; mc = d.std(axis=0, ddof=1); mean = d.mean(axis=0)
            print(f'{name} | {revs:5.2f} | {frac:.2f} | {k * 100 / r0:.1e} {k * 0.1 / v0:.1e} | {mc[0] / lin[0]:8.3f} {mc[1] / lin[1]:.3f} {mc[2] / lin[2]:.3f} | {100 * (cor[0] / mc[0] - 1):+7.2f} {100 * (lin[1] / mc[1] - 1):+6.2f} {100 * (cor[2] / mc[2] - 1):+6.2f} | {100 * (inward / -mean[0] - 1):+7.2f}', flush=True)
