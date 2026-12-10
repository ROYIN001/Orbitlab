#!/usr/bin/env python3
"""Pre-check C, part B: per alignment (variant), whether the plan's sub-step bounds and the proposed ones pass on all three
rows. Plan: e1 <= 1 cm at T+120/300/500 on each row; Falcon 9's e2/e4 >= 8 and e4/e8 >= 8 at T+120, 300, 500.
Proposed: e1 <= 5 cm and e8 <= 2 mm at T+120/300/500 on each row; e1 >= 1e-6 m at T+500 on each row.
Usage: sub_verdicts.py <conv output> ..."""
import re, sys
rows = {}
for f in sys.argv[1:]:
    cur = None; T = None; ks = []
    for line in open(f):
        m = re.match(r'== (\S+)\s+variant (\S+)\s+harness (\S+)', line)
        if m: cur = m.groups(); continue
        if line.startswith('steps to'): ks = [int(x) for x in re.findall(r'k=(\d+):', line)]; continue
        m = re.match(r'T\+(\d+) s', line)
        if m: T = int(m.group(1)); continue
        if line.startswith('  |dr| m') and T in (120, 300, 500):
            rows.setdefault(cur[1], {})[(cur[0], T)] = dict(zip(ks, [float(x) for x in re.findall(r'k=\d+: ([0-9.e+-]+)', line)]))
tot = {'plan': 0, 'plan 1 cm only': 0, 'plan ratios only': 0, 'proposed': 0}
n = 0
for var, d in rows.items():
    if len({c for c, _ in d}) < 3: continue
    n += 1
    cm = all(e[1] <= 0.01 for e in d.values())
    ra = all(e[2] / e[4] >= 8 and e[4] / e[8] >= 8 for (c, T), e in d.items() if c == 'f9iss')
    pr = all(e[1] <= 0.05 and e[8] <= 2e-3 for e in d.values()) and all(e[1] >= 1e-6 for (c, T), e in d.items() if T == 500)
    tot['plan'] += cm and ra; tot['plan 1 cm only'] += cm; tot['plan ratios only'] += ra; tot['proposed'] += pr
    print(f"{var:<12} plan {'pass' if cm and ra else 'FAIL'} (1 cm {'ok' if cm else 'fails'}, ratios {'ok' if ra else 'fail'}); proposed {'pass' if pr else 'FAIL'}")
print(f"\nover {n} variants with all three rows: " + ', '.join(f"{k} passes at {v}" for k, v in tot.items()))
