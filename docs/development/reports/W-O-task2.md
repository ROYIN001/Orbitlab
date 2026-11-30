# W-O Task 2: the propagator

The implementer's report for Task 2 of [S20-WO](../plan/S20-WO.md) (§7). Branch `claude/s20-wo`, from Task 1's head `1e0658ef`. The module `src/astro/propagate/` was written against the checks of Task 1 (`tests/astro-propagate-{cowell,mean,units}.test.ts`, `tests/fixtures/astro/propagate/pf16-cases.ts`), none of which was edited. Task 2 adds; nothing was deleted or changed outside `src/astro/propagate/`, `NOTICE.md` and this report.

**In short:** 13 of the 14 cases pass; M17 fails on its import of `src/orbit/solar-activity.ts`, which Task 3 creates, as expected. Two of the three deliberate breaks fail their cases. **The third does not:** with the shadow's edges not located, `cowell: the shadow's edges are stepped on` still passes on this module (5.28e-4 m against its 1e-3 m bound). The case was not changed; the orchestrating session has taken it as a known gap. See "The deliberate breaks" and "Statements found untrue".

**The fix round (2026-11-30).** The orchestrating session's gate made one change: the core's NRLMSISE-00 now takes the local solar time as UT + longitude / 15, as today's density does (choice 1). Only C01 and C02 move, to 95.557 d and 33.242 d. Every other figure in this report is unchanged; the three test files were run again (see "The fix round" at the end).

## What was committed

| Commit | What |
|---|---|
| `1e0ef818` | `msis.ts` and `msis-data.ts` copied byte for byte; `activity.ts` with the types, `ECSS_LEVELS`, `indicesAt` and `indicesOver` copied |
| `3f19b2d5` | `dop853.ts`, with its coefficients from SciPy 1.18.1; the `NOTICE.md` entry and SciPy's licence |
| `3ee49c16` | `environment.ts` and `shadow.ts` |
| `c63ef042` | `density.ts`, `core.ts`, `front.ts`, `index.ts` |
| this commit | this report |

## What was built, file by file

All under `src/astro/propagate/`. Every file imports only `src/astro/base/` and its own folder.

- **`msis.ts`, `msis-data.ts`.** Byte-for-byte copies of `src/physics/propagator/msis.ts` and `msis-data.ts` (`cmp` silent). They import only each other.
- **`activity.ts`.** `Indices`, `DailyActivity`, `Activity`, `ECSS_LEVELS`, `EcssLevel`, `indicesAt` and `indicesOver`, copied unchanged. A `diff` of those declarations against today's file is empty. The header comment is new: it says what was copied and that the loaders stay outside `src/astro`. The import of `SpaceWeather` is not carried, since only `dailyAp` used it.
- **`dop853.ts`.** The tableau of DOP853. C, the 82 nonzero entries of A, the three corrections of E3 to B, the eight entries of E5 and the 48 entries of D are copied as text, with their printed digits, from SciPy's `dop853_coefficients.py`. A short script read the file as text and printed the literals. Nothing of SciPy was run. B = A[12][0..11], and E3 = (B, 0) less its three entries, as the file builds them. Three functions follow `rk.py`:
  - `dop853Step`, from `rk_step`: each stage is y + (Σ K[m] A[s][m]) · h; y_new = y + h · Σ K[m] B[m]; K[12] = f(t + h, y_new);
  - `dop853ErrorNorm`, from `DOP853._estimate_error_norm`;
  - `dop853Dense`, from `_dense_output_impl` and `Dop853DenseOutput`: three extra stages into K[13..15]; the seven rows F; the alternating x and 1 − x product.
  No coefficient was taken from `tests/fixtures/astro/evidence/`.
- **`environment.ts`.** The time-only part: GCRF → ITRF and its transpose, the Sun and the Moon (GCRF), and the instant's UTC. Two forms.
  - `exactEnvironment`: `framesAt`, `sunState` and `moonState` at every call.
  - `interpolatedEnvironment`: nodes every 3,600 SI seconds from the epoch, made when first needed. Only the two around the current time are kept. Each node's UTC is formed through TAI (`utcToTai`, then `taiToUtc`). The bias-precession-nutation matrix is taken as Rz(−θ) · `gcrfToPef`. It and the pole matrix are linear element by element. θ is linear after unwrapping. The turn is rebuilt as pole · Rz(θ) · that. The Sun and the Moon are cubic Hermite on the nodes' positions and velocities.
  Both keep the environment of the last instant asked.
- **`shadow.ts`.** `pointOnLimb`: the WGS-84 ellipsoid's tangent point in the plane through the spacecraft, the Sun and the centre, on the Sun's side. `shadowAngles` gives θ, ρ and s. `lightingRatio` gives 0, 1, or 1 less the overlap of the two flat discs over π s², with the 1e-10 rad margins. `shadowFunctions` gives [θ − ρ − s, θ − ρ + s]. These follow the plan's "The shadow" and `wo-eg/lib.mjs` (`pointOnLimb`, `shadowAngles`, `maskingRatio`).
- **`density.ts`.** `TOP_OF_ATMOSPHERE` and `heightKm(r)` keep today's signatures; the height now comes from the base's `geodeticFromEcef`. `msisInput(r, utc, i, out?, eop?)` and `airDensity(r, utc, i, eop?)` take a TEME position and a `Jd2`. They turn the position by `framesAt(utc, eop(utc)).temeToItrf`, keeping the matrix of the last instant and orientation, and read the geodetic place from `geodeticFromEcef`. An absent `eop` is `eopAt(null, utc)`, that is zero. `msisInputEarthFixed` is the shared part that forms the model's input from an Earth-fixed position, with the local solar time UT + longitude / 15. The core uses it too.
- **`core.ts`.** The interface's core: `Field`, `Drag`, `Forces`, `Body`, `Constants`, `DEFAULT_CONSTANTS`, `EopAt`, `CowellOptions`, `propagateCowell`, `secularRates`, `temeToGcrfState`, `gcrfToTemeState`. Its return type is named `CowellResult`.
  - The force model in GCRF: the field of `EGM2008_20` in ITRF; the Sun and the Moon each as direct pull less pull on the centre; radiation pressure times the lighting ratio; drag in air co-rotating about the ITRF z axis at `EARTH_ROTATION_RATE`, either exponential on the geodetic height or NRLMSISE-00.
  - The step control is that of the plan and of `runDop853X`. The edge handling follows `wo-eg/lib.mjs:697-770` line by line, with the re-entry line as a third edge function.
  - The dense output is formed only for a step that holds a requested time or an edge.
  - `propagateCowellWithCost` (in `core.ts`, not in `index.ts`) returns the same result plus counts of evaluations, attempts, rejections and dense outputs. It is there for this report.
- **`front.ts`.** Today's `propagate.ts`, with the plan's changes and no others:
  - `ForceModel`, `Spacecraft`, `PropagationOptions` (plus `eop?`), `PropagationResult`, `OrbitSample`, `Elements`, `elementsOf`, `stateAt`, `dragRates`, `REENTRY_ALTITUDE` and `ALL_FORCES`; the tuple `V3`;
  - the epoch is a `Jd2`, the state TEME;
  - Cowell goes through the core. It asks for times k · duration / samples, forms each sample's elements in TEME of the epoch in `onState`, applies the 120 km perigee rule (k ≥ 1, unless `untilDown`), always passes `stop: 'reentry'` and `recordShadow: false`, and adds the last sample from `downState`;
  - the mean method uses `secularRates`, the field's GM in `elementsOf`, `stateAt` and the mean motion, `EARTH_ROTATION_RATE` in the air, 6,378,137 m in heights and in `margin`, the date `{ a, b + t / 86400 }` and the activity's day `utc.a + utc.b + t / 86400`.
- **`index.ts`.** Re-exports every name of the interface (core and front), the density's four, every name of `activity.ts` and `msis.ts`, and the base's `State`, `Jd2`, and `V3` as `Vec3`. The front's tuple is exported as `V3`.

## The integrator's coefficients

- **Source:** SciPy **1.18.1**, from the wheel `scipy-1.18.1-cp313-cp313-manylinux_2_27_x86_64.manylinux_2_28_x86_64.whl` (SHA-256 `fdaf5ea890a6183d0565f51a61799d67081bd5b1cf03c5f4b3fd3732108625c9`). It was unzipped into an empty scratch folder and read as text.
- **`scipy/integrate/_ivp/dop853_coefficients.py`:** SHA-256 **`3ab62f5b41eee97eec3a1dfb154e7c80d9200bbeca56961c95ec2ffc04463001`**. The wheel's `RECORD` gives the same digest (`OrYvW0Hu…ARGMAE`, 7,237 bytes).
- **`scipy/integrate/_ivp/rk.py`:** SHA-256 `2a6b9eec1914e8b1dd57d2214f0f6f17900319dac9ae94a47577879211f0250b`.
- **Licence:** BSD 3-clause (`LICENSE.txt` of the wheel). `NOTICE.md` gains a row in "Software shipped in the app" and the licence text, after ERFA's, in the same form.

## Each case's result

Run on `c63ef042`. "Factor" is the figure over its bound; the margin is one less the factor.

### `cowell: PF-16 levels A to D`: passed

The bounds are those of PF-16 (end position, end velocity; every stored hour in position). Each cell gives the end |dr| in m (factor), the end |dv| in m/s (factor), the largest hourly |dr| in m (factor), and the accepted steps.

| Row | End position | End velocity | Hourly position | Steps |
|---|---|---|---|---|
| station A | 1.650e-5 (0.006) | 1.888e-8 (0.006) | 1.778e-5 (0.006) | 968 |
| station B | 6.714e-3 (**0.559**) | 7.574e-6 (0.361) | 6.714e-3 (0.559) | 968 |
| station C | 6.777e-3 (0.551) | 7.645e-6 (0.357) | 6.777e-3 (0.551) | 970 |
| station D | 6.276e-3 (0.087) | 7.257e-6 (0.083) | 6.276e-3 (0.087) | 970 |
| sun-synchronous A | 1.367e-5 (0.005) | 1.468e-8 (0.005) | 1.515e-5 (0.005) | 907 |
| sun-synchronous B | 1.395e-3 (0.022) | 1.686e-6 (0.025) | 1.461e-3 (0.023) | 904 |
| sun-synchronous C | 1.379e-3 (0.022) | 1.671e-6 (0.025) | 1.452e-3 (0.023) | 905 |
| sun-synchronous D | 2.443e-3 (0.023) | 2.124e-6 (0.020) | 2.443e-3 (0.023) | 905 |
| gps A | 5.486e-5 (0.018) | 7.497e-9 (0.002) | 5.486e-5 (0.018) | 376 |
| gps B | 4.664e-4 (0.098) | 6.904e-8 (0.021) | 4.664e-4 (0.098) | 376 |
| gps C | 4.627e-4 (0.097) | 6.858e-8 (0.021) | 4.627e-4 (0.097) | 376 |
| gps D | 0.1046 (0.020) | 1.509e-5 (0.019) | 0.1095 (0.021) | 376 |
| geostationary A | 4.037e-5 (0.013) | 2.946e-9 (0.001) | 4.040e-5 (0.013) | 189 |
| geostationary B | 7.644e-5 (0.016) | 2.493e-9 (0.001) | 7.644e-5 (0.016) | 189 |
| geostationary C | 7.732e-5 (0.016) | 2.601e-9 (0.001) | 7.732e-5 (0.016) | 189 |
| geostationary D | 1.165 (0.093) | 8.536e-5 (0.090) | 1.199 (0.096) | 189 |
| transfer A | 1.245e-4 (0.041) | 1.041e-8 (0.003) | 3.198e-4 (0.107) | 495 |
| transfer B | 1.753e-3 (0.028) | 7.098e-8 (0.007) | 1.767e-3 (0.028) | 495 |
| transfer C | 1.820e-3 (0.029) | 8.057e-8 (0.008) | 1.830e-3 (0.029) | 495 |
| transfer D | 0.1753 (0.046) | 2.159e-5 (0.037) | 0.6569 (0.172) | 495 |
| molniya A | 3.335e-4 (0.111) | 3.480e-8 (0.012) | 1.193e-3 (0.398) | 432 |
| molniya B | 1.296e-3 (0.219) | 7.154e-8 (0.022) | 1.476e-3 (0.249) | 431 |
| molniya C | 1.311e-3 (0.220) | 7.281e-8 (0.023) | 1.519e-3 (0.254) | 431 |
| molniya D | 0.1279 (0.081) | 7.344e-6 (0.036) | 0.4355 (0.277) | 431 |

The worst factor is 0.559, on `station` B: the frame's 6.7 mm, as §2c found (pre-check 0.56).

### `cowell: PF-16 levels E and G`: passed

| Row | End position | End velocity | Hourly position | Steps |
|---|---|---|---|---|
| sun-synchronous E | 2.394e-3 (0.023) | 2.037e-6 (0.019) | 2.394e-3 (0.023) | 905 |
| gps E | 0.1154 (0.022) | 1.631e-5 (0.020) | 0.1190 (0.023) | 376 |
| geostationary E | 1.178 (0.063) | 8.604e-5 (0.066) | 1.195 (0.064) | 226 |
| molniya E | 0.1264 (0.081) | 7.205e-6 (0.035) | 0.4325 (**0.275**) | 431 |
| station G | 6.018e-3 (0.010) | 6.970e-6 (0.010) | 6.018e-3 (0.010) | 970 |
| transfer G | 0.1636 (0.039) | 2.190e-5 (0.035) | 0.6940 (0.164) | 495 |
| station E (printed) | 5.492e-3 (0.004) | 6.175e-6 (0.004) | 5.492e-3 (0.004) | — |
| transfer E (printed) | 0.1747 (0.040) | 2.136e-5 (0.033) | 0.6479 (0.148) | — |
| station F (printed) | 5.767e-3 (0.006) | 6.805e-6 (0.006) | 6.014e-3 (0.006) | — |
| transfer F (printed) | 0.1645 (0.034) | 2.162e-5 (0.030) | 0.6848 (0.140) | — |

The asserted factors run from 0.010 to 0.275 (§2e: 0.010 to 0.28). `station` E comes to 5.5 mm, as §2e found.

### The other Cowell cases: all passed

| Case | Result | Bound | Factor |
|---|---|---|---|
| `the shadow is the reference's`, `station` | 32 penumbra crossings; penumbra 273.487 s, umbra 34,099.493 s; `'sun'` | 32; 273.5 ± 1 s, 34,099.5 ± 1 s; `'sun'` | 0.013, 0.007 |
| the same, `geostationary` | 6; 774.124 s, 12,086.423 s; `'sun'` | 6; 774.1 ± 1, 12,086.5 ± 1; `'sun'` | 0.024, 0.077 |
| the same, `transfer` | 9; 51.254 s, 6,072.250 s; `'umbra'` | 9; 51.3 ± 1, 6,072.2 ± 1; `'umbra'` | 0.046, 0.050 |
| `the shadow's edges are stepped on` | 1.127e-4 m apart (226 and 300 steps) | 1e-3 m | 0.113 |
| `the interpolated environment`, `station` D | 1.836e-5 m | 1e-4 m | 0.184 |
| the same, `geostationary` D | 9.822e-6 m | 1e-4 m | 0.098 |
| `the re-entry stop` | lifetime 66,964.2975 s (0.77505 d); run again to it without the stop, 59,999.999998 m; `downState` 59,999.999998 m | 60,000 ± 1 m | 2e-6 |
| `two-body is Kepler` | end 9.0e-6 to 3.32e-4 m (`molniya`), 2.5e-9 to 3.5e-8 m/s; hourly at most 1.184e-3 m (`molniya`) | 1e-3 m, 1e-6 m/s; 3e-3 m | 0.332, 0.035; 0.395 |

The re-entry lifetime equals the pre-check's 66,964.2975 s (`wo-eg/reentry.mjs`) to its printed digits.

### The units cases: all passed

- `units: the constants of the app`. The five defaults are exact. On `geostationary` E, 1361/c against 4.56e-6 moves the end by 6.1207 m. The product (1 − ratio) × |E − D| = 6.1207 m, with |E − D| = 1,382.214 m. The two differ by −2.8e-7 relative, against a bound of 1e-2.
- `units: the secular rates`: within 1e-12 relative on all seventeen cases.
- `units: the TEME round trip`: all 24 states within 1e-6 m and 1e-9 m/s.

### The mean cases (`mean: today's lifetimes`): passed

| Case | Today (d) | Now (d) | Change | Allowed | Factor | Steps (today) |
|---|---|---|---|---|---|---|
| M01 | 9.421 | 9.421 | 0.1 s, 1.39e-5 % | 2.741e-2 % | 5.1e-4 | 486 (486) |
| M02 | 265.716 | 265.716 | 4.4 s, 1.90e-5 % | 7.190e-2 % | 2.6e-4 | 656 (656) |
| M03 | 3376.886 | 3376.892 | 542.1 s, 1.86e-4 % | 2.765e-2 % | 6.7e-3 | 1280 (1280) |
| M04 | 28737.282 | 28737.321 | 3354.2 s, 1.35e-4 % | 2.062e-2 % | 6.5e-3 | 6359 (6359) |
| M05 | 1562.838 | 1562.838 | 16.4 s, 1.21e-5 % | 3.140e-2 % | 3.9e-4 | 880 (880) |
| M06 | 271.221 | 271.221 | 2.2 s, 9.36e-6 % | 6.180e-2 % | 1.5e-4 | 648 (648) |
| M07 | 86.350 | 86.350 | 0.5 s, 6.74e-6 % | 2.704e-2 % | 2.5e-4 | 627 (627) |
| M09 | 6593.020 | 6593.018 | −156.4 s, −2.75e-5 % | 2.003e-2 % | 1.4e-3 | 1899 (1899) |
| M10 | 586.249 | 586.249 | 17.8 s, 3.50e-5 % | 2.292e-2 % | 1.5e-3 | 745 (745) |
| M11 | 1272.180 | 1272.180 | 22.8 s, 2.07e-5 % | 8.440e-2 % | 2.5e-4 | 855 (855) |
| M12 | 51.546 | 51.546 | 0.6 s, 1.30e-5 % | 2.003e-2 % | 6.5e-4 | 570 (570) |
| M13 | 25.207 | 25.207 | 0.4 s, 1.90e-5 % | 2.005e-2 % | 9.5e-4 | 951 (951) |
| M14 | 6.126 | 6.126 | 0.1 s, 2.49e-5 % | 2.019e-2 % | 1.2e-3 | 1055 (1055) |
| M15 | 1951.196 | 1951.194 | −237.2 s, −1.41e-4 % | 2.003e-2 % | 7.0e-3 | 973 (973) |
| M16 | 238.360 | 238.360 | 2.1 s, 1.01e-5 % | 2.001e-2 % | 5.0e-4 | 659 (659) |
| M18 | 5360.735 | 5360.735 | 38.2 s, 8.25e-6 % | 2.040e-2 % | 4.0e-4 | 1664 (1664) |

- The largest change is 1.86e-4 % (M03), inside Task 1's statement that zero orientation moves a lifetime by at most 1.9e-4 %. Every step count equals today's.
- **M08** stays up. Its end semi-major axis is 0.0057 m from today's (bound 0.05 m) and its node 2.584e-2° (bound 0.05°), at t = 788,940,000 s as today. §2d found 6 mm and 0.026°.
- **`the fixture holds the nineteen cases`:** passed.
- **M17 (`mean: the ballistic fit (M17) is today's`): failed, as expected.** The error is `Cannot find module '/src/orbit/solar-activity' imported from …/tests/astro-propagate-mean.test.ts` at its line 110. Task 3 creates that file.

### C01 and C02 (printed, not asserted)

```
C01 today 96.257 d (tolerance 1e-9, 42818 steps), now 95.557 d (the module's default, 38707 steps, 6.8 s): -60503.2 s, -7.275e-1 %
C02 today 33.283 d (tolerance 1e-9, 56676 steps), now 33.242 d (the module's default, 35756 steps, 7.2 s): -3549.8 s, -1.234e-1 %
```

Both now end at the core's 60 km stop. For context only: §2d's −0.30 % for C01 was measured with today's integrator at 1e-9, today's J3 and J4, and today's local solar time. These lines include the order-8 pair at 1e-13, the field to degree and order 20, and the base's Sun and Moon; the local solar time is today's convention (choice 1 below). They go to Task 4's re-record table.

Before the fix round, with the local solar time from the Sun's hour angle, the lines read 95.933 d (39,029 steps, −0.337 %) and 33.237 d (35,782 steps, −0.138 %).

### What the integrations cost: evaluations with the steps

Counted with `propagateCowellWithCost` on the same requests the tests make. Columns:

- **Accepted:** the steps counted as `steps`.
- **Attempted:** every step tried, including the rejected ones and the steps that were thrown away to be cut to an edge.
- **Dense:** the dense outputs formed, at 3 evaluations each.
- **Evaluations:** the force evaluations. Each equals 1 + 12 × attempted + 3 × dense.
- **Edge-function calls:** calls of the shadow and re-entry functions. These read only the environment and the position, not the force.

| Run | Accepted | Attempted | Rejected | Dense | Evaluations | Edge-function calls |
|---|---|---|---|---|---|---|
| station A, B | 968 | 968 | 0 | 24 | 11,689 | 0 |
| station C, D, G | 970 | 970 | 0 | 24 | 11,713 | 0 |
| station E | 1,048 | 1,115 | 3 | 88 | 13,645 | 3,965 |
| station F | 1,047 | 1,113 | 2 | 88 | 13,621 | 3,936 |
| sun-synchronous A | 907 | 907 | 0 | 24 | 10,957 | 0 |
| sun-synchronous B | 904 | 904 | 0 | 24 | 10,921 | 0 |
| sun-synchronous C, D, E | 905 | 905 | 0 | 24 | 10,933 | 0 (E: 906) |
| gps A to E | 376 | 376 | 0 | 72 | 4,729 | 0 (E: 377) |
| geostationary A to D | 189 | 189 | 0 | 72 | 2,485 | 0 |
| geostationary E | 226 | 280 | 42 | 84 | 3,613 | 605 |
| transfer A to D, G | 495 | 497 | 2 | 48 | 6,109 | 0 |
| transfer E, F | 518 | 545 | 9 | 66 | 6,739 | 1,303 |
| molniya A | 432 | 432 | 0 | 48 | 5,329 | 0 |
| molniya B to E | 431 | 431 | 0 | 48 | 5,317 | 0 (E: 432) |
| C01 through the front's request | 38,707 | 47,484 | 8,776 | 96 | 570,097 | 38,734 |
| C02 through the front's request | 35,756 | 38,114 | 223 | 2,137 | 463,780 | 130,366 |

- **Dense outputs:** they come to 2 % to 38 % of the accepted steps on the PF-16 runs (hourly times), and to 0.2 % and 6 % on C01 and C02 (400 and 600 samples).
- **C01's rejections:** C01 rejects 18 % of its attempts. It is the eccentric stage, carried to the 60 km stop with `untilDown`. That 18 % is what the fixed step control does with perigee passes in thick air. Nothing was tuned.
- **The C01 and C02 rows** were counted with a scratch copy of the core that had today's local solar time, the code the fix round committed; their accepted steps equal the test's (38,707 and 35,756).
- **What was not measured:** the size and the time, which Task 3 measures (item 7).

## The deliberate breaks

Each break was run on its own, from a clean tree, with only the named file edited, and nothing was committed. The named test file was run while broken. Then `git checkout` restored the file and the same test file was run again.

### 1. The default radiation pressure at 4.56e-6: `units: the constants of the app` fails

```
-  radiationPressure: 1361 / 299792458,
+  radiationPressure: 4.56e-6,
```

```
 ❯ tests/astro-propagate-units.test.ts (3 tests | 1 failed) 17ms
     × units: the constants of the app 7ms
 FAIL  tests/astro-propagate-units.test.ts > W-O propagator, constants and conversions (S20-WO §7, Task 1) > units: the constants of the app
AssertionError: expected 0.00000456 to be 0.00000453980733564685 // Object.is equality
 ❯ tests/astro-propagate-units.test.ts:31:33
      Tests  1 failed | 2 passed (3)
```

Restored: `Tests  3 passed (3)`.

### 2. The shadow as a sphere of the equatorial radius: `cowell: the shadow is the reference's` fails

In `shadow.ts`, `shadowAngles`:

```
-    limb: angleBetween(sat, sub(sat, limbPoint)),
+    limb: Math.asin(WGS84_A / norm(sat)) + 0 * limbPoint.x,
```

```
station        32 penumbra crossings (Orekit 32); penumbra 273.476 s (273.5), umbra 34259.583 s (34099.5); at the epoch 'sun'
     × cowell: the shadow is the reference's 3ms
AssertionError: station: time in the umbra: expected 160.08265264637885 to be less than or equal to 1
      Tests  1 failed | 6 passed (7)
```

The umbra is 160.1 s off on `station`, as §2e found (160 s). Restored: `Tests  7 passed (7)`.

### 3. The edges not located: `cowell: the shadow's edges are stepped on` does **not** fail

**Stated plainly, as the orchestrating session asked:**
- **the named case, `cowell: the shadow's edges are stepped on`, does not catch break 3;**
- **`cowell: the shadow is the reference's` does catch it, through 0 penumbra crossings on `station` (Orekit 32);**
- **the unlocated runs of `geostationary` E end, from a converged run (located, 1e-15, interpolated environment), 4.74e-2 m at 1e-12, 6.68e-4 m at 1e-13 and 1.09e-3 m at 1e-14; the case's pair, 1e-13 against 1e-14, is 5.28e-4 m apart, under its 1e-3 m bound.**

The orchestrating session has decided to change nothing in the checks or the module for it. It goes to the independent reviewer and to the owner's table as a known gap.

In `core.ts` the two shadow functions were taken out of the edge functions, so no shadow edge is located or cut to. The re-entry function was left as it was. The integration is then the plain DOP853 run of the pre-check.

```
-  if (f.radiation) kinds.push('penumbra', 'umbra');
+  if (f.radiation && false) kinds.push('penumbra', 'umbra');
-    if (f.radiation) out.push(...shadowFunctions(sunlit(t, vec(y[0], y[1], y[2]))));
+    if (f.radiation && false) out.push(...shadowFunctions(sunlit(t, vec(y[0], y[1], y[2]))));
```

```
geostationary E    end 1.178e+0 m (0.063), 8.600e-5 m/s (0.066); hourly 1.194e+0 m at 67 h (0.064); 221 steps
station E          (printed, not asserted) end 8.804e-1 m (0.638), 9.968e-4 m/s (0.635); hourly 8.804e-1 m (0.638)
transfer E         (printed, not asserted) end 3.193e-1 m (0.073), 2.483e-5 m/s (0.038); hourly 3.781e-1 m (0.087)
geostationary E, end positions at 1e-13 and 1e-14: 5.282e-4 m apart (221 and 295 steps)
 ✓ ... > cowell: the shadow's edges are stepped on 60ms
 × ... > cowell: the shadow is the reference's 5ms
AssertionError: station: penumbra crossings: expected +0 to be 32 // Object.is equality
      Tests  1 failed | 6 passed (7)
```

- **The named case passes under the break.** The two end positions are 5.28e-4 m apart, under its 1e-3 m bound.
- **Another case fails instead.** `the shadow is the reference's` fails, but only because no edge is recorded when none is located. That case checks the shadow's model, not how the integration steps over the edges.
- `station` E, which is not asserted, moves from 5.5 mm to 0.88 m.
- Restored, the file passes again: `Tests  7 passed (7)`, and the edge case is back to 1.127e-4 m.

**Why, with figures.** The plain run's error over an edge depends on where its steps happen to fall against the penumbra. A scratch script measured `geostationary` E with and without location against a converged run (located, 1e-15, the same environment). Each cell gives the steps, then the end |dr| from the converged run.

| Environment | Tolerance | Located | Not located |
|---|---|---|---|
| interpolated | 1e-12 | 163 steps; 2.34e-4 m | 156 steps; 4.74e-2 m |
| interpolated | 1e-13 | 226; 1.59e-4 m | 221; 6.68e-4 m |
| interpolated | 1e-14 | 300; 4.71e-5 m | 295; 1.09e-3 m |
| interpolated | 1e-15 | 414; 0 | 395; 1.06e-4 m |
| exact | 1e-13 | 223; 2.28e-4 m | 222; 6.96e-4 m |
| exact | 1e-14 | 302; 3.78e-5 m | 297; 7.88e-4 m |

The case's pair, 1e-13 against 1e-14, differs as follows:

| Environment | Located | Not located |
|---|---|---|
| interpolated (the case's setting) | 1.13e-4 m | 5.28e-4 m |
| exact | 1.90e-4 m | 9.55e-5 m |

Without location the error is erratic. It does not shrink from 1e-13 to 1e-14 (6.7e-4 m, then 1.09e-3 m), and in the exact environment the unlocated pair is closer than the located one. The pre-check's plain run at 1e-13 erred by 8.88e-3 m with the same 221 steps (`wo-eg/tables.txt`, Table 2). Here it errs by 6.7e-4 m. Both runs have the same step control and the same 221 steps, so the difference is where the steps fall. The 8.7e-3 m the case was written on (Task 1, "Pre-checked by") is therefore one draw of an erratic quantity. On this module the case has little power to detect the break.

Nothing was changed to make the break fail: neither the case, nor its bound, nor the module. The orchestrating session has taken the decision (above): a known gap, for the reviewer and the owner's table.

## Where I had to choose, and what I chose

1. **The core's local solar time for NRLMSISE-00: corrected in the fix round.** The plan's text said "the local solar time from the environment's Sun" (Task 2, item 3). At first I took it as the Sun's hour angle at the place, 12 h + (λ − λ_sun) / 15°, the local apparent solar time. On 2026-11-30 the orchestrating session corrected the plan's wording as its own mistake: the plan otherwise keeps NRLMSISE-00 "as today", and today's `density.ts` and this module's `density.ts` both use the model's documented convention, lst = sec / 3600 + lon / 15. The core now does the same: it calls `msisInputEarthFixed` without a local solar time, and that function no longer takes one. The core's environment no longer carries the Sun for drag alone, since nothing reads it there. C01 and C02 move from 95.933 d and 33.237 d to 95.557 d and 33.242 d (today 96.257 d and 33.283 d). Only C01 and C02 use MSIS in the core, and they are printed, not asserted; no other figure moved.
2. **The day of the year and the UT** come from the `Jd2` as ((a − 2440587.5) + b) · 86,400,000 ms. Today's code forms the same quantity from one number, (jd − 2440587.5) · 86,400,000. In the core, the `Jd2` is the instant's UTC formed through TAI.
3. **The longitude given to the model** is atan2(y, x) of the Earth-fixed position, as today. The latitude and the height come from `geodeticFromEcef`. The core tests `TOP_OF_ATMOSPHERE` as `airDensity` does: no air when alt · 1000 > 2,500,000 m.
4. **The density's frames** are `framesAt(utc, eop(utc)).temeToItrf`, as variant `f` used them. The matrix of the last instant and orientation is kept, so one `dragRates` call computes it once for its 24 or 36 points. With `eop` absent, the orientation is `eopAt(null, utc)`.
5. **When the shadow's edges are located.** The edges are located only when `radiation` is on, the only force the shadow acts on. With `recordShadow: false` they are still located and stepped on; only `shadowEvents` is left empty. `initialLighting` is always computed: from the run's own environment when it carries the Sun, otherwise from the exact environment at the epoch.
6. **Degree 0 of the field** is the central term with the field's GM, formed in GCRF without the environment. A run with nothing else, level A, makes no environment at all. Degrees 2 and 20 are formed in ITRF and turned back, as the pre-check did.
7. **`withoutJ2`** is a copy of `EGM2008_20` with C̄(2,0) set to 0, summed to degree and order 20.
8. **The Sun's angular radius** is asin(sunRadius / d), as `wo-eg/lib.mjs` and Orekit have it. The plan's words are "`sunRadius` over the distance". The two differ by about 1.7e-8 rad.
9. **The interpolation's interval.** A time t uses the nodes k and k + 1 with t in (kH, (k + 1)H], and t = 0 uses the first. The pre-check used floor(t / H), so at an interior whole hour it reads the next interval at u = 0 rather than this one at u = 1. The two agree to rounding.
10. **The exact environment's instants** are formed through TAI as the nodes are. The pre-check added t / 86,400 to the UTC date.
11. **A one-instant memory** in both environments. The step's last stage (FSAL) and the edge functions at the step's end ask for the same instant, and it is computed once. The result does not depend on it.
12. **The earliest of all edge functions is taken.** The re-entry line is a third edge function beside the shadow's two, so a step that crosses more than one of them is cut to the earliest root.
   - A re-entry edge within 1e-6 s of a step's start ends the run there, with `downState` from that step's dense output. No case reaches this.
   - A start below the line gives `lifetime` 0 and `downState` the start.
   - A shadow edge within 1e-6 s of a step's start is recorded at its located time, as `runDop853X` does.
13. **Where the run ends at the re-entry line.** The re-entry edge is located, the step is cut to end there, and the run ends. `lifetime` is the located time and `downState` the cut step's end. The times up to that instant are returned from that step.
14. **The front's times.** The last is exactly `duration` (k = samples), not samples · duration / samples. The 120 km rule reads each sample's elements in TEME of the epoch.
15. **`onProgress`** is checked after each accepted step, against the last entry of `times`, as today's loop does. The front passes the caller's function through.
16. **`times` is checked.** An empty list, a negative entry or a descending pair throws. The plan says nothing of invalid input.
17. **The arithmetic order in `dop853.ts`.** Each stage is y + (Σ K[m] A[s][m]) · h, summed in order of m with the zero coefficients skipped. SciPy's `np.dot` may sum in another order, so the last bits can differ from SciPy's.
18. **The names of the result's types.** The plan writes the result type inline; it is named `CowellResult`, and the event kind `ShadowEventKind`. Both are exported from `index.ts` beside the plan's names. `propagateCowellWithCost` is exported from `core.ts` only.
19. **Where the shared types live.** `EopAt` lives in `core.ts`; `environment.ts` and `density.ts` import it as a type. The tuple `V3` lives in `front.ts`; `density.ts` imports it as a type. These are type-only cycles, which the compiler erases.
20. **The comments** of the moved code were rewritten where they named today's frames, constants or integrator. No statement of today's code was changed except those the plan lists.

## Statements found untrue or inexact

1. **The plan's evidence for the edges case** (Task 1, the cases' table, "Pre-checked by" for `cowell: the shadow's edges are stepped on`) says the two runs "differ by about 1.7e-4 m located and 8.7e-3 m not".
   - The pre-check did not measure that difference. It measured each run against a converged run and inferred it.
   - The located figure holds here: 1.13e-4 m.
   - The unlocated figure does not: 5.28e-4 m, under the case's 1e-3 m. The error of an unlocated run is erratic, as the table under break 3 shows.
   - So the plan's statement that this case fails when the edges are not located (Task 2, last paragraph) is untrue for this module. This is the one point that needs a decision.
2. **"the local solar time from the environment's Sun"** (Task 2, item 3): corrected by the orchestrating session on 2026-11-30 to today's convention (choice 1). The plan's text is the orchestrating session's to correct, and was not edited here.
3. **"A dense output costs three force evaluations more than the step"** (Task 2, item 1) holds: the evaluations above are exactly 1 + 12 × attempted + 3 × dense.
4. **Statements checked and found true:**
   - the worst PF-16 factor 0.56 (§2c);
   - row E and G factors 0.010 to 0.28 (§2e);
   - `station` E at 5.5 mm (§2e);
   - the sphere's 160 s on `station` (§2e);
   - the re-entry time 66,964.2975 s (Task 1's pre-check);
   - zero orientation moving a lifetime by at most 1.9e-4 % (Task 1);
   - M08's 6 mm and 0.026° (§2d).

## The checks before hand-off

Run on `98fb471b`, which holds this report without this last section. The commit that adds this section changes nothing else.

- `npx tsc --noEmit -p .`: one error, the expected one, and nothing else:

  ```
  tests/astro-propagate-mean.test.ts(110,47): error TS2307: Cannot find module '../src/orbit/solar-activity' or its corresponding type declarations.
  ```

- `npx vitest run tests/repo-hygiene.test.ts tests/architecture.test.ts`: 2 files, 16 of 16 passed. It was run twice, because the first run's output was cut before its summary line. Both runs passed.
- `node scripts/verification/select-checks.mjs 1e0658ef..HEAD` names 14 unit files for the changed paths. The other twelve were run in one call: `astro-frames`, `astro-geodesy`, `astro-gravity`, `astro-kepler`, the three `astro-propagate-*` files, `astro-sun-moon`, `astro-time`, `astro-trajectories`, `bundle-budget` and `privacy-inventory`. Result: 11 files passed and 1 failed; 109 tests passed and 1 failed. The failure is M17 alone (`Cannot find module '/src/orbit/solar-activity'`).
- The script also names the commands `build` and `budget`. They were not run: the size is Task 3's to measure (item 6). No heavy or fleet suite was run.

## The fix round

The orchestrating session's gate, 2026-11-30: the core's local solar time made today's (choice 1), and break 3 stated plainly (above). The change is in `core.ts` and `density.ts` only; no check, fixture or plan was edited.

- `npx tsc --noEmit -p .`: the same one error, M17's import of `src/orbit/solar-activity`.
- The three test files, in one call: 2 files passed and 1 failed; 13 of 14 tests passed. The failure is M17 alone, on its import. Every PF-16, shadow, edge, environment, re-entry, Kepler, units and mean figure is the same as above to its printed digits (the core's MSIS reaches only C01 and C02). The new C01 and C02 lines:

```
C01 today 96.257 d (tolerance 1e-9, 42818 steps), now 95.557 d (the module's default, 38707 steps, 6.8 s): -60503.2 s, -7.275e-1 %
C02 today 33.283 d (tolerance 1e-9, 56676 steps), now 33.242 d (the module's default, 35756 steps, 7.2 s): -3549.8 s, -1.234e-1 %
```

## The second fix round

After the independent review, the orchestrating session asked for five items. The branch then stood at `4e6cc811`: Task 3 had switched the callers and removed `src/physics/propagator/`, and a reference author had added `tests/astro-propagate-checks2.test.ts`, which I did not edit. `git status` showed a clean tree apart from the `node_modules` link before the work started. Each item has its own commit.

### 1. The edge bisection did not end after 2^29 s (review, blocking finding 1)

- **The bug.** The bisection ran `while (hi - lo > 1e-7)`. From t = 2^29 s (about 17.01 years), neighbouring doubles are more than 1e-7 s apart. The midpoint then rounds to `lo` or `hi`, and the loop never ends.
- **The failing test, before the fix.** `timeout 120 npx vitest run tests/astro-propagate-checks2.test.ts -t "located late"` was stopped by the time limit: exit status 124 after 120.0 s, with no result line.
- **The fix (`3fb94ff0`).** The loop also ends when the midpoint equals `lo` or `hi`.
  - I chose this over a tolerance of max(1e-7, a few ulp of t) because it changes nothing where 1e-7 s can be represented: before 2^29 s the new test never fires while hi − lo > 1e-7, so every run under 17 years takes the same steps and gives the same numbers, bit for bit.
  - Past 2^29 s the edge is located to neighbouring doubles, which is as close as a time in seconds after the epoch can be. No new constant had to be chosen.
- **After the fix.**
  - The same command passes: `Tests  1 passed | 7 skipped (8)`, exit 0. It printed `20 years at 7e8 m: 31600 steps, 456 shadow events, 60 after 17.1 years`.
  - All of `checks2` passes: 8 of 8.
- **The re-entry edge** is located by the same loop, as the third edge function, so the same fix covers it. The other tests of time in the step control compare a time with one it was computed from, by a subtraction that is exact (Sterbenz), so they do not depend on the size of t:
  - `Math.abs(t - pending.te) < 1e-9`, after a step cut to `te − t`;
  - `span - t < 1e-9`.

### 2. `onState`'s false dropped at a re-entry edge at a step's start (review, lesser finding 7)

- **The path.** When the re-entry edge falls within 1e-6 s of a step's start, the core set `lifetime` and `downState`, then called `emit` for the states up to the edge and ignored its result. So when `onState` returned false for one of those states, the run still reported that it had come down.
- **Reachable through the public interface.** The new test `tests/astro-propagate-fixes.test.ts` starts 1e-5 m above the line, falling at 100 m/s, with `times` [0, 5e-8, 100].
  - Without `onState`, it comes down 8.38e-8 s after the epoch. That is inside 1e-6 s of the first step's start, so the run takes this path.
  - With `onState` returning false at the state of 5e-8 s, the test expects 2 states and a null `lifetime` and `downState`.
- **Before the fix (`f0be4f5f`, the test alone):** it failed with `AssertionError: expected 8.381903171539307e-8 to be null`.
- **The fix (`7a7d3ece`).** `lifetime` and `downState` are set only when `emit` returns true.
  - This matches the other way of reaching the line, where the step is cut to the edge: there the states are formed first and the run returns before `lifetime` is set when `onState` ends it.
  - It also matches `onProgress`, whose false leaves `lifetime` null. A run ended by its caller has not come down.
- **After the fix:** `Tests  1 passed (1)`.

### 3. Comments that named the old folder as the current place (`eeece5b6`)

- `activity.ts:9`: "were copied unchanged from src/physics/propagator/activity.ts (since removed)".
- `front.ts:2-5`: "Moved from src/physics/propagator/propagate.ts (since removed) onto the astro base …", rewrapped.
- `front.ts`: "as today" and "today's second rule" now say "the old propagator".
- `index.ts:2-5`: "in the old propagator's [types]", rewrapped.
- `msis-data.ts`: **line 2 alone** changed, from ` * NRLMSISE-00's coefficients (src/physics/propagator/msis.ts), converted` to ` * NRLMSISE-00's coefficients (msis.ts; both moved from src/physics/propagator/), converted`. A `diff` against `src/physics/propagator/msis-data.ts` at the base commit `6121b044` shows that one line and nothing else. `msis.ts` named no path of the old folder and is still byte for byte equal to its source.
- No other file of `src/astro/propagate/` names the old folder (`grep`).

### 4. C01's rejected steps without the 2,500 km cut-off (review, lesser finding 6; a measurement, no code kept)

- **How it was measured.** A scratch copy of the module had the core's `rho = input.alt * 1000 > TOP_OF_ATMOSPHERE ? 0 : msisDensity(input)` replaced by `msisDensity(input)`. C01 was run as the front asks the core for it, at 1e-13. The scratch copy has been deleted.

| C01 | Lifetime | Accepted | Attempted | Rejected | Dense | Evaluations | Time |
|---|---|---|---|---|---|---|---|
| with the cut-off (the module) | 95.5572 d | 38,707 | 47,484 | 8,776 (18.5 %) | 96 | 570,097 | 6.2 s |
| without it | 95.5572 d | 38,765 | 47,655 | 8,889 (18.7 %) | 96 | 572,149 | 7.3 s |
| with it, the activity fixed at ECSS moderate | 94.9011 d | 38,219 | 46,645 | 8,425 (18.1 %) | 95 | 560,026 | 5.7 s |
| with it, no drag | up at 340.9 d (the 400-day span not reached) | 85,389 | 85,803 | 413 (0.5 %) | 341 | 1,030,660 | 8.5 s |

- **What it says about the cost.**
  - The cut-off does not cause C01's rejections. Removing it leaves them at 18.7 % and adds 113, along with 2,052 evaluations, without moving the lifetime to its printed digits. Its jump from 0 to about 1e-16 kg/m³ is too small for the error test to see.
  - The daily steps of the activity do not cause them either: with fixed indices they stay at 18.1 %.
  - Without drag they fall to 0.5 %. So they come with the drag itself, on an orbit whose perigee passes through the thick air every revolution: the step grows up to sixfold towards apogee and is cut back at the next perigee.
  - Removing the cut-off would cost time (7.3 s against 6.2 s on one run of each) and save nothing.
- **One more point.** The last two rows were not asked for. I added them to find the cause.

### 5. The runs

- **The five `tests/astro-propagate-*.test.ts` files.** There are five now, with `fixes`. The four named were run in one call:
  - result: 4 files passed, 22 of 22 tests passed;
  - per file: `checks2` 8 of 8, `cowell` 7 of 7, `mean` 4 of 4, `units` 3 of 3;
  - `fixes` was run on its own: 1 of 1.
- **M17 now passes:** `M17 B 0.009366075852 m^2/kg against today's 0.009366074979: 9.325e-8 relative`, against a bound of 1e-4. Task 3's `src/orbit/solar-activity.ts` exists now.
- **Every figure of the earlier sections is unchanged to its printed digits.** I checked these lines: `station` B 0.559, `geostationary` E 1.178 m, `molniya` E 0.275, the shadow's 32 crossings, the edges' 1.127e-4 m, the re-entry 66,964.2975 s, the constants' 6.1207 m, M03, M08.
- **C01 and C02:**

  ```
  C01 today 96.257 d (tolerance 1e-9, 42818 steps), now 95.557 d (the module's default, 38707 steps, 6.1 s): -60503.2 s, -7.275e-1 %
  C02 today 33.283 d (tolerance 1e-9, 56676 steps), now 33.242 d (the module's default, 35756 steps, 6.6 s): -3549.8 s, -1.234e-1 %
  ```

- **`npx tsc --noEmit -p .`:** no output, exit status 0. The M17 import resolves now.
- **`npx vitest run tests/repo-hygiene.test.ts tests/architecture.test.ts`:** 2 files passed, 16 of 16 tests passed.

## The third round

After the review of Task 3 and of the fix rounds, at head `c40b2ebe`. `git status` was clean apart from the `node_modules` link.

1. **`msis-data.ts` byte for byte again (`46132f94`).** The second round's change to line 2 (item 3 above) is reverted. The plan has the file copied byte for byte, and its own header says it is generated by `tests/fixtures/msis/convert.py` and not edited by hand. `git show 6121b044:src/physics/propagator/msis-data.ts | diff - src/astro/propagate/msis-data.ts` prints nothing and exits 0. Its line 2 therefore still names `src/physics/propagator/msis.ts`, the place the file was generated for.
2. **A start below the re-entry line (`0a392b96`, `28241b9f`).** The core set `lifetime = 0` and `downState`, then called `emit` for the epoch's state and ignored its result. It now sets them only when `emit` returns true, as `7a7d3ece` does for an edge at a step's start.
   - A second case in `tests/astro-propagate-fixes.test.ts` starts 1 m below the line. Without `onState` it comes down at the epoch: `lifetime` 0, `downState` the start, 1 state. With `onState` returning false at index 0, it has 1 state and a null `lifetime` and `downState`.
   - Before the fix (`0a392b96`, the test alone) it failed with `AssertionError: expected +0 to be null`. After the fix: `Tests  2 passed (2)`.
3. **Three comments that said "J2–J4" (`7605ca9d`).** These are comments only; `src/config/satellite-spec.ts` was not touched.
   - `src/orbit/reentry.ts:75`: the eccentric re-entry's Cowell now has "the Earth's field to degree and order 20, drag, the Sun and the Moon". Its request has `drag: true`; the old comment left drag out.
   - `src/ui/lifetime.ts:4`: "J2, the rest of the Earth's field to degree and order 20 (Cowell; the mean elements read J2 alone)".
   - `src/design/design-lesson-key.ts:99`: "J2's secular rates (the mean method reads no other term of the field, so the request's `j3j4` box changes nothing)". This request uses the mean method, which reads J2 alone. It did not read J3 and J4 before W-O either.
4. **The runs, once:**
   - The five `tests/astro-propagate-*.test.ts` files, in one call: 5 files passed, 24 of 24 tests (`checks2` 8, `cowell` 7, `fixes` 2, `mean` 4, `units` 3).
   - M17 is unchanged: 9.325e-8 relative.
   - C01 is 95.557 d (38,707 steps) and C02 33.242 d (35,756 steps), as in the second round.
   - `npx tsc --noEmit -p .`: no output, exit 0.
