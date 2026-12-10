"""P3-E0 fixture: the calendar of src/astro/tools/calendar.ts against ERFA (d2dtf, dtf2d, cal2jd).

    python3 -m venv astro-venv && astro-venv/bin/pip install -r tests/fixtures/astro/requirements.txt
    astro-venv/bin/python make_calendar_fixture.py

Writes erfa-calendar.json beside this script, compactly (separators (',', ':')): with indent=1 it would pass the 1 MB that
tests/repo-hygiene.test.ts allows a tracked file. Floats carry 17 significant digits. It uses pyerfa and numpy only.

  instants  700 instants, each stored in four splits of the two-part Julian date (the day's JD at 0 h and the fraction;
            2400000.5 and the rest; the whole date in one double and 0; the fraction and the day's JD at 0 h), and for each
            split and each n of 0, 3, 6, 9 the seven integers of erfa.d2dtf('TAI', n, a, b):
            year, month, day, hour, minute, whole second, fraction in units of 1e-n s.
            The first 400 come from numpy.random.default_rng(20261209): 400 integer days drawn uniformly over MJD 15020
            (1900-01-01) to 88433 (2100-12-31), then 400 fractions from rng.random(). The next 300 are decimal half-way
            instants, 100 for each n of 0, 3 and 6, drawn from the same generator after those: for each n, 100 integer days,
            then 100 integer unit counts u uniform in [0, 86400 * 10^n); the time of day is (u + 0.5) * 1e-n s, held as the
            whole number 10u + 5 of units of 1e-(n+1) s, and the fraction of the day is formed as the interface forms b,
            (60 * (60 * hour + minute) + second) / 86400, with second the double nearest r / 10^(n+1) for the whole
            number r of those units left after the hours and the minutes.
  hand      390 instants in the first split, for n = 0 to 9: the first and the last day of every month of 1900, 2000, 2024
            and 2100 (96 days) at 0 h, 12 h, 23:59:59.9996 (the fraction 86399.9996 / 86400) and 1 - 2^-53 of a day
            (384); 2024-06-15 at 12:34:59.9996 and 12:59:59.9996; 0001-01-01 and 9999-12-31 at 0 h and 12 h.
  parts     for the 700 instants of the first split at n = 9: the two numbers of erfa.dtf2d('TAI', ...) for the stored
            integers, the second being the double of the text 'ss.fffffffff' (the generator asserts that it is the same
            double as (s * 1e9 + f) / 1e9).
  refused   eight dates erfa.dtf2d refuses (the generator checks each).
Every date is a pair [a, b] of doubles. Seconds, days, Julian dates.
"""
import json, math, warnings
from pathlib import Path
import numpy as np
import erfa

warnings.simplefilter('ignore', erfa.ErfaWarning)
OUT = Path(__file__).resolve().parent / 'erfa-calendar.json'
SEED = 20261209
NS = (0, 3, 6, 9)
MJD0 = int(erfa.cal2jd(1900, 1, 1)[1])
MJD1 = int(erfa.cal2jd(2100, 12, 31)[1])
assert (MJD0, MJD1) == (15020, 88433)
MLEN = (31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31)
HAND_YEARS = (1900, 2000, 2024, 2100)


def leap(y): return y % 4 == 0 and (y % 100 != 0 or y % 400 == 0)


def day0(y, m, d):
    d1, d2 = erfa.cal2jd(y, m, d)
    return float(d1) + float(d2)               # 0 h, a half-integer Julian date (exact)


def fields(a, b, n):
    """The seven integers of erfa.d2dtf('TAI', n, a, b)."""
    y, mo, d, hmsf = erfa.d2dtf('TAI', n, a, b)
    return [int(y), int(mo), int(d), int(hmsf['h']), int(hmsf['m']), int(hmsf['s']), int(hmsf['f'])]


def f17(o):
    if isinstance(o, float):
        return float(f'{o:.17g}')
    if isinstance(o, dict):
        return {k: f17(v) for k, v in o.items()}
    return [f17(v) for v in o] if isinstance(o, list) else o


def time_b(u, n):
    """The fraction of the day of a time of day of u units of 10^-n s, formed as the interface forms b."""
    p = 10 ** n
    h = u // (3600 * p); r = u - h * 3600 * p
    mi = r // (60 * p); r = r - mi * 60 * p
    sec = r / 10.0 ** n                        # the double nearest the decimal second
    return (60.0 * (60 * int(h) + int(mi)) + sec) / 86400.0


def splits(mjd, fr):
    day = 2400000.5 + float(mjd)
    return [[day, fr], [2400000.5, float(mjd) + fr], [day + fr, 0.0], [fr, day]]


# ---- the instants
rng = np.random.default_rng(SEED)
days = rng.integers(MJD0, MJD1 + 1, 400)
fracs = rng.random(400)
base = [(int(days[i]), float(fracs[i])) for i in range(400)]
for n in (0, 3, 6):
    dd = rng.integers(MJD0, MJD1 + 1, 100)
    uu = rng.integers(0, 86400 * 10 ** n, 100, dtype=np.int64)
    for i in range(100):
        base.append((int(dd[i]), time_b(int(uu[i]) * 10 + 5, n + 1)))
assert len(base) == 700 and all(0.0 <= f < 1.0 for _, f in base)

instants = []
for mjd, fr in base:
    sp = splits(mjd, fr)
    instants.append(dict(mjd=mjd, fraction=fr, splits=[dict(a=a, b=b, fields={str(n): fields(a, b, n) for n in NS}) for a, b in sp]))

# ---- the hand instants
hand = []
for y in HAND_YEARS:
    for m in range(1, 13):
        last = MLEN[m - 1] + (1 if m == 2 and leap(y) else 0)
        for d in (1, last):
            for label, fr in (('00:00:00', 0.0), ('12:00:00', 0.5), ('23:59:59.9996', 86399.9996 / 86400.0), ('1-2^-53', 1.0 - 2.0 ** -53)):
                hand.append((f'{y:04d}-{m:02d}-{d:02d} {label}', day0(y, m, d), fr))
assert len(hand) == 384
for label, fr in (('12:34:59.9996', 45299.9996 / 86400.0), ('12:59:59.9996', 46799.9996 / 86400.0)):
    hand.append((f'2024-06-15 {label}', day0(2024, 6, 15), fr))
for y, m, d in ((1, 1, 1), (9999, 12, 31)):
    for label, fr in (('00:00:00', 0.0), ('12:00:00', 0.5)):
        hand.append((f'{y:04d}-{m:02d}-{d:02d} {label}', day0(y, m, d), fr))
assert len(hand) == 390 and len({h[0] for h in hand}) == 390
hand_out = [dict(name=name, a=a, b=b, rows=[fields(a, b, n) for n in range(10)]) for name, a, b in hand]

# the named case: the end of February 2024 rounds across midnight
named = next(h for h in hand_out if h['name'] == '2024-02-29 23:59:59.9996')
assert named['rows'][3] == [2024, 3, 1, 0, 0, 0, 0] and named['rows'][4] == [2024, 2, 29, 23, 59, 59, 9996]

# ---- the edge instants: splits with a negative or tiny part, where step 5's inner branch is reached
edge_in = [('(2460000.5, -2^-60)', 2460000.5, -2.0 ** -60), ('(-2^-60, 2460000.5)', -2.0 ** -60, 2460000.5), ('(2460001.0, 0.49999999999999994)', 2460001.0, 0.49999999999999994)]
for i in range(100):
    edge_in.append((f'instant {i}: first split, day + 1 and fraction - 1', instants[i]['splits'][0]['a'] + 1.0, instants[i]['splits'][0]['b'] - 1.0))
edge = [dict(name=name, a=a, b=b, rows=[fields(a, b, n) for n in range(10)]) for name, a, b in edge_in]
assert len(edge) == 103 and sum(len(e['rows']) for e in edge) == 1030
assert edge[0]['rows'][3] == [2023, 2, 25, 0, 0, 0, 0] and edge[1]['rows'][3] == [2023, 2, 25, 0, 0, 0, 0]
assert edge[2]['rows'][3] == [2023, 2, 26, 0, 0, 0, 0]

# ---- the parts: the text 'ss.fffffffff' is the double (s * 1e9 + f) / 1e9
parts = []
for inst in instants:
    sp = inst['splits'][0]
    y, mo, d, h, mi, s, f = sp['fields']['9']
    sec = (s * 1e9 + f) / 1e9
    assert sec == float(f'{s:02d}.{f:09d}'), (s, f)
    a, b = erfa.dtf2d('TAI', y, mo, d, h, mi, sec)
    parts.append([float(a), float(b)])
assert len(parts) == 700

# ---- the refused dates
REFUSED = [(1900, 2, 29), (2100, 2, 29), (2023, 2, 29), (2024, 2, 30), (2024, 0, 10), (2024, 13, 1), (2024, 1, 0), (2024, 1, 32)]
for y, m, d in REFUSED:
    try:
        erfa.dtf2d('TAI', y, m, d, 0, 0, 0.0)
    except erfa.ErfaError:
        continue
    raise AssertionError(f'erfa.dtf2d did not refuse {y}-{m}-{d}')
refused = [f'{y:04d}-{m:02d}-{d:02d}' for y, m, d in REFUSED]

# ---- what the tests rely on, checked with ERFA here: the text round trip and the instant-and-back bound
def iso(fl, n):
    y, mo, d, h, mi, s, f = fl
    return f'{y:04d}-{mo:02d}-{d:02d}T{h:02d}:{mi:02d}:{s:02d}' + (f'.{f:0{n}d}' if n > 0 else '')


def read(text):
    date, clock = text.split('T')
    y, mo, d = (int(x) for x in date.split('-'))
    hh, mm, ss = clock.split(':')
    return erfa.dtf2d('TAI', y, mo, d, int(hh), int(mm), float(ss))


roundtrip = 0
for inst in instants:
    for sp in inst['splits']:
        for n in NS:
            t = iso(sp['fields'][str(n)], n)
            a, b = read(t)
            assert iso(fields(a, b, n), n) == t, t
            roundtrip += 1
for h in hand_out:
    for n in NS:
        t = iso(h['rows'][n], n)
        a, b = read(t)
        assert iso(fields(a, b, n), n) == t, t
        roundtrip += 1
assert roundtrip == 700 * 4 * 4 + 390 * 4

worst_back = 0.0
for inst in instants:
    sp = inst['splits'][0]
    a, b = read(iso(sp['fields']['9'], 9))
    worst_back = max(worst_back, abs(((a - sp['a']) + (b - sp['b'])) * 86400.0))
assert worst_back <= 7e-10, worst_back

doc = dict(
    generator=f'pyerfa {erfa.__version__} (ERFA {erfa.version.erfa_version}): d2dtf, dtf2d, cal2jd; numpy {np.__version__} default_rng({SEED})',
    script='make_calendar_fixture.py',
    versions=dict(pyerfa=erfa.__version__, erfa=erfa.version.erfa_version, numpy=np.__version__),
    seed=SEED,
    layout=dict(
        instants='[{mjd, fraction, splits: [4 x {a, b, fields: {"0","3","6","9": [year, month, day, hour, minute, whole second, fraction in units of 1e-n s]}}]}]; '
                 'splits: (day JD at 0 h, fraction), (2400000.5, mjd + fraction), (whole date, 0), (fraction, day JD at 0 h); '
                 'instants 0-399 uniform, 400-499 half-way at n = 0, 500-599 at n = 3, 600-699 at n = 6',
        hand='[{name, a, b, rows: [10 x the seven integers, for n = 0 to 9]}], first split',
        parts='[[a, b]] of erfa.dtf2d(TAI, ...) for instants[i].splits[0].fields["9"], second = (s * 1e9 + f) / 1e9',
        refused='dates (YYYY-MM-DD) that erfa.dtf2d refuses',
        edge='[{name, a, b, rows: [10 x the seven integers, for n = 0 to 9]}]: 3 named instants, then instants[0..99].splits[0] as (a + 1, b - 1)'),
    instants=instants, hand=hand_out, parts=parts, refused=refused, edge=edge)
OUT.write_text(json.dumps(f17(doc), separators=(',', ':')) + '\n')
print(f'{OUT.name}: {OUT.stat().st_size} bytes; instants {len(instants)} x 4 splits; hand {len(hand_out)} x 10 rows; parts {len(parts)}; '
      f'refused {len(refused)}; edge {len(edge)}; text round trips checked {roundtrip}; worst instant-and-back {worst_back:.3e} s')
