"""W-L measurement 4f: the three WGS-84 codes of main (src/physics/geodesy.ts, src/astro/base/geodesy.ts,
src/orbit/applications.ts:30-48) and the flight's sphere (orbital.ts eciToLatLon), against references, over -10 km
to 2,000 km and every latitude (docs/development/plan/S20-WL.md section 4; docs/development/reports/W-L-measure-refs.md).
Evidence only: no test reads it.

Reads geodesy.json as record.mjs wrote it (seeded points; the app's outputs). References: ERFA gd2gc for the
forward transform (WGS-84, closed form) and, for the inverse, a 40-digit mpmath solution of the same doubles the app
was given (and ERFA gc2gd beside it). Heights in metres, latitudes as metres along the meridian (6,371 km x angle).

Run:  python -I geodesy_4f.py <out-folder>
"""
import json, math, os, sys
import numpy as np
import erfa
import mpmath as mp

mp.mp.dps = 40
OUT = sys.argv[1]
G = json.load(open(os.path.join(OUT, 'geodesy.json')))
A = mp.mpf(6378137); F = 1 / mp.mpf('298.257223563'); E2 = F * (2 - F)
M_PER_RAD = 6371e3

def inverse40(x, y, z):
    x, y, z = mp.mpf(x), mp.mpf(y), mp.mpf(z)
    p = mp.sqrt(x * x + y * y)
    lat = mp.atan2(z, p * (1 - E2))
    for _ in range(60):
        s = mp.sin(lat)
        n = A / mp.sqrt(1 - E2 * s * s)
        nxt = mp.atan2(z + E2 * n * s, p)
        if abs(nxt - lat) < mp.mpf(10) ** -35: lat = nxt; break
        lat = nxt
    s = mp.sin(lat)
    h = p * mp.cos(lat) + z * s - A * mp.sqrt(1 - E2 * s * s)
    return float(lat), float(mp.atan2(y, x)), float(h)

bands = [(-10e3, 0), (0, 100e3), (100e3, 1000e3), (1000e3, 2000.1e3)]
def band(h):
    for i, (a, b) in enumerate(bands):
        if a <= h < b or (i == 0 and h < 0) : return i
    return len(bands) - 1

stats = {}
def put(name, i, v):
    stats.setdefault(name, [0.0] * len(bands))
    stats[name][i] = max(stats[name][i], abs(v))

wrap = lambda a: (a + math.pi) % (2 * math.pi) - math.pi
for r in G['rows']:
    lat, lon, h = r['lat'], r['lon'], r['h']
    i = band(h)
    ref = np.array(erfa.gd2gc(1, lon, lat, h))
    put('forward: base ecefFromGeodetic - ERFA gd2gc, m', i, np.linalg.norm(np.array(r['base']) - ref))
    put('forward: applications geodeticToEcef - ERFA gd2gc, m', i, np.linalg.norm(np.array(r['applications']) - ref))
    put('forward: base - applications, m', i, np.linalg.norm(np.array(r['base']) - np.array(r['applications'])))
    tl, tn, th = inverse40(*r['base'])
    elon, elat, eh = erfa.gc2gd(1, np.array(r['base']))
    put('inverse: base geodeticFromEcef, latitude, m', i, (r['invBase'][0] - tl) * M_PER_RAD)
    put('inverse: base geodeticFromEcef, height, m', i, r['invBase'][2] - th)
    if abs(tl) < math.pi / 2 - 1e-9:
        put('inverse: base geodeticFromEcef, longitude, m', i, wrap(r['invBase'][1] - tn) * M_PER_RAD * math.cos(tl))
    put('inverse: physics geodetic (2 Bowring passes), latitude, m', i, (r['invPhysics'][0] - tl) * M_PER_RAD)
    put('inverse: physics geodetic (2 Bowring passes), height, m', i, r['invPhysics'][1] - th)
    put('inverse: ERFA gc2gd, latitude, m', i, (float(elat) - tl) * M_PER_RAD)
    put('inverse: ERFA gc2gd, height, m', i, float(eh) - th)
    put('flight sphere eciToLatLon: latitude (geocentric), m', i, (r['sphere'][0] - tl) * M_PER_RAD)
    put('flight sphere eciToLatLon: height |r| - R_EARTH, m', i, r['sphere'][2] - th)
    put('the round trip: base inverse of base forward, height, m', i, r['invBase'][2] - h)
    put('the round trip: physics inverse of base forward, height, m', i, r['invPhysics'][1] - h)

print('== 4f: largest |difference| by height band, %d points (%s)' % (len(G['rows']), 'seeded; every latitude, both poles, the equator'))
print('%-62s ' % 'quantity' + ' '.join('%13s' % ('%g..%g km' % (a / 1e3, b / 1e3)) for a, b in bands))
for k, v in stats.items():
    print('%-62s ' % k + ' '.join('%13.3e' % x for x in v))
print()
print('== ns per call (Node %s, one core shared with other work; median of 7 runs of 200,000 calls, [fastest, slowest])' % G['node'])
for k, t in G['timing'].items():
    print('   %-42s %7.1f ns  [%.1f, %.1f]' % (k, t['ns'], t['spread'][0], t['spread'][1]))
