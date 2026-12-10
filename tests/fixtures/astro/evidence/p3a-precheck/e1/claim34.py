"""Claims 3 and 4: minimumTime against the many-digit minimum time; lambertMaxRevolutions against the many-digit
count in every problem; what a double implementation decides within rounding of a minimum time."""
import json, math, os
from collections import Counter, defaultdict
from e1common import OUT, all_sets, med
from bounds import *
from mpmath import mp, mpf
import dlambert as D

M, REF, PP, CC = load_all()
NM = json.load(open(os.path.join(OUT, 'nmax.json')))

print('CLAIM 3  minimumTime of the double solver against the many-digit one (u = 2^-52)')
seen = {}
for cfg in CORRECT:
    for r in M[cfg]:
        if 'tmin_rel' in r and r['N'] >= 1:
            k = (r['pid'], r['N'], cfg.split('-')[1])
            seen[k] = (abs(r['tmin_rel']) / U, r['group'], r['tmin_ref'])
print('%-10s %-6s %6s %12s %12s' % ('set', 'N', 'pairs', 'worst, u', 'median, u'))
def setof(g):
    return 'catalogue' if g in CAT else ('sample' if g.startswith('sample') else 'extra')
for s in ('catalogue', 'extra', 'sample', 'ALL'):
    for N in (1, 2, 3):
        v = [q[0] for k, q in seen.items() if (s == 'ALL' or setof(q[1]) == s) and k[1] == N]
        print('%-10s %-6d %6d %12.2f %12.2f' % (s, N, len(v), max(v), med(v)))
allv = [q[0] for q in seen.values()]
kw = max(seen, key=lambda k: seen[k][0])
tm = [q[2] for q in seen.values()]
print('worst %.2f u at %s; minimum times from %.3g s to %.3g s (one step of a double there: %.1e s to %.1e s)' % (
    max(allv), kw, min(tm), max(tm), math.ulp(min(tm)), math.ulp(max(tm))))
print('reference: the many-digit minimum is a bisection on dT/dx at 150 digits, checked on a grid by the earlier pre-check (0 failures of 52).')
print('Proposed: |minimumTime / many-digit - 1| <= %g u = %.2e   margin %.1f x.' % (K_TMIN, K_TMIN * U, K_TMIN / max(allv)))
# larger counts too: direct calls for N up to the count, a few problems
big = []
for pid, d in NM.items():
    for way, r in d.items():
        if r and r['N'] >= 4 and way in ('short', 'long'):
            big.append((pid, way, r['N']))
import mp_lambert as L
wb = 0.0; nb = 0
for pid, way, N in big[::6]:
    p = PP[pid]
    a = D.lambert(p['r1'], p['r2'], p['dt'], p['mu'], way, N, 'left')
    with mp.workdps(L.WORK):
        g = L.geometry(p['r1'], p['r2'], way == 'long')
        tmr = L.tmin(g['lam'], N)[1] / mp.sqrt(2 * mpf(p['mu']) / g['s'] ** 3)
        rel = abs(mpf(a['minimumTime']) / tmr - 1)
    wb = max(wb, float(rel) / U); nb += 1
print('larger counts (every 6th problem-way whose count is 4 or more, at N = its count, up to %d): %d pairs, worst %.2f u' % (max(b[2] for b in big), nb, wb))
print()

print('CLAIM 4  lambertMaxRevolutions against the many-digit count')
c = Counter(); bad = []
tight = []
for pid, d in NM.items():
    p = PP[pid]
    for way, r in d.items():
        if way not in ('short', 'long'):
            n = D.lambert_max_revolutions(p['r1'], p['r2'], p['dt'], p['mu'], 'short')
            c[('exactly opposite (many-digit count %d with a normal given)' % r['N'], 'NaN' if math.isnan(n) else n)] += 1
            continue
        n = D.lambert_max_revolutions(p['r1'], p['r2'], p['dt'], p['mu'], way)
        if math.isnan(n):
            c[('exactly parallel (many-digit count %d)' % r['N'], 'NaN')] += 1
            continue
        near = min(abs(r['margin']), abs(r.get('margin_own', 1.0)))
        cls = 'within 1e-13 of a minimum time' if near <= 1e-13 else 'further than 1e-13 from every minimum time'
        c[(cls, 'equal' if n == r['N'] else 'differs')] += 1
        if n != r['N']:
            bad.append((pid, way, n, r['N'], r['margin'], r.get('margin_own')))
        tight.append(near)
for k, v in sorted(c.items()):
    print('  %-62s %-8s %4d' % (k[0], k[1], v))
for b in bad:
    print('  differs: %s %s double %d, many-digit %d; T/T_min(count+1) - 1 = %.2e, T/T_min(count) - 1 = %s' % (b[0], b[1], b[2], b[3], b[4], b[5]))
print('  largest count met: %d' % max(r['N'] for d in NM.values() for r in d.values() if r))
print()

print('Table 4.1  times at a minimum time: 5 geometries x 23 offsets (group tmin-ulp), slots (N, left) and (N, right)')
print('%-26s | %-22s | %-30s | %s' % ('dt', 'many-digit', 'double solver (5 geometries)', 'count = many-digit'))
rows = defaultdict(list)
for r in M['hh-plain']:
    if r['group'] == 'tmin-ulp' and r['br'] == 'left':
        p = PP[r['pid']]
        lab = ('double(min) %+d ulp' % p['edge_ulps']) if 'edge_ulps' in p else ('min x (1 %+.0e)' % p['edge_rel'])
        n = D.lambert_max_revolutions(p['r1'], p['r2'], p['dt'], p['mu'], p['way'])
        nm = NM[r['pid']][p['way']]['N']
        a = D.lambert(p['r1'], p['r2'], p['dt'], p['mu'], p['way'], p['edge_N'], 'left')
        cons = (a['status'] == 'below-minimum-time') == (p['dt'] < a['minimumTime']) and (n >= p['edge_N']) == (a['status'] == 'ok')
        rows[lab].append((r['ref'], r['st'], n == nm, cons, 'edge_ulps' in p, p.get('edge_ulps', p.get('edge_rel'))))
order = sorted(rows, key=lambda l: (not rows[l][0][4], rows[l][0][5]))
for lab in order:
    v = rows[lab]
    print('%-26s | %-22s | %-30s | %d of %d%s' % (lab, '%d answer, %d none' % (sum(q[0] == 'ok' for q in v), sum(q[0] != 'ok' for q in v)),
          "%d 'ok', %d 'below-minimum-time'" % (sum(q[1] == 'ok' for q in v), sum(q[1] != 'ok' for q in v)),
          sum(q[2] for q in v), len(v), '' if all(q[3] for q in v) else '   INCONSISTENT with its own minimumTime'))
dis = [r for r in M['hh-plain'] if r['group'] in ('tmin-ulp', 'tmin-edge', 'sample-tmin') and r['N'] >= 1 and ((r['ref'] == 'ok') != (r['st'] == 'ok'))]
print('slots where the double status differs from the many-digit one: %d, all in tmin-ulp: %s' % (len(dis), all(r['group'] == 'tmin-ulp' for r in dis)))
rel = []
for r in dis:
    p = PP[r['pid']]
    with mp.workdps(40):
        rel.append(abs(float(mpf(p['dt']) / mpf(p['dt_min']) - 1)))
print('  largest |dt / many-digit minimum - 1| among them: %.2e = %.2f u' % (max(rel), max(rel) / U))
fo = [r for r in dis if r['st'] == 'ok']
print("  %d of them are 'ok' where no answer exists (dt below the true minimum by up to %.2f u): flown by the many-digit" % (len(fo), max(rel) / U))
print('  Kepler step they miss r2 by at most %.2e m; by keplerUniversal %.2e m (|v2| dt u = %.2e m there)' % (
    max(r['c_dr'] for r in fo), max(r['d_dr'] for r in fo), max(math.hypot(*r['v2']) * PP[r['pid']]['dt'] * U for r in fo)))
print()
print('consistency of the double solver with itself on every slot of every set (N >= 1):')
inc = 0; tot = 0
for name, P, C in all_sets():
    for p in P:
        if p['way'] not in ('short', 'long'):
            continue
        n = D.lambert_max_revolutions(p['r1'], p['r2'], p['dt'], p['mu'], p['way'])
        if math.isnan(n):
            continue
        for N in sorted(set([1, 2, 3, int(n), int(n) + 1])):
            if N < 1:
                continue
            a = D.lambert(p['r1'], p['r2'], p['dt'], p['mu'], p['way'], N, 'left')
            tot += 1
            if (a['status'] == 'ok') != (N <= n) or (a['status'] == 'below-minimum-time') != (p['dt'] < a['minimumTime']):
                inc += 1
print("  status 'ok' exactly when N <= lambertMaxRevolutions, and 'below-minimum-time' exactly when dt < minimumTime: %d violations in %d calls" % (inc, tot))
print()
print('Proposed for the test: where |dt / many-digit minimum(N) - 1| > 128 u = %.2e for every N, status and count must' % EDGE)
print('equal the many-digit ones; inside that band either status, but always: status is below-minimum-time exactly when')
print("dt < the returned minimumTime; lambertMaxRevolutions >= N exactly when status(N) is 'ok'; the two branches of an")
print("'ok' answer pass the arrival bound.  Measured: the double decision differs only within %.2f u (margin %.0f x)." % (max(rel) / U, 128 / (max(rel) / U)))
