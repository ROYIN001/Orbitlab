"""OE-7 Task 2 (S20-3B-OE7 section 7): what a cloud of states really does in two-body motion, by samples.

Run in the reference environment, outside CI (the pinned numpy and mpmath, and the reference tool for one
self-check; the set-up is the Phase 3 pre-check's ok.py as for make_orekit_fixture.py). Nothing here runs the
application or its module; the second-order figures the self-checks hold are make_exact_fixture.py's coding of
the task's text.

A case is an orbit, a span and a size. Its first covariance is diagonal in GCRF with the sigmas 100, 60, 30 m
and 0.1, 0.04, 0.07 m/s, times a factor k^2 found before sampling so that `size` (the linear sigma along the
velocity over the radius, at the end) is 0.02, 0.05 or 0.1. 200,000 seeded draws of the start state's deviation
and their mirrors (400,000 samples, so that the first-order part leaves the mean exactly) are each flown by an
exact Kepler step in doubles; the three sizes of an arc share their draws, scaled. The statistics are the mean
of (position less the nominal end position) in the axes of the nominal end state, and the standard deviation
about that mean (n - 1).

The Kepler step is this file's own, in the change of eccentric anomaly x: x + u (1 - cos x) - w sin x = n t with
u = r.v / sqrt(GM a) and w = 1 - r / a, solved by Newton's method kept inside a bracket, whole turns taken out
first. It is coded twice from the same lines: in numpy doubles for the samples, and in mpmath at 60 digits for
the nominal end state and for the transition matrix. The matrix is the derivative of that step carried through
its own arithmetic (forward differentiation: every number with its six partial derivatives), not a difference.

The arcs (18): PF-16's six orbits from their level A start states, 24 h and 168 h on `station` and
`sun-synchronous`, 72 h and 168 h on the other four; and `e02` and `e04` (a = 12,000 km, e = 0.2 and 0.4,
i = 40 deg, node 30 deg, argument of perigee 50 deg, true anomaly 10 deg), each flown for 20, 20.25 and 20.5 of
its period 2 pi sqrt(a^3 / GM). Three sizes each: 54 cases.

    P3_DATA=<orekit-data archive> P3_OUT=<a scratch folder outside the repository> python make_samples_fixture.py

writes samples-covariance.json beside this file. Self-checks, stored in meta; the file is not written when one
fails:
    the step in doubles against the reference tool's KeplerianPropagator, first 100 samples of every case: the
        distance between the two positions no more than 1e-4 m (the tool and the step in doubles are each up to
        1.6e-5 m from the 60-digit step, on `transfer` at a perigee after 16 revolutions: doubles, not the step)
    the matrix against central differences of the 60-digit step, in Task 1's form B: 1e-9
    every figure of U8 and U9 on these samples: no more than three quarters of its bound
    the cases in which the linear radial or cross-track sigma alone is outside U8's bound: at least 30 of 54
"""
import json
import math
import platform
import sys
from importlib import metadata
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parents[1] / 'evidence' / 'p3-precheck'))
from ok import *          # noqa: E402,F401  (starts the Java machine; needs P3_DATA and P3_OUT)
import numpy as np        # noqa: E402
import mpmath as mp       # noqa: E402
from org.orekit.propagation.analytical import KeplerianPropagator      # noqa: E402

sys.path.insert(0, str(HERE))
import make_exact_fixture as digits       # noqa: E402  (the task's arithmetic in many digits)

NAME = 'make_samples_fixture.py'
VERSION = 1
TRAJECTORIES = HERE.parents[1] / 'trajectories'
GM_TEXT = '398600441500000'
GM_FLOAT = float(GM_TEXT)
DIGITS = 60
SEED = 20261217
DRAWS = 200000
SIZES = (0.02, 0.05, 0.1)
SIGMAS = (100.0, 60.0, 30.0, 0.1, 0.04, 0.07)        # m and m/s on x, y, z of GCRF, before the factor k
PF16_SPANS = {'station': (24.0, 168.0), 'sun-synchronous': (24.0, 168.0), 'gps': (72.0, 168.0),
              'geostationary': (72.0, 168.0), 'transfer': (72.0, 168.0), 'molniya': (72.0, 168.0)}
EXTRA = (('e02', 0.2), ('e04', 0.4))
EXTRA_A, EXTRA_ANGLES, EXTRA_PERIODS = 12.0e6, (40.0, 30.0, 50.0, 10.0), (20.0, 20.25, 20.5)   # i, node, perigee, true anomaly
D_POSITION_TEXT, D_VELOCITY_TEXT = '1e-22', '1e-25'
# U8 and U9, and the room the self-check keeps
BOUND_SIGMA, BOUND_SIGMA_MOLNIYA, BOUND_INWARD, BOUND_ALONG, ROOM = 0.03, 0.07, 0.06, 0.03, 0.75
STEP_BOUND, MATRIX_BOUND, LEAST_OUTSIDE = 1e-4, 1e-9, 30

mp.mp.dps = DIGITS
TWO_PI = 2 * math.pi


# ---- a number with its six partial derivatives ----

class Dual:
    __slots__ = ('v', 'd')

    def __init__(self, v, d):
        self.v, self.d = v, d

    @staticmethod
    def of(x):
        return x if isinstance(x, Dual) else Dual(x, [mp.mpf(0)] * 6)

    def __add__(self, o):
        o = Dual.of(o)
        return Dual(self.v + o.v, [a + b for a, b in zip(self.d, o.d)])
    __radd__ = __add__

    def __neg__(self):
        return Dual(-self.v, [-a for a in self.d])

    def __sub__(self, o):
        return self + (-Dual.of(o))

    def __rsub__(self, o):
        return Dual.of(o) + (-self)

    def __mul__(self, o):
        o = Dual.of(o)
        return Dual(self.v * o.v, [a * o.v + self.v * b for a, b in zip(self.d, o.d)])
    __rmul__ = __mul__

    def __truediv__(self, o):
        o = Dual.of(o)
        q = self.v / o.v
        return Dual(q, [(a - q * b) / o.v for a, b in zip(self.d, o.d)])

    def __rtruediv__(self, o):
        return Dual.of(o) / self


def value(x):
    return x.v if isinstance(x, Dual) else x


def sqrt_(x):
    if isinstance(x, Dual):
        s = mp.sqrt(x.v)
        return Dual(s, [a / (2 * s) for a in x.d])
    return mp.sqrt(x)


def sin_(x):
    return Dual(mp.sin(x.v), [mp.cos(x.v) * a for a in x.d]) if isinstance(x, Dual) else mp.sin(x)


def cos_(x):
    return Dual(mp.cos(x.v), [-mp.sin(x.v) * a for a in x.d]) if isinstance(x, Dual) else mp.cos(x)


# ---- the Kepler step: 60 digits (plain numbers, or numbers with their derivatives) ----

def dot(a, b):
    return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]


def solve(u, w, m):
    """x in [m - B, m + B] with x + u (1 - cos x) - w sin x = m, B = 2 |u| + |w| (the left side rises with x:
    its slope is r / a). Whole turns are taken out of m first; x is returned without them."""
    two_pi = 2 * mp.pi
    mr = m - mp.floor(m / two_pi) * two_pi
    bound = 2 * abs(u) + abs(w)
    lo, hi, x = mr - bound - 1, mr + bound + 1, mr
    for _ in range(400):
        f = x + u * (1 - mp.cos(x)) - w * mp.sin(x) - mr
        if f < 0:
            lo = x
        elif f > 0:
            hi = x
        xn = x - f / (1 + u * mp.sin(x) - w * mp.cos(x))
        if not lo < xn < hi:
            xn = (lo + hi) / 2
        done = abs(xn - x) < mp.mpf(10) ** (-(DIGITS - 5))
        x = xn
        if done:
            break
    else:
        raise ArithmeticError('Kepler\'s equation did not converge')
    assert abs(x + u * (1 - mp.cos(x)) - w * mp.sin(x) - mr) < mp.mpf(10) ** (-(DIGITS - 8)), 'Kepler\'s equation: residual too large'
    return x, mr


def kepler_step(y, t, mu):
    """The state t seconds after the state y = [x, y, z, vx, vy, vz] on an ellipse. With numbers that carry their
    derivatives the result carries the derivatives of the step: one Newton step from the root carries them through
    the solution of Kepler's equation, since the residual is zero there."""
    r, v = y[:3], y[3:]
    r0 = sqrt_(dot(r, r))
    a = 1 / (2 / r0 - dot(v, v) / mu)
    assert value(a) > 0, 'not an ellipse'
    n = sqrt_(mu / (a * a * a))
    u, w = dot(r, v) / sqrt_(mu * a), 1 - r0 / a
    m = n * t
    x0, mr = solve(value(u), value(w), value(m))
    turns = value(m) - mr                       # a constant: the whole turns taken out
    x = x0 - (x0 + u * (1 - mp.cos(x0)) - w * mp.sin(x0) - (m - turns)) / (1 + u * mp.sin(x0) - w * mp.cos(x0))
    f = 1 - a / r0 * (1 - cos_(x))
    g = (u * (1 - cos_(x)) + r0 / a * sin_(x)) / n
    pos = [f * r[i] + g * v[i] for i in range(3)]
    r1 = sqrt_(dot(pos, pos))
    fd = -sqrt_(mu * a) * sin_(x) / (r0 * r1)
    gd = 1 - a / r1 * (1 - cos_(x))
    return pos + [fd * r[i] + gd * v[i] for i in range(3)]


def matrix_by_derivatives(y0, t, mu):
    """6 x 6 rows: d(state at t) / d(state at 0), every number of the step carrying its six partial derivatives."""
    y = [Dual(y0[j], [mp.mpf(1 if i == j else 0) for i in range(6)]) for j in range(6)]
    out = kepler_step(y, t, mu)
    return [list(out[i].d) for i in range(6)]


def matrix_by_differences(y0, t, mu):
    cols = []
    for j in range(6):
        d = mp.mpf(D_POSITION_TEXT if j < 3 else D_VELOCITY_TEXT)
        up, down = list(y0), list(y0)
        up[j] += d
        down[j] -= d
        a, b = kepler_step(up, t, mu), kepler_step(down, t, mu)
        cols.append([(a[i] - b[i]) / (2 * d) for i in range(6)])
    return [[cols[j][i] for j in range(6)] for i in range(6)]


# ---- the same step in numpy doubles, for many states at once ----

def kepler_step_doubles(Y, t, mu):
    """Y: n x 6. Returns the n positions t seconds later (n x 3)."""
    r, v = Y[:, :3], Y[:, 3:]
    r0 = np.sqrt((r * r).sum(axis=1))
    a = 1 / (2 / r0 - (v * v).sum(axis=1) / mu)
    assert (a > 0).all(), 'a sample is not on an ellipse'
    n = np.sqrt(mu / (a * a * a))
    u, w = (r * v).sum(axis=1) / np.sqrt(mu * a), 1 - r0 / a
    m = n * t
    mr = m - np.floor(m / TWO_PI) * TWO_PI
    bound = 2 * np.abs(u) + np.abs(w)
    lo, hi, x = mr - bound - 1, mr + bound + 1, mr.copy()
    for _ in range(200):
        f = x + u * (1 - np.cos(x)) - w * np.sin(x) - mr
        lo = np.where(f < 0, x, lo)
        hi = np.where(f > 0, x, hi)
        xn = x - f / (1 + u * np.sin(x) - w * np.cos(x))
        xn = np.where((xn > lo) & (xn < hi), xn, (lo + hi) / 2)
        moved = np.abs(xn - x).max()
        x = xn
        if moved < 4e-16 * TWO_PI:
            break
    residual = np.abs(x + u * (1 - np.cos(x)) - w * np.sin(x) - mr).max()
    assert residual < 1e-13, f'Kepler\'s equation in doubles: residual {residual:.1e}'
    f = 1 - a / r0 * (1 - np.cos(x))
    g = (u * (1 - np.cos(x)) + r0 / a * np.sin(x)) / n
    return f[:, None] * r + g[:, None] * v


# ---- the cases ----

def from_elements(a, e, inc, node, perigee, anomaly):
    """GCRF state of Keplerian elements (degrees), at 60 digits, as doubles."""
    mu = mp.mpf(GM_TEXT)
    a, e = mp.mpf(a), mp.mpf(str(e))
    i, o, w, nu = (mp.radians(mp.mpf(x)) for x in (inc, node, perigee, anomaly))
    p = a * (1 - e * e)
    rr = p / (1 + e * mp.cos(nu))
    pos = [rr * mp.cos(nu), rr * mp.sin(nu), mp.mpf(0)]
    vel = [-mp.sqrt(mu / p) * mp.sin(nu), mp.sqrt(mu / p) * (e + mp.cos(nu)), mp.mpf(0)]

    def turn(q):
        x, y, z = q
        x, y = x * mp.cos(w) - y * mp.sin(w), x * mp.sin(w) + y * mp.cos(w)          # about z by the argument of perigee
        y, z = y * mp.cos(i) - z * mp.sin(i), y * mp.sin(i) + z * mp.cos(i)          # about x by the inclination
        x, y = x * mp.cos(o) - y * mp.sin(o), x * mp.sin(o) + y * mp.cos(o)          # about z by the node
        return [x, y, z]

    return [float(x) for x in turn(pos) + turn(vel)]


def arcs_of():
    out = []
    for name, spans in PF16_SPANS.items():
        t = json.loads((TRAJECTORIES / f'orekit-{name}.json').read_text())
        assert t['name'] == name and t['frame'].startswith('GCRF') and t['gm'] == GM_FLOAT, f'{name}: not the trajectory expected'
        for hours in spans:
            out.append((name, hours, [float(x) for x in t['levels']['A']['states'][0]]))
    for name, e in EXTRA:
        y0 = from_elements(EXTRA_A, e, *EXTRA_ANGLES)
        period_hours = TWO_PI * math.sqrt(EXTRA_A ** 3 / GM_FLOAT) / 3600.0
        for periods in EXTRA_PERIODS:
            out.append((name, periods * period_hours, y0))
    return out


def form_b(M, ref):
    return max(max(abs(M[a + i][b + j] - ref[a + i][b + j]) for i in range(3) for j in range(3))
               / max(abs(ref[a + i][b + j]) for i in range(3) for j in range(3)) for a, b in digits.BLOCKS)


def orekit_position(y, dt):
    s = KeplerianPropagator(cart(y)).propagate(t0.shiftedBy(float(dt)))
    return np.array(pv6(s)[:3])


def main():
    assert GM == GM_FLOAT
    mu = mp.mpf(GM_TEXT)
    rng = np.random.default_rng(SEED)
    cases, figures = [], []
    worst = {'step': 0.0, 'stepWhere': '', 'matrix': 0.0, 'matrixWhere': '', 'nominalAgainstTool': 0.0,
             'doublesFromDigits': 0.0, 'toolFromDigits': 0.0}
    step_of_arc = {}
    for orbit, hours, y0 in arcs_of():
        dt = hours * 3600.0
        y0m = [mp.mpf(x) for x in y0]
        to = [float(x) for x in kepler_step(y0m, mp.mpf(dt), mu)]
        phi_m = matrix_by_derivatives(y0m, mp.mpf(dt), mu)
        mb = float(form_b(phi_m, matrix_by_differences(y0m, mp.mpf(dt), mu)))
        if mb > worst['matrix']:
            worst['matrix'], worst['matrixWhere'] = mb, f'{orbit} {hours:g} h'
        phi = [float(x) for row in phi_m for x in row]
        worst['nominalAgainstTool'] = max(worst['nominalAgainstTool'], float(np.linalg.norm(orekit_position(y0, dt) - np.array(to[:3]))))
        A = np.array(digits.axes(to, math.sqrt))
        Z = rng.standard_normal((DRAWS, 6))
        # the linear covariance at k = 1, from the stored doubles, for the factor k
        unit_p0 = [[SIGMAS[i] ** 2 if i == j else 0.0 for j in range(6)] for i in range(6)]
        size1 = digits.curve_of(digits.carry(digits.exact(unit_p0), digits.square(digits.exact(phi)), digits.exact(to)), digits.exact(to), mu)['size']
        for target in SIZES:
            k = float(target / size1)
            sig0 = [k * s for s in SIGMAS]
            p0 = [[sig0[i] * sig0[i] if i == j else 0.0 for j in range(6)] for i in range(6)]
            C = digits.carry(digits.exact(p0), digits.square(digits.exact(phi)), digits.exact(to))
            curved = digits.curve_of(C, digits.exact(to), mu)
            linear = digits.sigmas_of(C)
            X = Z * np.sqrt(np.array([p0[i][i] for i in range(6)]))
            Y = np.vstack([np.array(y0) + X, np.array(y0) - X])
            end = kepler_step_doubles(Y, dt, GM_FLOAT)
            d = (end - np.array(to[:3])) @ A.T
            mean, std = d.mean(axis=0), d.std(axis=0, ddof=1)
            # the step in doubles against the reference tool, on the first 100 samples
            tool = np.array([orekit_position(Y[i], dt) for i in range(100)])
            many = np.array([[float(x) for x in kepler_step([mp.mpf(float(x)) for x in Y[i]], mp.mpf(dt), mu)[:3]] for i in range(100)])

            def distance(diff):
                return float(np.sqrt((diff * diff).sum(axis=1)).max())

            step = distance(tool - end[:100])
            where = f'{orbit} {hours:g} h, size {target:g}'
            if step > worst['step']:
                worst['step'], worst['stepWhere'] = step, where
            step_of_arc[f'{orbit} {hours:g} h'] = max(step_of_arc.get(f'{orbit} {hours:g} h', 0.0), step)
            worst['doublesFromDigits'] = max(worst['doublesFromDigits'], distance(end[:100] - many))
            worst['toolFromDigits'] = max(worst['toolFromDigits'], distance(tool - many))
            fig = {'orbit': orbit, 'hours': hours, 'size': target,
                   'radial': float(curved['sigmas'][0]) / std[0] - 1, 'crossTrack': float(curved['sigmas'][2]) / std[2] - 1,
                   'inward': float(curved['inward']) / -mean[0] - 1, 'alongTrack': float(linear[1]) / std[1] - 1,
                   'linearRadial': float(linear[0]) / std[0] - 1, 'linearCrossTrack': float(linear[2]) / std[2] - 1}
            figures.append(fig)
            cases.append({'orbit': orbit, 'hours': hours, 'from': y0, 'to': to, 'phi': phi, 'p0': digits.upper(p0), 'gm': GM_FLOAT,
                          'n': 2 * DRAWS, 'size': curved['size'], 'sampleSigmas': [float(x) for x in std], 'sampleMean': [float(x) for x in mean],
                          'linearSigmas': [float(x) for x in linear[:3]]})
            print(f"{orbit:16s} {hours:8.3f} h size {target:4.2f}: samples over linear {std[0] / float(linear[0]):8.3f} {std[1] / float(linear[1]):.3f} {std[2] / float(linear[2]):.3f}"
                  f" | curved over samples less 1, %: R {100 * fig['radial']:+.2f} S {100 * fig['alongTrack']:+.2f} W {100 * fig['crossTrack']:+.2f} | inward {100 * fig['inward']:+.2f}"
                  f" | step {step:.1e} m", file=sys.stderr, flush=True)

    def bound_of(fig):
        return BOUND_SIGMA_MOLNIYA if fig['orbit'] == 'molniya' else BOUND_SIGMA

    def worst_of(keys, pick):
        best = max(((abs(f[k]) / pick(f), abs(f[k]), f"{f['orbit']} {f['hours']:g} h, size {f['size']:g}, {k}") for f in figures for k in keys))
        return {'figure': best[1], 'overItsBound': best[0], 'where': best[2]}

    held = {'sigmas': worst_of(('radial', 'crossTrack'), bound_of),
            'sigmasNotMolniya': worst_of(('radial', 'crossTrack'), lambda f: BOUND_SIGMA if f['orbit'] != 'molniya' else float('inf')),
            'inward': worst_of(('inward',), lambda f: BOUND_INWARD),
            'alongTrack': worst_of(('alongTrack',), lambda f: BOUND_ALONG)}
    outside = sum(1 for f in figures if abs(f['linearRadial']) > bound_of(f) or abs(f['linearCrossTrack']) > bound_of(f))
    counts = {'arcs': len(cases) // len(SIZES), 'cases': len(cases)}
    meta = {
        'generator': NAME, 'version': VERSION,
        'what': 'statistics of 400,000 seeded samples a case in two-body motion: the mean of position less the nominal end position in the axes of the nominal end state, and the standard deviation about it (n - 1)',
        'tools': {'python': platform.python_version(), 'numpy': metadata.version('numpy'), 'mpmath': metadata.version('mpmath'),
                  'orekit_jpype': metadata.version('orekit_jpype'), 'jpype1': metadata.version('jpype1'), 'java': str(jpype.java.lang.System.getProperty('java.version'))},
        'digits': DIGITS,
        'constants': {'gm': GM_FLOAT, 'firstSigmas': list(SIGMAS), 'sizes': list(SIZES), 'extraOrbits': {'a': EXTRA_A, 'e': [e for _, e in EXTRA],
                      'anglesDeg': {'inclination': EXTRA_ANGLES[0], 'node': EXTRA_ANGLES[1], 'perigee': EXTRA_ANGLES[2], 'trueAnomaly': EXTRA_ANGLES[3]}, 'periods': list(EXTRA_PERIODS)}},
        'seeds': {'seed': SEED, 'rule': 'numpy default_rng(seed), one for all: for each arc in the file\'s order standard_normal((200000, 6)); a draw is that row times the six sigmas of the case\'s p0; the samples are the draws, then their mirrors; the three sizes of an arc share the rows'},
        'startStates': 'PF-16\'s six: tests/fixtures/astro/trajectories/orekit-<orbit>.json, levels.A.states[0]; e02 and e04: from the elements, at 60 digits; GCRF, m and m/s',
        'layout': {'hours': 'the span; the time flown is hours times 3600 in doubles', 'from, to': 'x y z vx vy vz, GCRF; `to` is the nominal end state (the 60-digit step)',
                   'phi': '36 numbers row-major, d(state at the end) / d(state at the start), the derivative of the step',
                   'p0': 'the 21 numbers of the upper triangle, row-major, in GCRF (given "frame")', 'size': 'the linear sigma along the velocity over the radius, by the task\'s formula at 60 digits on the stored p0, phi and to',
                   'sampleSigmas, sampleMean, linearSigmas': 'three numbers each, in the axes of `to`: radial, along-track, cross-track, m'},
        'selfChecks': {
            'stepAgainstTool': {'what': 'the step in doubles against the reference tool\'s KeplerianPropagator, first 100 samples of every case: the largest distance between the two positions, m',
                                'bound': STEP_BOUND, 'worst': worst['step'], 'where': worst['stepWhere'], 'arcs': step_of_arc,
                                'notHeld': {'what': 'distances that no bound holds, m: on the same samples, the tool from the 60-digit step and the step in doubles from the 60-digit step; and the tool from the 60-digit step on the nominal end states',
                                            'toolFromDigits': worst['toolFromDigits'], 'doublesFromDigits': worst['doublesFromDigits'], 'nominalToolFromDigits': worst['nominalAgainstTool']}},
            'matrixAgainstDifferences': {'what': 'the matrix against central differences of the 60-digit step (1e-22 m, 1e-25 m/s), Task 1\'s form B',
                                         'bound': MATRIX_BOUND, 'worst': worst['matrix'], 'where': worst['matrixWhere']},
            'heldFigures': {'what': 'U8 and U9 with make_exact_fixture.py\'s formulas on the stored p0, phi and to: |figure over the samples\' - 1|, each no more than three quarters of its bound',
                            'bounds': {'sigma': BOUND_SIGMA, 'sigmaMolniya': BOUND_SIGMA_MOLNIYA, 'inward': BOUND_INWARD, 'alongTrack': BOUND_ALONG}, 'room': ROOM, 'worst': held},
            'linearOutside': {'what': 'the cases in which the linear radial or cross-track sigma alone is outside U8\'s bound', 'least': LEAST_OUTSIDE, 'count': outside}},
        'counts': counts,
    }
    print(json.dumps(meta['selfChecks'], indent=1), file=sys.stderr)
    assert counts == {'arcs': 18, 'cases': 54}, counts
    assert worst['step'] <= STEP_BOUND and worst['nominalAgainstTool'] <= STEP_BOUND, 'the Kepler step is further from the reference tool than 1e-4 m'
    assert worst['matrix'] <= MATRIX_BOUND, 'the matrix is not the derivative of the step'
    for key in ('sigmas', 'inward', 'alongTrack'):
        assert held[key]['overItsBound'] <= ROOM, f"{held[key]['where']}: {held[key]['figure']:.4f} is more than three quarters of its bound: the row is sent back"
    assert outside >= LEAST_OUTSIDE, f'the linear sigmas alone are outside U8 in only {outside} cases'
    text = digits.write({'meta': meta, 'cases': cases}) + '\n'
    assert len(text) <= 400000, len(text)
    (HERE / 'samples-covariance.json').write_text(text)
    print(f'wrote {counts}, {len(text)} bytes', file=sys.stderr)


if __name__ == '__main__':
    main()
