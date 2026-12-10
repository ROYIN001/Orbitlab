"""W-L 4c: the assessment and lesson flights of flights.test.ts, a variant against the base.
python3 compare_flights.py base-flights.json variant-flights.json"""
import json, sys
a = json.load(open(sys.argv[1])); b = json.load(open(sys.argv[2]))
km = lambda x: '—' if x is None else f"{x/1e3:.1f}"
def lastcut(r):
    ks = [t for k, t in r['cutoffs'] if k in ('evt.seco', 'evt.burnComplete')]
    return ks[-1] if ks else None
print('| flight | status | osc. pe × ap km (Δ) | phys. pe × ap km | i° (Δ) | node Δ° | last cut-off s (Δ) | prop. left kg (Δ) | max-Q Pa (Δ) | verdict event (pe/ap km) | largest change of a stored series |')
print('|---|---|---|---|---|---|---|---|---|---|---|')
for k in a:
    x, y = a[k], b[k]
    node = ((y['raan'] - x['raan'] + 180) % 360) - 180
    l1, l2 = lastcut(x), lastcut(y)
    dl = f"{l2} ({l2-l1:+.2f})" if l1 is not None and l2 is not None else f"{l2} (base {l1})"
    tg = '—' if not y['target'] else f"{y['target']['key'].replace('evt.','')} {y['target'].get('pe')}/{y['target'].get('ap')}"
    md = ''
    if 'maxDiff' in y:
        md = ', '.join(f"{s} {v:.4g} (T+{y['maxDiffAt'][s]:g})" for s, v in y['maxDiff'].items() if v != 0) or 'none'
    print(f"| {k} | {y['status']} | {km(y['pe'])} × {km(y['ap'])} ({(y['pe']-x['pe'])/1e3:+.1f}, {(y['ap']-x['ap'])/1e3:+.1f}) | {km(y['physPe'])} × {km(y['physAp'])} | {y['i']:.3f} ({y['i']-x['i']:+.3f}) | {node:+.3f} | {dl} | {y['propLeft']:.0f} ({y['propLeft']-x['propLeft']:+.0f}) | {y['maxQ']:.0f} ({y['maxQ']-x['maxQ']:+.0f}) | {tg} | {md} |")
