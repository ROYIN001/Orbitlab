"""OE-7 Task 3 pre-check, part 6: what straight axes make of a history that is long along the track. The earlier sets'
states at the newest epoch are made as the newest state moved along its own orbit by a time drawn so that the sigma along
the velocity is sT (a two-body step), plus a small draw in the axes (radial 80 m, cross-track 60 m; rates 0.08 and
0.07 m/s). 40,000 states a case. To first order the radial variance is 80^2 + (u_r sT)^2, u_r the radial part of the unit
velocity. Prints: `size` (the largest |position difference| over the radius); the radial sigma the straight axes return
over the first-order one; the excess, sqrt(variance returned - first order), in m, and over Task 2's term
g sT^2 / (sqrt(2) V^2); the mean radial difference in m, and over -g sT^2 / (2 V^2).      python bend.py"""
import sys; sys.path.insert(0, '../oe7-e5-precheck')
import numpy as np
from curve import cart, axes, kepler, GM
ORB = [('station', cart(6.79e6, 0.0006, 51.6, 40.0, 80.0, 120.0)), ('navigation', cart(26.56e6, 0.011, 55.0, 150.0, 250.0, 30.0)), ('e = 0.2', cart(12.0e6, 0.2, 40.0, 30.0, 50.0, 10.0))]
print('orbit | sigma along the velocity put in, km | size | radial sigma returned over first order | excess, m (over the closed form) | mean radial difference, m (over the closed form)')
N = 40000
for name, y0 in ORB:
    A = axes(y0); R = np.linalg.norm(y0[:3]); V = np.linalg.norm(y0[3:]); g = GM / R ** 2; ur = y0[:3] @ y0[3:] / (R * V); rng = np.random.default_rng(31)
    for sT in (0.9e3, 3e3, 10e3, 30e3, 100e3, 300e3):
        Y = kepler(np.tile(y0, (N, 1)), rng.normal(size=N) * sT / V); E = rng.normal(size=(N, 6)) * np.array([80.0, 0, 60.0, 0, 0.08, 0.07])
        d = Y - y0; D = np.hstack([d[:, :3] @ A.T + E[:, :3], d[:, 3:] @ A.T + E[:, 3:]])
        var = D[:, 0].var(ddof=1); lin = 80.0 ** 2 + (ur * sT) ** 2; ex = np.sqrt(max(var - lin, 0.0)); cf = g * sT ** 2 / (np.sqrt(2) * V ** 2); size = np.linalg.norm(D[:, :3], axis=1).max() / R
        print(f"{name:10s} | {sT / 1e3:6.1f} | {size:.4f} | {np.sqrt(var / lin):.3f} | {ex:9.1f} ({ex / cf:.2f}) | {D[:, 0].mean() - 0:10.1f} ({D[:, 0].mean() / (-g * sT ** 2 / (2 * V ** 2)):.2f})", flush=True)
