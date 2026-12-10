"""Claim 6: "for e = 0 yaMatrix equals cwMatrix(sqrt(mu / a^3), dt) to rounding", target built from a state in doubles.
Form A (time in 1/n, floor 1) of yaMatrix - cwMatrix, both in doubles (JavaScript on the base); and the same difference
in many digits at the same doubles (what is really there: the rounded state is not exactly circular)."""
import json, os
from collections import defaultdict
from mpmath import mp, mpf
import relmp as R
from c3_measure import formA
OUT = os.environ['P3_OUT']
cases = json.load(open(os.path.join(OUT, 'c3_cases.json')))['ya']; ref = json.load(open(os.path.join(OUT, 'c3_ref.json')))['ya']
node = json.load(open(os.path.join(OUT, 'c6_node.json')))
g = defaultdict(lambda: defaultdict(float)); ecc = defaultdict(float)
for nd in node:
    c = cases[nd['i']]; r = ref[nd['i']]
    n = mpf(r['n'])
    cwd = [mpf(x) for x in nd['cw']]
    d_dbl = max(formA(nd['ya'], cwd, n, True))
    # many digits: the proved closed forms at the same doubles
    yam = [mpf(x) for x in r['M']]
    cwm = R.cw(n, mpf(c['dt'])); cwm = [cwm[i][j] for i in range(6) for j in range(6)]
    with mp.workdps(40):
        d_true = max(formA(yam, cwm, n, True))
    r0 = [mpf(x) for x in c['rv'][:3]]; v0 = [mpf(x) for x in c['rv'][3:]]
    h = R.norm(R.cross(r0, v0)); mu = mpf(c['mu']); p = h*h/mu
    e = mp.sqrt((p/R.norm(r0)-1)**2 + (R.dot(r0, v0)*h/(mu*R.norm(r0)))**2)
    ecc[c['e']] = max(ecc[c['e']], float(e))
    k = (c['e'], c['ndt'])
    g[k]['dbl'] = max(g[k]['dbl'], d_dbl); g[k]['true'] = max(g[k]['true'], float(d_true))
    g[(c['e'], 'all')]['dbl'] = max(g[(c['e'], 'all')]['dbl'], d_dbl); g[(c['e'], 'all')]['true'] = max(g[(c['e'], 'all')]['true'], float(d_true))
    g[(c['e'], 'all')]['ratio'] = max(g[(c['e'], 'all')]['ratio'], float(d_true/e))
print('nominal e | largest e of the rounded states | n dt | yaMatrix - cwMatrix in doubles (Form A) | the same difference in many digits at the same doubles; worst over 4 orbits x 5 start points')
for k in sorted(g, key=lambda k: (float(k[0]), k[1] == 'all', k[1] if k[1] != 'all' else 0)):
    print(f'{k[0]} | {ecc[k[0]]:.2e} | {k[1]} | {g[k]["dbl"]:.2e} | {g[k]["true"]:.2e}' + (f' | largest (true difference) / e = {g[k]["ratio"]:.1f}' if k[1] == 'all' else ''))
