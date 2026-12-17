# OE-7 tool pre-check: the typed first covariance in doubles against the same columns in 50 digits, and the
# closed form at whole revolutions with a Kepler flight's transition matrix in 50 digits.
#   /home/claude/p3/p3-env/bin/python exact.py
import math, itertools
import numpy as np
from mpmath import mp, mpf, sqrt, sin, cos, atan2, pi, matrix, findroot
mp.dps = 50
GM, J2, RE = 3.986004415e14, math.sqrt(5) * 0.484165143790815e-3, 6378136.3

def columns(F, radial, along, cross, growth, r, v, oblate):
    """F is float or mpf: the six columns of the text, in the axes."""
    r = [F(x) for x in r]; v = [F(x) for x in v]; rt = (lambda x: math.sqrt(x)) if F is float else sqrt
    gm, j2, re = F(GM), F(J2) if oblate else F(0), F(RE)
    dot = lambda p, q: p[0] * q[0] + p[1] * q[1] + p[2] * q[2]
    R, V = rt(dot(r, r)), rt(dot(v, v))
    a = 1 / (2 / R - V * V / gm); n = rt(gm / a ** 3)
    k = F(3) / 2 * j2 * gm * re * re / R ** 5; z2 = 5 * r[2] * r[2] / (R * R)
    g = [-gm * r[0] / R ** 3 - k * r[0] * (1 - z2), -gm * r[1] / R ** 3 - k * r[1] * (1 - z2), -gm * r[2] / R ** 3 - k * r[2] * (3 - z2)]
    er = [x / R for x in r]
    h = [r[1] * v[2] - r[2] * v[1], r[2] * v[0] - r[0] * v[2], r[0] * v[1] - r[1] * v[0]]; H = rt(dot(h, h)); ew = [x / H for x in h]
    es = [ew[1] * er[2] - ew[2] * er[1], ew[2] * er[0] - ew[0] * er[2], ew[0] * er[1] - ew[1] * er[0]]
    vr, vs = dot(v, er), dot(v, es); gr, gs, gw = dot(g, er), dot(g, es), dot(g, ew)
    PI = F(math.pi) if F is float else pi
    axis = growth / (3 * PI * (86400 * n / (2 * PI)))
    second = min(F(radial), F(along) / 2); phase = rt(max(F(0), F(along) ** 2 - 4 * second * second))
    speed = gm / (2 * a * a) * axis / V
    up = [F(1), F(0), F(0), F(0), gr / vs, F(0)]
    flight = [x / vs for x in (vr, vs, F(0), gr, gs, gw)]
    forward = [x - vr / vs * up[i] for i, x in enumerate(flight)]
    cols = [[radial * x for x in up],
            [2 * second * x + (n * second * vs / V if i == 3 else -n * second * vr / V if i == 4 else 0) for i, x in enumerate(forward)],
            [phase * x for x in forward],
            [F(0), F(0), F(cross), F(0), gw * cross / vs, F(0)],
            [F(0), F(0), F(0), speed * vr / V, speed * vs / V, F(0)],
            [F(0), F(0), F(0), F(0), F(0), n * cross]]
    return cols, dict(er=er, es=es, ew=ew, vr=vr, vs=vs, n=n, a=a)

def first(F, *args):
    cols, info = columns(F, *args)
    return [[sum(c[i] * c[j] for c in cols) for j in range(6)] for i in range(6)], info

def state_of(a, e, inc, raan, argp, nu):
    a, e, inc, raan, argp, nu = map(mpf, (a, e, inc, raan, argp, nu)); gm = mpf(GM)
    p = a * (1 - e * e); r = p / (1 + e * cos(nu)); h = sqrt(gm * p)
    rp = [r * cos(nu), r * sin(nu)]; vp = [-gm / h * sin(nu), gm / h * (e + cos(nu))]
    cO, sO, ci, si, cw, sw = cos(raan), sin(raan), cos(inc), sin(inc), cos(argp), sin(argp)
    P = [cO * cw - sO * sw * ci, sO * cw + cO * sw * ci, sw * si]; Q = [-cO * sw - sO * cw * ci, -sO * sw + cO * cw * ci, cw * si]
    return [P[i] * rp[0] + Q[i] * rp[1] for i in range(3)], [P[i] * vp[0] + Q[i] * vp[1] for i in range(3)]

def kepler(r, v, t):
    """A two-body flight of t seconds, in 50 digits, by the eccentric anomaly."""
    gm = mpf(GM); dot = lambda p, q: p[0] * q[0] + p[1] * q[1] + p[2] * q[2]
    R, V2 = sqrt(dot(r, r)), dot(v, v); a = 1 / (2 / R - V2 / gm); n = sqrt(gm / a ** 3)
    rv = dot(r, v); ec, es = 1 - R / a, rv / sqrt(gm * a)             # e cos E0, e sin E0
    # the change of the eccentric anomaly: dM = dE - ec sin dE + es (1 - cos dE)
    dM = n * t
    dE = findroot(lambda x: x - ec * sin(x) + es * (1 - cos(x)) - dM, dM)
    f = 1 - a / R * (1 - cos(dE)); g = t - (dE - sin(dE)) / n
    r1 = [f * r[i] + g * v[i] for i in range(3)]; R1 = sqrt(dot(r1, r1))
    fd = -sqrt(gm * a) / (R1 * R) * sin(dE); gd = 1 - a / R1 * (1 - cos(dE))
    return r1, [fd * r[i] + gd * v[i] for i in range(3)]

def phi(r, v, t, h=mpf(10) ** -18):
    y = list(r) + list(v); out = matrix(6, 6)
    for j in range(6):
        scale = h * (sqrt(sum(x * x for x in r)) if j < 3 else sqrt(sum(x * x for x in v)))
        up, dn = list(y), list(y); up[j] += scale; dn[j] -= scale
        a1 = kepler(up[:3], up[3:], t); a0 = kepler(dn[:3], dn[3:], t)
        col = [(p - q) / (2 * scale) for p, q in zip(a1[0] + a1[1], a0[0] + a0[1])]
        for i in range(6): out[i, j] = col[i]
    return out

def axes(r, v):
    dot = lambda p, q: p[0] * q[0] + p[1] * q[1] + p[2] * q[2]
    R = sqrt(dot(r, r)); er = [x / R for x in r]
    h = [r[1] * v[2] - r[2] * v[1], r[2] * v[0] - r[0] * v[2], r[0] * v[1] - r[1] * v[0]]; H = sqrt(dot(h, h)); ew = [x / H for x in h]
    es = [ew[1] * er[2] - ew[2] * er[1], ew[2] * er[0] - ew[0] * er[2], ew[0] * er[1] - ew[1] * er[0]]
    T = matrix(6, 6)
    for i, e in enumerate((er, es, ew)):
        for j in range(3): T[i, j] = e[j]; T[i + 3, j + 3] = e[j]
    return T

REm = 6378136.3
ORBITS = {'low, e 0.001': (REm + 420e3, 0.001, 51.6), 'low, e 0.02': ((REm + 500e3) / 0.98, 0.02, 97.5), 'low, e 0.1': ((REm + 500e3) / 0.9, 0.1, 30),
          'navigation, e 0.005': (26560e3, 0.005, 55), 'stationary, e 0.0003': (42164e3, 0.0003, 0.05), 'transfer, e 0.73': ((REm + 250e3) / 0.27, 0.73, 6), 'Molniya, e 0.69': (26554e3, 0.69, 63.4)}
TYPED = [(107, 308, 169, 1500), (107, 308, 169, 0), (30, 2000, 50, 300), (100, 10000, 100, 1), (500, 200, 50, 100), (154, 308, 10, 5), (1e-3, 1e5, 1e-3, 1e4), (1e4, 1, 1e4, 0)]
worst_entry = 0; worst_block = 0; worst_closed = 0; worst_closed_d = 0; by = {t: [0, 0, 0] for t in TYPED}
for name, (a, e, inc) in ORBITS.items():
    le = lb = lc = ld = 0
    for nu in (0, 40, 110, 180, 250, 320):
        r, v = state_of(a, e, math.radians(inc), 0.7, 1.9, math.radians(nu))
        rd, vd = [float(x) for x in r], [float(x) for x in v]; r, v = [mpf(x) for x in rd], [mpf(x) for x in vd]
        n = sqrt(mpf(GM) / (1 / (2 / sqrt(sum(x * x for x in r)) - sum(x * x for x in v) / mpf(GM))) ** 3); T = 2 * pi / n
        ks = (1, max(3, round(86400 / float(T))))
        phis = [phi(r, v, k * T) for k in ks]; ends = [kepler(r, v, k * T) for k in ks]; A0 = axes(r, v)
        for typed in TYPED:
            for oblate in (False, True):
                Pd, _ = first(float, *typed, rd, vd, oblate); Pm, info = first(mpf, *typed, r, v, oblate)
                for i in range(6):
                    for j in range(6):
                        s = sqrt(Pm[i][i] * Pm[j][j])
                        if s > 0: le = max(le, abs(Pd[i][j] - Pm[i][j]) / s); by[typed][0] = max(by[typed][0], abs(Pd[i][j] - Pm[i][j]) / s)
                sig = [typed[0], typed[1], typed[2]]
                for i in range(3):
                    lb = max(lb, abs(math.sqrt(Pd[i][i]) / sig[i] - 1))
                    for j in range(i): lb = max(lb, abs(Pd[i][j]) / (sig[i] * sig[j]))
            # the closed form at whole revolutions, central field: in 50 digits, and with the doubles' first covariance
            Pm, info = first(mpf, *typed, r, v, False); Pd, _ = first(float, *typed, rd, vd, False)
            for k, PHI, end in zip(ks, phis, ends):
                A1 = axes(*end); PSI = A1 * PHI * A0.T
                G = mpf(typed[3]) * k * T / 86400; na = info['n'] * info['a']
                want = [sqrt(mpf(typed[0]) ** 2 + (G * info['vr'] / na) ** 2), sqrt(mpf(typed[1]) ** 2 + (G * info['vs'] / na) ** 2), mpf(typed[2])]
                # all in doubles: the 50-digit matrix rounded, turned and multiplied as the app's engine does
                Pn = np.array(Pd); PSn = np.array([[float(x) for x in row] for row in (A1 * PHI * A0.T).tolist()])
                PHn = np.array([[float(x) for x in row] for row in PHI.tolist()]); A1n = np.array([[float(x) for x in row] for row in A1.tolist()]); A0n = np.array([[float(x) for x in row] for row in A0.tolist()])
                Cn = (A1n @ PHn @ A0n.T) @ Pn @ (A1n @ PHn @ A0n.T).T
                by[typed][2] = max(by[typed][2], max(abs(math.sqrt(Cn[i, i]) / float(want[i]) - 1) for i in range(3)))
                for P, which in ((matrix(Pm), 'm'), (matrix(Pd), 'd')):
                    C = PSI * P * PSI.T
                    off = max(abs(sqrt(C[i, i]) / want[i] - 1) for i in range(3))
                    if which == 'm': lc = max(lc, off)
                    else: ld = max(ld, off); by[typed][1] = max(by[typed][1], off)
    print(f'{name}: doubles against 50 digits, every entry over the two sigmas {float(le):.2e}; position block off the typed {float(lb):.2e}; '
          f'closed form at whole revolutions: 50 digits {float(lc):.2e}, the doubles\' covariance carried in 50 digits {float(ld):.2e}')
    worst_entry = max(worst_entry, le); worst_block = max(worst_block, lb); worst_closed = max(worst_closed, lc); worst_closed_d = max(worst_closed_d, ld)
print(f'worst: entries {float(worst_entry):.2e}; position block {float(worst_block):.2e}; closed form {float(worst_closed):.2e} in 50 digits, {float(worst_closed_d):.2e} with the doubles')

for t, (e1, e2, e3) in by.items(): print(f'typed {t}: entries {float(e1):.2e}; closed form with the doubles\' covariance {float(e2):.2e}; with the matrix in doubles as well {float(e3):.2e}')
