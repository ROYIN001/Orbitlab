"""Claim 5, the table in the shape a plan can print: one row per (target, e, relative state), columns = a quarter, one and
five revolutions.  Many digits.  L_ecc = |eccentric matrix applied - exact two-body|, L_cw = the same for Clohessy-Wiltshire
with n = the mean motion; position, metres.  Last column: how far the doubles' L_ecc is from the true one, worst of the three."""
import json, os
from collections import defaultdict
from mpmath import mp, mpf
mp.dps = 50
OUT = os.environ['P3_OUT']
cases = json.load(open(os.path.join(OUT, 'c5_cases.json')))['table']; ref = json.load(open(os.path.join(OUT, 'c5_ref.json')))['table']; node = json.load(open(os.path.join(OUT, 'c5_node.json')))['table']
def d3(a, b): return mp.sqrt(sum((mpf(a[i])-mpf(b[i]))**2 for i in range(3)))
rows = defaultdict(dict)
for c, r, nd in zip(cases, ref, node):
    L = d3(r['ya'], r['exact']); Lc = d3(r['cw'], r['exact']); sh = d3(nd['ya'], nd['relK'])
    rows[(c['nu'], c['target'], c['e'], c['rel_name'])][c['rev']] = (float(L), float(Lc), float(abs(sh-L)/L))
g = lambda x: f'{x:.2g}'
for nu in (0, 135):
    print(f'start anomaly {nu} deg (for e = 0: the start point)')
    print('target | e | relative state at the start | L_ecc 1/4 rev | 1 rev | 5 rev | L_cw 1/4 rev | 1 rev | 5 rev | doubles off by (fraction of L_ecc)')
    for k, v in rows.items():
        if k[0] != nu: continue
        cwcols = ' | '.join(g(v[rv][1]) for rv in (0.25, 1, 5)) if k[2] != '0' else 'same | same | same'
        print(f'{k[1]} | {k[2]} | {k[3]} | ' + ' | '.join(g(v[rv][0]) for rv in (0.25, 1, 5)) + ' | ' + cwcols + f' | {max(v[rv][2] for rv in (0.25, 1, 5)):.0e}')
    print()
