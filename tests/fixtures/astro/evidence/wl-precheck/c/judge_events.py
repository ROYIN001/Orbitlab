#!/usr/bin/env python3
"""Pre-check C, part A: judge the proposed events-case assertions on each row and variant.
Usage: judge_events.py <events jsonl> [variant ...]
Assertions (bounds in s):
  E1  every known instant (start-up end after T+0, tail-off end, thrust step and ramp end, engine event, jettison,
      timed fairing, strap-on throttle step, commanded cut-off, hot-stage light) within 1e-6 of a step end
  E1b where the flight acts on it: the strap-on throttle step's first clamped step, the engine event's and the
      jettison's counter, start within 1e-6 of the instant; the timed fairing goes at a step end in [I, I + 1e-6]
  E2  each depletion (core, strap-on): the step that sets burnedOut ends within 1e-6 of
      t_d = t0 + (u0 - tailoffReserve(e, flow)) / flow; cutoffTime and the cut-off event within 1e-6 of t_d
      (a commanded cut-off: the same against the command-clock instant)
  E3  each separation after a cut-off with delay > 0: at t_I + delay within 1e-6 (event time and due time)
  E4  release at T+0 within 1e-9 (rows whose first stage lights before T+0)
  E5  placard fairing: jettison step end meets the rule, the step end before does not, and the binding quantity's
      crossing (linear between those two step ends) within 1e-6 of the jettison step end
"""
import json, sys
B1, B9 = 1e-6, 1e-9
LIQ_FIRST = {'f9iss', 'falcon9/leo/50', 'soyuz21b/leo/50', 'protonm/gto/50', 'angaraa5/leo/25', 'falconheavy/leo/50', 'apollo11'}
HF, QL = 1135.0, 1100.0
want = sys.argv[2:]
rows = {}
for line in open(sys.argv[1]):
    r = json.loads(line)
    if want and r['variant'] not in want: continue
    res = {}
    # E1
    kinds = {'startupEnd', 'tailoffEnd', 'thrustStep', 'thrustRampEnd', 'engineEvent', 'jettison', 'fairingTimed', 'throttleWithBoosters', 'cutoffAt', 'hotLight', 'boosterCutoff'}
    e1 = [(abs(i['dist']), i['kind']) for i in r['instants'] if i['kind'] in kinds and not i['prelaunch']]
    res['E1'] = max(e1) if e1 else (None, '')
    e1b = []
    for i in r['instants']:
        if 'appliedFromMinusI' in i and i['appliedFromMinusI'] is not None:
            e1b.append((abs(i['appliedFromMinusI']) if i['appliedFromMinusI'] == i['appliedFromMinusI'] else float('inf'), i['kind']))
    f = r['fairing']
    if f and f.get('jettisonMinusTimed') is not None:
        jm = f['jettisonMinusTimed']
        e1b.append((jm if jm >= 0 else float('inf'), 'fairingTimed'))
    res['E1b'] = max(e1b) if e1b else (None, '')
    # E2
    e2 = []
    for c in r['cutoffs']:
        if c['how'] in ('depletion', 'commanded'):
            e2.append((abs(c['stepEndMinusI']), 'stepEnd ' + c['what']))
            e2.append((abs(c['cutoffTimeMinusI']), 'cutoffTime ' + c['what']))
            if c['evtMinusI'] is not None: e2.append((abs(c['evtMinusI']), 'event ' + c['what']))
    res['E2'] = max(e2) if e2 else (None, '')
    # E3
    e3 = []
    for c in r['cutoffs']:
        if c['delay'] and c['delay'] > 0:
            for k in ('sepDueMinus', 'sepActMinus'):
                if c[k] is not None: e3.append((abs(c[k]), k + ' ' + c['what']))
    res['E3'] = max(e3) if e3 else (None, '')
    # E4
    res['E4'] = (abs(r['liftoff']), 'liftoff') if r['case'] in LIQ_FIRST else (None, 'solid ignition at T+0')
    # E5
    if f and f['start'].get('timed') is None:
        a, b = f['start'], f['end']
        ok_end, ok_prev = b['met'], not a['met']
        # binding quantity: the one whose condition flips in the jettison step
        cross = None
        for q, thr in (('hf', HF), ('q', QL)):
            if a[q] >= thr and b[q] < thr:
                tc = a['t'] + (thr - a[q]) / (b[q] - a[q]) * (b['t'] - a['t']); cross = (b['t'] - tc, q)
        for q, thr in (('alt', a['back']),):
            if a[q] < thr <= b[q]:
                tc = a['t'] + (thr - a[q]) / (b[q] - a[q]) * (b['t'] - a['t']); cross = (b['t'] - tc, 'backstop')
        if a['alt'] < a['floor'] <= b['alt']:
            tc = a['t'] + (a['floor'] - a['alt']) / (b['alt'] - a['alt']) * (b['t'] - a['t']); cross = (b['t'] - tc, 'floor')
        res['E5'] = (ok_end, ok_prev, cross, b['t'] - a['t'], (HF - b['hf']) / HF)
    else:
        res['E5'] = None
    rows.setdefault(r['variant'], {})[r['case']] = res

def verdict(name, x):
    if name == 'E5':
        if x is None: return '-'
        ok_end, ok_prev, cross, dt, rel = x
        c = cross[0] if cross else float('inf')
        good = ok_end and ok_prev and c <= B1
        return f"{'pass' if good else 'FAIL'} (end met {ok_end}, prev met {not ok_prev}, end - crossing {c:.2e} s [{cross[1] if cross else '?'}], step {dt:.2e} s, hf past limit {rel:.1e})"
    v, what = x
    if v is None: return '-'
    bound = B9 if name == 'E4' else B1
    return f"{'pass' if v <= bound else 'FAIL'} {v:.3e} ({what})"
for variant, cases in rows.items():
    print(f"\n### {variant}")
    for case, res in cases.items():
        print(f"  {case}")
        for k in ('E1', 'E1b', 'E2', 'E3', 'E4', 'E5'):
            print(f"    {k:<4} {verdict(k, res[k])}")
