"""E-5 pre-check, part 1: what E-3's matrix costs a covariance. Level A, PF-16's orbits every 6 h: radial, along-track and
cross-track sigmas of Phi P0 Phi^T with the module's Phi against the same with the exact Phi (all in mpmath, so only
Phi differs), and the two routes in doubles (GCRF first then turned; Phi turned first)."""
import json, sys
from mpmath import mp, mpf, sqrt, sin, cos, findroot, matrix
mp.dps = 50
GM = mpf('3.986004415e14')
def kepler(y, dt):
    r0, v0 = y[:3], y[3:]
    R0 = sqrt(sum(c * c for c in r0)); a = 1 / (2 / R0 - sum(c * c for c in v0) / GM); n = sqrt(GM / a ** 3)
    sig = sum(p * q for p, q in zip(r0, v0)) / sqrt(GM * a)
    E = findroot(lambda x: x - (1 - R0 / a) * sin(x) + sig * (1 - cos(x)) - n * dt, n * dt, tol=mpf(10) ** -42, maxsteps=300)
    f = 1 - a * (1 - cos(E)) / R0; g = dt - (E - sin(E)) / n
    r = [f * p + g * q for p, q in zip(r0, v0)]; R = sqrt(sum(c * c for c in r))
    fd = -sqrt(GM * a) * sin(E) / (R * R0); gd = 1 - a * (1 - cos(E)) / R
    return r + [fd * p + gd * q for p, q in zip(r0, v0)]
def exact(y0, dt):
    M = matrix(6, 6)
    for j in range(6):
        d = mpf(10) ** -20 * (1 if j < 3 else mpf(10) ** -3)
        yp = [mpf(c) for c in y0]; ym = [mpf(c) for c in y0]; yp[j] += d; ym[j] -= d
        a, b = kepler(yp, dt), kepler(ym, dt)
        for i in range(6): M[i, j] = (a[i] - b[i]) / (2 * d)
    return M
def rsw(y):
    r, v = y[:3], y[3:]
    R = sqrt(sum(c * c for c in r)); rh = [c / R for c in r]
    h = [r[1] * v[2] - r[2] * v[1], r[2] * v[0] - r[0] * v[2], r[0] * v[1] - r[1] * v[0]]; H = sqrt(sum(c * c for c in h)); wh = [c / H for c in h]
    sh = [wh[1] * rh[2] - wh[2] * rh[1], wh[2] * rh[0] - wh[0] * rh[2], wh[0] * rh[1] - wh[1] * rh[0]]
    return matrix([rh, sh, wh])
def sig3(Phi, P0, Q):
    A = Q * Phi[0:3, :]
    C = A * P0 * A.T
    return [sqrt(C[i, i]) for i in range(3)]
def sig3_double(Phi, P0d, Q, turned_first):
    import numpy as np
    F = np.array([[float(Phi[i, j]) for j in range(6)] for i in range(6)]); q = np.array([[float(Q[i, j]) for j in range(3)] for i in range(3)])
    if turned_first: A = q @ F[0:3, :]; C = A @ P0d @ A.T
    else: G = F @ P0d @ F.T; C = q @ G[0:3, 0:3] @ q.T
    return [abs(C[i, i]) ** 0.5 for i in range(3)]
import numpy as np
out = json.load(open(sys.argv[1]))
for sr, sv in ((100.0, 0.1), (1.0, 0.001)):
    P0 = matrix(6, 6); P0d = np.zeros((6, 6))
    for i in range(6): P0[i, i] = mpf(sr if i < 3 else sv) ** 2; P0d[i, i] = (sr if i < 3 else sv) ** 2
    print(f'first covariance {sr} m, {sv} m/s in every component')
    for c in out:
        if c['kind'] != 'pf16' or c['level'] != 'A' or c['theta'] != 1e-3: continue
        worst = [0, 0, 0]; wd = [[0, 0, 0], [0, 0, 0]]; last = None
        for m, t in zip(c['matrices'], c['times']):
            y = kepler([mpf(x) for x in c['r0'] + c['v0']], mpf(t)); Q = rsw(y)
            X = exact(c['r0'] + c['v0'], mpf(t)); M = matrix(6, 6)
            for i in range(6):
                for j in range(6): M[i, j] = mpf(m[6 * i + j])
            e, g = sig3(X, P0, Q), sig3(M, P0, Q)
            worst = [max(w, float(abs(a / b - 1))) for w, a, b in zip(worst, g, e)]
            for k, tf in enumerate((False, True)):
                d = sig3_double(M, P0d, Q, tf); wd[k] = [max(w, float(abs(mpf(a) / b - 1))) for w, a, b in zip(wd[k], d, g)]
            last = [float(x) for x in e]
        print(f"  {c['name']:16s} sigmas at the end, m: {last[0]:.3e} {last[1]:.3e} {last[2]:.3e} | module's Phi against exact Phi, relative, worst of the instants: R {worst[0]:.1e} T {worst[1]:.1e} W {worst[2]:.1e} | doubles, GCRF first: {wd[0][0]:.1e} {wd[0][1]:.1e} {wd[0][2]:.1e}; Phi turned first: {wd[1][0]:.1e} {wd[1][1]:.1e} {wd[1][2]:.1e}")
