"""Claim 6: arcMinimumRadius in doubles against the many-digit orbit, and the audit's 48 null rows by status.
Claim 7: the app's acceptance "checked by propagation, 1 m and 1 mm/s" on the audit's rows."""
import json, math, os
from collections import Counter, defaultdict
from e1common import OUT, all_sets, med, R_SURFACE
from bounds import *
from mpmath import mp, mpf
import dlambert as D

M, REF, PP, CC = load_all()
print('CLAIM 6  arcMinimumRadius (the full rule; see below) against the catalogue\'s minimum radius on the arc')
rows = []; lit = Counter(); sign_vs_mp = Counter(); worst_lit = []
for cfg in CORRECT:
    for r in M[cfg]:
        if r['st'] != 'ok' or r['ref'] != 'ok' or 'dv1' not in r:
            continue
        p = PP[r['pid']]; e = CC[r['pid']][r['key']]
        ref = float(mpf(e['min_radius_on_arc']))
        a = D.arc_minimum_radius(p['r1'], r['v1'], p['r2'], r['v2'], p['mu'], r['N'])
        v1r = [float(mpf(q)) for q in e['v1']]; v2r = [float(mpf(q)) for q in e['v2']]
        b = D.arc_minimum_radius(p['r1'], v1r, p['r2'], v2r, p['mu'], r['N'])
        rows.append(dict(k=r['pid'] + '|' + r['key'], g=r['group'], N=r['N'], cfg=cfg, ea=abs(a - ref) / ref, eb=abs(b - ref) / ref, ref=ref,
                         rp=float(mpf(e['rp'])), passes=e.get('passes_periapsis'), ecc=float(mpf(e['e'])),
                         rmin=min(math.hypot(*p['r1']), math.hypot(*p['r2'])), tm=(p['dt'] / r['tmin_ref'] - 1) if r['N'] > 0 else math.inf))
        if cfg == 'hh-plain':
            l = D.arc_minimum_radius(p['r1'], r['v1'], p['r2'], r['v2'], p['mu'], r['N'], rule='literal')
            if r['N'] == 0:
                rv1 = sum(p['r1'][i] * v1r[i] for i in range(3)); rv2 = sum(p['r2'][i] * v2r[i] for i in range(3))
                kind = 'in then out' if rv1 < 0 < rv2 else ('out then in' if rv2 < 0 < rv1 else ('out at both ends' if rv1 > 0 else 'in at both ends'))
                sign_vs_mp[(kind, 'passes periapsis' if e['passes_periapsis'] else 'does not pass')] += 1
                lit['N = 0: the sentence as written ' + ('gives the same number as the full rule' if l == a else 'is WRONG: it gives min(|r1|, |r2|) where the arc passes periapsis')] += 1
                R1 = math.hypot(*p['r1']); R2 = math.hypot(*p['r2'])
                full_passes = (rv1 <= 0 and rv2 >= 0) or (rv1 > 0 and rv2 > 0 and R2 < R1) or (rv1 < 0 and rv2 < 0 and R2 > R1)
                lit['N = 0: the full rule\'s "passes periapsis" ' + ('equals the catalogue\'s' if full_passes == bool(e['passes_periapsis']) else 'DIFFERS from the catalogue\'s')] += 1
                if l != a:
                    worst_lit.append((abs(l - ref) / ref, r['pid'] + '|' + r['key'], l, ref))
print('%-12s %5s | %-25s | %-25s' % ('', 'n', 'from the solver\'s v1, v2', 'from the many-digit v rounded'))
print('%-12s %5s | %-25s | %-25s' % ('', '', 'worst rel.    median', 'worst rel.    median'))
for key in ORDER + ['ALL']:
    v = [t for t in rows if key == 'ALL' or t['g'] == key]
    if v:
        print('%-12s %5d | %12.3g %12.3g | %12.3g %12.3g' % (key, len(v) // 4, max(t['ea'] for t in v), med([t['ea'] for t in v]), max(t['eb'] for t in v), med([t['eb'] for t in v])))
w = sorted(rows, key=lambda t: -t['ea'])[:5]
print('worst: ' + '; '.join('%s rel %.2e (min radius %.3g m, e %.12g)' % (t['k'], t['ea'], t['ref'], t['ecc']) for t in w))
print('worst relative error by size of the minimum radius (the solver\'s v1, v2):')
for lo, hi in [(0, 1e-3), (1e-3, 1e3), (1e3, 1e6), (1e6, 1e13)]:
    v = [t for t in rows if lo <= t['ref'] < hi]
    if v:
        print('   [%g, %g) m: %4d slots, worst %.3g' % (lo, hi, len(v) // 4, max(t['ea'] for t in v)))
print('worst relative error by minimum radius / min(|r1|, |r2|), inputs = the many-digit v1, v2 rounded to doubles (the function alone):')
for lo, hi in [(0, 1e-9), (1e-9, 1e-6), (1e-6, 1e-3), (1e-3, 0.1), (0.1, 1.0000001)]:
    v = [t for t in rows if lo <= t['ref'] / t['rmin'] < hi]
    if v:
        print('   [%g, %g): %4d slots, worst %.3g (from the solver\'s v: %.3g)' % (lo, hi, len(v) // 4, max(t['eb'] for t in v), max(t['ea'] for t in v)))
tame = [t for t in rows if t['ref'] / t['rmin'] >= 1e-3 and t['tm'] > 1e-6]
print('slots with minimum radius >= 0.001 min(|r1|, |r2|) and dt/minimumTime - 1 > 1e-6: %d, worst from the solver\'s v %.3g, from the rounded many-digit v %.3g' % (
    len(tame) // 4, max(t['ea'] for t in tame), max(t['eb'] for t in tame)))
mid = [t for t in rows if abs(t['ref'] / R_SURFACE - 1) < 0.5 and t['g'] == 'audit']
print('audit rows whose minimum radius is within 50%% of 6,378,137 m: %d; the closest to it: %s' % (
    len(mid) // 4, ', '.join('%.0f m' % q for q in sorted(set(t['ref'] for t in rows if t['g'] == 'audit'), key=lambda q: abs(q - R_SURFACE))[:3])))
print()
print('the sentence of the draft interface for revolutions = 0 ("radial velocity negative at r1 and positive at r2"):')
for k, v in sorted(sign_vs_mp.items()):
    print('   radial velocity %-18s catalogue: %-18s %5d slots' % (k[0], k[1], v))
for k, v in sorted(lit.items()):
    print('   %s: %d slots' % (k, v))
wl = max(worst_lit)
print('   largest error of the sentence as written: %.3g x at %s (it gives %.4g m, the arc goes down to %.4g m)' % (wl[2] / wl[3], wl[1], wl[2], wl[3]))
print('   proposed sentence: the arc passes periapsis when the radial velocity is negative at r1 and positive at r2, or positive at')
print('   both ends with |r2| < |r1|, or negative at both ends with |r2| > |r1|.')
print()

print('the audit\'s 48 null rows (the app\'s solver returned null), as the double solver and arcMinimumRadius report them:')
P, C = all_sets()[0][1], all_sets()[0][2]
cnt = Counter(); detail = []
for p in P:
    if p['group'] != 'audit' or p['app_result'] != 'null':
        continue
    a = D.lambert(p['r1'], p['r2'], p['dt'], p['mu'], p['way'], 0)
    cr = D._cross(p['r1'], p['r2'])
    zero = cr[0] == 0.0 and cr[1] == 0.0 and cr[2] == 0.0
    kind = '0 degrees' if p['degrees'] == 0 else ('written as 180 degrees' if p['degrees'] == 180 else 'ordinary')
    if a['status'] == 'ok':
        m = D.arc_minimum_radius(p['r1'], a['v1'], p['r2'], a['v2'], p['mu'], 0)
        e = C[p['id']]['%s|0|None' % p['way']]
        mref = float(mpf(e['min_radius_on_arc']))
        where = 'arc below 6,378,137 m' if m < R_SURFACE else 'arc stays above'
        assert (m < R_SURFACE) == (mref < R_SURFACE)
        detail.append((p['id'], p['degrees'], p['dt'], p['way'], m, mref))
    else:
        where = '-'
    cnt[(kind, 'r1 x r2 exactly 0' if zero else 'r1 x r2 not 0', a['status'], where)] += 1
for k, v in sorted(cnt.items()):
    print('   %-24s %-18s %-16s %-22s %3d' % (k + (v,)))
lit48 = Counter()
for p in P:
    if p['group'] == 'audit' and p['app_result'] == 'null':
        a = D.lambert(p['r1'], p['r2'], p['dt'], p['mu'], p['way'], 0)
        if a['status'] == 'ok':
            f = D.arc_minimum_radius(p['r1'], a['v1'], p['r2'], a['v2'], p['mu'], 0) < R_SURFACE
            l = D.arc_minimum_radius(p['r1'], a['v1'], p['r2'], a['v2'], p['mu'], 0, rule='literal') < R_SURFACE
            lit48[(f, l)] += 1
print('   with the sentence of the draft interface as written instead: %d rows change class (below -> above)' % lit48[(True, False)])
litall = Counter()
for p in P:
    if p['group'] == 'audit':
        a = D.lambert(p['r1'], p['r2'], p['dt'], p['mu'], p['way'], 0)
        if a['status'] == 'ok':
            f = D.arc_minimum_radius(p['r1'], a['v1'], p['r2'], a['v2'], p['mu'], 0) < R_SURFACE
            l = D.arc_minimum_radius(p['r1'], a['v1'], p['r2'], a['v2'], p['mu'], 0, rule='literal') < R_SURFACE
            litall[(p['app_result'] != 'null', f, l)] += 1
print('   all 108 audit rows with an answer: below the surface %d (of which the app answered %d); the sentence as written calls %d of them above' % (
    sum(v for k, v in litall.items() if k[1]), sum(v for k, v in litall.items() if k[1] and k[0]), sum(v for k, v in litall.items() if k[1] and not k[2])))
st = Counter()
for k, v in cnt.items():
    st[(k[2], k[3])] += v
print('   by status: ' + '; '.join('%s / %s: %d' % (k[0], k[1], v) for k, v in sorted(st.items())))
print('   the 12 rows written as 180 degrees: r2 = (%.17g, %.17g, 0), so r1 x r2 = (0, 0, %.6g): not zero' % (
    [p for p in P if p['group'] == 'audit' and p['degrees'] == 180][0]['r2'][0], [p for p in P if p['group'] == 'audit' and p['degrees'] == 180][0]['r2'][1],
    D._cross([p for p in P if p['group'] == 'audit' and p['degrees'] == 180][0]['r1'], [p for p in P if p['group'] == 'audit' and p['degrees'] == 180][0]['r2'])[2]))
for d in detail:
    if d[1] == 180:
        print('      %s dt %8.0f %-5s minimum radius %.6e m (catalogue %.6e) %s' % (d[0], d[2], d[3], d[4], d[5], 'below' if d[4] < R_SURFACE else 'above'))
print()

print('CLAIM 7  the audit\'s 120 rows (GM 3.986004418e14): the double solver\'s answer flown by keplerUniversal in doubles')
A = defaultdict(dict)
for cfg in CORRECT:
    for r in M[cfg]:
        if r['group'] == 'audit':
            A[r['pid']][cfg] = r
stc = Counter(v['hh-plain']['st'] for v in A.values())
print('   status: ' + ', '.join('%s %d' % kv for kv in sorted(stc.items())))
sub = defaultdict(list)
for pid, d in A.items():
    r = d['hh-plain']
    if r['st'] != 'ok':
        continue
    p = PP[pid]
    m = D.arc_minimum_radius(p['r1'], r['v1'], p['r2'], r['v2'], p['mu'], 0)
    dr = max(d[c]['d_dr'] for c in CORRECT); dv = max(d[c]['d_dv'] for c in CORRECT)
    cr = max(d[c]['c_dr'] for c in CORRECT); cv = max(d[c]['c_dv'] for c in CORRECT)
    names = ['all rows with an answer', 'arc stays above 6,378,137 m' if m >= R_SURFACE else 'arc below 6,378,137 m',
             'the app answered' if p['app_result'] != 'null' else 'the app returned null', 'dt = %g s' % p['dt']]
    for nme in names:
        sub[nme].append((dr, dv, pid, cr, cv))
print('   %-30s %4s | %-32s | %-32s | %-24s' % ('', 'rows', '|r(dt) - r2|, m: worst, margin to 1 m', '|v(dt) - v2|, m/s: worst, margin to 1 mm/s', 'under the many-digit step'))
for nme in ['all rows with an answer', 'arc stays above 6,378,137 m', 'arc below 6,378,137 m', 'the app answered', 'the app returned null'] + ['dt = %g s' % q for q in (60, 600, 2800, 5400, 86400, 2592000)]:
    v = sub[nme]
    wr = max(v); wv = max(v, key=lambda t: t[1])
    print('   %-30s %4d | %9.2e (%s) %10.0f x      | %9.2e (%s) %10.1f x           | %9.2e m %9.2e m/s' % (
        nme, len(v), wr[0], wr[2], 1 / wr[0], wv[1], wv[2], 1e-3 / wv[1], max(t[3] for t in v), max(t[4] for t in v)))
print('   met on every row with an answer: %s' % all(t[0] < 1 and t[1] < 1e-3 for t in sub['all rows with an answer']))
four = ('A013', 'A025', 'A037', 'A049')
rest = [t for t in sub['all rows with an answer'] if t[2] not in four]
wv = max(rest, key=lambda t: t[1])
print('   without %s (60 s, long way at 1e-6 to 1 degree: the arc passes within 0.3 m of the centre, and the error is' % ', '.join(four))
print('   keplerUniversal\'s own): worst |v(dt) - v2| %.2e m/s at %s, margin %.0f x; worst |r(dt) - r2| %.2e m.' % (wv[1], wv[2], 1e-3 / wv[1], max(rest)[0]))
for pid in four:
    d = A[pid]
    print('      %s: keplerUniversal\'s own error %.2e m, %.2e m/s; the same v1 under the many-digit step: %.2e m, %.2e m/s' % (
        pid, max(d[c]['kep_dr'] for c in CORRECT), max(d[c]['kep_dv'] for c in CORRECT), max(d[c]['c_dr'] for c in CORRECT), max(d[c]['c_dv'] for c in CORRECT)))

