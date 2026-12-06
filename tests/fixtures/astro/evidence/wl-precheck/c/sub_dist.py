#!/usr/bin/env python3
"""Pre-check C, part B: the distribution over grid alignments of the sub-step case's quantities, per row and checkpoint,
with and without the 86 km step (J), and the held-force break (Z) apart.
Usage: sub_dist.py <conv output> ...  (harness sub, reference k = 64)"""
import re, sys
rows = []
for path in sys.argv[1:]:
    cur = None; T = None; ks = []
    for line in open(path):
        m = re.match(r'== (\S+)\s+variant (\S+)\s+harness (\S+)', line)
        if m: cur = m.groups(); continue
        if line.startswith('steps to'): ks = [int(x) for x in re.findall(r'k=(\d+):', line)]; continue
        m = re.match(r'T\+(\d+) s', line)
        if m: T = int(m.group(1)); continue
        if line.startswith('  |dr| m') and cur and cur[2] == 'sub' and T in (120, 300, 500):
            e = dict(zip(ks, [float(x) for x in re.findall(r'k=\d+: ([0-9.e+-]+)', line)]))
            rows.append((cur[0], cur[1], T, e))
def group(var):
    if 'Z' in var: return 'held-force break'
    if var.startswith('LSHF'): return 'J' if 'J' in var else 'noJ'
    return 'J' if 'J' in var else 'noJ'
out = {}
for case, var, T, e in rows:
    g = group(var)
    out.setdefault((case, g), []).append((T, var, e))
print("Per row, over every alignment run (base, H, LSHF*, O1-O7, Y01-Y19), without and with the 86 km step:")
print("max e1, max e8 (m) at T+120/300/500; min e1 at T+500; min e1/e8; F9's min e2/e4 and e4/e8 at T+120; count of alignments")
for (case, g), lst in sorted(out.items()):
    if g == 'held-force break':
        print(f"  {case:<16} {g:<16} min e1 {min(e[1] for _, _, e in lst):.3g} m (every checkpoint)"); continue
    e1max = max(e[1] for _, _, e in lst); e8max = max(e[8] for _, _, e in lst)
    e1min500 = min(e[1] for T, _, e in lst if T == 500)
    r18 = min(e[1] / e[8] for _, _, e in lst)
    w = max(lst, key=lambda x: x[2][1])
    n = len({v for _, v, _ in lst})
    s = f"  {case:<16} {g:<4} n={n:<3} max e1 {e1max:.3e} ({w[1]} T+{w[0]}), max e8 {e8max:.3e}, min e1@500 {e1min500:.3e}, min e1/e8 {r18:.2f}"
    if case == 'f9iss':
        r24 = min(e[2] / e[4] for T, _, e in lst if T == 120); r48 = min(e[4] / e[8] for T, _, e in lst if T == 120)
        nbad = sum(1 for T, _, e in lst if T == 120 and not (e[2] / e[4] >= 8 and e[4] / e[8] >= 8))
        s += f", T+120 min e2/e4 {r24:.2f} min e4/e8 {r48:.2f} (plan's ratios fail at {nbad} of {sum(1 for T,_,_ in lst if T == 120)})"
    n1 = sum(1 for _, _, e in lst if e[1] > 0.01)
    s += f"; e1 > 1 cm at {n1} of {len(lst)} checkpoints"
    print(s)
