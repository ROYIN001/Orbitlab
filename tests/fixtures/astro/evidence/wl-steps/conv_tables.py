#!/usr/bin/env python3
"""Compact tables from conv.test.ts.txt output. Usage: conv_tables.py conv-final.txt [conv-final-test.txt]

For each case and variant: the position error at k = 1 against the reference (the largest k), and the ratios
e(1)/e(2), e(2)/e(4), e(4)/e(8), e(8)/e(16). With a reference at k = 64, an exactly first-order error gives
2.03, 2.07, 2.14, 2.33; an exactly second-order one 4.0, 4.0, 4.1, 4.3; fourth order about 16.
"""
import re
import sys


def parse(path):
    out = []
    cur = None
    t = None
    for line in open(path):
        line = line.rstrip('\n')
        m = re.match(r'== (\S+)\s+variant (\S+)\s+harness (\S+)\s+reference k = (\d+)', line)
        if m:
            cur = {'case': m.group(1), 'variant': m.group(2), 'harness': m.group(3), 'ref': int(m.group(4)), 'rows': {}}
            out.append(cur)
            continue
        m = re.match(r'steps to T\+\d+ s: (.*)', line)
        if m and cur is not None:
            cur['steps'] = m.group(1)
            continue
        m = re.match(r'T\+(\d+) s \[(.*)\]', line)
        if m and cur is not None:
            t = int(m.group(1))
            cur['rows'][t] = {'tag': m.group(2)}
            continue
        m = re.match(r'\s+\|dr\| m\s+(.*)', line)
        if m and t is not None:
            cur['rows'][t]['dr'] = [float(x.split(': ')[1]) for x in m.group(1).split('  ') if x.strip()]
            continue
        m = re.match(r'\s+\|dv\| m/s (.*)', line)
        if m and t is not None:
            cur['rows'][t]['dv'] = [float(x.split(': ')[1]) for x in m.group(1).split('  ') if x.strip()]
    return out


for path in sys.argv[1:]:
    runs = parse(path)
    print(f'\n### {path}\n')
    case = None
    for r in runs:
        if r['case'] != case:
            case = r['case']
            print(f"\n{case} (harness {r['harness']}, reference k = {r['ref']}). Cells: |dr| at k = 1 (m); ratios e1/e2, e2/e4, e4/e8, e8/e16.\n")
            times = sorted(r['rows'])
            print('| Variant | ' + ' | '.join(f"T+{t} s" for t in times) + ' |')
            print('|---|' + '---|' * len(times))
        cells = []
        for t in sorted(r['rows']):
            row = r['rows'][t]
            e = row.get('dr')
            if not e:
                cells.append('ended')
                continue
            q = [e[i] / e[i + 1] for i in range(min(4, len(e) - 1))]
            cells.append(f"{e[0]:.3g}; " + ', '.join(f'{x:.2f}' for x in q))
        print(f"| {r['variant']} | " + ' | '.join(cells) + ' |')
    # phase tags, once per case (base)
    print('\nStatus/phase at each checkpoint (base):')
    for r in runs:
        if r['variant'] == 'base':
            print(f"  {r['case']}: " + ', '.join(f"T+{t}: {r['rows'][t]['tag']}" for t in sorted(r['rows'])))
            print(f"  steps: {r.get('steps', '')}")
