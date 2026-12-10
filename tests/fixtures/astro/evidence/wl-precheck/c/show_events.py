#!/usr/bin/env python3
"""Pre-check C, part A: print the events probe's records. Usage: show_events.py <jsonl> [variant ...] [--case c]"""
import json, sys
args = sys.argv[2:]
cases = [a.split('=', 1)[1] for a in args if a.startswith('--case=')]
variants = [a for a in args if not a.startswith('--')]
def g(x, n=3):
    if x is None: return '-'
    if isinstance(x, (int, float)):
        if x == 0: return '0'
        if abs(x) < 1e-3 or abs(x) >= 1e5: return f'{x:.{n}e}'
        return f'{x:.{n+3}g}'
    return str(x)
for line in open(sys.argv[1]):
    r = json.loads(line)
    if variants and r['variant'] not in variants: continue
    if cases and r['case'] not in cases: continue
    print(f"== {r['case']} {r['variant']}: steps {r['steps']}, end T+{r['end']:.2f} {r['status']}, liftoff {g(r['liftoff'])}, last prelaunch step end {g(r['lastPrelaunchStepEnd'])}")
    for c in r['cutoffs']:
        print(f"  cut   {c['what']:<28} {c['how']:<10} tI {c['tI']:.6f}  step [{c['t0']:.6f}, {c['t1']:.6f}] frac {g(c['frac'])}  end-tI {g(c['stepEndMinusI'])}  "
              f"(u_end-R)/flow {g(c['uEndMinusR_s'])} s  cutoffTime-tI {g(c['cutoffTimeMinusI'])}  evt-tI {g(c['evtMinusI'])}  delay {c['delay']}  "
              f"sepDue-(tI+d) {g(c['sepDueMinus'])}  sepAct-(tI+d) {g(c['sepActMinus'])}")
    for i in r['instants']:
        extra = (f"  levels {i['levels']}" if 'levels' in i else '') + (f"  applied from step start - I: {g(i['appliedFromMinusI'])}" if 'appliedFromMinusI' in i else '')
        print(f"  inst  {i['kind']:<20} {i['what']:<32} t {i['t']:.6f}  nearest step end {g(i['signed'])}{' (prelaunch)' if i['prelaunch'] else ''}{extra}")
    f = r['fairing']
    if f:
        a, b = f['start'], f['end']
        print(f"  fair  jettison T+{f['jettisonT']:.7f} (step from {f['stepT0']:.7f}); first step end meeting the rule minus jettison step end (steps): {f['firstMetIdxMinusJettisonIdx']}; jettison - timed {g(f['jettisonMinusTimed'])}")
        for nm, x in (('start', a), ('end', b)):
            print(f"        {nm:<5} alt {x['alt']:.3f} m  q {x['q']:.6g} Pa  hf {x['hf']:.8g} W/m2  rho {x['rho']:.6g}  va {x['va']:.4f}  floor {x['floor']:.0f} back {x['back']:.0f} timed {x.get('timed')}  met {x['met']}")
        print(f"        crossing fraction in the jettison step: {f['crossing']}")
        print(f"        passed by checkFairing minus the state after the step (alt, q, rho, va): end {f['hookEndMinusState']}  start {f['hookStartMinusPrevState']}")
    late = [p for p in r['pending'] if abs(p['lateBy']) > 1e-9]
    print(f"  pending fired: {len(r['pending'])}; late by > 1e-9 s: " + ', '.join(f"{p['label']}@{p['due']:.4f} late {g(p['lateBy'])}" for p in late))
