"""Point 5: the 48 audit rows the app's solver returned null for
(listed in solver-boundary-results.json, not in solver-boundary-summary.json)."""
import json
from collections import Counter
from mpmath import mpf
P = [p for p in json.load(open('cases.json')) if p['group'] == 'audit']
C = json.load(open('mp_catalogue.json'))
RE = 6378137.0
out = []; cnt = Counter()
for p in P:
    if p['app_result'] != 'null': continue
    e = C[p['id']]['%s|0|None' % p['way']]
    if e['status'] != 'ok':
        cls = 'no solution: ' + e['reason']
    elif e.get('degenerate') == 'rectilinear':
        cls = 'collinear (0 deg): only a rectilinear radial path exists, no orbit plane (mp residual %s m)' % e['kepler_dr_m']
    elif e.get('degenerate') == 'rectilinear-through-centre':
        cls = 'collinear (0 deg) long way: only a rectilinear path through the centre of attraction - no physical transfer'
    elif p['degrees'] == 180:
        cls = '"180 deg" as doubles is 180 - 7e-15 deg (r2.y = 8.7e-10 m): a unique transfer exists'
    else:
        cls = 'regular geometry: transfer exists'
    above = e['status'] == 'ok' and float(mpf(e['min_radius_on_arc'])) >= RE
    row = dict(id=p['id'], degrees=p['degrees'], dt=p['dt'], longWay=p['longWay'], cls=cls,
               x=e.get('x', '')[:14], ecc=e.get('e', '')[:14], rp_m=e.get('rp', '')[:14],
               min_radius_on_arc_m=e.get('min_radius_on_arc', '')[:14], arc_stays_above_surface=above,
               kepler_dr_m=e.get('kepler_dr_m'), kepler_dv_ms=e.get('kepler_dv_ms'))
    out.append(row); cnt[(cls.split(':')[0][:60], 'arc above surface' if above else 'arc below surface / through centre')] += 1
json.dump(out, open('audit_nulls.json', 'w'), indent=1)
print(len(out), 'null rows')
for k, v in sorted(cnt.items()): print(v, k)
for r in out:
    if r['cls'].startswith('regular'):
        print(r['id'], r['degrees'], r['dt'], 'long' if r['longWay'] else 'short', 'x', r['x'], 'e', r['ecc'], 'rp', r['rp_m'], 'above' if r['arc_stays_above_surface'] else 'below', 'dr', r['kepler_dr_m'])
