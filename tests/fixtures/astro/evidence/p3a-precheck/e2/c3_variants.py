"""Claim 3, the wrong variants: each run in doubles over the whole grid and held to the proposed bounds.
Form A (proposed): time in 1/n, per block |M - ref| over max(1, the block's largest |ref|), worst of the four blocks.
Form B: the matrix applied to the two fixed full states, |d pos| / |pos| and |d vel| / |vel|, the worse of the two."""
import json, os, math
from collections import defaultdict
from mpmath import mp, mpf
import reld
from c3_measure import formA, formB
OUT = os.environ['P3_OUT']
MU_E = 3.986004415e14
BOUND_CW = 1e-13
def bound_ya(e): return 5e-10 if e == '0.9' else 1e-11
cases = json.load(open(os.path.join(OUT, 'c3_cases.json'))); ref = json.load(open(os.path.join(OUT, 'c3_ref.json')))
def summary(title, rows):
    """rows: (applies, A, B, bound, label)"""
    ap = [r for r in rows if r[0]]
    ca = [r for r in ap if r[1] > r[3]]; cb = [r for r in ap if r[2] > r[3]]
    missA = sorted(set(r[4] for r in ap if not r[1] > r[3]))
    print(f'{title} | cases where the variant differs in principle: {len(ap)} | caught by A: {len(ca)} | caught by B: {len(cb)} | A: smallest {min(r[1] for r in ap):.1e}, largest {max(r[1] for r in ap):.1e} | B: smallest {min(r[2] for r in ap):.1e}, largest {max(r[2] for r in ap):.1e}')
    if missA and not title.startswith('correct'): print('    not caught by A at:', '; '.join(missA[:12]), '...' if len(missA) > 12 else '')
    return len(ca), len(ap)

print('=== cwMatrix (48 cases, bound %.0e in both forms)' % BOUND_CW)
res = defaultdict(list)
for c, r in zip(cases['cw'], ref['cw']):
    R = [mpf(x) for x in r['M']]; n = mpf(c['n'])
    M = reld.cw_matrix(c['n'], c['dt'])
    lab = f'n dt {c["ndt"]:g} ({c["family"]})'
    def add(name, V, applies=True):
        res[name].append((applies, max(formA(V, R, n, True)), max(formB(V, R)[2:]), BOUND_CW, lab))
    add('correct (literal 1 - c)', M)
    add('correct (half-angle 1 - c)', reld.cw_matrix(c['n'], c['dt'], 'half'))
    add('1a Coriolis sign: the two 2s entries flipped', reld.v_coriolis(M))
    add('1b Coriolis sign: frame turning the other way (every radial/along coupling flipped)', reld.v_mirror(M))
    add('2 rates as the inertial difference (no omega x rho)', reld.v_inertial(M, c['n'], c['n']))
    add('3 radial and along-track swapped', reld.v_swap(M))
    add('5 mu ignored (n from the Earth value)', reld.cw_matrix(math.sqrt(MU_E/c['a']**3), c['dt']), c['mu'] != MU_E)
for name, rows in res.items(): summary(name, rows)

print()
print('=== eccentric matrix (1650 cases; bound 1e-11 for e <= 0.728312, 5e-10 for e = 0.9, in both forms)')
res = defaultdict(list)
for c, r in zip(cases['ya'], ref['ya']):
    R = [mpf(x) for x in r['M']]; n = mpf(r['n'])
    r0, v0 = c['rv'][:3], c['rv'][3:]
    t1 = reld.kepler_universal(r0, v0, c['dt'], c['mu'])
    M = reld.ya_matrix(r0, v0, c['dt'], c['mu'], t1=t1)
    h = math.hypot(*reld.cross(r0, v0))
    om0 = h/reld.dot(r0, r0); om1 = h/reld.dot(t1[0], t1[0])
    lab = f'e {c["e"]}, n dt {c["ndt"]:g}'
    b = bound_ya(c['e'])
    def add(name, V, applies=True):
        if any(x != x for x in V):
            res[name].append((applies, float('inf'), float('inf'), b, lab)); return
        res[name].append((applies, max(formA(V, R, n, True)), max(formB(V, R)[2:]), b, lab))
    add('correct', M)
    add('1a Coriolis sign: the two entries [3][4], [4][3] flipped', reld.v_coriolis(M))
    add('1b Coriolis sign: frame turning the other way', reld.v_mirror(M))
    add('2 rates as the inertial difference (no omega x rho)', reld.v_inertial(M, om0, om1))
    add('3 radial and along-track swapped', reld.v_swap(M))
    add('4a mean motion for the true-anomaly rate (in the rate scaling)', reld.ya_matrix(r0, v0, c['dt'], c['mu'], 'mean-rate', t1), c['e'] != '0')
    add('4b mean motion for the true-anomaly rate (in the time integral J)', reld.ya_matrix(r0, v0, c['dt'], c['mu'], 'mean-J', t1), c['e'] != '0')
    add('5 mu ignored (Earth value used)', reld.ya_matrix(r0, v0, c['dt'], MU_E), c['mu'] != MU_E)
    add('6 cwMatrix(n) returned for every target (e ignored)', reld.cw_matrix(float(n), c['dt']), c['e'] != '0')
for name, rows in res.items(): summary(name, rows)
print()
print('per eccentricity, the smallest Form A value of variants 4a, 4b, 6 (they vanish as e -> 0):')
for name in [k for k in res if k[0] in '46']:
    by = defaultdict(lambda: float('inf'))
    for (ap, A, B, b, lab), c in zip(res[name], cases['ya']):
        by[c['e']] = min(by[c['e']], A)
    print('  ', name, {k: f'{v:.1e}' for k, v in by.items()})
