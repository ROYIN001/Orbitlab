"""OE-7 Task 3 pre-check, part 1: the scatter of a history in doubles against 50 digits.
Earlier sets' states at the newest set's epoch are made as the newest state plus a draw (in its axes, axes held) from a
known covariance: sigmas 80, 900, 60 m and 0.9, 0.08, 0.07 m/s with the two correlations flight makes (-0.887 along-track
position with radial velocity, -0.971 radial position with along-track velocity), plus a common offset (the newest set's
own error) of the same size. Three orbits; counts 2 to 60; 40 seeds each. The arithmetic: differences from the newest
state, turned into its axes, their mean, the covariance about the mean over n - 1, the second moment about zero over n.
Two orders in doubles: (A) subtract the newest state, turn, then the mean and the sums; (B) mean of the states first,
then differences from that mean for the covariance (the newest state never enters the covariance).
Measures: each sigma's relative error; block measure (largest |C - ref| over largest |ref| per 3 x 3 block).  python hist.py"""
import sys; sys.path.insert(0, '../oe7-e5-precheck')
import numpy as np
from mpmath import mp, mpf, matrix, sqrt
from curve import cart, axes
mp.dps = 50
S = np.array([80.0, 900.0, 60.0, 0.9, 0.08, 0.07]); K = np.eye(6); K[1, 3] = K[3, 1] = -0.887; K[0, 4] = K[4, 0] = -0.971
P = K * np.outer(S, S); L = np.linalg.cholesky(P)
ORB = [('station', cart(6.79e6, 0.0006, 51.6, 40.0, 80.0, 120.0)), ('sun-sync', cart(7.08e6, 0.00008, 98.2, 200.0, 10.0, 300.0)), ('navigation', cart(26.56e6, 0.011, 55.0, 150.0, 250.0, 30.0)), ('transfer', cart(24.4e6, 0.72, 27.0, 10.0, 180.0, 170.0))]
def mp_axes(y):
    r = [mpf(float(x)) for x in y[:3]]; v = [mpf(float(x)) for x in y[3:]]; n = lambda a: sqrt(sum(x * x for x in a)); cr = lambda a, b: [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
    R = [x / n(r) for x in r]; h = cr(r, v); W = [x / n(h) for x in h]; return [R, cr(W, R), W]
def exact(Y, y0):
    A = mp_axes(y0); n = len(Y); D = []
    for y in Y:
        d = [mpf(float(a)) - mpf(float(b)) for a, b in zip(y, y0)]
        D.append([sum(A[i][k] * d[k] for k in range(3)) for i in range(3)] + [sum(A[i][k] * d[3 + k] for k in range(3)) for i in range(3)])
    m = [sum(d[i] for d in D) / n for i in range(6)]
    C = [[sum((d[i] - m[i]) * (d[j] - m[j]) for d in D) / (n - 1) for j in range(6)] for i in range(6)]
    Z = [[sum(d[i] * d[j] for d in D) / n for j in range(6)] for i in range(6)]
    return m, C, Z
def blocks(C, R):
    w = 0
    for bi in (0, 3):
        for bj in (0, 3):
            num = max(abs(mpf(float(C[i][j])) - R[i][j]) for i in range(bi, bi + 3) for j in range(bj, bj + 3)); den = max(abs(R[i][j]) for i in range(bi, bi + 3) for j in range(bj, bj + 3)); w = max(w, float(num / den))
    return w
if __name__ == "__main__":
    print('orbit | count | A: sigma, block (about the mean); sigma, block (about zero); mean over its sigma | B: sigma, block (about the mean)')
    for name, y0 in ORB:
        A = axes(y0); J = np.kron(np.eye(2), A)
        for n in (2, 3, 5, 14, 30, 60):
            w = dict(a=0, ab=0, z=0, zb=0, m=0, b=0, bb=0)
            for seed in range(40):
                rng = np.random.default_rng(1000 * n + seed); off = L @ rng.normal(size=6)
                Y = np.array([y0 + J.T @ (L @ rng.normal(size=6) - off) for _ in range(n)])
                m, C, Z = exact(Y, y0)
                D = (Y - y0) @ J.T; md = D.mean(axis=0); E = D - md; Ca = E.T @ E / (n - 1); Za = D.T @ D / n
                Ym = Y.mean(axis=0); Eb = (Y - Ym) @ J.T; Cb = Eb.T @ Eb / (n - 1)
                sg = lambda X, Rf: max(abs(float(sqrt(mpf(float(X[i, i]))) / sqrt(Rf[i][i])) - 1) for i in range(6))
                w['a'] = max(w['a'], sg(Ca, C)); w['ab'] = max(w['ab'], blocks(Ca, C)); w['z'] = max(w['z'], sg(Za, Z)); w['zb'] = max(w['zb'], blocks(Za, Z))
                w['m'] = max(w['m'], max(abs(float((mpf(float(md[i])) - m[i]) / sqrt(C[i][i]))) for i in range(6))); w['b'] = max(w['b'], sg(Cb, C)); w['bb'] = max(w['bb'], blocks(Cb, C))
            print(f"{name:10s} | {n:2d} | {w['a']:.1e} {w['ab']:.1e}; {w['z']:.1e} {w['zb']:.1e}; {w['m']:.1e} | {w['b']:.1e} {w['bb']:.1e}", flush=True)
