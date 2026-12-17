"""E-3 on level A against the exact linearization of two-body motion (mpmath, 60 digits): the pair, one displacement,
and the deliberate breaks.   python exact.py exact.json"""
import json, sys
from mpmath import mp, mpf, sqrt, sin, cos, findroot
mp.dps = 60
def kepler(y, dt, gm):
    r0 = [mpf(c) for c in y[:3]]; v0 = [mpf(c) for c in y[3:]]
    R0 = sqrt(sum(c * c for c in r0)); a = 1 / (2 / R0 - sum(c * c for c in v0) / gm); n = sqrt(gm / a ** 3)
    sig = sum(p * q for p, q in zip(r0, v0)) / sqrt(gm * a)
    E = findroot(lambda x: x - (1 - R0 / a) * sin(x) + sig * (1 - cos(x)) - n * dt, n * dt, tol=mpf(10) ** -50, maxsteps=200)
    f = 1 - a * (1 - cos(E)) / R0; g = dt - (E - sin(E)) / n
    r = [f * p + g * q for p, q in zip(r0, v0)]; R = sqrt(sum(c * c for c in r))
    fd = -sqrt(gm * a) * sin(E) / (R * R0); gd = 1 - a * (1 - cos(E)) / R
    return r + [fd * p + gd * q for p, q in zip(r0, v0)]
def exact(y0, dt, gm):
    M = [[None] * 6 for _ in range(6)]
    for j in range(6):
        d = mpf(10) ** -22 * (mpf(1) if j < 3 else mpf(10) ** -3)
        yp = [mpf(c) for c in y0]; ym = [mpf(c) for c in y0]; yp[j] += d; ym[j] -= d
        a, b = kepler(yp, dt, gm), kepler(ym, dt, gm)
        for i in range(6): M[i][j] = (a[i] - b[i]) / (2 * d)
    return M
def scaled(P, Q):
    w = mpf(0)
    for a, b in ((0, 0), (0, 3), (3, 0), (3, 3)):
        d = max(abs(mpf(P[a + i][b + j]) - Q[a + i][b + j]) for i in range(3) for j in range(3))
        m = max(abs(Q[a + i][b + j]) for i in range(3) for j in range(3)); w = max(w, d / m)
    return float(w)
KEYS = ['pair', 'single', 'half', 'weights21', 'firstTime', 'noCap', 'forward', 'dvAsDr']
print('orbit            level   T, s   dr, m   dv, m/s  capped | scaled error against the exact matrix, worst of the instants: ' + ', '.join(KEYS))
for c in json.load(open(sys.argv[1])):
    gm = mpf(c['gm']); X = [exact(c['y0'], mpf(t), gm) for t in c['times']]
    e = {k: max(scaled(c[k][i], X[i]) for i in range(len(X))) for k in KEYS}
    if len(X) > 1: print('    pair, single by instant: ' + '  '.join(f"{c['times'][i] / 3600:.0f} h {scaled(c['pair'][i], X[i]):.1e} {scaled(c['single'][i], X[i]):.1e}" for i in range(len(X))))
    print(f"{c['orbit']:16s} {c['level']} {c['T']:8.0f} {c['dr']:8.2f} {c['dv']:8.4f} {str(c['capped']):14s} | " + '  '.join(f'{k} {e[k]:.1e}' for k in KEYS))
