# Inserts the scratch hook of ship-station.test.ts.txt at the two sites that station a drone ship: python3 hook.py <tree>
import sys
tree = sys.argv[1]
HOOK = "(globalThis as { __WL_SHIP?: unknown }).__WL_SHIP = { r: p.r, t: p.t }; // SCRATCH\n"
for path, marker in (('src/physics/sim/debris.ts', "rc.target = { kind: 'droneShip'"), ('src/physics/rigid/debris-runtime.ts', "rc.target = { ...rc.target!, lat: ll.lat, lon: ll.lon };")):
    p = f'{tree}/{path}'
    lines = open(p).read().split('\n')
    hits = [i for i, l in enumerate(lines) if marker in l]
    assert len(hits) == 1, (path, hits)
    indent = lines[hits[0]][:len(lines[hits[0]]) - len(lines[hits[0]].lstrip())]
    lines.insert(hits[0], indent + HOOK.rstrip('\n'))
    open(p, 'w').write('\n'.join(lines))
    print('hooked', path, 'line', hits[0] + 1)
