"""W-L 4d: whole-flight wall times. (1) Today against the all-together tree, from three alternating runs of the
probes (time-<tree>-<probe>-<k>.json): the median of the three per flight; totals are sums of medians.
(2) The 27 fleet rows on every tree, three rounds through all trees (t3-<tree>-<k>.json). Run in the out folder."""
import json, statistics
def load(tree, probe, k): return json.load(open(f'time-{tree}-{probe}-{k}.json'))
rows = {}
for tree in ('base', 'ALL'):
    for k in (1, 2, 3):
        for r in load(tree, 'fleet', k): rows.setdefault(r['key'], {}).setdefault(tree, []).append(r['wallMs'])
        for name, x in load(tree, 'flights', k).items(): rows.setdefault(name, {}).setdefault(tree, []).append(x['wallMs'])
        a = load(tree, 'apollo', k); rows.setdefault('Apollo 11 (pad to entry interface)', {}).setdefault(tree, []).append(a['wallMs'])
print('| flight | today ms (3 runs) | all-together ms (3 runs) | ratio of medians |')
print('|---|---|---|---|')
tot = {'base': 0, 'ALL': 0}; fleet = {'base': 0, 'ALL': 0}
for name, d in rows.items():
    mb, ma = statistics.median(d['base']), statistics.median(d['ALL'])
    tot['base'] += mb; tot['ALL'] += ma
    if '/' in name: fleet['base'] += mb; fleet['ALL'] += ma
    print(f"| {name} | {mb:.0f} ({', '.join(f'{x:.0f}' for x in d['base'])}) | {ma:.0f} ({', '.join(f'{x:.0f}' for x in d['ALL'])}) | {ma/mb:.2f} |")
print(f"\n27 fleet rows: today {fleet['base']/1e3:.2f} s, all-together {fleet['ALL']/1e3:.2f} s, ratio {fleet['ALL']/fleet['base']:.2f}")
print(f"every flight above: today {tot['base']/1e3:.2f} s, all-together {tot['ALL']/1e3:.2f} s, ratio {tot['ALL']/tot['base']:.2f}")

print('\n| tree | 27 fleet rows, flying time s (3 rounds) | median s | × today |')
print('|---|---|---|---|')
tr = ['base', 'Ga', 'Gb', 'G', 'W', 'V', 'S', 'ALL']
tots = {n: [sum(r['wallMs'] for r in json.load(open(f't3-{n}-{k}.json'))) / 1e3 for k in (1, 2, 3)] for n in tr}
for n in tr:
    m = statistics.median(tots[n])
    print(f"| {n} | {', '.join(f'{x:.2f}' for x in tots[n])} | {m:.2f} | {m / statistics.median(tots['base']):.2f} |")
