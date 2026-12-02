# PA-R: an independent reference for the propagator's NRLMSISE-00 drag, and its budget

Package PA-R of [S20-audit-followup.md](../plan/S20-audit-followup.md) (section 4; not yet on main when this is
written), findings I2 and I3 of the [audit record](physics-audit-2026-12-02.md),
and the lifetimes PA-P's check P8 is judged on (plan, section 3.3).

**The order kept.** This report has two parts written at different times. The first part, the budget and the
reference's own numbers it rests on, was committed together with the two generators and their fixtures before any
of the app's code was run on anything: until that commit, no function of `src/` had been called, by a test, a probe
or a script, in this package. The files of `src/` were read for the app's conventions only (listed below), and no
expected value comes from them. The test was drafted while the Orekit generator ran, with its bounds left as
placeholders; it was neither run nor committed until the first commit existed. The second part, "The app against
the reference", was written after the test was run, and no bound of the first part was changed after that.

## Part 1: the reference and the budget (before the app was compared)

### The app's conventions, as read

- `src/astro/propagate/msis.ts`, `msisDensity`: `gtd7d(input, SI_SWITCHES)` and its `d[5]`, with every switch 1
  (switch 0, SI units; switch 9 = 1, the daily Ap). **The app's total mass density is GTD7D's: the anomalous oxygen
  is included.** Both references are given the same entry point.
- `src/astro/propagate/density.ts`, `msisInputEarthFixed`: geodetic height and latitude on WGS-84
  (`geodeticFromEcef`), the longitude atan2(y, x) of the Earth-fixed position, the day of the year and the seconds
  of the UTC day, the local solar time sec / 3600 + lon / 15 folded into [0, 24), the indices of the day; no air
  above 2,500 km.
- `src/astro/propagate/core.ts`, lines 150 to 210: the air turns with the Earth about the Earth-fixed z axis at a
  constant rate; drag −½ ρ C_D (A/m) |v_r| v_r; the re-entry stop is where |r| − 6,378,137 m falls below 60 km,
  located to 1e-7 s, and `lifetime` is that instant in seconds after the epoch (so the core gives the instant, and
  the test uses `propagateCowell` with `stop: 'reentry'`).
- `src/astro/base/frames.ts`: TEME as the app defines it, gcrfToTeme = R3(GST − GMST82)·NPB with the IAU 2000B GST
  and NPB (from `temeToItrf` = pole·R3(GMST82) and `gcrfToItrf` = pole·R3(GST)·NPB), a state turned as a whole
  (TEME taken as inertial, `gcrfToTemeState`).

### Item 1: the density at 400 points

**Generator** `tests/fixtures/astro/drag/make_msis_density.py`, fixture `msis-density.json` (127,251 bytes).

- **The references.** The NRL Fortran through `pymsis` 0.13.0 (`pymsis.calculate(date, lon, lat, alt, f107, f107a,
  [[ap] * 7], version=0)`, every switch on: pymsis's default, switch 9 = 1), and the C release of Dominik Brodowski
  through `nrlmsise00` 0.1.2 (`nrlmsise00._nrlmsise00.gtd7d(2024, doy, sec, alt, lat, lon, lst, f107a, f107, ap,
  flags=[1] * 24)`, total mass density `d[5]` in kg/m³). The argument orders and units were taken from each
  package's own docstrings (pymsis: longitude before latitude, geodetic height in km, `aps` an array of seven with
  only the first used under switch 9 = 1, output `[..., 0]` the total mass density in kg/m³, the date taken to the
  whole second; nrlmsise00: `(year, doy, sec, alt, g_lat, g_long, lst, f107A, f107, ap)`, F10.7's average before
  F10.7, densities in cm⁻³ and g/cm³ unless switch 0 is on).
- **Which entry point pymsis's version 0 calls, and how it forms the local time**, measured on the references alone
  and asserted in the generator (`checks` in the fixture): at 800 km pymsis differs from the C GTD7 by 0.73 % to
  3.0 % and from the C GTD7D by under 4.1e-7, so pymsis is GTD7D; given the C version the local solar time three
  hours later moves the density by 4 % to 22 %, while pymsis agrees with the C version given UT + lon / 15 to under
  1e-6, so pymsis forms the local time as UT + lon / 15. The two references therefore make the same choices as the
  app.
- **The points.** 80 for each of five activity sets: ECSS low (65, 65, 0), moderate (140, 140, 15), high (250, 250,
  45), and two with F10.7 different from its average, (95, 150, 7) and (210, 130, 30) as (F10.7, average, Ap). In
  each set the first four points are at 120, 400, 800 and 1,000 km; the rest at heights uniform in [120, 1000] km;
  latitude uniform in [−90°, 90°], longitude in [−180°, 180°), the day of the year 1 to 366 (2024), the second of
  the day a whole number 0 to 86,399 (pymsis takes the date to the second). `numpy.random.default_rng(20261202)`.
  Each point is stored as the app's `MsisInput` (with `lst` folded as the app folds it) and both densities.
- **The two references' own difference: 1.8783e-5** at most over the 400 points (point 315: F10.7 95 against an
  average of 150, 546.9 km, day 2, 13:16:13 UT), the size of the Fortran's single precision. By set: low 8.8e-6,
  moderate 1.41e-5, high 1.02e-5, (95, 150) 1.88e-5, (210, 130) 1.12e-5; by height: under 300 km 5.8e-6, 300 to
  600 km 1.88e-5, 600 to 1,000 km 1.75e-5. It is far under the 1e-3 at which the plan asks the cause to be found.
- **The bound for the app's `msisDensity`, against each reference: max(3 × 1.8783e-5, 1e-9) = 5.635e-5** (rounded
  up from 5.6348e-5).

**What the other entry point would change.** GTD7 leaves the anomalous oxygen out of the total mass density. On a
grid of 288 points per row (latitude −60°, 0°, 60°; days 80, 172, 264, 355; every three hours; longitude 0°, 120°,
−120°), GTD7D / GTD7 − 1 from the C version (`anomalousOxygen` in the fixture):

| Height | ECSS low: mean (max) | moderate: mean (max) | high: mean (max) |
|---|---|---|---|
| 120 km | 0 (under 7e-16: the term is not there) | 0 | 0 |
| 400 km | 1.5e-4 (1.0e-3) | 5.4e-5 (2.7e-4) | 6.9e-5 (3.5e-4) |
| 800 km | 11 % (91 %) | 2.6 % (20 %) | 1.3 % (8.8 %) |

So the choice does not matter for re-entry from low orbits, is a few parts in 1e4 at 400 km, and matters at 800 km,
most at low activity on the night side, where GTD7D's total can be nearly twice GTD7's.

### Item 2: level H from Orekit

**Generator** `tests/fixtures/astro/drag/make_drag_trajectories.py`, fixture `orekit-drag.json` (198,978 bytes).
Orekit 13.1.9 through `orekit_jpype` 13.1.9.0, `jpype1` 1.7.1, Hipparchus 4.0.3, Java 21.0.13.1; pyerfa 2.0.1.5,
numpy 2.5.5, pymsis 0.13.0, nrlmsise00 0.1.2; Python 3.13.18. The data set is PF-16's: `orekit-data` at commit
`2d6edc9118983d95c51303df05db16ada90b7ee2`, the archive of that commit fetched on 2026-12-02 (21,179,832 bytes,
SHA-256 `70c5b18f…a108c`, the same bytes as PF-16's), its comment and its content hash (`4c509a3c…22e5e2`, 352 files)
checked by the generator. The gravity excerpt and its readers are set up line for line as PF-16's generator does.

- **The epoch: 2024-04-15 12:00:00 UTC.** The equation of time there is **3.9 s** (Orekit's apparent local solar
  time less its mean one on the Greenwich meridian, asserted under 60 s). Over the following 70 days it grows to
  216.5 s (about 5 June) and is −155 s at 70 days (`equationOfTimeEvery5Days`).
- **The atmosphere**, given the app's convention: `NRLMSISE00(input, Sun, WGS-84 ellipsoid of ITRF, UTC)
  .withLocalSolarTimeMode(MEAN)`. The input parameters are a Python class implementing
  `NRLMSISE00InputParameters` with jpype's `@JImplements`: F10.7 140, its average 140, Ap [15] × 7 at every date.
  All 24 switches are 1 (read by reflection; switch 9 = 1, the daily Ap); the time scale of the day and the seconds
  is UTC (read by reflection); `getDensity` calls GTD7D (Orekit's source at the tag 13.1.9). Orekit 13.1.8 added the
  `MEAN` mode, which forms the local solar time as UT + longitude / 15 exactly as the app does; Orekit's constructors
  still default to `APPARENT` (the true Sun's hour angle) and to UT1. I chose `MEAN` and UTC because the brief says
  the reference must be given the app's conventions; the epoch with a small equation of time was chosen as the plan
  asks all the same, and what Orekit's default construction would have given is measured below.
- **The forces.** Level D as PF-16 builds it (the field to degree and order 20 loaded from PF-13's excerpt, the Sun
  and the Moon of DE-440), plus `DragForce(the atmosphere above, IsotropicDrag(10 m², 2.2))`, no radiation pressure;
  mass 1,000 kg (PF-16's level G spacecraft). The air turns with ITRF (Orekit's `DragForce`).
- **The integrator** as PF-16's (DormandPrince853, minimum step 1e-3 s, maximum 300 s, Cartesian, position tolerance
  1e-9 m, noise run at 1e-7 m), with one addition: every run carries a `DateDetector` at each UTC midnight with
  `ResetDerivativesOnEvent`. NRLMSISE-00 reads the day of the year as a whole number, so the density steps at
  midnight; without the detector `station` H's noise was 5.3e-3 m, with it 1.46e-4 m. (A first attempt with
  `ContinueOnEvent` changed nothing: Hipparchus does not end a step at an event that only continues.)
- **The orbits**: PF-16's `station` and `transfer` elements (GCRF, the field's GM) at this epoch, **one day each**
  (the plan's "for one day"; PF-16 ran `transfer` for two). Level D and level H are both stored, hourly (25 states
  each), with their noise.

| Orbit | Noise D (m, m/s) | Noise H (m, m/s) | Drag term \|H − D\| at the end (m, m/s) |
|---|---|---|---|
| `station` | 2.80e-5, 3.16e-8 | 1.461e-4, 1.635e-7 | 25,934.39, 29.2117 |
| `transfer` | 1.58e-5, 2.00e-9 | 6.252e-2, 8.785e-6 | 5,437.96, 0.83330 |

`transfer` H's noise is the coarse run's own error: a throwaway run outside the repository (same set-up, one
midnight detector) put the end positions at tolerances 1e-8, 1e-9, 1e-10 and 1e-11 m within 2.4 mm of one another,
and with a maximum step of 60 s as well within 1.2 mm, while the 1e-7 m run is 63 mm away. The budget below still
takes the noise as PF-16 defines it.

**The density ingredient**, measured with reference tools only: along each level-H reference orbit, every 10 s
for the day (8,641 points), Orekit's density against the two implementations of item 1 given the app's convention at
the same point and instant (the ITRF position and the geodetic place from Orekit's frames and ellipsoid, the
longitude atan2(y, x), the day and second of UTC, the local solar time UT + lon / 15, zero above 2,500 km), weighted
by the drag acceleration's size: Σ |ρ_Orekit − ρ_ref| |v_r|² / Σ ρ_ref |v_r|², with v_r the velocity relative to
ITRF. The pointwise figure is the largest |ρ_Orekit / ρ_ref − 1| below 2,500 km.

| Orbit | Against C, weighted (pointwise) | Against the Fortran, weighted (pointwise) | Orekit's default construction (UT1, apparent time) against C, weighted (pointwise) |
|---|---|---|---|
| `station` (396 to 422 km) | 4.7e-16 (3.6e-15) | **1.859e-6** (9.5e-6) | 1.80e-4 (3.2e-3) |
| `transfer` (perigee 249 km; 464 of 8,641 points below 2,500 km) | 1.74e-6 (4.0e-15) | **2.180e-6** (1.6e-5) | 2.28e-5 (1.1e-3) |

Orekit's Java port and the C release agree to the last bits pointwise. On `transfer`, the 1.74e-6 against C is
Orekit's density above 2,500 km, where the app's convention has none. **The density ingredient is the larger of
the two references' figures for each orbit: 1.859e-6 (`station`), 2.180e-6 (`transfer`).** The orbit-averaged
ingredient used for the lifetimes is the larger of the two, **2.180e-6**.

Had Orekit been run with its defaults, the ingredient would have been 1.8e-4 on `station` at this epoch, and over
the lifetimes below (where the equation of time reaches 3.6 minutes) 2.0e-4 to 1.0e-3: the epoch's choice matters
only for the default construction.

### Item 3: five lifetimes

Each object is an osculating Keplerian state in GCRF at the epoch (the field's GM), node 30°, perigee 90°, true
anomaly 0, mass 100 kg, C_D 2.2, ECSS moderate activity, propagated under level H's forces until |r| − 6,378,137 m
falls below 60,000 m: a `FunctionalDetector` on that function, checked every 60 s, located to 1e-3 s, stopping the
run. The integrator is the one above at position tolerance 1e-9 m with a minimum step of 1e-9 s (PF-16's 1e-3 s is
too long for the last seconds of the descent: a trial run stopped with "minimal step size reached"); the noise is
the same run at 1e-7 m. The areas were chosen in throwaway runs at a coarse tolerance: 1.6 m² (0.016 m²/kg) for the
four near-circular objects, 1.0 m² for the eccentric one.

| Object | a (m) | e | i | Area (m²) | Lifetime (s) | Days | Noise (s) | Period (s) | Ingredient over its life (for information) |
|---|---|---|---|---|---|---|---|---|---|
| `L05` | 6,728,137 | 0.001 | 5° | 1.6 | 2,426,946.935 | 28.0897 | 0.042 | 5,492.287 | 4.6e-7 |
| `L28` | 6,728,137 | 0.001 | 28.5° | 1.6 | 2,847,025.640 | 32.9517 | 0.128 | 5,492.287 | 9.2e-7 |
| `L52` | 6,728,137 | 0.001 | 51.6° | 1.6 | 3,753,220.127 | 43.4400 | 0.200 | 5,492.287 | 2.23e-6 |
| `L98` | 6,728,137 | 0.001 | 98° | 1.6 | 4,234,787.320 | 49.0137 | 0.104 | 5,492.287 | 8.5e-7 |
| `E02` | 6,738,137 | 0.02 | 51.6° | 1.0 | 2,696,099.621 | 31.2049 | 0.171 | 5,504.536 | 8.1e-7 |

The fixture stores for each: the elements, the spacecraft, the GCRF state, the **TEME state as the app defines
TEME** computed with pyerfa (`rz(gst00b(UT1) − gmst82(UT1), pnm00b(TT))`, UT1 from UTC and Orekit's UT1 − UTC
−0.0171 s, TT from UTC; position and velocity turned by the same matrix, as `gcrfToTemeState` does), the lifetime,
its noise, the Keplerian period, the eight states of the first revolution at k·T/8 (k = 0 to 7) with their times,
and the daily states until the re-entry (for diagnosis, not asserted). The TEME state differs from Orekit's own
`TEME` frame by 0.64 to 0.98 m in position: Orekit's TEME is built on the IAU 1980 nutation, the app's on IAU 2000B.
P8 should take the stored TEME state, which is the app's; the Cowell check below takes the GCRF state directly.

The fixture also carries Orekit's Earth orientation every hour for 66 days from the epoch (UT1 − UTC and the pole),
which the test hands to the core, linear between entries, as PF-16's tests do with `orekit-ties.json`.

### The budget

The rule is PF-16's, as section 4 of the plan states it: three times the sum of each ingredient's measured relative
difference times the size of the term, plus the bound of the level it is built on.

**(a) The density.** 5.635e-5 relative, against each of the two references, at each of the 400 points (above).

**(b) Level H.** The level it is built on is level D, with PF-16's row for that orbit (PF-16-trajectories.md, "The
bounds": `station` D 0.0724 m and 8.74e-5 m/s, `transfer` D 3.83 m and 5.76e-4 m/s, which already hold 3 × 1e-3 m
and 3 × 1e-6 m/s for the two integrations). The drag term adds, inside the 3 × ( ): its size S (the reference's own
|H − D| at the end of the day) times the sum of two relative differences, the density ingredient measured above and
PF-16's 1e-5 for the height above the ellipsoid and the atmosphere's rotation (the same construction on both sides;
kept from PF-16's drag rows); and, where 3 × noise of level H exceeds the 1e-3 m (1e-6 m/s) already in level D's
row, the excess, as PF-16's `max(1e-3, 3 × noise)`.

| Orbit | Position: arithmetic | Position bound | Velocity: arithmetic | Velocity bound |
|---|---|---|---|---|
| `station` | 0.0724 + 3 × (max(1e-3, 3 × 1.461e-4) − 1e-3 = 0) + 3 × (1.859e-6 + 1e-5) × 25,934.39 = 0.0724 + 0 + 0.9227 = 0.9951 | **0.996 m** | 8.74e-5 + 3 × (max(1e-6, 3 × 1.635e-7) − 1e-6 = 0) + 3 × (1.859e-6 + 1e-5) × 29.2117 = 8.74e-5 + 0 + 1.0393e-3 = 1.1267e-3 | **1.13e-3 m/s** |
| `transfer` | 3.83 + 3 × (3 × 6.2515e-2 − 1e-3) + 3 × (2.180e-6 + 1e-5) × 5,437.96 = 3.83 + 0.5596 + 0.1987 = 4.5883 | **4.59 m** | 5.76e-4 + 3 × (3 × 8.785e-6 − 1e-6) + 3 × (2.180e-6 + 1e-5) × 0.83330 = 5.76e-4 + 7.607e-5 + 3.045e-5 = 6.8252e-4 | **6.83e-4 m/s** |

The bounds are rounded up to three figures. As in PF-16, the end state is held to both bounds and every stored hour
to the position bound. Two remarks, made before the app was run:
- PF-16's usability test (the stored noise under a hundredth of the row's bound): `station` H 1.5e-4 of its bound,
  usable; `transfer` H 1.36e-2, **not usable as it stands** by that test, by 36 %. The throwaway run above shows the
  stored 1e-9 m trajectory itself steady to 2.4 mm; the noise is the 1e-7 m run's. The row is asserted all the same,
  as the brief asks, with the bound the rule gives.
- Level D's rows were made for PF-16's epoch (2024-03-20) and, for `transfer`, for two days; here the epoch is
  2024-04-15 and the span one day. The rows are used as they are (the plan names "level D's row for that orbit");
  the Sun and Moon term changes with the epoch by an amount this report did not measure, and the shorter span makes
  `transfer`'s row looser than its own.

**(c) The lifetimes.** The plan's rule: three times the orbit-averaged density ingredient of item 2 (2.180e-6)
times the lifetime, plus one revolution (the Keplerian period of the stored state). The figure is |the app's
Cowell lifetime − Orekit's|.

| Object | 3 × 2.180e-6 × lifetime (s) | One revolution (s) | Bound (s) |
|---|---|---|---|
| `L05` | 15.87 | 5,492.29 | **5,508.2** |
| `L28` | 18.62 | 5,492.29 | **5,510.9** |
| `L52` | 24.55 | 5,492.29 | **5,516.9** |
| `L98` | 27.70 | 5,492.29 | **5,520.0** |
| `E02` | 17.63 | 5,504.54 | **5,522.2** |

These are also the figures PA-P's P8 adds to its 3 % ("PA-R's bound for the Cowell method on that orbit"). The
revolution dominates: the density ingredient alone is under 30 s on every object. The lifetimes' own noise is under
0.21 s.

**(d) The regression pin.** C01 and C02 of `tests/fixtures/astro/propagate/lifetimes.json`, run through the front
as `tests/astro-propagate-mean.test.ts` runs them (TEME, no Earth orientation, no tolerance), against the app's own
recorded 95.557 d and 33.242 d ([W-O-rerecord](W-O-rerecord.md), row 12) at 1e-4 relative. This is a pin of the
app against itself, named as such in the test; it is not a reference.

### What this reference does not cover

- The air's rotation and the height above the ellipsoid are not measured separately: PF-16's 1e-5 is kept for them.
- The Sun and Moon term of level D at this epoch is not re-measured; PF-16's row is used.
- Measured or varying activity, the 3-hourly Ap (switch 9 = −1) and GTD7: the app uses none of them in drag.
- Orekit's NRLMSISE00 is a port of the same model; it shares no code with the app, but its agreement with the C
  release to 4e-15 shows it is a faithful port of that release, not a third independent implementation.
- The generators were each run twice on their final form; see "Runs".

### Runs (part 1)

- `make_msis_density.py`: run twice, `msis-density.json` byte-identical (MD5 `461480be…efa6`), under a second each.
- `make_drag_trajectories.py`: about 7 minutes a run; run twice on the final script, `orekit-drag.json`
  byte-identical (MD5 `7f8b45c6…d124`).
- No test, no probe and no script of the app was run in this part.

## Part 2: the app against the reference (after the first commit)

Everything below was produced after the first commit (`2e45bab`), which holds part 1, the generators and the
fixtures. The test file `tests/astro-propagate-drag.test.ts` received its bounds from part 1's tables, then was run.
No bound, fixture or generator was changed after the app had been compared.

### The test

Nine cases. (a) `msisDensity` at the 400 points against each reference. (b) `propagateCowell` on level H for
`station` and `transfer`: the GCRF state at the epoch, the forces {field 20 × 20, Sun, Moon, no radiation, drag
`{ model: 'msis', activity: 140, 140, 15 }`}, the fixture's spacecraft, the Sun's and the Moon's GM of
`orekit-ties.json` (the same data set's), the fixture's hourly Earth orientation, the 25 stored hours; level D is run
beside it and printed, not asserted. (c) `propagateCowell` with `stop: 'reentry'` for each lifetime object, from the
stored GCRF state, with the stored daily times up to 70 days (the run stops at the line). (d) C01 and C02 through
`propagate` as `tests/astro-propagate-mean.test.ts` runs them, titled as a regression pin.

### Results

| Case | Bound | The app | Share of the bound |
|---|---|---|---|
| (a) density, against the C release | 5.635e-5 | 2.0e-15 at most | 3.5e-11 |
| (a) density, against the NRL Fortran | 5.635e-5 | 1.878e-5 at most (point 315) | 0.333 |
| (b) `station` H, end position | 0.996 m | 4.660e-3 m | 0.005 |
| (b) `station` H, end velocity | 1.13e-3 m/s | 5.142e-6 m/s | 0.005 |
| (b) `station` H, worst hour | 0.996 m | 4.660e-3 m (hour 24) | 0.005 |
| (b) `transfer` H, end position | 4.59 m | 1.104e-2 m | 0.002 |
| (b) `transfer` H, end velocity | 6.83e-4 m/s | 1.580e-6 m/s | 0.002 |
| (b) `transfer` H, worst hour | 4.59 m | 3.423e-2 m (hour 20) | 0.007 |
| (c) `L05` lifetime | 5,508.2 s | −0.2 s (28.08966 d) | 4e-5 |
| (c) `L28` lifetime | 5,510.9 s | −0.1 s (32.95168 d) | 2e-5 |
| (c) `L52` lifetime | 5,516.9 s | −0.3 s (43.44004 d) | 5e-5 |
| (c) `L98` lifetime | 5,520.0 s | −0.5 s (49.01374 d) | 9e-5 |
| (c) `E02` lifetime | 5,522.2 s | −0.2 s (31.20485 d) | 4e-5 |
| (d) C01, regression pin | 1e-4 relative of 95.557 d | 95.5572 d, +1.8e-6 | 0.018 |
| (d) C02, regression pin | 1e-4 relative of 33.242 d | 33.2417 d, −1.0e-5 | 0.104 |

Level D beside it (printed): `station` 5.37e-3 m and 6.03e-6 m/s at the end, `transfer` 1.22e-2 m and 1.55e-6 m/s
(worst hour 3.20e-2 m), both far inside PF-16's D rows (0.0724 m, 3.83 m). With the drag on, the end differences
change by 0.7 mm (`station`) and 1.2 mm (`transfer`), against drag terms of 25.9 km and 5.4 km. In every lifetime run the
daily positions stay within 0.2 km of Orekit's until the last day.

**No case missed; no known miss is pinned.** The app's `msisDensity` is the C release to the last bits (2e-15), as
a line-by-line port should be.

### Findings

1. **The lifetime bound cannot see small errors.** By the plan's rule, one revolution (about 5,500 s) is 99.5 % of
   every lifetime bound; the measured differences are 0.1 to 0.5 s. P8 adds these figures to its 3 %, where they
   are about 0.1 % of a 30-to-50-day lifetime; this is the rule as written, not a weakness found in the app. What
   case (c) can see is measured in the review round below (about 0.12 to 0.25 % of the drag and nothing smaller).
2. **Orekit's default NRLMSISE00 is not the app's convention.** Its constructors use UT1 and the apparent local
   solar time (the true Sun's hour angle), though its own documentation calls the mean time the model's. At this
   epoch that default differs from the app's convention by 1.8e-4 (drag-weighted, `station`) and 3.2e-3 pointwise;
   over the lifetimes, as the equation of time grows to 3.6 minutes, by 2e-4 to 1e-3. The reference uses
   `LocalSolarTimeMode.MEAN` and UTC.
3. **The density steps at each UTC midnight** (NRLMSISE-00 takes the day of the year as a whole number). Orekit
   was made to end a step there (part 1); the app's core does not, and its step control absorbs it: `station` H is
   4.7 mm from the reference after one midnight, the lifetimes within 0.5 s after 28 to 49.
4. **`transfer` H's stored noise** (the 1e-7 m run against the 1e-9 m run) is 1.36 % of its bound, above PF-16's
   hundredth; the 1e-9 m run is steady to 2.4 mm against 1e-8, 1e-10 and 1e-11 m. The app is 1.1 cm from it.
5. **TEME.** The app's TEME (IAU 2000B with GMST 1982) and Orekit's `TEME` frame (IAU 1980) differ by 0.6 to 1.0 m
   at the lifetime objects' positions; the fixture stores the app's, computed with pyerfa.

### Runs (part 2)

- `npx vitest run tests/astro-propagate-drag.test.ts`: 9 of 9 passed, 47 s (the five lifetimes 5 to 8 s each, the
  pin 14 s). Every case but (a) had an explicit timeout (corrected in the review round: (a) now has one too); the
  file is well under ten minutes, so all five lifetimes stay in it.
- `npm run -s typecheck`: passed.
- `node scripts/verification/d64-hash.mjs`: `D-64 hash 3b97a396e0956082d5898aa002198b6ffd9d5153dd8ef3fdae5d6d989015b7d2`,
  main's: no file the heavy or fleet runs reach was changed.
- No other test file, and neither the default, heavy nor fleet suite, was run.

## Review round (after the independent review; pass with fixes)

The review confirmed the order of work, the independence of the references, the argument orders, GTD7D, the
byte-identical regeneration of both fixtures and the TEME states. Its fixes, made in a third commit:

- **The input's own check, case (a3)** (I1). Case (a) hands `msisDensity` a ready-made input, and level H and the
  lifetimes use F10.7 = its average, so F10.7 and its average exchanged in `msisInputEarthFixed` passed every
  reference case (only the regression pin (d) saw it). `make_msis_density.py` now also stores, in a new top-level
  `earthFixed`, 40 of the 400 points (in each of the five sets the two nearest the date line on each side and the
  two nearest 0 h local solar time on each side), each with its Earth-fixed position from pyerfa `gd2gc` on WGS-84
  (ERFA's own `gc2gd` returns the point to 3e-11° and 3e-12 km, asserted under 1e-10) and its UTC date from pyerfa
  `dtf2d`. No random draw was added and the 400 rows were not touched: the regenerated file's committed fields are
  identical to the committed ones (compared field by field; only `versions.pyerfa` and `earthFixed` were added;
  two runs byte-identical). The case runs the app's `msisInputEarthFixed` at those positions and dates and holds
  every field it returns, bounds written before the app was run on it: doy and the three indices exact; sec 1e-6 s;
  alt 1e-6 km; lat and lon 1e-9°; lst 1e-9 h. What limits the height is not this bound: the forward transform is
  closed-form, the inverse transforms on either side are good to under 1e-11 km here, and a double carries about
  1e-9 m at 7,000 km; 1e-6 km is chosen far above those so that only a wrong field fails, three orders looser than
  PF-12's 1e-6 m for the geodesy itself. The time is limited by the app's milliseconds since 1970 in one double
  (2.4e-7 s a step). **Measured:** doy and indices exact; sec 2.44e-7 s (0.24 of the bound), alt 1.9e-12 km, lat
  1.4e-14°, lon 2.8e-14°, lst 6.8e-11 h (0.07).
- **The port's fidelity to the C version, case (a2)** (I2, the orchestrating session's ruling). `msisDensity` within
  1e-12 relative of the C package at the 400 points. This bound was added in the review round after the difference
  had been measured at 2.0e-15; it is five hundred times that figure. It checks the port against the code it
  descends from and is not an independent witness: the Fortran comparison at 5.635e-5 stays the independent one. It
  is what sees a slip of a model coefficient. **Measured:** 2.0e-15.
- **What the lifetime case can see** (M1, the reviewer's measurement): a drag error of 1 % fails all five lifetimes
  at 4.6 to 8.5 times the bound; one of 0.1 % passes at 0.46 to 0.88 of it; so case (c) sees about 0.12 to 0.25 %
  and nothing smaller, while level H sees 0.1 % at 26 times its bound on `station` and 1.19 times on `transfer`.
- **What the test runs** (M2): the Cowell core, `propagateCowell`, not the front's method `'cowell'`. The front's
  frame handling (TEME to GCRF), its mapping of the spacecraft to the core's body and its perigee rule are outside
  this test; row P8 of PA-P and the front's own tests cover the front.
- **L52's own ingredient** (M3): over its life it is 2.23e-6, above the 2.180e-6 the rule takes from the one-day
  orbits; with it, L52's bound would be about 0.6 s wider (5,517.5 s). The bound is left as the rule gives it.
- **Timeouts** (M4): case (a) had none; it and the two new cases now have 60 s.

**The reviewer's breaks** (one at a time, undone; two of them also tried here once, as marked):

| Break | What fails |
|---|---|
| drag factor 0.505 (1 % more drag) | (c) all five, at 4.6 to 8.5 times the bound; (b) both orbits (follows from the next row) |
| drag factor 0.5005 (0.1 % more) | (b) `station` (26× its bound) and `transfer` (1.19×); (c) passes |
| local solar time + 0.25 h | (b) `station` at 116 times its bound and `transfer` at 1.8; (c) L98 at 3.1 and E02 at 1.5 times, L05, L28 and L52 pass; (d). The reviewer's figures, added by the orchestrating session at its gate |
| F10.7 and its average exchanged in the input | before: (d) only; now (a3) (tried here: (a3) and (d) fail, the other nine pass) |
| the air not rotating with the Earth | (b) `station` at 2,201 times its bound and `transfer` at 107; (c) all five, at 16 to 59 times; (d). The reviewer's figures |
| the geocentric height over 6,378,137 m in place of the geodetic one | (b) `station` at 2,904 times its bound and `transfer` at 1.6; (c) L28, L52, L98 and E02 at 27 to 150 times, L05 passes at 0.77; (d) C01 by −5.8 %. The reviewer's figures |
| ptm[0] or pd[1][0] raised by 1e-6 (density 6.8e-6, 9.4e-7) | before: nothing; now (a2) (ptm[0] tried here: (a2) fails at 6.0e-10 on point 0; (a) passes at 6.8e-6 against C) |

**Runs (review round):** `npx vitest run tests/astro-propagate-drag.test.ts` 11 of 11 in 44 s; `npm run -s
typecheck` passed; the D-64 hash is main's; `select-checks.mjs` on the package's files as below. No file under
`src/` differs at the commit.
