"""Task 2's gate, a question the implementer raised: curveOf on a covariance the flight did not stretch.
A first covariance typed in the axes with a long along-track sigma and no correlation with velocity (as a message
that carries the position block only would give), on a near-circular low orbit and on e = 0.2, at spans from 0 up.
Samples (200,000 in mirrored pairs, seed 99) against the linear sigmas and against curveOf's formulas.   python typed.py"""
import sys; sys.path.insert(0, '../oe7-e5-precheck')
import numpy as np
from curve import kepler, cart, axes, phi, GM
N = 200000
print('orbit | revs | size | samples over linear R S W | the form over the samples R, W | samples\' radial mean, m | the form\'s inward, m (positive is toward the centre)')
for name, y0 in (('low', cart(7.0e6, 0.001, 51.6, 10.0, 0.0, 40.0)), ('e02', cart(12.0e6, 0.2, 40.0, 30.0, 50.0, 10.0))):
    a = 1 / (2 / np.linalg.norm(y0[:3]) - y0[3:] @ y0[3:] / GM); per = 2 * np.pi * np.sqrt(a ** 3 / GM); A0 = axes(y0); J0 = np.kron(np.eye(2), A0)
    for frac0 in (0.05,):
        sig = np.array([50.0, frac0 * np.linalg.norm(y0[:3]), 30.0, 0.05, 0.05, 0.03]); P0 = J0.T @ np.diag(sig ** 2) @ J0; P0 = (P0 + P0.T) / 2
        X = np.random.default_rng(99).multivariate_normal(np.zeros(6), P0, size=N // 2); X = np.vstack([X, -X])
        for revs in (0.0, 0.1, 0.25, 0.5, 1.0, 3.0, 10.0):
            dt = revs * per; ye = kepler(y0[None, :], dt)[0] if dt else y0; Ae = axes(ye); r, v = np.linalg.norm(ye[:3]), np.linalg.norm(ye[3:]); F = phi(y0, dt) if dt else np.eye(6); vh = ye[3:] / v
            C = F @ P0 @ F.T; acc = -GM * ye[:3] / r ** 3
            s2 = vh @ C[:3, :3] @ vh / v ** 2; c = C[3:, :3] @ vh / v; V = C[3:, 3:]
            mq = c - 0.5 * acc * s2; Cq = V * s2 + np.outer(c, c) - (np.outer(acc, c) + np.outer(c, acc)) * s2 + 0.5 * np.outer(acc, acc) * s2 * s2
            lin = np.sqrt(np.diag(Ae @ C[:3, :3] @ Ae.T)); cor = np.sqrt(np.diag(Ae @ (C[:3, :3] + Cq) @ Ae.T)); inward = -(Ae @ mq)[0]
            Y = kepler(y0[None, :] + X, dt) if dt else y0[None, :] + X
            d = (Y[:, :3] - ye[:3]) @ Ae.T; mc = d.std(axis=0, ddof=1); mean = d.mean(axis=0)
            print(f'{name} | {revs:5.2f} | {np.sqrt(vh @ C[:3, :3] @ vh) / r:.3f} | {mc[0] / lin[0]:9.3f} {mc[1] / lin[1]:.3f} {mc[2] / lin[2]:.3f} | {cor[0] / mc[0]:9.3f} {cor[2] / mc[2]:.3f} | {mean[0]:+.3e} | {inward:+.3e}', flush=True)
