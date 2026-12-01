"""W-L air/field measurement: every table of tables.txt, from run_all.sh's outputs.

    python3 air_tables.py <out dir> [<repository root>] > tables.txt

Sections: the checks (today's tree flown again; the instruments; the fast field's identity in flight), the cost of one
evaluation (bench-2..4.json, median of the three runs' medians), the fleet's flying time (time-<tree>-<k>.json, three
rounds), where the evaluations fall and the time goes (bands-<tree>-<k>.json), how the fleet, the placement and lesson
flights and Apollo move (time-<tree>-1.json, <tree>-flights.json, <tree>-apollo.json, Ad-*.json), what the debris did,
the in-flight re-entry (…-decay.json), the Earth-orientation table, the builds (budget-, bytes-, closure-, map-<tree>),
and the unit runs (unit-<tree>.log). Each section says which files it reads.
"""
import json, math, os, re, statistics as st, sys

D = sys.argv[1]
REPO = sys.argv[2] if len(sys.argv) > 2 else None
ex = lambda name: os.path.exists(f'{D}/{name}')
load = lambda name: json.load(open(f'{D}/{name}'))
km = lambda x: '—' if x is None else f'{x / 1e3:.1f}'
GATED_OUT = {'angaraa5/leo/25'}


def fleet(name):
    return {r['key']: r for r in load(name)}


def head(t):
    print(f'\n== {t} ==')


def gated(rows):
    return [k for k, r in rows.items() if not r['excl'] and k not in GATED_OUT]


def summary(label, base, var):
    both = [k for k in base if base[k]['status'] == 'orbit' and var[k]['status'] == 'orbit']
    moved = sum(1 for k in var if var[k]['hash'] != var[k]['recorded'])
    g = sum(1 for k in var if not var[k]['fails'])
    gp = sum(1 for k in var if var[k]['physFails'] == [])
    mx = lambda vals: max([abs(v) for v in vals] or [float('nan')])
    dpe = mx([var[k]['pe'] - base[k]['pe'] for k in both]); dap = mx([var[k]['ap'] - base[k]['ap'] for k in both])
    di = mx([var[k]['i'] - base[k]['i'] for k in both])
    dn = mx([((var[k]['raan'] - base[k]['raan'] + 180) % 360) - 180 for k in both])
    gk = gated(base)
    dv = [var[k]['dvLeft'] - base[k]['dvLeft'] for k in gk]
    lost = [k for k in base if not base[k]['fails'] and var[k]['fails']]
    f3 = lambda x: f'{x:.3g}' if x < 0.01 else f'{x:.3f}'
    print(f"| {label} | {moved} of {len(var)} | {g} | {gp} | {f3(dpe)} / {f3(dap)} | {di:.3g} | {dn:.3g} | {st.mean(dv):+.3f} ({min(dv):+.2f} to {max(dv):+.2f}) | {', '.join(lost) or 'none'} |")


def summary_head():
    print('| tree against today | fleet hashes moved | today\'s gate (21 today) | gate on the physical apsides (8 today) | largest abs Δ osc. perigee / apogee, m (rows in orbit in both) | largest abs Δi, ° | largest abs Δnode, ° | mean Δ(Δv left), 19 gated rows, m/s (range) | rows the gate loses |')
    print('|---|---|---|---|---|---|---|---|---|')


def rowtable(base, var):
    print('| row | excl | status | osc. pe × ap km | Δpe, Δap m | i° (Δ°) | node Δ° | last cut-off s (Δ) | Δv left m/s (Δ) | max-Q Pa (Δ) | gate | debris: outcomes |')
    print('|---|---|---|---|---|---|---|---|---|---|---|---|')
    for k in base:
        x, y = base[k], var[k]
        lc = lambda r: ([t for kk, t in r['cutoffs'] if kk in ('evt.seco', 'evt.burnComplete')] or [None])[-1]
        l1, l2 = lc(x), lc(y)
        dl = f'{l2} ({l2 - l1:+.3f})' if l1 is not None and l2 is not None else f'{l2}'
        node = ((y['raan'] - x['raan'] + 180) % 360) - 180
        gate = 'pass' if not y['fails'] else 'fail: ' + '; '.join(y['fails'])
        print(f"| {k} | {x['excl']} | {y['status']} | {km(y['pe'])} × {km(y['ap'])} | {y['pe'] - x['pe']:+.1f}, {y['ap'] - x['ap']:+.1f} | {y['i']:.3f} ({y['i'] - x['i']:+.5f}) | {node:+.4f} | {dl} | {y['dvLeft']:.1f} ({y['dvLeft'] - x['dvLeft']:+.2f}) | {y['maxQ']:.0f} ({y['maxQ'] - x['maxQ']:+.1f}) | {gate} | {outcomes(y)} |")


def outcomes(r):
    c = {}
    for d in r['debris']:
        o = d['outcome'] or ('falling' if d['alive'] else 'gone (3 h)')
        c[o] = c.get(o, 0) + 1
    return ', '.join(f'{k} {v}' for k, v in sorted(c.items()))


def gc_km(a, b):
    la1, lo1, la2, lo2 = map(math.radians, (a['lat'], a['lon'], b['lat'], b['lon']))
    h = math.sin((la2 - la1) / 2) ** 2 + math.cos(la1) * math.cos(la2) * math.sin((lo2 - lo1) / 2) ** 2
    return 2 * 6371.0 * math.asin(min(1, math.sqrt(h)))


def debris_compare(label, base, var):
    """per piece (matched by id): outcome changes, impact point distance, impact time difference"""
    n = changed = 0; dists = []; dts = []; worst = None; same_vehicle = 0
    for k in base:
        same_vehicle += base[k]['hash'] == var[k]['hash']
        a = {d['id']: d for d in base[k]['debris']}; b = {d['id']: d for d in var[k]['debris']}
        for i in a:
            if i not in b: continue
            n += 1
            oa = a[i]['outcome'] or ('falling' if a[i]['alive'] else 'gone'); ob = b[i]['outcome'] or ('falling' if b[i]['alive'] else 'gone')
            if oa != ob: changed += 1
            if a[i]['impact'] and b[i]['impact']:
                d = gc_km(a[i]['impact'], b[i]['impact']); dists.append(d)
                if a[i]['impact']['t'] is not None and b[i]['impact']['t'] is not None: dts.append(abs(b[i]['impact']['t'] - a[i]['impact']['t']))
                if worst is None or d > worst[0]: worst = (d, k, a[i]['name'])
    med = st.median(dists) if dists else float('nan')
    print(f"| {label} | {same_vehicle} of {len(base)} | {n} | {changed} | {len(dists)} | {med:.3f} | {max(dists or [float('nan')]):.3f} ({worst[1] + ', ' + worst[2] if worst else '—'}) | {max(dts or [float('nan')]):.2f} |")


# ------------------------------------------------------------------ the checks
print('W-L after the owner\'s answers of 2026-12-01 (4.ค, 5.ข, 8.ข): the tables, from run_all.sh\'s outputs (air_tables.py).')
head('checks')
if ex('time-base-1.json'):
    b = fleet('time-base-1.json')
    print(f"today's tree flown again: {sum(r['same'] for r in b.values())} of {len(b)} hashes equal to tests/d01-fleet-fingerprint.test.ts")
if ex('time-F-1.json') and ex('time-Ff-1.json'):
    f, ff = fleet('time-F-1.json'), fleet('time-Ff-1.json')
    print(f"F (general 20 x 20) and Ff (the fast routine): {sum(f[k]['hash'] == ff[k]['hash'] for k in f)} of {len(f)} fleet hashes equal")
if ex('time-ALL3-1.json') and ex('time-ALL3f-1.json'):
    f, ff = fleet('time-ALL3-1.json'), fleet('time-ALL3f-1.json')
    print(f"ALL3 (general) and ALL3f (fast): {sum(f[k]['hash'] == ff[k]['hash'] for k in f)} of {len(f)} fleet hashes equal")
if ex('time-Ff-1.json') and ex('time-Fd2-1.json'):
    f, fd = fleet('time-Ff-1.json'), fleet('time-Fd2-1.json')
    same_orbit = sum(f[k]['pe'] == fd[k]['pe'] and f[k]['ap'] == fd[k]['ap'] and f[k]['tEnd'] == fd[k]['tEnd'] for k in f)
    print(f"Ff and Fd2 (debris on degree 2): hash equal in {sum(f[k]['hash'] == fd[k]['hash'] for k in f)} of {len(f)} rows (the hash takes in the event log, "
          f"the debris's impact events included); the vehicle's final orbit and end time equal to the bit in {same_orbit} of {len(f)}; rows whose hash differs: "
          + ', '.join(k for k in f if f[k]['hash'] != fd[k]['hash']))
if ex('time-A-1.json') and ex('time-Ac-1.json'):
    a, c = fleet('time-A-1.json'), fleet('time-Ac-1.json')
    print(f"A (airDensity) and Ac (the flight's own angle): {sum(a[k]['hash'] == c[k]['hash'] for k in a)} of {len(a)} fleet hashes equal; "
          f"largest abs Δ osc. perigee / apogee {max(abs(a[k]['pe'] - c[k]['pe']) for k in a):.3g} / {max(abs(a[k]['ap'] - c[k]['ap']) for k in a):.3g} m")
if ex('time2-Ac-1.json') and ex('time2-Am-1.json'):
    a, c = fleet('time2-Ac-1.json'), fleet('time2-Am-1.json')
    print(f"Ac and Am (NRLMSISE-00 imported alone): {sum(a[k]['hash'] == c[k]['hash'] for k in a)} of {len(a)} fleet hashes equal")
if ex('time2-ALL3c-1.json') and ex('time2-ALL3m-1.json'):
    a, c = fleet('time2-ALL3c-1.json'), fleet('time2-ALL3m-1.json')
    print(f"ALL3c and ALL3m: {sum(a[k]['hash'] == c[k]['hash'] for k in a)} of {len(a)} fleet hashes equal")
if ex('time2-base-1.json') and ex('time-ALL3c-1.json') and ex('time2-ALL3c-1.json'):
    a, c = fleet('time-ALL3c-1.json'), fleet('time2-ALL3c-1.json')
    print(f"ALL3c flown again in the second time stage: {sum(a[k]['hash'] == c[k]['hash'] for k in a)} of {len(a)} fleet hashes equal to the first")
def pair(label, fa, fb):
    a, c = fleet(fa), fleet(fb)
    both = [k for k in a if a[k]['status'] == 'orbit' and c[k]['status'] == 'orbit']
    dn = max(abs(((c[k]['raan'] - a[k]['raan'] + 180) % 360) - 180) for k in both)
    print(f"{label}: {sum(a[k]['hash'] == c[k]['hash'] for k in a)} of {len(a)} fleet hashes equal; largest abs Δ osc. perigee / apogee "
          f"{max(abs(a[k]['pe'] - c[k]['pe']) for k in both):.3g} / {max(abs(a[k]['ap'] - c[k]['ap']) for k in both):.3g} m, node {dn:.3g}°, "
          f"Δv left {max(abs(a[k]['dvLeft'] - c[k]['dvLeft']) for k in a):.3g} m/s (revision after the review: the routes across the pairs)")
for lab, fa, fb in (('ALL3f (A: airDensity) and ALL3c (Ac: the flight\'s own angle, with S and E)', 'time-ALL3f-1.json', 'time-ALL3c-1.json'),
                    ('ALL3 and ALL3c', 'time-ALL3-1.json', 'time-ALL3c-1.json'), ('ALL3f and ALL3m', 'time-ALL3f-1.json', 'time2-ALL3m-1.json')):
    if ex(fa) and ex(fb): pair(lab, fa, fb)
if ex('SE-fleet.json') and ex('SEf-fleet.json'):
    a, c = fleet('SE-fleet.json'), fleet('SEf-fleet.json')
    print(f"SE (table imported) and SEf (table given at run time): {sum(a[k]['hash'] == c[k]['hash'] for k in a)} of {len(a)} fleet hashes equal")
for t, twin in (('baseT', 'time-base-1.json'), ('AT', 'time-A-1.json'), ('FT', 'time-F-1.json'), ('FfT', 'time-Ff-1.json'), ('ALL3fT', 'time-ALL3f-1.json'),
                ('ATC', 'time-A-1.json'), ('ALLT', 'time-ALL-1.json'), ('ALL3cT', 'time-ALL3c-1.json')):
    if ex(f'bands-{t}-1.json') and ex(twin):
        tw = fleet(twin); r = load(f'bands-{t}-1.json')
        print(f"instrumented {t}: {sum(1 for x in r if x['hash'] == tw[x['key']]['hash'])} of {len(r)} hashes equal to its uninstrumented twin ({twin})")

# ------------------------------------------------------------------ the cost of one evaluation
if ex('bench-2.json'):
    head('the cost of one evaluation (bench.test.ts.txt; µs per call, the median of runs 2 to 4, each the median of nine batches of 4,000 calls)')
    runs = [load(f'bench-{k}.json') for k in (2, 3, 4) if ex(f'bench-{k}.json')]
    names = [r['name'] for r in runs[0]['rows']]
    med = {n: st.median(r['rows'][j]['medianUs'] for r in runs) for j, n in enumerate(names)}
    table = med["air: atmosphere(h).rho, today's table, 86-1,000 km"]
    j2 = med['field: gravityJ2, physics/gravity.ts']
    print(f"node {runs[0]['node']}")
    print('| function | ' + ' | '.join(f'run {k}' for k in range(2, 2 + len(runs))) + ' | median µs | × today\'s air table | × gravityJ2 |')
    print('|---|' + '---|' * (len(runs) + 3))
    for j, n in enumerate(names):
        vals = [r['rows'][j]['medianUs'] for r in runs]
        print(f"| {n} | " + ' | '.join(f'{v:.3f}' for v in vals) + f' | {med[n]:.3f} | {med[n] / table:.1f} | {med[n] / j2:.1f} |')
    print('\nfastest and slowest batch of each run, µs (a wide range is a run the machine or the collector disturbed):')
    for j, n in enumerate(names):
        print(f"  {n}: " + '; '.join(f"{r['rows'][j]['minUs']:.2f}-{r['rows'][j]['maxUs']:.2f}" for r in runs))
    b = runs[0]
    print('\nthe deviations (run 2; deterministic):')
    print(f"  fast routine against fieldAcceleration(EGM2008_20, p, 20, 20): {b['fastVsGeneral']}")
    print(f"  the field turned by the flight's angle (gmst1982, UT1 = UTC) against framesAt(utc, zero EOP).temeToItrf: {b['flightTurnVsFrames']}")
    print('  the Earth angle held at a step\'s start for its later RK4 stages, largest |Δg| / |g| at the stage h/2 and at h:')
    for x in b['holdTurn']:
        print(f"    h = {x['h']} s: {x['maxRelHalf']:.3g} at h/2, {x['maxRelFull']:.3g} at h")
    print('  degree 2 in closed form against the whole 20 x 20 field, |Δg|:')
    for x in b['deg2VsField']:
        print(f"    {x['fromKm']:g} to {x['toKm']:g} km: largest {x['maxAbs']:.3g} m/s², mean {x['meanAbs']:.3g} m/s², largest relative {x['maxRel']:.3g}")

# ------------------------------------------------------------------ the fleet's flying time
TT = ['base', 'A', 'Ac', 'F', 'Ff', 'Fd2', 'ALL', 'ALL3', 'ALL3f', 'ALL3c']
if ex('time-base-3.json'):
    head('the 27 fleet rows\' flying time (air.test.ts.txt wallMs: flying and the fingerprint sampler), three rounds through every tree in turn, s')
    tot = {t: [sum(r['wallMs'] for r in load(f'time-{t}-{k}.json')) / 1e3 for k in (1, 2, 3)] for t in TT if ex(f'time-{t}-3.json')}
    b = st.median(tot['base'])
    print('| tree | switches | rounds, s | median s | × today | per row, ms more than today |')
    print('|---|---|---|---|---|---|')
    SW = {'base': 'today', 'A': 'A', 'Ac': 'Ac', 'F': 'F', 'Ff': 'Ff', 'Fd2': 'Ff Fd2', 'ALL': 'G W V S', 'ALL3': 'G W V S A F E',
          'ALL3f': 'G W V S A Ff E', 'ALL3c': 'G W V S Ac Ff E'}
    for t, v in tot.items():
        m = st.median(v)
        print(f"| {t} | {SW[t]} | {', '.join(f'{x:.2f}' for x in v)} | {m:.2f} | {m / b:.2f} | {(m - b) * 1e3 / 27:+.0f} |")

TT2 = ['base', 'Ac', 'Am', 'ALL3c', 'ALL3m']
if ex('time2-base-3.json'):
    head('the second time stage (time2): the same probe, three rounds through these trees in turn, s')
    tot = {t: [sum(r['wallMs'] for r in load(f'time2-{t}-{k}.json')) / 1e3 for k in (1, 2, 3)] for t in TT2 if ex(f'time2-{t}-3.json')}
    b = st.median(tot['base'])
    print('| tree | rounds, s | median s | × today |')
    print('|---|---|---|---|')
    for t, v in tot.items():
        print(f"| {t} | {', '.join(f'{x:.2f}' for x in v)} | {st.median(v):.2f} | {st.median(v) / b:.2f} |")

# ------------------------------------------------------------------ where the evaluations fall and the time goes
BT = [t for t in ('baseT', 'AT', 'FT', 'FfT', 'ALL3fT') if ex(f'bands-{t}-1.json')]
if BT:
    head('where the force evaluations fall and where the time goes (bands.test.ts.txt on trees with T and TA; the 27 rows together)')
    for t in BT:
        rows = load(f'bands-{t}-1.json')
        band, air, ev = {}, {}, {}
        for r in rows:
            for k, v in r['band'].items(): band[k] = band.get(k, 0) + v
            for k, v in (r.get('air') or {}).items(): air[k] = air.get(k, 0) + v
            for k, v in r['ev'].items(): ev[k] = ev.get(k, 0) + v
        tot = sum(band.values())
        print(f"\n{t}: {tot} force evaluations")
        print('| context | below 86 km | 86-1000 km | 1000 km and above | all | density calls (A) |')
        print('|---|---|---|---|---|---|')
        ctxs = sorted({k.split('|')[0] for k in band})
        for c in ctxs:
            a = band.get(f'{c}|below 86 km', 0); m = band.get(f'{c}|86-1000 km', 0); h = band.get(f'{c}|1000 km and above', 0)
            print(f"| {c} | {a} | {m} | {h} | {a + m + h} | {air.get(c, '')} |")
        veh = sum(v for k, v in band.items() if k.startswith('main:')); deb = sum(v for k, v in band.items() if k.startswith('debris'))
        mid = sum(v for k, v in band.items() if '86-1000' in k); mid_deb = sum(v for k, v in band.items() if '86-1000' in k and k.startswith('debris'))
        print(f"vehicle {veh} ({veh / tot:.1%}), debris {deb} ({deb / tot:.1%}); 86-1000 km {mid} ({mid / tot:.1%} of all), of which debris {mid_deb} ({mid_deb / max(1, mid):.1%})"
              + (f"; density calls {sum(air.values())}" if air else ''))
        k3 = [f'bands-{t}-{k}.json' for k in (1, 2, 3) if ex(f'bands-{t}-{k}.json')]
        ms = {}
        for f in k3:
            acc = {}
            for r in load(f):
                for k, v in r['ms'].items(): acc[k] = acc.get(k, 0) + v
                acc['wall'] = acc.get('wall', 0) + r['wallMs']
            for k, v in acc.items(): ms.setdefault(k, []).append(v)
        print('ms (median of ' + str(len(k3)) + ' rounds): ' + ', '.join(f"{k} {st.median(v):.0f}" for k, v in sorted(ms.items())))

# ------------------------------------------------------------------ revision after the review
if ex('bands-ATC-1.json'):
    head("airDensity's kept frame matrix in flight (bands.test.ts.txt on A with T, TA and TC; one round): calls of temeToItrf and those that recomputed it with framesAt")
    fr = {}
    for r in load('bands-ATC-1.json'):
        for k, (c, m) in (r.get('frames') or {}).items():
            x = fr.setdefault(k, [0, 0]); x[0] += c; x[1] += m
    print('| context | calls | recomputed (framesAt) | share recomputed |')
    print('|---|---|---|---|')
    for k, (c, m) in sorted(fr.items()):
        print(f'| {k} | {c} | {m} | {m / c:.1%} |')
    c = sum(v[0] for v in fr.values()); m = sum(v[1] for v in fr.values())
    print(f'| all | {c} | {m} | {m / c:.1%} |')
if ex('bands-ALLT-1.json') and ex('bands-ALL3cT-1.json'):
    head('force evaluations per row and the time per evaluation (bands-<tree>-1.json on baseT, ALLT, ALL3cT for the counts; the uninstrumented time-<tree>-1..3.json for the time, the median of three per row)')
    def evals(f):  # the closure's evaluations, and (with G) the coasts' and forecasts' RK4 field evaluations outside it
        return {r['key']: sum(r['band'].values()) + sum((r.get('coastEv') or {}).values()) for r in load(f)}
    for t in ('base', 'ALL', 'ALL3c'):
        ce = sum(sum((r.get('coastEv') or {}).values()) for r in load(f'bands-{t}T-1.json'))
        print(f"{t}: field evaluations of the coasts and forecasts outside the force closure: {ce}")
    def walls(t):
        rs = [fleet(f'time-{t}-{k}.json') for k in (1, 2, 3)]
        return {k: st.median(r[k]['wallMs'] for r in rs) for k in rs[0]}
    E = {t: evals(f'bands-{t}T-1.json') for t in ('base', 'ALL', 'ALL3c')}
    Wm = {t: walls(t) for t in ('base', 'ALL', 'ALL3c')}
    print('| row | evaluations today / ALL / ALL3c | ms today / ALL / ALL3c | µs per evaluation today / ALL / ALL3c |')
    print('|---|---|---|---|')
    for k in E['base']:
        e = [E[t][k] for t in E]; w = [Wm[t][k] for t in Wm]
        print(f"| {k} | {' / '.join(str(x) for x in e)} | {' / '.join(f'{x:.0f}' for x in w)} | {' / '.join(f'{1e3 * x / max(1, y):.2f}' for x, y in zip(w, e))} |")
    tot_e = {t: sum(E[t].values()) for t in E}; tot_w = {t: sum(Wm[t].values()) for t in Wm}
    print(f"| all 27 | {' / '.join(str(tot_e[t]) for t in E)} | {' / '.join(f'{tot_w[t]:.0f}' for t in Wm)} | {' / '.join(f'{1e3 * tot_w[t] / tot_e[t]:.2f}' for t in E)} |")
    print(f"ALL3c against ALL: time ×{tot_w['ALL3c'] / tot_w['ALL']:.2f} (sums of per-row medians), evaluations ×{tot_e['ALL3c'] / tot_e['ALL']:.3f}, time per evaluation ×{(tot_w['ALL3c'] / tot_e['ALL3c']) / (tot_w['ALL'] / tot_e['ALL']):.2f}; "
          f"ALL against today: time ×{tot_w['ALL'] / tot_w['base']:.2f}, evaluations ×{tot_e['ALL'] / tot_e['base']:.3f}, time per evaluation ×{(tot_w['ALL'] / tot_e['ALL']) / (tot_w['base'] / tot_e['base']):.2f}")

# ------------------------------------------------------------------ how the flights move
if ex('time-base-1.json'):
    base = fleet('time-base-1.json')
    head('how the 27 fleet rows move (time-<tree>-1.json; Ad-fleet.json, S-, SE-fleet.json), against today unless named')
    summary_head()
    for t, f in (('A (ECSS moderate)', 'time-A-1.json'), ('Ad (the day\'s measured indices)', 'Ad-fleet.json'), ('Ac', 'time-Ac-1.json'),
                 ('F', 'time-F-1.json'), ('Ff', 'time-Ff-1.json'), ('Fd2', 'time-Fd2-1.json'), ('ALL (G W V S)', 'time-ALL-1.json'),
                 ('ALL3', 'time-ALL3-1.json'), ('ALL3f', 'time-ALL3f-1.json'), ('ALL3c', 'time-ALL3c-1.json'), ('S', 'S-fleet.json'), ('SE', 'SE-fleet.json')):
        if ex(f): summary(t, base, fleet(f))
    if ex('S-fleet.json') and ex('SE-fleet.json'):
        print('\nagainst S (E\'s own effect):'); summary_head(); summary('SE against S', fleet('S-fleet.json'), fleet('SE-fleet.json'))
        a, c = fleet('S-fleet.json'), fleet('SE-fleet.json')
        both = [k for k in a if a[k]['status'] == 'orbit' and c[k]['status'] == 'orbit']
        arc = {k: math.radians(abs(((c[k]['raan'] - a[k]['raan'] + 180) % 360) - 180)) * (6378137 + (c[k]['pe'] + c[k]['ap']) / 2) for k in both}
        km_ = max(arc, key=arc.get)
        print(f"the node's move as a distance, Δnode × the mean radius (6,378,137 m + the mean of the apsides): largest {arc[km_]:.2f} m ({km_}); "
              f"the 500 km and 600 km circles {min(v for k, v in arc.items() if c[k]['ap'] < 700e3 and c[k]['pe'] > 400e3):.2f} to {max(v for k, v in arc.items() if c[k]['ap'] < 700e3 and c[k]['pe'] > 400e3):.2f} m")
    if ex('time-ALL-1.json') and ex('time-ALL3f-1.json'):
        print('\nagainst ALL (what A, F and E add to W-L 4c\'s all-together tree):'); summary_head(); summary('ALL3f against ALL', fleet('time-ALL-1.json'), fleet('time-ALL3f-1.json'))
    for t, f in (('A', 'time-A-1.json'), ('Ad', 'Ad-fleet.json'), ('ALL3f', 'time-ALL3f-1.json')):
        if ex(f):
            head(f'the fleet, row by row: {t} against today')
            rowtable(base, fleet(f))
    if ex('Ad-fleet.info.json'):
        print('\nAd: the indices at each row\'s lift-off (F10.7 of the previous day, its 81-day mean, Ap):')
        ad = fleet('Ad-fleet.json')
        seen = {}
        for k, r in ad.items(): seen.setdefault(json.dumps(r['indices']), []).append(f"{k} ({r['launch']})")
        for k, v in seen.items(): print(f'  {k}: {len(v)} rows, e.g. {v[0]}')
        print('  provenance:', load('Ad-fleet.info.json')['activityInfo'])

    head('what the debris did (outcome of each piece at the end of its flight; matched by id)')
    print('| tree | outcomes over the 27 rows |')
    print('|---|---|')
    for t, f in (('today', 'time-base-1.json'), ('A', 'time-A-1.json'), ('Ad', 'Ad-fleet.json'), ('Ff', 'time-Ff-1.json'), ('Fd2', 'time-Fd2-1.json'), ('ALL', 'time-ALL-1.json'), ('ALL3f', 'time-ALL3f-1.json')):
        if ex(f):
            c = {}
            for r in fleet(f).values():
                for d in r['debris']:
                    o = d['outcome'] or ('falling at the flight\'s end' if d['alive'] else 'gone (3 h)')
                    c[o] = c.get(o, 0) + 1
            sp = {}
            for r in fleet(f).values():
                for e in r['special']: sp[e[0]] = sp.get(e[0], 0) + 1
            print(f"| {t} | {', '.join(f'{k} {v}' for k, v in sorted(c.items()))}; events: {', '.join(f'{k} {v}' for k, v in sorted(sp.items())) or 'none'} |")
    print('\n| comparison | vehicle hashes equal | pieces | outcome changed | both impacted | median impact distance, km | largest, km (row, piece) | largest impact-time difference, s |')
    print('|---|---|---|---|---|---|---|---|')
    for t, a, b in (('A against today', 'time-base-1.json', 'time-A-1.json'), ('Ad against today', 'time-base-1.json', 'Ad-fleet.json'),
                    ('Fd2 (debris on degree 2) against Ff (debris on 20 x 20)', 'time-Ff-1.json', 'time-Fd2-1.json'),
                    ('Ff against today', 'time-base-1.json', 'time-Ff-1.json')):
        if ex(a) and ex(b): debris_compare(t, fleet(a), fleet(b))
    if ex('time-Ff-1.json') and ex('time-Fd2-1.json'):
        print('\nFd2 against Ff, per piece that came down in both (km between impact points, s between impact times):')
        f, fd = fleet('time-Ff-1.json'), fleet('time-Fd2-1.json')
        for k in f:
            a = {d['id']: d for d in f[k]['debris']}; b = {d['id']: d for d in fd[k]['debris']}
            parts = []
            for i in a:
                if i in b and a[i]['impact'] and b[i]['impact']:
                    dt = (b[i]['impact']['t'] - a[i]['impact']['t']) if a[i]['impact']['t'] is not None and b[i]['impact']['t'] is not None else float('nan')
                    parts.append(f"{a[i]['name'][:24]} {gc_km(a[i]['impact'], b[i]['impact']):.3f} km {dt:+.2f} s")
                elif i in b and (a[i]['outcome'] != b[i]['outcome']):
                    parts.append(f"{a[i]['name'][:24]} {a[i]['outcome']} -> {b[i]['outcome']}")
            if parts: print(f'  {k}: ' + '; '.join(parts))

# ------------------------------------------------------------------ placement, lessons, Apollo
FLT = [('A', 'A'), ('Ad', 'Ad'), ('Ac', 'Ac'), ('Ff', 'Ff'), ('ALL', 'ALL'), ('ALL3f', 'ALL3f')]
if ex('base-flights.json'):
    bf = load('base-flights.json')
    for label, t in FLT:
        if not ex(f'{t}-flights.json'): continue
        y = load(f'{t}-flights.json')
        head(f'the placement and lesson flights: {label} against today ({t}-flights.json)')
        print('| flight | status | osc. pe × ap km | Δpe, Δap m | i° (Δ°) | last cut-off s (Δ) | prop. left kg (Δ) | max-Q Pa (Δ) | verdict event | largest change of a stored series |')
        print('|---|---|---|---|---|---|---|---|---|---|')
        for k in bf:
            a, b = bf[k], y[k]
            lc = lambda r: ([tt for kk, tt in r['cutoffs'] if kk in ('evt.seco', 'evt.burnComplete')] or [None])[-1]
            l1, l2 = lc(a), lc(b)
            dl = f'{l2} ({l2 - l1:+.3f})' if l1 is not None and l2 is not None else f'{l2} (today {l1})'
            tg = '—' if not b['target'] else f"{b['target']['key'].replace('evt.', '')} {b['target'].get('pe')}/{b['target'].get('ap')}"
            md = ''
            if 'maxDiff' in b:
                md = ', '.join(f"{s} {v:.4g} (T+{b['maxDiffAt'][s]:g})" for s, v in b['maxDiff'].items() if v != 0) or 'none'
            print(f"| {k} | {b['status']} | {km(b['pe'])} × {km(b['ap'])} | {b['pe'] - a['pe']:+.1f}, {b['ap'] - a['ap']:+.1f} | {b['i']:.3f} ({b['i'] - a['i']:+.5f}) | {dl} | {b['propLeft']:.0f} ({b['propLeft'] - a['propLeft']:+.1f}) | {b['maxQ']:.0f} ({b['maxQ'] - a['maxQ']:+.1f}) | {tg} | {md} |")
if ex('base-apollo.json'):
    head('Apollo 11, point mass, pad to entry interface (apollo.test.ts.txt), against its reference and today')
    ba = load('base-apollo.json')
    print('| tree | TLI ignition s | entry interface s (Δ against the reference) | state at the entry interface, Δ km against today | wall ms |')
    print('|---|---|---|---|---|')
    for label, t in [('today', 'base')] + FLT:
        if not ex(f'{t}-apollo.json'): continue
        a = load(f'{t}-apollo.json')
        if a['failed']: print(f'| {label} | failed: {a["failed"]} | | | |'); continue
        dr = math.dist(a['endState'][1:4], ba['endState'][1:4]) / 1e3
        print(f"| {label} | {a['tli']:.3f}{' (bit for bit)' if a['tliHexSame'] else ''} | {a['entry']:.3f} ({a['entry'] - a['entryRef']:+.3f}) | {dr:.3f} | {a['wallMs']:.0f} |")

# ------------------------------------------------------------------ the in-flight re-entry
DEC = [('today (exponential table)', 'base-decay'), ('A, ECSS low', 'A-low-decay'), ('A, ECSS moderate', 'A-moderate-decay'), ('A, ECSS high', 'A-high-decay'),
       ('A, the day\'s measured indices', 'A-measured-decay'), ('Ff (20 x 20, today\'s air)', 'Ff-decay'), ('ALL3f', 'ALL3f-decay')]
if ex('base-decay.json'):
    head('the in-flight re-entry event of a flight left in orbit (decay.test.ts.txt): days from insertion to evt.reentry')
    rows = {lab: {r['key']: r for r in load(f'{f}.json')} for lab, f in DEC if ex(f'{f}.json')}
    keys = list(next(iter(rows.values())).keys())
    print('| tree | ' + ' | '.join(keys) + ' |')
    print('|---|' + '---|' * len(keys))
    b = rows['today (exponential table)']
    for lab, r in rows.items():
        cells = []
        for k in keys:
            x = r[k]
            d = x['reentry']['days'] if x['reentry'] else None
            d0 = b[k]['reentry']['days'] if b[k]['reentry'] else None
            cells.append('none in %g d' % x['endDays'] if d is None else (f'{d:.2f}' + (f' (×{d / d0:.2f})' if d0 and r is not b else '')))
        print(f'| {lab} | ' + ' | '.join(cells) + ' |')
    print('\nthe orbits they start from, as today\'s tree flies them, and the ballistic figures stepOrbit uses:')
    for k in keys:
        x = b[k]
        print(f"  {k}: {x['pe0'] / 1e3:.1f} × {x['ap0'] / 1e3:.1f} km, payload separated {x['payloadSeparated']}, mass {x['mass']:.0f} kg, area {x['area']:.2f} m²")
    print('wall time of the stepping, s: ' + '; '.join(f"{lab} {sum(x['wallMs'] for x in r.values()) / 1e3:.1f} ({sum(x['steps'] for x in r.values())} steps)" for lab, r in rows.items()))
    m = rows.get('A, the day\'s measured indices')
    if m: print('the measured indices at the four rows\' lift-off:', {k: x['indicesAtLaunch'] for k, x in m.items()})

# ------------------------------------------------------------------ the Earth-orientation table
if REPO and os.path.exists(f'{REPO}/public/data/earth-orientation.json'):
    head('the Earth-orientation table (public/data/earth-orientation.json)')
    p = f'{REPO}/public/data/earth-orientation.json'
    j = json.load(open(p)); d = j['data']
    import datetime
    last = datetime.date.fromisoformat(d['from']) + datetime.timedelta(days=len(d['dut1']) - 1)
    print(f"{os.path.getsize(p)} B; asOf {j['asOf']}; {len(d['dut1'])} days from {d['from']} to {last}, predicted from {d['predictedFrom']}")
    k = (datetime.date(2026, 9, 15) - datetime.date.fromisoformat(d['from'])).days
    print(f"on the fleet's date 2026-09-15: UT1 - UTC {d['dut1'][k]} s, x_p {d['xp'][k]}\", y_p {d['yp'][k]}\"; before {d['from']} (Apollo 11, the historical flights) the base's eopAt holds the first day's values: UT1 - UTC {d['dut1'][0]} s")
    print(f"UT1 - UTC from {min(d['dut1'])} to {max(d['dut1'])} s; x_p {min(d['xp'])} to {max(d['xp'])}\", y_p {min(d['yp'])} to {max(d['yp'])}\"")

# ------------------------------------------------------------------ the builds
BL = ['base', 'A', 'Ac', 'Am', 'F', 'Ff', 'S', 'SE', 'SEf', 'ALL', 'ALL3', 'ALL3f', 'ALL3c', 'ALL3m', 'ALL3fEf', 'ALL3mEf']
if ex('budget-base.txt'):
    head('the builds: npx vite build and npm run budget (budget-<tree>.txt), kB; FAIL marks a group over its ceiling')
    def budget(t):
        out = {}
        for line in open(f'{D}/budget-{t}.txt'):
            m = re.match(r'^(\S.*?)\s{2,}([\d.]+)\s+([\d.]+)\s+([+-]?[\d.]+)\s+(ok|FAIL)', line)
            if m and m.group(1) not in out: out[m.group(1)] = (float(m.group(2)), float(m.group(3)), m.group(5))
        return out
    bud = {t: budget(t) for t in BL if ex(f'budget-{t}.txt')}
    groups = list(bud['base'].keys())
    print('| group | ceiling | ' + ' | '.join(bud) + ' |')
    print('|---|---|' + '---|' * len(bud))
    for g in groups:
        vals = [bud[t].get(g) for t in bud]
        if all(v and v[0] == vals[0][0] for v in vals) and g not in ('other chunks', 'precache', 'precache code', 'precache data/', 'index-*.js', 'flight.worker-*.js'):
            continue
        print(f"| {g} | {bud['base'][g][1]} | " + ' | '.join(('—' if v is None else f"{v[0]:.1f}{' FAIL' if v[2] == 'FAIL' else ''}") for v in vals) + ' |')
    print('(groups not shown are the same in every tree)')
    for t in bud:
        txt = open(f'{D}/budget-{t}.txt').read()
        verdict = 'ok' if 'bundle budget: ok' in txt else ('FAIL' if 'FAIL' in txt else '?')
        last = [l for l in txt.splitlines() if l.startswith('(') and 'precached' in l]
        print(f"  {t}: {verdict}; {last[0] if last else ''}")

    def bytes_(t):
        d = {}
        for line in open(f'{D}/bytes-{t}.txt'):
            n, path = line.split(' ', 1); path = path.strip()
            key = re.sub(r'-[A-Za-z0-9_-]{8}(\.(js|css))$', r'-*\1', path)
            d[key] = d.get(key, 0) + int(n)
        return d
    bb = bytes_('base')
    for t in BL[1:]:
        if not ex(f'bytes-{t}.txt'): continue
        x = bytes_(t)
        ch = [(k, bb.get(k), x.get(k)) for k in sorted(set(bb) | set(x)) if bb.get(k) != x.get(k)]
        print(f"\n{t} against today, every .js and .css: {sum(bb.values())} -> {sum(x.values())} B ({sum(x.values()) - sum(bb.values()):+d}); chunks that changed:")
        for k, a, b in ch:
            print(f"  {k}: {a if a is not None else '—'} -> {b if b is not None else '—'} ({(b or 0) - (a or 0):+d})")
    print('\nthe static import closure of each worker that flies (closure.py), bytes, and its change against today:')
    def clos(t):
        out = {}
        for line in open(f'{D}/closure-{t}.txt'):
            m = re.match(r'^(\S+): (\d+) files, (\d+) B: (.*)$', line.strip())
            if m: out[m.group(1)] = (int(m.group(3)), m.group(4))
        return out
    cb = clos('base')
    print('| tree | ' + ' | '.join(cb) + ' |')
    print('|---|' + '---|' * len(cb))
    for t in BL:
        if not ex(f'closure-{t}.txt'): continue
        c = clos(t)
        print(f'| {t} | ' + ' | '.join(f"{c[w][0]} ({c[w][0] - cb[w][0]:+d})" if w in c else '—' for w in cb) + ' |')
    for t in BL[1:]:
        if ex(f'closure-{t}.txt'):
            c = clos(t)
            if 'flight.worker' in c:
                added = sorted(set(c['flight.worker'][1].split(', ')) - set(cb['flight.worker'][1].split(', ')))
                gone = sorted(set(cb['flight.worker'][1].split(', ')) - set(c['flight.worker'][1].split(', ')))
                print(f'  {t}: flight.worker loads also {added or "nothing"}; no longer {gone or "nothing"}')
    for t in ('A', 'Am', 'SE', 'ALL3f'):
        if ex(f'map-{t}.txt'):
            print(f'\nwhich chunk holds which module ({t}, a build with source maps; map_modules.py):')
            print(open(f'{D}/map-{t}.txt').read().rstrip())

# ------------------------------------------------------------------ unit runs
for t in ('A', 'Ac', 'Am', 'ALL3', 'ALL3f', 'ALL3c', 'ALL3m'):
    if ex(f'unit-{t}.log'):
        head(f'tests/propagator.test.ts and tests/msis.test.ts on {t}')
        txt = re.sub(r'\x1b\[[0-9;]*m', '', open(f'{D}/unit-{t}.log').read())
        for line in txt.splitlines():
            if re.match(r'^\s+(Test Files|Tests)\s', line) or re.match(r'^ (FAIL|×)', line) or 'AssertionError' in line or line.strip().startswith('+ ') or line.strip().startswith('- '):
                print('  ' + line.strip()[:200])
