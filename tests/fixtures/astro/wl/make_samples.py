"""Where W-L's Task 2 cases evaluate (plan S20-WL, Task 1's table): the Halton sequences and the seeded instants whose
reference is the app's own base (the general field routine, `eopAt`, `airDensity`, `indicesAt`, `sunOfDate`), so that no
outside value is needed, only the places. Writes samples.json beside itself.

  - field: `astro: the fast field is the general field`, 200,000 points of a Halton sequence (bases 2, 3, 5, from index
    `start`) in radius (6,356 km to 42,164 km), sin(latitude) and longitude;
  - air: `astro-wl: the air`, 10,000 states of a Halton sequence (bases 2, 3, 5, 7, 11, from index 1: index 0 would put a
    state at exactly 86 km) in height above the ellipsoid (86 to 1,000 km), sin(latitude), longitude, UTC (2019-01-01
    0 h to the end of the table's last day) and a launch offset (0 to 3 days) for the second flight clock; and, for the
    bands either side, 2,000 states below 86 km (from -0.5 km) and 2,000 above 1,000 km (to 2,500 km), bases 2, 3, 5, 7;
  - table: `astro-wl: the table`, 400 instants seeded uniform in UTC from 2019-01-01 0 h to the table's last day, its
    first and last day, noon of every day of September 2026, 10 instants before 2019 and 10 after the last day;
  - indices: `astro-wl: the indices`, 12:00 UTC of 1 January of every fourth year from 1957 to 2029, and of 2026-09-26
    (the snapshot's last day of measured flux), with the fleet's lift-off, 2026-09-15 12:00 UTC;
  - sunTrack: `astro: the Sun of date`, 10,000 instants seeded uniform in UTC from 1990-01-01 to 2060-01-01 whose four
    nodes (the whole hours k - 1 to k + 2 around the instant's hour [k, k + 1]) lie between the same two steps of
    TAI - UTC, and one instant seeded uniform in each of the 37 hours of 1990 to 2060 whose nodes straddle a step.
Instants are UTC Julian dates in two parts [a, b], a the day's 0 h and b the fraction of the day, as the base's Jd2.
Python's floats are IEEE doubles, so the arithmetic below is the test's to the bit.

Run:  PYTHONDONTWRITEBYTECODE=1 python3 tests/fixtures/astro/wl/make_samples.py
"""
import json, math, pathlib
import numpy as np

HERE = pathlib.Path(__file__).resolve().parent
REPO = HERE.parents[3]
EOP = json.loads((REPO / 'public/data/earth-orientation.json').read_text())

DAY0_1957 = 2435839.5   # 1957-01-01 0 h
DAY0_1990 = 2447892.5   # 1990-01-01 0 h
DAY0_2019 = 2458484.5   # 2019-01-01 0 h, the table's first day
DAY0_2060 = 2473459.5   # 2060-01-01 0 h
LAST_DAY = DAY0_2019 + len(EOP['data']['dut1']) - 1   # the table's last day, 0 h
assert EOP['data']['from'] == '2019-01-01'

def cal_jd(y, m, d):
    """Julian date of 0 h UTC of a civil date (proleptic Gregorian), as Date.UTC(y, m - 1, d) / 86400000 + 2440587.5."""
    a = (14 - m) // 12
    yy, mm = y + 4800 - a, m + 12 * a - 3
    return d + (153 * mm + 2) // 5 + 365 * yy + yy // 4 - yy // 100 + yy // 400 - 32045 - 0.5

assert cal_jd(2019, 1, 1) == DAY0_2019 and cal_jd(1990, 1, 1) == DAY0_1990 and cal_jd(2060, 1, 1) == DAY0_2060 and cal_jd(1957, 1, 1) == DAY0_1957

def split(days_since, day0):
    """[a, b] of an instant `days_since` days after `day0` (a whole day's 0 h)."""
    k = math.floor(days_since)
    return [day0 + k, days_since - k]

out = {
    'generator': 'tests/fixtures/astro/wl/make_samples.py',
    'libraries': 'numpy %s (default_rng, PCG64); Python %s' % (np.__version__, '.'.join(map(str, __import__('sys').version_info[:3]))),
}

# ---- the fast field
out['field'] = {
    'halton': {'bases': [2, 3, 5], 'start': 1, 'count': 200000},
    'radius': [6356e3, 42164e3], 'sinLat': [-1.0, 1.0], 'lon': [-math.pi, math.pi],
    'degreeOrder': [[20, 20], [2, 0], [2, 2], [0, 0]],
    'note': 'point i (from start): radius = r0 + (r1 - r0) h2, sin(lat) = -1 + 2 h3, lon = -pi + 2 pi h5, h_b the radical inverse of i in base b; x = r cos(lat) cos(lon), y = r cos(lat) sin(lon), z = r sin(lat)',
}

# ---- the air
out['air'] = {
    'halton': {'bases': [2, 3, 5, 7, 11], 'start': 1, 'count': 10000},
    'height': [86e3, 1000e3], 'sinLat': [-1.0, 1.0], 'lon': [-math.pi, math.pi],
    'utc': [DAY0_2019, LAST_DAY + 1], 'launchOffset': [0.0, 259200.0],
    'note': 'state i: h = 86 km + 914 km h2 above WGS-84, sin(lat) = -1 + 2 h3, lon = -pi + 2 pi h5, u = utc0 + (utc1 - utc0) h7 (one-number UTC JD), offset = 259200 h11 s; '
            'the point ecefFromGeodetic(lat, lon, h) is turned to TEME by framesAt(jd2(u), tableEop(jd2(u))).temeToItrf transposed; '
            'clock A: jd0 = 2019-01-01 0 h, t = (u - jd0) 86400; clock B: t = offset, jd0 = u - t / 86400',
}

out['airBands'] = {
    'halton': {'bases': [2, 3, 5, 7], 'start': 1, 'count': 2000},
    'below': [-500.0, 86e3], 'above': [1000e3, 2500e3], 'sinLat': [-1.0, 1.0], 'lon': [-math.pi, math.pi], 'utc': [DAY0_2019, LAST_DAY + 1],
    'note': 'the bands either side of the air: 2,000 states below 86 km and 2,000 above 1,000 km, each band\'s height h = h0 + (h1 - h0) h2, '
            'sin(lat), lon and u as for air, clock A only',
}

# ---- the table
rng = np.random.default_rng(20261206)
inside = sorted(rng.uniform(0.0, LAST_DAY - DAY0_2019, 400).tolist())
before = sorted(rng.uniform(0.0, DAY0_2019 - DAY0_1957, 10).tolist())
after = sorted(rng.uniform(1.0, 1200.0, 10).tolist())
sept = cal_jd(2026, 9, 1)
out['table'] = {
    'seed': 20261206,
    'firstDay': [DAY0_2019, 0.0], 'lastDay': [LAST_DAY, 0.0],
    'inside': [split(x, DAY0_2019) for x in inside],
    'noonsOfSeptember2026': [[sept + d, 0.5] for d in range(30)],
    'before2019': [split(x, DAY0_1957) for x in before],
    'afterLastDay': [split(x, LAST_DAY) for x in after],
    'note': '400 instants seeded uniform from the first day to the last day (numpy default_rng(seed).uniform, days), then 10 from 1957-01-01 to 2019-01-01 and 10 from one to 1,200 days after the last day, the same generator in that order',
}

# ---- the indices
out['indices'] = {
    'liftoff': [cal_jd(2026, 9, 15), 0.5],
    'dates': [[cal_jd(y, 1, 1), 0.5] for y in range(1957, 2030, 4)] + [[cal_jd(2026, 9, 26), 0.5]],
    'note': '12:00 UTC of 1 January of every fourth year from 1957 to 2029 and of 2026-09-26 (recentTo; measuredTo is 2026-09-25); the fleet\'s lift-off 2026-09-15 12:00 UTC',
}
assert len(out['indices']['dates']) == 20

# ---- the cheap Sun
STEPS = [(1990, 1), (1991, 1), (1992, 7), (1993, 7), (1994, 7), (1996, 1), (1997, 7), (1999, 1), (2006, 1), (2009, 1), (2012, 7), (2015, 7), (2017, 1)]
step_hours = [round((cal_jd(y, m, 1) - DAY0_1990) * 24) for y, m in STEPS]   # 0 h UTC of the day after each leap second, hours from 1990
total_hours = round((DAY0_2060 - DAY0_1990) * 24)
def straddles(k):
    return any(k - 1 < s <= k + 2 for s in step_hours)
leap_hours = [k for s in step_hours for k in (s - 2, s - 1, s) if 0 <= k < total_hours]
assert len(leap_hours) == 37 and all(straddles(k) for k in leap_hours)
rng = np.random.default_rng(20261207)
quiet = []
while len(quiet) < 10000:
    x = float(rng.uniform(0.0, DAY0_2060 - DAY0_1990))
    if not straddles(math.floor(x * 24)):
        quiet.append(x)
quiet.sort()
leap = []
for k in leap_hours:
    x = (k + float(rng.uniform(0.0, 1.0))) / 24
    assert math.floor(x * 24) == k
    leap.append(x)
out['sunTrack'] = {
    'seed': 20261207,
    'quiet': [split(x, DAY0_1990) for x in quiet],
    'leapHours': [split(x, DAY0_1990) for x in leap],
    'steps': ['%04d-%02d-01' % s for s in STEPS],
    'note': 'quiet: seeded uniform from 1990-01-01 to 2060-01-01 (days), drawn until 10,000 lie in an hour [k, k + 1] whose nodes k - 1 to k + 2 lie between the same two steps of TAI - UTC; '
            'leapHours: then one seeded uniform instant in each of the 37 hours whose nodes straddle a step (the three hours around each step, the two before 1990-01-01 left out)',
}

def f17(o):
    if isinstance(o, float):
        return float(f'{o:.17g}')
    if isinstance(o, dict):
        return {k: f17(v) for k, v in o.items()}
    return [f17(v) for v in o] if isinstance(o, list) else o

(HERE / 'samples.json').write_text(json.dumps(f17(out), indent=1) + '\n')
print('samples.json: field %d, air %d, table %d + %d + %d + %d, indices %d, sunTrack %d + %d' % (
    out['field']['halton']['count'], out['air']['halton']['count'], len(out['table']['inside']), len(out['table']['noonsOfSeptember2026']),
    len(out['table']['before2019']), len(out['table']['afterLastDay']), len(out['indices']['dates']), len(quiet), len(leap)))
