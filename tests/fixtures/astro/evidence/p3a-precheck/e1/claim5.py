"""Claim 5: the closed form for x of the draft interface against the catalogue's x, in many digits, for every answer;
'left' has the smaller x; and what the closed form gives when a test evaluates it in doubles."""
import math
from collections import defaultdict
from e1common import all_sets, med
from bounds import *
from mpmath import mp, mpf

M, REF, PP, CC = load_all()


def x_closed_mp(p, way, e):
    with mp.workdps(120):
        r1 = [mpf(q) for q in p['r1']]; r2 = [mpf(q) for q in p['r2']]; v1 = [mpf(q) for q in e['v1']]
        R1 = mp.sqrt(sum(q * q for q in r1)); R2 = mp.sqrt(sum(q * q for q in r2))
        c = mp.sqrt(sum((r2[i] - r1[i]) ** 2 for i in range(3)))
        s = (R1 + R2 + c) / 2
        lam = mp.sqrt(1 - c / s)
        if way == 'long':
            lam = -lam
        gamma = mp.sqrt(mpf(p['mu']) * s / 2); rho = (R1 - R2) / c; sigma = mp.sqrt(1 - rho * rho)
        vr = sum(v1[i] * r1[i] for i in range(3)) / R1
        vt = mp.sqrt(sum((v1[i] - vr * r1[i] / R1) ** 2 for i in range(3)))
        A = vt * R1 / (gamma * sigma); B = vr * R1 / gamma
        x = (lam * (1 - rho) * A - B) / (lam * lam * (1 - rho) + (1 + rho))
        xr = mpf(e['x'])
        # the radial and transverse speeds the interface states, from the catalogue's x
        y = mp.sqrt(1 - lam * lam * (1 - xr * xr))
        vr_s = gamma * ((lam * y - xr) - rho * (lam * y + xr)) / R1
        vt_s = gamma * sigma * (y + lam * xr) / R1
        return float(abs(x - xr) / max(1, abs(xr))), float(max(abs(vr_s - vr), abs(vt_s - vt)) / mp.sqrt(vr * vr + vt * vt)), float(sigma)


n = 0; worst = (0, None); worstv = (0, None); rect = 0; pairs = 0; notless = 0; gaps = []
for name, P, C in all_sets():
    for p in P:
        for key, e in C[p['id']].items():
            way, N, br = key.split('|')
            if e['status'] != 'ok':
                continue
            if e.get('degenerate') in ('rectilinear', 'rectilinear-through-centre'):
                rect += 1
                continue
            dx, dv, sg = x_closed_mp(p, 'long' if way == 'long' else 'short', e)
            n += 1
            if dx > worst[0]:
                worst = (dx, p['id'] + '|' + key)
            if dv > worstv[0]:
                worstv = (dv, p['id'] + '|' + key)
            if br == 'left':
                er = C[p['id']]['%s|%s|right' % (way, N)]
                if er['status'] == 'ok':
                    pairs += 1
                    with mp.workdps(60):
                        gap = mpf(er['x']) - mpf(e['x'])
                    if not gap > 0:
                        notless += 1
                    gaps.append((float(gap), p['id'] + '|' + key))
print('CLAIM 5, in many digits (every answer of the catalogue: both ways of its 188 problems; and of the extra and sample sets)')
print('  answers checked: %d (the %d rectilinear ones left out: sigma = 0, the form is 0/0)' % (n, rect))
print('  the stated Vr1, Vt1 against the catalogue\'s v1 (using the catalogue\'s x): worst relative difference %.2e at %s' % worstv)
print('  the closed form for x against the catalogue\'s x: worst |difference| / max(1, |x|) = %.2e at %s' % worst)
print('  (the catalogue stores x and v1 to 40 and 50 digits: the form is exact; algebra: lambda (1 - rho) A - B = x (lambda^2 (1 - rho) + 1 + rho))')
print("  pairs (problem, way, N >= 1) with both branches: %d; pairs where x(left) is not below x(right): %d" % (pairs, notless))
gaps.sort()
print('  smallest gaps x(right) - x(left): ' + '; '.join('%.2e %s' % g for g in gaps[:4]))
print()
print('In doubles, the closed form evaluated exactly as written (lambda = +-sqrt(1 - c/s), sigma = sqrt(1 - rho^2)) on the double solver\'s v1:')
rows = []
for cfg in CORRECT[:2]:
    for r in M[cfg]:
        if r['st'] != 'ok' or r['ref'] != 'ok' or 'dv1' not in r:
            continue
        p = PP[r['pid']]; e = CC[r['pid']][r['key']]
        xd = x_closed_double(p, r['key'].split('|')[0], r['v1'])
        xr = float(mpf(e['x']))
        th = math.degrees(math.atan2(math.hypot(*[p['r1'][1] * p['r2'][2] - p['r1'][2] * p['r2'][1], p['r1'][2] * p['r2'][0] - p['r1'][0] * p['r2'][2], p['r1'][0] * p['r2'][1] - p['r1'][1] * p['r2'][0]]),
                                     sum(p['r1'][i] * p['r2'][i] for i in range(3))))
        rows.append(dict(k=r['pid'] + '|' + r['key'], g=r['group'], N=r['N'], br=r['br'], cfg=cfg, xd=xd, xr=xr, xs=r['x'],
                         err=abs(xd - xr) / max(1.0, abs(xr)) if not math.isnan(xd) else math.inf, th=th,
                         tm=(p['dt'] / r['tmin_ref'] - 1) if r['N'] > 0 else math.inf, pid=r['pid'], way=r['key'].split('|')[0]))
print('%-22s %5s %14s %14s' % ('angle, degrees', 'n', 'worst error', 'median'))
edges = [0, 1e-4, 1e-2, 1, 5, 175, 179, 179.99, 179.9999, 180.0000001]
for lo, hi in zip(edges[:-1], edges[1:]):
    v = [t['err'] for t in rows if lo <= t['th'] < hi]
    if v:
        print('[%-9.10g, %-9.10g) %5d %14.3g %14.3g' % (lo, hi, len(v), max(v), med(v)))
print('  (error = |closed form - many-digit x| / max(1, |x|); it includes the solver\'s own error in v1, which is what dominates at a minimum time)')
by = defaultdict(dict)
for t in rows:
    if t['N'] >= 1:
        by[(t['pid'], t['way'], t['N'], t['cfg'])][t['br']] = t
tot = 0; wrong = []; eq = []
for k, d in by.items():
    if 'left' in d and 'right' in d:
        tot += 1
        L_, R_ = d['left'], d['right']
        if not (L_['xd'] < R_['xd']):
            (eq if L_['xd'] == R_['xd'] else wrong).append((L_['tm'], L_['th'], k, L_['xd'], R_['xd'], L_['xs'], R_['xs']))
print("ordering by the double closed form, pairs with both branches 'ok': %d; x(left) < x(right) fails on %d (equal on %d, reversed on %d)" % (tot, len(wrong) + len(eq), len(eq), len(wrong)))
for w in sorted(wrong + eq)[-6:]:
    print('   dt/min - 1 = %.2e angle %.6g  %s  closed form left %.17g right %.17g | solver x left %.17g right %.17g' % w)
if wrong or eq:
    print('  largest dt/minimumTime - 1 among the failures: %.2e; smallest angle among them: %.3g degrees' % (max(w[0] for w in wrong + eq), min(w[1] for w in wrong + eq)))
okp = [(d['right']['xd'] - d['left']['xd'], d['left']['tm'], k) for k, d in by.items() if 'left' in d and 'right' in d and d['left']['tm'] > 1e-9]
print('  pairs with dt/minimumTime - 1 > 1e-9: %d, smallest closed-form gap %.3g, all ordered: %s' % (len(okp), min(okp)[0], all(g[0] > 0 for g in okp)))
print()
print('a rule for the ordering test: angle between r1 and r2 at least A degrees and dt >= (1 + m) minimumTime')
for A in (0.0, 0.01, 1.0):
    for m in (1e-9, 1e-6, 1e-3):
        v = [(d['right']['xd'] - d['left']['xd'], max(d['left']['err'], d['right']['err'])) for k, d in by.items()
             if 'left' in d and 'right' in d and d['left']['tm'] >= m and d['left']['th'] >= A]
        print('  A = %-5g m = %-6g pairs %4d  smallest closed-form gap %.3g  largest closed-form error %.3g  gap / error at least %.3g' % (
            A, m, len(v), min(q[0] for q in v), max(q[1] for q in v), min(q[0] for q in v) / max(q[1] for q in v)))
