"""OE-7 Task 3 pre-check, part 2: the method on the reference pre-check's three synthetic histories, with the states
carried by the app's own SGP4 (pair-states.json, from pair.mjs) and by the sgp4 package 2.27 (Vallado's C++), the
arithmetic at 50 digits on each tool's doubles. Measures: states (largest distance, m; m/s), each sigma of the covariance
about the mean and of the second moment about zero, |a / b - 1|, and the block measure.
    python pair.py"""
import json, sys
sys.path.insert(0, '.')
import numpy as np
from mpmath import mp, mpf, sqrt
from sgp4.api import Satrec, WGS72
mp.dps = 50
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
def sig(C, R): return max(abs(float(sqrt(C[i][i]) / sqrt(R[i][i])) - 1) for i in range(6))
def blk(C, R):
    w = 0
    for bi in (0, 3):
        for bj in (0, 3):
            w = max(w, float(max(abs(C[i][j] - R[i][j]) for i in range(bi, bi + 3) for j in range(bj, bj + 3)) / max(abs(R[i][j]) for i in range(bi, bi + 3) for j in range(bj, bj + 3))))
    return w
S = json.load(open('pair-states.json'))
for name, h in S.items():
    recs = [Satrec.twoline2rv(a, b, WGS72) for a, b in h['lines']]; N = recs[-1]; pk = []
    for rec in recs:
        e, r, v = rec.sgp4(N.jdsatepoch, N.jdsatepochF); assert e == 0   # the package forms the minutes from the two parts itself
        pk.append([x * 1e3 for x in r] + [x * 1e3 for x in v])
    pk = np.array(pk); two = np.array(h['two']); one = np.array(h['one'])
    ref = exact(pk[:-1], pk[-1])
    print(f"{name}: 14 earlier sets; the cross-track and radial sigmas of the package's answer {float(sqrt(ref[1][0][0])):.3f} {float(sqrt(ref[1][1][1])):.3f} {float(sqrt(ref[1][2][2])):.3f} m")
    for tag, Y in (('two parts', two), ('one double', one)):
        dr = np.linalg.norm(Y[:, :3] - pk[:, :3], axis=1).max(); dv = np.linalg.norm(Y[:, 3:] - pk[:, 3:], axis=1).max()
        m, C, Z = exact(Y[:-1], Y[-1])
        mm = max(abs(float((m[i] - ref[0][i]) / sqrt(ref[1][i][i]))) for i in range(6))
        print(f"  the app's SGP4, time from {tag:10s}: states within {dr:.2e} m, {dv:.2e} m/s of the package's; sigma about the mean {sig(C, ref[1]):.1e}, block {blk(C, ref[1]):.1e}; about zero {sig(Z, ref[2]):.1e}, block {blk(Z, ref[2]):.1e}; mean over its sigma {mm:.1e}")
