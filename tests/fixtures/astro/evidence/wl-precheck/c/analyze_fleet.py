#!/usr/bin/env python3
"""Tables from fleet.test.ts.txt outputs. Usage: analyze_fleet.py fleet-k1.jsonl fleet-kn.jsonl > fleet-tables.txt

Table 1: each variant at k = 1 against today's flight (base, k = 1), over the 27 rows.
Table 2: the all-numerical variant row by row.
Table 3: how far each row's insertion moves when the step is halved (base, LS, LSDEGFPQ at k = 1, 2, 4, 8).
"""
import json
import statistics as st
import sys
from collections import defaultdict

k1 = [json.loads(l) for l in open(sys.argv[1])]
kn = [json.loads(l) for l in open(sys.argv[2])] if len(sys.argv) > 2 else []

# base is flown first and last; the first pass carries the warm-up, so wall time uses the last
runs = defaultdict(dict)
seen_base = set()
for r in k1:
    key = (r['variant'], r['k'])
    if r['variant'] == 'base' and r['key'] in seen_base:
        runs[('base-again', 1)][r['key']] = r
        continue
    if r['variant'] == 'base':
        seen_base.add(r['key'])
    runs[key][r['key']] = r
for r in kn:
    runs[(r['variant'], r['k'])][r['key']] = r

base = runs[('base', 1)]
rows = list(base.keys())


def wrap(d):
    return (d + 180) % 360 - 180


def deltas(a, b, field):
    """|delta| of pe, ap (km), inc, node (deg) between two runs of a row, at `field` ('ins' or 'end')."""
    if not a.get(field) or not b.get(field):
        return None
    x, y = a[field], b[field]
    return [abs(x['pe'] - y['pe']), abs(x['ap'] - y['ap']), abs(x['inc'] - y['inc']), abs(wrap(x['raan'] - y['raan']))]


def gate_ok(r):
    return len(r['gate']) == 0


def summarize(variant, k=1):
    v = runs[(variant, k)]
    ref_wall = sum(r['ms'] for r in runs[('base-again', 1)].values()) if ('base-again', 1) in runs else sum(r['ms'] for r in base.values())
    ref_steps = sum(r['steps'] for r in base.values())
    status_changed = [k_ for k_ in rows if v[k_]['status'] != base[k_]['status']]
    gate = sum(gate_ok(v[k_]) for k_ in rows)
    flips = [k_ for k_ in rows if gate_ok(v[k_]) != gate_ok(base[k_])]
    ins = [deltas(v[k_], base[k_], 'ins') for k_ in rows]
    ins = [d for d in ins if d is not None]
    end = [deltas(v[k_], base[k_], 'end') for k_ in rows if v[k_]['status'] == 'orbit' and base[k_]['status'] == 'orbit']
    end = [d for d in end if d is not None]
    steps = sum(r['steps'] for r in v.values())
    wall = sum(r['ms'] for r in v.values())

    def med_max(ds, i):
        vals = [d[i] for d in ds]
        if not vals:
            return 'n/a'
        j = max(range(len(ds)), key=lambda q: vals[q])
        return f"{st.median(vals):.3g} / {max(vals):.3g}"
    return (f"| {variant} | {len(status_changed)} | {gate} ({', '.join(flips) if flips else 'no row flips'}) | "
            f"{med_max(ins, 0)} | {med_max(ins, 1)} | {med_max(ins, 2)} | {med_max(ins, 3)} | "
            f"{med_max(end, 0)} | {med_max(end, 1)} | "
            f"{steps:,} ({steps / ref_steps:.3f}) | {wall / 1000:.1f} s ({wall / ref_wall:.2f}) |")


print('Table 1. Each variant at k = 1 (today\'s step schedule) against today\'s flight, 27 D01 rows.')
print('Insertion = osculating elements at the first step that leaves ascent for coast or orbit; end = at sim.done (rows in orbit in both).')
print('Cells "median / max" of |delta| over the rows; pe, ap in km, i and node in degrees.\n')
print('| Variant | Rows whose end status changes | Today\'s gate passes (rows that flip) | ins. pe | ins. ap | ins. i | ins. node | end pe | end ap | Steps (x today) | Wall (x today) |')
print('|---|---|---|---|---|---|---|---|---|---|---|')
order = ['base-again'] + [v for v in dict.fromkeys(r['variant'] for r in k1) if v != 'base']
for variant in order:
    if (variant, 1) in runs:
        print(summarize(variant))
ref_wall = sum(r['ms'] for r in runs[('base-again', 1)].values())
print(f"\nToday's flight: {sum(r['steps'] for r in base.values()):,} steps; wall {sum(r['ms'] for r in base.values()) / 1000:.2f} s on its first pass, "
      f"{ref_wall / 1000:.2f} s on its second (the second is the reference for the wall column). Gate passes today: {sum(gate_ok(r) for r in base.values())} of 27.")

print('\nTable 2. LSDEGFPQ (all numerical changes together) row by row against today, k = 1. Insertion elements; end status; gate.\n')
print('| Row | Status (today) | Ins. pe x ap km today | Delta pe, ap km | Delta i deg | Delta node deg | Ins. time s (delta) | Gate today -> variant |')
print('|---|---|---|---|---|---|---|---|')
v = runs.get(('LSDEGFPQ', 1))
for k_ in (rows if v else []):
    b, x = base[k_], v[k_]
    if b.get('ins') and x.get('ins'):
        d = [x['ins']['pe'] - b['ins']['pe'], x['ins']['ap'] - b['ins']['ap'], x['ins']['inc'] - b['ins']['inc'], wrap(x['ins']['raan'] - b['ins']['raan'])]
        ins = f"{b['ins']['pe']:.1f} x {b['ins']['ap']:.1f} | {d[0]:+.3f}, {d[1]:+.3f} | {d[2]:+.4f} | {d[3]:+.4f} | {b['insT']:.2f} ({x['insT'] - b['insT']:+.2f})"
    else:
        ins = 'no insertion | | | | '
    st_ = b['status'] if b['status'] == x['status'] else f"{b['status']} -> {x['status']}"
    g = ('pass' if gate_ok(b) else 'fail') + ' -> ' + ('pass' if gate_ok(x) else 'fail: ' + '; '.join(x['gate']))
    print(f"| {k_} | {st_} | {ins} | {g} |")

if kn:
    print('\nTable 3. Insertion convergence: |x(k) - x(8)| over the rows that insert at every k (median / max); pe, ap km, node deg.')
    print('A first-order flight halves these with each halving of the step; a fourth-order one divides them by 16.\n')
    print('| Variant | k | rows | ins. pe | ins. ap | ins. node | ins. time s |')
    print('|---|---|---|---|---|---|---|')
    for variant in ['base', 'LS', 'LSDEGFPQ']:
        ref = runs.get((variant, 8))
        if not ref:
            continue
        for k in [1, 2, 4]:
            cur = runs[(variant, k)]
            ds, ts = [], []
            for k_ in rows:
                if cur.get(k_, {}).get('ins') and ref.get(k_, {}).get('ins'):
                    ds.append(deltas(cur[k_], ref[k_], 'ins'))
                    ts.append(abs(cur[k_]['insT'] - ref[k_]['insT']))
            if not ds:
                continue
            mm = lambda i: f"{st.median([d[i] for d in ds]):.3g} / {max(d[i] for d in ds):.3g}"
            print(f"| {variant} | {k} | {len(ds)} | {mm(0)} | {mm(1)} | {mm(3)} | {st.median(ts):.3g} / {max(ts):.3g} |")
