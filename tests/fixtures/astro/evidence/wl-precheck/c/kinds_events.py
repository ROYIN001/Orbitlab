#!/usr/bin/env python3
"""Pre-check C, part A: per kind of known instant, the largest distance to the nearest step end (after T+0) on each row,
for the variants given, plus the depletion, separation and fairing figures. Usage: kinds_events.py <jsonl> variant ..."""
import json, sys
want = sys.argv[2:]
short = {'f9iss': 'F9iss', 'falcon9/leo/50': 'F9', 'ariane64/gto/50': 'A64', 'vegac/sso/50': 'VgC', 'soyuz21b/leo/50': 'Soy',
         'protonm/gto/50': 'Pro', 'angaraa5/leo/25': 'Ang', 'falconheavy/leo/50': 'FH', 'apollo11': 'AS506'}
R = {}
for line in open(sys.argv[1]):
    r = json.loads(line)
    if r['variant'] in want: R[(r['variant'], r['case'])] = r
cases = list(short)
for v in want:
    print(f"\n## {v}: per kind, max |instant - nearest step end| (s) after T+0, by row (blank: the kind does not occur)")
    kinds = sorted({i['kind'] for (vv, c), r in R.items() if vv == v for i in r['instants'] if not i['prelaunch']})
    print(f"{'kind':<22}" + ''.join(f"{short[c]:>10}" for c in cases))
    for k in kinds:
        cells = []
        for c in cases:
            r = R.get((v, c))
            xs = [abs(i['dist']) for i in r['instants'] if i['kind'] == k and not i['prelaunch']] if r else []
            cells.append(f"{max(xs):>10.2e}" if xs else f"{'':>10}")
        print(f"{k:<22}" + ''.join(cells))
    print(f"{'(applied from - I)':<22}" + ''.join(
        f"{max([abs(i['appliedFromMinusI']) for i in R[(v, c)]['instants'] if 'appliedFromMinusI' in i] or [float('nan')]):>10.2e}" if (v, c) in R else f"{'':>10}" for c in cases))
    for key, lab in (('frac', 'depletion: fraction of its step'), ('stepEndMinusI', 'burnout step end - t_d'), ('cutoffTimeMinusI', 'cutoffTime - t_d'),
                     ('evtMinusI', 'cut-off event - t_d'), ('sepDueMinus', 'sep due - (t_d + delay)'), ('sepActMinus', 'sep at - (t_d + delay)')):
        cells = []
        for c in cases:
            r = R.get((v, c))
            xs = [x[key] for x in r['cutoffs'] if x['how'] == 'depletion' and x[key] is not None] if r else []
            if key.startswith('sep'): xs = [x[key] for x in r['cutoffs'] if x['how'] == 'depletion' and x[key] is not None and x['delay'] > 0] if r else []
            cells.append(f"{(min(xs) if key == 'frac' else max(xs, key=abs)):>10.3g}" if xs else f"{'-':>10}")
        print(f"{lab:<22}"[:22] + ''.join(cells) + f"   {lab}")
    cells = []
    for c in cases:
        r = R.get((v, c)); cells.append(f"{r['liftoff']:>10.3g}" if r else '')
    print(f"{'release (evt.liftoff)':<22}" + ''.join(cells))
