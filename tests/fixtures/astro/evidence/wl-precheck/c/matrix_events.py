#!/usr/bin/env python3
"""Pre-check C, part A: a variant x row matrix of the judged assertions (F = fails, . = passes, - = not applicable).
Usage: matrix_events.py <judged txt from judge_events.py>"""
import re, sys
cur = case = None
M = {}
cases = []
for line in open(sys.argv[1]):
    m = re.match(r'### (\S+)', line)
    if m: cur = m.group(1); continue
    m = re.match(r'  (\S+)$', line.rstrip('\n'))
    if m: case = m.group(1); cases.append(case) if case not in cases else None; continue
    m = re.match(r'    (E\S*)\s+(\S+)(.*)', line)
    if m:
        k, v, rest = m.groups()
        M.setdefault(cur, {}).setdefault(case, {})[k] = ('F' if v == 'FAIL' else '.' if v == 'pass' else '-', rest.strip())
short = {'f9iss': 'F9iss', 'falcon9/leo/50': 'F9', 'ariane64/gto/50': 'A64', 'vegac/sso/50': 'VgC', 'soyuz21b/leo/50': 'Soy', 'protonm/gto/50': 'Pro',
         'angaraa5/leo/25': 'Ang', 'falconheavy/leo/50': 'FH', 'apollo11': 'AS506'}
keys = ['E1', 'E1b', 'E2', 'E3', 'E4', 'E5']
print('Each cell: E1 E1b E2 E3 E4 E5 (F fails, . passes, - not applicable)\n')
print(f"{'variant':<14}" + ''.join(f"{short.get(c, c):>9}" for c in cases))
for v, row in M.items():
    print(f"{v:<14}" + ''.join(f"{''.join(row[c][k][0] for k in keys) if c in row else '?':>9}" for c in cases))
