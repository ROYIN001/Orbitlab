"""E-5 pre-check, part 3: how large a cloud the linear answer and the general closed form of curve.py still describe.
Two-body motion, 40,000 samples in antithetic pairs (sampling error of a sigma 0.35 %). The first covariance is scaled so
that the linear sigma along the velocity is a chosen fraction of the radius at the end.   python limit.py"""
import numpy as np
from curve import kepler, cart, axes, phi, GM, SEED, ORBITS
N = 40000
print('orbit | hours | sV / r | linear sigma R, sV, m | samples over linear: R (and over the general form), T, W | mean along the radius over the general form')
cases = [(n, cart(*el), h) for n, *el in ORBITS for h in ((24, 168) if n in ('station', 'sun-synchronous') else (72, 168))]
a = 12.0e6; per = 2 * np.pi * np.sqrt(a ** 3 / GM) / 3600
cases += [(f'e {e:g} +{f:g} rev', cart(a, e, 40.0, 30.0, 50.0, 10.0), (20 + f) * per) for e in (0.2, 0.4) for f in (0.0, 0.25, 0.5)]
for name, y0, hours in cases:
    dt = hours * 3600.0; ye = kepler(y0[None, :], dt)[0]; A = axes(ye); r, v = np.linalg.norm(ye[:3]), np.linalg.norm(ye[3:]); F = phi(y0, dt); vh = ye[3:] / v
    P1 = np.diag([100.0 ** 2] * 3 + [0.1 ** 2] * 3); C1 = (F @ P1 @ F.T)[:3, :3]; sV1 = np.sqrt(vh @ C1 @ vh)
    X1 = np.random.default_rng(SEED).multivariate_normal(np.zeros(6), P1, size=N // 2); X1 = np.vstack([X1, -X1])
    for frac in (0.02, 0.05, 0.1, 0.15, 0.2, 0.3, 0.5):
        k = frac * r / sV1; C = C1 * k * k; lin = np.sqrt(np.diag(A @ C @ A.T)); sV = sV1 * k; c = GM / (r * r * v * v)
        d = (kepler(y0[None, :] + k * X1, dt)[:, :3] - ye[:3]) @ A.T; mc = d.std(axis=0, ddof=1); mean = d.mean(axis=0)
        gen = np.sqrt(lin[0] ** 2 + c * c * sV ** 4 / 2)
        print(f'{name:16s} | {hours:6.1f} | {frac:4.2f} | {lin[0]:.3e} {sV:.3e} | {mc[0] / lin[0]:8.3f} ({mc[0] / gen:.3f}) {mc[1] / lin[1]:.3f} {mc[2] / lin[2]:.3f} | {mean[0] / (-c * sV ** 2 / 2):.3f}', flush=True)
