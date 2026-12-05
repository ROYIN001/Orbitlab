#!/usr/bin/env python3
"""Classify the discrete changes of a per-step log (events.test.ts.txt output) as landed on a step boundary or
strictly inside a step. Usage: classify_events.py events-base.jsonl [until_s]

What each kind means:
  pending       an action the simulation scheduled (stageSep, ignition, boosterSep, burnStart...): landed when it
                fired at its due time (|at - due| < 1e-9 s)
  depletion     consume() found the usable propellant at the tail-off reserve at a step's end; `frac` is where in that
                step it was crossed (0..1, from the propellant at the step start and the flow): inside unless frac == 1
  phase         the guidance changed phase (vertical -> kick -> gravityTurn -> closedLoop) at a step start, on a
                condition crossed somewhere in the step before: inside unless the condition was exactly met
  throttle      the commanded throttle changed at a step start (max-Q bucket edge, load relief, acceleration limit):
                a bucket edge is a condition crossed in the step before; the acceleration limit changes every step
  fairing       jettisoned at a step's end on a rule evaluated on the step's start values (placard) or on t >= sepTime
  transient     start-up or tail-off over (inTransient false at a step's end)
  status        ascent -> coast/orbit (cut-off judged at a step's end), coast -> burn (pending), burn -> ...
"""
import json
import sys
from collections import Counter, defaultdict

path = sys.argv[1]
until = float(sys.argv[2]) if len(sys.argv) > 2 else 1e12
rows = defaultdict(list)
for line in open(path):
    rows[json.loads(line)['case']].append(json.loads(line))

STARTUP = {'liquid': 1.0, 'solid': 0.3}
for case, recs in rows.items():
    out = []
    counts = Counter()
    accel_steps = 0
    prev_step = None
    for o in recs:
        if 'ev' in o:
            e = o['ev']
            if e['kind'] == 'pending':
                if e['at'] > until:
                    continue
                landed = abs(e['at'] - e['due']) < 1e-9
                out.append((e['at'], f"pending {e['label']}", 'landed' if landed else f"late by {e['at'] - e['due']:.3g} s"))
                counts['pending landed' if landed else 'pending NOT landed'] += 1
            elif e['kind'] in ('coreBurnout', 'boosterBurnout'):
                if e['t0'] > until:
                    continue
                f = e['frac']
                inside = 0 < f < 1 - 1e-9
                what = 'commanded cut-off' if e.get('cmd') else 'depletion'
                out.append((e['t0'] + e['dt'], f"{e['kind']} ({what}{', ' + e['name'] if 'name' in e else ''})",
                            f"inside the step at {f:.3f} of it" if inside else 'on the boundary'))
                counts[f"{e['kind']} {'inside' if inside else 'landed'}"] += 1
            continue
        if 'end' in o:
            continue
        t0, dt = o['t0'], o['dt']
        if t0 > until:
            break
        pre, post = o['pre'], o['post']
        for k in o['changed']:
            a, b = pre[k], post[k]
            if k == 'ph':
                out.append((t0, f"guidance phase {a} -> {b}", 'decided at this step start; condition crossed inside the step before'))
                counts['phase switch inside'] += 1
            elif k == 'thr':
                if pre['st'] == 'ascent' and a in (0.75, 1) and b in (0.75, 1) and a != b:
                    counts['bucket edge inside'] += 1
                elif pre['st'] == 'ascent' and 0 < a <= 1 and 0 < b < 1:
                    accel_steps += 1
                    continue
                else:
                    counts['throttle other'] += 1
                out.append((t0, f"throttle {a:.4g} -> {b:.4g} ({pre['st']})", 'held over the step; edge crossed inside the step before' if pre['st'] == 'ascent' and b in (0.75, 1) and a in (0.75, 1) else 'held over the step'))
            elif k == 'fair':
                out.append((t0 + dt, 'fairing jettisoned', 'at this step end, on the step start values; the rule was met inside a step'))
                counts['fairing inside'] += 1
            elif k == 'tr':
                out.append((t0 + dt, f"transient {'starts' if b else 'over'}", 'step end (L would land it)'))
                counts['transient flag'] += 1
            elif k == 'st':
                out.append((t0 + dt, f"status {a} -> {b}", 'judged at this step end'))
                counts['status change'] += 1
            elif k in ('idx', 'b', 'bo', 'co', 'ign', 'ee', 'jd', 'hot', 'pay'):
                out.append((t0 + dt, f"{k}: {a} -> {b}", ''))
    print(f"\n== {case} (until T+{until:g} s)")
    for t, what, how in sorted(out, key=lambda x: x[0]):
        print(f"  T{t:+10.4f}  {what:55s} {how}")
    print(f"  acceleration-limit throttle: changed at {accel_steps} step starts (held over each step)")
    print('  counts: ' + ', '.join(f'{k}: {v}' for k, v in sorted(counts.items())))
