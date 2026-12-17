"""OE-8 Task 1 (S20-3B-OE8 section 6): the weighted batch fit, its answers in many digits.

Python 3 with the pinned mpmath and numpy, outside CI. Nothing here runs the application or its modules, and no
number here was computed by them.

    python make_exact_fixture.py

writes exact-fit.json beside this file. Everything is at 80 digits (mpmath); numpy makes the seeded draws and the
linear problems' matrices in doubles. A stored answer is computed from the stored doubles.

The quantities at a point, from the task's text, with r the residuals (m numbers) and A the partials (m rows, n
columns) there, d[j] the length of column j and B = A with each column divided by its length:

    the step        the least-squares solution of A step = r                 (it is added to x)
    the covariance  the inverse of A^T A; the sigmas are the roots of its diagonal
    the condition   the largest singular value of B over the smallest
    the size        the largest |step[i]| / sigma[i]
    the cost        the sum of the squares of r

At 80 digits they are formed from B^T B (its inverse and its eigenvalues); the module may not form it, a generator
with 60 digits to spare may.

Linear problems, 48: n of 6, 7 and 8; m of n, n + 1, 18 and 40; a condition asked of 1, 1e3, 1e6 and 1e8, in that
nesting. A = U S V^T sqrt(m), U (m x n) and V orthonormal (the Q of numpy's QR of seeded normal draws), S from 1
down to one over the condition asked in equal ratios; then each column times a factor between 1 and 1e-4 (equal
ratios, in a seeded order). t is seeded normal draws times 1e6. b = A t in many digits, plus seeded unit normal
noise where m is n + 1 or 18, rounded to doubles. The model is residuals = b - A x, partials = A. The answer is
refined by whole steps until the size of a step is at or under 1e-60. The row problem (n 6, m 18, a condition asked
of 1e3) is stored twice more, its fourth column made zero and made equal to its third, each with the least cost of
the problem without the fourth column.

Closed forms: Gauss-Newton with exact partials from the start the text gives for the many-digit search. While the
size is above 1e-6 the step is halved while it raises the cost, 60 times at the most; at or under 1e-6 it is taken
whole. The search ends when a size is at or under 1e-30 and the stored answer is the point after that step. The
problems' numbers (y, u, t, the constants) are the doubles a model in doubles uses. The circle range's observations
are its computed values at the truth in many digits, plus sigma times seeded unit normal draws (one set of draws
for the forms with noise), rounded to doubles and stored.

Self-checks, stored in meta; the file is not written when one fails:
    at every stored answer, the size of one more step: at or under 1e-30 for a closed form, 1e-60 for a linear
        problem
    every linear problem's stored condition between a twentieth of the one asked and twice it
    the least costs of Bard, Kowalik and Osborne and Osborne 1 within 1e-8, 1e-9 and 1e-10 of 8.21487e-3,
        3.07505e-4 and 5.46489e-5 (the literature's figures, which are cut)
and one of the generator's own: every closed form's partials against central differences of its computed values
at 80 digits, at the stored answer and at the model's start (1e-30 of the largest partial).
"""
import json
import platform
from importlib import metadata
from pathlib import Path

import mpmath as mp
import numpy as np

HERE = Path(__file__).resolve().parent
OUT = HERE / 'exact-fit.json'
VERSION = 1
DIGITS = 80
SEED = 20261217
mp.mp.dps = DIGITS

LINEAR_STEP = mp.mpf('1e-60')
CLOSED_STEP = mp.mpf('1e-30')
WHOLE_UNDER = mp.mpf('1e-6')
LITERATURE = {'Bard': ('8.21487e-3', '1e-8'), 'Kowalik and Osborne': ('3.07505e-4', '1e-9'), 'Osborne 1': ('5.46489e-5', '1e-10')}

BARD_Y = [0.14, 0.18, 0.22, 0.25, 0.29, 0.32, 0.35, 0.39, 0.37, 0.58, 0.73, 0.96, 1.34, 2.10, 4.39]
KOWALIK_Y = [0.1957, 0.1947, 0.1735, 0.1600, 0.0844, 0.0627, 0.0456, 0.0342, 0.0323, 0.0235, 0.0246]
KOWALIK_U = [4, 2, 1, 0.5, 0.25, 0.167, 0.125, 0.1, 0.0833, 0.0714, 0.0625]
OSBORNE_Y = [0.844, 0.908, 0.932, 0.936, 0.925, 0.908, 0.881, 0.850, 0.818, 0.784, 0.751, 0.718, 0.685, 0.658, 0.628, 0.603,
             0.580, 0.558, 0.538, 0.522, 0.506, 0.490, 0.478, 0.467, 0.457, 0.448, 0.438, 0.431, 0.424, 0.420, 0.414, 0.411,
             0.406]
CIRCLE = {'R': 6378137.0, 'GM': 3.986004418e14, 'omega': 7.292115e-5, 'truth': [7e6, 0.3, 25.0], 'count': 91, 'every': 60.0}
CIRCLE_STARTS = {'first': [7.001e6, 0.3001, 0.0], 'second': [7.05e6, 0.31, 0.0]}
CIRCLE_FORMS = [('i', 10.0, True, 'first'), ('ii', 10.0, False, 'first'), ('iii', 10.0, True, 'second'),
                ('iv', 1e-3, True, 'first'), ('v', 1e-6, True, 'first')]


def M(x):
    """A double, or a list of doubles, as it is: no decimal is read again."""
    return [mp.mpf(float(v)) for v in x] if isinstance(x, (list, tuple, np.ndarray)) else mp.mpf(float(x))


# --- the quantities at a point ---

def quantities(r, A):
    """r: m numbers; A: m rows of n numbers. The step, the covariance, the sigmas, the condition, the size, the cost."""
    m, n = len(A), len(A[0])
    d = [mp.sqrt(mp.fsum(A[i][j] ** 2 for i in range(m))) for j in range(n)]
    B = mp.matrix(m, n)
    for i in range(m):
        for j in range(n):
            B[i, j] = A[i][j] / d[j]
    N = B.T * B
    inverse = mp.inverse(N)
    z = inverse * (B.T * mp.matrix(r))
    step = [z[j] / d[j] for j in range(n)]
    covariance = [[inverse[i, k] / (d[i] * d[k]) for k in range(n)] for i in range(n)]
    sigmas = [mp.sqrt(covariance[i][i]) for i in range(n)]
    values = mp.eigsy(N, eigvals_only=True)
    values = [values[i] for i in range(n)]
    return {
        'step': step, 'covariance': covariance, 'sigmas': sigmas,
        'condition': mp.sqrt(max(values) / min(values)),
        'size': max(abs(step[i]) / sigmas[i] for i in range(n)),
        'cost': mp.fsum(v ** 2 for v in r),
    }


def stored(x, q):
    n = len(x)
    return {
        'x': [float(v) for v in x],
        'covariance': [float(q['covariance'][i][k]) for i in range(n) for k in range(i, n)],
        'sigmas': [float(v) for v in q['sigmas']],
        'condition': float(q['condition']),
        'cost': float(q['cost']),
    }


# --- linear problems ---

def linear_point(A, b, x):
    m = len(A)
    r = [b[i] - mp.fsum(A[i][j] * x[j] for j in range(len(x))) for i in range(m)]
    return r, quantities(r, A)


def linear_answer(A, b):
    """The least-squares answer of the stored doubles: whole steps from zero until one is at or under 1e-60."""
    x = [mp.mpf(0)] * len(A[0])
    for _ in range(12):
        r, q = linear_point(A, b, x)
        x = [x[j] + q['step'][j] for j in range(len(x))]
        if q['size'] <= LINEAR_STEP:
            r, q = linear_point(A, b, x)
            return x, q
    raise SystemExit('a linear problem whose steps do not fall to 1e-60')


def linear_problems(rng):
    problems = []
    for n in (6, 7, 8):
        for m in (n, n + 1, 18, 40):
            for asked in (1.0, 1e3, 1e6, 1e8):
                U = np.linalg.qr(rng.standard_normal((m, n)))[0]
                V = np.linalg.qr(rng.standard_normal((n, n)))[0]
                S = asked ** (-np.arange(n) / (n - 1))
                factors = 10.0 ** (-4 * np.arange(n) / (n - 1))
                a = ((U * S) @ V.T) * np.sqrt(m) * factors[rng.permutation(n)]
                t = rng.standard_normal(n) * 1e6
                noise = rng.standard_normal(m) if m in (n + 1, 18) else np.zeros(m)
                A = [M(row) for row in a]
                tt = M(t)
                b = [float(mp.fsum(A[i][j] * tt[j] for j in range(n)) + M(noise[i])) for i in range(m)]
                x, q = linear_answer(A, M(b))
                problems.append(({'n': n, 'm': m, 'asked': asked, 'noise': bool(m in (n + 1, 18)),
                                  'A': [float(v) for row in a for v in row], 'b': b, **stored(x, q)}, q))
    return problems


def changed_forms(problem):
    """The row problem with its fourth column zero, and equal to its third; the least cost without that column."""
    n, m = problem['n'], problem['m']
    a = np.array(problem['A']).reshape(m, n)
    without = np.delete(a, 3, axis=1)
    _, q = linear_answer([M(row) for row in without], M(problem['b']))
    zero, equal = a.copy(), a.copy()
    zero[:, 3] = 0.0
    equal[:, 3] = equal[:, 2]
    return [{'what': what, 'A': [float(v) for row in c for v in row], 'cost': float(q['cost'])}
            for what, c in (('the fourth column zero', zero), ('the fourth column equal to the third', equal))], q


# --- closed forms: computed values and their partials, in many digits ---

def rosenbrock(x):
    return [10 * (x[1] - x[0] ** 2), x[0]], [[-20 * x[0], mp.mpf(10)], [mp.mpf(1), mp.mpf(0)]]


def bard(x):
    c, J = [], []
    for i in range(1, 16):
        u, v = mp.mpf(i), mp.mpf(16 - i)
        w = min(u, v)
        den = v * x[1] + w * x[2]
        c.append(x[0] + u / den)
        J.append([mp.mpf(1), -u * v / den ** 2, -u * w / den ** 2])
    return c, J


def kowalik(x):
    c, J = [], []
    for u in M(KOWALIK_U):
        num, den = u * u + u * x[1], u * u + u * x[2] + x[3]
        c.append(x[0] * num / den)
        J.append([num / den, x[0] * u / den, -x[0] * num * u / den ** 2, -x[0] * num / den ** 2])
    return c, J


def helical(x):
    theta = mp.atan(x[1] / x[0]) / (2 * mp.pi) + (mp.mpf(1) / 2 if x[0] < 0 else 0)
    rho2 = x[0] ** 2 + x[1] ** 2
    rho = mp.sqrt(rho2)
    t1, t2 = -x[1] / (2 * mp.pi * rho2), x[0] / (2 * mp.pi * rho2)
    return [10 * (x[2] - 10 * theta), 10 * (rho - 1), x[2]], \
        [[-100 * t1, -100 * t2, mp.mpf(10)], [10 * x[0] / rho, 10 * x[1] / rho, mp.mpf(0)], [mp.mpf(0), mp.mpf(0), mp.mpf(1)]]


def osborne(x):
    c, J = [], []
    for i in range(33):
        t = mp.mpf(10 * i)
        e4, e5 = mp.exp(-t * x[3]), mp.exp(-t * x[4])
        c.append(x[0] + x[1] * e4 + x[2] * e5)
        J.append([mp.mpf(1), e4, e5, -t * x[1] * e4, -t * x[2] * e5])
    return c, J


def brown(x):
    return [x[0], x[1], x[0] * x[1]], [[mp.mpf(1), mp.mpf(0)], [mp.mpf(0), mp.mpf(1)], [x[1], x[0]]]


def circle(x):
    R, GM, omega = M(CIRCLE['R']), M(CIRCLE['GM']), M(CIRCLE['omega'])
    a, phi, beta = x
    rate = mp.sqrt(GM / a ** 3)
    c, J = [], []
    for k in range(CIRCLE['count']):
        t = M(CIRCLE['every']) * k
        angle = phi + (rate - omega) * t
        rho = mp.sqrt(a * a + R * R - 2 * a * R * mp.cos(angle))
        c.append(rho + beta)
        J.append([(a - R * mp.cos(angle) + a * R * mp.sin(angle) * (-mp.mpf(3) / 2 * rate * t / a)) / rho,
                  a * R * mp.sin(angle) / rho, mp.mpf(1)])
    return c, J


def point(form, y, sigma, x):
    """The weighted residuals and partials of a closed form at x."""
    c, J = form(x)
    return [(y[i] - c[i]) / sigma for i in range(len(c))], [[v / sigma for v in row] for row in J]


def closed_answer(form, y, sigma, start):
    x = list(start)
    for _ in range(200):
        r, A = point(form, y, sigma, x)
        q = quantities(r, A)
        step = q['step']
        if q['size'] > WHOLE_UNDER:
            for _ in range(60):
                trial, _ = point(form, y, sigma, [x[j] + step[j] for j in range(len(x))])
                if not mp.fsum(v ** 2 for v in trial) > q['cost']:
                    break
                step = [v / 2 for v in step]
        x = [x[j] + step[j] for j in range(len(x))]
        if q['size'] <= CLOSED_STEP:
            r, A = point(form, y, sigma, x)
            return x, quantities(r, A)
    raise SystemExit('a closed form whose steps do not fall to 1e-30')


def partials_off(form, x):
    """The largest difference of the partials from central differences of the computed values, over the largest partial."""
    c, J = form(x)
    worst, largest = mp.mpf(0), max(abs(v) for row in J for v in row)
    for j in range(len(x)):
        h = max(abs(x[j]), mp.mpf(1)) * mp.mpf('1e-25')
        up, down = list(x), list(x)
        up[j] += h
        down[j] -= h
        cu, cd = form(up)[0], form(down)[0]
        for i in range(len(c)):
            worst = max(worst, abs((cu[i] - cd[i]) / (2 * h) - J[i][j]))
    return worst / largest


def closed_forms(rng):
    forms = [
        ('Rosenbrock', rosenbrock, [0.0, 1.0], [[-1.2, 1.0]], [1.0, 1.0]),
        ('Bard', bard, BARD_Y, [[1.0, 1.0, 1.0], [10.0, 10.0, 10.0]], [0.08241056, 1.133036, 2.343695]),
        ('Kowalik and Osborne', kowalik, KOWALIK_Y, [[0.25, 0.39, 0.415, 0.39]], [0.1928065, 0.1912928, 0.1230585, 0.1360672]),
        ('Helical valley', helical, [0.0, 0.0, 0.0], [[-1.0, 0.0, 0.0]], [1.0, 0.0, 0.0]),
        ('Osborne 1', osborne, OSBORNE_Y, [[0.5, 1.5, -1.0, 0.01, 0.02]], [0.3754101, 1.935847, -1.464687, 0.01286753, 0.02212270]),
        ('Brown, badly scaled', brown, [1e6, 2e-6, 2.0], [[1.0, 1.0]], [1e6, 2e-6]),
    ]
    out = []
    for name, form, y, starts, begin in forms:
        x, q = closed_answer(form, M(y), mp.mpf(1), M(begin))
        off = max(partials_off(form, x), max(partials_off(form, M(s)) for s in starts))
        out.append(({'name': name, 'starts': starts, **stored(x, q)}, q, off))
    draws = rng.standard_normal(CIRCLE['count'])
    exact = circle(M(CIRCLE['truth']))[0]
    for key, sigma, noise, start in CIRCLE_FORMS:
        y = [float(exact[k] + (M(sigma) * M(draws[k]) if noise else 0)) for k in range(CIRCLE['count'])]
        x, q = closed_answer(circle, M(y), M(sigma), M(CIRCLE['truth']))
        off = max(partials_off(circle, x), partials_off(circle, M(CIRCLE_STARTS[start])))
        out.append(({'name': 'Circle range', 'form': key, 'sigma': sigma, 'noise': noise, 'starts': [CIRCLE_STARTS[start]],
                     'observations': y, **stored(x, q)}, q, off))
    return out


# --- writing ---

def write(obj, path):
    def enc(o):
        if isinstance(o, bool):
            return 'true' if o else 'false'
        if isinstance(o, float):
            if o != o or o in (float('inf'), float('-inf')):
                raise ValueError('a number that is not finite')
            return '%.17g' % o
        if isinstance(o, int):
            return str(o)
        if isinstance(o, str):
            return json.dumps(o)
        if isinstance(o, (list, tuple)):
            return '[' + ','.join(enc(v) for v in o) + ']'
        if isinstance(o, dict):
            return '{' + ','.join(json.dumps(k) + ':' + enc(v) for k, v in o.items()) + '}'
        raise TypeError(type(o))
    text = enc(obj) + '\n'
    json.loads(text)
    if len(text.encode()) > 400_000:
        raise SystemExit(f'the fixture is {len(text.encode())} bytes, over 400 kB')
    path.write_text(text)
    return len(text.encode())


def main():
    rng = np.random.default_rng(SEED)
    linear = linear_problems(rng)
    closed = closed_forms(rng)
    row = next(k for k, (p, _) in enumerate(linear) if (p['n'], p['m'], p['asked']) == (6, 18, 1e3))
    changed, changed_q = changed_forms(linear[row][0])

    # self-check 1: the size of one more step at every stored answer
    def label(p):
        return f"n {p['n']}, m {p['m']}, asked {p['asked']:g}"
    linear_worst = max(((q['size'], label(p)) for p, q in linear), key=lambda v: v[0])
    if changed_q['size'] > linear_worst[0]:
        linear_worst = (changed_q['size'], 'the row problem without its fourth column')
    closed_worst = max(((q['size'], p['name'] + (' (' + p['form'] + ')' if 'form' in p else '')) for p, q, _ in closed), key=lambda v: v[0])
    if not linear_worst[0] <= LINEAR_STEP:
        raise SystemExit(f'self-check: one more step of a linear problem is {mp.nstr(linear_worst[0], 3)} ({linear_worst[1]})')
    if not closed_worst[0] <= CLOSED_STEP:
        raise SystemExit(f'self-check: one more step of a closed form is {mp.nstr(closed_worst[0], 3)} ({closed_worst[1]})')
    # self-check 2: the stored condition against the one asked
    ratios = [(q['condition'] / M(p['asked']), label(p)) for p, q in linear]
    least, most = min(ratios, key=lambda v: v[0]), max(ratios, key=lambda v: v[0])
    if not (least[0] >= mp.mpf(1) / 20 and most[0] <= 2):
        raise SystemExit(f'self-check: a condition is {mp.nstr(least[0], 3)} or {mp.nstr(most[0], 3)} of the one asked')
    # self-check 3: the literature's least costs
    literature = {}
    for p, q, _ in closed:
        if p['name'] in LITERATURE:
            figure, within = LITERATURE[p['name']]
            off = abs(q['cost'] - mp.mpf(figure))
            if not off <= mp.mpf(within):
                raise SystemExit(f"self-check: the least cost of {p['name']} is {mp.nstr(q['cost'], 12)}")
            literature[p['name']] = {'cost': float(q['cost']), 'literature': float(figure), 'within': float(within), 'off': float(off)}
    # the generator's own: the partials against differences
    partials_worst = max(((off, p['name']) for p, _, off in closed), key=lambda v: v[0])
    if not partials_worst[0] <= mp.mpf('1e-30'):
        raise SystemExit(f'own check: the partials of {partials_worst[1]} are {mp.nstr(partials_worst[0], 3)} from differences')

    meta = {
        'made': {
            'by': 'tests/fixtures/astro/tools/fit/make_exact_fixture.py', 'version': VERSION, 'digits': DIGITS, 'seed': SEED,
            'python': platform.python_version(), 'mpmath': metadata.version('mpmath'), 'numpy': metadata.version('numpy'),
            'draws': 'numpy default_rng(seed): for each linear problem, in the order stored, U (m x n normal), V (n x n normal), '
                     'the order of the column factors (a permutation), t (n normal), and the noise (m normal) where there is '
                     'noise; then the circle range\'s 91 unit draws',
        },
        'counts': {'linear': len(linear), 'closed': len(closed), 'changed': len(changed)},
        'rowProblem': row,
        'selfChecks': {
            'oneMoreStep': {
                'linear': {'bound': float(LINEAR_STEP), 'worst': float(linear_worst[0]), 'where': linear_worst[1]},
                'closed': {'bound': float(CLOSED_STEP), 'worst': float(closed_worst[0]), 'where': closed_worst[1]},
            },
            'conditionOverAsked': {'bounds': [0.05, 2.0], 'least': float(least[0]), 'leastWhere': least[1],
                                   'most': float(most[0]), 'mostWhere': most[1]},
            'literature': literature,
            'partialsAgainstDifferences': {'bound': 1e-30, 'worst': float(partials_worst[0]), 'where': partials_worst[1]},
        },
    }
    size = write({'meta': meta, 'linear': [p for p, _ in linear], 'changed': changed, 'closed': [p for p, _, _ in closed]}, OUT)
    print(json.dumps(meta['selfChecks'], indent=1))
    for p, q, _ in closed:
        print(p['name'], p.get('form', ''), 'cost', mp.nstr(q['cost'], 12), 'condition', mp.nstr(q['condition'], 6),
              'x', [mp.nstr(v, 12) for v in (M(p['x']))])
    print(f'wrote {meta["counts"]}, seed {SEED}, {size} bytes')


if __name__ == '__main__':
    main()
