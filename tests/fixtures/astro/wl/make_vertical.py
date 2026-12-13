"""The vertical's reference (plan S20-WL, Task 1, `astro-wl: the vertical` (i)): at each state recorded by
record_vertical.test.ts.txt (vertical-states.json: the vertical rise and the kick of vegac/sso/50, protonm/gto/50 and
pslvxl/sso/50 at the base commit), the ellipsoid normal (cos phi cos lam, cos phi sin lam, sin phi) with phi, lam from
ERFA gc2gd (WGS-84) of the Earth-fixed position turn . r, turned back to TEME by turn transposed. Writes vertical.json
beside itself.

The turn is the flight's at the state's instant, { a: jd0, b: t / 86400 }: ERFA pom00(x_p, y_p, 0) . R3(gmst82) on UT1 =
{ a, b + dut1 / 86400 }, the Earth orientation read from the committed table as the base's eopAt reads it (zero before
2019-01-01), as make_turn.py forms it.

Run:  PYTHONDONTWRITEBYTECODE=1 python3 tests/fixtures/astro/wl/make_vertical.py
"""
import json, math, pathlib, sys
import numpy as np
import erfa

HERE = pathlib.Path(__file__).resolve().parent
REPO = HERE.parents[3]
TABLE = json.loads((REPO / 'public/data/earth-orientation.json').read_text())['data']
ARCSEC = math.pi / (180 * 3600)
FIRST = 2458484.5
assert TABLE['from'] == '2019-01-01'

def eop_at(a, b):
    """src/astro/base/time.ts eopAt on the committed table, operation for operation; zero before the first day."""
    jd = a + b
    if jd < FIRST:
        return 0.0, 0.0, 0.0
    n = len(TABLE['dut1'])
    x = jd - FIRST
    d, xp, yp = TABLE['dut1'], TABLE['xp'], TABLE['yp']
    if x <= 0:
        return d[0], xp[0] * ARCSEC, yp[0] * ARCSEC
    if x >= n - 1:
        return d[n - 1], xp[n - 1] * ARCSEC, yp[n - 1] * ARCSEC
    k = math.floor(x); f = x - k
    lerp = lambda arr: arr[k] + (arr[k + 1] - arr[k]) * f
    dut1 = d[k] if abs(d[k + 1] - d[k]) > 0.5 else lerp(d)
    return dut1, lerp(xp) * ARCSEC, lerp(yp) * ARCSEC

rec = json.loads((HERE / 'vertical-states.json').read_text())
flights = []
for fl in rec['flights']:
    jd0 = fl['jd0']
    rows = []
    for s in fl['states']:
        a, b = jd0, s['t'] / 86400
        dut1, xp, yp = eop_at(a, b)
        m = erfa.rxr(erfa.pom00(xp, yp, 0.0), erfa.rz(erfa.gmst82(a, b + dut1 / 86400), np.identity(3)))
        r = np.array([s['r']['x'], s['r']['y'], s['r']['z']])
        p = m @ r
        lon, lat, h = erfa.gc2gd(1, p)
        n_itrf = np.array([math.cos(lat) * math.cos(lon), math.cos(lat) * math.sin(lon), math.sin(lat)])
        n = m.T @ n_itrf
        rows.append({'t': s['t'], 'phase': s['phase'], 'lat': float(lat), 'lon': float(lon), 'h': float(h), 'normal': [float(v) for v in n]})
    flights.append({'case': fl['case'], 'jd0': jd0, 'normals': rows})

def f17(o):
    if isinstance(o, float):
        return float(f'{o:.17g}')
    if isinstance(o, dict):
        return {k: f17(v) for k, v in o.items()}
    return [f17(v) for v in o] if isinstance(o, list) else o

out = {
    'generator': 'tests/fixtures/astro/wl/make_vertical.py',
    'libraries': 'pyerfa %s (gc2gd, gmst82, pom00, rz, rxr), numpy %s; Python %s' % (erfa.__version__, np.__version__, '.'.join(map(str, sys.version_info[:3]))),
    'states': 'vertical-states.json (record_vertical.test.ts.txt at %s)' % rec['commit'],
    'note': 'per recorded state, in its order: t (s), phase, the geodetic lat, lon (rad) and h (m) of turn . r by gc2gd, and the unit normal in TEME',
    'flights': flights,
}
(HERE / 'vertical.json').write_text(json.dumps(f17(out), indent=1) + '\n')
print('vertical.json: %s' % ', '.join('%s %d' % (f['case'], len(f['normals'])) for f in flights))
