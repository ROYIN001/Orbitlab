"""OE-7 Task 3 pre-check, part 7: the figures of the acceptance rows as the fixture is specified. Six orbits, counts 2 to
60, 40 seeds; the newest set's own offset 1 and 100 times the scatter. Order A in doubles (differences from the newest
state, turned, mean, sums of products of (difference - mean)) and order C (differences and their mean in the frame, the
deviations turned) against 50 digits. Measures, the worst over orbits and seeds: sigma about the mean; sigma about zero;
block measure of each; the mean over its sigma; a difference's component over the length of its half; `size`.
    python bounds.py"""
import sys; sys.path.insert(0, '../oe7-e5-precheck'); sys.path.insert(0, '.')
import numpy as np
from mpmath import mp, mpf, sqrt
from curve import cart, axes
from hist import mp_axes, exact, blocks, L
mp.dps = 50
ORB = [('station', cart(6.79e6, 0.0006, 51.6, 40.0, 80.0, 120.0)), ('sun-sync', cart(7.08e6, 0.00008, 98.2, 200.0, 10.0, 300.0)), ('navigation', cart(26.56e6, 0.011, 55.0, 150.0, 250.0, 30.0)),
       ('geostationary', cart(42.164e6, 0.0002, 0.05, 80.0, 20.0, 200.0)), ('transfer', cart(24.4e6, 0.72, 27.0, 10.0, 180.0, 170.0)), ('molniya', cart(26.55e6, 0.72, 63.4, 120.0, 270.0, 150.0))]
def diffs(Y, y0):
    A = mp_axes(y0); out = []
    for y in Y:
        d = [mpf(float(a)) - mpf(float(b)) for a, b in zip(y, y0)]
        out.append([sum(A[i][k] * d[k] for k in range(3)) for i in range(3)] + [sum(A[i][k] * d[3 + k] for k in range(3)) for i in range(3)])
    return out
print('offset over scatter | count | A: sigma, zero sigma, block, zero block, mean over sigma, difference, size | C: sigma, block, mean over sigma')
for ratio in (1.0, 1e2):
    for n in (2, 3, 5, 14, 60):
        w = dict(a=0.0, z=0.0, ab=0.0, zb=0.0, m=0.0, d=0.0, s=0.0, c=0.0, cb=0.0, cm=0.0)
        for name, y0 in ORB:
            Am = axes(y0); J = np.kron(np.eye(2), Am); R0 = np.linalg.norm(y0[:3])
            for seed in range(40):
                rng = np.random.default_rng(9000 * n + seed); off = L @ rng.normal(size=6)
                Y = np.array([y0 + J.T @ (L @ rng.normal(size=6) / ratio - off) for _ in range(n)])
                m, C, Z = exact(Y, y0); De = diffs(Y, y0)
                D = (Y - y0) @ J.T; md = D.mean(axis=0); E = D - md; Ca = E.T @ E / (n - 1); Za = D.T @ D / n
                d0 = Y - y0; mf = d0.mean(axis=0); Ec = (d0 - mf) @ J.T; Cc = Ec.T @ Ec / (n - 1); mc = J @ mf
                sg = lambda X, Rf: max(abs(float(sqrt(mpf(float(X[i, i]))) / sqrt(Rf[i][i])) - 1) for i in range(6))
                w['a'] = max(w['a'], sg(Ca, C)); w['z'] = max(w['z'], sg(Za, Z)); w['ab'] = max(w['ab'], blocks(Ca, C)); w['zb'] = max(w['zb'], blocks(Za, Z))
                w['m'] = max(w['m'], max(abs(float((mpf(float(md[i])) - m[i]) / sqrt(C[i][i]))) for i in range(6)))
                for k in range(n):
                    lp = sqrt(sum(De[k][i] ** 2 for i in range(3))); lv = sqrt(sum(De[k][i] ** 2 for i in range(3, 6)))
                    w['d'] = max(w['d'], max(abs(float((mpf(float(D[k, i])) - De[k][i]) / (lp if i < 3 else lv))) for i in range(6)))
                se = max(sqrt(sum(De[k][i] ** 2 for i in range(3))) for k in range(n)) / sqrt(sum(mpf(float(x)) ** 2 for x in y0[:3])); w['s'] = max(w['s'], abs(float(mpf(float(np.linalg.norm(D[:, :3], axis=1).max() / R0)) / se) - 1))
                w['c'] = max(w['c'], sg(Cc, C)); w['cb'] = max(w['cb'], blocks(Cc, C)); w['cm'] = max(w['cm'], max(abs(float((mpf(float(mc[i])) - m[i]) / sqrt(C[i][i]))) for i in range(6)))
        print(f"{ratio:5.0e} | {n:2d} | {w['a']:.1e} {w['z']:.1e} {w['ab']:.1e} {w['zb']:.1e} {w['m']:.1e} {w['d']:.1e} {w['s']:.1e} | {w['c']:.1e} {w['cb']:.1e} {w['cm']:.1e}", flush=True)
