"""Fresh reader's independent measurement of row H1 (scatterOf against 50 digits), many orders of the arithmetic."""
import json, math, sys
import numpy as np
from mpmath import mp, mpf

mp.dps = 50
WT = '/home/claude/wt-e5'
ARCS = json.load(open(WT + '/tests/fixtures/astro/tools/covariance/orekit-covariance.json'))['arcs']
ORBITS = {a['orbit']: a['from'] for a in ARCS if a['level'] == 'A'}
SIG = np.array([80.0, 900.0, 60.0, 0.9, 0.08, 0.07])
CORR = np.eye(6)
CORR[1, 3] = CORR[3, 1] = -0.887
CORR[0, 4] = CORR[4, 0] = -0.971
P = CORR * np.outer(SIG, SIG)
L = np.linalg.cholesky(P)

# ---------- axes
def cross(a, b):
    return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]

def unit(a):
    n = math.hypot(a[0], a[1], a[2])
    return [a[0] / n, a[1] / n, a[2] / n]

def axes_rsw(st):  # as rswBasis: w = unit(r x v), s = unit(w x r), r = s x w
    r, v = st[:3], st[3:]
    w = unit(cross(r, v)); s = unit(cross(w, r))
    return [cross(s, w), s, w]

def axes_direct(st):  # r = unit(r), w = unit(r x v), s = w x r
    r, v = st[:3], st[3:]
    rh = unit(r); w = unit(cross(r, v))
    return [rh, cross(w, rh), w]

def turn(A, x):
    return [A[i][0] * x[0] + A[i][1] * x[1] + A[i][2] * x[2] for i in range(3)]

def turn6(A, d):
    return turn(A, d[:3]) + turn(A, d[3:])

# ---------- sums
def run_sum(xs):
    s = 0.0
    for x in xs: s += x
    return s

def pair_sum(xs):
    xs = list(xs)
    if len(xs) == 0: return 0.0
    while len(xs) > 1:
        nxt = [xs[i] + xs[i + 1] for i in range(0, len(xs) - 1, 2)]
        if len(xs) % 2: nxt.append(xs[-1])
        xs = nxt
    return xs[0]

def rev_sum(xs):
    return run_sum(list(xs)[::-1])

def outer_sum(vs, summer, div):
    C = [0.0] * 36
    for i in range(6):
        for j in range(i, 6):
            c = summer([v[i] * v[j] for v in vs]) / div
            C[6 * i + j] = c; C[6 * j + i] = c
    return C

def finish(d, mean, cov, zero, newest, n):
    size = max(math.hypot(*x[:3]) for x in d) / math.hypot(*newest[:3])
    return dict(differences=d, mean=mean, covariance=cov, aboutZero=zero, size=size,
                sigmas=[math.sqrt(cov[7 * i]) if cov[7 * i] >= 0 else float('nan') for i in range(6)],
                zeroSigmas=[math.sqrt(zero[7 * i]) if zero[7 * i] >= 0 else float("nan") for i in range(6)])

def diffs_sub_turn(car, new, axes=axes_rsw):
    A = axes(new)
    return [turn6(A, [x[i] - new[i] for i in range(6)]) for x in car]

def diffs_turn_sub(car, new):
    A = axes_rsw(new)
    t0 = turn6(A, new)
    return [[a - b for a, b in zip(turn6(A, x), t0)] for x in car]

def central(d, n, summer=run_sum):
    mean = [summer([x[i] for x in d]) / n for i in range(6)]
    dev = [[x[i] - mean[i] for i in range(6)] for x in d]
    return mean, outer_sum(dev, summer, n - 1), outer_sum(d, summer, n)

# ---------- the orders
def o_base(car, new):
    n = len(car); d = diffs_sub_turn(car, new)
    mean, cov, zero = central(d, n)
    return finish(d, mean, cov, zero, new, n)

def o_turn_then_subtract(car, new):
    n = len(car); d = diffs_turn_sub(car, new)
    mean, cov, zero = central(d, n)
    return finish(d, mean, cov, zero, new, n)

def o_pairwise(car, new):
    n = len(car); d = diffs_sub_turn(car, new)
    mean, cov, zero = central(d, n, pair_sum)
    return finish(d, mean, cov, zero, new, n)

def o_reversed(car, new):
    n = len(car); d = diffs_sub_turn(car, new)
    mean, cov, zero = central(d, n, rev_sum)
    return finish(d, mean, cov, zero, new, n)

def o_fsum(car, new):
    n = len(car); d = diffs_sub_turn(car, new)
    mean, cov, zero = central(d, n, math.fsum)
    return finish(d, mean, cov, zero, new, n)

def o_direct_axes(car, new):
    n = len(car); d = diffs_sub_turn(car, new, axes_direct)
    mean, cov, zero = central(d, n)
    return finish(d, mean, cov, zero, new, n)

def o_raw_moment(car, new):  # (sum d d^T - n mean mean^T) / (n - 1)
    n = len(car); d = diffs_sub_turn(car, new)
    mean = [run_sum([x[i] for x in d]) / n for i in range(6)]
    cov = [0.0] * 36
    for i in range(6):
        for j in range(i, 6):
            c = (run_sum([x[i] * x[j] for x in d]) - n * mean[i] * mean[j]) / (n - 1)
            cov[6 * i + j] = c; cov[6 * j + i] = c
    return finish(d, mean, cov, outer_sum(d, run_sum, n), new, n)

def o_raw_from_zero(car, new):  # (aboutZero - mean mean^T) n / (n - 1)
    n = len(car); d = diffs_sub_turn(car, new)
    mean = [run_sum([x[i] for x in d]) / n for i in range(6)]
    zero = outer_sum(d, run_sum, n)
    cov = [0.0] * 36
    for i in range(6):
        for j in range(i, 6):
            c = (zero[6 * i + j] - mean[i] * mean[j]) * n / (n - 1)
            cov[6 * i + j] = c; cov[6 * j + i] = c
    return finish(d, mean, cov, zero, new, n)

def o_welford(car, new):  # running mean and running sum of products
    n = len(car); d = diffs_sub_turn(car, new)
    mean = [0.0] * 6; S = [0.0] * 36
    for k, x in enumerate(d, 1):
        delta = [x[i] - mean[i] for i in range(6)]
        mean = [mean[i] + delta[i] / k for i in range(6)]
        d2 = [x[i] - mean[i] for i in range(6)]
        for i in range(6):
            for j in range(i, 6):
                S[6 * i + j] += delta[i] * d2[j]
    cov = [0.0] * 36
    for i in range(6):
        for j in range(i, 6):
            c = S[6 * i + j] / (n - 1); cov[6 * i + j] = c; cov[6 * j + i] = c
    return finish(d, mean, cov, outer_sum(d, run_sum, n), new, n)

def o_pair_differences(car, new):  # sum over pairs (dj - dk)(dj - dk)^T / (n (n - 1))
    n = len(car); d = diffs_sub_turn(car, new)
    mean = [run_sum([x[i] for x in d]) / n for i in range(6)]
    pairs = [[d[a][i] - d[b][i] for i in range(6)] for a in range(n) for b in range(a + 1, n)]
    cov = outer_sum(pairs, run_sum, n * (n - 1))
    return finish(d, mean, cov, outer_sum(d, run_sum, n), new, n)

def o_mean_of_states(car, new):  # the mean state in the frame, deviations from it, then turned
    n = len(car); A = axes_rsw(new)
    d = diffs_sub_turn(car, new)
    xbar = [run_sum([x[i] for x in car]) / n for i in range(6)]
    mean = turn6(A, [xbar[i] - new[i] for i in range(6)])
    dev = [turn6(A, [x[i] - xbar[i] for i in range(6)]) for x in car]
    return finish(d, mean, outer_sum(dev, run_sum, n - 1), outer_sum(d, run_sum, n), new, n)

def o_mean_in_frame(car, new):  # differences and their mean in the frame; deviations turned (the offset never turned)
    n = len(car); A = axes_rsw(new)
    raw = [[x[i] - new[i] for i in range(6)] for x in car]
    d = [turn6(A, x) for x in raw]
    mraw = [run_sum([x[i] for x in raw]) / n for i in range(6)]
    mean = turn6(A, mraw)
    dev = [turn6(A, [x[i] - mraw[i] for i in range(6)]) for x in raw]
    return finish(d, mean, outer_sum(dev, run_sum, n - 1), outer_sum(d, run_sum, n), new, n)

def o_frame_first(car, new):  # both matrices formed in the frame, then J C J^T
    n = len(car); A = axes_rsw(new)
    raw = [[x[i] - new[i] for i in range(6)] for x in car]
    d = [turn6(A, x) for x in raw]
    mraw, covf, zerof = central(raw, n)
    J = [[0.0] * 6 for _ in range(6)]
    for i in range(3):
        for j in range(3):
            J[i][j] = A[i][j]; J[i + 3][j + 3] = A[i][j]
    def tr(C):
        half = [[run_sum([J[i][k] * C[6 * k + j] for k in range(6)]) for j in range(6)] for i in range(6)]
        out = [0.0] * 36
        for i in range(6):
            for j in range(i, 6):
                c = run_sum([half[i][k] * J[j][k] for k in range(6)])
                out[6 * i + j] = c; out[6 * j + i] = c
        return out
    return finish(d, turn6(A, mraw), tr(covf), tr(zerof), new, n)

def o_both_triangles_scaled(car, new):  # each deviation divided by sqrt(n - 1) first, both triangles, averaged
    n = len(car); d = diffs_sub_turn(car, new)
    mean = [run_sum([x[i] for x in d]) / n for i in range(6)]
    q = math.sqrt(n - 1)
    dev = [[(x[i] - mean[i]) / q for i in range(6)] for x in d]
    full = [[run_sum([v[i] * v[j] for v in (dev if i <= j else dev[::-1])]) for j in range(6)] for i in range(6)]
    cov = [0.0] * 36
    for i in range(6):
        for j in range(6):
            cov[6 * i + j] = 0.5 * (full[i][j] + full[j][i])
    return finish(d, mean, cov, outer_sum(d, run_sum, n), new, n)

ORDERS = dict(base=o_base, pairwise=o_pairwise, reversed=o_reversed, fsum=o_fsum, direct_axes=o_direct_axes,
              welford=o_welford, pair_differences=o_pair_differences, both_triangles_scaled=o_both_triangles_scaled,
              mean_in_frame=o_mean_in_frame, mean_of_states=o_mean_of_states, frame_first=o_frame_first,
              turn_then_subtract=o_turn_then_subtract, raw_moment=o_raw_moment, raw_from_zero=o_raw_from_zero)

# ---------- 50 digits
def mcross(a, b):
    return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]

def mnorm(a):
    return mp.sqrt(a[0] ** 2 + a[1] ** 2 + a[2] ** 2)

def munit(a):
    n = mnorm(a); return [x / n for x in a]

def exact(car, new):
    n = len(car)
    N = [mpf(x) for x in new]
    w = munit(mcross(N[:3], N[3:])); s = munit(mcross(w, N[:3])); r = mcross(s, w)
    A = [r, s, w]
    def t6(x):
        return [sum(A[i][k] * x[k] for k in range(3)) for i in range(3)] + [sum(A[i][k] * x[3 + k] for k in range(3)) for i in range(3)]
    d = [t6([mpf(x[i]) - N[i] for i in range(6)]) for x in car]
    mean = [sum(x[i] for x in d) / n for i in range(6)]
    dev = [[x[i] - mean[i] for i in range(6)] for x in d]
    cov = [sum(v[i] * v[j] for v in dev) / (n - 1) for i in range(6) for j in range(6)]
    zero = [sum(v[i] * v[j] for v in d) / n for i in range(6) for j in range(6)]
    size = max(mnorm(x[:3]) for x in d) / mnorm(N[:3])
    return dict(differences=d, mean=mean, covariance=cov, aboutZero=zero, size=size,
                sigmas=[mp.sqrt(cov[7 * i]) for i in range(6)], zeroSigmas=[mp.sqrt(zero[7 * i]) for i in range(6)])

def block(C, R):
    worst = mpf(0)
    for bi in (0, 3):
        for bj in (0, 3):
            idx = [6 * (bi + i) + bj + j for i in range(3) for j in range(3)]
            worst = max(worst, max(abs(mpf(C[k]) - R[k]) for k in idx) / max(abs(R[k]) for k in idx))
    return worst

MEASURES = ['sigma', 'block', 'zeroSigma', 'zeroBlock', 'mean', 'size', 'diff']
BOUNDS = dict(sigma=1e-11, block=1e-11, zeroSigma=1e-12, zeroBlock=1e-13, mean=5e-11, size=1e-13, diff=1e-13)

def measures(got, ref, n):
    m = {}
    m['sigma'] = max((abs(mpf(got['sigmas'][i]) / ref['sigmas'][i] - 1) if got['sigmas'][i] == got['sigmas'][i] else mpf(1)) for i in range(6))
    m['block'] = block(got['covariance'], ref['covariance'])
    m['zeroSigma'] = max(abs(mpf(got['zeroSigmas'][i]) / ref['zeroSigmas'][i] - 1) for i in range(6))
    m['zeroBlock'] = block(got['aboutZero'], ref['aboutZero'])
    m['mean'] = max(abs(mpf(got['mean'][i]) - ref['mean'][i]) / ref['sigmas'][i] for i in range(6))
    m['size'] = abs(mpf(got['size']) / ref['size'] - 1)
    worst = mpf(0)
    for g, r in zip(got['differences'], ref['differences']):  # all counts measured here (the fixture stores 5 or fewer)
        for h in (0, 3):
            ln = mnorm(r[h:h + 3])
            worst = max(worst, max(abs(mpf(g[h + i]) - r[h + i]) for i in range(3)) / ln)
    m['diff'] = worst
    return {k: float(v) for k, v in m.items()}

def make_case(rng, new, count, ratio):
    A = np.array(axes_rsw(new))
    offset = L @ rng.standard_normal(6)
    car = []
    for _ in range(count):
        e = L @ rng.standard_normal(6) / ratio - offset
        car.append([float(v) for v in (np.array(new) + np.concatenate([A.T @ e[:3], A.T @ e[3:]]))])
    return car

CASES = [(c, 1) for c in (2, 3, 5, 14, 60)] + [(c, 100) for c in (3, 5, 14, 60)]

def main(seeds, extra2=False):
    worst = {o: {} for o in ORDERS}       # [order][(ratio, measure)] = (value, where)
    percount = {o: {} for o in ORDERS}
    smallwhere = []
    small = []                             # the generator's 1e-3 sigma self-check, per seed
    selfcheck = {s: {m: 0.0 for m in MEASURES} for s in seeds}
    cases = CASES + ([(2, 100)] if extra2 else [])
    for seed in seeds:
        rng = np.random.default_rng(seed)
        bad = 0
        for orbit, new in ORBITS.items():
            for count, ratio in cases:
                car = make_case(rng, new, count, ratio)
                ref = exact(car, new)
                rl = '100x2' if (count == 2 and ratio == 100) else ratio
                in54 = rl != '100x2'
                for kind in ('sigmas', 'zeroSigmas'):
                    for h in (0, 3):
                        s3 = [ref[kind][h + i] for i in range(3)]
                        if in54 and min(s3) < mpf('1e-3') * max(s3):
                            bad += 1; smallwhere.append(f'{orbit} n={count} r={ratio} {kind}[{h}] {float(min(s3)/max(s3)):.1e}')
                for name, f in ORDERS.items():
                    m = measures(f(car, new), ref, count)
                    for k, v in m.items():
                        key = (rl, k)
                        if v > worst[name].get(key, (-1,))[0]: worst[name][key] = (v, f'{orbit} n={count} seed={seed}')
                        if k == 'sigma':
                            kk = (rl, count)
                            percount[name][kk] = max(percount[name].get(kk, 0.0), v)
                    if name == 'base' and not (count == 2 and ratio == 100):
                        for k, v in m.items(): selfcheck[seed][k] = max(selfcheck[seed][k], v)
        small.append((seed, bad, smallwhere)); smallwhere = []
    return worst, percount, small, selfcheck


def one(seed):
    return main([seed], extra2=True)

if __name__ == '__main__':
    from multiprocessing import Pool
    nseeds = int(sys.argv[1]) if len(sys.argv) > 1 else 20
    seeds = list(range(1, nseeds + 1))
    with Pool(4) as pool: res = pool.map(one, seeds)
    worst = {o: {} for o in ORDERS}; percount = {o: {} for o in ORDERS}; small = []; selfcheck = {}
    perseed = []
    for w, p, sm, sc in res:
        perseed.append({o: {m: max(w[o][(1, m)][0], w[o][(100, m)][0]) for m in MEASURES} for o in ORDERS})
        small += sm; selfcheck.update(sc)
        for o in ORDERS:
            for k, v in w[o].items():
                if v[0] > worst[o].get(k, (-1,))[0]: worst[o][k] = v
            for k, v in p[o].items(): percount[o][k] = max(percount[o].get(k, 0.0), v)
    out = {'seeds': seeds, 'worst': {o: {f'{r}:{k}': v for (r, k), v in d.items()} for o, d in worst.items()},
           'percount': {o: {f'{r}:{c}': v for (r, c), v in d.items()} for o, d in percount.items()},
           'small': small, 'selfcheck': selfcheck}
    json.dump(out, open('/home/claude/p3/e6-reader/h1-out.json', 'w'), indent=1)
    print('order'.ljust(30), ' '.join(f'{m:>10}' for m in MEASURES))
    print('bound'.ljust(30), ' '.join(f'{BOUNDS[m]:10.1e}' for m in MEASURES))
    for o in ORDERS:
        for ratio in (1, 100, '100x2'):
            print(f'{o} r{ratio}'.ljust(30), ' '.join(f'{worst[o][(ratio, m)][0]:10.1e}' for m in MEASURES), ' sigma at', worst[o][(ratio, 'sigma')][1])
    print()
    print('the 54 (ratio 1 and 100 together), worst per order, and bounds met')
    for o in ORDERS:
        w54 = {m: max(worst[o][(1, m)][0], worst[o][(100, m)][0]) for m in MEASURES}
        print(o.ljust(30), ' '.join(f'{w54[m]:10.1e}' for m in MEASURES), ' fails: ' + (','.join(m for m in MEASURES if w54[m] > BOUNDS[m]) or 'none'))
    print()
    print('sigma about the mean, per ratio:count')
    for o in ORDERS:
        print(o.ljust(22), ' '.join(f'{r}:{c}={v:.1e}' for (r, c), v in sorted(percount[o].items(), key=str)))
    print()
    print('seeds with a sigma under 1e-3 of the largest of its half, in the 54:')
    for s_ in small:
        if s_[1]: print(' ', s_)
    print('self-check (base order, the 54) per seed against a quarter of the bound:')
    nfail = 0
    for s_ in seeds:
        fails = [m for m in MEASURES if selfcheck[s_][m] > BOUNDS[m] / 4]
        nfail += bool(fails)
        print(s_, ' '.join(f'{selfcheck[s_][m]:.1e}' for m in MEASURES), 'FAILS ' + ','.join(fails) if fails else 'ok')
    print('seeds failing the quarter self-check:', nfail, 'of', len(seeds))

    print()
    print('per seed, the 54: seeds (of %d) on which the order is OUTSIDE at least one bound, and its least/median/most worst sigma' % len(seeds))
    for o in ORDERS:
        out_ = sum(any(ps[o][m] > BOUNDS[m] for m in MEASURES) for ps in perseed)
        sg = sorted(ps[o]['sigma'] for ps in perseed); mn = sorted(ps[o]['mean'] for ps in perseed)
        print(o.ljust(24), f'outside on {out_:2d}; sigma {sg[0]:.1e} {sg[len(sg)//2]:.1e} {sg[-1]:.1e}; mean {mn[0]:.1e} {mn[len(mn)//2]:.1e} {mn[-1]:.1e}')
    print('seeds with any sigma under 1e-3 of its half:', sum(1 for s_ in small if s_[1]), 'of', len(seeds))
    by = {}
    for s_ in small:
        for wh in s_[2]:
            k = ' '.join(wh.split()[1:3]) + ' ' + wh.split()[3].split('[')[0]
            by[k] = by.get(k, 0) + 1
    print(by)
