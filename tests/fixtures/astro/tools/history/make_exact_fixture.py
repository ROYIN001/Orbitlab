"""OE-7 Task 3 (S20-3B-OE7 section 8): the scatter of states about the newest, in many digits.

Python 3 with the pinned mpmath and numpy, outside CI. Nothing here runs the application or its modules, and no
number here was computed by them.

At 50 digits, from the task's text, on doubles this generator draws and stores:

    the axes of the newest state   r^ along the radius, w^ along r x v, s^ = w^ x r^; A has the rows r^, s^, w^
    a difference                   [A (x - x0), A (v - v0)] of a carried state [x, v] from the newest [x0, v0]
    mean                           the sum of the differences over n
    covariance                     the sum of (d - mean)(d - mean)^T over n - 1, and the roots of its diagonal
    aboutZero                      the sum of d d^T over n, and the roots of its diagonal
    size                           the largest |A (x - x0)| over |x0|

The cases: PF-16's six orbits, the newest state being the level A start state that
tests/fixtures/astro/tools/covariance/orekit-covariance.json stores. A carried state is the newest state plus, in
its axes, a draw of the scatter less one common draw, the newest state's own offset. The scatter: sigmas 80, 900
and 60 m, 0.9, 0.08 and 0.07 m/s, correlation -0.887 between along-track position and radial velocity and -0.971
between radial position and along-track velocity. The offset is one draw of the same covariance, anew for each
case. `ratio` 1 uses the scatter as it is; `ratio` 100 divides the scatter's draws by 100 and leaves the offset.
Counts 2, 3, 5, 14 and 60 at ratio 1 and 3, 5, 14 and 60 at ratio 100: 54 cases. Four special cases follow.

The seed is the first of 1, 2, 3, ... for which the three self-checks hold; it and the checks' figures are stored
in meta:
    the figures coded in Python floats, as sums of (d - mean), are within a quarter of each bound of row H1 of
        the 50 digits, on every case
    every stored sigma of the 54 cases, of either kind, is at least 1e-3 of the largest of its half, and so are
        the sigmas about zero of special case (a), which row H3 divides by
    the sum of products less n mean mean^T, coded in Python floats too, is outside H1's bound on a sigma by three
        times or more on some case

    python make_exact_fixture.py            writes exact-history.json beside this file
"""
import json
import math
import sys
from pathlib import Path

import mpmath as mp
import numpy as np

NAME = 'make_exact_fixture.py'
VERSION = 1
HERE = Path(__file__).resolve().parent
STATES = HERE.parent / 'covariance' / 'orekit-covariance.json'
DIGITS = 50
ORBITS = ('station', 'sun-synchronous', 'gps', 'geostationary', 'transfer', 'molniya')
SIGMAS = (80.0, 900.0, 60.0, 0.9, 0.08, 0.07)                 # m and m/s: position r, s, w, then velocity r, s, w
CORRELATIONS = (((1, 3), -0.887), ((0, 4), -0.971))           # along-track position with radial velocity; radial position with along-track velocity
SHAPES = ((1, 2), (1, 3), (1, 5), (1, 14), (1, 60), (100, 3), (100, 5), (100, 14), (100, 60))      # (ratio, count)
STORE_DIFFERENCES_TO = 5
# row H1, and the quarter of it the floats must keep
H1 = {'sigma': 1e-11, 'block': 1e-11, 'zeroSigma': 1e-12, 'zeroBlock': 1e-13, 'mean': 5e-11, 'size': 1e-13, 'differences': 1e-13}
ROOM = 0.25
LEAST_SIGMA = 1e-3
SHORTCUT_TIMES = 3.0
BLOCKS = ((0, 0), (0, 3), (3, 0), (3, 3))

mp.mp.dps = DIGITS


# ---- the arithmetic, on any number type (mpmath numbers, or Python floats in the self-check) ----

def axes(state, sqrt=mp.sqrt):
    """The rows r^, s^, w^ of A, from a state [x, y, z, vx, vy, vz]."""
    r, v = state[:3], state[3:]
    h = [r[1] * v[2] - r[2] * v[1], r[2] * v[0] - r[0] * v[2], r[0] * v[1] - r[1] * v[0]]
    rn = sqrt(r[0] * r[0] + r[1] * r[1] + r[2] * r[2])
    hn = sqrt(h[0] * h[0] + h[1] * h[1] + h[2] * h[2])
    rh = [x / rn for x in r]
    wh = [x / hn for x in h]
    sh = [wh[1] * rh[2] - wh[2] * rh[1], wh[2] * rh[0] - wh[0] * rh[2], wh[0] * rh[1] - wh[1] * rh[0]]
    return [rh, sh, wh]


def difference(A, carried, newest):
    """[A (x - x0), A (v - v0)]: the states are subtracted first, then turned."""
    d = [carried[i] - newest[i] for i in range(6)]
    return [sum(A[i][k] * d[k] for k in range(3)) for i in range(3)] + [sum(A[i][k] * d[3 + k] for k in range(3)) for i in range(3)]


def scatter(carried, newest, sqrt=mp.sqrt, zero=None):
    """The task's figures of the carried states about the newest. Matrices are 6 x 6 rows; `covariance` and
    `sigmas` are None with one state."""
    zero = mp.mpf(0) if zero is None else zero
    n = len(carried)
    A = axes(newest, sqrt)
    D = [difference(A, c, newest) for c in carried]
    mean = [sum((d[i] for d in D), zero) / n for i in range(6)]
    about_zero = [[sum((d[i] * d[j] for d in D), zero) / n for j in range(6)] for i in range(6)]
    if n > 1:
        E = [[d[i] - mean[i] for i in range(6)] for d in D]
        covariance = [[sum((e[i] * e[j] for e in E), zero) / (n - 1) for j in range(6)] for i in range(6)]
        sigmas = [sqrt(covariance[i][i]) for i in range(6)]
    else:
        covariance, sigmas = None, None
    r0 = sqrt(newest[0] * newest[0] + newest[1] * newest[1] + newest[2] * newest[2])
    size = max(sqrt(d[0] * d[0] + d[1] * d[1] + d[2] * d[2]) for d in D) / r0
    return {'count': n, 'differences': D, 'mean': mean, 'covariance': covariance, 'sigmas': sigmas,
            'aboutZero': about_zero, 'zeroSigmas': [sqrt(about_zero[i][i]) for i in range(6)], 'size': size}


def shortcut_sigmas(carried, newest):
    """In Python floats: the sum of products less n mean mean^T, over n - 1. The roots of its diagonal (None
    where rounding left an entry negative)."""
    n = len(carried)
    A = axes(newest, math.sqrt)
    D = [difference(A, c, newest) for c in carried]
    out = []
    for i in range(6):
        m = sum(d[i] for d in D) / n
        s = (sum(d[i] * d[i] for d in D) - n * m * m) / (n - 1)
        out.append(math.sqrt(s) if s >= 0 else None)
    return out


# ---- the measures ----

def sigma_measure(got, ref):
    return max(abs(mp.mpf(a) / b - 1) for a, b in zip(got, ref))


def block_measure(C, ref):
    """Task 1's form B on a 6 x 6: per 3 x 3 block the largest difference over the block's largest entry."""
    return max(max(abs(mp.mpf(C[a + i][b + j]) - ref[a + i][b + j]) for i in range(3) for j in range(3))
               / max(abs(ref[a + i][b + j]) for i in range(3) for j in range(3)) for a, b in BLOCKS)


def mean_measure(got, ref_mean, ref_sigmas):
    return max(abs(mp.mpf(got[i]) - ref_mean[i]) / ref_sigmas[i] for i in range(6))


def differences_measure(got, ref):
    """Each number of each difference less the reference's, over the length of its half of that difference."""
    worst = mp.mpf(0)
    for g, r in zip(got, ref):
        for h in (0, 3):
            length = mp.sqrt(r[h] * r[h] + r[h + 1] * r[h + 1] + r[h + 2] * r[h + 2])
            worst = max(worst, max(abs(mp.mpf(g[h + i]) - r[h + i]) for i in range(3)) / length)
    return worst


def measures(got, ref):
    """Row H1's seven figures of one result (floats or a module's) against the 50 digits."""
    return {'sigma': sigma_measure(got['sigmas'], ref['sigmas']), 'block': block_measure(got['covariance'], ref['covariance']),
            'zeroSigma': sigma_measure(got['zeroSigmas'], ref['zeroSigmas']), 'zeroBlock': block_measure(got['aboutZero'], ref['aboutZero']),
            'mean': mean_measure(got['mean'], ref['mean'], ref['sigmas']),
            'size': abs(mp.mpf(got['size']) / ref['size'] - 1),
            'differences': differences_measure(got['differences'], ref['differences'])}


# ---- the draws ----

def covariance_of_scatter():
    P = np.diag(np.array(SIGMAS) ** 2)
    for (i, j), rho in CORRELATIONS:
        P[i, j] = P[j, i] = rho * SIGMAS[i] * SIGMAS[j]
    return P


def from_axes(A, d):
    """A^T on each half of d (floats)."""
    return [sum(A[k][i] * d[k] for k in range(3)) for i in range(3)] + [sum(A[k][i] * d[3 + k] for k in range(3)) for i in range(3)]


def draw_case(rng, L, newest, count, ratio):
    """`count` carried states (doubles): the newest plus, in its axes, a draw over `ratio` less one common draw."""
    A = axes(newest, math.sqrt)
    offset = L @ rng.standard_normal(6)
    draws = rng.standard_normal((count, 6)) @ L.T
    return [[newest[i] + x for i, x in enumerate(from_axes(A, [float(v) for v in draws[k] / ratio - offset]))] for k in range(count)]


def exact(x):
    if isinstance(x, (list, tuple)):
        return [exact(v) for v in x]
    return mp.mpf(x)


def build(seed, starts):
    """All the cases and special cases of one seed, with the three self-checks. Returns (cases, special, checks)."""
    rng = np.random.default_rng(seed)
    L = np.linalg.cholesky(covariance_of_scatter())
    cases = []
    worst = {k: (0.0, '') for k in H1}
    least_sigma, shortcut = (None, ''), (0.0, '')
    for orbit in ORBITS:
        newest = starts[orbit]
        for ratio, count in SHAPES:
            carried = draw_case(rng, L, newest, count, ratio)
            ref = scatter(exact(carried), exact(newest))
            where = f'{orbit}, {count} states, ratio {ratio}'
            for k, v in measures(scatter(carried, newest, math.sqrt, 0.0), ref).items():
                if float(v) > worst[k][0]:
                    worst[k] = (float(v), where)
            for kind in ('sigmas', 'zeroSigmas'):
                for h in (0, 3):
                    least = float(min(ref[kind][h:h + 3]) / max(ref[kind][h:h + 3]))
                    if least_sigma[0] is None or least < least_sigma[0]:
                        least_sigma = (least, f'{where}, {kind}')
            short = shortcut_sigmas(carried, newest)
            s = max((float(abs(mp.mpf(a) / b - 1)) if a is not None else float('inf')) for a, b in zip(short, ref['sigmas']))
            if s > shortcut[0]:
                shortcut = (s, where)
            cases.append((orbit, count, ratio, newest, carried, ref))
    # the special cases
    station = starts['station']
    A = axes(station, math.sqrt)
    one = draw_case(rng, L, station, 1, 1)
    along = [station[i] + x for i, x in enumerate(from_axes(A, [0.0, 500.0, 0.0, 0.0, 0.0, 0.0]))]
    five = draw_case(rng, L, station, 5, 1)
    five[2] = list(station)
    three = draw_case(rng, L, station, 3, 1)
    radius = math.sqrt(station[0] ** 2 + station[1] ** 2 + station[2] ** 2)
    three[1] = [station[i] + x for i, x in enumerate(from_axes(A, [0.0, 0.05 * radius, 0.0, 0.0, 0.0, 0.0]))]
    special = [('a', 'one carried state', one), ('b', 'three carried states that are the same state, 500 m along the track', [along, list(along), list(along)]),
               ('c', 'five carried states of which the third is the newest state itself', five),
               ('d', 'three carried states of which the second is 0.05 of the radius along the track', three)]
    special = [(key, what, station, carried, scatter(exact(carried), exact(station))) for key, what, carried in special]
    # special case (a) is measured over its sigmas about zero, so they are held to the same floor
    za = special[0][4]['zeroSigmas']
    for h in (0, 3):
        least = float(min(za[h:h + 3]) / max(za[h:h + 3]))
        if least < least_sigma[0]:
            least_sigma = (least, 'special case (a), zeroSigmas')
    checks = {'floats': worst, 'leastSigma': least_sigma, 'shortcut': shortcut}
    ok = (all(worst[k][0] <= ROOM * H1[k] for k in H1), least_sigma[0] >= LEAST_SIGMA, shortcut[0] >= SHORTCUT_TIMES * H1['sigma'])
    return cases, special, checks, ok


# ---- storage ----

def upper(C):
    return None if C is None else [C[i][j] for i in range(6) for j in range(i, 6)]


def number(x):
    """17 significant digits of the nearest double."""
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


def stored(ref, with_differences):
    """What a case stores of its figures; a figure that is NaN (one state) is null, number for number."""
    out = {'mean': ref['mean'],
           'covariance': upper(ref['covariance']) if ref['covariance'] is not None else [None] * 21,
           'sigmas': ref['sigmas'] if ref['sigmas'] is not None else [None] * 6,
           'aboutZero': upper(ref['aboutZero']), 'zeroSigmas': ref['zeroSigmas'], 'size': ref['size']}
    if with_differences:
        out['differences'] = ref['differences']
    return out


def main():
    first = json.loads(STATES.read_text())
    starts = {a['orbit']: [float(x) for x in a['from']] for a in first['arcs'] if a['level'] == 'A'}
    assert sorted(starts) == sorted(ORBITS)
    tried = []
    for seed in range(1, 201):
        cases, special, checks, ok = build(seed, starts)
        tried.append({'seed': seed, 'floats': ok[0], 'leastSigma': ok[1], 'shortcut': ok[2]})
        print(f"seed {seed}: floats {ok[0]} (sigma {checks['floats']['sigma'][0]:.1e}, mean {checks['floats']['mean'][0]:.1e}), least sigma {ok[1]} ({checks['leastSigma'][0]:.2e}), "
              f"shortcut {ok[2]} ({checks['shortcut'][0]:.1e})", file=sys.stderr, flush=True)
        if all(ok):
            break
    else:
        raise ArithmeticError('no seed of 1 to 200 passes the three self-checks')
    out_cases = [{'orbit': orbit, 'count': count, 'ratio': ratio, 'newest': newest, 'carried': carried,
                  **stored(ref, count <= STORE_DIFFERENCES_TO)} for orbit, count, ratio, newest, carried, ref in cases]
    out_special = [{'case': key, 'what': what, 'newest': newest, 'carried': carried, 'count': len(carried), **stored(ref, True)}
                   for key, what, newest, carried, ref in special]
    counts = {'cases': len(out_cases), 'special': len(out_special), 'withDifferences': sum(1 for c in out_cases if 'differences' in c)}
    meta = {
        'generator': NAME, 'version': VERSION,
        'what': 'the task\'s arithmetic at 50 digits on the stored doubles: the differences of carried states from the newest in its axes, their mean, their covariance about the mean (n - 1), their second moment about zero (n), the roots, and size',
        'tools': {'python': sys.version.split()[0], 'mpmath': mp.__version__, 'numpy': np.__version__},
        'digits': DIGITS,
        'inputs': {'file': '../covariance/orekit-covariance.json', 'what': 'the level A start state of each of PF-16\'s six orbits (arcs[..].from), as the newest state'},
        'scatter': {'sigmas': list(SIGMAS), 'correlations': [{'between': list(ij), 'value': rho} for ij, rho in CORRELATIONS],
                    'shapes': [{'ratio': r, 'count': c} for r, c in SHAPES]},
        'seeds': {'seed': tried[-1]['seed'], 'tried': tried,
                  'rule': 'numpy default_rng(seed); L the Cholesky factor of the scatter; for each orbit and shape in the file\'s order: the offset L z with z = standard_normal(6), then the draws standard_normal((count, 6)) L^T; a carried state is the newest plus A^T (draw / ratio - offset) on each half, in doubles; the special cases follow from the same generator, on station: (a) one state; (c) five states, then the third replaced; (d) three states, then the second replaced'},
        'layout': {'state': 'x y z vx vy vz, m and m/s, any one frame', 'matrix': 'the 21 numbers of the upper triangle, row-major; rows and columns position r, s, w then velocity r, s, w',
                   'differences': 'stored for the cases of 5 states or fewer and for the special cases: one array of six per carried state',
                   'special': 'a number that is NaN is stored as null (one carried state: covariance and sigmas)'},
        'selfChecks': {
            'floatsAgainstDigits': {'what': 'the figures in Python floats, as sums of (d - mean), against the 50 digits, in row H1\'s measures: the worst case of each, no more than a quarter of its bound',
                                    'bounds': H1, 'room': ROOM, 'worst': {k: {'figure': v[0], 'where': v[1]} for k, v in checks['floats'].items()}},
            'leastSigma': {'what': 'the smallest stored sigma of the 54 cases, of either kind, and of special case (a) about zero, over the largest of its half', 'floor': LEAST_SIGMA, 'least': checks['leastSigma'][0], 'where': checks['leastSigma'][1]},
            'shortcutOutside': {'what': 'the sum of products less n mean mean^T, in Python floats: its worst sigma against the 50 digits, three times H1\'s bound or more',
                                'least': SHORTCUT_TIMES * H1['sigma'], 'worst': checks['shortcut'][0], 'where': checks['shortcut'][1]}},
        'counts': counts,
    }
    assert counts == {'cases': 54, 'special': 4, 'withDifferences': 30}, counts
    text = write({'meta': meta, 'cases': out_cases, 'special': out_special}) + '\n'
    assert len(text) <= 400000, len(text)
    (HERE / 'exact-history.json').write_text(text)
    print(json.dumps(meta['selfChecks'], indent=1), file=sys.stderr)
    print(f'wrote {counts}, seed {tried[-1]["seed"]}, {len(text)} bytes', file=sys.stderr)


if __name__ == '__main__':
    main()
