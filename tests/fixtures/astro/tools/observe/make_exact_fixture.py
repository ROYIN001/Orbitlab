"""OE-8 Task 2 (S20-3B-OE8 section 7): what a site measures of a satellite, with the signal's time of flight, in many digits.

Python 3 and the pinned mpmath, outside CI. Nothing here runs the application or its modules except through
make_sites.mjs, which forms the four sites' states and axes in GCRF with the base's frames (the text allows it):

    OBS_OUT=<a scratch folder outside the repository> node make_sites.mjs
    OBS_OUT=<the same folder> python make_exact_fixture.py      writes exact-observe.json beside this file

The sites' numbers are read from $OBS_OUT/sites.json as doubles. The satellites are drawn here (random.Random,
seed 20261218) and placed in Python floats; everything else is computed at 50 digits from the stored doubles.

The models, from the task's text. c = 299,792,458 m/s; r, v the satellite at reception, R, V, A the site's.
    g(r) = -gm r / |r|^3 - k (x (1 - zeta), y (1 - zeta), z (3 - zeta)), k = (3/2) j2 gm radius^2 / |r|^5, zeta = 5 z^2 / |r|^2
    r_e(t) = r - v t + g t^2 / 2,  v_e(t) = v - g t   (g at r)
    down leg: t_d = |r_e(t_d) - R| / c, d = r_e(t_d) - R;  up leg: D = t_d + t_u, R_t = R - V D + A D^2 / 2,
    V_t = V - A D, t_u = |r_e(t_d) - R_t| / c, d_u = r_e(t_d) - R_t
    angles: E, N, U = d . east, north, up; azimuth atan2(E, N) in [0, 2 pi), elevation atan2(U, sqrt(E^2 + N^2))
    range |d|; range rate u . (v_e - V); two-way: the means of the two legs' ranges and of u . (v_e - V), u_u . (v_e - V_t)
Here each fixed point is solved to its limit at 50 digits (not the module's ten iterates, which reach it in doubles).

The partials, twice and independently:
    `partials`    the text's formulas: G dr = -(gm / |r|^3)(dr - 3 r^ (r^ . dr)) (the central term's gradient alone),
                  dr_e = dr - t dv + t^2 G dr / 2 - v_e dt, dv_e = dv - t G dr - g dt,
                  dt_d = u . (dr - t_d dv + t_d^2 G dr / 2) / (c + u . v_e), dd = dr_e,
                  dt_u = (u_u . dd + (u_u . V_t) dt_d) / (c - u_u . V_t), dd_u = dd + V_t (dt_d + dt_u), dV_t = -A (dt_d + dt_u)
    `differences` central differences of the 50-digit values, each component of r moved by 1e-15 of |r| and each of v
                  by 1e-15 of |v|, with the J2 term's acceleration held at its value at r and the central term's
                  left to move with the moved position.

The cases: four sites (make_sites.mjs) and six orbits by semi-major axis and eccentricity; for each site and orbit
five satellites: an azimuth uniform in [0, 2 pi), an elevation uniform in 2 to 82 deg for four and 85 to 89.5 deg
for the fifth, a radius uniform between perigee and apogee, the satellite where that line of sight from the site
meets that radius, its speed by vis-viva and its flight-path angle by the orbit's angular momentum with a sign
drawn, the horizontal part of its velocity in a uniformly drawn direction: 120 cases. Each has five kinds: angles,
range and rangeRate (one-way), range2 and rangeRate2 (two-way).

Self-checks, stored in meta; the file is not written when one fails:
    every 50-digit fixed point satisfies itself to 1e-45 s (those of the moved states too);
    the formulas' partials against the differences within 1e-20 of their block (each row, each block of three).
"""
import json
import math
import os
import platform
import random
from importlib import metadata
from pathlib import Path

import mpmath as mp

HERE = Path(__file__).resolve().parent
NAME = 'make_exact_fixture.py'
VERSION = 1
DIGITS = 50
SEED = 20261218
C = mp.mpf(299792458)
STEP = mp.mpf('1e-15')
FIXED_BOUND, DIFFERENCE_BOUND = mp.mpf('1e-45'), mp.mpf('1e-20')
ORBITS = [('station', 6778136.3, 0.0), ('low, e 0.001', 7178136.3, 0.001), ('navigation', 26560e3, 0.005),
          ('stationary', 42164e3, 0.0003), ('Molniya', 26554e3, 0.69), ('transfer', 24400e3, 0.73)]
KINDS = (('angles', 'azimuth-elevation', False), ('range', 'range', False), ('rangeRate', 'range-rate', False),
         ('range2', 'range', True), ('rangeRate2', 'range-rate', True))
PER_SITE_ORBIT = 5

mp.mp.dps = DIGITS


# ---- vectors of three mpf

def add(a, b): return [a[i] + b[i] for i in range(3)]
def sub(a, b): return [a[i] - b[i] for i in range(3)]
def mul(k, a): return [k * a[i] for i in range(3)]
def dot(a, b): return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
def norm(a): return mp.sqrt(dot(a, a))
def mpv(xs): return [mp.mpf(x) for x in xs]


def central(r, gm):
    R = norm(r)
    return mul(-gm / R ** 3, r)


def j2_term(r, field):
    gm, j2, radius = field
    R = norm(r)
    k = mp.mpf(3) / 2 * j2 * gm * radius ** 2 / R ** 5
    zeta = 5 * r[2] ** 2 / R ** 2
    return [-k * r[0] * (1 - zeta), -k * r[1] * (1 - zeta), -k * r[2] * (3 - zeta)]


def fixed_point(f):
    """The fixed point of t = f(t) from 0, iterated until it repeats at this precision; and |t - f(t)| there."""
    t = mp.mpf(0)
    for _ in range(60):
        nxt = f(t)
        if nxt == t:
            break
        t = nxt
    return t, abs(t - f(t))


class Worst:
    def __init__(self): self.fixed = mp.mpf(0); self.difference = mp.mpf(0); self.where = ''


def measure(kind, two_way, r, v, site, field, g, worst):
    """The value(s) and the down leg's delay, with the satellite shifted by the acceleration g (taken at r)."""
    R, V, A, east, north, up = site
    re = lambda t: add(sub(r, mul(t, v)), mul(t * t / 2, g))
    td, res = fixed_point(lambda t: norm(sub(re(t), R)) / C)
    worst.fixed = max(worst.fixed, res)
    d = sub(re(td), R)
    ve = sub(v, mul(td, g))
    if kind == 'azimuth-elevation':
        E, N, U = dot(d, east), dot(d, north), dot(d, up)
        az = mp.atan2(E, N)
        if az < 0: az += 2 * mp.pi
        return [az, mp.atan2(U, mp.sqrt(E * E + N * N))], td
    L = norm(d)
    rate = dot(d, sub(ve, V)) / L
    if not two_way:
        return [L if kind == 'range' else rate], td
    rE = re(td)
    at = lambda t: (add(sub(R, mul(td + t, V)), mul((td + t) ** 2 / 2, A)), sub(V, mul(td + t, A)))
    tu, res = fixed_point(lambda t: norm(sub(rE, at(t)[0])) / C)
    worst.fixed = max(worst.fixed, res)
    Rt, Vt = at(tu)
    du = sub(rE, Rt)
    LU = norm(du)
    if kind == 'range':
        return [(L + LU) / 2], td
    return [(rate + dot(du, sub(ve, Vt)) / LU) / 2], td


def formulas(kind, two_way, r, v, site, field, worst):
    """The values, the delay and the text's partials (rows of six)."""
    gm = field[0]
    R, V, A, east, north, up = site
    g = add(central(r, gm), j2_term(r, field))
    value, td = measure(kind, two_way, r, v, site, field, g, worst)
    rr = norm(r); rh = mul(1 / rr, r); c3 = gm / rr ** 3
    G = lambda x: mul(-c3, sub(x, mul(3 * dot(rh, x), rh)))
    d = sub(add(sub(r, mul(td, v)), mul(td * td / 2, g)), R)
    L = norm(d); u = mul(1 / L, d); ve = sub(v, mul(td, g))
    den = C + dot(u, ve)

    def down(dr, dv):
        x = add(sub(dr, mul(td, dv)), mul(td * td / 2, G(dr)))
        dtd = dot(u, x) / den
        return dtd, sub(x, mul(dtd, ve)), sub(sub(dv, mul(td, G(dr))), mul(dtd, g))

    def rate_of(uu, LL, dd, w, dw):
        return dot(mul(1 / LL, sub(dd, mul(dot(uu, dd), uu))), w) + dot(uu, dw)

    if kind == 'azimuth-elevation':
        E, N, U = dot(d, east), dot(d, north), dot(d, up)
        H = mp.sqrt(E * E + N * N)
        def az(dr, dv):
            dd = down(dr, dv)[1]
            return (N * dot(dd, east) - E * dot(dd, north)) / (E * E + N * N)
        def el(dr, dv):
            dd = down(dr, dv)[1]
            dH = (E * dot(dd, east) + N * dot(dd, north)) / H
            return (H * dot(dd, up) - U * dH) / (H * H + U * U)
        rows = [az, el]
    elif not two_way:
        w = sub(ve, V)
        rows = [(lambda dr, dv: dot(u, down(dr, dv)[1])) if kind == 'range'
                else (lambda dr, dv: rate_of(u, L, down(dr, dv)[1], w, down(dr, dv)[2]))]
    else:
        rE = add(sub(r, mul(td, v)), mul(td * td / 2, g))
        at = lambda t: (add(sub(R, mul(td + t, V)), mul((td + t) ** 2 / 2, A)), sub(V, mul(td + t, A)))
        tu, _ = fixed_point(lambda t: norm(sub(rE, at(t)[0])) / C)
        Rt, Vt = at(tu)
        dU = sub(rE, Rt); LU = norm(dU); uU = mul(1 / LU, dU); denU = C - dot(uU, Vt)
        w, wU = sub(ve, V), sub(ve, Vt)

        def both(dr, dv):
            dtd, dd, dve = down(dr, dv)
            dtu = (dot(uU, dd) + dot(uU, Vt) * dtd) / denU
            ddU = add(dd, mul(dtd + dtu, Vt))
            return dd, dve, ddU, mul(-(dtd + dtu), A)
        if kind == 'range':
            rows = [lambda dr, dv: (lambda q: (dot(u, q[0]) + dot(uU, q[2])) / 2)(both(dr, dv))]
        else:
            rows = [lambda dr, dv: (lambda q: (rate_of(u, L, q[0], w, q[1]) + rate_of(uU, LU, q[2], wU, sub(q[1], q[3]))) / 2)(both(dr, dv))]
    zero = [mp.mpf(0)] * 3
    partials = []
    for row in rows:
        for j in range(6):
            e = [mp.mpf(0)] * 3
            e[j % 3] = mp.mpf(1)
            partials.append(row(e, zero) if j < 3 else row(zero, e))
    return value, td, partials


def differences(kind, two_way, r, v, site, field, worst):
    """Central differences of the values, the J2 term's acceleration held at its value at r."""
    gm = field[0]
    held = j2_term(r, field)
    hr, hv = STEP * norm(r), STEP * norm(v)
    n = 2 if kind == 'azimuth-elevation' else 1
    out = [[None] * 6 for _ in range(n)]
    for j in range(6):
        vals = []
        for sgn in (1, -1):
            rr, vv = list(r), list(v)
            if j < 3: rr[j] += sgn * hr
            else: vv[j - 3] += sgn * hv
            g = add(central(rr, gm), held)
            vals.append(measure(kind, two_way, rr, vv, site, field, g, worst)[0])
        h = hr if j < 3 else hv
        for i in range(n):
            dv = vals[0][i] - vals[1][i]
            if kind == 'azimuth-elevation' and i == 0:
                dv = (dv + mp.pi) % (2 * mp.pi) - mp.pi
            out[i][j] = dv / (2 * h)
    return sum(out, [])


def block_measure(p, ref, rows):
    """For each row and each block of three, the largest difference over the length of the reference's block."""
    worst = mp.mpf(0)
    for i in range(rows):
        for b in (0, 3):
            blk = ref[6 * i + b:6 * i + b + 3]
            L = mp.sqrt(sum(x * x for x in blk))
            worst = max(worst, max(abs(p[6 * i + b + k] - blk[k]) for k in range(3)) / L)
    return worst


def unit(x):
    n = math.sqrt(sum(c * c for c in x))
    return [c / n for c in x]


def cross(a, b):
    return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]


def draw_satellite(rng, station, a, e, gm, fifth):
    R, east, north, up = station[0:3], station[9:12], station[12:15], station[15:18]
    az = rng.uniform(0.0, 2 * math.pi)
    el_deg = rng.uniform(85.0, 89.5) if fifth else rng.uniform(2.0, 82.0)
    q, Q = a * (1 - e), a * (1 + e)
    rho = rng.uniform(q, Q) if e > 0 else a
    sign = rng.choice((-1.0, 1.0))
    psi = rng.uniform(0.0, 2 * math.pi)
    el = math.radians(el_deg)
    s = [math.cos(el) * math.sin(az) * east[i] + math.cos(el) * math.cos(az) * north[i] + math.sin(el) * up[i] for i in range(3)]
    Rs = sum(R[i] * s[i] for i in range(3))
    RR = sum(x * x for x in R)
    lam = -Rs + math.sqrt(Rs * Rs - RR + rho * rho)
    r = [R[i] + lam * s[i] for i in range(3)]
    rn = math.sqrt(sum(x * x for x in r))
    rh = [x / rn for x in r]
    t1 = unit(cross([0.0, 0.0, 1.0], rh))
    t2 = cross(rh, t1)
    t = [math.cos(psi) * t1[i] + math.sin(psi) * t2[i] for i in range(3)]
    speed = math.sqrt(gm * (2 / rn - 1 / a))
    h = math.sqrt(gm * a * (1 - e * e))
    cg = min(1.0, h / (rn * speed))
    sg = sign * math.sqrt(max(0.0, 1 - cg * cg))
    v = [speed * (sg * rh[i] + cg * t[i]) for i in range(3)]
    return el_deg, r + v, {'azimuth': az, 'elevation': el_deg, 'radius': rho, 'sign': sign, 'direction': psi}


def number(x):
    x = float(x)
    if not math.isfinite(x): raise ValueError('a number that is not finite')
    return '%.17g' % x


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


def main():
    out_dir = Path(os.environ['OBS_OUT']).resolve()
    sites = json.loads((out_dir / 'sites.json').read_text())
    assert sites['script'] == 'make_sites.mjs' and sites['version'] == 1 and len(sites['sites']) == 4
    fd = sites['field']
    field_doubles = {'gm': float(fd['gm']), 'j2': float(fd['j2']), 'radius': float(fd['radius'])}
    assert field_doubles['gm'] == 3.986004415e14 and field_doubles['radius'] == 6378136.3
    assert field_doubles['j2'] == math.sqrt(5.0) * 0.484165143790815e-3
    field = (mp.mpf(field_doubles['gm']), mp.mpf(field_doubles['j2']), mp.mpf(field_doubles['radius']))
    rng = random.Random(SEED)
    worst = Worst()
    cases, draws = [], []
    for s in sites['sites']:
        station = [float(x) for x in s['station']]
        site = [mpv(station[i:i + 3]) for i in range(0, 18, 3)]
        for name, a, e in ORBITS:
            for k in range(PER_SITE_ORBIT):
                el_deg, sat, drawn = draw_satellite(rng, station, a, e, field_doubles['gm'], k == PER_SITE_ORBIT - 1)
                r, v = mpv(sat[:3]), mpv(sat[3:])
                kinds = {}
                for key, kind, two in KINDS:
                    value, td, partials = formulas(kind, two, r, v, site, field, worst)
                    diffs = differences(kind, two, r, v, site, field, worst)
                    m = block_measure(partials, diffs, len(value))
                    if m > worst.difference:
                        worst.difference, worst.where = m, f'{s["site"]}, {name}, satellite {k}, {key}'
                    if key == 'angles' and float(value[0]) == 2 * math.pi:
                        value[0] = mp.mpf(0)
                    kinds[key] = {'value': value, 'delay': td, 'partials': partials, 'differences': diffs}
                cases.append({'site': s['site'], 'orbit': name, 'elevation': el_deg, 'sat': sat, 'station': station, 'kinds': kinds})
                draws.append(drawn)
    print(f'fixed points: worst {mp.nstr(worst.fixed, 3)} s against {mp.nstr(FIXED_BOUND, 1)}')
    print(f'formulas against differences: worst {mp.nstr(worst.difference, 3)} of the block against {mp.nstr(DIFFERENCE_BOUND, 1)} ({worst.where})')
    if not (worst.fixed <= FIXED_BOUND and worst.difference <= DIFFERENCE_BOUND):
        raise SystemExit('a self-check failed: the fixture is not written')
    meta = {
        'generator': NAME, 'version': VERSION,
        'what': 'the observation models of S20-3B-OE8 section 7 at 50 digits: values, the down leg\'s delay, the text\'s partials and central differences',
        'tools': {'python': platform.python_version(), 'mpmath': metadata.version('mpmath')},
        'digits': DIGITS, 'seed': SEED, 'speedOfLight': 299792458,
        'sites': [{k: x[k] for k in ('site', 'latitude', 'longitude', 'height', 'utc')} for x in sites['sites']],
        'siteScript': {'script': 'make_sites.mjs', 'version': sites['version'], 'seed': sites['seed'], 'eop': sites['eop'], 'earthRotationRate': sites['earthRotationRate']},
        'orbits': [{'orbit': n, 'semiMajorAxis': a, 'eccentricity': e} for n, a, e in ORBITS],
        'draws': draws,
        'layout': {
            'sat': 'GCRF-like inertial position, m, and velocity, m/s, at the instant of reception, as doubles',
            'station': 'the site at the instant: r, v, a, east, north, up (eighteen numbers)',
            'elevation': 'the drawn elevation of the line of sight, deg',
            'kinds': 'angles (azimuth in [0, 2 pi), elevation, rad), range and rangeRate (one-way: m, m/s), range2 and rangeRate2 (two-way)',
            'delay': 'the down leg\'s time of flight, s',
            'partials': 'the text\'s formulas, row-major, rows of six: d(value) / d(r.x, r.y, r.z, v.x, v.y, v.z)',
            'differences': 'central differences of the 50-digit values, steps 1e-15 of |r| and |v|, the J2 term\'s acceleration held at r',
        },
        'selfChecks': {
            'fixedPoints': {'bound': float(FIXED_BOUND), 'worst': float(worst.fixed)},
            'formulasAgainstDifferences': {'bound': float(DIFFERENCE_BOUND), 'worst': float(worst.difference), 'where': worst.where},
        },
        'counts': {'cases': len(cases)},
    }
    text = write({'meta': meta, 'field': field_doubles, 'cases': cases}) + '\n'
    path = HERE / 'exact-observe.json'
    path.write_text(text)
    print(f'wrote {len(cases)} cases, {len(text.encode())} bytes')
    assert len(text.encode()) < 400_000, 'over 400 kB'


if __name__ == '__main__':
    main()
