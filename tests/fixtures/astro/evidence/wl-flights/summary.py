"""W-L 4c/4g: one line per variant (the maxima over the rows in orbit in both trees): hashes moved, gates, the largest moves of the 27 fleet rows and the
other flights, and the Apollo run against its reference. python3 summary.py <out dir> <variant> ..."""
import json, sys, os, math
d = sys.argv[1]
unit = float(os.environ.get('WL_UNIT', '1e3'))  # km; WL_UNIT=1 prints metres
uname = 'km' if unit == 1e3 else 'm'
ba = json.load(open(f'{d}/base-apollo.json'))
base = {r['key']: r for r in json.load(open(f'{d}/base-fleet.json'))}
bfl = json.load(open(f'{d}/base-flights.json'))
def mx(vals):
    vals = [abs(v) for v in vals if v is not None and math.isfinite(v)]
    return max(vals) if vals else float('nan')
print(f'| variant | fleet hashes moved | gate today | gate phys. | max abs Δ osc. pe / ap {uname} | max abs Δi ° | max abs Δnode ° | max abs Δ first cut-off s | max abs Δ prop. left kg | max abs Δ max-Q Pa | assessment series moved | lesson flights: max abs Δ pe / ap {uname} | Apollo: TLI, entry interface s (Δ against the reference), state at the entry interface Δ km against today |')
print('|---|---|---|---|---|---|---|---|---|---|---|---|---|')
for v in sys.argv[2:]:
    f = {r['key']: r for r in json.load(open(f'{d}/{v}-fleet.json'))}
    moved = sum(1 for k in f if f[k]['hash'] != f[k]['recorded'])
    g = sum(1 for k in f if not f[k]['fails']); gp = sum(1 for k in f if f[k]['physFails'] == [])
    def first(r):
        ks = [t for k, t in r['cutoffs'] if k in ('evt.seco', 'evt.parkingOrbit')]
        return ks[0] if ks else None
    dpe = mx([(f[k]['pe'] - base[k]['pe']) / unit for k in f if f[k]['status'] == 'orbit' and base[k]['status'] == 'orbit'])
    dap = mx([(f[k]['ap'] - base[k]['ap']) / unit for k in f if f[k]['status'] == 'orbit' and base[k]['status'] == 'orbit'])
    both = [k for k in f if f[k]['status'] == 'orbit' and base[k]['status'] == 'orbit']
    di = mx([f[k]['i'] - base[k]['i'] for k in both])
    dn = mx([((f[k]['raan'] - base[k]['raan'] + 180) % 360) - 180 for k in both])
    dc = mx([(first(f[k]) - first(base[k])) if first(f[k]) is not None and first(base[k]) is not None else None for k in both])
    dp = mx([f[k]['propLeft'] - base[k]['propLeft'] for k in both])
    dq = mx([f[k]['maxQ'] - base[k]['maxQ'] for k in both])
    fl = json.load(open(f'{d}/{v}-flights.json')) if os.path.exists(f'{d}/{v}-flights.json') else None
    if fl:
        ser = sum(1 for k, x in fl.items() if k.startswith('assessment:') and any(val != 0 for val in x['maxDiff'].values()))
        lpe = mx([(fl[k]['pe'] - bfl[k]['pe']) / unit for k in fl if k.startswith('lesson:')])
        lap = mx([(fl[k]['ap'] - bfl[k]['ap']) / unit for k in fl if k.startswith('lesson:')])
        fls = f"{ser} of 3 | {lpe:.2f} / {lap:.2f}"
    else:
        fls = '— | —'
    ap = f'{d}/{v}-apollo.json'
    if os.path.exists(ap):
        a = json.load(open(ap))
        if a['failed']:
            aps = f"failed: {a['failed']}"
        else:
            e = a['endState']; r = ba['endState']
            dr = math.dist(e[1:4], r[1:4]) / 1e3
            aps = f"{'same' if a['tliHexSame'] else a['tli']} , {a['entry']:.3f} ({a['entry']-a['entryRef']:+.3f}), {dr:.3f}"
    else:
        aps = '—'
    print(f"| {v} | {moved} of 27 | {g} | {gp} | {dpe:.3f} / {dap:.3f} | {di:.4f} | {dn:.3f} | {dc:.3f} | {dp:.1f} | {dq:.1f} | {fls} | {aps} |")
