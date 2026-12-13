"""The Sun of date's reference (plan S20-WL, Task 1, `astro: the Sun of date` and `astro-wl: one LTAN` (ii)): Skyfield's
geometric Sun (the Sun's position less the Earth's at the same instant, from JPL DE421: no light time, no aberration,
as the base's Sun is geometric) turned to Skyfield's TEME (skyfield.sgp4lib.TEME.rotation_at), at the 1,688 instants of
refs 4a (tests/fixtures/astro/evidence/wl-refs/record.mjs, refs_4a.py): seven named dates, the two sun-synchronous
fleet launches (vegac/sso/50 and pslvxl/sso/50, read from vertical-states.json), and the 2,600-point grid from
1957-01-01 to 2100-12-31 at (k + 0.37)/2600, those before 2050-01-01 (DE421 ends in 2050). Writes sun.json beside
itself.

Each instant is a JavaScript time value `ms`; the app's UTC is jd2(ms / 86400000 + 2440587.5) (src/astro/base/time.ts),
written here as [a, b] with the same double arithmetic. Skyfield is asked at the base's own TT of that UTC (utcToTt:
TAI - UTC from ERFA's table, as the base's taiMinusUtc reads it, held at 1960-01-01 before it; TT - TAI 32.184 s): the
cleaner of the two choices pre-check A section 3 measured (both give the same worst instant).

Run:  PYTHONDONTWRITEBYTECODE=1 python3 tests/fixtures/astro/wl/make_sun.py <folder holding de421.bsp>
"""
import datetime, hashlib, json, math, pathlib, sys
import numpy as np
import erfa
import skyfield
from skyfield.api import load, load_file
from skyfield.sgp4lib import TEME

HERE = pathlib.Path(__file__).resolve().parent
BSP = pathlib.Path(sys.argv[1]) / 'de421.bsp'
SHA = hashlib.sha256(BSP.read_bytes()).hexdigest()
eph = load_file(str(BSP))
earth, sun = eph['earth'], eph['sun']
ts = load.timescale(builtin=True)

def utc_ms(y, mo, d, h=0, mi=0, s=0, msec=0):
    return (datetime.datetime(y, mo, d, h, mi, s, tzinfo=datetime.timezone.utc) - datetime.datetime(1970, 1, 1, tzinfo=datetime.timezone.utc)) // datetime.timedelta(milliseconds=1) + msec

named = [
    ('fleet LAUNCH_TIME 2026-09-15 12:00', utc_ms(2026, 9, 15, 12)),
    ('d06 2026-10-01 12:00', utc_ms(2026, 10, 1, 12)),
    ('passes 2026-09-21 00:00', utc_ms(2026, 9, 21)),
    ('eclipse 2027-03-20 20:25', utc_ms(2027, 3, 20, 20, 25)),
    ('eclipse 2027-06-21 14:11', utc_ms(2027, 6, 21, 14, 11)),
    ('Apollo 11 1969-07-16 13:32', utc_ms(1969, 7, 16, 13, 32)),
    ('Sputnik-1 1957-10-04 19:28', utc_ms(1957, 10, 4, 19, 28, 34)),
]
vert = json.loads((HERE / 'vertical-states.json').read_text())
for f in vert['flights']:
    if f['case'] in ('vegac/sso/50', 'pslvxl/sso/50'):
        iso = f['launchTime']
        d = datetime.datetime.strptime(iso, '%Y-%m-%dT%H:%M:%S.%fZ').replace(tzinfo=datetime.timezone.utc)
        named.append(('%s launch' % f['case'], (d - datetime.datetime(1970, 1, 1, tzinfo=datetime.timezone.utc)) // datetime.timedelta(milliseconds=1)))
assert len(named) == 9
T0, T1, N = float(utc_ms(1957, 1, 1)), float(utc_ms(2100, 12, 31)), 2600
END = float(utc_ms(2050, 1, 1))
instants = [(n, float(ms)) for n, ms in named] + [(None, T0 + ((T1 - T0) * (k + 0.37)) / N) for k in range(N)]
instants = [(n, ms) for n, ms in instants if ms < END]
assert len(instants) == 1688, len(instants)

def jd2(jd):
    a = math.floor(jd - 0.5) + 0.5
    return a, jd - a

def tai_minus_utc(a, b):
    """src/astro/base/time.ts taiMinusUtc: ERFA's table (dat), the MJD day and its fraction, held at 1960-01-01 before it."""
    t = (a - 2400000.5) + b
    day = math.floor(t); fd = t - day
    if day < 36934:
        day, fd = 36934, 0.0
    y, m, d, _ = erfa.jd2cal(2400000.5, float(day))
    return float(erfa.dat(int(y), int(m), int(d), fd))

rows = []
for name, ms in instants:
    jd = ms / 86400000 + 2440587.5
    a, b = jd2(jd)
    btt = (b + tai_minus_utc(a, b) / 86400) + 32.184 / 86400
    t = ts.tt_jd(a, btt)
    geo = (sun.at(t) - earth.at(t)).position.au
    s = TEME.rotation_at(t) @ geo
    u = s / np.linalg.norm(s)
    rows.append({'name': name, 'ms': ms, 'utc': [a, b], 'tt': [a, btt], 'teme': [float(x) for x in u],
                 'ra': float(math.atan2(u[1], u[0]) % (2 * math.pi)), 'dec': float(math.asin(u[2]))})

def f17(o):
    if isinstance(o, float):
        return float(f'{o:.17g}')
    if isinstance(o, dict):
        return {k: f17(v) for k, v in o.items()}
    return [f17(v) for v in o] if isinstance(o, list) else o

out = {
    'generator': 'tests/fixtures/astro/wl/make_sun.py',
    'libraries': 'Skyfield %s (load.timescale(builtin=True), sgp4lib.TEME.rotation_at), JPL DE421, pyerfa %s (jd2cal, dat), numpy %s; Python %s' % (
        skyfield.__version_info__ if hasattr(skyfield, '__version_info__') else skyfield.__version__, erfa.__version__, np.__version__, '.'.join(map(str, sys.version_info[:3]))),
    'de421Sha256': SHA,
    'note': 'per instant: name (or null for the grid), ms (JavaScript time value), utc = jd2(ms / 86400000 + 2440587.5) as [a, b], tt as [a, b] (the base\'s utcToTt), the geometric Sun\'s unit vector in Skyfield\'s TEME at that TT, its right ascension in [0, 2 pi) and declination, rad',
    'rows': rows,
}
(HERE / 'sun.json').write_text(json.dumps(f17(out), indent=1) + '\n')
print('sun.json: %d instants, DE421 %s' % (len(rows), SHA))
