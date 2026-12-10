"""W-L 4c: the 27 fleet rows of this measurement beside the parked branch's fleet tables
(claude/charming-archimedes-01p1h5, docs/development/handover/2026-10-17b|2026-10-18/rebaseline-probes/fleet-*.tsv,
columns of its fleet-table.test.ts: key, exclusion, verdict, pe km, ap km, i deg, dv left m/s, insertion s, failures).
python3 compare_parked.py <out dir> <parked tsv dir>"""
import json, sys, os
out, pk = sys.argv[1], sys.argv[2]
def tsv(name):
    d = {}
    for line in open(os.path.join(pk, name)):
        f = line.rstrip('\n').split('\t')
        if len(f) >= 9: d[f[0]] = dict(excl=f[1], ok=f[2], pe=float(f[3]), ap=float(f[4]), i=float(f[5]), dv=int(f[6]), ti=int(f[7]), fails=f[8])
    return d
P = {k: tsv(v) for k, v in {
    'b17': '2026-10-17b_rebaseline-probes_fleet-base.tsv', 'ws1': '2026-10-17b_rebaseline-probes_fleet-ws1.tsv',
    'b18': '2026-10-18_rebaseline-probes_fleet-base3.tsv', 'br3': '2026-10-18_rebaseline-probes_fleet-branch3.tsv'}.items()}
mine = {v: {r['key']: r for r in json.load(open(f'{out}/{v}-fleet.json'))} for v in ('base', 'ALL', 'G', 'W')}
keys = list(mine['base'])
# 1. does today's base equal the parked base on these rows?
same17 = same18 = 0
for k in keys:
    m = mine['base'][k]
    row = (f"{m['pe']/1e3:.1f}", f"{m['ap']/1e3:.1f}", f"{m['i']:.2f}", f"{m['dvLeft']:.0f}")
    for tag in ('b17', 'b18'):
        p = P[tag][k]
        if row == (f"{p['pe']:.1f}", f"{p['ap']:.1f}", f"{p['i']:.2f}", f"{p['dv']}"):
            if tag == 'b17': same17 += 1
            else: same18 += 1
print(f"today's base against the parked bases on the 27 rows (pe, ap, i to the table's digits, dv left): equal on {same17} (2026-10-17b fleet-base) and {same18} (2026-10-18 fleet-base3)\n")
ok = lambda r: 'OK' if not r['fails'] else 'no'
okp = lambda r: '—' if r['physFails'] is None else ('OK' if not r['physFails'] else 'no')
print('| row | parked base (b18): verdict, pe × ap, Δv left | parked ws1 (J2 + WGS-84 + J2 coasts, its planner and gate): verdict, pe × ap, Δv left (Δ) | parked f157546 (+ nozzle law): verdict, Δv left (Δ) | this G: verdict today / phys., Δv left (Δ) | this W: verdict, Δv left (Δ) | this all-together: verdict today / phys., phys. pe × ap, Δv left (Δ) |')
print('|---|---|---|---|---|---|---|')
for k in keys:
    b, w, br, bb = P['b18'][k], P['ws1'][k], P['br3'][k], P['b17'][k]
    mb, ma, mg, mw = mine['base'][k], mine['ALL'][k], mine['G'][k], mine['W'][k]
    pa = '—' if ma['physPe'] is None else f"{ma['physPe']/1e3:.1f} × {ma['physAp']/1e3:.1f}"
    print(f"| {k} | {b['ok']} {b['pe']:.1f} × {b['ap']:.1f}, {b['dv']} | {w['ok']} {w['pe']:.1f} × {w['ap']:.1f}, {w['dv']} ({w['dv']-bb['dv']:+d}) | {br['ok']} {br['dv']} ({br['dv']-b['dv']:+d}) | {ok(mg)} / {okp(mg)}, {mg['dvLeft']:.0f} ({mg['dvLeft']-mb['dvLeft']:+.0f}) | {ok(mw)}, {mw['dvLeft']:.0f} ({mw['dvLeft']-mb['dvLeft']:+.0f}) | {ok(ma)} / {okp(ma)}, {pa}, {ma['dvLeft']:.0f} ({ma['dvLeft']-mb['dvLeft']:+.0f}) |")
gated = [k for k in keys if not P['b18'][k]['excl']]
for tag, lab in (('ws1', 'parked ws1 vs its base (17b)'), ('br3', 'parked f157546 vs its base (b18)')):
    ref = P['b17'] if tag == 'ws1' else P['b18']
    d = [P[tag][k]['dv'] - ref[k]['dv'] for k in gated]
    print(f"\n{lab}: accepted {sum(P[tag][k]['ok']=='OK' for k in keys)} of 27 (base {sum(ref[k]['ok']=='OK' for k in keys)}); mean Δ(Δv left) over the {len(gated)} gated rows {sum(d)/len(d):+.1f} m/s, range {min(d):+d} to {max(d):+d}")
for v in ('G', 'W', 'ALL'):
    d = [mine[v][k]['dvLeft'] - mine['base'][k]['dvLeft'] for k in gated]
    print(f"this {v} vs today: accepted today's gate {sum(not mine[v][k]['fails'] for k in keys)} of 27, on physical apsides {sum(mine[v][k]['physFails'] == [] for k in keys)}; mean Δ(Δv left) over the {len(gated)} gated rows {sum(d)/len(d):+.1f} m/s, range {min(d):+.0f} to {max(d):+.0f}")
print()
g19 = [k for k in gated if k != 'angaraa5/leo/25']
for v in ('G', 'W', 'ALL'):
    d = [mine[v][k]['dvLeft'] - mine['base'][k]['dvLeft'] for k in g19]
    print(f"this {v} vs today, the {len(g19)} gated rows other than angaraa5/leo/25: mean Δ(Δv left) {sum(d)/len(d):+.1f} m/s, range {min(d):+.0f} to {max(d):+.0f}")
for tag, ref in (('ws1', P['b17']), ('br3', P['b18'])):
    d = [P[tag][k]['dv'] - ref[k]['dv'] for k in g19]
    print(f"parked {tag}, the same {len(g19)} rows: mean {sum(d)/len(d):+.1f} m/s, range {min(d):+d} to {max(d):+d}")
