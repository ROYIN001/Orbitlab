"""OE-7 Task 3, the gate's cases, made before either module exists. Nothing here is in a fixture.
A. `scatterOf`: the eight seeded states of Task 1's gate (../oe7-e3-gate/e3-gate-states.json) as the newest state;
   carried states are the newest plus, in its axes, a draw of a scatter less a common offset. The scatter here is not the
   fixture's: sigmas 35, 2,400, 110 m and 2.6, 0.04, 0.12 m/s with correlations -0.93 (along-track position, radial
   velocity), -0.90 (radial position, along-track velocity) and +0.25 (radial, cross-track). Counts 2, 3, 4, 7, 20, 100
   with the offset one scatter, and 3, 4, 7, 20, 100 with it 30 and 100 scatters; two seeds. Expected at 50 digits.
B. `historyOf`: synthetic histories made by the reference pre-check's own maker (tle_history.make_history: Newton on
   SGP4, written as two-line text) on element sets the fixture does not use, of other counts and spans; expected from the
   sgp4 package 2.27 on the text (the time from the two parts of each epoch), 50 digits, for every set and for a window.
    STATES=<e3-gate-states.json> REPO=<work tree> P3_OUT=<scratch dir> python make_gate.py     writes e6-gate.json"""
import json, os, sys
import numpy as np
from mpmath import mp, mpf, sqrt
mp.dps = 50
REPO = os.environ['REPO']; sys.path.insert(0, os.path.join(REPO, 'tests/fixtures/astro/evidence/3b-reference'))
SEED = 61700
def mp_axes(y):
    r = [mpf(float(x)) for x in y[:3]]; v = [mpf(float(x)) for x in y[3:]]; n = lambda a: sqrt(sum(x * x for x in a)); cr = lambda a, b: [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
    R = [x / n(r) for x in r]; h = cr(r, v); W = [x / n(h) for x in h]; return [R, cr(W, R), W]
def exact(Y, y0):
    A = mp_axes(y0); n = len(Y); D = []
    for y in Y:
        d = [mpf(float(a)) - mpf(float(b)) for a, b in zip(y, y0)]
        D.append([sum(A[i][k] * d[k] for k in range(3)) for i in range(3)] + [sum(A[i][k] * d[3 + k] for k in range(3)) for i in range(3)])
    m = [sum(d[i] for d in D) / n for i in range(6)]
    C = [[sum((d[i] - m[i]) * (d[j] - m[j]) for d in D) / (n - 1) for j in range(6)] for i in range(6)] if n > 1 else None
    Z = [[sum(d[i] * d[j] for d in D) / n for j in range(6)] for i in range(6)]
    size = max(sqrt(sum(d[i] ** 2 for i in range(3))) for d in D) / sqrt(sum(mpf(float(x)) ** 2 for x in y0[:3]))
    f = lambda x: float(x)
    return dict(differences=[[f(x) for x in d] for d in D], mean=[f(x) for x in m], covariance=None if C is None else [f(C[i][j]) for i in range(6) for j in range(6)],
                sigmas=None if C is None else [f(sqrt(C[i][i])) for i in range(6)], aboutZero=[f(Z[i][j]) for i in range(6) for j in range(6)], zeroSigmas=[f(sqrt(Z[i][i])) for i in range(6)], size=f(size))
def np_axes(y):
    r, v = y[:3], y[3:]; R = r / np.linalg.norm(r); W = np.cross(r, v); W /= np.linalg.norm(W); return np.array([R, np.cross(W, R), W])
S = np.array([35.0, 2400.0, 110.0, 2.6, 0.04, 0.12]); K = np.eye(6); K[1, 3] = K[3, 1] = -0.93; K[0, 4] = K[4, 0] = -0.90; K[0, 2] = K[2, 0] = 0.25
P = K * np.outer(S, S); L = np.linalg.cholesky(P)
out = dict(meta=dict(seed=SEED, made='before the modules'), scatter=[], history=[])
states = json.load(open(os.environ['STATES']))['cases']
for ci, c in enumerate(states):
    y0 = np.array(c['r0'] + c['v0']); J = np.kron(np.eye(2), np_axes(y0))
    for ratio in (1, 30, 100):
        for n in ((2, 3, 4, 7, 20, 100) if ratio == 1 else (3, 4, 7, 20, 100)):
            for s in range(2):
                rng = np.random.default_rng([SEED, ci, ratio, n, s]); off = L @ rng.normal(size=6)
                Y = np.array([y0 + J.T @ (L @ rng.normal(size=6) / ratio - off) for _ in range(n)])
                e = exact(Y, y0); out['scatter'].append(dict(state=c['name'], ratio=ratio, count=n, seed=s, newest=y0.tolist(), carried=Y.tolist(), **e))
print('scatter cases:', len(out['scatter']), flush=True)
import tle_history as T
from sgp4.api import Satrec, WGS72
ver = open(os.path.join(REPO, 'tests/fixtures/sgp4/SGP4-VER.TLE')).read().splitlines()
def after(tag):
    k = next(i for i, l in enumerate(ver) if l.startswith('#') and tag in l)
    while not ver[k].startswith('1 '): k += 1
    return ver[k][:69], ver[k + 1][:69]
for hi, (tag, n, span, window) in enumerate([('DELTA 1 DEB', 9, 10.0, 4.0), ('MOLNIYA 2-14', 6, 20.0, 9.0), ('ITALSAT 2', 20, 30.0, 12.0), ('SL-12 DEB', 3, 5.0, 2.5), ('COSMOS 1024 DEB', 12, 14.0, 6.0), ('AMC-4', 5, 8.0, 3.0)]):
    try:
        lines, draws, x_true = T.make_history(after(tag), n, np.random.default_rng([SEED, 900 + hi]), span_days=span)
    except Exception as x:
        print(f'{tag}: not made ({type(x).__name__}: {x})', flush=True); continue
    recs = [Satrec.twoline2rv(a, b, WGS72) for a, b in lines]; N = recs[-1]; Y = []; ages = []
    for rec in recs:
        e, r, v = rec.sgp4(N.jdsatepoch, N.jdsatepochF); assert e == 0
        Y.append([x * 1e3 for x in r] + [x * 1e3 for x in v]); ages.append((N.jdsatepoch - rec.jdsatepoch) + (N.jdsatepochF - rec.jdsatepochF))
    Y = np.array(Y); wk = [k for k in range(n) if ages[k] <= window]
    h = dict(name=tag, lines=[list(x) for x in lines], states=Y.tolist(), ages=ages[:-1], window=window, all=exact(Y[:-1], Y[-1]), inWindow=dict(indices=wk, **exact(Y[wk], Y[-1])) if wk else None)
    for k in ('all', 'inWindow'):
        if h[k]: h[k].pop('differences')
    dsig = np.std(np.array(draws[:-1]), axis=0, ddof=1)
    print(f"{tag}: {n} earlier sets over {span} d, method {N.method!r}; sigmas about the mean over the draws' own: {' '.join(f'{a / b:.3f}' for a, b in zip(h['all']['sigmas'], dsig))}; in the window of {window} d: {len(wk)} sets", flush=True)
    out['history'].append(h)
json.dump(out, open('e6-gate.json', 'w'))
print('written: e6-gate.json,', os.path.getsize('e6-gate.json'), 'bytes')
