"""Claim 2: v1 and v2 of the double solver against the many-digit answers, and the rule that says which slots
carry which velocity bound."""
import math
from collections import defaultdict
from e1common import med, angle_deg
from bounds import *

M, REF, PP, CC = load_all()
rows = {}
for cfg in CORRECT:
    for r in M[cfg]:
        k = r['pid'] + '|' + r['key']
        if k not in REF or r['st'] != 'ok' or 'dv1' not in r:
            continue
        ref = REF[k]; p = PP[r['pid']]
        th = angle_deg(p['r1'], p['r2'])
        t = rows.setdefault(k, dict(k=k, g=r['group'], N=r['N'], ref=ref, p=p, th=th, way=r['key'].split('|')[0],
                                    tm=(p['dt'] / r['tmin_ref'] - 1) if r['N'] > 0 else math.inf,
                                    dv1=[], dv2=[], out1=[], out2=[], cfg=[]))
        t['cfg'].append(cfg)
        t['dv1'].append(r['dv1']); t['dv2'].append(r['dv2']); t['out1'].append(r['dv1_out']); t['out2'].append(r['dv2_out'])
R = list(rows.values())
for t in R:
    ref, p = t['ref'], t['p']
    t['s1'] = U * ref['V1']; t['s2'] = U * ref['V2']; t['c1'] = unit_v1(ref, p); t['c2'] = unit_v2(ref, p)
    pl = [i for i, c in enumerate(t['cfg']) if c.endswith('plain')]; ex = [i for i, c in enumerate(t['cfg']) if c.endswith('exact')]
    t['a_plain'] = max(max(t['dv1'][i] / t['s1'], t['dv2'][i] / t['s2']) for i in pl)
    t['a_exact'] = max(max(t['dv1'][i] / t['s1'], t['dv2'][i] / t['s2']) for i in ex)
    t['o_plain'] = max(max(t['out1'][i] / t['s1'], t['out2'][i] / t['s2']) for i in pl)
    t['i_plain'] = max(max(math.sqrt(max(0.0, t['dv1'][i] ** 2 - t['out1'][i] ** 2)) / t['s1'],
                           math.sqrt(max(0.0, t['dv2'][i] ** 2 - t['out2'][i] ** 2)) / t['s2']) for i in pl)
    t['b'] = max(max(t['dv1'][i] / t['c1'], t['dv2'][i] / t['c2']) for i in range(len(t['cfg'])))
    t['b1'] = max(t['dv1'][i] / t['c1'] for i in range(len(t['cfg']))); t['b2'] = max(t['dv2'][i] / t['c2'] for i in range(len(t['cfg'])))
    t['amp'] = max(t['c1'] / t['s1'], t['c2'] / t['s2'])       # how much the conditioned scale exceeds plain rounding

print('%d slots answered by the double solver and by the catalogue.  u = 2^-52.  Worst over the 4 configurations unless said.' % len(R))
print()
print('Table 2.1  |v - many-digit v|, m/s, and as multiples of u |v| and of the conditioned scale')
print('  cs_i = u (|v_i| + |d v_i/d r1| |r1| + |d v_i/d r2| |r2| + |d v_i/d dt| dt)   (2-norms of the many-digit Jacobians)')
print('%-12s %4s | %-19s | %-19s | %-21s | %-21s | %-13s' % ('', 'n', '|dv1| m/s', '|dv2| m/s', '/(u|v|) plain cross', '/(u|v|) exact cross', '/cs'))
print('%-12s %4s | %-19s | %-19s | %-21s | %-21s | %-13s' % ('', '', 'worst     median', 'worst     median', 'worst      median', 'worst      median', 'v1     v2'))
for key in ORDER + ['ALL']:
    v = [t for t in R if key == 'ALL' or t['g'] == key]
    if not v:
        continue
    print('%-12s %4d | %9.2e %9.2e | %9.2e %9.2e | %10.3g %10.2f | %10.3g %10.2f | %6.2f %6.2f' % (
        key, len(v), max(max(t['dv1']) for t in v), med([t['dv1'][0] for t in v]), max(max(t['dv2']) for t in v), med([t['dv2'][0] for t in v]),
        max(t['a_plain'] for t in v), med([t['a_plain'] for t in v]), max(t['a_exact'] for t in v), med([t['a_exact'] for t in v]),
        max(t['b1'] for t in v), max(t['b2'] for t in v)))
w = max(R, key=lambda t: t['b'])
print()
print('Form A (every answered slot):  |v_i - many-digit v_i| <= %g cs_i.   Worst measured %.2f cs at %s: margin %.1f x.' % (K_VEL, w['b'], w['k'], K_VEL / w['b']))
bb = [K_VEL * t['c1'] for t in R]
print('  size of the v1 bound: smallest %.2e, median %.2e, largest %.2e m/s; above 1e-6 m/s on %d slots, above 1e-3 m/s on %d, above 1 m/s on %d.' % (
    min(bb), med(bb), max(bb), sum(q > 1e-6 for q in bb), sum(q > 1e-3 for q in bb), sum(q > 1 for q in bb)))
print()

print('Table 2.2  the plain multiple |dv| / (u |v|) against dt / minimumTime - 1   (N >= 1; angle 5..175 degrees)')
print('%-22s %5s %12s %16s' % ('dt/minimumTime - 1', 'n', 'worst', 'worst x sqrt(.)'))
for lo, hi in [(-1, 1e-13), (1e-13, 1e-11), (1e-11, 1e-9), (1e-9, 1e-7), (1e-7, 1e-5), (1e-5, 1e-3), (1e-3, 1e-2), (1e-2, 3e-2), (3e-2, 1e-1), (1e-1, 0.3), (0.3, 1), (1, 1e9)]:
    v = [t for t in R if t['N'] >= 1 and lo < t['tm'] <= hi and 5 <= t['th'] <= 175]
    if v:
        print('(%7.0e, %7.0e]    %5d %12.3g %16.3g' % (lo, hi, len(v), max(t['a_plain'] for t in v), max(t['a_plain'] * math.sqrt(max(t['tm'], U)) for t in v)))
print()
print('Table 2.3  the same multiple against the angle between r1 and r2   (N = 0, or dt/minimumTime - 1 > 0.1)')
print('%-20s %5s | %10s %10s %10s %14s | %10s' % ('angle, degrees', 'n', 'plain', 'in-plane', 'out-of-pl.', 'out x sin', 'exact cross'))
edges = [0, 1e-4, 1e-2, 1, 5, 175, 179, 179.9, 179.99, 179.9999, 180 - 1e-9, 180.0000001]
for lo, hi in zip(edges[:-1], edges[1:]):
    v = [t for t in R if lo <= t['th'] < hi and t['tm'] > 0.1]
    if v:
        print('[%-8.10g, %-8.10g) %5d | %10.3g %10.3g %10.3g %14.3g | %10.3g' % (
            lo, hi, len(v), max(t['a_plain'] for t in v), max(t['i_plain'] for t in v), max(t['o_plain'] for t in v),
            max(t['o_plain'] * math.sin(math.radians(t['th'])) for t in v), max(t['a_exact'] for t in v)))
print('  (the rows at 180 - 7e-15 degrees are the audit\'s "180": both vectors in the xy plane, r1 on the x axis,')
print('   so the plain cross product is exact there; a general plane loses 1/sin(angle), as the rows above show)')
print()
print('Table 2.4  Form B: a plain bound K u |v| on the slots inside a rule computed from the inputs')
print('  rule: A <= angle <= 180 - A, and (revolutions = 0 or dt >= (1 + m) minimumTime)')
print('%6s %8s | %6s %9s | %-30s | %12s' % ('A, deg', 'm', 'kept', 'excluded', 'excluded by angle / time / both', 'worst kept'))
for A in (1, 5, 10):
    for m in (0.01, 0.1, 0.5):
        kept = [t for t in R if A <= t['th'] <= 180 - A and t['tm'] >= m]
        ea = [t for t in R if not (A <= t['th'] <= 180 - A)]; et = [t for t in R if not t['tm'] >= m]
        both = [t for t in R if not (A <= t['th'] <= 180 - A) and not t['tm'] >= m]
        print('%6g %8g | %6d %9d | %8d / %8d / %8d   | %12.3g' % (A, m, len(kept), len(R) - len(kept), len(ea) - len(both), len(et) - len(both), len(both), max(t['a_plain'] for t in kept)))
A, m = 5, 0.1
kept = [t for t in R if A <= t['th'] <= 180 - A and t['tm'] >= m]
wk = max(kept, key=lambda t: t['a_plain'])
print()
print('Form B with A = %g degrees, m = %g: worst kept %.3g u|v| at %s (N %d, x %.3f); K = 128 leaves %.1f x.' % (A, m, wk['a_plain'], wk['k'], wk['N'], float(CC[wk['k'].split('|')[0]][wk['k'].split('|', 1)[1]]['x']), 128 / wk["a_plain"]))
print('  top five kept: ' + '; '.join('%s %.3g (amp %.3g)' % (t['k'], t['a_plain'], t['amp']) for t in sorted(kept, key=lambda t: -t['a_plain'])[:5]))
print('  by set: catalogue %d kept of %d; extra %d of %d; sample %d of %d' % (
    sum(t['g'] in CAT for t in kept), sum(t['g'] in CAT for t in R), sum(t['g'] in ('helio', 'tmin-ulp') for t in kept),
    sum(t['g'] in ('helio', 'tmin-ulp') for t in R), sum(t['g'].startswith('sample') for t in kept), sum(t['g'].startswith('sample') for t in R)))
print()
print('Table 2.5  how far the conditioned scale cs stands above plain rounding u|v| (amp = cs / (u |v|), larger of v1, v2)')
print('%-18s %6s %12s' % ('amp', 'slots', 'worst |dv|/(u|v|) there'))
for lo, hi in [(1, 10), (10, 100), (100, 1e3), (1e3, 1e6), (1e6, 1e9), (1e9, 1e30)]:
    v = [t for t in R if lo <= t['amp'] < hi]
    if v:
        print('[%7.0e, %7.0e) %6d %12.3g' % (lo, hi, len(v), max(max(t['a_plain'], t['a_exact']) for t in v)))
print()
print('Form B (A = 5 degrees, m = 0.1) by set: kept / excluded by the angle / by the time / by both')
for nm, f in (('catalogue', lambda t: t['g'] in CAT), ('extra', lambda t: t['g'] in ('helio', 'tmin-ulp')), ('sample', lambda t: t['g'].startswith('sample')), ('all', lambda t: True)):
    v = [t for t in R if f(t)]
    ang = lambda t: not (5 <= t['th'] <= 175); tim = lambda t: not t['tm'] >= 0.1
    print('  %-10s %5d slots: %5d / %5d / %5d / %5d' % (nm, len(v), sum(not ang(t) and not tim(t) for t in v), sum(ang(t) and not tim(t) for t in v),
                                                      sum(tim(t) and not ang(t) for t in v), sum(ang(t) and tim(t) for t in v)))
print('Form A, slots whose bound stands more than 100 x above plain rounding (cs > 100 u |v|): catalogue %d of %d, all %d of %d' % (
    sum(t['amp'] > 100 for t in R if t['g'] in CAT), sum(t['g'] in CAT for t in R), sum(t['amp'] > 100 for t in R), len(R)))
