# E-0 pre-check (state views and calendar): scripts and raw output

Reference-side measurements for the draft interface in `INTERFACE.md`. Nothing here is product code, nothing was written
into the repository. Run on 2026-12-09 with the pinned Python (3.13; numpy 2.5.5, mpmath 1.4.1, pyerfa 2.0.1.5,
skyfield 1.55, orekit_jpype 13.1.9.0), Java 21, Node v22.23.5.

Environment: `P3_REPO` (the repository, read only), `P3_OUT` (a scratch folder outside it; here `out/`), `P3_DATA` (the
orekit-data archive), `P3_PY` (the pinned Python), `PYTHONDONTWRITEBYTECODE=1`. `./run_all.sh` runs everything in order
(about six minutes). Seed 20261209 everywhere: `numpy.random.default_rng` (PCG64) in Python, mulberry32 in `timeviews.mjs`.

| Script | What it shows | Command | Output |
|---|---|---|---|
| `cal.py` | the calendar of the draft interface in plain Python floats (ERFA's `jd2cal`, `d2tf`, `d2dtf`, `cal2jd`, `dtf2d` operation for operation) with the wrong variants switched by name; imported by the others | (module) | |
| `samples.py` | the 200,000 seeded instants (uniform, decimal, decimal half-way, around midnight), the six splits of the two-part date, the hand cases; imported | (module) | |
| `cal_check.py` | claim 1: fields against `erfa.d2dtf('TAI')` and parts against `erfa.dtf2d('TAI')` bit for bit, 12,000,000 comparisons; `jd2cal` alone; the hand cases; ERFA's rounding against exact rational rounding; the day algorithm against Python `datetime` for every day of years 1 to 9999; which dates are accepted | `$P3_PY cal_check.py` | `raw/cal_check.txt` |
| `cal_roundtrip.py` | claim 2: the text round trip for 0 to 12 decimals (200,000 texts each) with its noise; the time round trip exactly and as formed in doubles, by split; the day-of-year form against `datetime` for every day 1900 to 2100; what `parseIso` refuses | `$P3_PY cal_roundtrip.py` | `raw/cal_roundtrip.txt` |
| `cal_wrong.py` | nine wrong calendars against each proposed check (K1 to K8): which check fails which | `$P3_PY cal_wrong.py` | `raw/cal_wrong.txt` |
| `cal_js_cases.py`, `cal.mjs`, `cal_js.mjs` | the same calendar in JavaScript (Node doubles, `Math.floor`, `Number()`): 603,840 field and part comparisons with ERFA's values, 50,000 texts, the day number against JavaScript `Date` for years 1 to 9999, bad input | `$P3_PY cal_js_cases.py; node cal_js.mjs` | `raw/cal_js_cases.txt`, `raw/cal_js.txt` |
| `build.mjs` | bundles the base's `time.ts`, `frames.ts`, `geodesy.ts` into `$P3_OUT/base.mjs` with the repository's rolldown | `node build.mjs` | `raw/build.txt` |
| `views.mjs` | the stand-in for `fromGcrf`, `toGcrf`, `stateViews`, `rswComponents`, `timeViews`, composed from the bundled base as the interface text defines them, with the wrong variants; imported | (module) | |
| `rt_cases.py`, `rt.mjs` | claim 3: `toGcrf(fromGcrf(s))` for 2,600 seeded states (2,000 in four bands of radius, 300 at 7,000 km, 300 at 42,164 km), instants 2019 to 2027, the project's Earth-orientation table; by frame and radius against one step of a double; the matrices against their transposes; four wrong inverses | `$P3_PY rt_cases.py; node rt.mjs` | `raw/rt_cases.txt`, `raw/rt.txt` |
| `rt_exact.py` | the same round trip in exact rational arithmetic on the base's double matrices: how much is the matrices and how much rounding | `$P3_PY rt_exact.py` | `raw/rt_exact.txt` |
| `orekit_views.py` | claim 4, reference side: Orekit's EME2000, TEME, ITRF states (position and velocity), geodetic points, rotation rates and differenced Earth-fixed velocities for 294 level-E states at the 73 tie instants; Orekit's frames held to ERFA (IAU 2006/2000A with its own EOP, the bias, the 1976/1980 TEME) and Skyfield; its geodetic point held to a 40-digit solution | `PYTHONPATH=$P3_REPO/tests/fixtures/astro/evidence/p3-precheck $P3_PY orekit_views.py 2>/dev/null` | `raw/orekit_views.txt` |
| `orekit_cmp.mjs` | claim 4: the stand-in views against Orekit by orbit (m, mas, m/s); the cause of each difference; the wrong variants (transposed, no bias, no omega x r, GMST of 2000, the point before polar motion); TEME against Skyfield and ERFA | `node orekit_cmp.mjs` | `raw/orekit_cmp.txt` |
| `teme_fixture.mjs` | the TEME view against the repository's existing Skyfield fixture, and the wrong sidereal angle on it | `node teme_fixture.mjs` | `raw/teme_fixture.txt` |
| `rsw.py`, `rsw.mjs` | `rswComponents` against Orekit `LOFType.QSW` and a 50-digit evaluation: 100 seeded states and difference vectors, nearly parallel position and velocity, a nearly circular orbit, a worked example at e = 0.7; the along-velocity variant | `PYTHONPATH=... $P3_PY rsw.py 2>/dev/null; node rsw.mjs` | `raw/rsw_ref.txt`, `raw/rsw.txt` |
| `timeviews.mjs` | `timeViews` is the base's functions bit for bit; what TDB - TT at the wrong argument and TT through one number leave | `node timeviews.mjs` | `raw/timeviews.txt` |

`out/` holds the intermediate files (the bundle, the JSON handed between the Python and Node sides, and the pyerfa
2.0.1.5 source archive from PyPI, SHA-256 `17d6b24f...83e1f6c0`, whose `jd2cal.c`, `d2dtf.c`, `d2tf.c`, `dtf2d.c`,
`cal2jd.c` the calendar follows).
