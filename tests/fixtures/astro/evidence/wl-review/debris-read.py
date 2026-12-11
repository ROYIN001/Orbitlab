# Reads the three-way outputs of debris-hold.test.ts.txt: python3 debris-read.py <each.json> <span.json> <tick.json>
# Against the flight with the air asked at every stage (`each`): every piece's impact, ground distance (m, on a sphere
# of 6,371 km from the reported latitude and longitude) and time (s); a piece without an impact: |dr| of its last state.
import json, math, sys
each, span, tick = (json.load(open(p)) for p in sys.argv[1:4])
def ground(a, b):
    la1, lo1, la2, lo2 = (math.radians(x) for x in (a['lat'], a['lon'], b['lat'], b['lon']))
    h = math.sin((la2 - la1) / 2) ** 2 + math.cos(la1) * math.cos(la2) * math.sin((lo2 - lo1) / 2) ** 2
    return 2 * 6371e3 * math.asin(math.sqrt(h))
def dist(a, b): return math.sqrt(sum((a[k] - b[k]) ** 2 for k in 'xyz'))
print(f"{each['key']}: status {each['status']} / {span['status']} / {tick['status']}; end t {each['t']:.4f} / {span['t']:.4f} / {tick['t']:.4f} s")
print(f"piece-steps longer than 0.5 s with the piece between 86 and 1,000 km (as committed): {span['longSpans']}, longest {span['longest']:.1f} s; by piece: " + ', '.join(f"{k} {v['spans']}" for k, v in span['band'].items()))
for label, other in (('as committed (one density a step)', span), ('held over each tick (scratch switch)', tick)):
    print(label)
    for d, o in zip(each['debris'], other['debris']):
        assert d['id'] == o['id'] and d['name'] == o['name']
        if d.get('impact') and o.get('impact'):
            print(f"  {d['id']} {d['name']}: impact {ground(d['impact'], o['impact']):.1f} m, {o['restT'] - d['restT']:+.3f} s (at T+{d['restT']:.1f} s)")
        else:
            print(f"  {d['id']} {d['name']}: no impact ({d.get('outcome')} / {o.get('outcome')}); last state |dr| {dist(d['r'], o['r']):.2f} m, |dv| {dist(d['v'], o['v']):.4f} m/s")
