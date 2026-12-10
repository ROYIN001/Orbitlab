"""The parts of the interface that carry no bound, tried on the measuring device: wayFor on the catalogue's problems,
the 'invalid' and 'no-unique-plane' statuses, nothing throws."""
import math
from collections import Counter
from e1common import all_sets
import dlambert as D

P = all_sets()[0][1]
c = Counter()
for p in P:
    w = D.way_for(p['r1'], p['r2'], p['prograde'])
    hz = p['r1'][0] * p['r2'][1] - p['r1'][1] * p['r2'][0]
    kind = '(r1 x r2).z = 0' if hz == 0 else '(r1 x r2).z != 0'
    c[(kind, 'catalogue way %s' % p['way'], 'wayFor %s' % w)] += 1
print('wayFor(r1, r2, prograde) on the 188 problems of the catalogue (their "prograde" flag):')
for k, v in sorted(c.items()):
    print('   %-18s %-22s %-14s %4d' % (k + (v,)))
print('   (where (r1 x r2).z = 0 the catalogue marks the audit\'s long-way rows "long" and the exactly opposite problems hz+/hz-;')
print('    the interface says "short" there, and lambert then says no-unique-plane)')
print()
r1 = [7.0e6, 0.0, 0.0]; r2 = [0.0, 8.0e6, 1.0e5]; mu = 3.986004415e14
nan = math.nan; inf = math.inf
cases = [('a NaN in r1', ([nan, 0, 0], r2, 1000.0, mu, 'short', 0, 'left')), ('an infinity in r2', (r1, [inf, 0, 0], 1000.0, mu, 'short', 0, 'left')),
         ('dt NaN', (r1, r2, nan, mu, 'short', 0, 'left')), ('dt infinite', (r1, r2, inf, mu, 'short', 0, 'left')),
         ('mu = 0', (r1, r2, 1000.0, 0.0, 'short', 0, 'left')), ('mu < 0', (r1, r2, 1000.0, -mu, 'short', 0, 'left')),
         ('dt = 0', (r1, r2, 0.0, mu, 'short', 0, 'left')), ('dt < 0', (r1, r2, -5.0, mu, 'short', 0, 'left')),
         ('r1 = 0', ([0.0, 0.0, 0.0], r2, 1000.0, mu, 'short', 0, 'left')), ('r2 = 0', (r1, [0.0, 0.0, 0.0], 1000.0, mu, 'short', 0, 'left')),
         ('revolutions -1', (r1, r2, 1000.0, mu, 'short', -1, 'left')), ('revolutions 1.5', (r1, r2, 1000.0, mu, 'short', 1.5, 'left')),
         ('revolutions NaN', (r1, r2, 1000.0, mu, 'short', nan, 'left')), ('unknown way', (r1, r2, 1000.0, mu, 'retrograde', 0, 'left')),
         ('unknown branch, revolutions 0', (r1, r2, 1000.0, mu, 'short', 0, 'middle')), ('unknown branch, revolutions 1', (r1, r2, 1e5, mu, 'short', 1, 'middle')),
         ('r2 = r1', (r1, list(r1), 1000.0, mu, 'short', 0, 'left')), ('r2 = 2 r1', (r1, [2 * q for q in r1], 1000.0, mu, 'short', 0, 'left')),
         ('r2 = -r1', (r1, [-q for q in r1], 1000.0, mu, 'long', 0, 'left')),
         ('revolutions 1, dt too short', (r1, r2, 1000.0, mu, 'short', 1, 'left')), ('ordinary', (r1, r2, 3000.0, mu, 'short', 0, 'left'))]
print('statuses of the device (nothing raised):')
for name, a in cases:
    ans = D.lambert(*a)
    n = D.lambert_max_revolutions(a[0], a[1], a[2], a[3], a[4])
    allnan = all(math.isnan(q) for q in ans['v1'] + ans['v2'])
    print('   %-32s %-20s v all NaN: %-5s minimumTime %-22r lambertMaxRevolutions %r' % (name, ans['status'], allnan, ans['minimumTime'], n))
print('   (the draft says both "branch is ignored for revolutions = 0" and "an unknown branch is invalid": the device takes the second)')
