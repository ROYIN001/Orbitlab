"""OE-7 Task 4 (S20-3B-OE7 section 9): the first covariance typed figures stand for, in many digits.

Python 3 and the pinned mpmath, outside CI. Nothing here runs the application or its modules, and no number here
was computed by them.

    python make_exact_fixture.py            writes exact-typed.json beside this file

Everything is at 50 digits. The states are formed from elements in the central field, rounded to doubles and
stored; every other number is computed from the stored doubles.

(a) The 36 numbers, from the task's text. With r, v the state, R = |r|, V = |v|, r^ = r / R, w^ = (r x v) / |r x v|,
s^ = w^ x r^, v_r = v . r^, v_s = v . s^, a = 1 / (2 / R - V^2 / gm), n = sqrt(gm / a^3) and

    g = -gm r / R^3 - k (x (1 - zeta), y (1 - zeta), z (3 - zeta)),  k = (3/2) j2 gm radius^2 / R^5,  zeta = 5 z^2 / R^2

with components g_r, g_s, g_w on the three axes, the covariance is the sum of c c^T over six columns (position
r, s, w, then velocity r, s, w), with the typed sigmas sR, sS, sW, the typed growth G, e = min(sR, sS / 2),
p = sqrt(max(0, sS^2 - 4 e^2)) and

    up      = (1, 0, 0, 0, g_r / v_s, 0)
    forward = (0, 1, 0, g_r / v_s, g_s / v_s - v_r g_r / v_s^2, g_w / v_s)

    1   sR up
    2   2 e forward + n e (0, 0, 0, v_s / V, -v_r / V, 0)
    3   p forward
    4   sW (0, 0, 1, 0, g_w / v_s, 0)
    5   u (0, 0, 0, v_r / V, v_s / V, 0),  u = G n a / (259,200 V)
    6   (0, 0, 0, 0, 0, n sW)

(b) A two-body flight of whole revolutions from each state, by the eccentric anomaly (the change of it, found by
Newton's steps from n t), and its transition matrix by central differences: each position component moved by
1e-18 of the length of the position, each velocity component by 1e-18 of the length of the velocity.

The cases: seven orbits (semi-major axis, eccentricity, inclination; node 0.7 rad, argument of perigee 1.9 rad) from
true anomalies of 40, 180 and 250 degrees; eight typed figures; each with J2 in g and without: 336. The flights:
each of the 21 states over one revolution and over max(3, the whole number of revolutions nearest 86,400 s), the
period from the stored state: 42.

Self-checks, stored in meta; the file is not written when one fails:
    the position block of every stored covariance, at 50 digits: each sigma within 1e-40 of the typed one,
        relative (a typed sigma has none of 0 here), and each off-diagonal entry within 1e-40 of the two sigmas;
    the closed form at whole revolutions in the central field, with D = G t / 86,400 and v_r, v_s, n, a the
        start's: radial sqrt(sR^2 + (D v_r / (n a))^2), along-track sqrt(sS^2 + (D v_s / (n a))^2), cross-track
        sW. This file's covariance (J2 out of g) carried by this file's transition matrix, in the end state's
        axes, against the three, relative: no more than 1e-25 on any of the eight typed figures and 42 flights;
    the same columns in Python floats against the 50 digits, each entry over the root of the product of its two
        diagonal entries: no more than a quarter of row Y1's bound on each of its three kinds of case.
"""
import json
import math
import sys
from pathlib import Path

import mpmath as mp

NAME = 'make_exact_fixture.py'
VERSION = 1
HERE = Path(__file__).resolve().parent
DIGITS = 50
mp.mp.dps = DIGITS

GM = 3.986004415e14
RADIUS = 6378136.3
J2 = math.sqrt(5.0) * 0.484165143790815e-3          # formed in doubles, as the test forms it from the app's table
NODE, PERIGEE = '0.7', '1.9'
# name, semi-major axis (m) as text or None, perigee height over RADIUS (m) or None, eccentricity, inclination (degrees)
ORBITS = (('low, e 0.001', '6798136.3', None, '0.001', '51.6'),
          ('low, e 0.02', None, '500000', '0.02', '97.5'),
          ('low, e 0.1', None, '500000', '0.1', '30'),
          ('navigation', '26560000', None, '0.005', '55'),
          ('stationary', '42164000', None, '0.0003', '0.05'),
          ('transfer', None, '250000', '0.73', '6'),
          ('Molniya', '26554000', None, '0.69', '63.4'))
ANOMALIES = (40, 180, 250)
ORDINARY = ((107.0, 308.0, 169.0, 1500.0), (107.0, 308.0, 169.0, 0.0), (30.0, 2000.0, 50.0, 300.0),
            (100.0, 10000.0, 100.0, 1.0), (500.0, 200.0, 50.0, 100.0), (154.0, 308.0, 10.0, 5.0))
LONG_ALONG = (0.001, 100000.0, 0.001, 10000.0)
LONG_ACROSS = (10000.0, 1.0, 10000.0, 0.0)
TYPED = ORDINARY + (LONG_ALONG, LONG_ACROSS)
REVOLUTIONS = (15, 15, 13, 3, 3, 3, 3)               # what the text says the rule gives; asserted below
DAY = 86400
STEP = mp.mpf('1e-18')
POSITION_BOUND = mp.mpf('1e-40')
CLOSED_BOUND = mp.mpf('1e-25')
Y1_BOUNDS = (('ordinary', 1e-12), ('long across', 1e-12), ('long along', 1e-6))


def kind_of(typed):
    return 'long along' if typed == LONG_ALONG else 'long across' if typed == LONG_ACROSS else 'ordinary'


# ---- the arithmetic, on any number type (mpmath numbers; Python floats in the third self-check) ----

def dot(a, b):
    return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]


def cross(a, b):
    return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]


def frame(state, sqrt):
    """R, V, the axes r^, s^, w^, and v_r, v_s of a state [x, y, z, vx, vy, vz]."""
    r, v = state[:3], state[3:]
    R, V = sqrt(dot(r, r)), sqrt(dot(v, v))
    h = cross(r, v)
    hn = sqrt(dot(h, h))
    rh = [x / R for x in r]
    wh = [x / hn for x in h]
    sh = cross(wh, rh)
    return R, V, rh, sh, wh, dot(v, rh), dot(v, sh)


def columns(typed, state, gm, j2, radius, sqrt=mp.sqrt):
    """The six columns of the text, each six numbers."""
    sR, sS, sW, G = typed
    r = state[:3]
    R, V, rh, sh, wh, vr, vs = frame(state, sqrt)
    a = 1 / (2 / R - V * V / gm)
    n = sqrt(gm / (a * a * a))
    k = 3 * j2 * gm * radius * radius / (2 * R ** 5)
    zeta = 5 * r[2] * r[2] / (R * R)
    g = [-gm * r[0] / R ** 3 - k * r[0] * (1 - zeta), -gm * r[1] / R ** 3 - k * r[1] * (1 - zeta), -gm * r[2] / R ** 3 - k * r[2] * (3 - zeta)]
    gr, gs, gw = dot(g, rh), dot(g, sh), dot(g, wh)
    zero = sR * 0
    up = [zero + 1, zero, zero, zero, gr / vs, zero]
    forward = [zero, zero + 1, zero, gr / vs, gs / vs - vr * gr / (vs * vs), gw / vs]
    e = min(sR, sS / 2)
    p = sqrt(max(zero, sS * sS - 4 * e * e))
    u = G * n * a / (259200 * V)
    second = [zero, zero, zero, vs / V, -vr / V, zero]
    return [[sR * x for x in up],
            [2 * e * x + n * e * y for x, y in zip(forward, second)],
            [p * x for x in forward],
            [zero, zero, sW, zero, sW * gw / vs, zero],
            [zero, zero, zero, u * vr / V, u * vs / V, zero],
            [zero, zero, zero, zero, zero, n * sW]]


def covariance(typed, state, gm, j2, radius, sqrt=mp.sqrt):
    cols = columns(typed, state, gm, j2, radius, sqrt)
    return [[sum(c[i] * c[j] for c in cols) for j in range(6)] for i in range(6)]


def kepler(state, gm, t):
    """The state t seconds on in the central field: a bound orbit, by the change of the eccentric anomaly."""
    r0, v0 = state[:3], state[3:]
    R0 = mp.sqrt(dot(r0, r0))
    a = 1 / (2 / R0 - dot(v0, v0) / gm)
    n = mp.sqrt(gm / a ** 3)
    sigma = dot(r0, v0) / mp.sqrt(gm * a)             # e sin E0
    c0 = 1 - R0 / a                                   # e cos E0
    x = n * t
    for _ in range(200):
        f = x - c0 * mp.sin(x) + sigma * (1 - mp.cos(x)) - n * t
        step = f / (1 - c0 * mp.cos(x) + sigma * mp.sin(x))
        x -= step
        if abs(step) < mp.mpf(10) ** (-(DIGITS - 4)):
            break
    else:
        raise AssertionError('Kepler\'s equation did not settle')
    R = a * (1 - c0 * mp.cos(x) + sigma * mp.sin(x))
    f = 1 - a / R0 * (1 - mp.cos(x))
    g = t - (x - mp.sin(x)) / n
    fd = -mp.sqrt(gm * a) / (R * R0) * mp.sin(x)
    gd = 1 - a / R * (1 - mp.cos(x))
    return [f * r0[i] + g * v0[i] for i in range(3)] + [fd * r0[i] + gd * v0[i] for i in range(3)]


def transition(state, gm, t):
    """The 6 x 6 of d(state at t) / d(state), by central differences."""
    R, V = mp.sqrt(dot(state[:3], state[:3])), mp.sqrt(dot(state[3:], state[3:]))
    cols = []
    for j in range(6):
        h = STEP * (R if j < 3 else V)
        plus, minus = list(state), list(state)
        plus[j] += h
        minus[j] -= h
        a, b = kepler(plus, gm, t), kepler(minus, gm, t)
        cols.append([(a[i] - b[i]) / (2 * h) for i in range(6)])
    return [[cols[j][i] for j in range(6)] for i in range(6)]


def carried_sigmas(P, phi, start, end):
    """The three position sigmas of Phi-carried P (given in the axes of `start`), in the axes of `end`."""
    _, _, r0, s0, w0, _, _ = frame(start, mp.sqrt)
    _, _, r1, s1, w1, _, _ = frame(end, mp.sqrt)
    A0, A1 = [r0, s0, w0], [r1, s1, w1]
    # Psi = J(end) Phi J(start)^T, its first three rows only
    psi = [[sum(A1[i][k] * phi[k][3 * (j // 3) + q] * A0[j % 3][q] for k in range(3) for q in range(3)) for j in range(6)] for i in range(3)]
    return [mp.sqrt(sum(psi[i][a] * P[a][b] * psi[i][b] for a in range(6) for b in range(6))) for i in range(3)]


def closed_sigmas(typed, start, gm, t):
    sR, sS, sW, G = typed
    R, V, _, _, _, vr, vs = frame(start, mp.sqrt)
    a = 1 / (2 / R - V * V / gm)
    n = mp.sqrt(gm / a ** 3)
    D = G * t / DAY
    return [mp.sqrt(sR * sR + (D * vr / (n * a)) ** 2), mp.sqrt(sS * sS + (D * vs / (n * a)) ** 2), sW]


def state_of(a, e, incl, node, perigee, nu, gm):
    p = a * (1 - e * e)
    R = p / (1 + e * mp.cos(nu))
    q = [R * mp.cos(nu), R * mp.sin(nu)]
    qd = [-mp.sqrt(gm / p) * mp.sin(nu), mp.sqrt(gm / p) * (e + mp.cos(nu))]
    cO, sO, ci, si, cw, sw = mp.cos(node), mp.sin(node), mp.cos(incl), mp.sin(incl), mp.cos(perigee), mp.sin(perigee)
    P = [cO * cw - sO * sw * ci, sO * cw + cO * sw * ci, sw * si]
    Q = [-cO * sw - sO * cw * ci, -sO * sw + cO * cw * ci, cw * si]
    return [q[0] * P[i] + q[1] * Q[i] for i in range(3)] + [qd[0] * P[i] + qd[1] * Q[i] for i in range(3)]


# ---- storage ----

def exact(x):
    return [mp.mpf(v) for v in x]


def upper(C):
    return [C[i][j] for i in range(6) for j in range(i, 6)]


def number(x):
    return '%.17g' % float(x)


def write(obj):
    """The fixture's own writer: no spaces, every number with 17 significant digits."""
    if isinstance(obj, dict):
        return '{' + ','.join(json.dumps(k) + ':' + write(v) for k, v in obj.items()) + '}'
    if isinstance(obj, (list, tuple)):
        return '[' + ','.join(write(v) for v in obj) + ']'
    if isinstance(obj, bool) or obj is None or isinstance(obj, str):
        return json.dumps(obj)
    if isinstance(obj, int):
        return str(obj)
    return number(obj)


def entry_measure(C, ref):
    """The largest |C[i][j] - ref[i][j]| over the root of ref[i][i] ref[j][j]; 0 over 0 counts as 0."""
    worst = mp.mpf(0)
    for i in range(6):
        for j in range(6):
            diff, scale = abs(mp.mpf(C[i][j]) - ref[i][j]), mp.sqrt(ref[i][i] * ref[j][j])
            if diff == 0:
                continue
            assert scale > 0, 'a difference over a scale of 0'
            worst = max(worst, diff / scale)
    return worst


def main():
    gm, radius = mp.mpf(GM), mp.mpf(RADIUS)
    states = []
    for name, a_text, height, e_text, incl in ORBITS:
        e = mp.mpf(e_text)
        a = mp.mpf(a_text) if a_text else (radius + mp.mpf(height)) / (1 - e)
        for anomaly in ANOMALIES:
            s = state_of(a, e, mp.radians(mp.mpf(incl)), mp.mpf(NODE), mp.mpf(PERIGEE), mp.radians(anomaly), gm)
            states.append((name, anomaly, [float(x) for x in s]))

    # (a) the cases
    cases = []
    worst_position, worst_floats = mp.mpf(0), {k: (0.0, '') for k, _ in Y1_BOUNDS}
    held = {}
    for name, anomaly, state in states:
        for typed in TYPED:
            for oblate in (True, False):
                j2 = J2 if oblate else 0.0
                C = covariance(exact(typed), exact(state), gm, mp.mpf(j2), radius)
                for i in range(3):
                    worst_position = max(worst_position, abs(mp.sqrt(C[i][i]) / mp.mpf(typed[i]) - 1))
                    for j in range(i + 1, 3):
                        worst_position = max(worst_position, abs(C[i][j]) / (mp.mpf(typed[i]) * mp.mpf(typed[j])))
                Cf = covariance(list(typed), list(state), GM, j2, RADIUS, math.sqrt)
                m, kind = float(entry_measure(Cf, C)), kind_of(typed)
                if m > worst_floats[kind][0]:
                    worst_floats[kind] = (m, f"{name} from {anomaly} deg, {typed}, {'with' if oblate else 'without'} J2")
                cases.append({'orbit': name, 'anomaly': anomaly, 'typed': list(typed), 'oblate': oblate, 'state': state, 'covariance': upper(C)})
                if not oblate:
                    held[(name, anomaly, typed)] = C

    # (b) the flights
    flights, worst_closed, where_closed, counts_seen = [], mp.mpf(0), '', []
    for name, anomaly, state in states:
        start = exact(state)
        R, V = mp.sqrt(dot(start[:3], start[:3])), mp.sqrt(dot(start[3:], start[3:]))
        a = 1 / (2 / R - V * V / gm)
        period = 2 * mp.pi * mp.sqrt(a ** 3 / gm)
        many = max(3, int(mp.nint(DAY / period)))
        if anomaly == ANOMALIES[0]:
            counts_seen.append(many)
        for revolutions in (1, many):
            t = revolutions * period
            end = kepler(start, gm, t)
            phi = transition(start, gm, t)
            for typed in TYPED:
                got = carried_sigmas(held[(name, anomaly, typed)], phi, start, end)
                ref = closed_sigmas(exact(typed), start, gm, t)
                for x, y in zip(got, ref):
                    m = abs(x / y - 1)
                    if m > worst_closed:
                        worst_closed, where_closed = m, f'{name} from {anomaly} deg, {revolutions} revolutions, {typed}'
            flights.append({'orbit': name, 'anomaly': anomaly, 'revolutions': revolutions, 'seconds': t, 'start': state,
                            'end': end, 'matrix': [phi[i][j] for i in range(6) for j in range(6)]})

    counts = {'cases': len(cases), 'flights': len(flights), 'states': len(states)}
    floats = {kind: {'bound': bound / 4, 'worst': worst_floats[kind][0], 'where': worst_floats[kind][1]} for kind, bound in Y1_BOUNDS}
    meta = {
        'generator': NAME, 'version': VERSION,
        'what': 'the first covariance of typed figures by the six columns of S20-3B-OE7 section 9, and two-body flights of whole revolutions with their transition matrices, at 50 digits',
        'tools': {'python': sys.version.split()[0], 'mpmath': mp.__version__},
        'digits': DIGITS,
        'elements': {'node': float(NODE), 'perigee': float(PERIGEE), 'anomalies': list(ANOMALIES),
                     'orbits': [{'orbit': name, 'semiMajorAxis': float(a_text) if a_text else None, 'perigeeHeight': float(height) if height else None,
                                 'eccentricity': float(e_text), 'inclination': float(incl)} for name, a_text, height, e_text, incl in ORBITS]},
        'typed': {'ordinary': [list(t) for t in ORDINARY], 'longAlong': list(LONG_ALONG), 'longAcross': list(LONG_ACROSS)},
        'revolutions': counts_seen,
        'layout': {'covariance': 'the 21 numbers of the upper triangle, row-major; rows and columns position r, s, w then velocity r, s, w, in the axes of the state',
                   'typed': 'radial, along-track and cross-track sigma, m, and the growth, m a day',
                   'state': 'x, y, z, m, then vx, vy, vz, m/s',
                   'matrix': '36 numbers, row-major, in the frame of the states: d(end) / d(start) over `seconds`',
                   'seconds': 'the whole revolutions, the period from the stored start in 50 digits'},
        'selfChecks': {'positionBlock': {'what': 'at 50 digits, over every case: |sigma / typed - 1| and |an off-diagonal entry| over the two typed sigmas',
                                         'bound': POSITION_BOUND, 'worst': worst_position},
                       'closedForm': {'what': 'at 50 digits, over the eight typed figures and the 42 flights, J2 out of g: |a carried position sigma / the closed one - 1|',
                                      'bound': CLOSED_BOUND, 'worst': worst_closed, 'where': where_closed},
                       'floatsAgainstDigits': {'what': 'the columns in Python floats against 50 digits, the entry measure, by row Y1\'s three kinds; each bound is a quarter of the row\'s',
                                               'kinds': floats}},
        'counts': counts,
    }
    print(f'position block {mp.nstr(worst_position, 3)}; closed form {mp.nstr(worst_closed, 3)} ({where_closed})', file=sys.stderr)
    for kind, f in floats.items():
        print(f"floats, {kind}: {f['worst']:.2e} against {f['bound']:.2e} ({f['where']})", file=sys.stderr)
    assert counts == {'cases': 336, 'flights': 42, 'states': 21}, counts
    assert tuple(counts_seen) == REVOLUTIONS, counts_seen
    assert worst_position <= POSITION_BOUND, f'the position block is {mp.nstr(worst_position, 3)} off: sent back'
    assert worst_closed <= CLOSED_BOUND, f'the closed form is {mp.nstr(worst_closed, 3)} off ({where_closed}): sent back'
    for kind, f in floats.items():
        assert f['worst'] <= f['bound'], f"the floats are {f['worst']:.2e} from the digits on the {kind} cases ({f['where']}): Y1 is sent back"
    text = write({'meta': meta, 'field': {'gm': GM, 'radius': RADIUS, 'j2': J2}, 'cases': cases, 'flights': flights}) + '\n'
    assert len(text) <= 400000, len(text)
    (HERE / 'exact-typed.json').write_text(text)
    print(f'wrote {counts}, {len(text)} bytes', file=sys.stderr)


if __name__ == '__main__':
    main()
