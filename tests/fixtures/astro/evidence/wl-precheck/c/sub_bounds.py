#!/usr/bin/env python3
"""Pre-check C, part B: the sub-step case's candidate bounds over every conv output given (harness sub, reference k = 64).
Usage: sub_bounds.py <conv output> ...   Prints, per case, variant and checkpoint: e1, e2, e4, e8 (m), e2/e4, e4/e8, e1/e8,
and the verdict of (a) e1 <= 1 cm, (b) the plan's ratios (Falcon 9: e2/e4 >= 8 and e4/e8 >= 8), (c) e1/e8 >= 8."""
import re, sys
rows = []
for path in sys.argv[1:]:
    cur = None; T = None
    for line in open(path):
        m = re.match(r'== (\S+)\s+variant (\S+)\s+harness (\S+)\s+reference k = (\d+)', line)
        if m: cur = m.groups(); continue
        m = re.match(r'steps to .*?: (.*)', line)
        if m: ks = [int(x) for x in re.findall(r'k=(\d+):', line)]; continue
        m = re.match(r'T\+(\d+) s', line)
        if m: T = int(m.group(1)); continue
        if line.startswith('  |dr| m') and cur and cur[2] == 'sub':
            e = dict(zip(ks, [float(x) for x in re.findall(r'k=\d+: ([0-9.e+-]+)', line)]))
            if T in (120, 300, 500) and all(k in e for k in (1, 2, 4, 8)):
                rows.append((cur[0], cur[1], T, e, path.split('/')[-1]))
print(f"{'case':<16}{'variant':<12}{'T':>5}{'e1':>11}{'e2':>11}{'e4':>11}{'e8':>11}{'e2/e4':>8}{'e4/e8':>8}{'e1/e8':>8}  1cm  plan  e1/e8>=8")
mins = {}
for case, var, T, e, src in rows:
    r24, r48, r18 = e[2] / e[4], e[4] / e[8], e[1] / e[8]
    a = e[1] <= 0.01
    b = (r24 >= 8 and r48 >= 8) if case == 'f9iss' else None
    c = r18 >= 8
    print(f"{case:<16}{var:<12}{T:>5}{e[1]:>11.3e}{e[2]:>11.3e}{e[4]:>11.3e}{e[8]:>11.3e}{r24:>8.2f}{r48:>8.2f}{r18:>8.1f}  {'ok ' if a else 'BAD'}  {'-   ' if b is None else ('ok  ' if b else 'BAD ')}  {'ok' if c else 'BAD'}")
    k = (case, 'Z' in var)
    mins.setdefault(k, {'e1max': 0, 'r18min': 1e99, 'r24min_120': 1e99, 'r48min_120': 1e99})
    m = mins[k]; m['e1max'] = max(m['e1max'], e[1]); m['r18min'] = min(m['r18min'], r18)
    if T == 120: m['r24min_120'] = min(m['r24min_120'], r24); m['r48min_120'] = min(m['r48min_120'], r48)
print()
for (case, held), m in mins.items():
    print(f"{case:<16} {'held-force break' if held else 'all other variants'}: max e1 {m['e1max']:.3e} m; min e1/e8 {m['r18min']:.1f}; at T+120 min e2/e4 {m['r24min_120']:.2f}, min e4/e8 {m['r48min_120']:.2f}")
