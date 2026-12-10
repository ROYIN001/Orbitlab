"""Per asked slot: what each candidate did, its v1 difference from the mpmath answer,
and the mpmath Kepler-step residual of its own answer.  -> summary.json, summary.txt"""
import json, math, sys
from collections import Counter, defaultdict
P = {p['id']: p for p in json.load(open('cases.json'))}
C = json.load(open('mp_catalogue.json'))
rows = json.load(open('analysis_rows.json'))
idx = {}
for r in rows:
    q = r['req']
    idx[(r['cand'], r['pid'], q['flag'], q['N'], q.get('path'))] = r

CANDS = ['orekit.IodLambert', 'orekit.LambertSolver', 'lh.izzo2015.default', 'lh.izzo2015.tight',
         'lh.gooding1990.default', 'lh.gooding1990.tight', 'pykep',
         'lh.vallado2013.default', 'lh.battin1984.default', 'lh.gauss1809.default', 'lh.avanzini2008.default', 'lh.arora2013.default']

def lookup(cand, p, N, br):
    """the candidate call that corresponds to the asked slot, or None if it has no way to ask"""
    if cand.startswith('orekit'):
        flag = 'T' if p['way'] in ('short', 'hz+') else 'F'       # Orekit "posigrade" = short way (measured)
        if N >= 1 and p['way'] in ('short', 'long'):
            only = 'right' if p['way'] == 'short' else 'left'      # the single branch Orekit returns (measured)
            if br != only:
                return 'unavailable'
        return idx.get((cand, p['id'], flag, N, None))
    flag = 'T' if p['prograde'] else 'F'
    if cand == 'pykep':
        r = idx.get((cand, p['id'], flag, N, br))
        if r is None:
            r = idx.get((cand, p['id'], flag, None, None))  # exception for the whole problem
        return r
    path = 'low' if (N == 0 or br == 'right') else 'high'
    return idx.get((cand, p['id'], flag, N, path))

slots = []
for p in P.values():
    for N, br in p['slots']:
        key = '%s|%d|%s' % (p['way'], N, br)
        e = C[p['id']][key]
        if e['status'] != 'ok':
            truth = 'none'
        elif e.get('degenerate') in ('rectilinear', 'rectilinear-through-centre'):
            truth = e['degenerate']
        else:
            truth = 'ok'
        slots.append((p, N, br, key, e, truth))

summary = {}
lines = []
detail = []
for cand in CANDS:
    S = defaultdict(lambda: dict(slots=0, answered=0, null=0, exception=0, nan=0, unavailable=0, missing=0,
                                 worst_dv1=0.0, worst_dv1_at=None, worst_dr=0.0, worst_dr_at=None, worst_dvk=0.0,
                                 dv1_gt_1e_6=0, dv1_gt_1e_3=0, dv1_gt_1=0, dr_gt_1e_3=0, dr_gt_1=0, dr_gt_1e3=0, messages=Counter(), by_group=defaultdict(lambda: [0, 0, 0.0, 0.0])))
    for p, N, br, key, e, truth in slots:
        cls = ('N0' if N == 0 else 'N>=1') + '/' + truth
        s = S[cls]; s['slots'] += 1
        r = lookup(cand, p, N, br)
        g = s['by_group'][p['group']]; g[0] += 1
        if r is None:
            s['missing'] += 1; continue
        if r == 'unavailable':
            s['unavailable'] += 1; continue
        k = r['kind']
        if k != 'answer':
            s[k] += 1
            if k == 'exception': s['messages'][r['exception'] + ': ' + r['message'][:70]] += 1
            continue
        s['answered'] += 1; g[1] += 1
        dr = r.get('kepler_dr', float('inf'))
        if r.get('kepler_dv') is not None: s['worst_dvk'] = max(s['worst_dvk'], r['kepler_dv'])
        if dr > s['worst_dr']: s['worst_dr'] = dr; s['worst_dr_at'] = (p['id'], key)
        s['dr_gt_1e_3'] += dr > 1e-3; s['dr_gt_1'] += dr > 1; s['dr_gt_1e3'] += dr > 1e3
        g[3] = max(g[3], dr)
        if truth != 'none':
            d = r['dists'].get(key, float('inf'))
            if d > s['worst_dv1']: s['worst_dv1'] = d; s['worst_dv1_at'] = (p['id'], key)
            s['dv1_gt_1e_6'] += d > 1e-6; s['dv1_gt_1e_3'] += d > 1e-3; s['dv1_gt_1'] += d > 1
            g[2] = max(g[2], d)
            detail.append(dict(cand=cand, pid=p['id'], group=p['group'], key=key, dv1=d, kepler_dr=dr, nearest=r.get('nearest'), note=p.get('note', '')))
        else:
            detail.append(dict(cand=cand, pid=p['id'], group=p['group'], key=key, dv1=None, kepler_dr=dr, nearest=r.get('nearest'), nearest_dv1=r.get('nearest_dv1'), note='ANSWER WHERE MP SAYS NONE; ' + p.get('note', '')))
    summary[cand] = {k: {kk: (dict(vv) if isinstance(vv, (Counter, defaultdict)) else vv) for kk, vv in v.items()} for k, v in S.items()}
    lines.append('=' * 20 + ' ' + cand)
    for cls in sorted(S):
        s = S[cls]
        lines.append('  %-34s slots %3d  answered %3d  null %3d  exc %3d  nan %3d  unavailable %3d  missing %d' % (cls, s['slots'], s['answered'], s['null'], s['exception'], s['nan'], s['unavailable'], s['missing']))
        if s['answered']:
            lines.append('      worst |v1 - mp| = %.3e m/s at %s ; >1e-6: %d, >1e-3: %d, >1: %d' % (s['worst_dv1'], s['worst_dv1_at'], s['dv1_gt_1e_6'], s['dv1_gt_1e_3'], s['dv1_gt_1']))
            lines.append('      worst Kepler |r(dt)-r2| = %.3e m at %s ; >1e-3 m: %d, >1 m: %d, >1 km: %d ; worst |v(dt)-v2| = %.3e m/s' % (s['worst_dr'], s['worst_dr_at'], s['dr_gt_1e_3'], s['dr_gt_1'], s['dr_gt_1e3'], s['worst_dvk']))
            for gname, g in sorted(s['by_group'].items()):
                lines.append('         %-11s slots %3d answered %3d worst dv1 %.2e worst dr %.2e' % (gname, g[0], g[1], g[2], g[3]))
        for m, c in s['messages'].most_common(4):
            lines.append('      %3d x %s' % (c, m))
json.dump(summary, open('summary.json', 'w'), indent=1)
json.dump(detail, open('summary_detail.json', 'w'))
open('summary.txt', 'w').write('\n'.join(lines) + '\n')
print('\n'.join(lines))
