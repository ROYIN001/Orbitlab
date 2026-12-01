"""W-L 4i: calls of propagateKepler and of its e >= 1 branch, per flight set, from the probes' outputs.
python3 kepler_summary.py <out dir> <variant>   (variant I: today's code with the instrument; IALL: the all-together tree)"""
import json, sys
d, v = sys.argv[1], sys.argv[2]
Z = {'calls': 0, 'n': 0, 'maxDr': 0, 'maxDv': 0, 'callers': {}}
k = lambda x: x or Z
f = json.load(open(f'{d}/{v}-fleet.json'))
callers = {}
for r in f:
    for c, m in k(r['kepler'])['callers'].items(): callers[c] = callers.get(c, 0) + m
print(f"{v} 27 fleet rows: propagateKepler calls {sum(k(r['kepler'])['calls'] for r in f)}; e >= 1 branch {sum(k(r['kepler'])['n'] for r in f)}; callers of the branch {callers}")
fl = json.load(open(f'{d}/{v}-flights.json'))
print(f"{v} assessment and lesson flights: calls {sum(k(x.get('kepler'))['calls'] for x in fl.values())}; e >= 1 branch {sum(k(x.get('kepler'))['n'] for x in fl.values())}")
for name, x in fl.items():
    if k(x.get('kepler'))['n']: print('   ', name, x['kepler'])
a = json.load(open(f'{d}/{v}-apollo.json'))
for part in ('keplerBeforeTli', 'keplerAfterTli'):
    print(f"{v} Apollo {part}: {a[part]}")
for r in f:
    if k(r['kepler'])['n']: print('   ', r['key'], r['kepler'])
