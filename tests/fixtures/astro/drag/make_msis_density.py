"""PA-R item 1: NRLMSISE-00's total mass density at 400 seeded points from two implementations that share no code
with the app's port (docs/development/plan/S20-audit-followup.md, section 4, item 1).

    python3 -m venv pa-r-env        # outside the repository
    pa-r-env/bin/pip install -r tests/fixtures/astro/drag/requirements-drag.txt
    pa-r-env/bin/python tests/fixtures/astro/drag/make_msis_density.py

Writes msis-density.json beside this script. No argument; nothing is read from the app.

The two references:
  pymsis   the NRL Fortran (version 0 of pymsis: NRLMSISE-00), `pymsis.calculate(date, lon, lat, alt, f107, f107a,
           [[ap] * 7], version=0)` with every switch on (pymsis's default; switch 9 = 1, the daily Ap). Its Fortran
           driver forms the local solar time as UT seconds / 3600 + longitude / 15 and calls GTD7D (checked here:
           see `checks` in the fixture). It works in single precision and takes the date to a whole second.
  C        the C release of Dominik Brodowski through the package `nrlmsise00`, `nrlmsise00._nrlmsise00.gtd7d(year,
           doy, sec, alt, lat, lon, lst, f107a, f107, ap, flags=[1] + [1] * 23)`: SI units (switch 0 on), every
           other switch on, the daily Ap, the local solar time given explicitly as the point's `lst`.

The app's convention, which both are given: the inputs are the app's `MsisInput` (src/astro/propagate/msis.ts):
the day of the year, the seconds of the UTC day, geodetic height (km), latitude and longitude (deg), the local solar
time sec / 3600 + lon / 15 folded into [0, 24) h, F10.7 of the previous day and its 81-day average, the daily Ap.
The total mass density is GTD7D's, the anomalous oxygen included, which is what the app's `msisDensity` returns
(src/astro/propagate/msis.ts says so; read for the choice only, no number taken from it).

The points: 80 for each of five activity sets (ECSS low, moderate and high, and two with F10.7 different from its
average), each set's first four at 120, 400, 800 and 1,000 km, the rest at heights uniform in [120, 1000] km;
latitude uniform in [-90, 90] deg, longitude uniform in [-180, 180) deg, the day of the year uniform in 1..366
(the year 2024), the second of the day uniform in 0..86399 (a whole second, which pymsis's date can carry).
numpy's default_rng with the seed SEED below.
"""
import datetime as dt
import json, math
from importlib.metadata import version
from pathlib import Path
import erfa
import numpy as np
import pymsis
from nrlmsise00._nrlmsise00 import gtd7, gtd7d

HERE = Path(__file__).resolve().parent
SEED = 20261202
YEAR = 2024
PER_SET = 80
SETS = [('ecss-low', 65.0, 65.0, 0.0), ('ecss-moderate', 140.0, 140.0, 15.0), ('ecss-high', 250.0, 250.0, 45.0),
        ('f107-below-average', 95.0, 150.0, 7.0), ('f107-above-average', 210.0, 130.0, 30.0)]
HAND_HEIGHTS = [120.0, 400.0, 800.0, 1000.0]
SI_FLAGS = [1] + [1] * 23
VERSIONS = dict(pymsis=version('pymsis'), nrlmsise00=version('nrlmsise00'), numpy=version('numpy'), pyerfa=version('pyerfa'))
assert VERSIONS['pymsis'] == '0.13.0' and VERSIONS['nrlmsise00'] == '0.1.2', VERSIONS


def lst_of(sec, lon):
    """The app's local solar time: sec / 3600 + lon / 15, folded into [0, 24)."""
    return ((sec / 3600 + lon / 15) % 24 + 24) % 24


def date_of(doy, sec):
    return dt.datetime(YEAR, 1, 1) + dt.timedelta(days=doy - 1, seconds=sec)


def ref_pymsis(p):
    d = np.datetime64(date_of(p['doy'], p['sec']), 's')
    out = pymsis.calculate(d, p['lon'], p['lat'], p['alt'], p['f107'], p['f107a'], [[p['ap']] * 7], version=0)
    return float(np.asarray(out).ravel()[0])


def ref_c(p, fn=gtd7d):
    ds, _ = fn(YEAR, p['doy'], float(p['sec']), p['alt'], p['lat'], p['lon'], p['lst'], p['f107a'], p['f107'], p['ap'],
               flags=SI_FLAGS)
    return float(ds[5])


rng = np.random.default_rng(SEED)
points = []
for name, f107, f107a, ap in SETS:
    for k in range(PER_SET):
        alt = HAND_HEIGHTS[k] if k < len(HAND_HEIGHTS) else float(rng.uniform(120.0, 1000.0))
        lat = float(rng.uniform(-90.0, 90.0))
        lon = float(rng.uniform(-180.0, 180.0))
        doy = int(rng.integers(1, 367))
        sec = int(rng.integers(0, 86400))
        p = dict(set=name, doy=doy, sec=float(sec), alt=alt, lat=lat, lon=lon, lst=lst_of(sec, lon), f107=f107, f107a=f107a, ap=ap)
        points.append(p)
assert len(points) == 400

worst = dict(rel=0.0, index=-1)
for i, p in enumerate(points):
    a, c = ref_pymsis(p), ref_c(p)
    assert a > 0 and c > 0 and math.isfinite(a) and math.isfinite(c), p
    p['pymsis'] = a
    p['c'] = c
    rel = abs(a / c - 1)
    if rel > worst['rel']: worst = dict(rel=rel, index=i)
assert worst['rel'] < 1e-3, f'the two references differ by {worst["rel"]:.3e} at point {worst["index"]}: find out why before going on'
BOUND = max(3 * worst['rel'], 1e-9)

# ---- checks of the conventions, on the references alone
# (a) pymsis version 0 is GTD7D, not GTD7: at 800 km the two differ by about 1 %, pymsis follows GTD7D
# (b) pymsis forms the local solar time as UT + lon / 15: the C version given lst + 3 h moves by more than 1e-3
checks = []
for alt in (400.0, 800.0):
    for name, f107, f107a, ap in SETS[:3]:
        p = dict(doy=106, sec=27000.0, alt=alt, lat=20.0, lon=-120.0, f107=f107, f107a=f107a, ap=ap)
        p['lst'] = lst_of(p['sec'], p['lon'])
        a, d7d, d7 = ref_pymsis(p), ref_c(p), ref_c(p, gtd7)
        shifted = ref_c(dict(p, lst=(p["lst"] + 3.0) % 24))
        checks.append(dict(alt=alt, set=name, pymsisOverGtd7d=a / d7d - 1, pymsisOverGtd7=a / d7 - 1, pymsisOverGtd7dLstPlus3h=a / shifted - 1))
        assert abs(a / d7d - 1) < 1e-4 and abs(a / shifted - 1) > 1e-3, checks[-1]
assert any(abs(c['pymsisOverGtd7']) > 1e-3 for c in checks if c['alt'] == 800.0)

# ---- what the other entry point (GTD7, no anomalous oxygen) would change: GTD7D / GTD7 - 1 on a grid, C version
ao = []
for alt in (120.0, 400.0, 800.0):
    for name, f107, f107a, ap in SETS[:3]:
        ratios = []
        for lat in (-60.0, 0.0, 60.0):
            for doy in (80, 172, 264, 355):
                for hour in range(0, 24, 3):
                    sec = hour * 3600.0
                    for lon in (0.0, 120.0, -120.0):
                        p = dict(doy=doy, sec=sec, alt=alt, lat=lat, lon=lon, lst=lst_of(sec, lon), f107=f107, f107a=f107a, ap=ap)
                        ratios.append(ref_c(p) / ref_c(p, gtd7) - 1)
        ao.append(dict(alt=alt, set=name, min=min(ratios), max=max(ratios), mean=sum(ratios) / len(ratios), n=len(ratios)))

# ---- (review round) the input's own check: Earth-fixed positions and UTC dates of chosen points, from pyerfa, so
# that the app's msisInputEarthFixed can be held to every field of the stored input. Chosen per set, without any
# random draw (the 400 points above are unchanged): the two points nearest the date line on each side of it, and
# the two points nearest 0 h local solar time on each side of it.
def chosen():
    idx = []
    for name, *_ in SETS:
        rows = [(i, p) for i, p in enumerate(points) if p['set'] == name]
        east = sorted((p for p in rows if p[1]['lon'] > 0), key=lambda q: 180 - q[1]['lon'])[:2]
        west = sorted((p for p in rows if p[1]['lon'] < 0), key=lambda q: 180 + q[1]['lon'])[:2]
        before = sorted((p for p in rows if p[1]['lst'] >= 12), key=lambda q: 24 - q[1]['lst'])[:2]
        after = sorted((p for p in rows if p[1]['lst'] < 12), key=lambda q: q[1]['lst'])[:2]
        for i, _ in east + west + before + after:
            if i not in idx: idx.append(i)
    return idx


earth_fixed = []
for i in chosen():
    p = points[i]
    r = erfa.gd2gc(1, math.radians(p['lon']), math.radians(p['lat']), p['alt'] * 1000.0)   # 1: WGS-84
    back = erfa.gc2gd(1, r)
    # ERFA's own inverse returns the point (it is one pass of Halley's method: 3e-11 deg and 3e-12 km at worst here)
    assert abs(back[2] / 1000.0 - p['alt']) < 1e-10 and abs(math.degrees(back[1]) - p['lat']) < 1e-10, (i, back)
    d = date_of(p['doy'], p['sec'])
    a, b = erfa.dtf2d('UTC', d.year, d.month, d.day, d.hour, d.minute, float(d.second))
    earth_fixed.append(dict(index=i, r=dict(x=float(r[0]), y=float(r[1]), z=float(r[2])), utc=dict(a=float(a), b=float(b))))
assert len(earth_fixed) >= 20


def f17(o):
    if isinstance(o, float):
        return float(f'{o:.17g}')
    if isinstance(o, dict):
        return {k: f17(v) for k, v in o.items()}
    return [f17(v) for v in o] if isinstance(o, list) else o


out = dict(
    script='make_msis_density.py', versions=VERSIONS,
    about='NRLMSISE-00 total mass density (kg/m^3, GTD7D: the anomalous oxygen included) at 400 points from two '
          'implementations that share no code with the app: `pymsis` (the NRL Fortran, version 0) and `c` (the C release '
          'through the package nrlmsise00). Each point is the app\'s MsisInput: doy, sec (s of the UTC day), alt (km, '
          'geodetic, WGS-84), lat and lon (deg, geodetic), lst (h, sec/3600 + lon/15 folded into [0, 24)), f107 (previous '
          'day), f107a (81-day average), ap (daily). Every switch on; switch 9 = 1 (the daily Ap).',
    seed=SEED, year=YEAR,
    sampling='per set: the first four points at 120, 400, 800, 1000 km, the rest uniform in [120, 1000] km; lat uniform '
             '[-90, 90], lon uniform [-180, 180), doy uniform 1..366, sec uniform 0..86399 (whole seconds); numpy '
             'default_rng(seed), drawn in the order alt (if not a hand height), lat, lon, doy, sec',
    sets=[dict(name=n, f107=a, f107a=b, ap=c) for n, a, b, c in SETS],
    how=dict(pymsis='pymsis.calculate(datetime64(2024-01-01 + doy - 1 days + sec s), lon, lat, alt, f107, f107a, [[ap] * 7], version=0)[0]',
             c='nrlmsise00._nrlmsise00.gtd7d(2024, doy, sec, alt, lat, lon, lst, f107a, f107, ap, flags=[1] * 24)[0][5]'),
    mutual=dict(largest=worst['rel'], at=worst['index'], what='max over the 400 points of |pymsis / c - 1|'),
    bound=dict(value=BOUND, rule='max(3 x mutual.largest, 1e-9): the bound for the app\'s msisDensity against either reference'),
    checks=dict(what='pymsis version 0 follows GTD7D and UT + lon / 15: pymsis / GTD7D - 1, pymsis / GTD7 - 1, and pymsis '
                     'against GTD7D with the local solar time three hours later (doy 106, 27000 s, lat 20, lon -120)',
                cases=checks),
    anomalousOxygen=dict(what='GTD7D / GTD7 - 1 (C version): what the other entry point would remove; 288 points per '
                              'row (lat -60, 0, 60; doy 80, 172, 264, 355; every 3 h; lon 0, 120, -120)', rows=ao),
    points=points,
    earthFixed=dict(what='(review round) for the input check of the app\'s msisInputEarthFixed: the point\'s index, its '
                         'Earth-fixed position (m) from pyerfa gd2gc(1 = WGS-84, lon, lat, alt), and its UTC date in two '
                         'parts from pyerfa dtf2d; per set the two points nearest the date line on each side and the two '
                         'nearest 0 h local solar time on each side', rows=earth_fixed))
(HERE / 'msis-density.json').write_text(json.dumps(f17(out), indent=1) + '\n')
print(f'versions {VERSIONS}')
print(f'earth-fixed rows: {len(earth_fixed)}')
print(f'mutual difference: largest |pymsis / c - 1| = {worst["rel"]:.4e} at point {worst["index"]} '
      f'({points[worst["index"]]["set"]}, {points[worst["index"]]["alt"]:.1f} km); bound for the app {BOUND:.4e}')
for c in checks:
    print(f'check {c["alt"]:5.0f} km {c["set"]:14s} pymsis/GTD7D-1 {c["pymsisOverGtd7d"]:+.2e}  pymsis/GTD7-1 {c["pymsisOverGtd7"]:+.2e}  lst+3h {c["pymsisOverGtd7dLstPlus3h"]:+.2e}')
for r in ao:
    print(f'GTD7D/GTD7-1 at {r["alt"]:5.0f} km {r["set"]:14s} min {r["min"]:.3e} mean {r["mean"]:.3e} max {r["max"]:.3e}')
by_alt = {}
for p in points:
    b = 'under 300' if p['alt'] < 300 else ('300-600' if p['alt'] < 600 else '600-1000')
    by_alt[b] = max(by_alt.get(b, 0.0), abs(p['pymsis'] / p['c'] - 1))
print('largest mutual difference by height:', {k: f'{v:.2e}' for k, v in by_alt.items()})
