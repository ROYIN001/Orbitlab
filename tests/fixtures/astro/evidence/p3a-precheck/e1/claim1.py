"""Claim 1: every answer, flown by an exact two-body step for dt, arrives at r2.  Tables by group and by revolution
count: (a) the floor, (b) one unit in the last place, (c) the double solver flown by the many-digit Kepler step,
(d) flown by the base's keplerUniversal in doubles, (e) the sensitivity and the "ulp miss".  Then the forms of bound."""
import math
from collections import defaultdict
from e1common import med
from bounds import *

M, REF, PP, CC = load_all()
rows = {}
for cfg in CORRECT:
    for r in M[cfg]:
        k = r['pid'] + '|' + r['key']
        if k not in REF:
            continue
        ref = REF[k]; p = PP[r['pid']]
        t = rows.setdefault(k, dict(k=k, g=r['group'], N=r['N'], ref=ref, p=p, c=[], d=[], kep=[], ok=False,
                                    um=ref['sens'] * math.ulp(ref['V1']), old=U * ref['sens'] * ref['V1'],
                                    uc=unit_c(ref, p), ud=unit_d(ref, p), q=q_hyp(p['mu'], ref['R1'], ref['R2'], ref['V1'])))
        if r['st'] == 'ok':
            t['ok'] = True
            t['c'].append(r['c_dr']); t['d'].append(r['d_dr']); t['kep'].append(r['kep_dr'])
R = list(rows.values())
print('Slots with a many-digit answer: %d (catalogue %d, of which %d at exactly 180 degrees that the interface cannot ask: '
      "status 'no-unique-plane'; extra %d; sample %d).  u = 2^-52." % (
          len(R), sum(t['g'] in CAT for t in R), sum(not t['ok'] and t['g'] in CAT for t in R),
          sum(t['g'] in ('helio', 'tmin-ulp') for t in R), sum(t['g'].startswith('sample') for t in R)))
print('Columns (a), (b), (e) are reference data (all slots); (c), (d) the double solver: worst over its 4 configurations')
print('(Householder or bisection; plain or exact cross product), median of the Householder/plain one.  Metres; sens in s.')
print()


def table(keyf, keys, title):
    print(title)
    print('%-12s %4s %4s | %-19s | %-19s | %-19s | %-19s | %-9s | %-19s | %-19s' % (
        '', 'n', 'n ok', '(a) floor', '(b) 1 ulp of v1', '(c) many-digit step', '(d) keplerUniversal', 'its own', '(e) sens, s', 'sens x ulp(|v1|)'))
    print('%-12s %4s %4s | %-19s | %-19s | %-19s | %-19s | %-9s | %-19s | %-19s' % (
        '', '', '', 'worst     median', 'worst     median', 'worst     median', 'worst     median', 'worst', 'worst     median', 'worst     median'))
    for key in keys:
        v = [t for t in R if keyf(t) == key]
        if not v:
            continue
        w = [t for t in v if t['ok']]
        f = lambda xs: '%9.2e %9.2e' % (max(xs), med(xs)) if xs else '%9s %9s' % ('-', '-')
        print('%-12s %4d %4d | %s | %s | %s | %s | %9.2e | %s | %s' % (
            key, len(v), len(w), f([t['ref']['floor_dr'] for t in v]), f([t['ref']['move_dr'] for t in v]),
            '%9.2e %9.2e' % (max(max(t['c']) for t in w), med([t['c'][0] for t in w])),
            '%9.2e %9.2e' % (max(max(t['d']) for t in w), med([t['d'][0] for t in w])),
            max(max(t['kep']) for t in w), f([t['ref']['sens'] for t in v]), f([t['um'] for t in v])))
    print()


table(lambda t: t['g'], ORDER, 'Table 1.1  by group')
cat = [t for t in R if t['g'] in CAT]
Rsave = R; R = cat
table(lambda t: 'N = %d' % t['N'], ['N = 0', 'N = 1', 'N = 2', 'N = 3'], 'Table 1.2  the catalogue by revolution count')
R = [t for t in Rsave if t['g'] not in CAT]
table(lambda t: 'N = %d' % t['N'], ['N = 0', 'N = 1', 'N = 2', 'N = 3'], 'Table 1.3  extra and sample slots by revolution count')
R = Rsave

print('Table 1.4  how many slots a fixed bound in metres would lose (reference data alone, then the double solver)')
print('%-10s %22s %22s %22s %22s' % ('bound', '(a) floor above it', '(b) 1 ulp above it', '(c) above it', '(d) above it'))
for b in (1e-6, 1e-3, 1.0):
    okr = [t for t in R if t['ok']]
    print('%-10g %15d of %4d %15d of %4d %15d of %4d %15d of %4d' % (
        b, sum(t['ref']['floor_dr'] > b for t in R), len(R), sum(t['ref']['move_dr'] > b for t in R), len(R),
        sum(max(t['c']) > b for t in okr), len(okr), sum(max(t['d']) > b for t in okr), len(okr)))
print()

print('Table 1.5  the same misses as multiples of a scale (worst per group)')
print('  s0 = sens |v1| u                         (the form suggested in the brief)')
print('  sc = (sens |v1| + |v2| dt) u             (adds the timing error: the root x is found to a few u of T)')
print('  sd = (1 + q)(sens |v1| + |v2| dt + |r2|) u,  q = max(0, max(|r1|,|r2|) (|v1|^2/mu - 2/|r1|))  (0 on an ellipse)')
print('%-12s %4s | %8s %8s | %8s %8s %8s | %10s %10s %8s | %9s' % ('', 'n ok', '(a)/s0', '(b)/s0', '(c)/s0', '(c)/sc', '', '(d)/sc', '(d)/(sc+|r2|u)', '(d)/sd', 'largest q'))
tot = defaultdict(float)
for key in ORDER + ['ALL']:
    w = [t for t in R if t['ok'] and (key == 'ALL' or t['g'] == key)]
    if not w:
        continue
    vals = (max(t['ref']['floor_dr'] / t['old'] for t in w), max(t['ref']['move_dr'] / t['old'] for t in w),
            max(max(t['c']) / t['old'] for t in w), max(max(t['c']) / t['uc'] for t in w),
            max(max(t['d']) / t['uc'] for t in w), max(max(t['d']) / (t['ud'] / (1 + t['q'])) for t in w),
            max(max(t['d']) / t['ud'] for t in w), max(t['q'] for t in w))
    print('%-12s %4d | %8.2f %8.2f | %8.2f %8.2f %8s | %10.1f %10.1f %8.2f | %9.3g' % ((key, len(w)) + vals[:4] + ('',) + vals[4:]))
print()
ok = [t for t in R if t['ok']]
wc = max(ok, key=lambda t: max(t['c']) / t['uc']); wd = max(ok, key=lambda t: max(t['d']) / t['ud'])
wo = max(ok, key=lambda t: max(t['c']) / t['old'])
print('Worst (c)/s0 = %.1f at %s: the suggested form with k = 32 fails there, hence sc.' % (max(wo['c']) / wo['old'], wo['k']))
print('Worst (c)/sc = %.2f at %s; worst (d)/sd = %.2f at %s.' % (max(wc['c']) / wc['uc'], wc['k'], max(wd['d']) / wd['ud'], wd['k']))
print('Proposed for the test (keplerUniversal in doubles):  |r(dt) - r2| <= %g sd   margin %.1f x the measured worst.' % (K_ARRIVAL, K_ARRIVAL / (max(wd['d']) / wd['ud'])))
print('Under an exact step the same K with sc leaves %.1f x.' % (K_ARRIVAL / (max(wc['c']) / wc['uc'])))
b = [arrival_bound(t['ref'], t['p']) for t in ok]
print('Size of the proposed bound over the %d slots: smallest %.2e m, median %.2e m, largest %.2e m.' % (len(ok), min(b), med(b), max(b)))
kq = [t for t in ok if t['q'] > 0]
print('keplerUniversal on hyperbolas: %d slots have q > 0; its own error there reaches %.0f (sc + |r2| u), %.2f sd.' % (
    len(kq), max(max(t['kep']) / (t['ud'] / (1 + t['q'])) for t in kq), max(max(t['kep']) / t['ud'] for t in kq)))
big = sorted(ok, key=lambda t: -max(t['kep']))[:6]
print('Largest own errors of keplerUniversal, m: ' + '; '.join('%s %.2e (q %.3g)' % (t['k'], max(t['kep']), t['q']) for t in big))
print('Slots where its own error is above 1 mm: %d; above 3.2e-6 m: %d of %d.' % (sum(max(t['kep']) > 1e-3 for t in ok), sum(max(t['kep']) > 3.2e-6 for t in ok), len(ok)))
