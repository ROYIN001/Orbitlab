"""The deliberately wrong variants of the double solver against the proposed assertions, slot by slot.
For each run (the 4 correct configurations first: they must fail nothing) and each assertion: slots where it applies,
slots where it fails.  A variant that fails no assertion anywhere would be a defect of the proposal."""
import json, math, os
from collections import Counter, defaultdict
from e1common import OUT, all_sets, angle_deg
from bounds import *
import dlambert as D
from evalslots import VARIANTS

M, REF, PP, CC = load_all()
NM = json.load(open(os.path.join(OUT, 'nmax.json')))
NAMES = ['status', 'arrival', 'v1 form A', 'v2 form A', 'v form B', 'minimumTime', 'count', 'x order', 'audit 1 m', 'audit 1 mm/s']
DESC = {
    'status': "status equals the many-digit one (outside the band of 128 u around a minimum time)",
    'arrival': '|keplerUniversal(r1, v1, dt).r - r2| <= 64 (1+q)(sens |v1| + |v2| dt + |r2|) u',
    'v1 form A': '|v1 - many-digit v1| <= 32 u (|v1| + cond1)',
    'v2 form A': '|v2 - many-digit v2| <= 32 u (|v2| + cond2)',
    'v form B': '|v_i - many-digit| <= 128 u |v_i|, both, on slots with angle in 5..175 deg and (N = 0 or dt >= 1.1 minimumTime)',
    'minimumTime': '|minimumTime / many-digit - 1| <= 64 u (N >= 1, either status)',
    'count': 'lambertMaxRevolutions equals the many-digit count (outside the band), one per problem',
    'x order': 'closed-form x(left) < x(right), pairs with dt >= (1 + 1e-6) minimumTime and angle >= 0.01 deg',
    'audit 1 m': 'audit rows: |keplerUniversal(...).r - r2| <= 1 m',
    'audit 1 mm/s': 'audit rows: |keplerUniversal(...).v - v2| <= 1 mm/s',
}


def setof(g):
    return 'catalogue' if g in CAT else ('helio' if g == 'helio' else ('tmin-ulp' if g == 'tmin-ulp' else 'sample'))


def in_band(p, r):
    return 'tmin_ref' in r and abs(p['dt'] / r['tmin_ref'] - 1) <= EDGE


def check(run, kw):
    res = defaultdict(lambda: defaultdict(lambda: [0, 0]))     # assertion -> set -> [applies, fails]
    recs = M[run]
    pairs = defaultdict(dict)
    for r in recs:
        p = PP[r['pid']]; s = setof(r['group']); k = r['pid'] + '|' + r['key']
        def note(name, fail):
            res[name][s][0] += 1; res[name][s][1] += bool(fail)
        if r['exact180']:
            note('status', r['st_short'] != 'no-unique-plane')
            continue
        e = CC[r['pid']][r['key']]
        rect = e.get('degenerate') in ('rectilinear', 'rectilinear-through-centre')
        expect = 'no-unique-plane' if rect else ('ok' if r['ref'] == 'ok' else 'below-minimum-time')
        if not in_band(p, r):
            note('status', r['st'] != expect)
        if r['N'] >= 1 and 'tmin_ref' in r and not rect:
            note('minimumTime', not (abs(r.get('tmin_rel', math.inf)) <= K_TMIN * U))
        if expect != 'ok' or r['st'] != 'ok' or k not in REF:
            continue
        ref = REF[k]
        note('arrival', not (r['d_dr'] <= arrival_bound(ref, p)))
        note('v1 form A', not (r['dv1'] <= v1_bound(ref, p)))
        note('v2 form A', not (r['dv2'] <= v2_bound(ref, p)))
        th = angle_deg(p['r1'], p['r2'])
        tm = (p['dt'] / r['tmin_ref'] - 1) if r['N'] > 0 else math.inf
        if 5 <= th <= 175 and tm >= 0.1:
            note('v form B', not (r['dv1'] <= 128 * U * ref['V1'] and r['dv2'] <= 128 * U * ref['V2']))
        if r['group'] == 'audit':
            note('audit 1 m', not (r['d_dr'] <= 1.0)); note('audit 1 mm/s', not (r['d_dv'] <= 1e-3))
        if r['N'] >= 1 and tm >= 1e-6 and th >= 0.01:
            pairs[(r['pid'], r['key'].split('|')[0], r['N'])][r['br']] = x_closed_double(p, r['key'].split('|')[0], r['v1'])
    for (pid, way, N), d in pairs.items():
        if 'left' in d and 'right' in d:
            s = setof(PP[pid]['group'])
            res['x order'][s][0] += 1; res['x order'][s][1] += not (d['left'] < d['right'])
    for name, P, C in all_sets():
        for p in P:
            if p['way'] not in ('short', 'long'):
                continue
            nm = NM[p['id']][p['way']]
            if nm is None:
                continue
            e0 = next(iter(C[p['id']].values()))
            s = setof(p['group'])
            n = D.lambert_max_revolutions(p['r1'], p['r2'], p['dt'], p['mu'], p['way'], **{k: v for k, v in kw.items() if k in ('variant', 'cross')})
            if any('rectilinear' in str(x.get('degenerate')) for x in C[p['id']].values()):
                res['count'][s][0] += 1; res['count'][s][1] += not math.isnan(n)
                continue
            if min(abs(nm['margin']), abs(nm.get('margin_own', 1.0))) <= EDGE:
                continue
            res['count'][s][0] += 1; res['count'][s][1] += (n != nm['N'])
    return res


print('The assertions:')
for n in NAMES:
    print('  %-13s %s' % (n, DESC[n]))
print()
SETS = ['catalogue', 'helio', 'tmin-ulp', 'sample']
runs = [(c, dict(finder=c.split('-')[0].replace('hh', 'householder').replace('bis', 'bisect'), cross=c.split('-')[1])) for c in CORRECT] + [('W-' + v, dict(variant=v)) for v in VARIANTS]
summary = {}
for run, kw in runs:
    res = check(run, kw)
    print('%s' % run)
    print('   %-13s | %s | %s' % ('assertion', ' | '.join('%-18s' % s for s in SETS), 'all sets'))
    tot = 0
    for n in NAMES:
        cells = []
        a = f = 0
        for s in SETS:
            ap, fl = res[n][s]
            a += ap; f += fl
            cells.append('%5d fail of %5d' % (fl, ap) if ap else '%18s' % '-')
        print('   %-13s | %s | %5d fail of %5d' % (n, ' | '.join(cells), f, a))
        summary[(run, n)] = (f, a, res[n]['catalogue'][1], res[n]['helio'][1])
        tot += f
    summary[(run, 'total')] = tot
    print()
print('Summary: slots (or problems, or pairs) on which each assertion fails each wrong variant, all sets (in the catalogue alone)')
print('%-15s' % '' + ''.join('%-17s' % n for n in NAMES))
for run, kw in runs:
    print('%-15s' % run + ''.join('%-17s' % ('%d (%d)' % (summary[(run, n)][0], summary[(run, n)][2])) for n in NAMES))
print()
for c in CORRECT:
    print('correct configuration %s: %d failures in all' % (c, summary[(c, 'total')]))
for v in VARIANTS:
    r = 'W-' + v
    caught = [n for n in NAMES if summary[(r, n)][0] > 0]
    print('variant %-12s caught by: %s' % (v, ', '.join(caught) if caught else 'NOTHING: a defect of the proposal'))
