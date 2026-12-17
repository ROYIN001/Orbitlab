# Fresh reader's reference, coded from section 9's "The reference" / "The cases" alone. mpmath only.
import json, sys, math
from mpmath import mp, mpf, sqrt, sin, cos, pi, matrix, fabs, nint

mp.dps = int(sys.argv[1]) if len(sys.argv) > 1 else 50
EXTRA = len(sys.argv) > 2 and sys.argv[2] == 'extra'

GM = mpf('3.986004415e14')
RADIUS = mpf('6378136.3')
J2_DOUBLE = math.sqrt(5) * 0.484165143790815e-3  # formed in doubles, as the text says
FIELD = dict(gm=float(GM), radius=float(RADIUS), j2=J2_DOUBLE)

deg = pi / 180
# GUESS: "perigee 500 km over the radius" = perigee radius field radius + 500 km; a = rp / (1 - e)
ORBITS = [
    ('low-0.001', mpf('6798136.3'), mpf('0.001'), mpf('51.6')),
    ('low-0.02', (RADIUS + 500000) / (1 - mpf('0.02')), mpf('0.02'), mpf('97.5')),
    ('low-0.1', (RADIUS + 500000) / (1 - mpf('0.1')), mpf('0.1'), mpf('30')),
    ('navigation', mpf('26560000'), mpf('0.005'), mpf('55')),
    ('stationary', mpf('42164000'), mpf('0.0003'), mpf('0.05')),
    ('transfer', (RADIUS + 250000) / (1 - mpf('0.73')), mpf('0.73'), mpf('6')),
    ('molniya', mpf('26554000'), mpf('0.69'), mpf('63.4')),
]
ANOMALIES = [40, 180, 250] + ([0, 90, 310] if EXTRA else [])
TYPED = [(107, 308, 169, 1500), (107, 308, 169, 0), (30, 2000, 50, 300), (100, 10000, 100, 1), (500, 200, 50, 100),
         (154, 308, 10, 5), ('0.001', 100000, '0.001', 10000), (10000, 1, 10000, 0)]
NODE, ARGP = mpf('0.7'), mpf('1.9')


def state_of(a, e, inc, nu):
    p = a * (1 - e * e)
    r = p / (1 + e * cos(nu))
    rp = [r * cos(nu), r * sin(nu), mpf(0)]
    k = sqrt(GM / p)
    vp = [-k * sin(nu), k * (e + cos(nu)), mpf(0)]
    cO, sO, cw, sw, ci, si = cos(NODE), sin(NODE), cos(ARGP), sin(ARGP), cos(inc), sin(inc)
    Rm = [[cO * cw - sO * sw * ci, -cO * sw - sO * cw * ci, sO * si],
          [sO * cw + cO * sw * ci, -sO * sw + cO * cw * ci, -cO * si],
          [sw * si, cw * si, ci]]
    rot = lambda x: [sum(Rm[i][j] * x[j] for j in range(3)) for i in range(3)]
    return rot(rp) + rot(vp)


def dot(a, b): return sum(x * y for x, y in zip(a, b))
def cross(a, b): return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]


def axes(y):
    r, v = y[:3], y[3:]
    R = sqrt(dot(r, r))
    h = cross(r, v)
    H = sqrt(dot(h, h))
    rh = [x / R for x in r]
    wh = [x / H for x in h]
    sh = cross(wh, rh)
    return rh, sh, wh


def typed_first(sig, G, y, gm, j2, radius, num=mpf, root=sqrt):
    """The six columns of the text. num/root let the same code run in Python floats."""
    y = [num(c) for c in y]
    r, v = y[:3], y[3:]
    R = root(dot(r, r)); V = root(dot(v, v))
    h = cross(r, v); H = root(dot(h, h))
    rh = [x / R for x in r]; wh = [x / H for x in h]; sh = cross(wh, rh)
    vr, vs = dot(v, rh), dot(v, sh)
    a = 1 / (2 / R - V * V / gm)
    n = root(gm / a ** 3)
    k = num(3) / 2 * j2 * gm * radius ** 2 / R ** 5
    zeta = 5 * r[2] ** 2 / R ** 2
    g = [-gm * r[0] / R ** 3 - k * r[0] * (1 - zeta), -gm * r[1] / R ** 3 - k * r[1] * (1 - zeta),
         -gm * r[2] / R ** 3 - k * r[2] * (3 - zeta)]
    gr, gs, gw = dot(g, rh), dot(g, sh), dot(g, wh)
    up = [1, 0, 0, 0, gr / vs, 0]
    fw = [0, 1, 0, gr / vs, gs / vs - vr * gr / vs ** 2, gw / vs]
    sR, sS, sW = [num(s) for s in sig]; G = num(G)
    e = min(sR, sS / 2)
    p = root(max(num(0), sS * sS - 4 * e * e))
    u = G * n * a / (259200 * V)
    tw = [0, 0, 0, vs / V, -vr / V, 0]
    cols = [[sR * x for x in up], [2 * e * fw[i] + n * e * tw[i] for i in range(6)], [p * x for x in fw],
            [0, 0, sW, 0, sW * gw / vs, 0], [0, 0, 0, u * vr / V, u * vs / V, 0], [0, 0, 0, 0, 0, n * sW]]
    P = [[sum(c[i] * c[j] for c in cols) for j in range(6)] for i in range(6)]
    return P, dict(vr=vr, vs=vs, n=n, a=a, u=u)


def kepler(y, t):
    """Two-body flight by the (difference of the) eccentric anomaly, f and g series in closed form."""
    r0, v0 = y[:3], y[3:]
    R0 = sqrt(dot(r0, r0)); V2 = dot(v0, v0)
    a = 1 / (2 / R0 - V2 / GM)
    n = sqrt(GM / a ** 3)
    s0 = dot(r0, v0) / sqrt(GM)
    M = n * t
    E = M
    for _ in range(200):
        F = E - (1 - R0 / a) * sin(E) + s0 / sqrt(a) * (1 - cos(E)) - M
        dF = 1 - (1 - R0 / a) * cos(E) + s0 / sqrt(a) * sin(E)
        d = F / dF
        E -= d
        if fabs(d) < mpf(10) ** (-(mp.dps - 3)):
            break
    R = a + (R0 - a) * cos(E) + s0 * sqrt(a) * sin(E)
    f = 1 - a * (1 - cos(E)) / R0
    g = t - sqrt(a ** 3 / GM) * (E - sin(E))
    fd = -sqrt(GM * a) * sin(E) / (R * R0)
    gd = 1 - a * (1 - cos(E)) / R
    return [f * r0[i] + g * v0[i] for i in range(3)] + [fd * r0[i] + gd * v0[i] for i in range(3)]


def stm(y, t):
    R = sqrt(dot(y[:3], y[:3])); V = sqrt(dot(y[3:], y[3:]))
    cols = []
    for j in range(6):
        d = mpf('1e-18') * (R if j < 3 else V)
        yp = list(y); ym = list(y)
        yp[j] += d; ym[j] -= d
        a, b = kepler(yp, t), kepler(ym, t)
        cols.append([(a[i] - b[i]) / (2 * d) for i in range(6)])
    return [[cols[j][i] for j in range(6)] for i in range(6)]


def J(y):
    rh, sh, wh = axes(y)
    A = [rh, sh, wh]
    M = [[mpf(0)] * 6 for _ in range(6)]
    for i in range(3):
        for j in range(3):
            M[i][j] = A[i][j]; M[i + 3][j + 3] = A[i][j]
    return matrix(M)


def f17(x): return float(x)

cases, flights, states = [], [], []
worst = dict(pos_diag=mpf(0), pos_off=mpf(0), closed=mpf(0), closed_where=None, floats={}, closed_by_typed={})
for name, a, e, inc in ORBITS:
    for nu in ANOMALIES:
        y = [mpf(float(c)) for c in state_of(a, e, inc * deg, nu * deg)]  # stored as doubles
        states.append((name, nu, y))
        for ti, typed in enumerate(TYPED):
            sig = [mpf(x) for x in typed[:3]]; G = mpf(typed[3])
            typedf = [float(mpf(x)) for x in typed]
            for oblate in (True, False):
                j2 = mpf(J2_DOUBLE) if oblate else mpf(0)
                P, _ = typed_first(sig, G, y, GM, j2, RADIUS)
                # self-check 1: the position block
                for i in range(3):
                    worst['pos_diag'] = max(worst['pos_diag'], fabs(sqrt(P[i][i]) / sig[i] - 1))
                    for j in range(3):
                        if i != j:
                            worst['pos_off'] = max(worst['pos_off'], fabs(P[i][j]) / (sig[i] * sig[j]))
                # self-check 3: Python floats against these digits
                Pf, _ = typed_first(typedf[:3], typedf[3], [float(c) for c in y], float(GM), float(j2), float(RADIUS),
                                    num=float, root=math.sqrt)
                m = mpf(0)
                for i in range(6):
                    for j in range(6):
                        den = sqrt(P[i][i] * P[j][j])
                        diff = fabs(mpf(Pf[i][j]) - P[i][j])
                        m = max(m, mpf(0) if (diff == 0) else (diff / den if den != 0 else mpf('inf')))
                kind = 'long-thin' if ti == 6 else 'wide-short' if ti == 7 else 'ordinary'
                worst['floats'][kind] = max(worst['floats'].get(kind, mpf(0)), m)
                cases.append(dict(orbit=name, anomaly=nu, typed=typedf, oblate=oblate, state=[f17(c) for c in y],
                                  covariance=[f17(P[i][j]) for i in range(6) for j in range(i, 6)]))
        # flights
        R = sqrt(dot(y[:3], y[:3])); V2 = dot(y[3:], y[3:])
        aa = 1 / (2 / R - V2 / GM); n = sqrt(GM / aa ** 3); T = 2 * pi / n
        kday = max(3, int(nint(mpf(86400) / T)))   # GUESS: "the whole number nearest a day, at least three"
        for k in (1, kday):
            t = k * T
            end = kepler(y, t)
            Phi = matrix(stm(y, t))
            flights.append(dict(orbit=name, anomaly=nu, revolutions=k, seconds=f17(t), start=[f17(c) for c in y],
                                end=[f17(c) for c in end], matrix=[f17(Phi[i, j]) for i in range(6) for j in range(6)]))
            # self-check 2: the closed form, in these digits
            Psi = J(end) * Phi * J(y).T
            for ti, typed in enumerate(TYPED):
                sig = [mpf(x) for x in typed[:3]]; G = mpf(typed[3])
                P0, q = typed_first(sig, G, y, GM, mpf(0), RADIUS)
                P = Psi * matrix(P0) * Psi.T
                D = G * t / 86400
                closed = [sqrt(sig[0] ** 2 + (D * q['vr'] / (q['n'] * q['a'])) ** 2),
                          sqrt(sig[1] ** 2 + (D * q['vs'] / (q['n'] * q['a'])) ** 2), sig[2]]
                for i in range(3):
                    m = fabs(sqrt(P[i, i]) / closed[i] - 1)
                    key = str(typed)
                    if m > worst['closed_by_typed'].get(key, (mpf(0),))[0]:
                        worst['closed_by_typed'][key] = (m, name, nu, k, i)
                    if m > worst['closed']:
                        worst['closed'] = m; worst['closed_where'] = (name, nu, k, typed, i)

meta = dict(digits=mp.dps, pos_diag=float(worst['pos_diag']), pos_off=float(worst['pos_off']),
            closed=float(worst['closed']), closed_where=str(worst['closed_where']),
            floats={k: float(v) for k, v in worst['floats'].items()},
            closed_by_typed={k: (float(v[0]),) + tuple(str(x) for x in v[1:]) for k, v in worst['closed_by_typed'].items()})
print(json.dumps(meta, indent=1))
out = '/home/claude/p3/e7reader/ref-%d%s.json' % (mp.dps, '-extra' if EXTRA else '')
json.dump(dict(meta=meta, field=FIELD, cases=cases, flights=flights), open(out, 'w'), separators=(',', ':'))
import os
print(out, os.path.getsize(out), 'bytes;', len(cases), 'cases;', len(flights), 'flights')
