"""OE-7 Task 3 pre-check, part 3: which orders of the arithmetic hold which bound when the newest set's own error is
much larger than the earlier sets' scatter. Offsets of 1, 1e2 and 1e4 times the scatter (the scatter of hist.py scaled
down so that the offset stays 80, 900, 60 m: at 1e4 the scatter is 8, 90, 6 mm), counts 2 to 60, 40 seeds, four orbits.
Orders in doubles: (A) differences from the newest state, turned, their mean, sums of products of (difference - mean);
(B) mean of the states first; (R) raw moments: sum of d dT over n - 1 less n / (n - 1) mean meanT.
Measure: each sigma about the mean against 50 digits, |a / b - 1|; for R also how many diagonal entries came out negative.
    python order.py"""
import sys; sys.path.insert(0, '../oe7-e5-precheck'); sys.path.insert(0, '.')
import numpy as np
from mpmath import mp, mpf, sqrt
from curve import cart, axes
from hist import mp_axes, exact, P, L, ORB
mp.dps = 50
print('offset over scatter | count | A | B | R (negative diagonal entries)')
for ratio in (1.0, 1e2, 1e4):
    for n in (2, 3, 5, 14, 60):
        w = dict(a=0.0, b=0.0, r=0.0); neg = 0
        for name, y0 in ORB:
            Am = axes(y0); J = np.kron(np.eye(2), Am)
            for seed in range(40):
                rng = np.random.default_rng(7000 * n + seed); off = L @ rng.normal(size=6)
                Y = np.array([y0 + J.T @ (L @ rng.normal(size=6) / ratio - off) for _ in range(n)])
                m, C, Z = exact(Y, y0)
                D = (Y - y0) @ J.T; md = D.mean(axis=0); E = D - md; Ca = E.T @ E / (n - 1)
                Ym = Y.mean(axis=0); Eb = (Y - Ym) @ J.T; Cb = Eb.T @ Eb / (n - 1)
                Cr = D.T @ D / (n - 1) - n / (n - 1) * np.outer(md, md)
                sg = lambda X: max(abs(float(sqrt(mpf(float(max(X[i, i], 0.0)))) / sqrt(C[i][i])) - 1) for i in range(6))
                w['a'] = max(w['a'], sg(Ca)); w['b'] = max(w['b'], sg(Cb)); w['r'] = max(w['r'], sg(Cr)); neg += int((np.diag(Cr) < 0).sum())
        print(f"{ratio:7.0e} | {n:2d} | {w['a']:.1e} | {w['b']:.1e} | {w['r']:.1e} ({neg})", flush=True)
