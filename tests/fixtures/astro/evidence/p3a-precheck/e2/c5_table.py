"""Claim 5: what the linear models leave out (metres), from many digits, and how the same number comes out in doubles
(JavaScript on the product's base): the noise of relativeKepler in doubles against the size of what is to be shown."""
import json, os, statistics
from collections import defaultdict
from mpmath import mp, mpf
mp.dps = 50
OUT = os.environ['P3_OUT']
cases = json.load(open(os.path.join(OUT, 'c5_cases.json'))); ref = json.load(open(os.path.join(OUT, 'c5_ref.json'))); node = json.load(open(os.path.join(OUT, 'c5_node.json')))
def d3(a, b, k=0): return mp.sqrt(sum((mpf(a[k+i])-mpf(b[k+i]))**2 for i in range(3)))
def n3(a, k=0): return mp.sqrt(sum(mpf(a[k+i])**2 for i in range(3)))
f = lambda x: f'{float(x):.2e}'
print('TABLE (position, metres).  size: |relative position| at the end (exact).  L_ecc: |eccentric matrix applied - exact|.')
print('L_cw: |Clohessy-Wiltshire with n = mean motion applied - exact| (for e = 0 the two matrices are the same).')
print('doubles: shown = the same difference L_ecc computed in doubles; noise = |relativeKepler in doubles - exact|;')
print('target | e | start anomaly | relative state | revolutions | size m | L_ecc m | L_cw m | shown in doubles m | noise of relativeKepler m | |shown - L_ecc| / L_ecc')
worst_noise = defaultdict(float); bad = []
for c, r, nd in zip(cases['table'], ref['table'], node['table']):
    L = d3(r['ya'], r['exact']); Lc = d3(r['cw'], r['exact']); size = n3(r['exact'])
    shown = d3(nd['ya'], nd['relK']); noise = d3(nd['relK'], r['exact'])
    relerr = abs(shown-L)/L
    worst_noise[(c['target'], c['e'], c['rev'])] = max(worst_noise[(c['target'], c['e'], c['rev'])], float(noise))
    print(f'{c["target"]} | {c["e"]} | {c["nu"]} | {c["rel_name"]} | {c["rev"]} | {f(size)} | {f(L)} | {f(Lc)} | {f(shown)} | {f(noise)} | {f(relerr)}')
    bad.append((float(relerr), float(L), float(noise), c))
print()
print('rows of the table where the doubles\' value is off by more than 10 %:', sum(1 for b in bad if b[0] > 0.1), 'of', len(bad))
for b in sorted(bad, key=lambda x: -x[0]):
    if b[0] > 0.1:
        c = b[3]; print(f'   {c["target"]}, e {c["e"]}, start {c["nu"]} deg, {c["rel_name"]}, {c["rev"]} rev: L_ecc {b[1]:.2e} m, noise {b[2]:.2e} m, off by {b[0]:.2f} of itself')
print('largest L_ecc among rows off by more than 10 %:', max([b[1] for b in bad if b[0] > 0.1], default=0))
print('smallest L_ecc among rows good to 1 %:', min(b[1] for b in bad if b[0] <= 0.01))
print('rows off by more than 1 %:', sum(1 for b in bad if b[0] > 0.01), '; their largest L_ecc:', max([b[1] for b in bad if b[0] > 0.01], default=0))
for b in sorted(bad, key=lambda x: -x[0])[:8]:
    c = b[3]; print(f'   {c["target"]}, e {c["e"]}, start {c["nu"]} deg, {c["rel_name"]}, {c["rev"]} rev: L_ecc {b[1]:.2e} m, noise {b[2]:.2e} m, shown value off by {b[0]:.3f} of itself')
print('largest noise in the table, by duration:', {rv: f'{max(b[2] for b in bad if b[3]["rev"] == rv):.2e}' for rv in (0.25, 1, 5)})
print('largest noise in the table, by target and e:', {k: f'{max(b[2] for b in bad if (b[3]["target"], b[3]["e"]) == k):.2e}' for k in sorted(set((b[3]["target"], b[3]["e"]) for b in bad))})
print()
print('NOISE SAMPLE: |relativeKepler in doubles - exact| (m), 200 random directions each; and L_ecc of the same cases')
print('target | e | separation m | revolutions | noise: median | 95 % | largest | L_ecc: smallest | median | largest | cases where noise > 10 % of L_ecc | largest noise / L_ecc | noise in the rate, largest (m/s)')
g = defaultdict(list)
for c, r, nd in zip(cases['noise'], ref['noise'], node['noise']):
    g[(c['target'], c['e'], c['sep'], c['rev'])].append((float(d3(nd['relK'], r['exact'])), float(d3(r['ya'], r['exact'])), float(d3(nd['relK'], r['exact'], 3))))
for k, v in g.items():
    nz = sorted(x[0] for x in v); L = sorted(x[1] for x in v)
    print(f'{k[0]} | {k[1]} | {k[2]:g} | {k[3]} | {statistics.median(nz):.2e} | {nz[int(0.95*len(nz))]:.2e} | {nz[-1]:.2e} | {L[0]:.2e} | {statistics.median(L):.2e} | {L[-1]:.2e} | {sum(1 for x in v if x[0] > 0.1*x[1])} of {len(v)} | {max(x[0]/x[1] for x in v):.2e} | {max(x[2] for x in v):.2e}')
