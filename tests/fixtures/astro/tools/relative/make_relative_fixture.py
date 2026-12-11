"""P3-E2 fixture: relative motion in the target's turning frame, held to the exact linearization (mpmath, 140 digits).

    python3 -m venv astro-venv && astro-venv/bin/pip install -r tests/fixtures/astro/requirements.txt
    PYTHONDONTWRITEBYTECODE=1 astro-venv/bin/python -B make_relative_fixture.py

Writes mpmath-relative.json beside this script, compactly (separators (',', ':')), every float with 17 significant
digits by the small writer below (json.dump would write the shortest form). It uses mpmath and numpy only, and:
  tests/fixtures/astro/evidence/p3-precheck/lambert/mp_kepler.py   the exact Kepler step (imported: kepler_step), found
                                                                   from this file's own path
and functions copied, each marked, from tests/fixtures/astro/evidence/p3a-precheck/e2/relmp.py and fixture_cases.py
(relmp.py reads the repository's path from the environment and so is not imported).

The state. Everything is in the target's radial, along-track and cross-track frame, which turns with the target:
r^ = unit(r_t), w^ = unit(r_t x v_t), s^ = w^ x r^; omega = (r_t x v_t) / |r_t|^2. A relative state is
[x, y, z, vx, vy, vz]: the components along r^, s^, w^ of r_c - r_t and of (v_c - v_t) - omega x (r_c - r_t).

The reference: the exact linearization. Column j of the transition matrix is (the exact relative state at t0 + dt of a
chaser displaced by +d along the j-th unit state, less that of one displaced by -d) / (2d), d = 1e-40 m for a position
and 1e-43 m/s for a rate, with an exact Kepler step (dt < 0: the same step on the state with its velocity reversed, the
result's velocity reversed again). It uses no closed form.

Families (in this order): Earth, mu = 3.986004415e14, perigee radius 6,778,137 m; Earth, the same mu, a = 42,164,000 m;
the Moon, mu = 4.9028e12, perigee radius 1,838,000 m; the Moon, the same mu, a = 5,000,000 m (a = r_p / (1 - e)).
Orientation: inclination, node and argument of perigee each uniform in [0.1, 3.0] rad from numpy default_rng(20261209):
28 draws of three, for each family in order the seven eccentricities 0, 1e-8, 0.01, 0.1, 0.3, 0.728312, 0.9 in order;
every block reuses the draw of its (family, e). The directions of `coordinates` come from the same generator after those
28, in the order of its loops (family, e = 0 then 0.3, separation, three cases; per case the offset's direction and then
the rate's, each Generator.normal(size=3) over its length, in doubles).

Blocks:
  ya           360: each family, each e, start anomaly 60, 135, 270 degrees (for e = 0 from the drawn perigee
               direction), n dt of 1e-3, 0.7, 2 pi, 10 pi (336); each family, e of 0.1 and 0.728312, the three
               anomalies, n dt = 1e-6 (24). The target's elements -> state at 140 digits -> doubles (the case); n the
               many-digit mean motion of those doubles (a from their own energy), dt = nominal n dt / that n, each
               rounded once. Stored: family, e, anomalyDeg, nDtLabel, nDt, mu, target {r, v}, dt, n, and `matrix`, the
               36 numbers (row-major) of formulas (1) to (10) of the task evaluated in mpmath at the case's doubles,
               r1 of formula (3) the position of the exact Kepler step.
  yaBackwards  8: each family, e = 0.3, anomaly 135 degrees, n dt = -2 and -7.3; the same fields.
  yaShort      8: each family, e = 0.1 and 0.728312, anomaly 135 degrees, n dt = 1e-9; the same fields (review round).
  cw           48: n = sqrt(mu / a^3) of each family's e = 0 orbit rounded to a double, n dt of 1e-6, 1e-4, 1e-2, 0.1,
               0.7, pi/2, pi, 2 pi, 7.3, 4 pi, 10 pi, -2, dt = nominal n dt / the stored n rounded once; `matrix` the
               exact linearization of a circular target of radius (mu / n^2)^(1/3) built at 140 digits from the stored
               n in the orientation of the (family, e = 0) draw, starting at the drawn perigee direction (not rounded),
               over the stored dt.
  coordinates  120: each family at e = 0 and then e = 0.3 (anomaly 135 degrees), separations 1e-3, 1, 1e3, 1e5, 1e6 m,
               three cases each; the offset (separation x direction) and the rate (1e-3 x separation per second x
               direction) are a relative state, rounded to doubles, from which the chaser is formed at 140 digits and
               rounded. Stored: target and chaser as doubles; `rel`, the many-digit relative state of those two;
               `chaserOfRel`, the many-digit chaser of the target and of `rel` read as doubles.
  kepler       144: each family, e of 0, 0.1, 0.728312, anomaly 135 degrees; start states [10, 0, 0, 0, 0, 0],
               [0, 1000, 0, 0, 0, 0], [0, 0, 50000, 0, 0, 0], [0, 0, 0, 0, 1, 0], each over 0.25, 1 and 5 revolutions
               (2 pi over the many-digit mean motion of the target's doubles; dt rounded once). Stored: target, rel,
               dt, mu, n, and `exact`, the exact relative state at the end (both flown by the exact Kepler step).

  keplerBackwards 16: each family, e of 0 and 0.1, anomaly 135 degrees (the targets of `kepler`), start states
               [0, 1000, 0, 0, 0, 0] and [0, 0, 0, 0, 1, 0], over -1 revolution (dt = -2 pi over the many-digit mean
               motion, rounded once; the exact step on the reversed velocity); the fields of `kepler` (review round).

Before it writes, the generator asserts: the counts (4 families; 360, 8, 48, 120, 144, 8 and 16 cases; 28 orientation draws
and 240 directions); that the 28 draws of three are the 84 scalar draws in order; that formulas (1) to (10), in mpmath
at each `ya`, `yaBackwards` and `yaShort` case's doubles, equal the exact linearization there to 1e-60 in form S; that the printed
Clohessy-Wiltshire matrix, in mpmath at each `cw` case's doubles n and dt, equals the stored exact linearization of its
circular target to 1e-60 in form S; that every stored number is finite; and that the file is under 1 MB.
Form S: with n the target's mean motion, the position-from-rate block times n and the rate-from-position block over n;
per 3 x 3 block, the largest |M - reference| over max(1, the largest |reference|); S the largest of the four.
The output does not depend on the number of worker processes (the pool keeps the cases' order).
"""
import json, math, os, sys

sys.dont_write_bytecode = True
from multiprocessing import Pool
from pathlib import Path

HERE = Path(__file__).resolve().parent
EVIDENCE = HERE.parent.parent / 'evidence'
LAMBERT_DIR = EVIDENCE / 'p3-precheck' / 'lambert'
OUT = HERE / 'mpmath-relative.json'
sys.path.insert(0, str(LAMBERT_DIR))

import mpmath  # noqa: E402
import numpy as np  # noqa: E402
from mpmath import mp, mpf  # noqa: E402
import mp_kepler as K  # noqa: E402  (sets mp.dps = 50; its step works at 150 digits)

assert K.WORK == 150
mp.dps = 140                   # everything of this file runs at 140 digits (the Kepler step keeps its own 150)
D_POS = mpf(10) ** -40         # m     step of the difference quotient
D_VEL = mpf(10) ** -43         # m/s
LIMIT = mpf(10) ** -60         # formulas against the exact linearization, form S

FAMILIES = [('Earth, perigee 6778137 m', '3.986004415e14', 'rp', 6778137),
            ('Earth, a = 42164000 m', '3.986004415e14', 'a', 42164000),
            ('Moon, perigee 1838000 m', '4.9028e12', 'rp', 1838000),
            ('Moon, a = 5000000 m', '4.9028e12', 'a', 5000000)]
ES = ['0', '1e-8', '0.01', '0.1', '0.3', '0.728312', '0.9']
ANOMS = [60, 135, 270]
TWO_PI = 2 * mp.pi
YA_NDT = [('1e-3', mpf('1e-3')), ('0.7', mpf('0.7')), ('2pi', TWO_PI), ('10pi', 5 * TWO_PI)]
BACK_NDT = [('-2', mpf(-2)), ('-7.3', mpf('-7.3'))]
CW_NDT = [('1e-6', mpf('1e-6')), ('1e-4', mpf('1e-4')), ('1e-2', mpf('1e-2')), ('0.1', mpf('0.1')),
          ('0.7', mpf('0.7')), ('pi/2', mp.pi / 2), ('pi', mp.pi), ('2pi', TWO_PI), ('7.3', mpf('7.3')),
          ('4pi', 2 * TWO_PI), ('10pi', 5 * TWO_PI), ('-2', mpf(-2))]
SEPS = [1e-3, 1.0, 1e3, 1e5, 1e6]
KEPLER_RELS = [('10 m radial', [10.0, 0.0, 0.0, 0.0, 0.0, 0.0]), ('1 km along-track', [0.0, 1000.0, 0.0, 0.0, 0.0, 0.0]),
               ('50 km cross-track', [0.0, 0.0, 50000.0, 0.0, 0.0, 0.0]),
               ('1 m/s along-track rate', [0.0, 0.0, 0.0, 0.0, 1.0, 0.0])]
REVS = [0.25, 1, 5]


# ---- copied from tests/fixtures/astro/evidence/p3a-precheck/e2/relmp.py (frames, change of coordinates, Kepler step,
#      exact linearization, Clohessy-Wiltshire as printed, elements, form S, mean motion) ------------------------------
def dot(a, b): return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
def cross(a, b): return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
def norm(a): return mp.sqrt(dot(a, a))
def unit(a):
    n = norm(a)
    return [x / n for x in a]
def sub(a, b): return [a[i] - b[i] for i in range(3)]
def add(a, b): return [a[i] + b[i] for i in range(3)]
def scl(k, a): return [k * x for x in a]


def rsw(r, v):
    w = unit(cross(r, v)); rh = unit(r); s = cross(w, rh)
    return rh, s, w


def relative_state(rt, vt, rc, vc):
    """exact: components along r^, s^, w^ of (rc - rt) and of (vc - vt) - omega x (rc - rt)"""
    rh, s, w = rsw(rt, vt)
    om = scl(1 / dot(rt, rt), cross(rt, vt))
    d = sub(rc, rt)
    dv = sub(sub(vc, vt), cross(om, d))
    return [dot(d, rh), dot(d, s), dot(d, w), dot(dv, rh), dot(dv, s), dot(dv, w)]


def absolute_state(rt, vt, rel):
    rh, s, w = rsw(rt, vt)
    om = scl(1 / dot(rt, rt), cross(rt, vt))
    d = add(add(scl(rel[0], rh), scl(rel[1], s)), scl(rel[2], w))
    dv = add(add(scl(rel[3], rh), scl(rel[4], s)), scl(rel[5], w))
    return add(rt, d), add(add(vt, dv), cross(om, d))


def step(mu, r, v, dt):
    """exact Kepler step; dt < 0 by stepping the time-reversed orbit"""
    if dt >= 0:
        return K.kepler_step(mu, r, v, dt, raw=True)
    r1, v1 = K.kepler_step(mu, r, [-x for x in v], -dt, raw=True)
    return r1, [-x for x in v1]


def relative_kepler(mu, rt, vt, rel, dt, t1=None):
    rc, vc = absolute_state(rt, vt, rel)
    rt1, vt1 = t1 if t1 is not None else step(mu, rt, vt, dt)
    rc1, vc1 = step(mu, rc, vc, dt)
    return relative_state(rt1, vt1, rc1, vc1)


def exact_lin(mu, rt, vt, dt):
    """THE REFERENCE: 6 x 6 derivative of relative_kepler at rel = 0 by central differences (rows of mpf)."""
    t1 = step(mu, rt, vt, dt)
    M = [[None] * 6 for _ in range(6)]
    for j in range(6):
        d = D_POS if j < 3 else D_VEL
        e = [mpf(0)] * 6; e[j] = d
        plus = relative_kepler(mu, rt, vt, e, dt, t1)
        e[j] = -d
        minus = relative_kepler(mu, rt, vt, e, dt, t1)
        for i in range(6):
            M[i][j] = (plus[i] - minus[i]) / (2 * d)
    return M


def cw(n, dt):
    """the task's Clohessy-Wiltshire matrix, exactly as printed there"""
    n = mpf(n); dt = mpf(dt)
    c = mp.cos(n * dt); s = mp.sin(n * dt); z = mpf(0)
    return [[4 - 3 * c, z, z, s / n, 2 * (1 - c) / n, z],
            [6 * (s - n * dt), mpf(1), z, -2 * (1 - c) / n, (4 * s - 3 * n * dt) / n, z],
            [z, z, c, z, z, s / n],
            [3 * n * s, z, z, c, 2 * s, z],
            [-6 * n * (1 - c), z, z, -2 * s, 4 * c - 3, z],
            [z, z, -n * s, z, z, c]]


def elements_to_state(mu, a, e, inc, raan, argp, nu):
    """classical elements -> inertial state (mpf); angles in radians"""
    mu, a, e, inc, raan, argp, nu = [mpf(x) for x in (mu, a, e, inc, raan, argp, nu)]
    p = a * (1 - e * e); r = p / (1 + e * mp.cos(nu))
    rp = [r * mp.cos(nu), r * mp.sin(nu), mpf(0)]
    k = mp.sqrt(mu / p)
    vp = [-k * mp.sin(nu), k * (e + mp.cos(nu)), mpf(0)]
    cO, sO, ci, si, cw_, sw = mp.cos(raan), mp.sin(raan), mp.cos(inc), mp.sin(inc), mp.cos(argp), mp.sin(argp)
    R = [[cO * cw_ - sO * sw * ci, -cO * sw - sO * cw_ * ci, sO * si],
         [sO * cw_ + cO * sw * ci, -sO * sw + cO * cw_ * ci, -cO * si],
         [sw * si, cw_ * si, ci]]
    rot = lambda x: [sum(R[i][j] * x[j] for j in range(3)) for i in range(3)]
    return rot(rp), rot(vp)


BLOCKS = [(0, 0), (0, 3), (3, 0), (3, 3)]


def form_s(P, Q, n):
    """Form S (relmp.py's scaled_err, the largest of its four ratios): the position-from-rate block times n, the
    rate-from-position block over n; per block the largest |P - Q| over max(1, the largest |Q|)."""
    out = []
    for a, b in BLOCKS:
        k = n if (a, b) == (0, 3) else (1 / n if (a, b) == (3, 0) else 1)
        d = max(abs(P[a + i][b + j] - Q[a + i][b + j]) for i in range(3) for j in range(3)) * k
        m = max(abs(Q[a + i][b + j]) for i in range(3) for j in range(3)) * k
        out.append(d / max(1, m))
    return max(out)


def mean_motion(mu, r, v):
    al = 2 / norm(r) - dot(v, v) / mu
    return mp.sqrt(mu * al ** 3)


# ---- copied from tests/fixtures/astro/evidence/p3a-precheck/e2/fixture_cases.py (the cases, formulas (1)-(10)) -------
def semi_major(kind, size, e): return mpf(size) / (1 - mpf(e)) if kind == 'rp' else mpf(size)


def state_d(mu, kind, size, e, orient, nu_deg):
    """elements -> state at 140 digits -> doubles (as mpf lists holding exactly the doubles)"""
    r, v = elements_to_state(mu, semi_major(kind, size, e), e, orient[0], orient[1], orient[2], mp.radians(nu_deg))
    return [mpf(float(x)) for x in r], [mpf(float(x)) for x in v]


def printed(mu, r0, v0, r1, dt):
    """formulas (1)-(10) of the task, literally, column by column"""
    hv = cross(r0, v0)
    h = norm(hv); R0 = norm(r0); R1 = norm(r1); p = h * h / mu; k = mu * mu / (h * h * h)                    # (1)
    rho0 = p / R0; q1 = rho0 - 1; q2 = dot(r0, v0) * h / (mu * R0); eta2 = 1 - q1 * q1 - q2 * q2               # (2)
    rhat, shat, what = rsw(r0, v0)
    c = dot(rhat, r1) / R1; s = dot(shat, r1) / R1                                                           # (3)
    kap = q1 * c - q2 * s; sig = q1 * s + q2 * c; rho = 1 + kap; J = k * dt                                   # (4)
    M = [[mpf(0)] * 6 for _ in range(6)]
    for j in range(6):
        x, y, z, vx, vy, vz = [(1 if i == j else 0) for i in range(6)]
        a = rho0 * x; b = rho0 * y; ap = -q2 * x + vx / (k * rho0); bp = -q2 * y + vy / (k * rho0)            # (5)
        c2 = ((3 * q2 / rho0) * a + (1 - q1) * ap + q2 * bp) / eta2                                           # (6)
        c3 = -(3 * (rho0 + q2 * q2 / rho0) * a + 2 * q2 * ap + 2 * rho0 * bp) / eta2
        c4 = ((rho0 * (rho0 + 1) + q2 * q2) * a + rho0 * q2 * ap + rho0 * rho0 * bp) / eta2
        c1 = b - (rho0 + 1) * c2
        A = c2 * rho * s + c3 * rho * c + c4 * (2 - 3 * rho * sig * J)                                        # (7)
        B = c1 + (rho + 1) * (c2 * c - c3 * s) - 3 * c4 * rho * rho * J
        Ap = c2 * (rho * c - sig * s) - c3 * (rho * s + sig * c) - 3 * c4 * ((kap + kap * kap - sig * sig) * J + sig / rho)
        Bp = -c2 * (2 * rho * s + q2) + c3 * (q1 - 2 * rho * c) - 3 * c4 * (1 - 2 * rho * sig * J)
        g = rho0 * z; gp = -q2 * z + vz / (k * rho0); G = g * c + gp * s; Gp = -g * s + gp * c              # (9)
        col = [A / rho, B / rho, G / rho, k * (sig * A + rho * Ap), k * (sig * B + rho * Bp), k * (sig * G + rho * Gp)]  # (8)
        if j in (0, 1, 3, 4):                                                                                 # (10)
            col[2] = mpf(0); col[5] = mpf(0)
        else:
            col[0] = col[1] = col[3] = col[4] = mpf(0)
        for i in range(6):
            M[i][j] = col[i]
    return M


# ---- the jobs -------------------------------------------------------------------------------------------------------
def f64(x): return float(x)
def vec(a): return {'x': f64(a[0]), 'y': f64(a[1]), 'z': f64(a[2])}
def flat36(M): return [f64(M[i][j]) for i in range(6) for j in range(6)]


def ya_job(job):
    """one eccentric-matrix case: the doubles, formulas (1)-(10) at those doubles, S against the exact linearization"""
    fam, mu_s, kind, size, e, orient, nu, label, x = job
    mu = mpf(mu_s)
    r, v = state_d(mu, kind, size, e, orient, nu)
    n = mean_motion(mu, r, v)                      # from the doubles' own energy, many digits
    dt = mpf(float(x / n))                         # the stored double dt
    r1, _ = step(mu, r, v, dt)
    M = printed(mu, r, v, r1, dt)
    E = exact_lin(mu, r, v, dt)
    S = form_s(M, E, n)
    case = {'family': fam, 'e': float(e), 'anomalyDeg': nu, 'nDtLabel': label, 'nDt': f64(x), 'mu': f64(mu),
            'target': {'r': vec(r), 'v': vec(v)}, 'dt': f64(dt), 'n': f64(n), 'matrix': flat36(M)}
    return case, S


def cw_job(job):
    fam, mu_s, n_d, orient, label, x = job
    mu = mpf(mu_s); n = mpf(n_d)
    dt = mpf(float(x / n))
    a = mp.cbrt(mu / (n * n))
    r, v = elements_to_state(mu, a, 0, orient[0], orient[1], orient[2], 0)   # circular target at 140 digits (not rounded)
    E = exact_lin(mu, r, v, dt)
    S = form_s(cw(n, dt), E, n)
    case = {'family': fam, 'nDtLabel': label, 'nDt': f64(x), 'n': n_d, 'dt': f64(dt), 'matrix': flat36(E)}
    return case, S


def kepler_job(job):
    fam, mu_s, kind, size, e, orient, name, rel, rev = job
    mu = mpf(mu_s)
    r, v = state_d(mu, kind, size, e, orient, 135)
    n = mean_motion(mu, r, v)
    dt = mpf(float(rev * TWO_PI / n))
    out = relative_kepler(mu, r, v, [mpf(c) for c in rel], dt)
    return {'family': fam, 'e': float(e), 'anomalyDeg': 135, 'start': name, 'revolutions': rev, 'mu': f64(mu),
            'target': {'r': vec(r), 'v': vec(v)}, 'rel': [float(c) for c in rel], 'dt': f64(dt), 'n': f64(n),
            'exact': [f64(c) for c in out]}


# ---- the writer: compact, floats with 17 significant digits --------------------------------------------------------
def dump(o):
    if isinstance(o, dict):
        return '{' + ','.join(json.dumps(k) + ':' + dump(v) for k, v in o.items()) + '}'
    if isinstance(o, (list, tuple)):
        return '[' + ','.join(dump(v) for v in o) + ']'
    if isinstance(o, bool):
        return 'true' if o else 'false'
    if isinstance(o, int):
        return str(o)
    if isinstance(o, float):
        assert math.isfinite(o), o
        return '%.17g' % o
    if isinstance(o, str):
        return json.dumps(o)
    raise TypeError(type(o))


def main():
    rng = np.random.default_rng(20261209)
    orient = {}
    for name, _, _, _ in FAMILIES:                 # the 28 draws: family in order, the seven e in order
        for e in ES:
            orient[(name, e)] = [float(x) for x in rng.uniform(0.1, 3.0, 3)]   # inclination, node, argument of perigee
    assert len(orient) == 28
    # the same 28 x 3 numbers come out of 84 scalar draws, in order
    rng2 = np.random.default_rng(20261209)
    assert all(orient[(name, e)] == [float(rng2.uniform(0.1, 3.0)) for _ in range(3)] for name, _, _, _ in FAMILIES for e in ES)

    ya_jobs = [(name, mu_s, kind, size, e, orient[(name, e)], nu, label, x)
               for name, mu_s, kind, size in FAMILIES for e in ES for nu in ANOMS for label, x in YA_NDT]
    ya_jobs += [(name, mu_s, kind, size, e, orient[(name, e)], nu, '1e-6', mpf('1e-6'))
                for name, mu_s, kind, size in FAMILIES for e in ('0.1', '0.728312') for nu in ANOMS]
    back_jobs = [(name, mu_s, kind, size, '0.3', orient[(name, '0.3')], 135, label, x)
                 for name, mu_s, kind, size in FAMILIES for label, x in BACK_NDT]
    cw_jobs = [(name, mu_s, float(mp.sqrt(mpf(mu_s) / semi_major(kind, size, '0') ** 3)), orient[(name, '0')], label, x)
               for name, mu_s, kind, size in FAMILIES for label, x in CW_NDT]
    short_jobs = [(name, mu_s, kind, size, e, orient[(name, e)], 135, '1e-9', mpf('1e-9'))
                  for name, mu_s, kind, size in FAMILIES for e in ('0.1', '0.728312')]
    kep_back_jobs = [(name, mu_s, kind, size, e, orient[(name, e)], rn, rel, -1) for name, mu_s, kind, size in FAMILIES
                     for e in ('0', '0.1') for rn, rel in (KEPLER_RELS[1], KEPLER_RELS[3])]
    kep_jobs = [(name, mu_s, kind, size, e, orient[(name, e)], rn, rel, rev) for name, mu_s, kind, size in FAMILIES
                for e in ('0', '0.1', '0.728312') for rn, rel in KEPLER_RELS for rev in REVS]

    # coordinates: sequential (the generator's stream goes on after the 28 draws)
    coords = []
    directions = 0
    for name, mu_s, kind, size in FAMILIES:
        mu = mpf(mu_s)
        for e in ('0', '0.3'):
            r, v = state_d(mu, kind, size, e, orient[(name, e)], 135)
            for sep in SEPS:
                for _ in range(3):
                    dp = rng.normal(size=3); dp = dp / np.linalg.norm(dp)
                    dv = rng.normal(size=3); dv = dv / np.linalg.norm(dv)
                    directions += 2
                    rel_nom = [float(sep * c) for c in dp] + [float(1e-3 * sep * c) for c in dv]
                    rc, vc = absolute_state(r, v, [mpf(c) for c in rel_nom])
                    rc = [mpf(float(c)) for c in rc]; vc = [mpf(float(c)) for c in vc]      # the chaser as doubles
                    rel_ref = relative_state(r, v, rc, vc)                                  # many digits
                    rel_d = [mpf(float(c)) for c in rel_ref]                                # read as doubles
                    ra, va = absolute_state(r, v, rel_d)                                    # many-digit chaser of those
                    coords.append({'family': name, 'e': float(e), 'anomalyDeg': 135, 'separation': sep, 'mu': f64(mu),
                                   'target': {'r': vec(r), 'v': vec(v)}, 'chaser': {'r': vec(rc), 'v': vec(vc)},
                                   'rel': [f64(c) for c in rel_ref], 'chaserOfRel': {'r': vec(ra), 'v': vec(va)}})
    assert directions == 240

    with Pool(os.cpu_count() or 1) as pool:
        ya_out = pool.map(ya_job, ya_jobs, chunksize=4)
        back_out = pool.map(ya_job, back_jobs, chunksize=1)
        cw_out = pool.map(cw_job, cw_jobs, chunksize=4)
        kep_out = pool.map(kepler_job, kep_jobs, chunksize=8)
        short_out = pool.map(ya_job, short_jobs, chunksize=1)
        kep_back_out = pool.map(kepler_job, kep_back_jobs, chunksize=1)
    assert all(c['dt'] < 0 and c['revolutions'] == -1 for c in kep_back_out)

    # ---- the counts -----------------------------------------------------------------------------------------------
    counts = [len(FAMILIES), len(ya_out), len(back_out), len(cw_out), len(coords), len(kep_out), len(short_out),
              len(kep_back_out)]
    assert counts == [4, 360, 8, 48, 120, 144, 8, 16], counts

    # ---- formulas (1)-(10) and Clohessy-Wiltshire as printed against the exact linearization ----------------------
    for blk, out in (('ya', ya_out), ('yaBackwards', back_out), ('cw', cw_out), ('yaShort', short_out)):
        for i, (c, S) in enumerate(out):
            assert S <= LIMIT, f'BLOCKED: {blk}[{i}] ({c["family"]}, n dt {c["nDtLabel"]}): form S = {mp.nstr(S, 3)} > 1e-60'
    lg = lambda S: float(mp.log10(S)) if S != 0 else -999.0

    fam_json = [{'name': name, 'mu': float(mu_s), ('perigeeRadius' if kind == 'rp' else 'semiMajorAxis'): float(size)}
                for name, mu_s, kind, size in FAMILIES]
    doc = dict(
        generator=f'mpmath {mpmath.__version__} at 140 digits: an exact universal-variable Kepler step and the exact '
                  f'linearization by central differences of it (d = 1e-40 m, 1e-43 m/s); numpy {np.__version__} '
                  f'default_rng(20261209) for the orientations and directions',
        script='make_relative_fixture.py',
        versions=dict(mpmath=mpmath.__version__, numpy=np.__version__),
        sources=['tests/fixtures/astro/evidence/p3-precheck/lambert/mp_kepler.py',
                 'tests/fixtures/astro/evidence/p3a-precheck/e2/relmp.py (copied functions)',
                 'tests/fixtures/astro/evidence/p3a-precheck/e2/fixture_cases.py (copied functions)'],
        layout=dict(
            families='[{name, mu, perigeeRadius | semiMajorAxis}], 4',
            orientations='[{family, e, inclination, node, argumentOfPerigee}], 28, in the order drawn',
            ya='[{family, e, anomalyDeg, nDtLabel, nDt, mu, target {r, v}, dt, n, matrix}], 360; matrix: formulas (1) '
               'to (10) in mpmath at the doubles, row-major, 36',
            yaBackwards='as ya, 8',
            cw='[{family, nDtLabel, nDt, n, dt, matrix}], 48; matrix: the exact linearization of the circular target, '
               'row-major, 36',
            coordinates='[{family, e, anomalyDeg, separation, mu, target {r, v}, chaser {r, v}, rel, chaserOfRel '
                        '{r, v}}], 120',
            kepler='[{family, e, anomalyDeg, start, revolutions, mu, target {r, v}, rel, dt, n, exact}], 144',
            yaShort='as ya, 8 (n dt = 1e-9)',
            keplerBackwards='as kepler, 16 (revolutions = -1, dt < 0)',
            state='[x, y, z, vx, vy, vz] along r^, s^, w^ of the target: r_c - r_t and (v_c - v_t) - omega x '
                  '(r_c - r_t), omega = (r_t x v_t) / |r_t|^2',
            units='m, s, m/s, rad/s, m^3/s^2; angles of orientations in rad, anomalyDeg in degrees'),
        families=fam_json,
        orientations=[{'family': k[0], 'e': float(k[1]), 'inclination': v[0], 'node': v[1], 'argumentOfPerigee': v[2]}
                      for k, v in orient.items()],
        ya=[c for c, _ in ya_out], yaBackwards=[c for c, _ in back_out], cw=[c for c, _ in cw_out],
        coordinates=coords, kepler=kep_out, yaShort=[c for c, _ in short_out], keplerBackwards=kep_back_out)
    text = dump(doc) + '\n'
    back = json.loads(text)
    assert [len(back[k]) for k in ('families', 'ya', 'yaBackwards', 'cw', 'coordinates', 'kepler', 'yaShort', 'keplerBackwards')] == [
        4, 360, 8, 48, 120, 144, 8, 16]
    assert len(text.encode()) < 1024 * 1024
    OUT.write_text(text)

    print(f'{OUT.name}: {OUT.stat().st_size} bytes')
    print('counts: families %d, ya %d, yaBackwards %d, cw %d, coordinates %d, kepler %d, yaShort %d, keplerBackwards %d; orientation draws %d, directions %d'
          % (*counts, len(orient), directions))
    print('formulas (1)-(10) against the exact linearization, form S, log10 of the worst: ya %.1f | yaBackwards %.1f'
          % (max(lg(S) for _, S in ya_out), max(lg(S) for _, S in back_out)))
    print('the same, yaShort: %.1f' % max(lg(S) for _, S in short_out))
    by = {}
    for c, S in ya_out:
        by[(c['family'], c['e'])] = max(by.get((c['family'], c['e']), -999.0), lg(S))
    for name, _, _, _ in FAMILIES:
        print('   ', name, ' '.join(f'e {e}: {by[(name, float(e))]:.1f}' for e in ES))
    print('Clohessy-Wiltshire as printed against the exact linearization of its circular target, form S, log10 of the worst: %.1f'
          % max(lg(S) for _, S in cw_out))


if __name__ == '__main__':
    main()
