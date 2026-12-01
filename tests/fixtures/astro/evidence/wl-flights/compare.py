"""W-L 4c: compare a probe output (fleet.test.ts) with the base run, row by row.
python3 compare.py base-fleet.json variant-fleet.json [md]"""
import json, sys
a = {r['key']: r for r in json.load(open(sys.argv[1]))}
b = {r['key']: r for r in json.load(open(sys.argv[2]))}
md = len(sys.argv) > 3
km = lambda x: '—' if x is None else f"{x/1e3:.1f}"
def cut(r):
    ks = [t for k, t in r['cutoffs'] if k in ('evt.seco', 'evt.parkingOrbit')]
    return ks[0] if ks else None
def lastcut(r):
    ks = [t for k, t in r['cutoffs'] if k in ('evt.seco', 'evt.burnComplete')]
    return ks[-1] if ks else None
moved = 0; gate_a = gate_b = phys_a = phys_b = 0; reg = []; regp = []
if md:
    print('| row | excl | hash | status | osc. pe × ap km | Δpe, Δap km (osc.) | phys. pe × ap km | Δpe, Δap km (phys.) | i° (Δ) | node Δ° | first cut-off s (Δ) | last cut-off s (Δ) | prop. left kg (Δ) | Δv left m/s (Δ) | max-Q Pa (Δ) | gate today | gate phys. |')
    print('|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|')
for k in a:
    x, y = a[k], b[k]
    same = y['hash'] == y['recorded']
    moved += not same
    ga = len(x['fails']) == 0; gb = len(y['fails']) == 0
    pa = x['physFails'] is not None and len(x['physFails']) == 0; pb = y['physFails'] is not None and len(y['physFails']) == 0
    gate_a += ga; gate_b += gb; phys_a += pa; phys_b += pb
    if ga and not gb: reg.append((k, y['fails']))
    if pa and not pb: regp.append((k, y['physFails']))
    if not md: continue
    d = lambda f: f"{(y[f]-x[f])/1e3:+.1f}" if (y[f] is not None and x[f] is not None) else '—'
    c1, c2 = cut(x), cut(y); l1, l2 = lastcut(x), lastcut(y)
    dc = f"{c2} ({c2-c1:+.2f})" if c1 is not None and c2 is not None else f"{c2}"
    dl = f"{l2} ({l2-l1:+.2f})" if l1 is not None and l2 is not None else f"{l2}"
    node = ((y['raan'] - x['raan'] + 180) % 360) - 180
    gt = 'pass' if gb else ('fail: ' + '; '.join(y['fails']))
    gp = '—' if y['physFails'] is None else ('pass' if pb else 'fail: ' + '; '.join(y['physFails']))
    print(f"| {k} | {x['excl']} | {'same' if same else 'moved'} | {y['status']} | {km(y['pe'])} × {km(y['ap'])} | {d('pe')}, {d('ap')} | {km(y['physPe'])} × {km(y['physAp'])} | {d('physPe')}, {d('physAp')} | {y['i']:.3f} ({y['i']-x['i']:+.3f}) | {node:+.3f} | {dc} | {dl} | {y['propLeft']:.0f} ({y['propLeft']-x['propLeft']:+.0f}) | {y['dvLeft']:.0f} ({y['dvLeft']-x['dvLeft']:+.0f}) | {y['maxQ']:.0f} ({y['maxQ']-x['maxQ']:+.0f}) | {gt} | {gp} |")
print(f"\nrows {len(a)}; hashes moved {moved}; today's gate passes {gate_a} -> {gate_b}; on physical apsides {phys_a} -> {phys_b}; flying time {sum(r['wallMs'] for r in a.values())/1e3:.2f} s -> {sum(r['wallMs'] for r in b.values())/1e3:.2f} s")
for k, f in reg: print('GATE LOST (today):', k, f)
for k, f in regp: print('GATE LOST (physical apsides):', k, f)
