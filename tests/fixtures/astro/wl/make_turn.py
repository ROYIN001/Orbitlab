"""The Earth-fixed turn's reference (plan S20-WL, Task 1, `astro-wl: the Earth-fixed turn`): TEME of date to ITRF,
ERFA's own pom00(x_p, y_p, s' = 0) . R3(gmst82(UT1)), at 25 instants seeded uniform in UTC from 2019-01-01 to 2028-01-01
with the committed table (public/data/earth-orientation.json), and at 5 instants seeded uniform from 1957 to 2019 with
zero orientation. Writes turn.json beside itself.

Each instant is a flight's: a launch at jd0 and a flight clock t (s), the instant being { a: jd0, b: t / 86400 } as
FlightEarth.utc(t) forms it. jd0 is the seeded instant less a seeded offset of up to three days, rounded to a double.
UT1 is formed as the base forms it (src/astro/base/time.ts, utcToUt1: { a, b + dut1 / 86400 }), and ERFA's gmst82 is
handed those two parts. UT1 - UTC and the pole are the table's, read as the base's eopAt reads it (linear between days,
a leap second's day keeping its own UT1 - UTC, the last day's values held after it), in the same double arithmetic;
before 2019-01-01 the flight's rule gives zero orientation. The base's polarMotion is pom00 with s' = 0 (the TIO
locator left out): so is this reference (pre-check A, section 1).

Run:  PYTHONDONTWRITEBYTECODE=1 python3 tests/fixtures/astro/wl/make_turn.py
"""
import json, math, pathlib, sys
import numpy as np
import erfa

HERE = pathlib.Path(__file__).resolve().parent
REPO = HERE.parents[3]
TABLE = json.loads((REPO / 'public/data/earth-orientation.json').read_text())['data']
ARCSEC = math.pi / (180 * 3600)
FIRST = 2458484.5          # 2019-01-01 0 h, the table's first day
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

def turn(a, b, dut1, xp, yp):
    g = erfa.gmst82(a, b + dut1 / 86400)
    return erfa.rxr(erfa.pom00(xp, yp, 0.0), erfa.rz(g, np.identity(3))), g

rng = np.random.default_rng(20261208)
cases = []
for era, lo, hi, n in (('table', FIRST, 2461406.5, 25), ('before2019', 2435839.5, FIRST, 5)):
    for _ in range(n):
        u = float(rng.uniform(lo, hi))
        t = float(rng.uniform(0.0, 259200.0))
        jd0 = u - t / 86400
        a, b = jd0, t / 86400
        if era == 'before2019':
            assert a + b < FIRST
        dut1, xp, yp = eop_at(a, b)
        m, g = turn(a, b, dut1, xp, yp)
        cases.append({'era': era, 'jd0': jd0, 't': t, 'utc': [a, b], 'eop': [dut1, xp, yp], 'gmst82': g,
                      'temeToItrf': [float(v) for v in m.reshape(9)]})

def f17(o):
    if isinstance(o, float):
        return float(f'{o:.17g}')
    if isinstance(o, dict):
        return {k: f17(v) for k, v in o.items()}
    return [f17(v) for v in o] if isinstance(o, list) else o

out = {
    'generator': 'tests/fixtures/astro/wl/make_turn.py',
    'libraries': 'pyerfa %s (gmst82, pom00, rz, rxr), numpy %s (default_rng, PCG64); Python %s' % (erfa.__version__, np.__version__, '.'.join(map(str, sys.version_info[:3]))),
    'seed': 20261208,
    'table': 'public/data/earth-orientation.json, asOf %s' % json.loads((REPO / 'public/data/earth-orientation.json').read_text())['asOf'],
    'note': 'per instant: era, jd0, t (s), utc = [jd0, t / 86400], eop = [dut1 s, xp rad, yp rad] as the base reads the table (zero before 2019), gmst82 of UT1 = [a, b + dut1/86400] (rad), and the row-major TEME -> ITRF matrix pom00(xp, yp, 0) . R3(gmst82); instants: 25 seeded uniform in UTC from 2019-01-01 to 2028-01-01, then 5 from 1957-01-01 to 2019-01-01, each with a seeded offset t of 0 to 3 days',
    'cases': cases,
}
(HERE / 'turn.json').write_text(json.dumps(f17(out), indent=1) + '\n')
print('turn.json: %d instants' % len(cases))
