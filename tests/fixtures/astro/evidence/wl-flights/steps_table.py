"""W-L 4d (revision of 2026-12-01): where the time of a fleet flight goes.

    python3 steps_table.py times <out dir>   the 27 rows' flying time on today's tree, Ga and Gac, uninstrumented
                                             (time-<tree>-<k>.json from fleet.test.ts.txt), three rounds
    python3 steps_table.py steps <out dir>   steps, force evaluations and milliseconds by phase on T, GaT, GacT
                                             (steps-<tree>-<k>.json from steps.test.ts.txt), medians of three rounds
"""
import json, sys, statistics as st

mode, d = sys.argv[1], sys.argv[2]
load = lambda name: json.load(open(f'{d}/{name}.json'))
TREES = {'T': 'today + T', 'GaT': 'Ga + T', 'GacT': 'Gac + T'}
TWIN = {'T': 'time-base-1', 'GaT': 'time-Ga-1', 'GacT': 'time-Gac-1'}

if mode == 'times':
    base = None
    print('| tree | 27 rows, s (3 rounds) | median s | × today | per row, ms more than today (median) |')
    print('|---|---|---|---|---|')
    for t, label in (('base', 'today'), ('Ga', 'Ga (general fieldAcceleration at degree 2)'), ('Gac', 'Gac (closed-form J2, EGM2008 constants)')):
        tot = [sum(r['wallMs'] for r in load(f'time-{t}-{k}')) / 1e3 for k in (1, 2, 3)]
        m = st.median(tot)
        base = base or m
        print(f"| {label} | {', '.join(f'{x:.2f}' for x in tot)} | {m:.2f} | {m / base:.2f} | {(m - base) * 1e3 / 27:+.0f} |")
    ga, gac, b = ({r['key']: r for r in load(f'time-{t}-1')} for t in ('Ga', 'Gac', 'base'))
    same = sum(1 for k in ga if ga[k]['hash'] == gac[k]['hash'])
    print(f"\nGa's and Gac's hashes (the two formulas round differently): {same} of 27 equal; Gac against today: {sum(1 for k in b if b[k]['hash'] != gac[k]['hash'])} of 27 moved")

if mode == 'steps':
    runs = {t: [load(f'steps-{t}-{k}') for k in (1, 2, 3)] for t in TREES}
    # the instrument changes no number: each instrumented tree against its uninstrumented twin
    for t, twin in TWIN.items():
        tw = {r['key']: r['hash'] for r in load(twin)}
        eq = sum(1 for r in runs[t][0] if r['hash'] == tw[r['key']])
        rec = sum(1 for r in runs[t][0] if r['hash'] == r['recorded'])
        print(f"{TREES[t]}: {eq} of 27 hashes equal to the uninstrumented twin ({twin}); {rec} of 27 equal to the recorded D01 hashes")
    a = {r['key']: r for r in runs['GaT'][0]}; c = {r['key']: r for r in runs['GacT'][0]}
    print(f"Ga + T and Gac + T: the same steps and force evaluations, by phase and context, in {sum(1 for k in a if a[k]['n'] == c[k]['n'] and a[k]['ev'] == c[k]['ev'])} of 27 rows")
    phases = ['main:prelaunch', 'main:ascent', 'main:burn', 'main:coast', 'main:orbit', 'debris', 'rest']

    def totals(rows, field):
        out = {}
        for r in rows:
            for k, v in r[field].items():
                out[k] = out.get(k, 0) + v
        return out
    print('\nThe 27 rows together. Steps and force evaluations are the same in every round; milliseconds are the median of three rounds.')
    print("Force evaluations by the context they are made in; a ' J2' suffix would mark a closure built with useJ2 = true (stepOrbit's).")
    print('| tree | wall s (median) | phase | steps | force evaluations | ms (median) |')
    print('|---|---|---|---|---|---|')
    for t in TREES:
        wall = st.median(sum(r['wallMs'] for r in rows) for rows in runs[t]) / 1e3
        n = totals(runs[t][0], 'n'); ev = totals(runs[t][0], 'ev')
        ms = {p: st.median(totals(rows, 'ms').get(p, 0) for rows in runs[t]) for p in phases}
        for p in phases:
            evp = sum(v for k, v in ev.items() if k.split(' ')[0] == p)
            print(f"| {TREES[t]} | {wall:.2f} | {p} | {n.get(p, '')} | {evp} | {ms[p]:.0f} |")
        inside = sum(ms.values())
        print(f"| {TREES[t]} | {wall:.2f} | outside stepOnce (suggestedDt, the sampler, the loop) | | {sum(v for k, v in ev.items() if k.startswith('outside'))} | {wall * 1e3 - inside:.0f} |")
        print(f"| {TREES[t]} | | keys seen | | {sorted(ev)} | |")
    print('\nPer row, a few rows (round 1; ms are of that round): steps, evaluations (ascent+burn+coast+orbit / debris), ms (main / debris / rest), debris pieces')
    print('| row | tree | wall ms | steps | evaluations, vehicle / debris | ms main / debris / rest | debris pieces |')
    print('|---|---|---|---|---|---|---|')
    for key in ('falcon9/leo/50', 'soyuz21b/leo/50', 'ariane64/gto/50', 'h3/leo/50', 'pslvxl/sso/50', 'saturnv/leo/50'):
        for t in TREES:
            r = next(x for x in runs[t][0] if x['key'] == key)
            steps = sum(r['n'].values())
            evv = sum(v for k, v in r['ev'].items() if k.startswith('main:')); evd = sum(v for k, v in r['ev'].items() if k.startswith('debris'))
            msm = sum(v for k, v in r['ms'].items() if k.startswith('main:'))
            print(f"| {key} | {TREES[t]} | {r['wallMs']:.0f} | {steps} | {evv} / {evd} | {msm:.0f} / {r['ms'].get('debris', 0):.0f} / {r['ms'].get('rest', 0):.0f} | {r['debris']} |")
