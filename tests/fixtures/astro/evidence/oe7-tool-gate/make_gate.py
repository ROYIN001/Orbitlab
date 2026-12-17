"""OE-7 Task 4's gate, made before the module exists: typed first covariances on states and figures of this session's
own draws, against this session's own coding of the brief's six columns in 50 digits, and Kepler flights of whole
revolutions with their transition matrices in 50 digits.
   python make_gate.py        -> e7-gate.json, raw/make_gate.txt
Kinds of typed figures: 'ordinary' (three sigmas within a factor of 100 of each other, a growth of 0 to 5,000 m a
day), 'thin' (radial and cross-track about 10 km, along-track about 1 m, growth 0) and 'long' (about 1 mm radial and
cross-track, about 100 km along-track, growth about 10 km a day): the kinds of row Y1, on other figures."""
import sys, json, math, numpy as np
sys.path.insert(0, '../oe7-tool-precheck')
from mpmath import mp, mpf, sqrt, pi
mp.dps = 50
# exact.py runs its own measurement at import; take only its functions
src = open('../oe7-tool-precheck/exact.py').read().split('\nREm = ')[0]
ns = {}; exec(compile(src, 'exact-functions', 'exec'), ns)
columns, first, state_of, kepler, phi, axes, GM, J2, RE = (ns[k] for k in ('columns', 'first', 'state_of', 'kepler', 'phi', 'axes', 'GM', 'J2', 'RE'))
SEED = 2026121709
rng = np.random.default_rng(SEED)
fl = float

def orbit():
    rp = RE + 10.0 ** rng.uniform(math.log10(200e3), math.log10(36000e3))
    e = float(rng.choice([rng.uniform(0, 0.01), rng.uniform(0.01, 0.2), rng.uniform(0.2, 0.78)]))
    a = rp / (1 - e)
    if a * (1 + e) > 2.0e8: e = float(rng.uniform(0, 0.1)); a = rp / (1 - e)
    return a, e, float(rng.uniform(0.02, math.pi - 0.02)), float(rng.uniform(0, 2 * math.pi)), float(rng.uniform(0, 2 * math.pi)), float(rng.uniform(0, 2 * math.pi))

def figures(kind):
    if kind == 'ordinary':
        base = 10.0 ** rng.uniform(0, 2); s = [base * 10.0 ** rng.uniform(0, 2) for _ in range(3)]
        g = 0.0 if rng.uniform() < 0.2 else 10.0 ** rng.uniform(-1, math.log10(5000))
        return [float(f'{x:.6g}') for x in s] + [float(f'{g:.6g}')]
    if kind == 'thin':
        return [float(f'{10.0 ** rng.uniform(3.7, 4.3):.6g}'), float(f'{10.0 ** rng.uniform(-0.3, 0.3):.6g}'), float(f'{10.0 ** rng.uniform(3.7, 4.3):.6g}'), 0.0]
    return [float(f'{10.0 ** rng.uniform(-3.3, -2.7):.6g}'), float(f'{10.0 ** rng.uniform(4.7, 5.3):.6g}'), float(f'{10.0 ** rng.uniform(-3.3, -2.7):.6g}'), float(f'{10.0 ** rng.uniform(3.7, 4.3):.6g}')]

cases, flights, dry = [], [], {'ordinary': 0.0, 'thin': 0.0, 'long': 0.0}
dry_closed = {'ordinary': 0.0, 'thin': 0.0}; exact_closed = 0.0
kinds = ['ordinary'] * 96 + ['thin'] * 12 + ['long'] * 12
for index, kind in enumerate(kinds):
    el = orbit(); r, v = state_of(*el)
    rd, vd = [fl(x) for x in r], [fl(x) for x in v]; r, v = [mpf(x) for x in rd], [mpf(x) for x in vd]
    typed = figures(kind); oblate = bool(index % 2)
    Pm, info = first(mpf, *typed, r, v, oblate); Pd, _ = first(float, *typed, rd, vd, oblate)
    worst = 0.0
    for i in range(6):
        for j in range(6):
            s = sqrt(Pm[i][i] * Pm[j][j])
            if s > 0: worst = max(worst, fl(abs(Pd[i][j] - Pm[i][j]) / s))
    dry[kind] = max(dry[kind], worst)
    cases.append(dict(kind=kind, elements=list(el), state=rd + vd, typed=typed, oblate=oblate, covariance=[fl(Pm[i][j]) for i in range(6) for j in range(6)]))
    # flights: every fourth ordinary case and every third thin one, the central field, one revolution and a day's
    if (kind == 'ordinary' and index % 4 == 0) or (kind == 'thin' and index % 3 == 0):
        Pm0, info = first(mpf, *typed, r, v, False); Pd0, _ = first(float, *typed, rd, vd, False)
        a = info['a']; n = info['n']; T = 2 * pi / n; A0 = axes(r, v)
        for k in sorted({1, max(2, round(86400 / fl(T)))}):
            PHI = phi(r, v, k * T); end = kepler(r, v, k * T); A1 = axes(*end)
            G = mpf(typed[3]) * k * T / 86400; na = n * a
            want = [sqrt(mpf(typed[0]) ** 2 + (G * info['vr'] / na) ** 2), sqrt(mpf(typed[1]) ** 2 + (G * info['vs'] / na) ** 2), mpf(typed[2])]
            PSI = A1 * PHI * A0.T; C = PSI * mp.matrix(Pm0) * PSI.T
            exact_closed = max(exact_closed, fl(max(abs(sqrt(C[i, i]) / want[i] - 1) for i in range(3))))
            Pn = np.array(Pd0); PHn = np.array([[fl(x) for x in row] for row in PHI.tolist()])
            A1n = np.array([[fl(x) for x in row] for row in A1.tolist()]); A0n = np.array([[fl(x) for x in row] for row in A0.tolist()])
            PSn = A1n @ PHn @ A0n.T; Cn = PSn @ Pn @ PSn.T
            off = max(abs(math.sqrt(Cn[i, i]) / fl(want[i]) - 1) for i in range(3))
            dry_closed[kind] = max(dry_closed[kind], off)
            flights.append(dict(case=index, kind=kind, revolutions=int(k), seconds=fl(k * T), end=[fl(x) for x in end[0] + end[1]],
                                matrix=[fl(PHI[i, j]) for i in range(6) for j in range(6)], closed=[fl(x) for x in want]))
    print(f'{index} {kind} e {el[1]:.4f} a {el[0] / 1e3:.0f} km typed {typed} oblate {oblate}: doubles against 50 digits {worst:.2e}', flush=True)
json.dump(dict(meta=dict(seed=SEED, digits=50, made='2026-12-17, before the module'), field=dict(gm=GM, radius=RE, j2=J2), cases=cases, flights=flights),
          open('e7-gate.json', 'w'), separators=(',', ':'))
print('cases', len(cases), 'flights', len(flights))
print('dry, this session\'s doubles against 50 digits, entry measure, by kind:', {k: f'{v:.2e}' for k, v in dry.items()})
print('closed form at whole revolutions: in 50 digits', f'{exact_closed:.2e}', '; doubles\' covariance and the matrix in doubles, by kind:', {k: f'{v:.2e}' for k, v in dry_closed.items()})
