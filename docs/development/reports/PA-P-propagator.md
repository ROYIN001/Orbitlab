# PA-P, Task 1: the checks of the mean-element fix, written first, and the pre-registration

> **What this is.** The reference author's part of PA-P ([S20-audit-followup](../plan/S20-audit-followup.md) §3.3 to §3.5, Task 1), written on 2026-12-02 on branch `claude/s20-pa-p-s1` from main at `ea340e26`, against the plan as amended at `50a2bb0` on `claude/s20-af-plan` (read there; it is not on this branch). No file under `src` was changed or written. The module (`src/astro/propagate/short-period.ts`), the front's `state` and `meanStepLoss` options and J3 in the mean method do not exist yet, so the checks fail today by design, except P7's first half, which holds today and must keep holding. **Two checks were stopped as ill-posed (P1 and P3) and three marked at risk (P5, P10, and P12 (a), which nothing could show passable); the orchestrating session ruled on them the same day (plan at `63d045b`), and the tests follow the amended rows (§3a). The remaining P1 parts that no first-order theory can meet are not judged by a second ruling (§3b), and P1's and P11's bounds take the term's local size by a third (§3c)**; the measurements are below, made with the app's Cowell core alone where the brief asks for that. The orchestrating session rules on them; nothing here repairs the plan.

## 1. What was written

| File | What |
|---|---|
| `tests/astro-propagate-short-period.test.ts` | P1 and P3 (stopped and skipped in the first commit; active after the rulings, §3a), P2, P7's second half, P9, P11, the index's exports, and a check that P1's grid has the plan's boundaries |
| `tests/astro-propagate-nature.test.ts` | P4, P5, P6, P7's first half and its rule for a run without J2, P10, P12; P8 as a marked `it.todo` (PA-R's package) |
| `tests/fixtures/astro/propagate/make_nature.mjs`, `nature.json` | The Cowell side of P4, P5 and P12 (thirteen Cowell lifetimes to the core's own stop, about nine minutes of runs, and the states of each P4 orbit's first revolution) and P7's digests of today's Cowell answers; made at `ea340e26` with the repository's rolldown, as `make_lifetimes.mjs` does. 30 kB |
| this report | the checks, the stopped bounds with their measurements, the stand-ins' figures, the predictions of §3.4 |

The interface the tests are written against: `oscFromMean(el, j2?)`, `meanFromOsc(r, v, j2?)`, `radiusShortPeriod(el, E, j2?)` in `short-period.ts` (the two conversions also from `src/astro/propagate/index.ts`), `j2` defaulting to the field's −C̄(2,0)·√5 with the field's GM and radius; `PropagationOptions.state: 'osculating' | 'mean'`, required; `PropagationOptions.meanStepLoss?: number`, default 0.005.

**Runs (2026-12-02, this machine).** `npx vitest run tests/astro-propagate-short-period.test.ts tests/astro-propagate-nature.test.ts`: the first file fails on import (`Cannot find module '../src/astro/propagate/short-period'`); the second runs on today's front, which ignores the unknown options, and fails P4, P5, P6, P10 and P12 (figures in §3), and passes the fixture's check, P7's first half (2 requests and 34 PF-16 rows bit for bit) and P7's rule for a run without J2 (trivially today). With the module the nature file's longest case is P6 (seven Cowell runs from mean states, about 2.5 minutes with the stand-in), the whole file about 4 minutes; the short-period file's cases take seconds each, P1, if switched on, about 20 s. `npm run -s typecheck`: only the errors of the missing module and options (§6).

## 2. The checks

The reference is the app's Cowell core (`propagateCowell`; the front's method 'cowell', every lifetime with `untilDown: true`), which shares no code with the module or the mean method's dynamics, and plain numerics on its output. States are TEME of their own instant (z the axis the field turns about), with no Earth orientation.

| # | What the test does | Bound (the plan's) | Today | Status |
|---|---|---|---|---|
| P1 | 342 orbits (the full grid: a 6,600, 7,000, 7,500, 8,000 and 26,560 km; e 0, 0.001, 0.02, 0.1, 0.3, 0.7; i 0.01°, 28.5°, 63.4°, 90°, 98°, 179°; ω 0°, 90°, 200°; perigee above 150 km over 6,378,137 m; node and mean anomaly from a golden-ratio sequence). One revolution of the core under J2 alone (degree 2, order 0) from `oscFromMean(el)`; at 24 instants, `oscFromMean` of the elements carried by the textbook first-order rates less the core's position, in the reference orbit's own frame: radial and cross-track as they are, along-track less c·t fitted by least squares through zero (ruling of 2026-12-02) | per orbit, each part within max(2 %, 5 × the reference's spread) of J2·R²/p; the spread measured in the test (§4) | identity: 3.4 to 138.5 km in all, 1.7 to 32 times the term | active (was stopped); a part judged only where an ideal first-order theory leaves at most half the bound (§3b), the bound scaled locally by max(1, (p / r_k)³) (§3c): 1,016 of 1,026 orbit-parts |
| P2 | The same 342 orbits, the Kepler state of the elements at four mean anomalies a quarter turn apart: `oscFromMean(meanFromOsc(r, v))` against (r, v) | 2e-3 m; 2e-6 m/s | no module | active |
| P3 | The plan's four orbits (400 km circles at 0.5°, 51.6°, 98°; perigee 350 km, e = 0.02, ω 90°, 51.6°), eight instants k T / 8 of one drag-free revolution. (a) Under J2 alone: spread of `meanFromOsc`'s a; largest distance between two of its (e cos ω, e sin ω) turned back to the first instant by the first-order perigee rate. (b) Under the field to degree and order 20: spread of the mean a (ruling of 2026-12-02) | (a) 50 m; 2e-5. (b) max(50 m, 1.5 S), S measured in the test | identity: 300 m to 19.2 km; 1.7e-3 to 3.7e-3 (under the whole field) | active (was stopped) |
| P4 | The mean method from the osculating state against today's Cowell lifetime from the same state (fixture), seven orbits: 400 km at 0.5°, 28.5°, 51.6°, 98°; 300 km and 550 km at 51.6°; 400 km at 51.6° under the measured activity from 2024-05-01 | 3 % | +10.6 to +24.5 % | active |
| P5 | The mean method from the states at the eight instants k T / 8 of the first revolution of the Cowell run with drag (fixture), each counted from the first instant: (largest − smallest) / mean, P4's orbits | 1.0 % (ruling of 2026-12-02; was 0.5 %) | 1.6 to 40.8 % | active |
| P6 | The elements' Kepler state taken as mean: Cowell (run in the test) against the mean method, P4's orbits | 3 % | +10.6 to +24.5 % | active |
| P7 (first half) | C01 and C02 of `lifetimes.json` with their own options and tolerance 1e-9, `state: 'osculating'`: lifetime, steps and a SHA-256 of every sample in hex equal to today's; PF-16's 34 rows through the core (states, lifetime, steps, lighting, shadow events) equal to today's digests. And with `forces.j2` off, each method gives from 'mean' exactly what it gives from 'osculating' (the 400 km, 51.6° orbit; the mean method over the full span, Cowell over two days) | exact | holds | active (fails today only on typecheck) |
| P7 (second half) | On the 342 orbits with `j2 = 0`: `oscFromMean` against the Kepler state; the Kepler state of `meanFromOsc(r, v, 0)` against (r, v); `radiusShortPeriod(el, E, 0)` | 1e-6 m and 1e-9 m/s; the radius 1e-6 m | no module | active |
| P8 | PA-R's independent lifetimes | — | — | `it.todo` |
| P9 | NaN, +∞ and −∞ at each of the 22 argument positions (oscFromMean: six elements and j2; meanFromOsc: six components and j2; radiusShortPeriod: six elements, E and j2): every number returned NaN, nothing thrown; and the finite case finite | exact | no module | active |
| P10 | The mean method from the osculating state at its default against `meanStepLoss` 0.00125, and the finer run takes more steps, on the five orbits of P4 at 300 and 400 km under fixed activity; 550 km, the measured-activity row and the e = 0.02 orbit (ω 90°, j3j4 on) printed, not asserted (ruling of 2026-12-02) | 0.2 % (was 0.1 % on all of P4) | 0.000 % (the option is ignored, so the steps are equal and the case fails) | active |
| P11 | `radiusShortPeriod(el, E)` against |oscFromMean(el at M = E − e sin E).r| − a(1 − e cos E), the 342 orbits at eight anomalies | 2 % of J2·R²/p × max(1, (p / r)³), r = a(1 − e cos E) (§3c; was 2 % of J2·R²/p) | no module | active |
| P12 | Perigee 350 km, e = 0.02, 51.6°, ω 0°, 90°, 270°: the mean method from the osculating state against today's Cowell lifetime (fixture), (a) both with the field beyond J2 on, (b) both with it off | 3 % each | (a) +7.72, −10.81, +1.29 %; (b) +7.20, −4.80, −5.07 % | active; (a) **not shown passable** |

The orbits of P4 to P6 and P12 (`nature.json`): node 0, mean anomaly 0; 100 kg, C_D 2.2, j2 and drag on, no Sun, Moon or radiation pressure; ECSS moderate from JD 2460389.5 + 0.5 (the pre-check's) except the measured row (`measuredActivity(src/data/solar-daily.json, null).series`, from JD 2460431.5, 2024-05-01 0h UTC). Areas: 1 m² except 300 km (0.2 m²) and 550 km (20 m²), chosen with the prototype for about 100 days. Today's Cowell lifetimes, days: 135.166, 144.757, 159.983, 154.006, 90.738, 96.117, 101.703 (measured); P12 with the whole field 380.558, 450.617, 411.223 and under J2 alone 382.381, 422.161, 438.745 (the plan's field probe to the digit shown there). With `untilDown` the P4 lifetimes are the same as without it: the core's stop came first in each run.

**Choices the plan left open** (each a guess the orchestrating session may overrule): the a values of P1's grid (6,600, 7,000, 7,500, 8,000 km); node and mean anomaly by a fixed sequence (rule 11: none zero by construction); P1's "spread of the elements" read as the spreads of a, of the length of the averaged eccentricity vector (in TEME, not relative to the node, which wobbles at 0.01°) and of i, each times a over J2·R²/p, the largest of the three taken (the vector's direction turns secularly by ω̇ within the eight starts and is left out); the eight starting points are on the core's run from the Kepler state of the mean elements, since the module does not exist when the bound is fixed; P2's input states are Kepler states of the grid's elements (any physical state would do); P5's, P6's and P10's orbits are P4's (as the plan says for P6 and P10; P5 says "the same"); the measured row's epoch is 2024-05-01 0h UTC; P7's PF-16 rows are the core's runs of `pf16-cases.ts` (the front has no exponential drag or reference constants), pinned by digest; P7's run without J2 is checked as "the state's nature changes nothing" on one orbit, not against today's numbers (the midpoint step changes the mean method's answer even without J2); P10 also asserts that the finer run takes more steps, so that an ignored option cannot pass; "both short-period functions are also exported" read as the two conversions. Today's C01 and C02 are not `lifetimes.json`'s stored answers (those are of base `6121b044`: C01 95.559 d today against 96.257 d stored, C02 33.242 against 33.283); P7 pins today's.

## 3. What the stand-ins showed (prototype of the pre-check, not the module)

**(a) Today's behaviour fails P1, P3, P4, P5, P6, P10 and P12.** Identity conversion (osculating taken as mean): P1 misses by 3.4 to 138.5 km, 1.7 to 32 times J2·R²/p (the run with the skip removed: all 342 orbits fail); P3 spreads 300 m to 19.2 km; P10 fails because the option is not read; the rest:

| Orbit | P4 today | P5 today | P6 today |
|---|---|---|---|
| 400 km, 0.5° | +24.46 % | 1.65 % | +24.46 % |
| 400 km, 28.5° | +20.58 % | 8.77 % | +20.58 % |
| 400 km, 51.6° | +14.80 % | 23.27 % | +14.80 % |
| 400 km, 98° | +11.58 % | 40.81 % | +11.58 % |
| 300 km, 51.6° | +23.36 % | 34.42 % | +23.36 % |
| 550 km, 51.6° | +16.24 % | 24.82 % | +16.24 % |
| 400 km, 51.6°, measured | +10.61 % | 16.71 % | +10.61 % |

P6 reads today's front, which ignores `state`, so it equals P4. P12 today: (a) +7.72 %, −10.81 %, +1.29 %; (b) +7.20 %, −4.80 %, −5.07 % (ω 0°, 90°, 270°).

The identity also fails P2 and P7 at e = 0, because the front's `elementsOf` returns M = 0 and ω = 0 for an exactly circular state and so drops the argument of latitude: it cannot stand for the J2 = 0 limit of `meanFromOsc`. This is the front's limitation, not the test's. The identity passes P11 (both sides are zero): P11 checks the module's two functions against each other, not against the reference.

**(b) A numerical stand-in.** Measured with the pre-check's prototype, not the module: the osculating state averaged numerically over one revolution of the core (`numericMean`, the field to degree 20; under J2 alone when `j3j4` is off), then the prototype's mean loop with the corrected radius (SGP4's near-circular radius terms) and the midpoint step at the loss fraction given (0.5 % by default); for a mean state in the Cowell method, an osculating state found by fixed-point iteration on that average (eight passes); with `j2` off no conversion. It has no J3.

| Orbit | P4 | P5 spread | P6: Cowell from mean, mean from mean | P6 | P10 |
|---|---|---|---|---|---|
| 400 km, 0.5° | +0.34 % | 0.062 % | 135.806 d, 136.298 d | +0.36 % | 0.038 % |
| 400 km, 28.5° | +0.60 % | 0.026 % | 152.034 d, 152.882 d | +0.56 % | 0.040 % |
| 400 km, 51.6° | +0.71 % | 0.038 % | 179.054 d, 180.204 d | +0.64 % | 0.061 % |
| 400 km, 98° | +1.27 % | 0.076 % | 183.616 d, 185.599 d | +1.08 % | 0.072 % |
| 300 km, 51.6° | +0.86 % | 0.034 % | 107.831 d, 108.657 d | +0.77 % | −0.096 % |
| 550 km, 51.6° | −1.40 % | 0.070 % | 108.528 d, 109.245 d | +0.66 % | **−0.351 %** |
| 400 km, 51.6°, measured | +0.85 % | 0.162 % | 110.503 d, 110.795 d | +0.26 % | **+0.462 %** |

P12 with the stand-in: (b) −0.07 %, +0.13 %, +0.14 % (passes); (a) +0.35 %, −6.10 %, +6.86 % (fails at 90° and 270°, as it must: the stand-in has no J3, and those are the J3 cases of the field probe). **P12 (a) cannot be shown passable before J3 exists.**

**P10 is at risk.** The stand-in passes it on five orbits and fails on two. Run at 2, 1, 0.5, 0.125, 0.031 and 0.0078 % (against the last), the prototype's lifetime is off by 0.04 to 0.11 % at 0.5 % on the 400 km circles, −0.094 % at 300 km, −0.363 % at 550 km and +0.504 % on the measured row, and the errors do not fall smoothly with the fraction (550 km: +0.49, −0.28, −0.36, −0.012 % at 2, 1, 0.5, 0.125 %). On the measured row the activity of May 2024 (the storm of 10 to 11 May) changes within a step, which the midpoint reads at one day only; at 550 km the cause was not found. Since the design fixes the fraction at 0.5 % (§3.2), the module may meet the same; this is the prototype's figure, not the module's, so P10 stays active.

**P1, P2 and P11: nothing could show them passable before the module exists, beyond the bound's rule.** P2 and P11 test the module against itself; P1 needs the module's own map. The one thing measured for P1 is what any first-order theory with first-order rates must leave (§4), which is why it is stopped.

## 3a. After the rulings of 2026-12-02 (plan at `63d045b`, §3.3, "Amendment of 2026-12-02 to P1, P3, P5 and P10")

The orchestrating session accepted the stops and amended four rows; the tests were changed to them in a second commit. Sections 4 and 5 below keep the measurements that led to the rulings. What each ruling was, and what the stand-ins (the prototype, not the module) give against the amended bounds:

| Check | Ruling | Stand-in against the amended bound |
|---|---|---|
| P1 | Un-skipped. The difference at the 24 instants is split in the reference orbit's own frame at each instant (radial r/|r|, cross-track along r × v, along-track the third). Radial and cross-track are judged as they are; the along-track part less c·t, c fitted by least squares through zero at the start over the 24 instants. Each part within the per-orbit bound of §4 (rule and table unchanged; the full grid of 342 orbits is kept as the plan's "subset, fixed and listed") | none possible (below) |
| P3 | Un-skipped, in two parts on the plan's four orbits. (a) The core under J2 alone: mean a within 50 m; the mean eccentricity vector, its components along the mean node line and at right angles to it in the orbit plane (e cos ω, e sin ω of the returned mean elements), each turned back to the first instant by the first-order secular rate of the perigee (written in the test, of the first instant's mean elements), within 2e-5. (b) The field to degree and order 20: mean a within max(50 m, 1.5 S), S the spread at the same instants of the osculating a of the degree-20 run less that of the J2-only run from the same state, measured in the test; the eccentricity vector not judged | with the numerical average under J2 alone as the conversion: (a) a 0.08, 9.43, 25.29, 9.14 m; eccentricity vector 1.25e-5, 1.34e-6, 4.91e-6, 1.17e-6 (0.5°, 51.6°, 98°, e = 0.02). (b) S = 279.4, 157.5, 109.3, 147.4 m; bound 419.1, 236.2, 164.0, 221.1 m; mean a spreads 278.65, 166.44, 106.94, 156.40 m. All pass |
| P5 | Bound 1.0 % | with the J2-only average: 0.672, 0.393, 0.486, 0.209, 0.367, 0.452 and 0.419 % (measured row). All pass |
| P10 | 0.2 %, and more steps in the finer run, on the five orbits at 300 and 400 km under fixed activity; 550 km, the measured-activity row and the e = 0.02 orbit (ω 90°, j3j4 on) run and printed, not asserted | +0.072, +0.048, +0.078, +0.065, −0.115 % on the five (pass); printed rows −0.339 % (550 km), +0.604 % (measured), +0.139 % (e = 0.02, stand-in without J3) |

S per orbit (P3 (b), measured with the core): 279.4 m (400 km, 0.5°), 157.5 m (51.6°), 109.3 m (98°), 147.4 m (e = 0.02, perigee 350 km, ω 90°).

**What P1's fit removes, shown with the reference alone.** On the 36 orbits of §4 (ω 200°), from the same numerically averaged starts:

- *Against a Kepler-plus-first-order-secular carrier* (the averaged elements carried by the textbook rates, no short-period terms, shifted to coincide at the start), the fitted drift is meaningless: the carrier lacks the short-period terms, whose along-track part (of the size of the term itself, with period half a revolution) the least-squares line through zero absorbs in part, so the fitted "drift" is −2,350 % to +1,506 % of J2·R²/p and what is left is 74 % to 2,519 %. This comparison cannot isolate the drift, and no conclusion is drawn from it.
- *Against an ideal first-order theory made from the core itself*: the core's own position at each instant, turned along the track by the measured difference between the first-order and the true secular rate of the mean longitude times t, and about the Earth's axis by the measured node-rate difference times t. This is what a module with an exact short-period map and the plan's first-order rates would give. The fit takes out a drift of the size §4 measured (6,600 km, 0.01°: 9.33 % against 9.34 %; 8,000 km, 0.01°: 6.35 % against 6.35 %; 7,000 km, e = 0.001, 0.01°: 8.29 % against 8.30 %; at 28.5° and 179° the fitted drift differs from the longitude's because the node's share of it is along the track by cos i only) and leaves, for e up to 0.1, at most 0.66 % along the track (7,500 km, e = 0.1, 0.01°), 0.00 % radially, and the node's share across the track, up to 1.07 % (6,600 km, 28.5°), which the fit does not take out and which stays inside 2 %. **For e = 0.7 it does not suffice**: an error in the mean anomaly's rate moves an eccentric orbit along the track by an amount that follows the speed, not the time, so a line in t leaves 7.71 % (0.01°), 4.30 % (28.5°) and 4.34 % (179°) of the term along the track, against bounds of 2.0 to 2.1 %; at e = 0.3 it leaves up to 0.94 %, at e = 0.7 and 63.4° to 98° up to 0.97 %. So **the amended P1 is expected to fail on the e = 0.7 orbits at 0.01°, 28.5° and 179° (9 of the grid's 342) for any module carried by first-order rates**, and to be meetable elsewhere as far as the rates are concerned. This is reported, not adjusted.
- **The radial and cross-track bounds still cannot be shown meetable before the module exists**: the ideal theory above has an exact short-period map by construction; how close a first-order Brouwer–Lyddane map comes to the core in the radial and cross-track directions only the module can show.

## 3b. The ruling of 2026-12-02 on what remains of P1

**A ruling of the orchestrating session of 2026-12-02, decided with the reference alone and before any module existed; the plan's text will carry it with its next records pull request.** At e = 0.7 a drift of the mean anomaly moves the object along the track in proportion to its speed, not to the time, so the straight-line fit of §3a cannot take it out. P1 is there for the short-period map, and the drag reads the radius. So: for each orbit of the grid and each of P1's three parts (radial, along-track after the fit, cross-track), the remainder of the *ideal theory* is computed: the core's own positions over the revolution, turned about the orbit's normal and the Earth's axis by the measured errors of the first-order secular rates (what a module with an exact short-period map, carried by the plan's rates, would give). A part is judged on an orbit only where that ideal remainder is at most half the orbit's bound; elsewhere it is not judged, and the orbit, the part and the figure are listed. The radial part must stay judged on every orbit; had its ideal remainder passed half the bound anywhere, the package would have stopped there.

The ideal remainders are in `tests/fixtures/astro/propagate/p1-ideal.json`, made once by `make_p1_ideal.mjs` beside it with the core alone at `0229d200` (342 orbits, 62 s; computing them inside the test would take about a minute more, so they are a fixture). For each orbit the generator: finds a start whose numerically averaged a, e cos ω, e sin ω and i are the grid's (six fixed-point passes); measures the true secular rates of the node and of u = ω + M over 20 revolutions (of u ± Ω and no node for i under 1° or over 179°); turns the core's positions at the test's 24 instants by the differences from the first-order rates; and decomposes as the test does. The test reads the file, checks that its orbits are the grid bit for bit, and judges each part by the rule against the bound it computes itself.

**Counts: 1,013 orbit-parts judged of 3 × 342 = 1,026.** Radial: 342 of 342. Cross-track: 342 of 342 (the node's share, which the fit does not take out, stays under half the bound everywhere). Along-track after the fit: 329 of 342. **The radial part's worst ideal remainder is 0.010 % of its bound**; nothing was stopped. Not judged, all along-track, all at 26,560 km and e = 0.7 (the ideal remainder as a share of the orbit's bound):

| i ° | ω ° | ideal along-track remainder, % of the bound |
|---|---|---|
| 0.01 | 0 | 137.2 |
| 0.01 | 90 | 158.2 |
| 0.01 | 200 | 94.1 |
| 28.5 | 0 | 62.5 |
| 28.5 | 90 | 74.9 |
| 28.5 | 200 | 74.1 |
| 90 | 0 | 50.1 |
| 90 | 90 | 52.6 |
| 98 | 90 | 57.8 |
| 98 | 200 | 52.6 |
| 179 | 0 | 86.4 |
| 179 | 90 | 122.7 |
| 179 | 200 | 124.2 |

The 63.4° orbits keep their along-track part judged at e = 0.7, as do the rest of the grid. The radial and cross-track bounds still cannot be shown meetable before the module exists: the ideal theory has an exact short-period map by construction.

**Evidence kept** (`tests/fixtures/astro/evidence/af-pap/`, text files that no test reads; each says how to run it):

- `p1_rates.ts.txt`: the along-track drift of first-order rates on 36 orbits (§4's table).
- `p1_core_tolerance.ts.txt`: the core's own error over one revolution (§4).
- `p3_beyond_j2.ts.txt`: the spread of a(degree 20) − a(J2) at eight instants (§5).
- `p3_standins.ts.txt`: the identity, full-field and J2-alone averages for P3 (§3, §5).
- `proto.ts.txt`: the prototype they import.

The probe behind §3a's "ideal theory" figures is superseded by `make_p1_ideal.mjs`, which does the same on the whole grid. The stand-in runs of the tests (copies of the two test files with the conversion replaced) were scratch and are not kept; their figures are in §3 and §3a.

## 3c. The ruling of 2026-12-02 on the scale of P1's and P11's bounds

**A further ruling of the orchestrating session of 2026-12-02; the plan will carry it.** The implementer stopped, as it should, on P1's radial bound at e = 0.7. With a first-order theory applied in nonsingular elements, one of the 1,013 judged orbit-parts missed: 26,560 km, e = 0.7, i 90°, ω 90°. Its radial part was 72.6 to 75.6 m at the single instant nearest perigee against 71.5 m; every other instant was 23 m or less. Every orbit with e < 0.7 passed, the worst at 51 % of its bound. Three valid first-order forms (the change applied to the Cartesian state, to equinoctial elements, to Lyddane's set) disagree with each other by 100 to 157 m at that instant. P11 failed there for the same reason (79 to 157 m against 65 m). The cause: the bound is scaled to the orbit-wide J2·R²/p, but near the perigee of an eccentric orbit the first-order term itself is far larger (Brouwer's δa is 57 km there, about 17 times J2·R²/p, since the terms grow as (a/r)³), and what any first-order theory leaves grows with it. The ideal theory of §3b used the core's own positions and so could not see this.

The bound keeps its share (per orbit, max(2 %, 5 × spread), unchanged), but its scale becomes local. At each instant k of P1 it is share × J2·R²/p × max(1, (p / r_k)³), with r_k the core's distance from the centre at that instant. For P11 it is 2 % × J2·R²/p × max(1, (p / r)³) with r = a(1 − e cos E). Where r ≥ p (every near-circular orbit, and the outer part of an eccentric one) nothing changes. At the perigee, r = a(1 − e), so the factor is (1 + e)³:

| e | 0.02 | 0.1 | 0.3 | 0.7 |
|---|---|---|---|---|
| local factor at the perigee, (1 + e)³ | 1.061 | 1.331 | 2.197 | 4.913 |

**How the tests apply it.** In P1 each part at each instant is divided by its local factor, and the largest of these is held to share × J2·R²/p. That is the same as holding each instant to its own local bound. The leave-out rule of §3b is applied with the same local scale, instant by instant: a part is not judged when the ideal remainder passes half the local bound at any instant. The test reads this as `local` from `p1-ideal.json`. That file was regenerated because its content depends on the scale. It was made at `2b58f433` with the core alone; the generator now bundles `core.ts`, `front.ts` and `density.ts` directly and never reads `index.ts` or `short-period.ts`.

**New counts: 1,016 orbit-parts judged of 1,026.** Radial 342 of 342 (worst ideal remainder 0.010 % of its bound), cross-track 342 of 342, along-track 332 of 342. Not judged, all along-track at 26,560 km, e = 0.7, as a share of the local bound:

| i ° | ω ° | ideal remainder |
|---|---|---|
| 0.01 | 0 | 113.3 % |
| 0.01 | 90 | 111.6 % |
| 0.01 | 200 | 94.1 % |
| 28.5 | 0 | 53.9 % |
| 28.5 | 90 | 64.9 % |
| 90 | 90 | 52.6 % |
| 98 | 200 | 52.6 % |
| 179 | 0 | 73.4 % |
| 179 | 90 | 98.3 % |
| 179 | 200 | 80.9 % |

Three orbits judged out in §3b are now judged: 28.5° with ω 200°, 90° with ω 0°, 98° with ω 90°. The figures of §3b are the orbit-wide figures, kept for the record.

**What was not run.** The implementer's uncommitted `src/astro/propagate/short-period.ts`, and a line of `index.ts`, are in this worktree. They were not opened, staged or committed. The short-period test file was not run, since it would load them. Nor was `npm run -s typecheck`, since it reads them too. The changed test file was checked by reading only. §6's errors are those of the commit before the implementer's files.

## 4. P1 as first written was ill-posed: a first-order theory cannot meet the bound near the equator (measurement behind the ruling)

**What was measured, with the reference alone and the rates the test writes out.** For each of 36 orbits of the grid (each a, e of the grid at the six inclinations, ω 200°), the core was run under J2 alone for 20 revolutions from a state whose numerically averaged a and i are the mean ones (fixed point on the averaging), the secular rate of the mean longitude (Ω + ω + M; ω + M − Ω for i above 90°) was taken from the first and last revolutions' averages, and compared with the textbook first-order rate at the mean a, e, i. The difference, times one period and a, is the along-track distance a theory carried by first-order rates is off by after one revolution, whatever its short-period map. P1 compares positions over exactly one revolution, so this is a floor under its miss.

**A closed form confirms it.** For the exactly circular equatorial orbit of radius r under J2, the angular rate is √(GM/r³)·√(1 + 1.5 ε), ε = J2 (R/r)², and its osculating a is constant, r / (1 − 1.5 ε), so a first-order theory gives it mean a = that value. The first-order rate Ω̇ + ω̇ + Ṁ = n(a)(1 + 3 ε(r/a)²) then differs from the true rate by 14.6 ε² of n: 2π · 14.6 ε² · a = 92 ε of J2·R²/a after one revolution, **9.3 % at a = 6,600 km**. The numerical measurement gives 9.35 % there.

The core's own error over one revolution is not part of this: tolerance 1e-13 against 1e-14 differs by 1.6e-6 m at 6,600 km and 2.3e-4 m at 26,560 km, e = 0.7 (1e-12 against 1e-14: 2e-5 to 2.2e-3 m), against terms of 1,800 to 6,700 m.

| a km | e | i ° | along-track after one revolution, % of J2·R²/p | P1 bound of the grid orbit with ω 200°, % | can be met |
|---|---|---|---|---|---|
| 6600 | 0 | 0.01 | 9.35 | 4.57 | no |
| 6600 | 0 | 28.5 | 5.39 | 2.46 | no |
| 6600 | 0 | 63.4 | 0.55 | 2.00 | yes |
| 6600 | 0 | 90 | 0.11 | 2.21 | yes |
| 6600 | 0 | 98 | 0.22 | 2.05 | yes |
| 6600 | 0 | 179 | 9.34 | 4.57 | no |
| 7000 | 0.001 | 0.01 | 8.31 | 3.87 | no |
| 7000 | 0.001 | 28.5 | 4.79 | 2.53 | no |
| 7000 | 0.001 | 63.4 | 0.49 | 2.00 | yes |
| 7000 | 0.001 | 90 | 0.09 | 2.02 | yes |
| 7000 | 0.001 | 98 | 0.20 | 2.00 | yes |
| 7000 | 0.001 | 179 | 8.30 | 3.79 | no |
| 8000 | 0 | 0.01 | 6.35 | 3.11 | no |
| 8000 | 0 | 28.5 | 3.67 | 2.00 | no |
| 8000 | 0 | 63.4 | 0.37 | 2.00 | yes |
| 8000 | 0 | 90 | 0.08 | 2.00 | yes |
| 8000 | 0 | 98 | 0.15 | 2.00 | yes |
| 8000 | 0 | 179 | 6.35 | 3.10 | no |
| 7500 | 0.1 | 0.01 | 7.87 | 3.56 | no |
| 7500 | 0.1 | 28.5 | 4.61 | 2.22 | no |
| 7500 | 0.1 | 63.4 | 0.39 | 2.00 | yes |
| 7500 | 0.1 | 90 | -0.13 | 2.00 | yes |
| 7500 | 0.1 | 98 | -0.02 | 2.00 | yes |
| 7500 | 0.1 | 179 | 7.86 | 3.55 | no |
| 26560 | 0.3 | 0.01 | 0.94 | 2.00 | yes |
| 26560 | 0.3 | 28.5 | 0.56 | 2.00 | yes |
| 26560 | 0.3 | 63.4 | 0.03 | 2.00 | yes |
| 26560 | 0.3 | 90 | -0.06 | 2.00 | yes |
| 26560 | 0.3 | 98 | -0.04 | 2.00 | yes |
| 26560 | 0.3 | 179 | 0.94 | 2.00 | yes |
| 26560 | 0.7 | 0.01 | 9.43 | 2.00 | no |
| 26560 | 0.7 | 28.5 | 5.93 | 2.00 | no |
| 26560 | 0.7 | 63.4 | 0.15 | 2.00 | yes |
| 26560 | 0.7 | 90 | -1.13 | 2.00 | yes |
| 26560 | 0.7 | 98 | -0.96 | 2.00 | yes |
| 26560 | 0.7 | 179 | 9.42 | 2.00 | no |

So the bound cannot be met at i = 0.01°, 28.5° and 179° on every a and e measured except e = 0.3 at 26,560 km (15 of 36), while it can at 63.4°, 90° and 98° (the largest there is 1.13 % at 26,560 km, e = 0.7, 90°). The numerical start did not reach a mean e of 0 for e = 0 (it stayed near 1e-3, the short-period amplitude); the closed form above has e = 0 exactly and agrees. It is a second-order effect of J2 that the rule's 2 % floor does not allow for; it is not the reference's spread (which the rule does allow for) and it is not removed by a better short-period map. What would make P1 well posed is the orchestrating session's to decide (for example the second-order mean motion in the rates, a shorter arc, or the periodic part only after removing a fitted along-track drift); this report does not choose.

**P1's per-orbit bounds by the plan's rule**, measured in the test itself from the reference alone (the run with the skip removed and an identity stand-in, which does not enter the bound): the spreads of the elements averaged over one revolution of the core under J2 alone, from eight starting points k T / 8 of one revolution started at the Kepler state of the mean elements, each spread times a over J2·R²/p; the bound is the larger of 2 % and five times the largest of the three. 122 of the 342 orbits have a bound above 2 %, the largest 4.57 % (6,600 km, e = 0, 0.01°, from the eccentricity's spread of 0.914 %); no orbit passes 10 %, so none is left out.

| a km | e | i ° | ω ° | spread a % | spread e % | spread i % | bound % | J2R²/p m | bound m |
|---|---|---|---|---|---|---|---|---|---|
| 6600 | 0 | 0.01 | 0 | 0.001 | 0.914 | 0.000 | 4.57 | 6673 | 305.1 |
| 6600 | 0 | 0.01 | 90 | 0.001 | 0.914 | 0.001 | 4.57 | 6673 | 305.1 |
| 6600 | 0 | 0.01 | 200 | 0.001 | 0.914 | 0.002 | 4.57 | 6673 | 305.1 |
| 6600 | 0 | 28.50 | 0 | 0.213 | 0.579 | 0.196 | 2.89 | 6673 | 193.1 |
| 6600 | 0 | 28.50 | 90 | 0.209 | 0.576 | 0.193 | 2.88 | 6673 | 192.2 |
| 6600 | 0 | 28.50 | 200 | 0.189 | 0.492 | 0.174 | 2.46 | 6673 | 164.3 |
| 6600 | 0 | 63.40 | 0 | 0.067 | 0.090 | 0.018 | 2.00 | 6673 | 133.5 |
| 6600 | 0 | 63.40 | 90 | 0.065 | 0.089 | 0.017 | 2.00 | 6673 | 133.5 |
| 6600 | 0 | 63.40 | 200 | 0.066 | 0.076 | 0.017 | 2.00 | 6673 | 133.5 |
| 6600 | 0 | 90.00 | 0 | 0.391 | 0.414 | 0.001 | 2.07 | 6673 | 138.1 |
| 6600 | 0 | 90.00 | 90 | 0.376 | 0.410 | 0.002 | 2.05 | 6673 | 136.7 |
| 6600 | 0 | 90.00 | 200 | 0.442 | 0.309 | 0.002 | 2.21 | 6673 | 147.6 |
| 6600 | 0 | 98.00 | 0 | 0.312 | 0.465 | 0.023 | 2.33 | 6673 | 155.2 |
| 6600 | 0 | 98.00 | 90 | 0.295 | 0.453 | 0.021 | 2.26 | 6673 | 151.1 |
| 6600 | 0 | 98.00 | 200 | 0.410 | 0.253 | 0.030 | 2.05 | 6673 | 136.7 |
| 6600 | 0 | 179.00 | 0 | 0.001 | 0.914 | 0.010 | 4.57 | 6673 | 304.8 |
| 6600 | 0 | 179.00 | 90 | 0.001 | 0.914 | 0.011 | 4.57 | 6673 | 304.8 |
| 6600 | 0 | 179.00 | 200 | 0.001 | 0.913 | 0.012 | 4.57 | 6673 | 304.8 |
| 6600 | 0.001 | 0.01 | 0 | 0.002 | 0.851 | 0.001 | 4.25 | 6673 | 283.8 |
| 6600 | 0.001 | 0.01 | 90 | 0.001 | 0.912 | 0.002 | 4.56 | 6673 | 304.3 |
| 6600 | 0.001 | 0.01 | 200 | 0.001 | 0.911 | 0.001 | 4.55 | 6673 | 303.9 |
| 6600 | 0.001 | 28.50 | 0 | 0.211 | 0.491 | 0.194 | 2.45 | 6673 | 163.7 |
| 6600 | 0.001 | 28.50 | 90 | 0.214 | 0.396 | 0.196 | 2.00 | 6673 | 133.5 |
| 6600 | 0.001 | 28.50 | 200 | 0.183 | 0.497 | 0.169 | 2.48 | 6673 | 165.8 |
| 6600 | 0.001 | 63.40 | 0 | 0.071 | 0.070 | 0.018 | 2.00 | 6673 | 133.5 |
| 6600 | 0.001 | 63.40 | 90 | 0.071 | 0.085 | 0.018 | 2.00 | 6673 | 133.5 |
| 6600 | 0.001 | 63.40 | 200 | 0.054 | 0.066 | 0.014 | 2.00 | 6673 | 133.5 |
| 6600 | 0.001 | 90.00 | 0 | 0.452 | 0.292 | 0.002 | 2.26 | 6673 | 151.0 |
| 6600 | 0.001 | 90.00 | 90 | 0.450 | 0.457 | 0.002 | 2.29 | 6673 | 152.6 |
| 6600 | 0.001 | 90.00 | 200 | 0.350 | 0.424 | 0.001 | 2.12 | 6673 | 141.6 |
| 6600 | 0.001 | 98.00 | 0 | 0.397 | 0.299 | 0.028 | 2.00 | 6673 | 133.5 |
| 6600 | 0.001 | 98.00 | 90 | 0.391 | 0.504 | 0.028 | 2.52 | 6673 | 168.1 |
| 6600 | 0.001 | 98.00 | 200 | 0.363 | 0.474 | 0.027 | 2.37 | 6673 | 158.1 |
| 6600 | 0.001 | 179.00 | 0 | 0.002 | 0.849 | 0.011 | 4.24 | 6673 | 283.2 |
| 6600 | 0.001 | 179.00 | 90 | 0.002 | 0.891 | 0.010 | 4.45 | 6673 | 297.3 |
| 6600 | 0.001 | 179.00 | 200 | 0.001 | 0.912 | 0.013 | 4.56 | 6673 | 304.2 |
| 7000 | 0 | 0.01 | 0 | 0.001 | 0.812 | 0.002 | 4.06 | 6292 | 255.6 |
| 7000 | 0 | 0.01 | 90 | 0.001 | 0.812 | 0.002 | 4.06 | 6292 | 255.6 |
| 7000 | 0 | 0.01 | 200 | 0.001 | 0.812 | 0.000 | 4.06 | 6292 | 255.6 |
| 7000 | 0 | 28.50 | 0 | 0.145 | 0.303 | 0.134 | 2.00 | 6292 | 125.8 |
| 7000 | 0 | 28.50 | 90 | 0.153 | 0.301 | 0.140 | 2.00 | 6292 | 125.8 |
| 7000 | 0 | 28.50 | 200 | 0.192 | 0.284 | 0.178 | 2.00 | 6292 | 125.8 |
| 7000 | 0 | 63.40 | 0 | 0.054 | 0.072 | 0.014 | 2.00 | 6292 | 125.8 |
| 7000 | 0 | 63.40 | 90 | 0.055 | 0.070 | 0.014 | 2.00 | 6292 | 125.8 |
| 7000 | 0 | 63.40 | 200 | 0.061 | 0.064 | 0.017 | 2.00 | 6292 | 125.8 |
| 7000 | 0 | 90.00 | 0 | 0.371 | 0.508 | 0.002 | 2.54 | 6292 | 159.9 |
| 7000 | 0 | 90.00 | 90 | 0.380 | 0.515 | 0.001 | 2.57 | 6292 | 162.0 |
| 7000 | 0 | 90.00 | 200 | 0.369 | 0.508 | 0.001 | 2.54 | 6292 | 159.7 |
| 7000 | 0 | 98.00 | 0 | 0.358 | 0.266 | 0.027 | 2.00 | 6292 | 125.8 |
| 7000 | 0 | 98.00 | 90 | 0.362 | 0.250 | 0.026 | 2.00 | 6292 | 125.8 |
| 7000 | 0 | 98.00 | 200 | 0.300 | 0.335 | 0.022 | 2.00 | 6292 | 125.8 |
| 7000 | 0 | 179.00 | 0 | 0.001 | 0.811 | 0.011 | 4.06 | 6292 | 255.2 |
| 7000 | 0 | 179.00 | 90 | 0.001 | 0.811 | 0.011 | 4.06 | 6292 | 255.2 |
| 7000 | 0 | 179.00 | 200 | 0.001 | 0.811 | 0.009 | 4.06 | 6292 | 255.3 |
| 7000 | 0.001 | 0.01 | 0 | 0.002 | 0.812 | 0.002 | 4.06 | 6292 | 255.6 |
| 7000 | 0.001 | 0.01 | 90 | 0.001 | 0.800 | 0.000 | 4.00 | 6292 | 251.8 |
| 7000 | 0.001 | 0.01 | 200 | 0.000 | 0.773 | 0.001 | 3.87 | 6292 | 243.2 |
| 7000 | 0.001 | 28.50 | 0 | 0.180 | 0.461 | 0.167 | 2.31 | 6292 | 145.1 |
| 7000 | 0.001 | 28.50 | 90 | 0.176 | 0.276 | 0.161 | 2.00 | 6292 | 125.8 |
| 7000 | 0.001 | 28.50 | 200 | 0.181 | 0.505 | 0.166 | 2.53 | 6292 | 158.9 |
| 7000 | 0.001 | 63.40 | 0 | 0.055 | 0.070 | 0.014 | 2.00 | 6292 | 125.8 |
| 7000 | 0.001 | 63.40 | 90 | 0.053 | 0.077 | 0.014 | 2.00 | 6292 | 125.8 |
| 7000 | 0.001 | 63.40 | 200 | 0.062 | 0.066 | 0.016 | 2.00 | 6292 | 125.8 |
| 7000 | 0.001 | 90.00 | 0 | 0.311 | 0.368 | 0.001 | 2.00 | 6292 | 125.8 |
| 7000 | 0.001 | 90.00 | 90 | 0.295 | 0.444 | 0.001 | 2.22 | 6292 | 139.6 |
| 7000 | 0.001 | 90.00 | 200 | 0.403 | 0.238 | 0.002 | 2.02 | 6292 | 126.8 |
| 7000 | 0.001 | 98.00 | 0 | 0.284 | 0.329 | 0.021 | 2.00 | 6292 | 125.8 |
| 7000 | 0.001 | 98.00 | 90 | 0.298 | 0.341 | 0.022 | 2.00 | 6292 | 125.8 |
| 7000 | 0.001 | 98.00 | 200 | 0.362 | 0.252 | 0.026 | 2.00 | 6292 | 125.8 |
| 7000 | 0.001 | 179.00 | 0 | 0.001 | 0.812 | 0.010 | 4.06 | 6292 | 255.3 |
| 7000 | 0.001 | 179.00 | 90 | 0.002 | 0.790 | 0.012 | 3.95 | 6292 | 248.6 |
| 7000 | 0.001 | 179.00 | 200 | 0.002 | 0.758 | 0.010 | 3.79 | 6292 | 238.5 |
| 7000 | 0.02 | 0.01 | 0 | 0.015 | 0.810 | 0.000 | 4.05 | 6294 | 254.9 |
| 7000 | 0.02 | 0.01 | 90 | 0.015 | 0.802 | 0.001 | 4.01 | 6294 | 252.4 |
| 7000 | 0.02 | 0.01 | 200 | 0.017 | 0.808 | 0.002 | 4.04 | 6294 | 254.2 |
| 7000 | 0.02 | 28.50 | 0 | 0.200 | 0.517 | 0.177 | 2.59 | 6294 | 162.8 |
| 7000 | 0.02 | 28.50 | 90 | 0.193 | 0.277 | 0.178 | 2.00 | 6294 | 125.9 |
| 7000 | 0.02 | 28.50 | 200 | 0.153 | 0.478 | 0.136 | 2.39 | 6294 | 150.5 |
| 7000 | 0.02 | 63.40 | 0 | 0.065 | 0.061 | 0.017 | 2.00 | 6294 | 125.9 |
| 7000 | 0.02 | 63.40 | 90 | 0.065 | 0.081 | 0.017 | 2.00 | 6294 | 125.9 |
| 7000 | 0.02 | 63.40 | 200 | 0.052 | 0.071 | 0.012 | 2.00 | 6294 | 125.9 |
| 7000 | 0.02 | 90.00 | 0 | 0.402 | 0.277 | 0.001 | 2.01 | 6294 | 126.6 |
| 7000 | 0.02 | 90.00 | 90 | 0.400 | 0.508 | 0.002 | 2.54 | 6294 | 159.8 |
| 7000 | 0.02 | 90.00 | 200 | 0.365 | 0.328 | 0.002 | 2.00 | 6294 | 125.9 |
| 7000 | 0.02 | 98.00 | 0 | 0.346 | 0.267 | 0.024 | 2.00 | 6294 | 125.9 |
| 7000 | 0.02 | 98.00 | 90 | 0.339 | 0.413 | 0.023 | 2.06 | 6294 | 129.9 |
| 7000 | 0.02 | 98.00 | 200 | 0.353 | 0.235 | 0.025 | 2.00 | 6294 | 125.9 |
| 7000 | 0.02 | 179.00 | 0 | 0.016 | 0.766 | 0.009 | 3.83 | 6294 | 241.1 |
| 7000 | 0.02 | 179.00 | 90 | 0.015 | 0.757 | 0.009 | 3.78 | 6294 | 238.1 |
| 7000 | 0.02 | 179.00 | 200 | 0.014 | 0.764 | 0.011 | 3.82 | 6294 | 240.5 |
| 7500 | 0 | 0.01 | 0 | 0.001 | 0.707 | 0.002 | 3.54 | 5872 | 207.7 |
| 7500 | 0 | 0.01 | 90 | 0.001 | 0.707 | 0.003 | 3.54 | 5872 | 207.7 |
| 7500 | 0 | 0.01 | 200 | 0.001 | 0.707 | 0.002 | 3.54 | 5872 | 207.7 |
| 7500 | 0 | 28.50 | 0 | 0.144 | 0.429 | 0.132 | 2.14 | 5872 | 126.0 |
| 7500 | 0 | 28.50 | 90 | 0.149 | 0.433 | 0.136 | 2.17 | 5872 | 127.3 |
| 7500 | 0 | 28.50 | 200 | 0.163 | 0.446 | 0.151 | 2.23 | 5872 | 130.9 |
| 7500 | 0 | 63.40 | 0 | 0.051 | 0.068 | 0.013 | 2.00 | 5872 | 117.4 |
| 7500 | 0 | 63.40 | 90 | 0.052 | 0.069 | 0.014 | 2.00 | 5872 | 117.4 |
| 7500 | 0 | 63.40 | 200 | 0.051 | 0.069 | 0.014 | 2.00 | 5872 | 117.4 |
| 7500 | 0 | 90.00 | 0 | 0.344 | 0.262 | 0.002 | 2.00 | 5872 | 117.4 |
| 7500 | 0 | 90.00 | 90 | 0.348 | 0.245 | 0.003 | 2.00 | 5872 | 117.4 |
| 7500 | 0 | 90.00 | 200 | 0.292 | 0.319 | 0.001 | 2.00 | 5872 | 117.4 |
| 7500 | 0 | 98.00 | 0 | 0.317 | 0.417 | 0.023 | 2.08 | 5872 | 122.3 |
| 7500 | 0 | 98.00 | 90 | 0.317 | 0.417 | 0.023 | 2.08 | 5872 | 122.4 |
| 7500 | 0 | 98.00 | 200 | 0.229 | 0.352 | 0.018 | 2.00 | 5872 | 117.4 |
| 7500 | 0 | 179.00 | 0 | 0.001 | 0.707 | 0.010 | 3.53 | 5872 | 207.5 |
| 7500 | 0 | 179.00 | 90 | 0.001 | 0.707 | 0.009 | 3.53 | 5872 | 207.5 |
| 7500 | 0 | 179.00 | 200 | 0.001 | 0.707 | 0.008 | 3.53 | 5872 | 207.5 |
| 7500 | 0.001 | 0.01 | 0 | 0.001 | 0.701 | 0.003 | 3.50 | 5872 | 205.8 |
| 7500 | 0.001 | 0.01 | 90 | 0.000 | 0.705 | 0.002 | 3.52 | 5872 | 207.0 |
| 7500 | 0.001 | 0.01 | 200 | 0.001 | 0.707 | 0.000 | 3.54 | 5872 | 207.7 |
| 7500 | 0.001 | 28.50 | 0 | 0.144 | 0.427 | 0.134 | 2.13 | 5872 | 125.4 |
| 7500 | 0.001 | 28.50 | 90 | 0.139 | 0.336 | 0.128 | 2.00 | 5872 | 117.4 |
| 7500 | 0.001 | 28.50 | 200 | 0.165 | 0.401 | 0.152 | 2.00 | 5872 | 117.7 |
| 7500 | 0.001 | 63.40 | 0 | 0.043 | 0.062 | 0.011 | 2.00 | 5872 | 117.4 |
| 7500 | 0.001 | 63.40 | 90 | 0.040 | 0.066 | 0.011 | 2.00 | 5872 | 117.4 |
| 7500 | 0.001 | 63.40 | 200 | 0.055 | 0.051 | 0.014 | 2.00 | 5872 | 117.4 |
| 7500 | 0.001 | 90.00 | 0 | 0.271 | 0.298 | 0.003 | 2.00 | 5872 | 117.4 |
| 7500 | 0.001 | 90.00 | 90 | 0.284 | 0.410 | 0.001 | 2.05 | 5872 | 120.3 |
| 7500 | 0.001 | 90.00 | 200 | 0.349 | 0.216 | 0.001 | 2.00 | 5872 | 117.4 |
| 7500 | 0.001 | 98.00 | 0 | 0.276 | 0.386 | 0.020 | 2.00 | 5872 | 117.4 |
| 7500 | 0.001 | 98.00 | 90 | 0.286 | 0.266 | 0.022 | 2.00 | 5872 | 117.4 |
| 7500 | 0.001 | 98.00 | 200 | 0.303 | 0.256 | 0.022 | 2.00 | 5872 | 117.4 |
| 7500 | 0.001 | 179.00 | 0 | 0.001 | 0.680 | 0.009 | 3.40 | 5872 | 199.7 |
| 7500 | 0.001 | 179.00 | 90 | 0.001 | 0.662 | 0.011 | 3.31 | 5872 | 194.5 |
| 7500 | 0.001 | 179.00 | 200 | 0.001 | 0.686 | 0.009 | 3.43 | 5872 | 201.5 |
| 7500 | 0.02 | 0.01 | 0 | 0.014 | 0.704 | 0.002 | 3.52 | 5875 | 206.9 |
| 7500 | 0.02 | 0.01 | 90 | 0.015 | 0.707 | 0.000 | 3.53 | 5875 | 207.7 |
| 7500 | 0.02 | 0.01 | 200 | 0.015 | 0.708 | 0.002 | 3.54 | 5875 | 208.0 |
| 7500 | 0.02 | 28.50 | 0 | 0.174 | 0.449 | 0.155 | 2.25 | 5875 | 132.0 |
| 7500 | 0.02 | 28.50 | 90 | 0.167 | 0.243 | 0.156 | 2.00 | 5875 | 117.5 |
| 7500 | 0.02 | 28.50 | 200 | 0.135 | 0.395 | 0.126 | 2.00 | 5875 | 117.5 |
| 7500 | 0.02 | 63.40 | 0 | 0.056 | 0.057 | 0.014 | 2.00 | 5875 | 117.5 |
| 7500 | 0.02 | 63.40 | 90 | 0.055 | 0.066 | 0.015 | 2.00 | 5875 | 117.5 |
| 7500 | 0.02 | 63.40 | 200 | 0.050 | 0.056 | 0.013 | 2.00 | 5875 | 117.5 |
| 7500 | 0.02 | 90.00 | 0 | 0.333 | 0.243 | 0.001 | 2.00 | 5875 | 117.5 |
| 7500 | 0.02 | 90.00 | 90 | 0.328 | 0.419 | 0.001 | 2.09 | 5875 | 123.0 |
| 7500 | 0.02 | 90.00 | 200 | 0.338 | 0.279 | 0.002 | 2.00 | 5875 | 117.5 |
| 7500 | 0.02 | 98.00 | 0 | 0.274 | 0.225 | 0.019 | 2.00 | 5875 | 117.5 |
| 7500 | 0.02 | 98.00 | 90 | 0.265 | 0.324 | 0.020 | 2.00 | 5875 | 117.5 |
| 7500 | 0.02 | 98.00 | 200 | 0.324 | 0.186 | 0.023 | 2.00 | 5875 | 117.5 |
| 7500 | 0.02 | 179.00 | 0 | 0.013 | 0.670 | 0.008 | 3.35 | 5875 | 196.8 |
| 7500 | 0.02 | 179.00 | 90 | 0.012 | 0.657 | 0.009 | 3.29 | 5875 | 193.1 |
| 7500 | 0.02 | 179.00 | 200 | 0.014 | 0.658 | 0.010 | 3.29 | 5875 | 193.2 |
| 7500 | 0.1 | 0.01 | 0 | 0.071 | 0.700 | 0.000 | 3.50 | 5932 | 207.5 |
| 7500 | 0.1 | 0.01 | 90 | 0.071 | 0.709 | 0.002 | 3.55 | 5932 | 210.3 |
| 7500 | 0.1 | 0.01 | 200 | 0.070 | 0.711 | 0.003 | 3.56 | 5932 | 211.0 |
| 7500 | 0.1 | 28.50 | 0 | 0.195 | 0.441 | 0.152 | 2.20 | 5932 | 130.7 |
| 7500 | 0.1 | 28.50 | 90 | 0.168 | 0.244 | 0.154 | 2.00 | 5932 | 118.6 |
| 7500 | 0.1 | 28.50 | 200 | 0.199 | 0.444 | 0.153 | 2.22 | 5932 | 131.7 |
| 7500 | 0.1 | 63.40 | 0 | 0.062 | 0.057 | 0.014 | 2.00 | 5932 | 118.6 |
| 7500 | 0.1 | 63.40 | 90 | 0.065 | 0.071 | 0.015 | 2.00 | 5932 | 118.6 |
| 7500 | 0.1 | 63.40 | 200 | 0.058 | 0.061 | 0.014 | 2.00 | 5932 | 118.6 |
| 7500 | 0.1 | 90.00 | 0 | 0.376 | 0.219 | 0.001 | 2.00 | 5932 | 118.6 |
| 7500 | 0.1 | 90.00 | 90 | 0.395 | 0.479 | 0.002 | 2.39 | 5932 | 142.0 |
| 7500 | 0.1 | 90.00 | 200 | 0.329 | 0.299 | 0.003 | 2.00 | 5932 | 118.6 |
| 7500 | 0.1 | 98.00 | 0 | 0.345 | 0.207 | 0.023 | 2.00 | 5932 | 118.6 |
| 7500 | 0.1 | 98.00 | 90 | 0.364 | 0.423 | 0.023 | 2.12 | 5932 | 125.6 |
| 7500 | 0.1 | 98.00 | 200 | 0.306 | 0.258 | 0.020 | 2.00 | 5932 | 118.6 |
| 7500 | 0.1 | 179.00 | 0 | 0.073 | 0.725 | 0.009 | 3.62 | 5932 | 214.9 |
| 7500 | 0.1 | 179.00 | 90 | 0.073 | 0.719 | 0.010 | 3.59 | 5932 | 213.1 |
| 7500 | 0.1 | 179.00 | 200 | 0.072 | 0.711 | 0.009 | 3.55 | 5932 | 210.9 |
| 8000 | 0 | 0.01 | 0 | 0.001 | 0.621 | 0.002 | 3.11 | 5505 | 171.0 |
| 8000 | 0 | 0.01 | 90 | 0.001 | 0.621 | 0.003 | 3.11 | 5505 | 171.0 |
| 8000 | 0 | 0.01 | 200 | 0.001 | 0.621 | 0.003 | 3.11 | 5505 | 171.0 |
| 8000 | 0 | 28.50 | 0 | 0.113 | 0.245 | 0.104 | 2.00 | 5505 | 110.1 |
| 8000 | 0 | 28.50 | 90 | 0.107 | 0.247 | 0.098 | 2.00 | 5505 | 110.1 |
| 8000 | 0 | 28.50 | 200 | 0.148 | 0.265 | 0.137 | 2.00 | 5505 | 110.1 |
| 8000 | 0 | 63.40 | 0 | 0.037 | 0.051 | 0.012 | 2.00 | 5505 | 110.1 |
| 8000 | 0 | 63.40 | 90 | 0.039 | 0.050 | 0.010 | 2.00 | 5505 | 110.1 |
| 8000 | 0 | 63.40 | 200 | 0.048 | 0.046 | 0.012 | 2.00 | 5505 | 110.1 |
| 8000 | 0 | 90.00 | 0 | 0.267 | 0.297 | 0.003 | 2.00 | 5505 | 110.1 |
| 8000 | 0 | 90.00 | 90 | 0.276 | 0.285 | 0.003 | 2.00 | 5505 | 110.1 |
| 8000 | 0 | 90.00 | 200 | 0.296 | 0.248 | 0.002 | 2.00 | 5505 | 110.1 |
| 8000 | 0 | 98.00 | 0 | 0.263 | 0.223 | 0.019 | 2.00 | 5505 | 110.1 |
| 8000 | 0 | 98.00 | 90 | 0.268 | 0.208 | 0.021 | 2.00 | 5505 | 110.1 |
| 8000 | 0 | 98.00 | 200 | 0.250 | 0.257 | 0.018 | 2.00 | 5505 | 110.1 |
| 8000 | 0 | 179.00 | 0 | 0.001 | 0.621 | 0.010 | 3.10 | 5505 | 170.9 |
| 8000 | 0 | 179.00 | 90 | 0.001 | 0.621 | 0.008 | 3.10 | 5505 | 170.9 |
| 8000 | 0 | 179.00 | 200 | 0.001 | 0.621 | 0.007 | 3.10 | 5505 | 170.9 |
| 8000 | 0.001 | 0.01 | 0 | 0.001 | 0.576 | 0.003 | 2.88 | 5505 | 158.7 |
| 8000 | 0.001 | 0.01 | 90 | 0.001 | 0.578 | 0.003 | 2.89 | 5505 | 159.2 |
| 8000 | 0.001 | 0.01 | 200 | 0.001 | 0.588 | 0.001 | 2.94 | 5505 | 161.8 |
| 8000 | 0.001 | 28.50 | 0 | 0.144 | 0.299 | 0.132 | 2.00 | 5505 | 110.1 |
| 8000 | 0.001 | 28.50 | 90 | 0.141 | 0.272 | 0.132 | 2.00 | 5505 | 110.1 |
| 8000 | 0.001 | 28.50 | 200 | 0.130 | 0.356 | 0.119 | 2.00 | 5505 | 110.1 |
| 8000 | 0.001 | 63.40 | 0 | 0.045 | 0.053 | 0.012 | 2.00 | 5505 | 110.1 |
| 8000 | 0.001 | 63.40 | 90 | 0.044 | 0.040 | 0.012 | 2.00 | 5505 | 110.1 |
| 8000 | 0.001 | 63.40 | 200 | 0.046 | 0.048 | 0.012 | 2.00 | 5505 | 110.1 |
| 8000 | 0.001 | 90.00 | 0 | 0.259 | 0.246 | 0.003 | 2.00 | 5505 | 110.1 |
| 8000 | 0.001 | 90.00 | 90 | 0.249 | 0.337 | 0.002 | 2.00 | 5505 | 110.1 |
| 8000 | 0.001 | 90.00 | 200 | 0.305 | 0.265 | 0.001 | 2.00 | 5505 | 110.1 |
| 8000 | 0.001 | 98.00 | 0 | 0.206 | 0.306 | 0.015 | 2.00 | 5505 | 110.1 |
| 8000 | 0.001 | 98.00 | 90 | 0.204 | 0.178 | 0.017 | 2.00 | 5505 | 110.1 |
| 8000 | 0.001 | 98.00 | 200 | 0.279 | 0.326 | 0.020 | 2.00 | 5505 | 110.1 |
| 8000 | 0.001 | 179.00 | 0 | 0.000 | 0.596 | 0.007 | 2.98 | 5505 | 164.0 |
| 8000 | 0.001 | 179.00 | 90 | 0.001 | 0.613 | 0.009 | 3.06 | 5505 | 168.7 |
| 8000 | 0.001 | 179.00 | 200 | 0.001 | 0.616 | 0.009 | 3.08 | 5505 | 169.5 |
| 8000 | 0.02 | 0.01 | 0 | 0.012 | 0.615 | 0.003 | 3.07 | 5507 | 169.2 |
| 8000 | 0.02 | 0.01 | 90 | 0.012 | 0.611 | 0.000 | 3.06 | 5507 | 168.3 |
| 8000 | 0.02 | 0.01 | 200 | 0.012 | 0.610 | 0.002 | 3.05 | 5507 | 168.0 |
| 8000 | 0.02 | 28.50 | 0 | 0.151 | 0.390 | 0.133 | 2.00 | 5507 | 110.1 |
| 8000 | 0.02 | 28.50 | 90 | 0.147 | 0.214 | 0.137 | 2.00 | 5507 | 110.1 |
| 8000 | 0.02 | 28.50 | 200 | 0.130 | 0.376 | 0.114 | 2.00 | 5507 | 110.1 |
| 8000 | 0.02 | 63.40 | 0 | 0.050 | 0.046 | 0.013 | 2.00 | 5507 | 110.1 |
| 8000 | 0.02 | 63.40 | 90 | 0.050 | 0.062 | 0.015 | 2.00 | 5507 | 110.1 |
| 8000 | 0.02 | 63.40 | 200 | 0.038 | 0.055 | 0.011 | 2.00 | 5507 | 110.1 |
| 8000 | 0.02 | 90.00 | 0 | 0.314 | 0.199 | 0.002 | 2.00 | 5507 | 110.1 |
| 8000 | 0.02 | 90.00 | 90 | 0.315 | 0.407 | 0.001 | 2.04 | 5507 | 112.1 |
| 8000 | 0.02 | 90.00 | 200 | 0.258 | 0.276 | 0.003 | 2.00 | 5507 | 110.1 |
| 8000 | 0.02 | 98.00 | 0 | 0.275 | 0.200 | 0.020 | 2.00 | 5507 | 110.1 |
| 8000 | 0.02 | 98.00 | 90 | 0.273 | 0.345 | 0.020 | 2.00 | 5507 | 110.1 |
| 8000 | 0.02 | 98.00 | 200 | 0.259 | 0.212 | 0.018 | 2.00 | 5507 | 110.1 |
| 8000 | 0.02 | 179.00 | 0 | 0.013 | 0.605 | 0.008 | 3.02 | 5507 | 166.6 |
| 8000 | 0.02 | 179.00 | 90 | 0.012 | 0.589 | 0.009 | 2.94 | 5507 | 162.1 |
| 8000 | 0.02 | 179.00 | 200 | 0.011 | 0.589 | 0.010 | 2.94 | 5507 | 162.1 |
| 8000 | 0.1 | 0.01 | 0 | 0.061 | 0.607 | 0.000 | 3.03 | 5561 | 168.7 |
| 8000 | 0.1 | 0.01 | 90 | 0.060 | 0.598 | 0.002 | 2.99 | 5561 | 166.2 |
| 8000 | 0.1 | 0.01 | 200 | 0.060 | 0.596 | 0.003 | 2.98 | 5561 | 165.6 |
| 8000 | 0.1 | 28.50 | 0 | 0.146 | 0.348 | 0.123 | 2.00 | 5561 | 111.2 |
| 8000 | 0.1 | 28.50 | 90 | 0.144 | 0.201 | 0.126 | 2.00 | 5561 | 111.2 |
| 8000 | 0.1 | 28.50 | 200 | 0.179 | 0.395 | 0.138 | 2.00 | 5561 | 111.2 |
| 8000 | 0.1 | 63.40 | 0 | 0.050 | 0.048 | 0.014 | 2.00 | 5561 | 111.2 |
| 8000 | 0.1 | 63.40 | 90 | 0.054 | 0.053 | 0.011 | 2.00 | 5561 | 111.2 |
| 8000 | 0.1 | 63.40 | 200 | 0.053 | 0.055 | 0.014 | 2.00 | 5561 | 111.2 |
| 8000 | 0.1 | 90.00 | 0 | 0.327 | 0.211 | 0.001 | 2.00 | 5561 | 111.2 |
| 8000 | 0.1 | 90.00 | 90 | 0.348 | 0.399 | 0.003 | 2.00 | 5561 | 111.2 |
| 8000 | 0.1 | 90.00 | 200 | 0.318 | 0.265 | 0.003 | 2.00 | 5561 | 111.2 |
| 8000 | 0.1 | 98.00 | 0 | 0.303 | 0.186 | 0.021 | 2.00 | 5561 | 111.2 |
| 8000 | 0.1 | 98.00 | 90 | 0.319 | 0.377 | 0.020 | 2.00 | 5561 | 111.2 |
| 8000 | 0.1 | 98.00 | 200 | 0.271 | 0.254 | 0.019 | 2.00 | 5561 | 111.2 |
| 8000 | 0.1 | 179.00 | 0 | 0.064 | 0.645 | 0.011 | 3.22 | 5561 | 179.2 |
| 8000 | 0.1 | 179.00 | 90 | 0.064 | 0.644 | 0.008 | 3.22 | 5561 | 179.0 |
| 8000 | 0.1 | 179.00 | 200 | 0.065 | 0.643 | 0.008 | 3.22 | 5561 | 178.8 |
| 26560 | 0 | 0.01 | 0 | 0.000 | 0.056 | 0.122 | 2.00 | 1658 | 33.2 |
| 26560 | 0 | 0.01 | 90 | 0.000 | 0.056 | 0.206 | 2.00 | 1658 | 33.2 |
| 26560 | 0 | 0.01 | 200 | 0.000 | 0.056 | 0.182 | 2.00 | 1658 | 33.2 |
| 26560 | 0 | 28.50 | 0 | 0.012 | 0.021 | 0.071 | 2.00 | 1658 | 33.2 |
| 26560 | 0 | 28.50 | 90 | 0.012 | 0.021 | 0.098 | 2.00 | 1658 | 33.2 |
| 26560 | 0 | 28.50 | 200 | 0.013 | 0.020 | 0.188 | 2.00 | 1658 | 33.2 |
| 26560 | 0 | 63.40 | 0 | 0.004 | 0.005 | 0.199 | 2.00 | 1658 | 33.2 |
| 26560 | 0 | 63.40 | 90 | 0.004 | 0.005 | 0.096 | 2.00 | 1658 | 33.2 |
| 26560 | 0 | 63.40 | 200 | 0.004 | 0.004 | 0.055 | 2.00 | 1658 | 33.2 |
| 26560 | 0 | 90.00 | 0 | 0.021 | 0.031 | 0.179 | 2.00 | 1658 | 33.2 |
| 26560 | 0 | 90.00 | 90 | 0.020 | 0.032 | 0.208 | 2.00 | 1658 | 33.2 |
| 26560 | 0 | 90.00 | 200 | 0.028 | 0.037 | 0.128 | 2.00 | 1658 | 33.2 |
| 26560 | 0 | 98.00 | 0 | 0.020 | 0.026 | 0.018 | 2.00 | 1658 | 33.2 |
| 26560 | 0 | 98.00 | 90 | 0.021 | 0.025 | 0.157 | 2.00 | 1658 | 33.2 |
| 26560 | 0 | 98.00 | 200 | 0.025 | 0.019 | 0.211 | 2.00 | 1658 | 33.2 |
| 26560 | 0 | 179.00 | 0 | 0.000 | 0.056 | 0.156 | 2.00 | 1658 | 33.2 |
| 26560 | 0 | 179.00 | 90 | 0.000 | 0.056 | 0.017 | 2.00 | 1658 | 33.2 |
| 26560 | 0 | 179.00 | 200 | 0.000 | 0.056 | 0.129 | 2.00 | 1658 | 33.2 |
| 26560 | 0.001 | 0.01 | 0 | 0.000 | 0.056 | 0.208 | 2.00 | 1658 | 33.2 |
| 26560 | 0.001 | 0.01 | 90 | 0.000 | 0.055 | 0.178 | 2.00 | 1658 | 33.2 |
| 26560 | 0.001 | 0.01 | 200 | 0.000 | 0.056 | 0.054 | 2.00 | 1658 | 33.2 |
| 26560 | 0.001 | 28.50 | 0 | 0.013 | 0.036 | 0.091 | 2.00 | 1658 | 33.2 |
| 26560 | 0.001 | 28.50 | 90 | 0.013 | 0.019 | 0.205 | 2.00 | 1658 | 33.2 |
| 26560 | 0.001 | 28.50 | 200 | 0.010 | 0.033 | 0.195 | 2.00 | 1658 | 33.2 |
| 26560 | 0.001 | 63.40 | 0 | 0.004 | 0.004 | 0.090 | 2.00 | 1658 | 33.2 |
| 26560 | 0.001 | 63.40 | 90 | 0.004 | 0.006 | 0.064 | 2.00 | 1658 | 33.2 |
| 26560 | 0.001 | 63.40 | 200 | 0.004 | 0.005 | 0.183 | 2.00 | 1658 | 33.2 |
| 26560 | 0.001 | 90.00 | 0 | 0.027 | 0.018 | 0.206 | 2.00 | 1658 | 33.2 |
| 26560 | 0.001 | 90.00 | 90 | 0.026 | 0.035 | 0.121 | 2.00 | 1658 | 33.2 |
| 26560 | 0.001 | 90.00 | 200 | 0.025 | 0.025 | 0.028 | 2.00 | 1658 | 33.2 |
| 26560 | 0.001 | 98.00 | 0 | 0.023 | 0.018 | 0.162 | 2.00 | 1658 | 33.2 |
| 26560 | 0.001 | 98.00 | 90 | 0.022 | 0.029 | 0.211 | 2.00 | 1658 | 33.2 |
| 26560 | 0.001 | 98.00 | 200 | 0.024 | 0.018 | 0.150 | 2.00 | 1658 | 33.2 |
| 26560 | 0.001 | 179.00 | 0 | 0.000 | 0.052 | 0.009 | 2.00 | 1658 | 33.2 |
| 26560 | 0.001 | 179.00 | 90 | 0.000 | 0.052 | 0.136 | 2.00 | 1658 | 33.2 |
| 26560 | 0.001 | 179.00 | 200 | 0.000 | 0.054 | 0.210 | 2.00 | 1658 | 33.2 |
| 26560 | 0.02 | 0.01 | 0 | 0.001 | 0.053 | 0.173 | 2.00 | 1659 | 33.2 |
| 26560 | 0.02 | 0.01 | 90 | 0.001 | 0.053 | 0.046 | 2.00 | 1659 | 33.2 |
| 26560 | 0.02 | 0.01 | 200 | 0.001 | 0.054 | 0.106 | 2.00 | 1659 | 33.2 |
| 26560 | 0.02 | 28.50 | 0 | 0.012 | 0.033 | 0.203 | 2.00 | 1659 | 33.2 |
| 26560 | 0.02 | 28.50 | 90 | 0.012 | 0.018 | 0.189 | 2.00 | 1659 | 33.2 |
| 26560 | 0.02 | 28.50 | 200 | 0.014 | 0.035 | 0.089 | 2.00 | 1659 | 33.2 |
| 26560 | 0.02 | 63.40 | 0 | 0.004 | 0.005 | 0.072 | 2.00 | 1659 | 33.2 |
| 26560 | 0.02 | 63.40 | 90 | 0.004 | 0.005 | 0.187 | 2.00 | 1659 | 33.2 |
| 26560 | 0.02 | 63.40 | 200 | 0.004 | 0.005 | 0.205 | 2.00 | 1659 | 33.2 |
| 26560 | 0.02 | 90.00 | 0 | 0.028 | 0.019 | 0.114 | 2.00 | 1659 | 33.2 |
| 26560 | 0.02 | 90.00 | 90 | 0.029 | 0.037 | 0.036 | 2.00 | 1659 | 33.2 |
| 26560 | 0.02 | 90.00 | 200 | 0.024 | 0.025 | 0.167 | 2.00 | 1659 | 33.2 |
| 26560 | 0.02 | 98.00 | 0 | 0.026 | 0.015 | 0.211 | 2.00 | 1659 | 33.2 |
| 26560 | 0.02 | 98.00 | 90 | 0.026 | 0.034 | 0.142 | 2.00 | 1659 | 33.2 |
| 26560 | 0.02 | 98.00 | 200 | 0.020 | 0.023 | 0.004 | 2.00 | 1659 | 33.2 |
| 26560 | 0.02 | 179.00 | 0 | 0.001 | 0.056 | 0.143 | 2.00 | 1659 | 33.2 |
| 26560 | 0.02 | 179.00 | 90 | 0.001 | 0.056 | 0.210 | 2.00 | 1659 | 33.2 |
| 26560 | 0.02 | 179.00 | 200 | 0.001 | 0.056 | 0.168 | 2.00 | 1659 | 33.2 |
| 26560 | 0.1 | 0.01 | 0 | 0.006 | 0.057 | 0.037 | 2.00 | 1675 | 33.5 |
| 26560 | 0.1 | 0.01 | 90 | 0.006 | 0.057 | 0.112 | 2.00 | 1675 | 33.5 |
| 26560 | 0.1 | 0.01 | 200 | 0.006 | 0.056 | 0.202 | 2.00 | 1675 | 33.5 |
| 26560 | 0.1 | 28.50 | 0 | 0.014 | 0.033 | 0.194 | 2.00 | 1675 | 33.5 |
| 26560 | 0.1 | 28.50 | 90 | 0.013 | 0.018 | 0.062 | 2.00 | 1675 | 33.5 |
| 26560 | 0.1 | 28.50 | 200 | 0.015 | 0.033 | 0.070 | 2.00 | 1675 | 33.5 |
| 26560 | 0.1 | 63.40 | 0 | 0.004 | 0.004 | 0.190 | 2.00 | 1675 | 33.5 |
| 26560 | 0.1 | 63.40 | 90 | 0.004 | 0.003 | 0.199 | 2.00 | 1675 | 33.5 |
| 26560 | 0.1 | 63.40 | 200 | 0.005 | 0.004 | 0.106 | 2.00 | 1675 | 33.5 |
| 26560 | 0.1 | 90.00 | 0 | 0.026 | 0.018 | 0.044 | 2.00 | 1675 | 33.5 |
| 26560 | 0.1 | 90.00 | 90 | 0.028 | 0.031 | 0.171 | 2.00 | 1675 | 33.5 |
| 26560 | 0.1 | 90.00 | 200 | 0.030 | 0.022 | 0.207 | 2.00 | 1675 | 33.5 |
| 26560 | 0.1 | 98.00 | 0 | 0.026 | 0.017 | 0.136 | 2.00 | 1675 | 33.5 |
| 26560 | 0.1 | 98.00 | 90 | 0.028 | 0.031 | 0.010 | 2.00 | 1675 | 33.5 |
| 26560 | 0.1 | 98.00 | 200 | 0.027 | 0.021 | 0.146 | 2.00 | 1675 | 33.5 |
| 26560 | 0.1 | 179.00 | 0 | 0.006 | 0.058 | 0.209 | 2.00 | 1675 | 33.5 |
| 26560 | 0.1 | 179.00 | 90 | 0.006 | 0.058 | 0.160 | 2.00 | 1675 | 33.5 |
| 26560 | 0.1 | 179.00 | 200 | 0.006 | 0.058 | 0.028 | 2.00 | 1675 | 33.5 |
| 26560 | 0.3 | 0.01 | 0 | 0.024 | 0.079 | 0.109 | 2.00 | 1822 | 36.4 |
| 26560 | 0.3 | 0.01 | 90 | 0.024 | 0.079 | 0.187 | 2.00 | 1822 | 36.4 |
| 26560 | 0.3 | 0.01 | 200 | 0.024 | 0.079 | 0.167 | 2.00 | 1822 | 36.4 |
| 26560 | 0.3 | 28.50 | 0 | 0.029 | 0.050 | 0.072 | 2.00 | 1822 | 36.4 |
| 26560 | 0.3 | 28.50 | 90 | 0.018 | 0.022 | 0.088 | 2.00 | 1822 | 36.4 |
| 26560 | 0.3 | 28.50 | 200 | 0.022 | 0.044 | 0.181 | 2.00 | 1822 | 36.4 |
| 26560 | 0.3 | 63.40 | 0 | 0.008 | 0.007 | 0.181 | 2.00 | 1822 | 36.4 |
| 26560 | 0.3 | 63.40 | 90 | 0.009 | 0.007 | 0.089 | 2.00 | 1822 | 36.4 |
| 26560 | 0.3 | 63.40 | 200 | 0.004 | 0.007 | 0.048 | 2.00 | 1822 | 36.4 |
| 26560 | 0.3 | 90.00 | 0 | 0.036 | 0.025 | 0.161 | 2.00 | 1822 | 36.4 |
| 26560 | 0.3 | 90.00 | 90 | 0.040 | 0.035 | 0.190 | 2.00 | 1822 | 36.4 |
| 26560 | 0.3 | 90.00 | 200 | 0.025 | 0.026 | 0.118 | 2.00 | 1822 | 36.4 |
| 26560 | 0.3 | 98.00 | 0 | 0.024 | 0.021 | 0.014 | 2.00 | 1822 | 36.4 |
| 26560 | 0.3 | 98.00 | 90 | 0.026 | 0.023 | 0.141 | 2.00 | 1822 | 36.4 |
| 26560 | 0.3 | 98.00 | 200 | 0.032 | 0.030 | 0.193 | 2.00 | 1822 | 36.4 |
| 26560 | 0.3 | 179.00 | 0 | 0.020 | 0.068 | 0.143 | 2.00 | 1822 | 36.4 |
| 26560 | 0.3 | 179.00 | 90 | 0.020 | 0.070 | 0.018 | 2.00 | 1822 | 36.4 |
| 26560 | 0.3 | 179.00 | 200 | 0.021 | 0.071 | 0.116 | 2.00 | 1822 | 36.4 |
| 26560 | 0.7 | 0.01 | 0 | 0.104 | 0.357 | 0.106 | 2.00 | 3251 | 65.0 |
| 26560 | 0.7 | 0.01 | 90 | 0.127 | 0.373 | 0.091 | 2.00 | 3251 | 65.0 |
| 26560 | 0.7 | 0.01 | 200 | 0.154 | 0.390 | 0.029 | 2.00 | 3251 | 65.0 |
| 26560 | 0.7 | 28.50 | 0 | 0.038 | 0.220 | 0.061 | 2.00 | 3251 | 65.0 |
| 26560 | 0.7 | 28.50 | 90 | 0.146 | 0.197 | 0.090 | 2.00 | 3251 | 65.0 |
| 26560 | 0.7 | 28.50 | 200 | 0.190 | 0.248 | 0.185 | 2.00 | 3251 | 65.0 |
| 26560 | 0.7 | 63.40 | 0 | 0.008 | 0.069 | 0.047 | 2.00 | 3251 | 65.0 |
| 26560 | 0.7 | 63.40 | 90 | 0.057 | 0.029 | 0.031 | 2.00 | 3251 | 65.0 |
| 26560 | 0.7 | 63.40 | 200 | 0.082 | 0.032 | 0.099 | 2.00 | 3251 | 65.0 |
| 26560 | 0.7 | 90.00 | 0 | 0.334 | 0.038 | 0.105 | 2.00 | 3251 | 65.0 |
| 26560 | 0.7 | 90.00 | 90 | 0.440 | 0.232 | 0.063 | 2.20 | 3251 | 71.5 |
| 26560 | 0.7 | 90.00 | 200 | 0.104 | 0.138 | 0.013 | 2.00 | 3251 | 65.0 |
| 26560 | 0.7 | 98.00 | 0 | 0.037 | 0.091 | 0.083 | 2.00 | 3251 | 65.0 |
| 26560 | 0.7 | 98.00 | 90 | 0.067 | 0.096 | 0.106 | 2.00 | 3251 | 65.0 |
| 26560 | 0.7 | 98.00 | 200 | 0.252 | 0.142 | 0.071 | 2.00 | 3251 | 65.0 |
| 26560 | 0.7 | 179.00 | 0 | 0.205 | 0.419 | 0.005 | 2.10 | 3251 | 68.2 |
| 26560 | 0.7 | 179.00 | 90 | 0.166 | 0.397 | 0.068 | 2.00 | 3251 | 65.0 |
| 26560 | 0.7 | 179.00 | 200 | 0.135 | 0.378 | 0.108 | 2.00 | 3251 | 65.0 |

## 5. P3 as first written was ill-posed, and P5 at risk: the field's terms beyond J2 (measurements behind the rulings)

**P3.** The design converts with one first-order J2 theory (§3.2), while P3's reference run carries the field to degree and order 20. What that field does to the osculating semi-major axis beyond J2 no J2 theory can remove. Measured with the core alone, from each orbit's Kepler state at the eight instants k T / 8:

| Orbit | spread of a(degree 20 × 20) − a(J2 alone) | of a(zonal to degree 20) − a(J2 alone) | numerical average under J2 alone (an epoch-free conversion): a; eccentricity vector |
|---|---|---|---|
| 400 km, 0.5° | 279.4 m | 0.6 m | 278.7 m; 5.1e-5 |
| 400 km, 28.5° | 176.4 m | 29.7 m | 184.5 m; 2.9e-5 |
| 400 km, 51.6° | 157.5 m | 27.2 m | 166.4 m; 1.7e-5 |
| 400 km, 98° | 109.3 m | 62.8 m | 106.9 m; 3.1e-5 |
| 300 km, 51.6° | 159.4 m | 28.4 m | 168.8 m; 1.8e-5 |
| 550 km, 51.6° | 154.3 m | 25.6 m | 162.7 m; 1.6e-5 |
| e 0.02, perigee 300 km, ω 0°, 51.6° | 154.9 m | 28.3 m | 163.6 m; 6.6e-5 |
| **e 0.02, perigee 350 km, ω 90°, 51.6° (P3's)** | — | — | 156.4 m; 7.0e-5 |

P3's four orbits are the 400 km circles at 0.5°, 51.6° and 98° and the last row. (The first two columns were measured before the amended plan named P3's orbits, on the then P4 set; the last column on each orbit as listed. On the other two e = 0.02 orbits of P12 the J2-alone average spreads 162 m and 172 m, the eccentricity vector 6.5e-5 and 7.7e-5.) The difference is mostly the tesseral terms (the zonal field alone leaves 0.6 to 63 m), and it is 2 to 6 times P3's 50 m on every one of P3's four orbits. The plan's "9 m and 4e-6" came from averaging under the full field, which a J2 theory is not (that average, given each instant's epoch, spreads 8.8 m at 51.6°, 18.2 m at 0.5°, 34.3 m at 98° and 14.6 m on the e = 0.02 orbit). The eccentricity vector's 2e-5 is also out of reach on two of the four for a reason that has nothing to do with the theory: the mean eccentricity vector really turns by ω̇ within the eight instants, e·ω̇·7T/8 ≈ 7e-5 for e = 0.02 (measured 7.0e-5 even with the full-field average) and ≈ 2.3e-5 for the 0.5° circle, whose mean e is about 1.4e-3 (measured 4.4e-5).

**P5.** The same scatter of the mean a reaches the lifetimes the mean method computes from the eight instants. With the conversion replaced by the numerical average under J2 alone (epoch-free, as any J2 theory is) and the prototype's corrected midpoint loop, P5's spreads are 0.672 % (400 km, 0.5°), 0.393 % (28.5°), 0.486 % (51.6°), 0.209 % (98°), 0.367 % (300 km) and 0.452 % (550 km) (measured before the measured-activity row was added; not measured for it): over 0.5 % at 0.5° and close at 51.6° and 550 km. The Cowell core gives the slope independently: a mean semi-major axis 6.0 km lower shortens the 400 km, 51.6° lifetime from 179.05 to 159.98 days, 1.9 % per km, so 279 m is about 0.52 %. P5 is left active, since this estimate goes through the prototype's mean loop and not the reference alone; the implementer should expect it to fail on those orbits for that reason and not for a defect.

## 6. Typecheck

`npm run -s typecheck` on the committed files gives exactly these errors and no other:

```
tests/astro-propagate-nature.test.ts(76,13): error TS2353: Object literal may only specify known properties, and 'state' does not exist in type 'PropagationOptions'.
tests/astro-propagate-nature.test.ts(155,27): error TS2353: Object literal may only specify known properties, and 'state' does not exist in type 'PropagationOptions'.
tests/astro-propagate-nature.test.ts(192,101): error TS2353: Object literal may only specify known properties, and 'state' does not exist in type 'PropagationOptions'.
tests/astro-propagate-short-period.test.ts(44,61): error TS2307: Cannot find module '../src/astro/propagate/short-period' or its corresponding type declarations.
tests/astro-propagate-short-period.test.ts(45,10): error TS2305: Module '"../src/astro/propagate"' has no exported member 'meanFromOsc'.
tests/astro-propagate-short-period.test.ts(45,43): error TS2305: Module '"../src/astro/propagate"' has no exported member 'oscFromMean'.
```

The `state` errors are the missing option (P4 to P7, P10 and P12 pass it through one helper and two direct calls; `meanStepLoss` is passed by a spread, which the excess-property check does not see, so its absence is not a type error), and three the missing module and its two exports from the index.

## 7. Predictions (pre-registration, §3.4)

Base commit: main at `ea340e26` (this branch's start); its D-64 hash is to be printed by `scripts/verification/d64-hash.mjs` by the orchestrating session, which this seat does not run. Each prediction is the prototype's: today's lifetime reproduced by the prototype's copy of the mean loop (every case to 0.00 %), then the same loop with the corrected radius (SGP4's near-circular radius terms with the field's J2 and radius) and the midpoint step at 0.5 %, and, for an osculating request, after the numerical average of the state over one revolution of the core (field to degree 20). A mean request is not converted. "Change" is the predicted lifetime over today's, less 1; "today" is the front at `ea340e26` (equal to `lifetimes.json`'s stored answers within the mean test's bounds).

The uncertainty, in percentage points: 0.3 (the module's radial term in Brouwer's form against SGP4's, and the J2-only secular rates of the loop), plus the case's own step sensitivity (the change at a quarter of the loss fraction against the change at 0.5 %, measured; §3.3's P10 shows this can reach 0.5 %), plus 0.5 where e is above 0.005 (the radial term's eccentricity terms, of e·J2·R²/p, which the near-circular formula leaves out), plus 0.5 for an osculating request (a J2-only conversion against the prototype's full-field average: up to 140 m in the mean a, §5). The amended §3.4 judges a near-circular lifetime more than 1.5 % of its value from its prediction as a stop. **Not predicted** (amended §3.4: e above 0.05, or the field beyond J2 on and e above 0.005, since the prototype has no J3): M18 (j3j4 on, e 0.021); its prototype figure is given as indicative only. None of the sixteen has e above 0.05; M13 and M14 (e 0.021 and 0.016) run with j3j4 off and are predicted. For the j3j4 cases that are predicted (M09, M10, M11, M16 and the EO-PHY-6 case, e at most 1.5e-3), J3's long-period term will add a change the prototype does not have; on near-circular orbits the field probe found it small (161.3 against 160.0 days at 400 km, 51.6°), which the uncertainties do not include.

| Case | Request (PA-callers §4) | i ° | a − R, perigee height km | e | Nature | Today d | Predicted change | Uncertainty, pp | If the other nature |
|---|---|---|---|---|---|---|---|---|---|
| M01 | lifetimeAt, 250 km SSO, moderate | 96.50 | 250.0, 250.0 | 0 | mean | 9.421 | +13.8 % | ± 0.3 | osculating: -12.9 % ± 0.8 |
| M02 | lifetimeAt, 400 km SSO | 97.03 | 400.0, 400.0 | 0 | mean | 265.716 | +10.5 % | ± 0.5 | osculating: -10.2 % ± 1.0 |
| M03 | lifetimeAt, 550 km SSO | 97.59 | 550.0, 550.0 | 0 | mean | 3376.892 | +8.5 % | ± 0.3 | osculating: -7.2 % ± 0.8 |
| M04 | lifetimeAt, 700 km SSO, 100 y | 98.19 | 700.0, 700.0 | 0 | mean | 28737.321 | +6.2 % | ± 0.3 | osculating: -6.5 % ± 0.8 |
| M05 | lifetimeAt, 400 km 51.6°, low | 51.60 | 400.0, 400.0 | 0 | mean | 1562.838 | -1.3 % | ± 0.6 | osculating: -15.5 % ± 1.1 |
| M06 | the same, moderate | 51.60 | 400.0, 400.0 | 0 | mean | 271.221 | -2.7 % | ± 0.3 | osculating: -14.1 % ± 0.8 |
| M07 | the same, high | 51.60 | 400.0, 400.0 | 0 | mean | 86.350 | -2.2 % | ± 0.4 | osculating: -11.9 % ± 0.9 |
| M09 | designLifetimeRequest, THEOS-2 | 97.87 | 621.0, 621.0 | 0 | mean | 6593.018 | +7.9 % | ± 0.3 | osculating: -6.3 % ± 0.8 |
| M10 | designLifetimeRequest, NAPA-2, high | 97.52 | 530.0, 520.0 | 1.4e-03 | mean | 586.249 | +6.7 % | ± 0.5 | osculating: -5.9 % ± 1.0 |
| M11 | lifetime dialog, 420 km 51.6°, mean method | 51.60 | 420.0, 420.0 | 0 | mixed | 1272.180 | as mean -2.7 %; as osculating -20.9 % | ± 0.6; ± 1.1 | (both given) |
| M12 | reentryRun, Soyuz-2-1v Blok-I (meanStart) | 96.46 | 331.8, 322.8 | 1.3e-03 | mean | 51.546 | +10.0 % | ± 0.4 | osculating: +29.6 % ± 0.9 |
| M13 | reentryRun, CZ-2C Y61 stage 2 | 28.51 | 349.6, 210.1 | 2.1e-02 | mean | 25.207 | -16.0 % | ± 0.8 | osculating: -17.4 % ± 1.3 |
| M14 | reentryRun, CZ-5B Y1 | 41.10 | 266.9, 159.8 | 1.6e-02 | mean | 6.126 | -14.5 % | ± 0.8 | osculating: -1.3 % ± 1.3 |
| M15 | reentryRun, NAPA-2 set | 97.51 | 527.1, 516.7 | 1.5e-03 | mean | 1951.194 | +9.6 % | ± 1.2 | osculating: -10.8 % ± 1.7 |
| M16 | Starshine from meanStart, all forces | 51.59 | 388.7, 380.1 | 1.3e-03 | mean | 238.360 | -2.1 % | ± 0.7 | osculating: -12.1 % ± 1.2 |
| M18 | V-V2b: 800 km lowered by 80 m/s, 55° | 55.00 | 649.9, 499.8 | 2.1e-02 | osculating | 5360.735 | not predicted (j3j4 on, e 0.021); prototype −11.7 %, indicative only | — | mean: +0.3 %, indicative only |
| eo-phy-6 mean-leo300-drag-2y | EO-PHY-6, atPerigee 300 × 320 km, 51.6°, all forces | 51.60 | 310.0, 300.0 | 1.5e-03 | mean | 30.328 | -2.3 % | ± 0.3 | osculating: -14.5 % ± 0.8 |

**M11** (the lifetime dialog's request) is mixed by PA-callers §4: its state is a Kepler circle standing for a hand-off. Both are given; the change depends on which nature the re-baseline gives it. **The EO-PHY-6 case** is built in the test from perigee and apogee heights (`atPerigee(300e3, 320e3, 51.6)`), a typed orbit, mean by PA-callers' rule; the osculating figure is given beside it. **M08**, which stays up, and the other moving numbers of §3.4 (M17 and the fitted coefficients, `CZ5B_STORM_DAYS`, `dragMakeupPerYear`, the stored design's `sat.lifetime`, the counts of the re-entry tests, the spheres' bias) are not predicted here: the brief asked for the sixteen lifetimes and the EO-PHY-6 case.

The plan's expectation for design orbits, "from about −20 % near the equator to about +8 % at sun-synchronous inclinations", is of the same sign pattern; the prototype gives +6.2 to +13.8 % at the sun-synchronous inclinations of M01 to M04, larger at lower heights, and −1.3 to −2.7 % at 51.6°.

## 8. Concerns

- After the rulings: P1's along-track part is not judged on 10 orbits at 26,560 km, e = 0.7 (§3c; 13 before the local scale) (§3b; a line in t cannot take out an eccentric orbit's along-track error), and its radial and cross-track bounds cannot be shown meetable before the module exists. P12 (a) cannot be shown passable before J3 exists. P3, P5 and P10 pass the stand-in against the amended bounds.
- For the implementer: the front's `elementsOf` returns M = 0 and ω = 0 for an exactly circular state, so it loses the argument of latitude. The new module must carry the position along the orbit without it: the `Elements` it returns for a circular mean orbit hold the argument of latitude in ω + M (P2 and P7 test this at e = 0). P7's first half (bit for bit) forbids changing what the Cowell path computes, so `elementsOf` cannot be fixed there by changing the samples it gives the Cowell method.
- The plan's P3 figures (9 m, 4e-6) and its "today 12 km" are a full-field numerical average and a single orbit at 51.6°; at 98° the identity spreads 19 km.
- The front's `elementsOf` loses the argument of latitude at e = 0 (§3 a); any code of the fix that falls back on it for a circular mean state will put the satellite at the node.
- P11 holds `radiusShortPeriod` to `oscFromMean`, not to the reference: a wrong theory used consistently in both passes it (the identity does). Through the lifetimes (P4 to P6) the radial term meets the reference only indirectly.
- The fixture's thirteen Cowell lifetimes hold only while the Cowell method from an osculating state is unchanged; P7 holds that for C01, C02 and PF-16, not for these orbits themselves.
- The nature file runs about four minutes with the module (P6's seven Cowell runs from mean states dominate); under the five-minute limit, with little room.
- Lifetimes are from the 2026-12-02 run on this machine (Node 22.23.5); CI's Node is 22.23.3 (HANDOVER-S20 §5, trap 5).

## Task 2

> **What this is.** The implementer's part of PA-P (plan §3.2, §3.5 Task 2), on branch `claude/s20-pa-p-s1` over the reference author's `b207b0a`. No test, fixture or generator of Task 1 was edited; existing tests gained only the `state` property (list below). Existing pinned tests (the sixteen mean lifetimes, EO-PHY-6, the re-entry counts and the rest) were not run.

### What was built

- **`src/astro/propagate/short-period.ts`** (new, 212 lines): `oscFromMean(el, j2?)`, `meanFromOsc(r, v, j2?)`, `radiusShortPeriod(el, E, j2?)` and `elementsOfState(r, v)` (elements that keep the place along a circular or equatorial orbit in ω + M, which the front's `elementsOf` drops). The theory is Brouwer (1959): the J2 part of his eq. (2), the determining function S1 of his eq. (15) with A, B of eq. (12), the transformation L = L' + ∂S1/∂l and the rest of eqs. (6), (17) to (22); short-period terms only (Brouwer's J2 long-period terms are second order and carry 1 − 5θ²). The regular form is Lyddane's (1963) §2 and §3, eqs. (2) to (4), (7) and (8): S1 is written as a function of the Kepler state without any angle that is undefined at e = 0 or i = 0 or 180°, its Poisson bracket is taken in Cartesian variables (δr = −∂S1/∂v, δv = ∂S1/∂r, central differences), and the change is carried by Lyddane's elements (a, e cos l, e sin l, l + g ± h, the node's vector with sin(I/2), or cos(I/2) for i > 90°), of which the osculating state is the Kepler state. `radiusShortPeriod` is closed form from Brouwer's §9 ("Short-period terms included": δa, δe with e divided out, e δl), independent of the numerical bracket. `meanFromOsc` is a fixed-point iteration to 1e-4 m and 1e-7 m/s. The equation numbers are checked against the scans of both papers. Nothing was copied from a library.
- **The form kept.** Three forms were measured (§3c records the stop). Applying the bracket to the Cartesian state directly fails P1 on e = 0.7 (a second-order error of the energy, 116 m in a at the perigee where δa is 57 km). Applied in elements, a takes Brouwer's δa exactly. Against the local scale of the ruling: Lyddane's set, P1 worst 1.22 % of the local term, P11 0.995 % (half the bound), P2 9.26e-5 m and 9.89e-8 m/s; equinoctial elements (Broucke and Cefola 1972), P1 1.23 %, P11 0.993 %, P2 9.94e-5 m and 9.08e-8 m/s. The two are equal within the rounding of the figures; Lyddane's set is kept, as the ruling asks.
- **The front** (`front.ts`): `PropagationOptions.state: 'osculating' | 'mean'` (required) and `meanStepLoss?` (default 0.005). Mean method: an osculating state goes through `meanFromOsc` when `forces.j2` is on; otherwise `elementsOf` as before. Cowell: a mean state goes through `oscFromMean(elementsOfState(r0, v0))` when `forces.j2` is on; an osculating state takes exactly today's path (P7). `dragRates` moves each quadrature point along its radius by `radiusShortPeriod` when `f.j2` is on (velocity and weights of the mean ellipse); its signature is unchanged, so `ballistic.ts` and `disposal.ts` (mean elements, j2 on) get the term. The step is a midpoint step at the same loss fraction and longest step: the rates again at the elements and date of the middle, with the middle's day's activity, or the mean over a step longer than a day. The eccentricity vector is turned exactly by the perigee's rate within a step (a step of days turns it by tens of degrees); drag changes its length; J3's forcing enters as its integral over the turning step.
- **J3** (`j3Rates`, when `forces.j3j4` is on, whether J2 is on or off): Brouwer's §8 averaged term Δ3F2p* (with A3,0 = −J3 R³; it equals the averaged J3 disturbing function of Kaula's form) through his canonical equations (1): de/dt = −C Q η² cos ω, dI/dt = C cos I (1 − 5s²/4) e cos ω, the node and perigee terms with 1/sin I, C = (3/2) n J3 (R/p)³, Q = sin I (1 − 5 sin² I / 4); written for e cos ω, e sin ω as a forcing (−C Q (1 − ex² + 4 ey²), 5 C Q ex ey), regular at e = 0, and a turn of the node with the opposite turn of the perigee (left out at i = 0 exactly). J3 = −√7 C̄(3,0) = −2.5324e-6 (C(n,0) = √(2n + 1) C̄(n,0), Jn = −C(n,0)). With J2 it gives the frozen eccentricity −(J3/2J2)(R/p) sin i at ω = 90°. No constant was fitted.
- **Callers** (`src/`): `state: 'mean'` in `reentryRun`'s near-circular path (`meanStart`), `ballisticFromSets`, `lifetimeAt`, `designLifetimeRequest`; `'osculating'` in `reentryRun`'s SGP4 (eccentric) path. `LifetimeRequest` carries `state` through `options`, where it is required by the type. The lifetime dialog sets it by `handoffNature` (`src/ui/lifetime.ts`): 'osculating' when the hand-off names a mission or a vehicle, 'mean' otherwise; Task 3 replaces the rule by the hand-off's field. `dragMakeupPerYear` and `ballisticFromDecayRate` call `dragRates` only and are unchanged.

### The checks with the module (final run)

| # | Worst figure | Bound | Share of the bound |
|---|---|---|---|
| P1 | radial 1.22 % of the local term (7,500 km, e 0.1, 90°, ω 90°); cross-track 0.96 % (6,600 km, e 0.001, 28.5°); along-track 0.58 %; 1,016 of 1,026 parts judged | the orbit's share (≥ 2 %) of the local term | 51 % |
| P2 | 9.26e-5 m; 9.89e-8 m/s (1,368 states) | 2e-3 m; 2e-6 m/s | 4.6 %; 4.9 % |
| P3 (a) | a 35.13 m (98°); eccentricity vector 8.35e-6 (0.5°) | 50 m; 2e-5 | 70 %; 42 % |
| P3 (b) | 278.72 m against 419.1 m (0.5°); 154.04/236.2, 106.87/164.0, 143.40/221.1 m | max(50 m, 1.5 S) | 67 % |
| P4 | −1.18 % (550 km); others +0.08 to +0.44 % | 3 % | 39 % |
| P5 | 0.684 % (0.5°); others 0.233 to 0.449 % | 1.0 % | 68 % |
| P6 | +0.44 % (0.5°); others +0.01 to +0.31 % | 3 % | 15 % |
| P7 | C01, C02 and 34 PF-16 rows bit for bit; j2 off: 'mean' = 'osculating' in both methods; J2 = 0: 8.33e-9 m, 1.41e-12 m/s, back 4.49e-8 m, 1.48e-11 m/s, radius 0 | exact; 1e-6 m, 1e-9 m/s | 4.5 % |
| P8 | to-do (PA-R) | — | — |
| P9 | 66 positions, NaN everywhere, nothing thrown | exact | — |
| P10 | −0.108 % (300 km); others 0.022 to 0.059 %; the finer run takes 3.1 to 3.3 times the steps | 0.2 % | 54 % |
| P11 | 0.995 % of J2·R²/p · max(1, (p/r)³) | 2 % | 50 % |
| P12 | (a) −0.15, −0.86, +0.81 %; (b) +0.01, +0.12, +0.10 % (ω 0°, 90°, 270°) | 3 % | 29 % |

**P10's printed rows** (not bounded): 550 km −0.014 % (442 and 1,404 steps); 400 km measured activity +0.235 % (607 and 1,870); e = 0.02, ω 90°, j3j4 on −0.057 % (783 and 2,506).

**What J3 changed in P12 (a).** With J3's rates set to zero (scratch run, undone): ω 0° +0.49 %, ω 90° −6.20 % (the run stops at the first miss); with J3: −0.15 % and −0.86 %. The Task 1 stand-in without J3 gave +0.35, −6.10, +6.86 %.

### The five breaks (each recorded, then undone; the files compared equal to the saved copies afterwards)

| Break | What failed |
|---|---|
| (a) the sign of the cos 2u term of the radius (in δa of `radiusShortPeriod`) | P11 at once (6,600 km, e 0, 28.5°: 4,419 m against 133 m); P4 at 98° (−7.40 %; 51.6° at −2.95 %) |
| (b) no conversion of an osculating state in the mean method | P4 (28.5° +5.17 %), P5 (0.5° spread 1.94 %), P12 (a) (ω 0° +5.39 %); P6 passes, as it must (mean states) |
| (c) start-of-step rates in place of the midpoint | P10 (0.5°: 0.842 %); P4 moved by +0.3 to +1.1 points but passed |
| (d) J3's rates with the wrong sign | P12 (a) ω 90°: −11.40 % (ω 0° +0.30 %) |
| (e) `state` ignored by the Cowell method | P6 (28.5°: +5.17 %) |

### Cost of the mean method (400 km, 51.6°, ECSS moderate, 1 m², from the osculating state, field beyond J2 on; mean of 10 runs after a warm-up)

Before (the front at `ea340e2`, which ignored `state`): 573 steps, 158 to 162 ms, lifetime 183.661 d. After: 609 steps, 313 to 318 ms, 160.210 d; from the same state taken as mean, 585 steps, 305 to 328 ms. The midpoint step reads the drag twice per step (three times for a step over a day), so it costs about twice the time; the loss fraction was not enlarged.

### Runs

- While iterating: `tests/astro-propagate-short-period.test.ts` and `tests/astro-propagate-nature.test.ts`, and scratch copies (diagnosis of the stop, the cost, the breaks), deleted.
- Before hand-off, once: `npm run -s typecheck`, clean; `npx vitest run` on `astro-propagate-short-period`, `astro-propagate-nature`, `astro-propagate-cowell`, `astro-propagate-rejection`, `astro-propagate-units`, `architecture`: 6 files, 35 passed and 1 to-do (P8), 194 s. `tests/astro-propagate-drag.test.ts` does not exist on this branch. The default, heavy and fleet suites were not run.

### `state` added to existing tests (nothing else changed in them)

| File | Call sites | Nature |
|---|---|---|
| `tests/astro-propagate-mean.test.ts` | 1 (the runner) | a map: M01 to M10 and M12 to M16 'mean'; M11, M18, C01, C02 'osculating' |
| `tests/eo-phy-6/propagator.test.ts` | 10 | 9 Cowell cases 'osculating', the mean case 'mean' (judgment, below) |
| `tests/propagator.test.ts` | 9 | 'mean' (Kepler states from chosen elements) |
| `tests/activity.test.ts` | 1 | 'mean' (`meanStart`) |
| `tests/astro-propagate-checks2.test.ts` | 1 | 'osculating' (judgment, below) |
| `tests/d06-disposal.test.ts` | 1 | 'osculating' (a state after a burn) |
| `tests/d07-lifetime-altitude.test.ts` | 1 | 'mean' (a circular design orbit) |
| `tests/d07-requirements-page.test.ts` | 1 | 'mean' (a design hand-off) |
| `tests/integrator-convergence.test.ts` | 1 | 'mean' (chosen elements; j2 off, so it changes nothing) |
| `tests/lifetime-job.test.ts` | 1 | 'mean' (its comment says mean elements) |
| `tests/orbit-handoff.test.ts` | 1 | 'osculating' (a flight's end state) |

**Where the brief's rule did not decide, and I chose:** the nine Cowell cases of EO-PHY-6 start from `atPerigee` (chosen elements, so 'mean' by the rule), but they are pinned bit for bit and the plan's §3.4 lists them among what must not move, so they are 'osculating'; the mean case is 'mean', as the plan predicts it to move. `astro-propagate-checks2`'s front case compares the front's Cowell path with the core from the same state; 'mean' would make the front convert while the core does not, so it is 'osculating'. The orchestrating session may overrule either.

### Not checked

P8 (PA-R). Any existing pinned number. The radius term in `ballisticFromDecayRate` and `dragMakeupPerYear` is exercised only through `dragRates`, not by a test. `handoffNature` has no test (the dialog's request is M11). J3 near i = 0 with e > 0 (the node's 1/sin i turn) and an orbit at exactly 180° in `oscFromMean` (Lyddane's retrograde set is singular only there) are not in any case. The cost was measured on one orbit and one machine.

### Concerns

- The midpoint step doubles the mean method's time (the lifetime search and the ballistic fit run it many times; M8).
- P1's local scale (§3c) was set after my stop. Without it the kept form misses on one orbit-part (e = 0.7, 90°, ω 90°, 105.7 % of the orbit-wide bound) and P11 on three points near an e = 0.7 perigee.
- The along-track part at 26,560 km, e = 0.7, is still not judged on 10 orbits (§3c).
- J3 is in the mean method; J4 and the field's other terms are not, and the label must say so (M2).

## Task 3: the checks

Written by the reference author for Task 3 before any caller, the hand-off, the playground or the table was changed, from the plan's §3.2 and §3.5, the inventory [PA-callers](PA-callers.md) and the head `df47160` (Task 2 done: `state` is in the front, the interim `handoffNature` is in `src/ui/lifetime.ts`). Four test files; no file under `src/` or `public/`, no existing test, no fixture.

### What each file checks

- `tests/orbit-handoff-nature.test.ts` (A and B).
  - A: `handoffFromFlight` says 'osculating', `handoffFromDesign` 'mean', `handoffFromState` what its caller says; the property is required (a `@ts-expect-error` on a call without it, so `npm run typecheck` fails today on an unused directive and passes once it is required). `handoffNature` of `src/orbit/handoff.ts`: the field wins over the origin in both directions; without the field, a vehicle name or a mission gives 'osculating', neither gives 'mean' (a crewed kind with no vehicle name is still 'mean'). The version stays 1; a hand-off with the field survives JSON, `parseHandoff` and da67341's reader unchanged; a hand-off from before the field still reads and has no key.
  - B: `lifetimeRequestOf(handoff, form)` (below): for a flight, a design, a hand-off whose field contradicts its origin, and hand-offs without the field, `options.state === handoffNature(handoff)`; `r0`, `v0`, `jd0`, `method`, `duration`, `forces` with the activity, `spacecraft` and `samples: 600` are as `run()` of the dialog builds them today; the request is a copy.
- `tests/playground-lifetime-handoff.test.ts` (C). (i) at time 0 the handed state is the Kepler state of `meanFromOsc(entry)` to 1e-6 m and 1e-9 m/s, 'mean', and its semi-major axis differs from the entry's by more than 1 km (the entry is `oscFromMean` of 400 km, 51.6 degree, e = 0.001 elements at the node; Brouwer gives about 6 km) and its velocity by more than 1 m/s. (ii) one day later: a, e, i within 1e-6 relative of the mean elements; node, perigee (1e-9 rad) and mean anomaly (1e-8 rad) moved by `secularRates` of `src/orbit/kepler.ts` at the mean elements; with J2 off they do not move and the mean anomaly advances at the two-body rate; an independent anchor: the node turns by -1.5 n J2 (R/p)^2 cos i, about -5.0 degrees a day, to 0.5 %. (iii) the mean-method lifetime (400 km, 100 kg, 1 m^2, ECSS moderate, J2 and drag) from the handed state, with the entry state taken at the node and a quarter revolution later on one drag-free J2 Cowell trajectory, within 1.0 %; and a guard that the fixture sees the defect: taking the entry as mean (today) gives lifetimes more than 5 % apart. (iv) with no entry state, the result is `stateAt(orbit, t, j2)` to the bit, 'mean', at four (t, J2) pairs.
- `tests/eop-table.test.ts` (D). `EOP_TABLE` equals the file's `data`; `tableEop` equals `eopAt` on the file bit for bit at 50 seeded instants (two ways of splitting the date); the first row exactly and the linear middle of two days (independent of `eopAt`); zero at four instants before 2019 (including 1 ms before, where `eopAt` alone would hold the first row, which the test also asserts); the last row held 0, 1, 40 and 3650 days past the last day; NaN in the day, NaN in the fraction and infinities of opposite sign give NaN (what `eopAt` gives), and +Infinity gives the held last values.
- `tests/eop-callers.test.ts` (E). `vi.mock` of `src/orbit/eop-table` with a counting stand-in; each of `predictReentry` (near-circular, mean; eccentric, Cowell: GSLV-3 M4 stage 2, e = 0.73), `predictFromRequest`, `ballisticFromSets` (a synthetic pair a day and a half apart so the search runs), `ballisticFromDecayRate`, `lifetimeAt`, `lifetimeNow`, `runLifetimeJob` inline (mean and Cowell), `dragMakeupPerYear` and the worksheet (`cz5bNumbers` with an activity the memo has not seen, which runs `cz5bWorked`) must reach the stand-in at least once; one case with UT1 - UTC = 600 s shows `lifetimeAt`'s answer differs from the zero-orientation answer (a scratch run of the front with `eop` passed by hand: 587,153.29 s against 587,288.65 s, 0.023 %), so "asked and ignored" fails it. About 2 s in all today.

### The interface where it was left to me

- B: `src/ui/lifetime-request.ts` (no DOM) exports `lifetimeRequestOf(handoff: OrbitHandoff, form: { method: 'mean' | 'cowell'; horizonDays: number; forces: Omit<ForceModel, 'activity'>; activity: Activity; spacecraft: { mass; area; cd; cr } }): LifetimeRequest`, the literal of `run()` with `state: handoffNature(handoff)` and `samples: 600`. The dialog calls it; `handoffNature` moves to `src/orbit/handoff.ts` and the interim copy in `src/ui/lifetime.ts` goes.
- C: `lifetimeHandoff(orbit: Orbit, t: number, j2: boolean, entry: { r: Vec3; v: Vec3; jd: number } | null): { r: Vec3; v: Vec3; jd: number; elements: 'mean' }` in `src/orbit/playground-model.ts`; `jd` is `orbit.jd0 + t / 86400`; `Vec3` as `orbitFromState` and `stateAt` use. The result feeds `handoffFromState` beside the spacecraft and the label.
- The playground's motion is `stateAt` and `secularRates` of `src/orbit/kepler.ts`, with MU_EARTH 3.986004418e14, J2_EARTH 1.08262668e-3 and R_EARTH 6378137 m; `meanFromOsc` uses the field's (GM 3.986004415e14, radius 6378136.3 m, J2 from C(2,0)). The differences are 7.5e-10 (GM) and 1.1e-7 (radius) in relative terms, and about 5e-7 in J2. They are not hidden: a Kepler state made with one GM and read with the other differs by 2.8e-6 m/s, above the 1e-9 m/s of check (i), so (i) and (ii) read the handed state with the playground's own `elementsFromState` and build the expected state with `stateFromElements` (MU_EARTH): an implementation that builds the handed state with the field's GM fails (i) on purpose, since the plan says the playground's own motion. Check (ii)'s rates are the playground's own at the mean elements; no bound was set from the J2 difference because nothing here compares the two J2's.
- E: every caller is called with its present arguments, so the table must be their default (for `dragMakeupPerYear`, `eop: EopAt = tableEop` as an optional last parameter; a required parameter would fail typecheck here). The plan's wording ("gains the table as a parameter") allows that.

### What fails today, and why

- `orbit-handoff-nature`: the whole file does not load (`Cannot find module '../src/ui/lifetime-request'`); typecheck adds `handoffNature` not exported, `elements` unknown on the `handoffFromState` argument and on `OrbitHandoff`, and the unused `@ts-expect-error`.
- `playground-lifetime-handoff`: the file fails at its first call, `lifetimeHandoff is not a function` (not exported).
- `eop-table`: `Cannot find module '../src/orbit/eop-table'`.
- `eop-callers`: loads (a `vi.mock` of a module that does not exist yet works) and all 11 cases fail with `expected 0 to be greater than 0`: the callers run, and none asks for the table. The last case fails on the same count of zero before it reaches its comparison (the comparison itself was checked in a scratch run).
- `npm run -s typecheck`: 13 errors, all of the kinds above (missing module `eop-table`, missing module `lifetime-request`, missing export `lifetimeHandoff`, missing export `handoffNature`, `elements` unknown in two places plus the property accesses, the unused directive); none other.

### Checked against a reference before the commit

A scratch implementation of `lifetimeHandoff` (`meanFromOsc` of the entry, an `Orbit` from those elements, `stateAt`) in a throw-away file passed all 14 checks of the playground file: (iii) 0.004 % between the node (179.402 d) and the quarter revolution (179.409 d) against the 1.0 % bound, and 20.4 % with the entry taken as mean (today), against the guard's 5 %. A scratch `tableEop` (zero before JD 2458484.5, else `eopAt`) passed all 17 cases of the table file. The scratch files were deleted. One finding from them: my first form of (i) asked the position to move by 1 km, which it does not (225 m at the node; the short-period term shows in the speed, about 3 m/s), so it asks 1 m/s of the velocity.

### Not tested, and what is not well posed

- The worker entry points (`lifetime.worker.ts`, `reentry.worker.ts`, `lifetime-altitude.worker.ts`) and `runLifetimeJob`'s worker branch need a `Worker` and a message loop; the inline path, which calls the same function, is reached. The inline paths of `runReentryJob` and `runAltitudesJob` are not separate cases (each calls `predictFromRequest` and `altitudesForLifetimes`, which reach `reentryRun` and `lifetimeAt`).
- `holdDvPerYear`, `designFigures` and `requirement-trades` reach `dragMakeupPerYear` and are not separate cases; the lesson key (`designLifetimeRequest`) reaches `lifetimeNow`.
- `tableEop` at minus infinity: the plan's rule ("before 2019: zero") and "what `eopAt` gives for a non-finite instant" (the first row held) disagree there, so it is not asserted; +Infinity, NaN and opposite infinities are.
- The playground's ways in (preset, typed, repeat tool, design, Thai satellite, edit, adopted plan: null entry; flight and sky: kept entry) are the playground class's wiring, not a pure function; `lifetimeHandoff` is tested, the kept field and where it is cleared are not (the class cannot be imported in Node; a review item for the implementer, or a journey). A plan active and not adopted (`stateOnPlan`) is outside the function's signature; the implementer decides and says.
- `tests/eop-callers.test.ts` cannot see whether the table is passed to every call inside a caller, only that the caller reaches it at least once, which is what the plan asks.

## Task 3: the implementation

Done by the implementer on the head `08cbbf0` (Task 2's source, the reference author's four test files). Nothing in the four Task 3 test files, in Task 1 or Task 2 tests, in a fixture or in `budgets.json` was edited.

### What was built

- **A, the hand-off.** `src/orbit/handoff.ts`: `OrbitHandoff.elements?: 'mean' | 'osculating'` (line 60); `handoffFromFlight` sets 'osculating' (137); `handoffFromState` takes `elements` as a required property of its argument (162); `handoffNature(h)` (177: the field when present, else 'osculating' when the origin names a mission or a vehicle, else 'mean'). `src/design/satellite-handoff.ts:86`: `handoffFromDesign` passes 'mean'. The format version stays 1; `parseHandoff` returns a JSON clone, so the field survives it and da67341's reader. The callers of `handoffFromState` in `src/` are two: the design hand-off (mean) and `openLifetime` of the playground (C).
- **B.** `src/ui/lifetime-request.ts` (new, no DOM): `lifetimeRequestOf(handoff, form)`, a copy of `run()`'s old literal with `state: handoffNature(handoff)` and `samples: 600`. `src/ui/lifetime.ts` calls it (the `run()` call) and its interim `handoffNature` is gone.
- **C, the playground.** `src/orbit/playground-model.ts:104` `lifetimeHandoff(orbit, t, j2, entry)`: with an entry state, `meanFromOsc` of it once, those mean elements as an `Orbit` at the entry's instant carried by the playground's own `stateAt` to `orbit.jd0 + t/86400`, 'mean'; without one, `stateAt(orbit, t, j2)`, 'mean'; a non-finite conversion falls back to the second. `src/ui/orbit/playground.ts`: a private field `entryState: { r, v, jd } | null` and `openLifetime` hands over `lifetimeHandoff(...)`. Nothing that draws or prints the elements was touched. Where the field is set or cleared (file `src/ui/orbit/playground.ts`):
  - declared, null: line 109.
  - **set** in `loadHandoff` (line 377): to the hand-off's state when `handoffNature(handoff)` is 'osculating' (a flight's end state), else null (a design). `loadHandoff` is reached from `setHandoff` (a new hand-off), `choosePreset(HANDOFF)` and the Watch tour's card -1.
  - **set** in `fromSky` (line 306), after `setOrbit(orbit)`: the state of the orbit at its epoch (the Kepler ellipse through SGP4's point, which `orbitFromState` gives back).
  - **cleared** in `setOrbit` (line 395): every way in through it: an edit of any element or apsis, a preset (`choosePreset`), the repeat tool, a Thai satellite (`showThai`), an adopted plan (`adopt`, `adoptReached`).
  - **cleared** in the tour step's own assignment `this.orbit = setup.orbit` (line 512).
  - Plan active and not adopted: `openLifetime` hands over what the playground handed before, the state on the plan (`stateNow`), with the playground's `jd`, as 'mean'; the entry state is not read then. An orbit that came in osculating and has a plan on it is therefore handed over as the plan's Kepler state (the old behaviour), not converted.
- **D.** `src/orbit/eop-table.ts`: `EOP_TABLE` is the `data` of `public/data/earth-orientation.json`, `tableEop` is `eopAt(EOP_TABLE, utc)` except that a finite instant before JD 2458484.5 gives zero orientation; a non-finite instant (−Infinity included) gives what `eopAt` gives (the owner's ruling). `tests/architecture.test.ts` forbids a core file only from importing `ui`, `render`, `replay`, `i18n` (resolved by the first path segment under `src/`); `../../public/data/...` is none of them, so the import is allowed and no rule was touched. The JSON is imported as a default (`resolveJsonModule`), so the file's small header travels with it (about 0.3 kB).
- **E, every caller passes the table.** `eop: tableEop` at the place each calls `propagate` or `dragRates`: `predictReentry` (`src/orbit/reentry.ts:119`, both paths since `run.options` carries either) and `predictFromRequest` (`reentry-job.ts:51`; the re-entry worker calls it), `ballisticFromSets` (`ballistic.ts:86`) and `ballisticFromDecayRate` (`ballistic.ts:55`, the sixth argument of `dragRates`), `lifetimeAt` (`lifetime-altitude.ts:120`; the lifetime-altitude worker and its inline job call it), `lifetimeNow` (`lifetime-now.ts:18`; the design request, the lesson key and the re-check go through it or through `runLifetimeJob`), `runLifetimeJob`'s inline path (`src/physics/lifetime-job.ts:24`) and `src/physics/lifetime.worker.ts:10`, `dragMakeupPerYear(o, sc, activity, eop: EopAt = tableEop)` (`disposal.ts:155`; `holdDvPerYear` and `designFigures` call it with the default, and `src/design` still imports only `src/orbit/disposal`, never the propagator, so no import rule is touched), the worksheet through `predictReentry`. `reentryRun`'s request is left without the function (`LifetimeRequest` is data; no function crosses a worker boundary): the table is added where `propagate` is called. `src/physics/lifetime-job.ts` and `lifetime.worker.ts` now import `src/orbit/eop-table` (nothing in `src/physics` imported `src/orbit` before; the module imports only `src/astro`, so there is no cycle and no rule against it). The sky panel's own loading is unchanged.

### The three measurements

(1) Size. `npx vite build` then `node scripts/bundle-budget.mjs`, raw kB, before = `08cbbf0` in a clean worktree, after = this change. The build succeeded in both. **The budget fails before as well**: Task 2 already put `other chunks` and `precache code` over their ceilings.

| group | before | after | ceiling |
|---|---|---|---|
| index-*.js | 2116.1 | 2116.7 | 2151.5 |
| other chunks | 2283.4 | 2359.4 | 2279.0 (FAIL before and after: +4.4, now +80.4) |
| precache code | 11227.2 | 11303.8 | 11223.0 (FAIL: +4.2, now +80.8) |
| precache | 12346.0 | 12422.6 | 12622.0 |
| initial load (report only) | 3829.5 | 3906.0 | none |

Every other group is unchanged to the first decimal (precache data/ 1118.8, the workers, the locale files). Where the table lands: **once**, in one shared chunk. The chunk that held the propagator, `propagate-*.js` (82.0 kB), is now named `eop-table-*.js` and is 157.2 kB: +75.3 kB, in `other chunks`; the index chunk, the lifetime, re-entry and altitude chunks and the re-check import it, no worker holds a copy of its own, and it is in the initial load (+76.5 kB there). The rename is the budget's trap 16 (a changed chunk name): the group "other chunks" catches it. **The bytes are paid twice**: `public/data/earth-orientation.json` (75.1 kB, under `precache data/`) is still fetched by the sky panel through the data provider, and the same numbers are now in the code. A single copy would take the sky panel (and the data dialog's "as of" line, which reads the provider's set) reading `EOP_TABLE` instead of fetching: the dataset's snapshot is its only source (`online: null`), so nothing is lost, and the file would leave `public/data/` (about 75 kB off the precache, 177 kB off nothing else). Not built.

(2) Time. Median of three, wall time in ms, after one uncounted warm-up call, one process each, vitest on the three trees (a throw-away test file, not committed; the three runs were made one after another on the same machine, which is a shared one, so a 10 % difference is noise):

| call | main `4b39fdc` | Task 2's head | this change |
|---|---|---|---|
| `lifetimeAt` 400 km (NAPA-2, ECSS moderate, sun-synchronous 22.5 h, 40 y) | 184 | 437 | 434 |
| `lifetimeAt` 600 km (same) | 558 | 950 | 1022 |
| `ballisticFromSets`, Starshine pair | 11,443 | 3,350 | 3,465 |
| `predictReentry`, CZ-5B stage 2 (`CZ5B_STAGES[1]`, measured activity) | 245 | 398 | 447 |

Task 2's midpoint step costs about 2.4 times on a lifetime and 1.6 times on the re-entry; the ballistic fit is 3.4 times faster at Task 2's head (the root search takes fewer or cheaper evaluations; not investigated). The table's own cost is inside the noise of the three runs: Task 2 to this change is +0 %, +8 %, +3 %, +12 %.

(3) What depends on the table's content now that it is used everywhere (listed from the inventory's section 4 and a search of `tests/`; none was run). A call of `propagate` made by a test itself, without `eop`, does not read the table, and an answer through a caller does:
- `tests/design-lessons.test.ts:148`: `sat.lifetime` `toBe` a direct `propagate(...)` without `eop`; the left side now carries the table. Exact. (Its `toEqual` of the request above it, at 134 to 143, already misses `state` since Task 2.)
- `tests/lifetime-job.test.ts:94`: the inline job's result `toEqual` a direct `propagate`. Exact.
- `tests/recheck.test.ts` (against `tests/fixtures/recheck/expected.json`): `sat.dvMargin` recorded 31.893966589910377, tolerance 3.19e-8 (1e-9 relative: `dragMakeupPerYear` now reads the table; the re-check's tolerance cannot hold across a table refresh); `sat.lifetime` recorded 18.0507..., tolerance 0.01805 (1e-3 relative; a table moves it by at most 6.8e-5). The same table in `tests/browser/journeys/recheck.mjs:114,122`.
- `tests/recheck-design.test.ts:126,131-132`: lifetime relative 1e-3.
- `tests/case-worksheets.test.ts:81-82`: `CZ5B_STORM_DAYS` (`src/worksheets/cases.ts:222`) equal to `predictReentry` runs within 1e-6 d; a table moves 9.27 d by up to 6e-4 d. `tests/case-lessons.test.ts:253-338` and `tests/lesson-packs.test.ts:316-334` grade `cz5b` with 0.05.
- `tests/ballistic.test.ts`: M17-like B within 1e-4 relative (`tests/astro-propagate-mean.test.ts:108-119`, 0.009366074979); the counts (14 fitted, 13 predicted, 7 inside; 66 and 33; 8, 4 and 5; 61 and 32; 55 and 28; 4; 12, 12 and 6, at 104-127 and 192-201), NAPA-2's 25 % box window and the fit's 25 to 30 % (259-271), `a.b toBeCloseTo(ballisticFromSets, 12)` (both sides the table). `tests/heavy/reentry-agencies.test.ts:54-70` (all `toBe` counts).
- `tests/d06-disposal.test.ts:244-300`: `dragMakeupPerYear` against the mean deceleration, relative 1e-4, and against the drag impulse within 1 %. `tests/d06-satellite-model.test.ts:114-124` and `tests/d07-lifetime-altitude.test.ts:115` compare with `dragMakeupPerYear` itself (default: the table on both sides).
- `tests/d06-satellite-area.test.ts:73-86`: NAPA-2 within 25 % of 1,806 d. `tests/d07-*.test.ts`: brackets within 10 km, lifetimes below and above 5 y, 621 +- 1 km. `tests/reentry.test.ts`: the +-20 % windows.
- `tests/browser/t1/worker-digests.mjs` (two builds compared): the lifetime, re-entry, lifetime-altitude and re-check workers' replies differ by the table.
- Not dependent: every test that calls `propagate` itself (`tests/eo-phy-6/propagator.test.ts`'s bits, `tests/propagator.test.ts`, `tests/activity.test.ts`, `tests/d06-disposal.test.ts:141-154`, `tests/astro-propagate-*`, `tests/orbit-handoff.test.ts:112`), and every flight.

### Runs

- `npm run -s typecheck`: clean.
- The four Task 3 files: 53 of 53 (`orbit-handoff-nature` 11, `playground-lifetime-handoff` 14, `eop-table` 17, `eop-callers` 11).
- `tests/astro-propagate-short-period.test.ts`, `tests/architecture.test.ts`, `tests/workspace-legacy-readers.test.ts`: all pass. `tests/astro-propagate-nature.test.ts`: 8 passed, 1 todo (P7's bit-for-bit half included).
- `tests/orbit-handoff.test.ts`: 7 of 8; "is what the lifetime analysis starts from" fails on a number (the mean method's first sample's perigee 594,106 m against `handoffElements` 597,264 m, bound 500 m): the mean method from an osculating state is now mean elements, Task 2's change; it fails identically on `08cbbf0` in a clean worktree. Left, as the brief says.

### Edits of existing tests

Only the `elements` property that typecheck demands on a `handoffFromState` argument: `tests/d06-build-orbit-handoff.test.ts` (three calls, 'mean'), `tests/design-ref.test.ts` (one, 'mean'), `tests/workspace-eo-sto-1.test.ts` (one, 'mean'), `tests/orbit-handoff.test.ts:163` (one, 'osculating', a Soyuz frame). Nothing else.

### Not checked

The playground class itself (its set and clear places are reviewed by reading, not run; the class cannot be imported in Node and no journey was run); `lifetimeHandoff` has the reference author's 14 checks. No browser journey, no default, heavy or fleet suite. The worker entry points were not run (a `Worker` is needed): each sets the table at its `propagate` call and the build shows the chunk they import. The cost of the ballistic fit at Task 2's head against main was not investigated. A manoeuvre plan that is active and not adopted hands over the plan's Kepler state as mean, as before; an orbit that came in osculating is then not converted (stated above). The table's content at the next deploy was not exercised.
## 9. After the first review

**The verdict** (the first independent review of Tasks 1 and 2): pass with fixes. The theory, `radiusShortPeriod`, the J3 rates, the step and the midpoint were each checked by derivation and found right, and every figure of this report was reproduced. The fixes asked of the tests are the five below.

**The reviewer's breaks.** Each break was made in the module one at a time.

| Break | Result |
|---|---|
| the S1 bracket's e-dependent coefficient × 1.1 | fails P1 and P3 (a) |
| the δe term of the radius × 1.1 | fails P11 |
| the radius term at half size | fails P4 and P6 (+11.6 %) |
| `meanFromOsc` after one pass | fails P2 (7.64 m) |
| the conversion made with J2 off | fails P7 |
| J3's node-turn part dropped | passed everything (moved P12 by 0.001 %) |
| the start-of-step activity read at the midpoint | passed everything |
| `j2` ignored except at 0 | passed everything |

Of the last three, the additions below catch two. **`j2` ignored** is caught by item 1 (the proportionality check misses by half the term). **The node-turn part** is caught by item 4 only to the extent its node increment is judged (see the run below). **The middle's activity date** is held by reading only: the reviewer's break moved P4's measured row from +0.21 to +0.11 %, below any bound a comparison with the Cowell method can carry.

**The reviewer's independent orbits** (mean method against Cowell):

| Orbit | Mean against Cowell |
|---|---|
| 450 km circular at 70° | −0.19 % |
| i = 0.5°, e = 0.02 | +0.53 % and +0.30 % |
| exactly 180° | +0.20 % and +0.19 % |

**The reviewer's rulings:**
- The amendment to P1, P3, P5 and P10 is sound.
- Ruling (f), the local scale (§3c), is "a sound correction of an ill-posed bound, not a loosening to pass, though generous at the perigee". The second-order floor (δa)²/a is about 122 m there, against the old 71.5 m. Near that perigee the bound becomes 15 to 35 % of the local position term. A scale that followed (δa_local)²/a would be better posed.

### The additions, with their bounds written before any run

1. **The `j2` argument** (`tests/astro-propagate-short-period.test.ts`, "the j2 argument"). On every eighth orbit of P1's grid (43 orbits), at half the field's J2, three checks:
   - P2's round trip within P2's bounds (2e-3 m, 2e-6 m/s), at four anomalies.
   - P11 within half of P11's local bound (0.5 × 2 % × J2·R²/p × max(1, (p/r)³)), at eight anomalies.
   - The term is proportional to j2 to first order. With d(j) the position of `oscFromMean(el, j)` less the Kepler position, |d(J2/2) − d(J2)/2| must be within 2 · J2 · (J2·R²/p) · s², with s = max(1, (p/r)³) at the mean ellipse's radius. As a share of the full local term (J2·R²/p · s) that is 2·J2·s: 0.22 % on a circular orbit and 1.06 % at the perigee of e = 0.7.

   Why this bound: if the term is j·A + j²·B, the remainder is j²·B/4. B is second order, of size (local term)²/r. At e = 0.7 near the perigee, with Brouwer's δa ≈ 17 times J2·R²/p, that is about 95 m, against the bound's 169 m there. On a 400 km circle it is about 4 m against 14 m. A module that ignores j2 misses by half the term, tens of times the bound.

2. **P9 also walks `elementsOfState(r, v)`**: six positions, three non-finite values each; 84 positions in all.

3. **The known limit at the critical inclination** (`tests/astro-propagate-nature.test.ts`). The orbit has its perigee at 300 km, e = 0.05, 100 kg, 1 m², ECSS moderate, the whole field and drag, and starts at the perigee. The fixture `critical.json` is made by `make_critical.mjs` with the Cowell method from an osculating state: inclinations 60°, 62°, 63.4°, 65° and 67°, at perigee arguments 45° and 225°, so ten runs. The case asserts the difference at 63.4° within ±5 percentage points of the value measured once with the module at `19c9538`. The other inclinations are printed only.

4. **J3 by differences.** This is the e = 0.02 orbit (perigee 350 km, 51.6°, ω 90°), drag-free over 30 days. The mean method's [j3j4 on − off] at its last sample (t = 30 d exactly) is compared with the Cowell core's [degree 3 − degree 2, order 0], averaged over the last revolution, in the node, i, e cos ω and e sin ω.

   The Cowell side was measured alone first, together with its noise (the averaging window moved back by a quarter revolution, and by half):

   | Element | Increment | Noise |
   |---|---|---|
   | node | 2.0061e-4 rad | 1.3e-7 |
   | i | 1.7181e-5 rad | 1.2e-8 |
   | e cos ω | 8.1354e-4 | 2.5e-7 |
   | e sin ω | 1.1040e-3 | 9e-7 |

   Each increment is 1,000 to 1,500 times its noise, so all four can be seen, the node included. The bound is max(10 % of the increment, 3 × noise), which is 10 % for each: 2.0e-5 rad, 1.7e-6 rad, 8.1e-5 and 1.1e-4. The test measures the noise itself, and leaves out any increment under three times its noise; none is.

### The run

The two test files were run once after the bounds above were written, against the module at `19c9538`. Nothing was adjusted after the run, except the known limit's two measured values, which item 3 asks for. `npm run -s typecheck` is clean.

**`tests/astro-propagate-short-period.test.ts`: 9 of 9 pass.**
- **The j2 argument** (43 orbits at J2/2): the round trip worst is 8.6e-5 m and 2.9e-8 m/s; P11 is at 0.21 % of the halved local term at most; the proportionality is at 34.6 % of its bound at most.
- **P9:** all 84 positions give NaN, including `elementsOfState`.
- **The other cases**, for the record:

  | Case | Figure |
  |---|---|
  | P1 | 1,016 of 1,026 orbit-parts judged, worst 1.22 % of the local term |
  | P2 | 9.3e-5 m, 9.9e-8 m/s |
  | P11 | 0.995 % of its local term |
  | P3 (a) | a spreads 0.28, 5.06, 35.1, 6.11 m; the eccentricity vector turned back 8.4e-6, 1.5e-6, 3.5e-6, 1.4e-6 |
  | P3 (b) | 278.7, 154.0, 106.9, 143.4 m, against 419.1, 236.2, 164.0, 221.1 m |
  | P7 (J2 = 0) | 8.3e-9 m |

**`tests/astro-propagate-nature.test.ts`: 10 of 10 pass** (P8 is a to-do), in 210 s.

J3 by differences, the mean method's increment against the Cowell core's:

| Element | Mean method | Cowell core | Off by | Bound |
|---|---|---|---|---|
| node | 2.0148e-4 | 2.0061e-4 | 8.8e-7 | 2.0e-5 |
| i | 1.7283e-5 | 1.7181e-5 | 1.0e-7 | 1.7e-6 |
| e cos ω | 8.1281e-4 | 8.1354e-4 | −7.2e-7 | 8.1e-5 |
| e sin ω | 1.1033e-3 | 1.1040e-3 | −6.6e-7 | 1.1e-4 |

Each is within 0.6 % of its increment. Dropping J3's node-turn part would remove most of the node's increment (2.0e-4 rad against a bound of 2.0e-5), so this case should catch that break. It was not tried, because breaking the module is not this seat's to do.

The known limit, the mean method against Cowell (`critical.json`; the ten Cowell runs took 842 s):

| i | ω 45° | ω 225° |
|---|---|---|
| 60° | −5.15 % | +7.87 % |
| 62° | −10.36 % | +13.32 % |
| **63.4°** | **+33.81 %** | **−30.05 %** |
| 65° | +22.80 % | −17.60 % |
| 67° | +5.60 % | −5.91 % |

At 63.4° the two values are pinned at +33.81 % and −30.05 %, ± 5 points; the reviewer's figures were +33.5 % and −30.0 %. **The width of the affected band:** the difference is above 5 % in size everywhere from 60° to 67°, and above 10 % from 62° to 65°. The reviewer's 55° (−1.5 %) and 75° (+0.5 %) lie outside the band.

The other cases, for the record:

| Case | Figures |
|---|---|
| P4 | +0.08 to +0.44 %, −1.18 % at 550 km, +0.21 % on the measured row |
| P5 | 0.233 to 0.684 % |
| P6 | +0.01 to +0.44 % |
| P10, bounded orbits | +0.059, +0.023, +0.054, +0.022, −0.108 % |
| P10, printed rows | −0.014 % (550 km), +0.235 % (measured), −0.057 % (e = 0.02) |
| P12 (a) | −0.15, −0.86, +0.81 % |
| P12 (b) | +0.01, +0.12, +0.10 % |
| P7 | bit for bit |

**Is item 4 well posed?** Yes. All four increments are 1,000 to 1,500 times their noise, so the node was not left out.

## Task 2, after the first review

The implementer's fixes after the first independent review (verdict: pass with fixes), on `7040e33`.

**1. i = 180° exactly (Minor 6): the regular form, not a threshold.** A threshold on sin i alone does not do it. J3's di/dt is not zero on an equatorial eccentric orbit, so the first step carries i off 180° to about 1e-5 rad. There the 1/sin i of the node term is still enormous, and the node and the perigee would spin all the same.
- **What changed.** `j3Rates` now returns s·dΩ/dt = C ey cos I (1 − 15 s²/4) (`sNode`), which is regular. Where sin I < 0.5, `advance` carries the inclination vector s(cos Ω, sin Ω). Its change over a step is h (cos I · di/dt, s dΩ/dt) along and across the node. The perigee turns back by cos I times J3's turn of the node, so the eccentricity vector stays fixed in space.
- **Where sin I ≥ 0.5** the step is the same as before: I + İh and Ω + (sNode/s)h.
- **The clamp of i to [0, π] is gone** (Minor 7). An orbit carried through the equator now comes out on the other side with its node turned by 180°.
- **Samples before and after.** Mean method, 450 km, e 0.02, i = π exactly, j3j4 on, 30 days:
  - Before: i stayed clipped at π for the first 5 days while the node read 0.40, 2.94 and 3.60 rad at 0, 2.4 and 4.8 d, and then 0.33 at 6.1 d.
  - After: π − i grows smoothly (1.2e-5, 2.6e-5, 3.3e-5, 4.6e-5 … 5.5e-5 rad, then back down). The node follows the direction of that small tilt.
  - ω − Ω (the longitude of the perigee, retrograde) is identical before and after: 0.800, 1.124, 1.459, 1.631, 1.984 … 4.938 rad.
  - The lifetime figures of P4 to P12 are unchanged to the digit printed.

**2. The import cycle (Minor 8).** `stateAt`, `Elements` and `V3` moved unchanged from `front.ts` to a new `src/astro/propagate/elements.ts`. `front.ts` re-exports them, so its interface is the same. `short-period.ts` imports them from there and nothing from `front.ts`. P7's first half is still bit for bit (C01, C02, 34 PF-16 rows).

**3. Comments.** The inclination's step is described in `advance`'s comment (above). The comment of `dragMakeupPerYear` (`src/orbit/disposal.ts`) now says that each point is moved by J2's short-period radius, since `o` holds mean elements and J2 is on. Its code is untouched.

**4. The natures of Cowell-only tests (the ruling).** Only `state` values were changed. Each `'mean'` below became `'osculating'`:
- `tests/propagator.test.ts`, line 68 (the mean run) and line 75 (the Cowell run) of "turns the plane": the two methods are compared, so both take the same nature.
- `tests/propagator.test.ts`, line 82: Cowell only (forces off).
- `tests/propagator.test.ts`, lines 91 and 97 (the station): the two methods are compared.
- `tests/propagator.test.ts`, lines 124, 132 and 140: Cowell only.
- `tests/integrator-convergence.test.ts`, line 88: Cowell only.

`tests/propagator.test.ts` line 112 (the CubeSat, mean method only) stays `'mean'`. The other Cowell calls of my Task 2 commit were already `'osculating'`.

**5. Two more breaks, each undone.**
- **J3's node turn dropped** (`sNode` = 0): "J3 by differences" fails on the node. The mean method's increment is 1.0177e-4 against the Cowell core's 2.0061e-4; the miss of 9.88e-5 compares with a bound of 2.01e-5.
- **`j2` read only as zero or not** (the field's J2 used for any j2 ≠ 0): "the j2 argument" fails on proportionality, by 5,004.8 m against 14.4 m (6,600 km, e 0, 0.01°). Everything else passes.
- A first version of this break also ignored j2 = 0 in `radiusShortPeriod`. It made P7 fail as well (10,009.5 m against 1e-6 m), and it is not counted.

**6 (a). The ballistic fit is faster because it converges.** I ran `ballisticFromSets` on the Starshine pair, with each `propagate` call logged, in a scratch worktree of `origin/main` (`afe38da`, since removed) and on this branch.
- **On main:** 62 calls, 11.9 s, B = 0.009366075852 m²/kg. After 15 calls B is settled to 5 digits. The secant search then runs to its cap of 60 iterations, because |g| never falls under 1e-4. The time to the target jumps between 258.3, 258.5 and 258.8 d (0.08 %, about 8e-4 in g) for changes of B in the 6th digit, because the first-order step's sequence changes discretely.
- **Now:** 11 calls, 3.4 s, B = 0.009185233221 m²/kg (−1.93 %). The midpoint step makes that dependence smooth enough for |g| < 1e-4 after nine secant steps.
- Each call takes 1.6 to 2 times longer than on main (about 350 ms against about 190 ms). Its steps are 679 against 685, and each run ends at re-entry near 258 d in both trees.
- This is an honest consequence of the change: a convergent root search replacing one that stalled on noise.
- The change of B is the fit absorbing the new radius term, as the plan's §3.4 predicted. It is to be re-recorded (M17's 0.009366074979 moves).

**6 (b). Circular orbits at the critical inclination.** 100 kg, C_D 2.2, ECSS moderate, the field beyond J2 on; mean method from the osculating state against the Cowell method with `untilDown`.

| Orbit | Cowell (d) | Mean (d) | Difference |
|---|---|---|---|
| 400 km, 63.4°, 1 m² | 166.580 | 167.059 | +0.29 % |
| 400 km, 65°, 1 m² | 167.698 | 167.237 | −0.28 % |
| 600 km, 63.4°, 10.632 m² | 395.127 | 399.789 | +1.18 % |
| 600 km, 65°, 10.632 m² | 398.709 | 397.962 | −0.19 % |

The area at 600 km was chosen with the mean method at 63.4° for 400 days. A circular orbit is touched little: 1.18 % at most, against +33.8 % and −30.1 % at e = 0.05. The 600 km, 63.4° case is the largest of the four, consistent with the longer life giving the critical term more time.

**Runs, once before hand-off.**
- `npm run -s typecheck`: clean.
- `npx vitest run` on nine files: `astro-propagate-short-period`, `astro-propagate-nature`, `orbit-handoff-nature`, `playground-lifetime-handoff`, `eop-table`, `eop-callers`, `astro-propagate-cowell`, `astro-propagate-units`, `architecture`. Result: 9 files, 89 passed, 1 to-do (P8), 234 s.
- No existing pinned test was run.

### After the second review

Two findings: with a plan active and not adopted, `openLifetime` never read the kept entry state (before the first burn the orbit's osculating Kepler state went over as mean); and nothing tested the entry state's lifecycle. New: `tests/playground-entry-state.test.ts` and case D in `tests/playground-lifetime-handoff.test.ts`.

**Interface fixed.**
- A: `entryStateAfter(way, source): { r: Vec3; v: Vec3; jd } | null` in `src/orbit/playground-model.ts`. `way` is 'handoff' (source: the `OrbitHandoff`; its state when `handoffNature` is osculating, else null), 'sky' (source: the sky `Orbit`; `stateAt(orbit, 0, false)` at `orbit.jd0`), or 'preset', 'edit', 'apsis', 'repeat', 'thai', 'adopt', 'adoptReached', 'tour' (source null; result null).
- B: `lifetimeHandoffWithPlan(orbit, t, j2, entry, plan: Plan | null)`: no plan, or a plan with an entry state kept and `t` before the plan's first burn (its first segment, no spiral begun): `lifetimeHandoff(orbit, t, j2, entry)`; otherwise `stateOnPlan` as 'mean' (`jd = orbit.jd0 + t / 86400`).

**Ways in, from today's source** (`playground.ts`): the default orbit (field initializer; a preset: mean); `choosePreset` (preset, via `setOrbit`); `set(patch)` and the typed fields and sliders (edit, via `setOrbit`); the two apsis drags (`setOrbit`); the repeat tool (`setOrbit`); `showThai` (`setOrbit`); `adopt` and `adoptReached` (`setOrbit`); `applyTourStep` (assigns `this.orbit` itself: tour, or `loadHandoff` for a tour that shows the hand-off); `loadHandoff` (from `setHandoff`, the preset menu's HANDOFF entry and the tour); `fromSky` (`setOrbit`, then the entry state). All are classified by the plan's rule; none is unclassified. Those that assign `this.orbit` directly: `setOrbit`, `loadHandoff`, `applyTourStep`; `fromSky` sets the entry state.

**Guard C** reads the source text (`import.meta.glob ?raw`): every `this.orbit =` and `this.entryState =` is in `setOrbit`, `loadHandoff`, `fromSky` or `applyTourStep`; each of the four calls `entryStateAfter(`; `openLifetime` calls `lifetimeHandoffWithPlan(`. Brittle if a method header spans lines or sits at another indent, an assignment goes through an alias, or the call goes through a differently named wrapper. It checks that the decision is made by the function, not that it is right at run time; a journey (flight hand-off, edit a field, open the dialog: the request's state is the edited orbit's Kepler state, unedited the converted one) would, and none is written.

**How each fails today:** A (11 cases), B (4 cases): `entryStateAfter is not a function`, `lifetimeHandoffWithPlan is not a function`. C: the five call checks fail (the functions are not called); the two "assignment only in allowed methods" checks pass today and must keep passing. D fails because `lifetimeHandoff` falls back to the unconverted state: finite numbers, not NaN. Typecheck: two errors, the two missing exports of `playground-model`.

## Task 3, after the second review

1. **The hand-over with a plan.** `lifetimeHandoffWithPlan(orbit, t, j2, entry, plan)` (`src/orbit/playground-model.ts:127`): no plan, or an entry state kept and `t` before the first burn (the least of the burns' times, the second segment's start and the spiral's start): `lifetimeHandoff`; otherwise `stateOnPlan`, 'mean'. `openLifetime` (`src/ui/orbit/playground.ts:915`) calls it with `this.activePlan`.
2. **The entry state's rule.** `entryStateAfter(way, source)` (`playground-model.ts:146`). Every place the entry state is now decided, in `playground.ts`: `fromSky` (305, 'sky'), `loadHandoff` (376, 'handoff'), `setOrbit` (392, 'edit': every edit, preset, apsis drag, repeat tool, Thai satellite, `adopt`, `adoptReached` are null), `applyTourStep` (509, 'tour'). Behaviour is unchanged for every way in.
3. **A state that cannot be converted.** `lifetimeHandoff` (`playground-model.ts:104`) returns NaN in all six numbers. What the dialog then does, from a scratch run of the propagator and a reading of `src/ui/lifetime.ts`: nothing throws; the mean method returns lifetime null with null samples, so `resultView` writes "stays up" with `(null / 1000).toFixed(0)` = "0" km perigee and apogee and empty charts; the Cowell method returns a lifetime of 2.8e-8 s. That is a wrong-looking verdict. **Reported, not patched, as asked.** It is unreachable today: the entry state is a flight's state (`parseHandoff` refuses a non-finite one) or an SGP4 point, and `meanFromOsc` gives NaN only for non-finite input.
4. **A mean state read without losing its angles.** `src/astro/propagate/front.ts:380` reads a mean state (or any state with J2 off) with `elementsOfState`; `elementsOf` is unchanged (the Cowell path's samples), and the stray blank line is gone. Mean method, 'mean' state, J2 and drag, ECSS moderate, 100 kg, 1 m^2, before to after: 400 km, 51.6 degree circle 15542126.608917128 s to 15542126.608917490 s (2.3e-14 relative); e = 0.02, 51.6 degrees 101714766.48987183 s to the same (0); i = 0, e = 0.01: perigee argument 0 degrees 8974756.40989 to 8974756.41076 s (1e-10), and 90 degrees 8974756.40989 to 9084981.43726 s (+1.2 %: the perigee's direction is kept now; before, both gave the same lifetime to 3e-7 s).
5. **`parseHandoff`** (`src/orbit/handoff.ts:215`) returns null for an `elements` that is neither 'mean' nor 'osculating' (absent is accepted), as it does for its other bad fields.

**The break.** The clear in `setOrbit` removed: `tests/playground-entry-state.test.ts` "setOrbit calls entryStateAfter" fails (1 of 22); nothing else fails, since the guard reads text. Restored.

**Runs.** typecheck clean. Ten files, 110 of 110: orbit-handoff-nature, playground-lifetime-handoff, playground-entry-state (22), eop-table, eop-callers, astro-propagate-short-period, astro-propagate-cowell, astro-propagate-units, architecture, workspace-legacy-readers. astro-propagate-nature: 10 passed, 1 todo. The short-period figures were not compared digit by digit with the earlier section; the tests pass.

## Task 5: the zonals beyond J2, the checks

> Written on 2026-12-03 by the reference author, on `claude/s20-pa-p-s1` at `0d6ed6a`, after the owner's decision "6.ข": the limit near the critical inclination is repaired before the merge, not pinned. Tests, fixtures, generators and this report only. The changed parts of `front.ts` and `short-period.ts` were not opened. Every bound below was written here before anything was run against the module. Every pre-check was made with the Cowell core alone.

### The design (the orchestrating session's ruling, built by Task 5's implementer)

With `forces.j3j4` on, the mean method carries the first-order averaged rates of every zonal of the field from degree 3 to 20 (order 0).

- **How the rates are found.** By numerical quadrature over one revolution of Gauss's variational equations. The zonal acceleration is evaluated on the mean ellipse: the field's own evaluation with its C̄(2,0) and all tesserals left out, less the central term.
- **How they are written.** For the eccentricity vector, the inclination and the node, so that a circular or equatorial orbit is no singularity.
- **What they replace.** The analytic J3 rates (`j3Rates`), since J3 is one of the zonals.
- **The semi-major axis** has no rate from them: the force is conservative.
- **J2** keeps its analytic secular rates and its short-period radius in the drag. No second-order J2 term is added.
- **The switch.** The `j3j4` box alone decides it, with J2 on or off, as before.

The reason: at 63.4° J2's perigee rate and J3's forcing vanish together. The perigee then stands still, and the odd zonals beyond J3 move the eccentricity vector secularly. Section 9 measured this as +33.8 % and −30.1 % at perigee 300 km, e = 0.05, and above 5 % from 60° to 67°.

### Z0, the pre-check (Cowell core alone)

`make_zonals.mjs` → `zonals.json` (`z0`), at `0d6ed6a`. The critical orbit of `critical.json`: perigee 300 km, e = 0.05, 63.4°, 100 kg, 1 m², ECSS moderate, from JD 2460389.5 + 0.5. `propagateCowell` was run with NRLMSISE-00 drag and `stop: 'reentry'`. Lifetimes in days, with the wall time of each run:

| field | ω 45° | ω 225° |
|---|---|---|
| 2×0 | 587.326 (46 s) | 590.349 (51 s) |
| 3×0 | 584.727 (53 s) | 593.175 (53 s) |
| 5×0 | 512.527 (55 s) | 651.994 (65 s) |
| 7×0 | 441.486 (47 s) | 872.081 (91 s) |
| 20×0 | 432.287 (49 s) | 830.559 (94 s) |
| 20×20 | 431.042 (60 s) | 833.744 (106 s) |

What this shows:

- **The zonals carry the effect.** J3 barely moves the lifetime here (−0.4 % and +0.5 %), as the design's reasoning says: at 63.4° its forcing vanishes. J5 moves it by −12 % and +10 %, J7 by a further −14 % and +34 %, and the zonals from 8 to 20 by −2 % and −5 %.
- **The stop rule is not met.** The tesserals leave +0.29 % (ω 45°) and −0.38 % (ω 225°): 20×0 against 20×20 is well inside 1.5 %, so nothing stopped.
- **The room for Z1 at 63.4°** is 3 % less those 0.3 to 0.4 %, less whatever a first-order averaged theory leaves to the 20×0 run. The pre-check of §3.1 measured that last part at 0.2 % on a J2-only orbit; on these orbits it cannot be measured before the term exists.
- **The 20×20 runs** equal `critical.json`'s front runs (431.042 and 833.744 days), as they must.

The generator ran for 13 minutes in all (Z0 about 12, Z2 about 1).

### The checks and their bounds

- **Z1** (`tests/astro-propagate-nature.test.ts`). The ten orbits of `critical.json` (60°, 62°, 63.4°, 65°, 67° at ω 45° and 225°): the mean method from the osculating state against the Cowell method, both with the field beyond J2 on. Bound: **3 % each**, the bound of P4 and P12.
  - It replaces the case `known limit (PA-P): …` and its printed rows, which are deleted.
  - **3 % at 63.4° cannot be shown meetable before the term exists**, as P12 (a) could not. Z0 says the zonals alone are within 0.4 % of the whole field there, so the room is what the averaged first-order rates leave over 430 to 830 days of a perigee that is standing still.
- **Z2**, the zonals by differences, which replaces "J3 by differences" with the same method. Over 30 days without drag: the mean method's [j3j4 on − off] at its last sample (t = 30 d), against the Cowell core's [20×0 − 2×0], averaged over the last revolution (96 instants). The elements are the node, i, e cos ω and e sin ω.
  - **The orbits:** (a) perigee 350 km, e = 0.02, 51.6°, ω 90°; (b) the critical orbit at ω 45°; (c) a = R + 700 km (R = 6,378,137 m), e = 0.001, 98.19°, ω 90°, near the frozen condition. For (c) "700 km" was read as the semi-major axis less R; the orbit is near-circular either way.
  - **Bound, per increment:** max(10 % of the increment, 3 × the Cowell side's noise). The noise is the change of the increment when the averaging window is moved back a quarter revolution. An increment under three times its noise is not judged, and is named.
  - **The Cowell side, measured first** (`zonals.json`):

    | Orbit | node, rad | i, rad | e cos ω | e sin ω |
    |---|---|---|---|---|
    | (a) | 1.9241e-3 (noise 1.1e-6) | 1.8740e-5 (1.9e-8) | 8.6672e-4 (3.6e-7) | 1.2786e-3 (9.2e-7) |
    | (b) | 1.8096e-3 (9.9e-7) | −7.3597e-6 (4.4e-10) | 5.0889e-4 (2.9e-7) | −6.7096e-5 (5.2e-8) |
    | (c) | −1.0527e-3 (6.3e-7) | 1.2717e-7 (2.2e-9) | −1.1777e-3 (9.4e-8) | 1.2324e-3 (1.2e-6) |

    Each increment is 57 to 16,900 times its noise, so all twelve are judged, each at 10 %. The node's increment is now ten times §9's J3 alone (1.9e-3 against 2.0e-4 rad on (a)). It is mostly J4's secular node rate, which the design carries as one of the zonals.
- **Z3.** With drag off and j3j4 on, the mean method's semi-major axis after 30 days equals its start within **1 m**, on the three orbits of Z2.
  - Expected size: zero to rounding if the design gives the zonals no rate in a, as it says.
  - If the implementer instead integrated Gauss's da equation by quadrature, its average over a revolution of a smooth periodic integrand would be exponentially small in the number of points. With 24 points it would be of the order of 1e-9 of the zonal term's size in a, so micrometres over the 30-day run.
- **Z4.** Nothing else changes. P1 to P3, P7, P9, P11, and P4, P5, P6, P10 and P12 keep their cases and bounds unchanged. P12 (a) now tests the zonals to 20 against the whole field at 51.6°, at 3 %.
- **Z5** (printed, not asserted). The mean method's lifetime on the seven P4 orbits and the three P12 orbits, against §9's run with J3 alone, and its wall time on each, the 400 km, 51.6° case included.

**P8, a ruling of the orchestrating session of 2026-12-03, recorded before the held-out lifetimes are opened.** P8's spread bound over the eight first-revolution states is **1.0 %**, not the plan's 0.5 %, for the reason of P5's amendment: the tesseral terms that a J2 theory does not remove. Its first bound, 3 % plus PA-R's bound for the Cowell method, is unchanged. P8 stays an `it.todo`.

### The run

Run once after the bounds above were written, against the module at `0d6ed6a`, which still carries J3 alone. Nothing was adjusted. `npm run -s typecheck` is clean.

**`tests/astro-propagate-short-period.test.ts`: 9 of 9 pass** (unchanged; Z4).

**`tests/astro-propagate-nature.test.ts`: 9 pass, 2 fail as expected, P8 a to-do; 174 s.** P4, P5, P6, P7, P10 and P12 give the figures of §9 unchanged.

**Z1 fails on all ten orbits, as expected before the term exists.** The mean method against the Cowell method:

| i | ω 45° | ω 225° |
|---|---|---|
| 60° | −5.15 % | +7.87 % |
| 62° | −10.36 % | +13.32 % |
| 63.4° | +33.81 % | −30.05 % |
| 65° | +22.80 % | −17.60 % |
| 67° | +5.60 % | −5.91 % |

**Z2 fails on 10 of its 12 increments**, as expected while the mean method carries J3 alone. The mean method's increment less the Cowell core's, against the bound:

| Orbit | node | i | e cos ω | e sin ω |
|---|---|---|---|---|
| (a) e = 0.02, 51.6° | −1.72e-3 against 1.92e-4 (fails) | −1.46e-6 against 1.87e-6 (passes) | −5.39e-5 against 8.67e-5 (passes) | −1.75e-4 against 1.28e-4 (fails) |
| (b) critical, ω 45° | −1.53e-3 against 1.81e-4 (fails) | 7.28e-6 against 7.36e-7 (fails) | −5.00e-4 against 5.09e-5 (fails) | 6.26e-5 against 6.71e-6 (fails) |
| (c) 700 km, 98.19° | 1.05e-3 against 1.05e-4 (fails) | −3.89e-7 against 1.27e-8 (fails) | 1.37e-4 against 1.18e-4 (fails) | −1.38e-4 against 1.23e-4 (fails) |

On (b) the mean method's eccentricity-vector increment is under 2 % of the Cowell core's, which is the defect itself. The node fails on every orbit because J4's secular node rate is not carried today.

**Z3 passes**: the mean semi-major axis is unchanged to the last digit (0 m) on all three orbits.

**Z5**: unchanged today (0.000 %) on all ten orbits, as it must be until the term exists. The mean method's time is 170 to 360 ms a lifetime, 270 ms on the 400 km, 51.6° case.

**Ill-posed:** nothing found. Z0 leaves 2.6 to 2.7 % of room at 63.4° for what a first-order averaged theory leaves, which cannot be measured before the term exists.

## Task 5: the implementation

> The implementer's part of Task 5, on 2026-12-04, on `claude/s20-pa-p-s1` over the reference author's `c5319ef`. Nothing under `tests/` was edited, and no expected value was read in order to fit anything. **One of Z2's twelve increments fails (the inclination on orbit (c)); stop rule 2 was met there and nothing was adjusted.** The figures and what was measured about it are in "The stop" below. Every other case of the two test files passes.

### What was built

- **`src/astro/propagate/zonal-rates.ts`** (new, 91 lines), two functions.
  - `zonalPull(r, u)`: the pull of the zonals of degree 3 to 20 at the distance r and the sine u of the latitude. With U = (GM/r) Σ C(n,0) (R/r)ⁿ Pn(u) it returns ∂U/∂r (`radial`) and (1/r) ∂U/∂u (`axial`); the acceleration is `radial` · r̂ + `axial` · (ẑ − u r̂). Legendre's polynomials and their derivatives come from n Pn = (2n − 1) u Pn−1 − (n − 1) Pn−2 and Pn′ = n Pn−1 + u Pn−1′. The coefficients are read from `EGM2008_20` when the module loads (C(n,0) = √(2n + 1) C̄(n,0)); no number of the field is written a second time. C̄(2,0), the tesserals and the central term are not in it.
  - `zonalRates(el)`: the averages over one revolution of the mean ellipse of Gauss's equations, written for ex = e cos ω and ey = e sin ω, the inclination and sin I dΩ/dt. With S = ∂U/∂r, T = g sin I cos θ, W = g cos I (g the `axial` part, θ the argument of latitude), p = a(1 − e²) and h = √(GM p):
    - dex/dt = [p S sin θ + T ((p + r) cos θ + r ex)] / h
    - dey/dt = [−p S cos θ + T ((p + r) sin θ + r ey)] / h
    - dI/dt = r cos θ W / h, and sin I dΩ/dt = r sin θ W / h
    - Nothing is divided by e or by sin I. The node's share of the perigee's turn (−cos I dΩ/dt) is left out of the first two, because `advance` already applies it, as it did for J3.
- **`src/astro/propagate/front.ts`** (22 lines added, 46 removed). `j3Rates` and `J3_FIELD` are deleted; nothing else used them. `meanRates` calls `zonalRates` when `forces.j3j4` is on, whether J2 is on or off, and returns the same four numbers in the same fields (`fx`, `fy`, `di`, `sNode`). `advance` is the same code: one local name changed (`nodeJ3` to `nodeZonal`) and the comments now say "the zonals". J2's secular rates, its short-period radius in the drag, the step and the midpoint are untouched. The semi-major axis has no rate from the zonals. With `forces.j3j4` off `zonalRates` is not called, and P7's first half passes bit for bit.
- **`scripts/verification/change-map.json`** was not touched: the rule's path `src/astro/propagate/**` already covers the new file, and the only base file it imports (`egm2008-20.ts`) is in the rule's list.

### The evaluator against the field's own

A one-off probe in the scratchpad (not kept): `zonalPull`, turned to a Cartesian vector, against `fieldAcceleration` of the base less the central term GM r / r³. Two zonal-only sets were given to the field's evaluator: the field's own coefficients with every tesseral and C̄(2,0) set to zero, summed to 20 × 20; and the field with only C̄(2,0) set to zero, summed to 20 × 0. Both gave the same figures to the digits shown.

| r km, latitude °, longitude ° | difference, m/s² | zonal pull, m/s² | relative |
|---|---|---|---|
| 6678, 0, 10 | 2.11e-15 | 4.142e-5 | 5.1e-11 |
| 6678, 51.6, 200 | 3.90e-16 | 5.370e-5 | 7.3e-12 |
| 6678, −63.4, 75 | 2.16e-15 | 4.071e-5 | 5.3e-11 |
| 7078, 89.9, 0 | 2.53e-16 | 1.268e-4 | 2.0e-12 |
| 7078, −90, 0 | 1.30e-16 | 3.617e-5 | 3.6e-12 |
| 6578, 28.5, 310 | 2.83e-15 | 6.133e-5 | 4.6e-11 |
| 26560, 45, 120 | 2.80e-17 | 3.915e-8 | 7.2e-10 |
| 6400, −15, 33 | 3.33e-15 | 4.781e-5 | 7.0e-11 |

The differences are the rounding of the field's side: its sum carries the central term (8 to 10 m/s² at these heights, whose last bit is 1e-15 m/s²), which the probe then takes away.

**J3 alone against the closed form it replaces.** The same quadrature with only degree 3, against the deleted `j3Rates` (Brouwer's closed form), on the five orbits of the table below: the largest difference of the four rates over the largest rate is 5.1e-16, 4.9e-15, 9.5e-16, 6.1e-16 and 4.9e-16. So the Gauss equations as written here and the rule for the node's share agree with the analytic rates to rounding.

### The quadrature: 48 equal steps of the true anomaly

The time average needs the weight dM = (r/a)² dν / √(1 − e²) in the true anomaly ν, or dM = (r/a) dE in the eccentric anomaly E. The probe computed the four rates with N points in each variable and compared them with 384 points in ν. Each figure is the largest difference of the four rates over the largest of the four.

| Orbit | variable | N = 12 | 24 | 36 | 42 | 48 | 96 | 192 |
|---|---|---|---|---|---|---|---|---|
| (a) perigee 350 km, e 0.02, 51.6°, ω 90° | ν | 4.3e-1 | 3.2e-6 | 7.5e-16 | 7.3e-16 | 9.0e-16 | 4.5e-16 | 6.0e-16 |
| | E | 4.5e-1 | 3.5e-5 | 1.0e-15 | 9.0e-16 | 7.5e-16 | 7.5e-16 | 6.0e-16 |
| (b) perigee 300 km, e 0.05, 63.4°, ω 45° | ν | 5.7e-1 | 3.6e-4 | 1.6e-15 | 1.9e-15 | 1.5e-15 | 1.7e-15 | 8.1e-16 |
| | E | 6.3e-1 | 4.5e-3 | 2.7e-13 | 1.1e-15 | 7.5e-16 | 9.8e-16 | 1.8e-15 |
| (c) a = R + 700 km, e 0.001, 98.19°, ω 90° | ν | 6.1e-1 | 2.1e-8 | 4.2e-16 | 2.7e-15 | 1.3e-15 | 8.8e-16 | 1.3e-15 |
| | E | 6.1e-1 | 2.5e-7 | 2.4e-15 | 2.0e-15 | 1.8e-15 | 1.1e-15 | 1.9e-15 |
| (d) perigee 300 km, e 0.3, 51.6°, ω 30° | ν | 3.7e-1 | 1.0e-3 | 2.2e-13 | 2.0e-15 | 1.8e-15 | 4.5e-15 | 2.5e-15 |
| | E | 3.4e-1 | 4.6e-2 | 1.8e-4 | 1.7e-6 | 7.7e-9 | 3.0e-15 | 2.5e-15 |
| (e) perigee 300 km, e 0.7, 28.5°, ω 200° | ν | 1.1e-1 | 1.2e-5 | 2.5e-14 | 1.1e-15 | 8.5e-16 | 2.1e-16 | 1.4e-15 |
| | E | 4.6e-1 | 1.8e-1 | 2.7e-2 | 6.5e-3 | 1.2e-3 | 1.2e-12 | 2.3e-15 |

- **The rule chosen: 48 equal steps of ν**, starting at the perigee. From 42 points on, the result in ν is at rounding at every eccentricity, e = 0.7 included. In E the same number of points leaves 7.7e-9 at e = 0.3 and 1.2e-3 at e = 0.7.
- **Why ν is exact.** After the weight, the integrand of degree n is a trigonometric polynomial in ν: (1 + e cos ν)ⁿ from the powers of 1/r, degree n from Pn (or n − 1 from its derivative) and the factors sin θ and cos θ. Its degree is at most 2n + 1, which is 41 for degree 20. A rule of N equal steps gives the mean of such a polynomial exactly when N is more than its degree, so 42 is the least number and 48 leaves a margin. The table shows it: 36 is not yet at rounding at e = 0.3 (2.2e-13), 42 and 48 are.
- 24 points would not do: 3.6e-4 on the critical orbit and 1.0e-3 at e = 0.3.
- The module's `zonalRates` equals the probe's 48-point figure to 1e-15 on all five orbits. The same quadrature of Gauss's equation for a gives −8.7e-19 to −5.6e-18 m/s on the five orbits, which is rounding, so leaving the rate of a out loses nothing.

### The checks

`npx vitest run tests/astro-propagate-nature.test.ts tests/astro-propagate-short-period.test.ts --disableConsoleIntercept`, run twice on the final code (the lifetimes and increments were equal to the digit in both): **19 pass, 1 fails (Z2 and Z3, on one increment), P8 a to-do**; the nature file took 172 s on the quiet machine and 230 s beside another job. `npm run -s typecheck` is clean. `package.json` has no lint script, so none was run.

**Z1: all ten within 3 %.** The mean method against the Cowell method, as printed, with the figure before this task beside it:

| Orbit | Cowell | mean | off | before |
|---|---|---|---|---|
| 60°, ω 45° | 620.605 d | 619.792 d | −0.13 % | −5.15 % |
| 60°, ω 225° | 519.316 d | 522.134 d | +0.54 % | +7.87 % |
| 62°, ω 45° | 672.407 d | 668.737 d | −0.55 % | −10.36 % |
| 62°, ω 225° | 491.647 d | 493.860 d | +0.45 % | +13.32 % |
| 63.4°, ω 45° | 431.042 d | 426.496 d | −1.05 % | +33.81 % |
| 63.4°, ω 225° | 833.744 d | 818.029 d | −1.88 % | −30.05 % |
| 65°, ω 45° | 508.742 d | 505.781 d | −0.58 % | +22.80 % |
| 65°, ω 225° | 630.385 d | 629.999 d | −0.06 % | −17.60 % |
| 67°, ω 45° | 593.416 d | 594.892 d | +0.25 % | +5.60 % |
| 67°, ω 225° | 562.253 d | 562.512 d | +0.05 % | −5.91 % |

The worst is −1.88 %, 63 % of the bound. Stop rule 1 was not met, so its diagnostic (the perigee's drift under 2×0) was not made.

**Z2: eleven of twelve increments pass; one fails.** As printed: the Cowell core's increment, the mean method's, the difference against the bound, and the difference as a share of the bound.

| Orbit | element | Cowell (noise) | mean | difference | bound | share |
|---|---|---|---|---|---|---|
| (a) e 0.02, 51.6° | node | 1.9241e-3 (1.12e-6) | 1.9168e-3 | −7.285e-6 | 1.92e-4 | 3.8 % |
| | i | 1.8740e-5 (1.92e-8) | 1.8779e-5 | 3.874e-8 | 1.87e-6 | 2.1 % |
| | e cos ω | 8.6672e-4 (3.64e-7) | 8.6777e-4 | 1.045e-6 | 8.67e-5 | 1.2 % |
| | e sin ω | 1.2786e-3 (9.23e-7) | 1.2787e-3 | 1.580e-7 | 1.28e-4 | 0.1 % |
| (b) critical, ω 45° | node | 1.8096e-3 (9.90e-7) | 1.7915e-3 | −1.810e-5 | 1.81e-4 | 10.0 % |
| | i | −7.3597e-6 (4.35e-10) | −7.9053e-6 | −5.456e-7 | 7.36e-7 | 74.1 % |
| | e cos ω | 5.0889e-4 (2.93e-7) | 5.0596e-4 | −2.936e-6 | 5.09e-5 | 5.8 % |
| | e sin ω | −6.7096e-5 (5.17e-8) | −6.8691e-5 | −1.595e-6 | 6.71e-6 | 23.8 % |
| (c) 700 km, 98.19° | node | −1.0527e-3 (6.25e-7) | −1.0671e-3 | −1.440e-5 | 1.05e-4 | 13.7 % |
| | **i** | 1.2717e-7 (2.23e-9) | −2.7106e-7 | **−3.982e-7** | **1.27e-8** | **31 times: fails** |
| | e cos ω | −1.1777e-3 (9.37e-8) | −1.1722e-3 | 5.431e-6 | 1.18e-4 | 4.6 % |
| | e sin ω | 1.2324e-3 (1.21e-6) | 1.2353e-3 | 2.933e-6 | 1.23e-4 | 2.4 % |

Not judged (under three times the noise): none. Before this task ten of the twelve failed; the inclination on (c) was one of them, off by −3.890e-7 with J3 alone.

**Z3 passes**: the mean semi-major axis after 30 days less its start is 0.000e+0 m on all three orbits.

**Z5** (printed, not asserted): the mean method against the report's run with J3 alone, and the time of each run inside the test.

| Orbit | mean | with J3 alone | change | time |
|---|---|---|---|---|
| 400 km, 0.5° | 135.766 d | 135.764 d | +0.001 % | 222 ms |
| 400 km, 28.5° | 145.188 d | 145.232 d | −0.031 % | 247 ms |
| 400 km, 51.6° | 160.016 d | 160.210 d | −0.121 % | 280 ms |
| 400 km, 98° | 153.983 d | 154.554 d | −0.370 % | 292 ms |
| 300 km, 51.6° | 90.648 d | 90.815 d | −0.184 % | 331 ms |
| 550 km, 51.6° | 94.948 d | 94.983 d | −0.037 % | 175 ms |
| 400 km, 51.6°, measured | 101.695 d | 101.916 d | −0.217 % | 275 ms |
| e 0.02, ω 0° | 380.398 d | 379.983 d | +0.109 % | 369 ms |
| e 0.02, ω 90° | 449.527 d | 446.739 d | +0.624 % | 344 ms |
| e 0.02, ω 270° | 411.593 d | 414.548 d | −0.713 % | 331 ms |

**The P-cases all pass; none that passed before fails.** Where a figure moved (before → after):

| Check | Bound | Before | After |
|---|---|---|---|
| P4 (0.5°, 28.5°, 51.6°, 98°, 300 km, 550 km, measured) | 3 % | +0.44, +0.33, +0.14, +0.36, +0.08, −1.18, +0.21 % | +0.44, +0.30, +0.02, −0.01, −0.10, −1.22, −0.01 % |
| P5, same order | 1.0 % | 0.684, 0.386, 0.307, 0.233, 0.391, 0.323, 0.449 % | 0.692, 0.369, 0.337, 0.291, 0.328, 0.302, 0.641 % |
| P6, same order | 3 % | +0.44, +0.22, +0.22, +0.31, +0.11, +0.26, +0.01 % | +0.46, +0.19, +0.12, +0.11, −0.02, +0.07, +0.10 % |
| P10 (0.5°, 28.5°, 51.6°, 98°, 300 km) | 0.2 % | +0.059, +0.023, +0.054, +0.022, −0.108 % | +0.059, +0.024, +0.041, **−0.122**, −0.107 % |
| P10, printed rows (550 km, measured, e 0.02) | none | −0.014, +0.235, −0.057 % | −0.030, +0.068, +0.016 % |
| P12 (a) (ω 0°, 90°, 270°) | 3 % | −0.15, −0.86, +0.81 % | −0.04, −0.24, +0.09 % |
| P12 (b) | 3 % | +0.01, +0.12, +0.10 % | unchanged (j3j4 off) |

- **P10 at 98° moved from 11 % to 61 % of its bound** (+0.022 % to −0.122 %). It passes. The default run takes 654 steps and the finer one 2,018.
- P7: C01, C02 and the 34 PF-16 rows bit for bit; with J2 off the two natures give the same answer in both methods.
- The short-period file (P1, P2, P3, P7's second half, P9, P11) is unchanged to the digit, as it must be: `short-period.ts` was not touched. P1 worst 1.22 % of the local term with 1,016 of 1,026 parts judged, P2 9.26e-5 m and 9.89e-8 m/s, P11 0.995 %.

### The stop: the inclination on orbit (c) (stop rule 2)

**The figures.** On (c) the Cowell core's increment of the inclination is +1.2717e-7 rad (noise 2.23e-9), the mean method's −2.7106e-7 rad, the bound 1.27e-8 rad (10 % of the increment). The miss is 3.98e-7 rad, about 2.8 m at the orbit's radius.

**Why I am sure of the term.** The evaluator equals the field's to rounding; the quadrature is exact; J3 alone equals the closed form to rounding; the other eleven increments are inside their bounds, seven of them under 6 % of the bound.

**What the miss is, measured.** It is not a rate. The two Cowell runs of the check (20×0 and 2×0) start from the same osculating state. Under 20×0 that state also carries the short-period terms of the zonals beyond J2, so its mean elements differ from the 2×0 run's from the first revolution on, by an amount that does not grow. The mean method's two runs (j3j4 on and off) start from the same mean elements, because `meanFromOsc` is a J2 theory by design, so its difference has no such offset. Two measurements, both in the scratchpad and not kept:

- *The Cowell core alone, the fixture's averaging moved to the start* (96 instants of one revolution, 20×0 less 2×0, from the fixture's own states):

  | Orbit | i, revolution 1 | i, revolution 2 | i, last revolution (fixture) |
  |---|---|---|---|
  | (a) | 2.803e-8 | 2.827e-8 | 1.8740e-5 |
  | (b) | 5.567e-7 | 5.388e-7 | −7.3597e-6 |
  | (c) | **3.948e-7** | **3.948e-7** | 1.2717e-7 |

  On (c) the difference is +3.948e-7 rad in the first revolution, before any time has passed, and the same in the second.
- *The offset predicted at first order*: the integral of Gauss's equations under `zonalPull` along the mean ellipse from the epoch, less its mean rate, averaged over the revolution. For the inclination it gives +2.662e-8 (a), +5.661e-7 (b) and **+3.932e-7** (c), against the core's 2.803e-8, 5.567e-7 and 3.948e-7. For e sin ω on (c) it gives −5.025e-6 against the core's −5.042e-6 in the first revolution.

**The rate itself agrees.** Taking the core's change from its first revolution to its last as the rate's part: on (c) −2.676e-7 rad against the mean method's −2.711e-7, a difference of 3.5e-9 rad (1.3 %, and 1.6 times the noise). On (b) −7.916e-6 against −7.905e-6 (0.14 %); on (a) 1.8712e-5 against 1.8779e-5 (0.36 %). The core's span is one revolution shorter than 30 days (0.23 %), which was not corrected for.

**Why only this increment fails.** The offset is of the size of the zonals' short-period terms, 3e-8 to 6e-7 rad in the inclination, whatever the increment is. On (c) the increment is small, because the orbit is near the frozen condition and the averaged rate of the inclination follows e cos ω, which starts at zero; 10 % of it is 1.3e-8 rad, thirty times less than the offset. On (b) an offset of the same size (5.6e-7) leaves a miss of 74 % of the bound, which passes; on (a) it is 2 %.

**What is for others to rule.** Whether the check is ill-posed on this increment (the Cowell side's difference holds an epoch offset that is no part of an averaged rate), or the design should also convert the osculating state by the zonals' short-period terms, is for the reference author and the orchestrating session. I changed nothing to move this figure. The lifetimes do not show the offset: Z1, P4 and P12 (a) pass with it left out.

### The time

- **Per call** (bundled with rolldown, plain node, a quiet machine): `zonalRates` 3.1 µs; `dragRates` 102 to 106 µs on the 400 km orbit. The zonal average is 3 % of one drag average. A first form with a division in the Legendre recursion took 6.8 µs; the recursion's two ratios are now tabulated when the module loads.
- **The 400 km, 51.6° case** (from the osculating state, the field beyond J2 on, the fixture's options; the least of 15 runs after 3 warm-up runs, each taken three times, before and after in turn):
  - On the quiet machine: before 215.2 ms (609 steps, 160.210 d); after 216.9 ms (611 steps, 160.016 d).
  - After the container was restarted, with another job running beside it: before 281.7 ms, after 288.7 ms (the least of three each; the three were 291.5, 281.7, 282.4 and 313.7, 288.7, 311.3).
  - So the change is +1 to +2.5 %, inside the scatter of the second set.
  - *Added by the reference author in Task 6, from the independent review of Task 5 (the reviewer's figures, not
    re-measured here):* the least of 15 runs after 3 warm-ups, three rounds: before 291.1, 293.3, 292.6 ms, after
    307.6, 300.3, 305.8 ms, so **+2.4 to +5.6 %**. `zonalRates` took 4.4 µs a call against `dragRates`' 160 µs on
    the reviewer's machine (2.8 %).
- **Inside the test (Z5, one run each)**: 276 ms before (a run of the same day at `c5319ef`), 280 ms after; 426 ms in the second run, beside the other job, which is the machine and not the method.

### What I did not do

- I did not tune anything: no step, point count or constant was chosen to move a lifetime or an increment. The point count comes from the degree of the integrand and the table above.
- No second-order J2 term, no short-period conversion for the zonals beyond J2, no tesseral term, and no rate of the mean anomaly from the zonals (the method gave it none before either).
- `advance` still holds the zonals' forcing constant over a step in the frame that turns with the perigee. That suited J3's nearly constant forcing; the even zonals' part is a slow turn of the eccentricity vector, which the midpoint step takes to second order. It was not measured apart from P10.
- Orbits with e above 0.05 were not compared with the Cowell method under the zonals; the quadrature is exact there, the first-order theory was not checked there.
- Only the two test files of the brief, the typecheck and the scratch probes were run. `tests/astro-propagate-mean.test.ts` and the other files that pin lifetimes were not run or touched, nor `tests/architecture.test.ts`, nor the change-map's closure test (the new file imports `../base/egm2008-20` and the `Elements` type of `./elements`, as `short-period.ts` does).
- The break tests of Task 2 were not repeated for the new term (a wrong sign of the forcing fails Z2 by construction; it was not shown by a run).

## Task 5: Z2 amended to compare changes

> **This is an amendment made AFTER a result was seen.** It is the orchestrating session's ruling of 2026-12-04, and the independent reviewer rules on it.
>
> **What was seen.** The implementation at `7f03ecf` passed Z1 (worst −1.88 %), Z3 and eleven of Z2's twelve increments. It stopped, as its stop rule says, on the inclination of orbit (c): Cowell side +1.2717e-7 rad, mean method −2.7106e-7.
>
> **The implementer's evidence, from the Cowell core alone:** the Cowell side [20×0 − 2×0, averaged over the last revolution] already holds about +3.95e-7 rad in the first revolution. The two Cowell runs start from one osculating state, so their revolution-averaged elements differ from the start by the zonals' own short-period term (first-order prediction +3.932e-7). That is an offset at the epoch, not a rate.
>
> **The ruling.** No first-order mean method that starts both of its variants from one state can or should reproduce that offset as a secular change. The design is not extended by a short-period conversion for the zonals beyond J2: the offset is 4e-7 rad, under 3 m, far below anything the lifetime sees. Z2 is amended, for all twelve increments alike and not only the one that failed, to compare **changes**: the Cowell side from the first revolution to the last, the mean method from the matching start to the matching end.
>
> **Why the bound is not loosened by it.** The bound rule is unchanged: max(10 % of the increment, 3 × the Cowell side's noise). Removing a constant present in both of the Cowell side's windows takes away what the check never meant to measure. Every other increment stays as large, and each comparison stays as tight relative to its size, as before. An increment that passed before and now fails is reported as a finding.

**Verified independently, with the Cowell core alone** (`make_zonals.mjs --z2-only`, at `7f03ecf`; 27 s). On orbit (c), the [20×0 − 2×0] inclination averaged over the first revolution is **+3.9484e-7 rad** (the implementer had +3.948e-7). From the first revolution to the last it changes by **−2.6767e-7 rad** (the implementer had −2.676e-7). The offset is confirmed. Z0's lifetimes and their commit `0d6ed6a` are kept unchanged in the file.

**The amended Z2.**
- **Cowell side:** [20×0 − 2×0] of (the average over the last revolution − the average over the first revolution), each average over 96 instants of one revolution. The change spans the centre of the first revolution, T/2, to the centre of the last, 30 d − T/2.
- **Mean side:** [j3j4 on − off] of (the elements at 30 d − T/2 − the elements at T/2). It is given exactly the same span, from the last sample of two runs of the mean method, one to T/2 and one to 30 d − T/2.
- **Noise:** the change of the Cowell change when both windows are moved forward a quarter revolution (the same span).
- **Bound, per increment:** max(10 % of the change, 3 × its noise). An increment under three times its noise is not judged, and is named.

The Cowell side, written here before the module was run against it:

| Orbit | Element | Change | Noise | Times the noise | Bound |
|---|---|---|---|---|---|
| (a) e = 0.02, 51.6° | node, rad | 1.9221e-3 | 1.3e-7 | 14,457 | 1.92e-4 |
|  | i, rad | 1.8712e-5 | 1.0e-8 | 1,848 | 1.87e-6 |
|  | e cos ω | 8.6477e-4 | 1.4e-6 | 637 | 8.65e-5 |
|  | e sin ω | 1.2780e-3 | 9.4e-7 | 1,365 | 1.28e-4 |
| (b) critical, ω 45° | node, rad | 1.8041e-3 | 7.7e-8 | 23,428 | 1.80e-4 |
|  | i, rad | −7.9164e-6 | 4.3e-9 | 1,852 | 7.92e-7 |
|  | e cos ω | 5.0678e-4 | 5.4e-9 | 94,436 | 5.07e-5 |
|  | e sin ω | −6.8912e-5 | 1.4e-9 | 48,654 | 6.89e-6 |
| (c) 700 km, 98.19° | node, rad | −1.0515e-3 | 2.9e-8 | 36,586 | 1.05e-4 |
|  | i, rad | −2.6767e-7 | 5.6e-9 | 48 | 2.68e-8 |
|  | e cos ω | −1.1755e-3 | 1.4e-6 | 848 | 1.18e-4 |
|  | e sin ω | 1.2374e-3 | 1.1e-6 | 1,091 | 1.24e-4 |

All twelve are judged. Against the first form, the first-revolution offsets are 0.1 % to 3 % of the change, except (b)'s inclination (7 %), (b)'s e sin ω (3 %) and (c)'s inclination (147 %).

### The run

The two test files were run once after the table above was written, against the module at `7f03ecf`. Nothing was adjusted. `npm run -s typecheck` is clean.

**`tests/astro-propagate-short-period.test.ts`: 9 of 9 pass.**

**`tests/astro-propagate-nature.test.ts`: 11 of 11 pass** (P8 is a to-do), in 238 s.

**Z2, amended: all twelve changes are inside their bounds, and none is left unjudged.** The miss, with its ratio to the bound in brackets:

| Orbit | node | i | e cos ω | e sin ω |
|---|---|---|---|---|
| (a) | −9.5e-6 (0.050) | 3.8e-8 (0.020) | 1.7e-6 (0.020) | −1.2e-6 (0.009) |
| (b) | −1.7e-5 (0.093) | 2.9e-8 (0.037) | −2.0e-6 (0.039) | 3.8e-7 (0.055) |
| (c) | −1.3e-5 (0.125) | −2.9e-9 (0.108) | 5.3e-6 (0.045) | −4.3e-6 (0.035) |

(c)'s inclination, the case that stopped the implementer, now changes by −2.7058e-7 in the mean method against the Cowell core's −2.6767e-7: 1.1 % apart. No increment that passed in the first form fails now.

**Z1, all ten pass:** 60° −0.13 / +0.54 %, 62° −0.55 / +0.45 %, 63.4° −1.05 / −1.88 %, 65° −0.58 / −0.06 %, 67° +0.25 / +0.05 % (ω 45° / ω 225°). **Z3:** 0 m on all three orbits.

## Task 6: J2 at second order and the direct pins, the checks

> Written on 2026-12-04 by the reference author, on `claude/s20-pa-p-s1` at `832daaf`, after the independent review of Task 5. Tests, fixtures, generators and this report only. Every bound below was written here before anything was run against the module, and the Cowell sides come from the core alone. The reviewer's own figures are quoted as the reviewer's.

### The ruling and the design

**The finding.** The review found that the repair of Task 5 reaches only e = 0.05. At 63.4°, perigee 300 km, the reviewer measured the mean method against Cowell:
- e = 0.1: −2.73 % (590 d) and −5.36 % (1,467 d);
- e = 0.2: −4.48 % (507 d), −6.81 % (796 d) and −12.63 % (2,560 d).

The cause is J2's second-order long-period rate, which the first-order method leaves out. With J2 alone the miss is −5.39 % and −3.60 %. Drag-free, the core at 2×0 raises the perigee 8.12 m a day where the mean method gives 0.

**The ruling** (the orchestrating session, 2026-12-04, under the owner's decision that this limit is repaired and not pinned). With `forces.j2` on, the mean method also carries J2's second-order (J2²) averaged rates of:
- the eccentricity vector,
- the inclination,
- the node,
- the perigee.

They act whenever `forces.j2` is on: they are J2's own, and the Cowell method at 2×0 has them. They give no rate of the semi-major axis, and with `forces.j2` off nothing changes by a bit. The implementer chooses the form (a closed form from the literature with its source, or a numerical second-order average); these checks decide whether it is right.

### Z7, J2's second-order rates, drag-free (Cowell core at 2×0 against the mean method, j2 on, j3j4 off)

**What is compared.** The CHANGE over 60 days from the first-revolution average to the last-revolution average, with the span matched as in the amended Z2:
- **Cowell side:** the osculating elements averaged over 96 instants. Its noise is the change of the change when both windows move forward a quarter revolution.
- **Mean side:** from T/2 to 60 d − T/2, from the last sample of two runs.
- **Elements:** e cos ω, e sin ω, i, the perigee radius a(1 − e), and the eccentricity's length |e|.
- **Orbits:** the critical orbit (63.4°, perigee 300 km) at e = 0.05, 0.1, 0.2 with ω 45°; e = 0.2 with ω 135° (sin 2ω of the opposite sign); e = 0.2 with ω 90°. Two controls: 51.6°, e 0.1, ω 45°; 98°, e 0.02, ω 45°; both perigee 300 km.

**Bound, on the five critical orbits:** max(10 % of the change, 3 × its noise). A change under three times its noise is not judged, and is named.

**What the critical orbits can see.** 63.4° is not exactly the critical inclination (63.435°), so the first-order perigee still turns by 5e-3 rad in 60 days. The mean method carries that turning; it dominates the changes of e cos ω and e sin ω, and a missing second-order term is under 10 % of those. The changes that only second order makes are the perigee radius and |e| (the first-order turning changes neither) and, coupled to them, the inclination. At ω 90° the sin 2ω forcing vanishes, and the second-order perigee rate shows instead in e cos ω: its change, −6.8e-4, against e · ω̇₁ · 60 d ≈ −1.1e-3 from the first-order turning alone, is the second-order part's own signature.

**The controls are printed, not judged.** At 51.6° and 98° the perigee turns by 2.9 rad (51.6°) and 2.2 rad (98°) in 60 days. The first-order offset between revolution-averaged osculating elements and mean elements depends on cos 2ω, and so it turns as well. In e that offset is of the order (J2/2)(R/p)² · e · Δcos 2ω ≈ 4e-5 · e · 2 ≈ 8e-6 for e = 0.1. In i it is of the order (J2/2)(R/p)² · e² · sin i cos i · Δcos 2ω ≈ 4e-6. The measured 60-day changes there are 1.1e-5 in |e| and 6.9e-6 in i: the same size. So no element's 60-day change at the controls is a well-posed pin of a second-order rate, even the eccentricity's length and the inclination, which have no first-order secular part. The orbits are kept as printed rows. At the critical inclination the perigee turns by under 0.01 rad, the offset changes by about 1 % of the change, and the check is well posed.

**The Cowell side** (`make_j2second.mjs` → `j2second.json`, `z7`; 9.5 s in all):

| Orbit | e cos ω | e sin ω | i, rad | a(1 − e), m | \|e\| |
|---|---|---|---|---|---|
| 63.4°, e 0.05, ω 45° | −3.4401e-4 (noise 5.1e-7) | 2.9825e-4 (1.2e-7) | 1.0846e-5 (3.8e-8) | +239.13 (3.84) | −3.3913e-5 (4.5e-7) |
| 63.4°, e 0.1, ω 45° | −5.7334e-4 (5.1e-8) | 5.0119e-4 (1.6e-7) | 1.3754e-5 (1.3e-7) | +381.72 (3.85) | −5.1203e-5 (7.8e-8) |
| 63.4°, e 0.2, ω 45° | −7.9694e-4 (3.1e-9) | 7.1318e-4 (5.5e-8) | 1.6453e-5 (7.6e-8) | +490.48 (2.24) | −5.8585e-5 (4.4e-8) |
| 63.4°, e 0.2, ω 135° | −8.0027e-4 (2.2e-7) | −7.2502e-4 (4.0e-7) | 4.1019e-6 (7.3e-8) | −489.24 (0.45) | +5.8353e-5 (4.4e-7) |
| 63.4°, e 0.2, ω 90° | −6.8237e-4 (1.9e-6) | −4.2031e-6 (1.4e-6) | 9.0406e-6 (2.0e-6) | −15.3 (44.3) | −3.0459e-6 (1.4e-6) |
| control 51.6°, e 0.1 | −1.5563e-1 (1.1e-4) | −1.2317e-1 (1.4e-4) | 6.8510e-6 (1.5e-7) | −82.86 (1.83) | +1.0876e-5 (1.3e-7) |
| control 98°, e 0.02 | −3.5422e-2 (1.6e-5) | −1.7675e-2 (3.6e-5) | −1.0507e-5 (3.8e-8) | −54.38 (9.48) | +2.2180e-6 (1.7e-6) |

Judged on the critical orbits:
- **ω 45° and 135°:** all five elements.
- **ω 90°:** e cos ω and i. Not judged at ω 90°, each under three times its noise: e sin ω (2.9 times), a(1 − e) (0.35 times), |e| (2.1 times).

The perigee radius rises 4.0 m a day at e = 0.05, 6.4 at e = 0.1 and 8.2 at e = 0.2 with ω 45°, and falls by the same at ω 135°. The reviewer's 8.12 m a day (e 0.2, ω 225°) agrees in size and sign: sin 2ω is the same at 45° and 225°.

### Z8, lifetimes near the critical inclination (both methods with the field beyond J2 on)

**The cases.** 100 kg, C_D 2.2, C_R 1.3, ECSS moderate (the spacecraft and activity of `critical.json`), with the areas the reviewer chose so the lifetimes fall within twelve years:
- 63.4°, perigee 300 km, e = 0.1 with 2 m² and e = 0.2 with 8 m², each at ω 45°, 135°, 225° and 315°;
- the long case, e = 0.2, ω 225°, 4 m² (the reviewer's 2,559.5 d);
- 62° and 65° at e = 0.2, 8 m², ω 45° and 225°.

**Bound: 3 % each, as Z1.** 3 % cannot be shown meetable before the term exists. Z0 measured the tesserals' share at e = 0.05 (0.3 to 0.4 %). For e = 0.1 and 0.2 the room is 3 % less that share (not measured again, as the brief says) less what a second-order averaged J2 leaves to the core.

**The pre-check of how much of today's miss is J2's own.** Two cases are run with BOTH methods at J2 alone and drag on: e 0.1, ω 225°, 2 m², and e 0.2, ω 225°, 8 m². These are printed rows of the test, not asserted.

The Cowell lifetimes (`j2second.json`, `z8`):

| Case | Cowell, days | steps | run |
|---|---|---|---|
| e0.1-hp300-i63.4-w45-A2 | 589.885 | 531,967 | 93.0 s |
| e0.1-hp300-i63.4-w135-A2 | 1416.553 | 1,294,948 | 209.7 s |
| e0.1-hp300-i63.4-w225-A2 | 1467.203 | 1,337,471 | 216.3 s |
| e0.1-hp300-i63.4-w315-A2 | 563.358 | 507,563 | 79.5 s |
| e0.2-hp300-i63.4-w45-A8 | 506.588 | 420,641 | 62.1 s |
| e0.2-hp300-i63.4-w135-A8 | 698.166 | 586,501 | 87.0 s |
| e0.2-hp300-i63.4-w225-A8 | 795.904 | 668,572 | 96.2 s |
| e0.2-hp300-i63.4-w315-A8 | 461.704 | 380,902 | 54.6 s |
| e0.2-hp300-i63.4-w225-A4 | 2559.521 | 2,181,349 | 314.2 s |
| e0.2-hp300-i62-w45-A8 | 623.806 | 521,519 | 75.6 s |
| e0.2-hp300-i62-w225-A8 | 571.986 | 469,208 | 67.7 s |
| e0.2-hp300-i65-w45-A8 | 529.763 | 443,447 | 65.5 s |
| e0.2-hp300-i65-w225-A8 | 614.751 | 514,464 | 76.8 s |
| e0.1-hp300-i63.4-w225-A2-j2only | 840.548 | 760,657 | 70.5 s |
| e0.2-hp300-i63.4-w225-A8-j2only | 611.058 | 508,142 | 41.8 s |

The fifteen runs took 1,620 s (27 minutes) of the core in all, with Z7's seven 60-day runs at 9.5 s. The reviewer's figures for the same cases are met to the digit printed there: 589.885, 1,467.203, 506.588, 795.904, 2,559.521, and under J2 alone 840.548 and 611.058.

### Z6, the zonal rates pinned directly

**What is compared.** `zonalRates(el)` of `src/astro/propagate/zonal-rates.ts` (only its signature and doc comment were read) against a quadrature written in the test:
- Gauss's equations averaged over one revolution in 1,440 equal steps of the eccentric anomaly, weighted by dM = (1 − e cos E) dE;
- the acceleration from the field's own evaluator `fieldAcceleration` on a coefficient set holding only the zonals of degree 3 to 20 (every other coefficient zero), less the same evaluator's central term;
- the rates defined as the doc comment defines them: fx and fy, the forcing of (e cos ω, e sin ω) without the node's share of the perigee's turn; di = dI/dt; sNode = sin I dΩ/dt.

**The orbits:** the three of Z2; perigee 300 km, e 0.3, 40°, ω 30°; perigee 300 km, e 0.7, 63.4°, ω 120°.

**Bound: each rate within 1e-6 of the largest rate of the case.** Where it comes from, measured without the module:
- the quadrature's own convergence, 1,440 against 2,880 points, is 1e-12 to 5e-12 of the largest rate;
- the reviewer found 1e-9 between two independent routes;
- 24 points leave 3.6e-4 to 1.0e-3 (the implementer's probe);
- degrees 17 to 20 dropped move the rates by 2.3e-3 to 2.8e-2, which each case asserts on its own orbit (more than 1e-4).

So both of the reviewer's silent breaks are caught with margins of hundreds to thousands.

**What could not be done:**
- `zonalRates` takes no coefficient set, so cases with only degree 19 or only degree 20 cannot be made. The orbits above show degrees 17 to 20 instead.
- The closed forms (J3's long-period rates, J4's secular node and perigee rates) are left out. I cannot cite their equations exactly from a source I hold, and the brief forbids writing them from memory.

### The small things

- **P12's title** now says what the case tests: the mean method's zonals of degree 3 to 20 against the whole field. Its bounds and its body are unchanged.
- **The time in "Task 5: the implementation"** carries a line with the reviewer's figures, +2.4 to +5.6 %, attributed.
- **P7.** No case of these two files asserts "bit for bit with j3j4 off and J2 on". P7's first half is the Cowell method from an osculating state, which this design does not touch. P7's other case compares the two natures with `forces.j2` off, which the design leaves unchanged by a bit. Both say what they test, and neither needs re-stating.
- **Everything that passes today keeps its bound:** Z1 to Z3, P1 to P7, P9 to P12. The second-order term will move every lifetime a little; a case that then fails is a finding.

### The run

The two test files were run once after everything above was written, against the module at `832daaf`, which has no second-order term. Nothing was adjusted. `npm run -s typecheck` is clean.

**`tests/astro-propagate-short-period.test.ts`: 10 of 10 pass. Z6 passes**, as it should if the term is right: `zonalRates` is within 2.2e-13 to 3.9e-12 of the largest rate on all five orbits, against a bound of 1e-6, while degrees 17 to 20 move the rates by 2.3e-3 to 2.8e-2 there.

**`tests/astro-propagate-nature.test.ts`: 11 pass and 2 fail, as expected before the term exists; P8 is a to-do; 237 s.** Everything that passed before passes with its bound unchanged: Z1 to Z3, P4 to P7, P10, P12.

**Z7 fails on 13 of its 22 judged changes.** Today's mean method changes the inclination, the perigee radius and |e| by nothing at all (0 to 1e-16), so each misses by its whole change, 10 times its bound:
- the ω 45° orbits at e 0.05, 0.1 and 0.2: i, a(1 − e) and |e|;
- e 0.2, ω 135°: the same three;
- e 0.2, ω 90°: i (1.54 times its bound).

e cos ω and e sin ω pass today (0.43 to 0.95 of their bounds), as foreseen: the first-order turning dominates them. Not judged: e 0.2, ω 90°, e sin ω, a(1 − e) and |e|.

**Z8 fails on 7 of its 13 cases:**

| Case | Today |
|---|---|
| 63.4°, e 0.1, ω 45° | −2.73 % (passes) |
| 63.4°, e 0.1, ω 135° | **+6.03 %** |
| 63.4°, e 0.1, ω 225° | **−5.36 %** |
| 63.4°, e 0.1, ω 315° | +2.34 % (passes) |
| 63.4°, e 0.2, ω 45° | **−4.48 %** |
| 63.4°, e 0.2, ω 135° | **+6.65 %** |
| 63.4°, e 0.2, ω 225° | **−6.81 %** |
| 63.4°, e 0.2, ω 315° | **+5.72 %** |
| 63.4°, e 0.2, ω 225°, the long case | **−12.63 %** |
| 62°, e 0.2, ω 45° / 225° | −0.93 % / +0.28 % (pass) |
| 65°, e 0.2, ω 45° / 225° | +0.50 % / −1.02 % (pass) |

**The J2-alone pre-check** (printed): e 0.1, ω 225° is −5.39 % and e 0.2, ω 225° is −3.60 %, with both methods at J2 alone. With the field beyond J2 on, the same cases miss by −5.36 % and −6.81 %. So at e = 0.1 the whole miss is J2's own. At e = 0.2 about half is J2's own as measured this way, and the rest comes with the zonals (they move the perigee, and with it what J2's second-order rate acts on).

**Machine time:** the generator ran 1,640 s (Z8 1,620 s, Z7 9.5 s); the test files ran 238 s.

**Ill-posed:** the controls of Z7, for the reason given above; they are printed and not judged. Nothing else.

## Task 6: the implementation

> The implementer's part of Task 6, on 2026-12-04, on `claude/s20-pa-p-s1` over the reference author's `bacc8f5`. Nothing under `tests/` was edited and nothing was fitted to an expected value. **Two stop rules were met, and nothing was adjusted for either.**
> - **Stop rule 2, Z7:** 17 of the 22 judged changes pass (worst 0.130 of its bound). The five that fail are the inclination on the five critical orbits. The Cowell side there holds 1.0e-5 to 1.1e-5 rad that is the motion of the equator of date under the orbit (the fixture's elements are in TEME of each instant), not a rate of J2. It is shown below to 3e-9 rad.
> - **Stop rule 1, Z8:** 12 of the 13 lifetimes pass (worst −2.20 %). The long case (e 0.2, ω 225°, 4 m², 2,560 days) misses by **+17.03 %** (it was −12.63 %). The remainder is drag's rate of the inclination in the turning air, which the mean method does not carry; the evidence is below. No further term was built.
>
> Everything that passed before passes with its bound unchanged.

### The form chosen: a closed form, from Brouwer's second-order Hamiltonian

**The source, opened and read** (the scan of the paper, pages 378 to 387): Brouwer, D. (1959), "Solution of the problem of artificial satellite theory without drag", Astronomical Journal 64, 378–397.

- His eq. (29) is F2*, the second-order part of the Hamiltonian that is left when the short-period terms have been removed. With L = √(μa), G = Lη, η = √(1 − e²), H = Gθ, θ = cos I, and k2 = J2R²/2:

  F2* = (μ⁶k2²/L¹⁰) { (15/32) η⁻⁵ (1 − (18/5)θ² + θ⁴) + (3/8) η⁻⁶ (1 − 6θ² + 9θ⁴) − (15/32) η⁻⁷ (1 − 2θ² − 7θ⁴) − (3/16)(η⁻⁵ − η⁻⁷)(1 − 16θ² + 15θ⁴) cos 2g }

- His canonical equations (7) give the rates: dG/dt = ∂F*/∂g, dg/dt = −∂F*/∂G, dh/dt = −∂F*/∂H. L and H are constant, so the semi-major axis has no rate.
- The part without g gives his own eqs. (40) and (41), the secular rates of the perigee and the node at the second order. They are used as printed.
- The part with cos 2g is the long-period term. Brouwer removes it by a second transformation, his eqs. (33) to (38), which divides by 1 − 5θ² and fails at the critical inclination. **Here it is not removed: it stays in the Hamiltonian and acts as a rate.** So nothing is divided by 1 − 5θ². With n = √(μ/a³), γ = J2R²/(2a²), s = sin I, and η⁻⁵ − η⁻⁷ = −e²η⁻⁷, 1 − 16θ² + 15θ⁴ = s²(1 − 15θ²), the derivatives are:
  - de/dt = (3/8) n γ² η⁻⁶ e s² (1 − 15θ²) sin 2g
  - dI/dt = −(3/8) n γ² η⁻⁸ e² s θ (1 − 15θ²) sin 2g (from H = Gθ constant)
  - dg/dt = −(3/16) n γ² [(5η⁻⁶ − 7η⁻⁸) s² (1 − 15θ²) + e² η⁻⁸ (32θ² − 60θ⁴)] cos 2g
  - dh/dt = (3/4) n γ² η⁻⁸ e² θ (8 − 15θ²) cos 2g
- **Written for the elements the method advances.** For ex = e cos g and ey = e sin g, the rates of e and g with cos 2g combine into a forcing that is a polynomial in ex and ey:
  - dex/dt = C ey − D (ex² − ey²) ey, and dey/dt = C ex + D (ex² − ey²) ex
  - C = (3/8) n γ² η⁻⁶ s² (1 − 15θ²), D = (3/16) n γ² η⁻⁸ (7 − 144θ² + 165θ⁴)
  - Nothing is divided by e or by sin I. A circular orbit, an equatorial one and the critical inclination are ordinary points.
- The first of these is the reviewer's formula quoted from memory, −(3/32) n J2² (R/p)⁴ e (1 − e²) sin² i (14 − 15 sin² i) sin 2ω: the same thing, now from the page.

**Why these are the rates of the module's own mean elements.** A second-order rate goes with the first-order transformation it was derived for. Brouwer's F2* of eq. (29) is derived with his determining function S1 of eq. (15), with no function of g added to it. `short-period.ts` builds `oscFromMean` and `meanFromOsc` from that same S1 (its `generator` is eq. (15) term for term; I checked it against the page again). So eq. (29) is the Hamiltonian of exactly the elements `meanFromOsc` returns. A different S1 (for instance one made to have zero mean over the revolution; Brouwer's does not) would differ by a long-period term of the first order, and its second-order rates would differ away from the critical inclination. The route (b) of the brief, a numerical second-order average of the module's own terms, was not built: the closed form is its exact result, costs 0.15 µs a call, and the fixed-axis integration below is the numerical check of the same thing.

### What was built

- **`src/astro/propagate/j2-second.ts`** (new, 68 lines): `j2SecondRates(el)` returns `turn` (eq. (40)), `node` (eq. (41) and the long-period dh/dt), the forcing `fx`, `fy` and `di`. J2, GM and the radius are the field's (`J2_FIELD` of `short-period.ts`).
- **`src/astro/propagate/front.ts`**: `meanRates` adds them whenever `forces.j2` is on, with `j3j4` on or off: `turn` and `node` to J2's first-order rates, the forcing and `di` to the zonals'. `advance` is the same code; only its comments changed. With `forces.j2` off the function returns before the new call, and the rates are the same expressions as before.
- **`src/design/design-lesson-key.ts`**: the code comment of `designLifetimeRequest` (the reviewer's leftover) now says what the request carries: J2 at the first and second order, the zonals of degree 3 to 20, no tesseral.
- `scripts/verification/change-map.json` is untouched: `src/astro/propagate/**` covers the new file.

### Checked before the tests were run (probes in the scratchpad, not kept)

**A. The algebra, against the page.** Eq. (29) typed as printed, differentiated by central differences through eqs. (7), against `j2SecondRates` on eight orbits (e 1e-4 to 0.6; i 5° to 175°; the critical inclination at 63.4°, 116.6° and exactly): de/dt, dg/dt, dh/dt and dI/dt agree to 1e-7 to 2e-10 of each rate, the level of the differences. (At e = 1e-4, de/dt is 1e-14 /s and the differences leave 1e-4 of it.) This also confirms Brouwer's eqs. (40) and (41) as I copied them.

**B. The perigee radius on the critical orbit, e = 0.1, ω 45° (the check the brief asks for).** With the grid's elements taken as mean: de/dt = −9.8003e-12 /s, so the perigee radius rises 6.283 m a day and **+376.5 m over 60 days less one revolution**, against the Cowell core's **+381.72 m** (1.4 % apart). |e| changes by −5.074e-5 (Cowell −5.120e-5).

**C. An independent route: the J2 problem integrated about a fixed axis.** My own right-hand side (the central term and J2 about a fixed z, nothing of the core, no frames), stepped with the repository's order-8 step at about 15 s for 60 days. At 96 instants of the first and of the last revolution each state goes through `meanFromOsc`, and the mean elements are averaged. Their change is compared with the mean rates (first and second order) integrated by RK4 in the probe from the first window's mean elements. Seven of the orbits are Z7's; three are my own and are in no test.

| Orbit | quantity | fixed axis, Brouwer mean | rates, first and second order | first order alone |
|---|---|---|---|---|
| 63.4°, e 0.05, ω 45° | perigee radius, m | 235.96 | 236.02 | 0 |
| | i, rad | 8.4712e-7 | 8.4736e-7 | 0 |
| 63.4°, e 0.1, ω 45° | perigee radius, m | 377.34 | 377.43 | 0 |
| | \|e\| | −5.0851e-5 | −5.0863e-5 | 0 |
| | i, rad | 2.5789e-6 | 2.5795e-6 | 0 |
| | e cos ω | −5.7711e-4 | −5.7673e-4 | −5.4191e-4 |
| | e sin ω | 5.0529e-4 | 5.0490e-4 | 5.4200e-4 |
| 63.4°, e 0.2, ω 45° | perigee radius, m | 486.35 | 486.44 | 0 |
| 63.4°, e 0.2, ω 135° | perigee radius, m | −486.52 | −486.62 | 0 |
| | i, rad | −6.0895e-6 | −6.0907e-6 | 0 |
| 63.4°, e 0.2, ω 90° | e cos ω | −6.8754e-4 | −6.8701e-4 | −6.1759e-4 |
| 51.6°, e 0.1, ω 45° (control) | perigee radius, m | −52.15 | −52.38 | 0 |
| 98°, e 0.02, ω 45° (control) | perigee radius, m | −5.88 | −5.76 | 0 |
| own: 63.4°, perigee 500 km, e 0.15, ω 20° | perigee radius, m | 256.84 | 256.90 | 0 |
| | i, rad | 2.4340e-6 | 2.4344e-6 | 0 |
| own: 116.6°, perigee 400 km, e 0.1, ω 60° | perigee radius, m | 306.27 | 306.34 | 0 |
| | i, rad | −2.0707e-6 | −2.0711e-6 | 0 |
| own: 63.435°, perigee 300 km, e 0.3, ω 300° | perigee radius, m | −405.01 | −405.09 | 0 |
| | i, rad | −7.0113e-6 | −7.0127e-6 | 0 |

The two routes agree to 0.02 to 0.03 % in the perigee radius and the inclination on the critical orbits, and to 0.07 % in the eccentricity vector. The mean semi-major axis of the integration changes by 0.08 m at most in 60 days. So I am sure of the rates.

The same integration, with the osculating elements averaged as the fixture averages them, gives the fixture's own figures for the perigee radius: 239.02, 381.96, 490.66 and −489.40 m against the Cowell core's 239.13, 381.72, 490.48 and −489.24 m. The 1 % between an averaged osculating radius (239.02) and a Brouwer mean one (235.96) is the first-order offset between the two definitions changing as e changes; it is inside Z7's 10 %.

### The checks

`npx vitest run tests/astro-propagate-nature.test.ts tests/astro-propagate-short-period.test.ts --disableConsoleIntercept`, once on the final code: **21 pass, 2 fail (Z7 on five changes, Z8 on one case), P8 a to-do**; 236 s. `npm run -s typecheck` is clean.

**Z6 passes, unchanged**: `zonalRates` is off by 1.60e-12, 9.27e-13, 2.15e-13, 3.49e-12 and 3.91e-12 of the largest rate on the five orbits (bound 1e-6); degrees 17 to 20 move the rates by 2.84e-2, 2.26e-2, 1.11e-2, 2.31e-3 and 1.47e-2.

**Z7.** The Cowell change, the mean method's, and the miss as a ratio to the bound:

| Orbit | e cos ω | e sin ω | i | a(1 − e) | \|e\| |
|---|---|---|---|---|---|
| e 0.05, ω 45°: Cowell | −3.4401e-4 | 2.9825e-4 | 1.0846e-5 | 239.13 | −3.3913e-5 |
| mean | −3.4592e-4 | 3.0055e-4 | 8.4737e-7 | 236.02 | −3.3574e-5 |
| ratio | 0.055 | 0.077 | **9.219** | 0.130 | 0.100 |
| e 0.1, ω 45°: Cowell | −5.7334e-4 | 5.0119e-4 | 1.3754e-5 | 381.72 | −5.1203e-5 |
| mean | −5.7669e-4 | 5.0486e-4 | 2.5795e-6 | 377.44 | −5.0864e-5 |
| ratio | 0.058 | 0.073 | **8.125** | 0.112 | 0.066 |
| e 0.2, ω 45°: Cowell | −7.9694e-4 | 7.1318e-4 | 1.6453e-5 | 490.48 | −5.8585e-5 |
| mean | −7.9958e-4 | 7.1609e-4 | 6.0866e-6 | 486.45 | −5.8267e-5 |
| ratio | 0.033 | 0.041 | **6.301** | 0.082 | 0.054 |
| e 0.2, ω 135°: Cowell | −8.0027e-4 | −7.2502e-4 | 4.1019e-6 | −489.24 | 5.8353e-5 |
| mean | −8.0304e-4 | −7.2775e-4 | −6.0908e-6 | −486.62 | 5.8288e-5 |
| ratio | 0.035 | 0.038 | **24.849** | 0.054 | 0.011 |
| e 0.2, ω 90°: Cowell | −6.8237e-4 | −4.2031e-6 | 9.0406e-6 | −15.3 | −3.0459e-6 |
| mean | −6.8697e-4 | −9.7521e-7 | −2.0852e-8 | −1.66 | 1.9858e-7 |
| ratio | 0.067 | not judged | **1.542** | not judged | not judged |

- 17 of the 22 judged changes pass; the worst is 0.130 of its bound. Before the term 13 failed.
- The five inclinations fail (next section).
- Not judged, under three times the noise, as before: e 0.2, ω 90°: e sin ω, a(1 − e), |e|.
- The controls (printed): 51.6°: e cos ω −1.5561e-1 against −1.5563e-1, e sin ω −1.2319e-1 against −1.2317e-1, i −5.70e-7 against 6.85e-6, a(1 − e) −52.8 m against −82.9 m, |e| 7.11e-6 against 1.088e-5. 98°: −3.5417e-2 against −3.5422e-2, −1.7678e-2 against −1.7675e-2, i 2.5e-9 against −1.051e-5, a(1 − e) −5.8 m against −54.4 m, |e| 8.56e-7 against 2.218e-6. The fixed-axis integration gives the mean method's figures there when its states are read as Brouwer mean elements (−52.15 m, −5.88 m) and the Cowell core's when they are averaged as osculating (−82.73 m, −52.62 m): the controls differ by the definition, as the checks' section foresaw.

**Z8.** The mean method against the Cowell method, before and after:

| Case | Cowell, d | before | after |
|---|---|---|---|
| 63.4°, e 0.1, ω 45° | 589.885 | −2.73 % | −0.56 % |
| 63.4°, e 0.1, ω 135° | 1416.553 | +6.03 % | −2.20 % |
| 63.4°, e 0.1, ω 225° | 1467.203 | −5.36 % | +1.92 % |
| 63.4°, e 0.1, ω 315° | 563.358 | +2.34 % | +0.25 % |
| 63.4°, e 0.2, ω 45° | 506.588 | −4.48 % | −0.42 % |
| 63.4°, e 0.2, ω 135° | 698.166 | +6.65 % | +0.43 % |
| 63.4°, e 0.2, ω 225° | 795.904 | −6.81 % | −1.10 % |
| 63.4°, e 0.2, ω 315° | 461.704 | +5.72 % | +1.17 % |
| **63.4°, e 0.2, ω 225°, 4 m² (the long case)** | 2559.521 | −12.63 % | **+17.03 % (fails)** |
| 62°, e 0.2, ω 45° | 623.806 | −0.93 % | +0.01 % |
| 62°, e 0.2, ω 225° | 571.986 | +0.28 % | +0.56 % |
| 65°, e 0.2, ω 45° | 529.763 | +0.50 % | +1.30 % |
| 65°, e 0.2, ω 225° | 614.751 | −1.02 % | −0.44 % |
| J2 alone, e 0.1, ω 225° (printed) | 840.548 | −5.39 % | −0.65 % |
| J2 alone, e 0.2, ω 225° (printed) | 611.058 | −3.60 % | −0.41 % |

Twelve of thirteen pass; seven failed before. With both methods at J2 alone the miss falls from −5.39 and −3.60 % to −0.65 and −0.41 %.

**Everything else passes with its bound unchanged**: Z1 (worst now +0.50 %), Z2 (worst ratio 0.125, as before), Z3 (0 m), P4, P5 (0.691, 0.368, 0.339, 0.291, 0.329, 0.302, 0.195 %), P6 (+0.46, +0.20, +0.13, +0.11, −0.02, +0.08, +0.05 %), P7 (bit for bit), P10 (+0.060, +0.030, +0.043, −0.121, −0.108 %), P12, and the short-period file (P1, P2, P3, P9, P11, Z6).

### The stop on Z7's inclination (stop rule 2)

**The figures.** On the five critical orbits the Cowell core changes the inclination by 1.0846e-5, 1.3754e-5, 1.6453e-5, 4.1019e-6 and 9.0406e-6 rad; the mean method by 8.47e-7, 2.580e-6, 6.087e-6, −6.091e-6 and −2.1e-8. The misses are 1.00e-5, 1.12e-5, 1.04e-5, 1.02e-5 and 9.1e-6 rad: nearly the same number on all five, whatever e and ω.

**What it is: the equator of date moving under the orbit.** The fixture's elements are in TEME of each instant, and the core's field turns with the Earth's axis of date. That axis moves by 1.49e-5 rad in the 60 days (precession and nutation, from the base's frames). An orbit's plane turns about the axis at J2's node rate, so its inclination to the axis of date changes as the axis moves. This is no rate of J2's: the mean method works about one fixed axis, as its design says.

Two measurements, neither using the core:

| Orbit | fixture (Cowell core) | J2 about a fixed axis, averaged as the fixture does | difference | the pole's motion alone |
|---|---|---|---|---|
| 63.4°, e 0.05, ω 45° | 1.0846e-5 | 8.7792e-7 | 9.9683e-6 | 9.9650e-6 |
| 63.4°, e 0.1, ω 45° | 1.3754e-5 | 2.6644e-6 | 1.1090e-5 | 1.1091e-5 |
| 63.4°, e 0.2, ω 45° | 1.6453e-5 | 6.1737e-6 | 1.0279e-5 | 1.0281e-5 |
| 63.4°, e 0.2, ω 135° | 4.1019e-6 | −6.1779e-6 | 1.0280e-5 | 1.0281e-5 |
| 63.4°, e 0.2, ω 90° | 9.0406e-6 | −1.2207e-6 | 1.0261e-5 | 1.0281e-5 |
| 51.6°, e 0.1 (control) | 6.8510e-6 | −9.6210e-7 | 7.8131e-6 | 7.8531e-6 |
| 98°, e 0.02 (control) | −1.0507e-5 | −2.2035e-8 | −1.0485e-5 | −1.0503e-5 |

- *Third column:* the fixed-axis integration of probe C, its osculating inclination averaged over the same 96 instants.
- *Last column:* no orbit at all. The orbit's normal is turned about the pole of date (TEME's z axis in GCRF, from `framesAt`) at J2's first-order node rate and nothing else, and the angle between the two is read at T/2 and at 60 d − T/2.
- The two agree to 3e-9 rad on the ω 45° and 135° orbits, and to 2e-8 at ω 90° (whose noise is 2e-6).

**With the pole's part taken off the Cowell side,** the mean method's changes are 3.4e-8, 8.4e-8, 8.5e-8, 8.8e-8 and 1.2e-6 rad from it, against bounds of 1.08e-6, 1.38e-6, 1.65e-6, 4.1e-7 and 5.9e-6: all five are inside the present bounds (ratios 0.03, 0.06, 0.05, 0.21, 0.21). Against bounds made again from the corrected changes (10 % of 8.8e-7, 2.66e-6, 6.17e-6 and −6.18e-6, or three times the noise) the first four are inside too (3.4e-8 against 1.1e-7, 8.4e-8 against 3.8e-7, 8.5e-8 against 6.2e-7, 8.8e-8 against 6.2e-7), and the ω 90° change, −1.24e-6, is under three times its noise. I changed nothing to that end.

**What is for others to rule.** Whether Z7 should read its elements about one axis (TEME of the epoch, or the difference of two core runs as Z2 does), or whether the mean method should carry the equator's motion, is for the reference author and the orchestrating session. The same term is in every single-run inclination of the Cowell side: the controls show it (7.8e-6 and −1.05e-5). It is 1e-5 rad and oscillates with the node; on the long case of Z8 a constant 1e-4 rad moves the lifetime by 2 to 3 % (below), so 1e-5 oscillating is far below what Z8 sees.

### The stop on Z8's long case (stop rule 1)

**The case is very sensitive, and the miss changed sign.** Before the term the mean method came down 12.63 % early; now it comes down 17.03 % late (2,995.5 d against 2,559.5 d). The mean method's own sensitivity on this case, measured in the scratchpad:

| Change | lifetime |
|---|---|
| inclination +1e-4 rad / −1e-4 rad | +2.92 % / −2.13 % |
| inclination −5e-4 rad / −1e-3 rad | −9.58 % / −17.67 % |
| area +1 % / −1 % | −2.90 % / +4.09 % |
| perigee argument +0.01 rad / −0.01 rad | −1.36 % / +2.00 % |
| step loss 0.0025 / 0.00125 / 0.01 | +0.01 % / +0.03 % / −0.27 % |

One per cent of area moves the lifetime by 3 to 4 %, and 0.006° of inclination by 2 to 3 %. The same changes on the 8 m² case move it by 1.3 % and 0.1 %. The step is not the cause.

**What the Cowell core does that the mean method does not: drag lowers the inclination.** The long case was run again with the core (20×20, NRLMSISE-00 drag, 294 s for 2,500 days), each state read through `meanFromOsc` and averaged over 96 instants every 100 days, beside the mean method's samples:

| Day | Cowell: perigee height, km | e | ω, ° | i, ° | mean: perigee height, km | e | ω, ° | i, ° |
|---|---|---|---|---|---|---|---|---|
| 100 | 301.41 | 0.19150 | 225.53 | 63.3967 | 301.47 | 0.19150 | 225.43 | 63.4028 |
| 500 | 313.24 | 0.15983 | 228.78 | 63.3857 | 314.04 | 0.15973 | 227.40 | 63.4136 |
| 1000 | 328.39 | 0.12283 | 234.43 | 63.3773 | 330.18 | 0.12281 | 229.37 | 63.4256 |
| 1500 | 340.53 | 0.09122 | 241.76 | 63.3787 | 347.01 | 0.09178 | 230.92 | 63.4357 |
| 2000 | 347.33 | 0.06327 | 251.99 | 63.3678 | 364.18 | 0.06601 | 232.54 | 63.4439 |
| 2500 | 313.49 | 0.02133 | 271.11 | 63.3445 | 375.72 | 0.03981 | 235.57 | 63.4498 |

- In the core the mean inclination falls by 0.055° in 2,500 days. In the mean method it rises by 0.047° from day 100 (the zonals' and J2's own long-period rates, which the core has too). They are 0.048° apart at day 1,000 and 0.105° at day 2,500.
- The perigee argument follows: 5° apart at day 1,000, 36° at day 2,500. Near the critical inclination the perigee's turn is set by how far the inclination is from 63.435°, and 0.05° is more than the 0.035° the orbit started from it.
- **Drag's averaged rate of the inclination in air that turns with the Earth**, by Gauss's equation with the method's own drag quadrature (scratch): −8.19e-7 rad a day at the epoch, −0.017° a year. Over 1,000 days that is −0.047°, the 0.048° measured.

**A scratch experiment, for the owner's decision; nothing of it is in `src`.** A copy of `front.ts` in the scratchpad with drag's averaged rates added by the same quadrature as `dragRates`: of the inclination ("i"), also of the node ("n"), also of the perigee ("w"). The fifteen Z8 rows against Cowell:

| Case | as built | + i | + i, n | + i, n, w |
|---|---|---|---|---|
| 63.4°, e 0.1, ω 45° / 135° / 225° / 315° | −0.56 / −2.20 / +1.92 / +0.25 | −0.27 / +0.05 / +0.50 / −0.31 | −0.26 / +0.05 / +0.52 / −0.31 | +0.04 / −0.59 / −0.18 / +0.02 |
| 63.4°, e 0.2, ω 45° / 135° / 225° / 315° | −0.42 / +0.43 / −1.10 / +1.17 | +0.06 / +0.20 / −0.46 / +0.11 | +0.07 / +0.21 / −0.46 / +0.12 | +0.30 / +0.46 / −0.39 / +0.50 |
| **the long case** | **+17.03** | **+3.86** | +3.81 | **+2.68** |
| 62°, ω 45° / 225° | +0.01 / +0.56 | +0.34 / +0.32 | +0.34 / +0.32 | +0.35 / +0.30 |
| 65°, ω 45° / 225° | +1.30 / −0.44 | +0.29 / +0.14 | +0.29 / +0.14 | +0.36 / +0.17 |
| J2 alone, e 0.1 / e 0.2 | −0.65 / −0.41 | −0.00 / +0.15 | 0.00 / +0.15 | +0.36 / +0.36 |

Drag's rate of the inclination alone takes the long case from +17.03 % to +3.86 % and brings every other row within 0.5 %. With the node and the perigee as well the long case is at +2.68 %. This is evidence of where the remainder is, not a build: it was not derived with care, not checked against the core by differences, and its cost is a second pass of the drag quadrature unless folded into `dragRates`.

**What I can say about the remainder.** J2's second-order rates are right against the core (Z7's 17 changes, and the fixed-axis integration). On twelve cases they close the miss. On the long case they uncover a second, opposite error of about the same size that was hidden before: without J2's rate the perigee rose too slowly (early by 12.6 %), and without drag's fall of the inclination the perigee keeps rising where the core's turns away (late by 17 %). Whether drag's rates of the plane are built or the limit is pinned is the owner's decision.

### The lifetimes before and after

| Case | before | after | move |
|---|---|---|---|
| P4 400 km, 0.5° | 135.766 d | 135.764 d | −0.00 % |
| P4 400 km, 28.5° | 145.188 d | 145.196 d | +0.01 % |
| P4 400 km, 51.6° | 160.016 d | 160.025 d | +0.01 % |
| P4 400 km, 98° | 153.983 d | 153.991 d | +0.01 % |
| P4 300 km, 51.6° | 90.648 d | 90.651 d | +0.00 % |
| P4 550 km, 51.6° | 94.948 d | 94.949 d | +0.00 % |
| P4 400 km, 51.6°, measured | 101.695 d | 102.390 d | **+0.68 %** |
| P12 (a) ω 0° / 90° / 270° | 380.398 / 449.527 / 411.593 d | 380.426 / 449.328 / 411.539 d | +0.01 / −0.04 / −0.01 % |
| P12 (b) ω 0° / 90° / 270° | 382.435 / 422.684 / 439.199 d | 382.514 / 422.532 / 439.053 d | +0.02 / −0.04 / −0.03 % |
| Z1 60°, ω 45° / 225° | 619.792 / 522.134 d | 619.686 / 521.905 d | −0.02 / −0.04 % |
| Z1 62°, ω 45° / 225° | 668.737 / 493.860 d | 669.279 / 493.818 d | +0.08 / −0.01 % |
| Z1 63.4°, ω 45° / 225° | 426.496 / 818.029 d | 430.576 / 836.178 d | +0.96 / **+2.22 %** |
| Z1 65°, ω 45° / 225° | 505.781 / 629.999 d | 506.336 / 630.613 d | +0.11 / +0.10 % |
| Z1 67°, ω 45° / 225° | 594.892 / 562.512 d | 594.960 / 562.424 d | +0.01 / −0.02 % |

- **Against Cowell.** P4: +0.44, +0.30, +0.03, −0.01, −0.10, −1.21, +0.67 % (was +0.44, +0.30, +0.02, −0.01, −0.10, −1.22, −0.01 %). P12 (a): −0.03, −0.29, +0.08 %; (b): +0.03, +0.09, +0.07 %. Z1: 60° −0.15 / +0.50, 62° −0.47 / +0.44, 63.4° **−0.11 / +0.29** (was −1.05 / −1.88), 65° −0.47 / +0.04, 67° +0.26 / +0.03 %.
- **The largest move is Z1 at 63.4°, ω 225°: +2.22 %**, towards Cowell, as the reviewer foresaw (his finding that Z1's −1.05 and −1.88 % were mostly this bias).
- **The measured-activity row of P4 moved by +0.68 %**, far more than the other circles (0.01 %). It is the step on that row, not the size of the term: P10's printed row there now reads +0.734 % between the default step and a quarter of it (it was +0.068 %), and the quarter-step lifetime moved by +0.02 % only (101.625 to 101.644 d). The default run takes 604 steps where it took 608, and the storm of May 2024 falls differently in them. P10 does not bound that row; P4 holds it at 3 %.

### The time

- `j2SecondRates`: 0.15 µs a call (`zonalRates` 3 to 4 µs, `dragRates` 100 to 160 µs on this machine).
- The 400 km, 51.6° case (bundled, plain node, the least of 15 runs after 3 warm-ups, taken three times, before and after in turn): before 296.1, 314.8, 287.2 ms; after 289.5, 291.0, 291.2 ms. **The least of three: 287.2 ms before, 289.5 ms after** (611 steps both; 160.016 d and 160.025 d). The difference is inside the scatter. Inside the test (Z5, one run): 358 ms, beside other work on the machine.

### The reviewer's leftovers

- Comments in `src/astro/propagate/` that name J3 alone as the term beyond J2: none are left (Task 5 removed them with `j3Rates`; searched again).
- `src/design/design-lesson-key.ts`, lines 98 to 100: a code comment; corrected (above).
- **Text a user reads, left as it is and listed for the owner:** `life.method.mean` "Mean elements (fast; J2 and drag)", `life.methodNote` "… with J2 and drag only …", and `life.f.j3j4` "(the field beyond J2, to degree and order 20)" in `en.ts`, `ru.ts` and `th.ts` (the reviewer's lines: en 1873, 1875, 1855). For the mean method the box now means the zonals of degree 3 to 20 and no tesseral, and J2 is carried to the second order.
- `docs/PHYSICS.md`, lines 3038 to 3049 ("Only the J2 and drag boxes are read …"): a document, not touched; listed.

### What I did not do

- No tuning. No constant, step or point count was chosen to move a lifetime or a change.
- **No drag rate of the inclination, the node or the perigee in `src`.** The scratch experiment above is evidence only.
- Nothing for the motion of the equator of date: the mean method still works about one fixed axis.
- No rate of the mean anomaly at the second order (Brouwer's eq. (39)): the method does not use the mean anomaly.
- No second-order short-period conversion, and no J2 × Jn coupling terms.
- The two test files were run once on the final code (their figures do not depend on the machine). No other test file was run: the files that pin mean-method lifetimes will have moved again by the amounts in the table above, and still await the re-record. `docs/development/reports/PA-P-rerecord.md` is staler by this task and was not touched.
- Brouwer's eqs. (40) and (41) were copied from the page and confirmed against eq. (29) by differences; they were not compared with a second printed source (Kozai 1962 or Liu 1974 were not opened).
- With `forces.j2` off: 40 runs of the mean method (five orbits, drag on and off, both natures, `j3j4` on and off) equal the previous commit in every sample, by a scratch comparison; no case of the two test files asserts it with `j3j4` on.
- Edge orbits through the new term (e = 0; i = 0, 1e-9 rad, 180°; the critical inclination exactly; e = 0.7): finite, and the semi-major axis kept, in a scratch run of 60 days; no test holds them.

## Task 6: Z7's inclination against a fixed axis

> **An amendment made after a result was seen.** It is the orchestrating session's ruling of 2026-12-04, and the independent reviewer rules on it.
>
> **What was seen.** With J2's second-order term built (at `49b7672`), the five inclination changes of Z7 failed, at 9.2, 8.1, 6.3, 24.8 and 1.5 times their bounds. The implementer stopped and pointed at the frame: the fixture reads the elements in TEME of each instant, and the equator of date moves under the orbit during the run.

### The amendment first proposed, tested and withdrawn

The orchestrating session first proposed reading the elements in a frame held fixed at the epoch (TEME of the epoch). I tested it with the Cowell core alone. The core integrates in GCRF, and its 2×0 field acts in the Earth-fixed frame of `framesAt`, so with zero Earth orientation it acts about the pole of date. TEME of each instant has that pole as its z axis. Over the 60 days the pole moves 1.49e-5 rad, seen from TEME of the epoch.

The same Cowell track was read three ways, against a fixed-axis J2 integration of my own from the same state. Inclination change, rad:

| Orbit | TEME of each instant (the fixture) | TEME of the epoch | Fixed axis | Noise |
|---|---|---|---|---|
| e 0.05, ω 45° | 1.0846e-5 | 1.0981e-5 | 8.804e-7 | 2–4e-8 |
| e 0.1, ω 45° | 1.3754e-5 | 6.292e-6 | 2.662e-6 | 1.2e-7 |
| e 0.2, ω 45° | 1.6453e-5 | 1.912e-6 | 6.171e-6 | 7e-8 |
| e 0.2, ω 135° | 4.102e-6 | −1.0441e-5 | −6.176e-6 | 7e-8 |
| e 0.2, ω 90° | 9.041e-6 | −5.531e-6 | −1.210e-6 | 2.0e-6 |

What the three readings show:
- ~~**The date frame carries a kinematic pole term.**~~ Date less fixed axis is about 1.0e-5 rad on all five orbits; the implementer had 9.968e-6 on the first.
- ~~**The epoch frame keeps a real effect.**~~ Epoch less fixed axis is +1.01e-5, +3.63e-6, −4.26e-6, −4.27e-6 and −4.32e-6 rad, and depends on where the node is.
- **Correction (Task 7, from the independent reviewer's finding 6 on Task 6; checked by the reference author):** the two struck readings were the wrong way round. The figures stand.
  - **The date frame is the bounded one.** Over 400 days the inclination in TEME of each instant, less the fixed axis, stays a bounded swing with the node's period: 0 to +1.8e-5 rad at e 0.2, −1.4e-6 to +1.1e-5 at e 0.05. That is the inclination to the field's own axis, the pole of date.
  - **The epoch frame is the kinematic one.** In TEME of the epoch it swings ever wider, to −6.6e-5…+1.06e-4 rad at e 0.2 and −1.0e-4…+9.7e-5 at e 0.05, because the pole moves away from the epoch's axis.
  - This was measured with the core at 2×0 against the fixed-axis RK4, 400 days, every 10 days. The withdrawal of the epoch-frame proposal and the ruling are not affected.
- **So the epoch frame does not give the fixed-axis quantity, and the proposal is withdrawn.** Judged in the epoch frame, a fixed-axis method would still miss by about 9.2, 5.8, 19 and 4.1 times the bound on four of the five orbits.
- **The other seventeen changes are untouched by the frame.** The eccentricity vector differs between the two frames by 0.2 % of its change at most, and the perigee radius and |e| do not depend on the frame.

### The ruling

The Cowell core cannot say whether the mean method carries J2's own second-order rate of the inclination. Its 2×0 field acts about the pole of date, and the pole's motion under the orbit changes the inclination by 4e-6 to 1.1e-5 rad in 60 days. That is as large as, or larger than, the second-order change itself (9e-7 to 6e-6).

**A named, measured effect that is not modelled.** The pole's motion under the orbit is a real effect. The mean method works about one axis and is not asked to carry it. It is a bounded oscillation with the node's period, of 4e-6 to 1.1e-5 rad over these 60 days. The implementer measured −17.7 % of lifetime per −1e-3 rad of inclination on the most sensitive case, so 1.1e-5 rad puts a bound of about 0.2 % on a lifetime.

**What changes in Z7:**
1. The five inclination changes are judged against a fixed-axis J2 integration that I wrote: a classical fourth-order Runge–Kutta step about the z axis of TEME of the epoch, with the field's GM, radius and J2, from the same state. It is independent of the module and of the implementer's integration, and averaged and spanned exactly as the Cowell side is. It is in `make_j2second.mjs` (`fixedAxisAverages`) and stored in `j2second.json` (`z7[].fixedAxis`); `--fixed-axis-only` added it to the present file in 8 s.
2. **Its right to stand as a reference is shown, not assumed.** On the changes that do not depend on the frame (the perigee radius and |e|, on the four orbits where they are judged), it must agree with the Cowell core within the core's own bound rule. The test asserts this.
3. The other seventeen changes stay judged against the Cowell core, untouched.
4. The bound rule is unchanged: max(10 % of the change, 3 × noise), where for these five the noise is the fixed-axis side's window shift. A change under three times its noise is not judged, and is named.

**Convergence of the fixed-axis integration**, 2.5 s against 5 s steps: the inclination changes agree to all five printed digits (the last on ctrl-i98, 1.2e-12 rad), the perigee radius to 4 mm, |e| to 3e-10.

**The agreement of point 2**, written before the module was run:

| Orbit | a(1 − e): fixed axis / core, m | difference / bound | \|e\|: fixed axis / core | difference / bound |
|---|---|---|---|---|
| e 0.05, ω 45° | 239.145 / 239.131 | 0.014 m / 23.9 m | −3.3915e-5 / −3.3913e-5 | 2e-9 / 3.4e-6 |
| e 0.1, ω 45° | 381.736 / 381.717 | 0.019 m / 38.2 m | −5.1206e-5 / −5.1203e-5 | 3e-9 / 5.1e-6 |
| e 0.2, ω 45° | 490.500 / 490.481 | 0.019 m / 49.0 m | −5.8588e-5 / −5.8585e-5 | 3e-9 / 5.9e-6 |
| e 0.2, ω 135° | −489.261 / −489.243 | 0.018 m / 48.9 m | 5.8355e-5 / 5.8353e-5 | 2e-9 / 5.8e-6 |

They agree to a thousandth of their bounds. The moving pole leaves the perigee radius and the eccentricity's length alone, as it should.

**The fixed-axis inclination changes and their bounds**, written before the module was run:

| Orbit | Change, rad | Noise | Judged | Bound |
|---|---|---|---|---|
| e 0.05, ω 45° | 8.8040e-7 | 3.6e-8 | yes (24 times the noise) | 1.08e-7 |
| e 0.1, ω 45° | 2.6616e-6 | 1.26e-7 | yes (21 times) | 3.78e-7 |
| e 0.2, ω 45° | 6.1714e-6 | 7.5e-8 | yes (83 times) | 6.17e-7 |
| e 0.2, ω 135° | −6.1755e-6 | 7.4e-8 | yes (83 times) | 6.18e-7 |
| e 0.2, ω 90° | −1.2099e-6 | 1.96e-6 | **no** (0.62 times its noise) | — |

So Z7 now judges 21 changes: the seventeen against the core and four inclinations against the fixed axis. One more is not judged, named: the inclination at ω 90°.

Z8 is unchanged, the long case included.

### The run

The two test files were run once after everything above was written, against the module at `49b7672`. Nothing was adjusted. `npm run -s typecheck` is clean.

**`tests/astro-propagate-short-period.test.ts`: 10 of 10 pass.**

**`tests/astro-propagate-nature.test.ts`: 12 pass and 1 fails (Z8's long case); P8 is a to-do; 247 s.**

**Z7 passes: all 21 judged changes are inside their bounds, worst 0.305.** Ratios to the bound:

| Orbit | e cos ω | e sin ω | i (fixed axis) | a(1 − e) | \|e\| |
|---|---|---|---|---|---|
| e 0.05, ω 45° | 0.055 | 0.077 | 0.305 | 0.130 | 0.100 |
| e 0.1, ω 45° | 0.058 | 0.073 | 0.217 | 0.112 | 0.066 |
| e 0.2, ω 45° | 0.033 | 0.041 | 0.137 | 0.082 | 0.054 |
| e 0.2, ω 135° | 0.035 | 0.038 | 0.137 | 0.054 | 0.011 |
| e 0.2, ω 90° | 0.067 | not judged | not judged | not judged | not judged |

- **Not judged at ω 90°** (each under three times its noise): e sin ω, i (against the fixed axis, 0.62 times its noise), a(1 − e), |e|.
- **The fixed-axis reference agrees with the core** in a(1 − e) and |e| on the four judged orbits (asserted).
- No change that passed before fails now.

**Z8 fails on one of its thirteen cases, the long case:** 63.4°, e 0.2, ω 225°, 4 m², Cowell 2,559.5 d, mean method **+17.03 %**. The owner has been asked to decide on that case; it is left exactly as it was. The other twelve:

| Case | Mean against Cowell |
|---|---|
| 63.4°, e 0.1, ω 45° / 135° / 225° / 315° | −0.56 / −2.20 / +1.92 / +0.25 % |
| 63.4°, e 0.2, ω 45° / 135° / 225° / 315° | −0.42 / +0.43 / −1.10 / +1.17 % |
| 62°, e 0.2, ω 45° / 225° | +0.01 / +0.56 % |
| 65°, e 0.2, ω 45° / 225° | +1.30 / −0.44 % |

The J2-alone rows (printed): −0.65 % and −0.41 %.

**Machine time:** the fixed-axis reference took 8 s, the probe before it about 1.5 minutes, and the test run 248 s.

## Task 7: drag's rates of the plane, the long cases and the missing pins, the checks

> Written on 2026-12-04 by the reference author, on `claude/s20-pa-p-s1` at `dcb2c19`, after the independent review of Task 6 (the reviewer's figures are quoted as the reviewer's). Tests, fixtures, generators and this report only; the bodies of `j2-second.ts`, `zonal-rates.ts` and the changed parts of `front.ts` were not read. Every bound below was written here before the module was run against it. The reference side is `task7.json`, made by `make_task7.mjs` with the Cowell core and with a fixed-axis J2 integration of its own; no mean method runs in it.

### The ruling and the design

The review found three things for the reference author.

**Two long cases fail.**
- Z8's long case (63.4°, e 0.2, ω 225°, 4 m²) misses by +17.03 %.
- A second long case (e 0.05, 0.5 m²) misses by +3.34 % and is in no test.
- The reviewer confirmed the implementer's diagnosis. The atmosphere turns with the Earth, so drag has a component across the orbit plane and lowers the inclination. The Cowell track falls 16.3e-3° in 700 days, and does not fall with the atmosphere's rotation off; the reviewer's drag-torque integral, −34.2e-3°, matches the measured gap of −34.8e-3°. The mean method takes from drag only the rates of the size and shape.

**Four breaks pass every check:**
- the secular second-order perigee rate dropped;
- the second-order node rate dropped;
- the term applied with `forces.j2` off;
- the forcing's e² cos 2ω part (D) zeroed.

**The ruling** (the orchestrating session, 2026-12-04, under the owner's standing decision that this limit is repaired and not pinned; the owner has been told and may still choose to pin). The drag average gives the rates of ALL the elements the method advances, through Gauss's equations, from the same acceleration samples it already takes: the inclination, the node, and the eccentricity vector with its turning. There is no new force and no new switch; it acts whenever drag is on.

### Z8 amended: the long cases by a stated principle

> **An amendment made after a result was seen.** It is the orchestrating session's ruling of 2026-12-04, from the reviewer's recommendation, for the reviewer's re-review.

**The principle**, stated before any result of the new term:
- A lifetime case is judged at 3 % against the Cowell method with the whole field...
- ...unless the Cowell method's own lifetime moves by more than 3 % when the area is changed by +1 % or −1 %. The case is then ill-conditioned against the whole field, through tesseral resonance crossings that kick the inclination.
- Such a case is judged at 3 % against the Cowell method with the zonals alone (20×0). Its whole-field figure is printed and recorded as a named limit: **"multi-year lifetimes at the critical inclination: tesseral resonance crossings"**.

**Measured with the core alone** (`task7.json`, `z8`; whole field unless stated):

| Case | Nominal | Area +1 % | Area −1 % | Zonals alone (20×0) | Ruling |
|---|---|---|---|---|---|
| 63.4°, e 0.2, ω 225°, 4 m² | 2,559.521 d (`j2second.json`) | 2,598.728 d (**+1.53 %**) | 2,715.296 d (**+6.09 %**) | 2,624.192 d (+2.53 %) | **ill-conditioned**: judged against the zonals alone |
| 63.4°, e 0.05, ω 225°, 0.5 m² | 2,148.200 d | 2,121.399 d (−1.25 %) | 2,148.526 d (+0.02 %) | 2,151.259 d (+0.14 %) | judged against the whole field |

The first case's figures equal the reviewer's to the digit, its 20×0 run included. The second case is added to Z8 with the whole field as its reference. **The named limit:** on the first case the tesserals move the Cowell lifetime by −2.46 % (2,559.5 against 2,624.2 days), and 1 % of area moves it by +1.5 % and +6.1 %.

The other thirteen Z8 rows keep the whole field and their 3 %. Their sensitivity was not measured; they passed there.

### Z9: drag's rate of the inclination, by differences

**What is compared.** The change of the inclination over 60 days, [with drag − without drag], from one state:
- **Cowell side:** the whole field, the first- to last-revolution averages of the osculating inclination.
- **Mean side:** j2 and j3j4 on, T/2 to 60 d − T/2.
- **Bound:** max(10 % of the change, 3 × its noise), the noise from moving all four windows a quarter revolution. Under three times its noise, not judged and named.

**The frame.** The core is read in TEME of each instant. The frame's term cancels in the difference of two runs from one state: the same difference read in TEME of the epoch agrees within 1 % of the bound on every judged orbit (below), which the test asserts at a tenth of it.

**Area and span.** The area-to-mass ratio was chosen so that each orbit lives well past the 60 days and its change stands 13 to 100 times above the noise.

| Orbit (area, 100 kg) | [drag − no drag] Δi, rad | Noise | Times the noise | Read in TEME of the epoch | Frame difference / bound | Bound |
|---|---|---|---|---|---|---|
| 400 km circle, 51.6° (1 m²) | −5.7826e-5 | 4.6e-6 | 13 | −5.8028e-5 | 0.01 | 1.37e-5 |
| 500 km circle, 98° (4 m²) | −6.0735e-5 | 5.9e-7 | 103 | −6.0712e-5 | 0.00 | 6.07e-6 |
| 350 km circle, 90° (0.5 m²) | −8.9740e-5 | 6.1e-6 | 15 | −8.9745e-5 | 0.00 | 1.83e-5 |
| the long case's orbit, 63.4°, e 0.2, ω 225° (4 m²) | −5.6176e-5 | 3.6e-6 | 16 | −5.6117e-5 | 0.01 | 1.06e-5 |
| 400 km circle, 0° (1 m²) | +5.3e-7 | 3.9e-7 | 1.4 | −2.0e-7 | — | **not judged** |

**The equatorial orbit** does not give an exact zero on the Cowell side. The pole's motion and the tesserals tilt it by up to 4e-5 rad in 60 days, with and without drag alike. Its [drag − no drag] difference, 5e-7, is under three times its noise and is not judged. The symmetry argument holds for the mean method, which keeps i = 0.

**The node and the perigee are printed, not judged.** The Cowell side's [drag − no drag] node change is −3.7e-2 rad on the 400 km, 51.6° orbit. Almost all of it is indirect: the size shrinks under drag, so J2's node rate changes, which the method already carries. The direct part, drag's own torque on the node, is of the size of the inclination's change (about 6e-5 rad over these spans), under a thousandth of the indirect part. I found no quantity that separates it above the noise without a model of the indirect part, so none is judged.

### Z10: the pins the review found missing

**(a) J2's secular second-order node and perigee rates.** The reference is the fixed-axis J2 integration (its right to stand is shown in Z7), against the mean method with j2 alone.

The span is one first-order perigee period, so that the offsets between revolution-averaged and mean elements return to where they started: those offsets turn with the perigee, and are of the size of the second-order part itself.

The quantities are the node's change and the eccentricity vector's angle's change, both unwrapped. The bound is max(10 % of the SECOND-ORDER part, 3 × noise). The second-order part is the fixed-axis change less the textbook first-order rate (Brouwer 1959; Vallado 2013, §9.6: Ω̇ = −(3/2) n J2 (R/p)² cos i, ω̇ = (3/4) n J2 (R/p)² (5 cos² i − 1)) at the first window's averaged a, e and i, times the span between the windows' centres. Because those averaged elements carry first-order offsets of their own, the second-order part so defined is uncertain by a few tens of per cent of itself; that sets only the size of the bound.

| Orbit (perigee 300 km, ω 45°) | Element | Span | Fixed-axis change | Noise | 5 s against 2.5 s | Second-order part | Times the noise | Bound |
|---|---|---|---|---|---|---|---|---|
| 51.6°, e 0.1 | node | 129.38 d | −8.402252 rad | 5.5e-8 | 1.7e-8 | −5.7475e-3 | 104,000 | 5.75e-4 |
|  | perigee | | 6.287386 | 2.4e-6 | 4.4e-7 | 7.5725e-3 | 3,100 | 7.57e-4 |
| 140°, e 0.1 | node | 62.11 d | 4.979327 | 3.4e-6 | 5.0e-9 | 7.2807e-3 | 2,100 | 7.28e-4 |
|  | perigee | | 6.289401 | 4.5e-6 | 2.1e-7 | 1.2653e-2 | 2,800 | 1.27e-3 |
| 10°, e 0.01 | node | 22.77 d | −3.217434 | 1.0e-5 | 2.4e-9 | −1.1269e-2 | 1,100 | 1.13e-3 |
|  | perigee | | 6.292627 | 5.8e-4 | 1.5e-7 | 2.6800e-2 | 46 | 2.68e-3 |

All six are judged; the second-order part stands 46 to 104,000 times above the noise. On 51.6°, e 0.1, it agrees in size with the reviewer's (node −4.50e-3 and perigee +6.19e-3 rad over 115 days).

**(b) The forcing's e² cos 2ω part (D).** At the exact critical inclination (arccos(1/√5)) the first-order perigee rate is 0, and the eccentricity vector's turning over 60 days is J2's second order alone. Measured with the fixed axis at e 0.4:
- ω 0° and 90° (cos 2ω = ±1): it turns +8.06e-4 and −8.00e-4 rad;
- ω 45° and 135° (cos 2ω = 0): −2.1e-5 and +1.4e-5.

So at ω 0° and 90° the turning is almost all the cos 2ω part, and that part zeroed would miss by about 100 % of the judged change.

The judged changes, by Z7's rule:

| Orbit | Element | Change | Noise | Judged | Bound |
|---|---|---|---|---|---|
| e 0.4, ω 0° | e cos ω | −1.97e-6 | 5.6e-7 | yes (3.5 times) | 1.69e-6 |
|  | e sin ω | 3.2182e-4 | 3.4e-7 | yes | 3.22e-5 |
|  | \|e\| | −1.84e-6 | 5.6e-7 | yes (3.3 times) | 1.69e-6 |
|  | i | −5.5e-7 | 7.2e-7 | **no** | — |
| e 0.4, ω 90° | e cos ω | 3.2125e-4 | 8.6e-7 | yes | 3.21e-5 |
|  | e sin ω, \|e\|, i | | | **no** (1.1 to 1.2 times their noise) | — |

**(c) `forces.j2` off.**
- With j2 off, j3j4 off and no drag, the mean method's a, e, i, node and perigee argument must not change at all over 30 days: last sample equal to the first, exactly. Its first sample must be the state's Kepler elements, since there is no conversion (to rounding: 1e-6 m in a, 1e-12 in e and rad).
- With j2 off and j3j4 on, the last sample's changes of e cos ω, e sin ω, i and the node must equal the test's own quadrature (Z6's, 720 points) integrated over the same 30 days by a classical Runge–Kutta step of half a day. The integration includes the node's share of the perigee's turn.
- The bound is 1e-3 of the largest of the four changes. Z6 holds `zonalRates` to that quadrature within 4e-12 of the largest rate. What is left is the method's own step: second order, up to five days, on rates that change by about a tenth over the span. I estimate it at 2e-4 of the change.
- The orbits: perigee 350 km, e 0.02, 51.6°, ω 90°; perigee 300 km, e 0.05, 63.4°, ω 45°.

### The frame correction (Task 6)

The reviewer's finding 6 on Task 6 is right, and the text of "Task 6: Z7's inclination against a fixed axis" is corrected there, attributed. Over 400 days the inclination read in TEME of each instant, less the fixed axis, stays bounded: 0 to 1.8e-5 rad at e 0.2, −1.4e-6 to 1.1e-5 at e 0.05. Read in TEME of the epoch it swings ever wider, to 1.06e-4. I measured this with the core at 2×0 against the fixed-axis RK4 over 400 days. The ruling is not affected.

### For the re-record table (no change now)

`tests/propagator.test.ts`, "turns the plane", reads 1.0007752 with state 'mean' against its bound of 5e-4 (the reviewer's finding 4). Its reference is the first-order node rate, −(3/2) n J2 (R/p)² cos i, while the method now carries J2's second-order node rate. A re-record would need the reference to include J2's second-order secular node rate: Brouwer (1959), the γ2² part of his eq. (41) as the module implements it. Better, the reference should be the change of a fixed-axis track as Z10 (a) measures it, rather than any closed form. That test is not edited here.

### Machine time

- `make_task7.mjs`: 628 s of wall time on four processes. The seven long runs of Z8 took 240 to 348 s each (about 2,100 s of core time); Z9's ten runs 3 to 9 s each; Z10's ten tracks 0 to 2 s each.
- The probes: the 400-day frame check, about 1 minute; the cos 2ω check, seconds.

### The run

The two test files were run once after everything above was written, against the module at `dcb2c19`, which does not yet have drag's rates of the plane. Nothing was adjusted after the run. `npm run -s typecheck` is clean.

**`tests/astro-propagate-short-period.test.ts`: 11 of 11 pass.** That includes Z10 (c), the j2-off path:
- With j2 and j3j4 off, the elements are unchanged exactly, and the first sample is the state's Kepler elements.
- With j3j4 on, the mean method's 30-day changes equal the quadrature's within 3.0e-8 and 3.1e-7 of the largest change (bound 1e-3).

**`tests/astro-propagate-nature.test.ts`: 13 pass and 3 fail; P8 is a to-do; 259 s.**

**Z8** fails on its two long cases, as expected before the new term:
- The first long case, against the zonals alone (2,624.192 d), misses by **+14.15 %**. Against the whole field it is +17.03 % (printed).
- The second long case, against the whole field (2,148.200 d), misses by **+3.34 %**.
- The other thirteen rows pass as before.

**Z9** fails on all four judged orbits, as expected: today's mean method has no drag rate of the plane. Its [drag − no drag] Δi is −2.5e-7, −4.9e-9, 0 and −2.5e-8 rad, against the core's:

| Orbit | Core's Δi, rad | Miss, times the bound |
|---|---|---|
| 400 km, 51.6° | −5.78e-5 | 4.2 |
| 500 km, 98° | −6.07e-5 | 10.0 |
| 350 km, 90° | −8.97e-5 | 4.9 |
| the long case's orbit | −5.62e-5 | 5.3 |

The equatorial orbit is not judged. The frame's term cancelled on all four judged orbits (asserted).

**Z10 (a) passes on all six**, as it should if the module's second-order node and perigee rates are right:

| Orbit | Node | Perigee |
|---|---|---|
| 51.6°, e 0.1 | 0.017 of the bound | 0.028 |
| 140°, e 0.1 | 0.034 | 0.031 |
| 10°, e 0.01 | 0.067 | 0.152 |

**Z10 (b), a finding: 2 of its 4 judged changes fail.**
- The two that carry the cos 2ω part pass: e sin ω at ω 0° (0.004 of the bound) and e cos ω at ω 90° (0.046). A cos 2ω part zeroed would miss there by about 100 % of the change.
- At ω 0°, e cos ω and |e| fail at **1.073** times their bounds. The fixed axis gives −1.97e-6 and −1.84e-6, the mean method −1.6e-7 and −2.9e-8, and the bound is 1.69e-6.
- Those two changes are only 3.5 and 3.3 times their noise, the smallest judged changes in the file. I do not know whether that is a real second-order rate the method lacks, or an offset between averaged and mean elements that moves as the perigee turns by 8e-4 rad. The check stands as written; this is for the implementer and the reviewer.
- Not judged: i at ω 0°; e sin ω, |e| and i at ω 90°.

**Machine time:** the generator ran 628 s of wall time (about 2,100 s of core time on four processes), the probes about 1 minute, the two test files 260 s.

## Task 7: the implementation

> The implementer's part of Task 7, on 2026-12-04, on `claude/s20-pa-p-s1` over the reference author's `ce8e0e7`. Nothing under `tests/` was edited and nothing was fitted to an expected value. **Z9 passes on its four judged orbits and Z8 on all fourteen lifetimes; no stop rule was met.** One case fails, as it did before this task: Z10 (b)'s two changes at ω 0° (1.073 times their bound). I examined it as asked: **no rate is missing**; the fixture's averaging window is not one revolution at e = 0.4. The evidence is in "Z10 (b), examined" below, and I changed nothing for it.

### What was built

One file, `src/astro/propagate/front.ts` (49 lines added, 21 removed). No new file, no new force, no new switch.

- **`dragRates`** takes from each of the samples it already has (the drag acceleration at its 24 or 36 points; no further call of the atmosphere) three more averages, by Gauss's equations on the mean ellipse. With S, T and N the drag along the radius, across it in the plane and along the orbit's normal, θ the argument of latitude, p = a(1 − e²) and h = √(GM p):
  - `di` = ⟨r cos θ N / h⟩, the rate of the inclination;
  - `sNode` = ⟨r sin θ N / h⟩, sin I dΩ/dt;
  - `eTurn` = ⟨[−p cos ν S + (p + r) sin ν T] / h⟩, the rate of the eccentricity vector at right angles to the direction ω gives it (e dω/dt without the node's share).
  - It still returns `da` and `de`, from the same lines as before. The two callers outside the method (`ballistic.ts`, `disposal.ts`) read `da` only.
- **Regular forms.** N is the drag along (sin I sin Ω, −sin I cos Ω, cos I), which is defined at every inclination, and nothing is divided by sin I: `advance` already carries `di` and `sNode` through the inclination vector where sin I is small. Nothing is divided by e: on a circle `eTurn` is the rate along the direction ω + 90°, and `de` (as before) the rate along ω, so together they are the whole forcing of the vector.
- **`meanRates`** adds them whenever `forces.drag` is on, with J2 on or off: `di` and `sNode` beside the zonals', and `eTurn` as a forcing (−sin ω, cos ω) · `eTurn` of (e cos ω, e sin ω). `advance` is the same code: it gives the perigee the node's share (−cos I times the node's turn) for drag as it does for the zonals. Only comments changed there.
- With J2 on the samples stay where `radiusShortPeriod` puts them; the wind is the same (air turning with the Earth at the base's rate).

### The rates of the size and shape are unchanged (scratch comparison with `ce8e0e7`)

- `dragRates(...).da` and `.de` against the commit before, on nine orbits with J2 on and off: **18 of 18 calls equal in every bit**. The orbits: 400 km at 51.6° and at 0°, 500 km at 98°, 350 km at 90°, the long case's orbit, perigee 250 km with e 0.05 at 28.5°, a transfer orbit (perigee 200 km, e 0.73, 27°), 179.5° with e 0.02, and i = 1e-9 rad.
- The mean method with drag off, 48 runs (six orbits, J2 on and off, `j3j4` on and off, both natures): equal to the commit before in every sample.
- Drag on, above the atmosphere (2,500 km): equal in every sample.

### The new rates against an independent route

The same averages formed as vectors in space, with no split along the radius and no Gauss equations: the torque r × a (whose part across the normal turns the plane) and the rate of the eccentricity vector, μ ė = a × h + v × (r × a). First at the method's own points, which checks the formulas; then at 4,000 even points of the eccentric anomaly, which shows what the method's 24 or 36 points leave. Rates per day, for 100 kg, 1 m² and C_D 2.2 at the fixtures' epoch; J2 on.

| Orbit | `di` | `sNode` | `eTurn` | vector route, same points | 4,000 points: `di`, `sNode`, `eTurn` |
|---|---|---|---|---|---|
| 400 km circle, 51.6° | −7.6399e-7 | 2.8029e-8 | 2.4018e-6 | 2.4e-15 | −7.6399e-7, 2.8029e-8, 2.4018e-6 |
| 500 km circle, 98° | −1.9103e-7 | 4.9599e-10 | −1.2564e-7 | 3.3e-15 | −1.9103e-7, 4.9599e-10, −1.2564e-7 |
| 350 km circle, 90° | −2.0402e-6 | 1.1887e-9 | −2.7866e-7 | 2.5e-15 | −2.0402e-6, 1.1887e-9, −2.7866e-7 |
| the long case's orbit (e 0.2, 63.4°, ω 225°) | −2.0637e-7 | −1.8716e-7 | −1.5705e-8 | 5.2e-15 | −2.0658e-7, −1.8719e-7, −1.9802e-8 |
| 400 km circle, 0° | 0 | 0 | 5.2697e-6 | 8.5e-16 | 0, 0, 5.2697e-6 |
| perigee 250 km, e 0.05, 28.5° | −5.0933e-7 | 4.0885e-7 | −8.1160e-6 | 2.3e-15 | −5.0980e-7, 4.0885e-7, −8.1316e-6 |
| transfer orbit (e 0.73, 27°) | −3.5158e-7 | 1.1791e-8 | −2.7472e-8 | 1.5e-14 | −3.5176e-7, 1.1765e-8, −3.0322e-8 |
| e 0.02, 179.5° | −1.8386e-8 | −5.9389e-9 | 6.6542e-6 | 5.2e-15 | −1.8386e-8, −5.9390e-9, 6.6542e-6 |
| e 0.001, i = 1e-9 rad | −6.3494e-15 | 9.2274e-17 | −3.4589e-5 | 6.5e-16 | −6.3494e-15, 9.2271e-17, −3.4589e-5 |

- The fifth column is the largest difference of the three over the largest: rounding. So the three lines of `dragRates` are Gauss's equations rightly written.
- **What the method's points leave:** nothing on the circles; on the eccentric orbits 0.1 % in `di`, and in `eTurn`, which is small there, 0.2 % (e 0.05), 9 % (the transfer orbit) and 21 % (the long case's orbit: −1.57e-8 against −1.98e-8 a day). The points are the ones the method had; the ruling adds no call of the atmosphere, so they were not changed.
- On the exactly equatorial orbit `di` and `sNode` are exactly 0, and at 1e-9 rad they are 1e-14 and less: an ordinary point.
- The long case's orbit: `di` is −2.06e-7 rad a day for 1 m², so −8.3e-7 a day, −0.017° a year, for the case's 4 m². Task 6's scratch figure was −8.19e-7 a day and the reviewer's −0.0177° a year.

### The checks

`npx vitest run tests/astro-propagate-nature.test.ts tests/astro-propagate-short-period.test.ts --disableConsoleIntercept`, once on the final code: **25 pass, 1 fails (Z10, on (b)'s two changes at ω 0°, as before this task), P8 a to-do**; 253 s. `npm run -s typecheck` is clean.

**Z9 passes: all four judged changes inside their bounds.** [drag − no drag] of the inclination's change over 60 days:

| Orbit | Cowell core, rad | mean method, rad | bound | ratio to the bound | before this task |
|---|---|---|---|---|---|
| 400 km circle, 51.6° | −5.7826e-5 | −6.0495e-5 | 1.37e-5 | **0.195** | 4.2 |
| 500 km circle, 98° | −6.0735e-5 | −5.8519e-5 | 6.07e-6 | **0.365** | 10.0 |
| 350 km circle, 90° | −8.9740e-5 | −9.7474e-5 | 1.83e-5 | **0.422** | 4.9 |
| the long case's orbit | −5.6176e-5 | −6.3118e-5 | 1.06e-5 | **0.652** | 5.3 |
| 400 km circle, 0° | +5.3e-7 | −4.3e-7 | — | not judged | not judged |

- The mean method is 5 %, 9 % and 12 % above the core on three orbits and 4 % under it on the fourth; the core's own noise is 8 %, 1 %, 7 % and 6 % of the change. The largest, 12 % on the long case's orbit, is not the quadrature (0.1 % in `di` there, above).
- The frame's term cancels on all four (asserted by the test).
- Printed, not judged, [drag − no drag] of the node, core against mean: −3.727e-2 / −3.723e-2, 5.990e-3 / 5.937e-3, −3.812e-4 / −3.887e-4, −1.787e-2 / −1.786e-2 rad. Almost all of it is the node's rate changing as the orbit shrinks, as the checks' section says.
- On the equatorial orbit the mean method's −4.3e-7 rad is not drag tilting an equatorial orbit: `di` is 0 at i = 0. I take it to be the zonals, which tilt the plane a little with and without drag while drag changes the size they act on; I did not examine it further, and it is not judged.

**Z8 passes: all fourteen lifetimes within 3 %.** The mean method against its reference:

| Case | reference, d | before this task | now |
|---|---|---|---|
| 63.4°, e 0.1, ω 45° | 589.885 | −0.56 % | **+0.04 %** |
| 63.4°, e 0.1, ω 135° | 1416.553 | −2.20 % | **−0.59 %** |
| 63.4°, e 0.1, ω 225° | 1467.203 | +1.92 % | **−0.18 %** |
| 63.4°, e 0.1, ω 315° | 563.358 | +0.25 % | **+0.02 %** |
| 63.4°, e 0.2, ω 45° | 506.588 | −0.42 % | **+0.30 %** |
| 63.4°, e 0.2, ω 135° | 698.166 | +0.43 % | **+0.46 %** |
| 63.4°, e 0.2, ω 225° | 795.904 | −1.10 % | **−0.39 %** |
| 63.4°, e 0.2, ω 315° | 461.704 | +1.17 % | **+0.50 %** |
| the first long case (e 0.2, ω 225°, 4 m²), against the zonals alone | 2624.192 | +14.15 % | **+0.15 %** |
| 62°, e 0.2, ω 45° | 623.806 | +0.01 % | **+0.35 %** |
| 62°, e 0.2, ω 225° | 571.986 | +0.56 % | **+0.30 %** |
| 65°, e 0.2, ω 45° | 529.763 | +1.30 % | **+0.36 %** |
| 65°, e 0.2, ω 225° | 614.751 | −0.44 % | **+0.17 %** |
| the second long case (e 0.05, ω 225°, 0.5 m²), against the whole field | 2148.200 | +3.34 % | **−0.16 %** |

- The worst is −0.59 %.
- **The first long case against the whole field (printed, the named limit): +2.68 %** (2,628.178 d against 2,559.521 d); it was +17.03 %.
- The J2-alone rows (printed): +0.36 % and +0.36 % (were −0.65 and −0.41).
- These are the figures of Task 6's scratch experiment with all three rates, and of the reviewer's scratch build, to the digit printed there (+2.68 %, −0.16 %, +0.15 % against the zonals alone).

**Z10.** (a) passes on all six, unchanged (it runs without drag): node 0.017, 0.034, 0.067 and perigee 0.028, 0.031, 0.152 of their bounds. (c) passes, unchanged: with J2, the field beyond it and drag off the elements do not change at all; with `j3j4` on the 30-day changes equal the test's quadrature within 2.98e-8 and 3.12e-7 of the largest (bound 1e-3). (b):

| Orbit | element | fixed axis (noise) | mean method | ratio to the bound |
|---|---|---|---|---|
| e 0.4, ω 0° | e cos ω | −1.9674e-6 (5.62e-7) | −1.5883e-7 | **1.073 (fails)** |
| | e sin ω | 3.2182e-4 (3.36e-7) | 3.2168e-4 | 0.004 |
| | \|e\| | −1.8376e-6 (5.62e-7) | −2.8918e-8 | **1.073 (fails)** |
| | i | −5.50e-7 (7.18e-7) | 6.87e-9 | not judged |
| e 0.4, ω 90° | e cos ω | 3.2125e-4 (8.57e-7) | 3.2272e-4 | 0.046 |
| | e sin ω, \|e\|, i | | | not judged |

**Everything else passes with its bound unchanged**: Z1 (worst −0.61 %), Z2 (worst ratio 0.125), Z3 (0 m), Z6 (unchanged), Z7 (all 21, worst 0.305, unchanged: it runs without drag), P4, P5 (0.680, 0.360, 0.371, 0.226, 0.321, 0.333, 0.276 %), P6 (+0.44, +0.19, +0.09, −0.08, +0.02, +0.57, +0.19 %), P7 (bit for bit), P10 (+0.063, +0.018, +0.076, −0.075, −0.098 %; printed rows +0.057, +0.810, +0.022 %), P12, and the short-period file.

### The lifetimes before and after

| Case | before | after | move | against Cowell, before → after |
|---|---|---|---|---|
| P4 400 km, 0.5° | 135.764 d | 135.759 d | −0.00 % | +0.44 → +0.44 % |
| P4 400 km, 28.5° | 145.196 d | 145.155 d | −0.03 % | +0.30 → +0.27 % |
| P4 400 km, 51.6° | 160.025 d | 160.270 d | +0.15 % | +0.03 → +0.18 % |
| P4 400 km, 98° | 153.991 d | 153.765 d | −0.15 % | −0.01 → −0.16 % |
| P4 300 km, 51.6° | 90.651 d | 90.737 d | +0.09 % | −0.10 → −0.00 % |
| **P4 550 km, 51.6°** | 94.949 d | 96.198 d | **+1.32 %** | **−1.21 → +0.08 %** |
| P4 400 km, 51.6°, measured | 102.390 d | 102.599 d | +0.20 % | +0.67 → +0.88 % |
| P12 (a) ω 0° / 90° / 270° | 380.426 / 449.328 / 411.539 d | 380.518 / 449.335 / 411.551 d | +0.02 / +0.00 / +0.00 % | −0.03, −0.29, +0.08 → −0.01, −0.28, +0.08 % |
| P12 (b) ω 0° / 90° / 270° | 382.514 / 422.532 / 439.053 d | 382.570 / 422.681 / 439.176 d | +0.01 / +0.04 / +0.03 % | +0.03, +0.09, +0.07 → +0.05, +0.12, +0.10 % |
| Z1 60°, ω 45° / 225° | 619.686 / 521.905 d | 620.292 / 521.920 d | +0.10 / +0.00 % | −0.15, +0.50 → −0.05, +0.50 % |
| Z1 62°, ω 45° / 225° | 669.279 / 493.818 d | 668.916 / 493.430 d | −0.05 / −0.08 % | −0.47, +0.44 → −0.52, +0.36 % |
| Z1 63.4°, ω 45° / 225° | 430.576 / 836.178 d | 432.778 / 828.632 d | +0.51 / −0.90 % | −0.11, +0.29 → +0.40, −0.61 % |
| Z1 65°, ω 45° / 225° | 506.336 / 630.613 d | 506.177 / 630.933 d | −0.03 / +0.05 % | −0.47, +0.04 → −0.50, +0.09 % |
| Z1 67°, ω 45° / 225° | 594.960 / 562.424 d | 594.782 / 562.676 d | −0.03 / +0.04 % | +0.26, +0.03 → +0.23, +0.08 % |

- **The largest move is P4's 550 km circle: +1.32 %, and it lands on Cowell** (−1.21 % becomes +0.08 %; it was the worst P4 row since Task 2). It is not the plane: in a scratch copy with one rate at a time, `di` alone gives 94.946 d, `sNode` alone 94.949 d, `eTurn` alone 96.200 d. On a near-circle the old method gave the eccentricity vector only the part of drag's forcing along the direction ω happened to have; the part at right angles was missing, and with it part of the perigee's sinking where the air is thick on one side of the orbit.
- The same holds for the other circles: the moves of +0.15 % (400 km, 51.6°) and −0.15 % (98°) are `eTurn`'s; `di` and `sNode` move them by 0.005 % and less. The reviewer foresaw +0.15 % on the 400 km case.
- The measured-activity row moved +0.20 %; it stays the step-sensitive row (P10 prints 0.810 % for it).

### The time

- The 400 km, 51.6° case (bundled, plain node, the least of 15 runs after 3 warm-ups, taken three times, before and after in turn): before 302.6, 290.9, 298.3 ms (611 steps); after 303.0, 297.6, 308.1 ms (616 steps). **The least of three: 290.9 ms before, 297.6 ms after, +2.3 %**, of which 0.8 % is the five more steps.
- `dragRates` alone, per call, the least of three: 139.8 µs before, 141.9 µs after (+1.5 %).

### Z10 (b), examined: no rate is missing; the window is not one revolution

**What the theory gives at ω 0°.** In Brouwer's eq. (29) the only term with g is the one in cos 2g, so the rate of G, and with it of e, carries sin 2g and is zero at g = 0. No term in the eccentricity was left out of that derivative: Task 6's probe A compared all four rates with differences of eq. (29) itself. Over the 60 days the perigee turns by 8e-4 rad, so sin 2g grows to 1.6e-3 and the rates give −2.9e-8 in |e| and −1.6e-7 in e cos ω. That is what the mean method shows (−2.89e-8, −1.59e-7).

**What the fixed-axis track gives, with my own integration** (the order-8 step, J2 about z; not the fixture's code). It reproduces the fixture: −1.966e-6 for e cos ω, and −1.394e-6 with both windows moved a quarter (the fixture: −1.9674e-6 and −1.4054e-6). Then three more readings of the same track:

| Reading | change of e cos ω | change of \|e\| |
|---|---|---|
| the fixture's window (length T), started at 0 | −1.966e-6 | −1.837e-6 |
| the same, started at j T/8, j = 1 … 7 | +6.9e-7, −1.39e-6, −1.43e-6, +4.7e-7, +2.3e-8, −7.4e-7, +1.1e-7 | +8.2e-7, −1.26e-6, −1.30e-6, +6.0e-7, +1.5e-7, −6.1e-7, +2.4e-7 |
| the fixture's window, each state turned to Brouwer mean elements by `meanFromOsc` first (all eight starts) | −1.58e-7 to −1.60e-7 | −2.77e-8 to −2.93e-8 |
| a window of one revolution of the track itself (perigee to perigee, 11,657.240 s), osculating elements | −1.583e-7 (moved a quarter: −1.585e-7) | −2.886e-8 (−2.889e-8) |
| the rates, first and second order, over that span | −1.581e-7 | −2.880e-8 |

- **The cause.** The fixture's window is the Kepler period of the epoch's osculating semi-major axis, 11,686.033 s. The epoch is the perigee, where the osculating a stands 19 km above its mean (11,130.2 against 11,110.9 km), so that period is 0.25 % too long: the track's own period, perigee to perigee over 444 revolutions, is 11,657.240 s, and the window is **1.00247 revolutions**. At e = 0.4 the osculating e at perigee is 8e-4 above its mean, so a window that starts at the perigee and counts 0.25 % of a revolution twice is biased by about 2e-6. The first window starts at the perigee; the last does not.
- **The noise is understated.** Moving both windows a quarter revolution, the fixture's measure of noise, gives 5.6e-7. Over eight starts the change runs from −1.97e-6 to +6.9e-7.
- **With a window of exactly one revolution the track agrees with the rates** to 2e-10 in e cos ω and 6e-11 in |e| (0.1 to 0.2 % of the change), and moving the window changes nothing (2e-10). The inclination agrees too: 6.856e-9 against 6.841e-9.
- At ω 90° it is the same: the window is 0.99655 revolutions (the track's period is 11,726.541 s); with one revolution the track gives e sin ω −1.582e-7 and |e| −2.842e-8, the rates −1.585e-7 and −2.849e-8.
- **So nothing was changed in `j2-second.ts`.** The check's two failing changes are a property of its window at this eccentricity, and the ruling on it is the reference author's and the reviewer's. A window of one revolution of the track, or the states turned to mean elements before averaging, would make both well posed; the mean method then sits at 0.1 % of the change.
- The same window is used in Z7, Z9 and Z10 (a). There the judged changes are 20 to 100,000 times their noise and the eccentricities are 0.2 at most; I did not re-measure their noise over eight starts.

### What I did not do

- No tuning: no constant, step or point count was chosen to move a lifetime or a change.
- **`de` is as it was**, by the ruling: the part of drag along the velocity. The whole in-plane drag would change it by 1e-4 to 2.5e-4 of itself on the nine orbits above (for example −1.8252e-5 against −1.8250e-5 a day on the long case's orbit, −9.6268e-5 against −9.6292e-5 at 179.5°). That is not built.
- The drag quadrature's points are as they were. What they leave in `eTurn` on eccentric orbits (above) was measured, not repaired.
- Nothing for the tesserals: the first long case's +2.68 % against the whole field is the named limit of the checks' section.
- Nothing in `j2-second.ts`, `zonal-rates.ts` or `short-period.ts`.
- Only the two test files, the typecheck and scratch probes were run. The files that pin mean-method lifetimes move again with this task, by the amounts in the table above (the 550 km circle most), and still await the re-record; `PA-P-rerecord.md` was not touched.
- Text a user reads was not touched: `life.methodNote` still says "J2 and drag only".
- Edge orbits through the new rates (i = 0, 1e-9 rad, 179.5°; e = 0; the transfer orbit) were run through `dragRates` in the scratch comparison above, and the equatorial circle through the method in Z9's printed row; no test asserts them.


## Task 7: the averaging window, and corrections

> The reference author's part, on 2026-12-04, on `claude/s20-pa-p-s1` over the implementer's `69518f6`. Tests, fixtures, generators and this report only; no file under `src/` was read beyond its signatures, and no expected value comes from the module. **Every bound below was written here before the module was run against it.** The run is at the end.

### 1. The window of Z10 (b): established, with the fixed-axis integration alone

The implementer's claim is that the fixture's averaging window is not one revolution of the track at e = 0.4, and that this, not a missing rate, gives Z10 (b)'s two failures. I checked it with my own fixed-axis RK4 (the generator's, 2.5 s, J2 about the z axis of TEME of the epoch), not with the implementer's integration. The measurement is `tests/fixtures/astro/propagate/make_window.mjs`, which writes `window.json`; `node make_window.mjs --report` prints every figure in this section.

**One revolution of the track, as defined and measured here:**
- For e ≥ 0.05, the **mean anomalistic period**: the mean interval between perigee passages. A perigee passage is r · v crossing zero upward, found by linear interpolation between samples 2.5 s apart (fixed axis) or 5 s apart (Cowell core).
- ~~For e ≤ 0.02~~ For e below 0.05, the **mean draconitic period**: the mean interval between ascending node passages (z crossing zero upward). On the equatorial circle it is the passages of the half-plane y = 0, x > 0. *(Correction in Task 8, from the review's finding 6: `make_window.mjs` takes the draconitic period for every e below 0.05, and this line now says what it does. No fixture orbit lies between 0.02 and 0.05, so no figure changes.)*
- Each is taken over the four revolutions after the start (for the first window) and the four before the span's end (for the last window).

**The window, in revolutions of the track**, at e 0.4 and the exact critical inclination:

| Orbit | the track's revolution | the fixture's window (the Kepler period of the epoch's osculating a) | the window in revolutions |
|---|---|---|---|
| ω 0° | 11,657.240 s | 11,686.033 s | **1.002470** |
| ω 90° | 11,726.541 s | 11,686.033 s | **0.996546** |

**The change of e cos ω and |e| over eight window starts** (both windows moved forward k W / 8, k = 0…7), ω 0°:

| Window | e cos ω: change at k = 0 | spread over the eight starts | \|e\|: change at k = 0 | spread |
|---|---|---|---|---|
| the fixture's (1.00247 revolutions) | −1.967e-6 | 2.663e-6 (from −1.97e-6 to +6.9e-7) | −1.838e-6 | 2.664e-6 |
| one revolution of the track | **−1.589e-7** | **6.4e-10** | **−2.902e-8** | **2.8e-10** |

- **It holds.** With the present window the change runs over eight starts from −1.97e-6 to +6.9e-7, as the implementer found. The one quarter-revolution shift the fixture took as the noise (5.6e-7) understates that spread nearly five times.
- With one revolution of the track, the change is −1.589e-7 in e cos ω and −2.902e-8 in |e|, and moving the window changes it by less than 1e-9. The implementer's figures (−1.583e-7 and −2.886e-8, with one perigee-to-perigee period over 444 revolutions) differ from mine by 6e-10 and 1.6e-10. That is the difference between the two measures of the period, and 4 % and 6 % of the new bounds.
- The same holds at ω 90°: e sin ω and |e| give −1.585e-7 and −2.865e-8 with one revolution of the track, and the inclination at both perigee arguments gives 6.856e-9 and 6.759e-9. Kozai's integral √(1 − e²) cos i alone predicts 6.9e-9 from the |e| change, which supports the inclination figure.

### 2. The ruling, recorded

> **An amendment made after a result was seen** (the third in this package): the orchestrating session's ruling of 2026-12-04, recorded for the reviewer.
> - The averaging window of a revolution-averaged element is **one revolution of the TRACK**.
> - The noise of a change is **the spread over at least eight window starts**, not one shift.
> - It applies to Z10 (b) entirely, regenerated through the generator.
> - For Z2, Z7, Z9 and Z10 (a), stated before their measurement: a family is regenerated with the corrected window if any of its judged changes moves by more than a tenth of its bound, or if any verdict "judged / not judged" would change with the eight-start noise. Otherwise it stays, with the measurement recorded.
> - The bound rule is unchanged everywhere: max(10 % of the change, 3 × noise). A change under three times its noise is not judged, and is named.

How I apply it:
- **The change** is the one at k = 0: the first window from 0, the last ending at the span's end. Its noise is the largest less the smallest of the change over the eight starts.
- **The mean method's span** is matched to the windows' centres, W_first / 2 to span − W_last / 2, with each reference run's own W. The no-drag and drag runs of Z9 have different last windows, and so do the 20×0 and 2×0 runs of Z2.
- **Z10 (a)**'s first-order part is taken at the first track window's averages, times the span between those centres.

### 3. The other families, measured with the references alone

`make_window.mjs` re-runs each family's reference from its fixture's own start state:
- Z2: the core at 20×0 and 2×0, 30 days;
- Z7: the core at 2×0, and the fixed axis;
- Z9: the core with the whole field, with drag and without;
- Z10: the fixed axis, at 2.5 s and at 5 s.

It averages each run over both windows at eight starts. Every orbit of every family is measured, not only the most and the least eccentric. Z7's two controls are printed only and are left out of the table.

**It reproduces the fixtures:** with the present window, k = 0 and k = 2 equal the fixtures' `first`/`last` and `first+`/`last+` on every run of every family, to 1e-9 relative at worst. The core's dense output does not move with the instants asked for.

**How far each window is from one revolution of the track** (first / last window):

| Family | Orbits (e) | the present window, in revolutions of the track |
|---|---|---|
| Z2 | e 0.02 / 0.05 / 0.001 | 0.99939 / 0.99969 / 0.99686 |
| Z7 | e 0.05, 0.1, 0.2 (ω 45°, 135°), 0.2 (ω 90°) | 0.99969, 0.99967, 0.99963, 0.99963, **0.99741** |
| Z9, no drag | 400 km 51.6°, 500 km 98°, 350 km 90°, the long orbit (e 0.2), equatorial | 1.00212, 1.00077, 1.00074, 0.99963, 1.00290 |
| Z9, with drag | the same | 1.00214 / **1.00864**, 1.00078 / 1.00578, 1.00075 / **1.00929**, 0.99966 / **1.00967**, 1.00292 / 1.01099 |
| Z10 (a) | e 0.1 (51.6°), 0.1 (140°), 0.01 (10°) | 1.00013, 1.00063, **1.00420** |
| Z10 (b) | e 0.4, ω 0° / 90° | **1.00247 / 0.99655** |

With drag, the last revolution is up to 1 % shorter than the epoch's Kepler period: the orbit has shrunk.

**Each judged change and its noise, present window against one revolution of the track.** The "move" is |change with the track window − change with the present window| over the present bound. For Z10 (a) the change is the second-order part, so the different span between centres is taken out by the first-order rate. The track column's bound is the new bound.

| Family | Orbit | Element | present window: change (quarter-shift noise) | present window: eight-start spread | track window: change (eight-start noise) | new bound | move, of the present bound |
|---|---|---|---|---|---|---|---|
| Z2 | e0.02-hp350-i51.6-w90 | node | 1.922e-3 (1.329e-7) | 4.273e-7 | 1.922e-3 (4.233e-7) | 1.922e-4 | 0.000 |
| Z2 | e0.02-hp350-i51.6-w90 | i | 1.871e-5 (1.012e-8) | 4.496e-8 | 1.871e-5 (4.897e-8) | 1.871e-6 | 0.001 |
| Z2 | e0.02-hp350-i51.6-w90 | e cos ω | 8.648e-4 (1.358e-6) | 4.727e-6 | 8.648e-4 (4.725e-6) | 8.648e-5 | 0.000 |
| Z2 | e0.02-hp350-i51.6-w90 | e sin ω | 1.278e-3 (9.364e-7) | 3.253e-6 | 1.278e-3 (3.240e-6) | 1.278e-4 | 0.000 |
| Z2 | e0.05-hp300-i63.4-w45 | node | 1.804e-3 (7.701e-8) | 2.651e-7 | 1.804e-3 (2.619e-7) | 1.804e-4 | 0.000 |
| Z2 | e0.05-hp300-i63.4-w45 | i | -7.916e-6 (4.274e-9) | 5.907e-9 | -7.918e-6 (3.145e-9) | 7.918e-7 | 0.003 |
| Z2 | e0.05-hp300-i63.4-w45 | e cos ω | 5.068e-4 (5.366e-9) | 1.292e-8 | 5.068e-4 (7.394e-9) | 5.068e-5 | 0.000 |
| Z2 | e0.05-hp300-i63.4-w45 | e sin ω | -6.891e-5 (1.416e-9) | 2.049e-8 | -6.890e-5 (1.114e-8) | 6.890e-6 | 0.001 |
| Z2 | e0.001-a700-i98.19-w90 | node | -1.052e-3 (2.874e-8) | 3.558e-8 | -1.051e-3 (1.055e-8) | 1.051e-4 | 0.000 |
| Z2 | e0.001-a700-i98.19-w90 | i | -2.677e-7 (5.601e-9) | 3.062e-8 | -2.648e-7 (1.054e-9) | 2.648e-8 | 0.107 |
| Z2 | e0.001-a700-i98.19-w90 | e cos ω | -1.176e-3 (1.386e-6) | 4.339e-6 | -1.175e-3 (4.041e-6) | 1.175e-4 | 0.002 |
| Z2 | e0.001-a700-i98.19-w90 | e sin ω | 1.237e-3 (1.134e-6) | 3.874e-6 | 1.237e-3 (3.823e-6) | 1.237e-4 | 0.001 |
| Z7 | crit-e0.05-w45 | e cos ω | -3.440e-4 (5.124e-7) | 7.189e-7 | -3.437e-4 (4.197e-9) | 3.437e-5 | 0.009 |
| Z7 | crit-e0.05-w45 | e sin ω | 2.983e-4 (1.229e-7) | 1.354e-6 | 2.983e-4 (1.257e-8) | 2.983e-5 | 0.001 |
| Z7 | crit-e0.05-w45 | i | 8.804e-7 (3.604e-8) | 9.502e-8 | 8.501e-7 (5.023e-10) | 8.501e-8 | 0.281 |
| Z7 | crit-e0.05-w45 | a(1 − e), m | 2.391e+2 (3.845e+0) | 5.164e+0 | 2.369e+2 (2.938e-2) | 2.369e+1 | 0.094 |
| Z7 | crit-e0.05-w45 | \|e\| | -3.391e-5 (4.517e-7) | 8.484e-7 | -3.368e-5 (4.509e-9) | 3.368e-6 | 0.067 |
| Z7 | crit-e0.1-w45 | e cos ω | -5.733e-4 (5.050e-8) | 3.253e-7 | -5.733e-4 (1.010e-8) | 5.733e-5 | 0.000 |
| Z7 | crit-e0.1-w45 | e sin ω | 5.012e-4 (1.559e-7) | 5.534e-7 | 5.014e-4 (1.886e-8) | 5.014e-5 | 0.004 |
| Z7 | crit-e0.1-w45 | i | 2.662e-6 (1.260e-7) | 2.751e-7 | 2.588e-6 (1.323e-9) | 2.588e-7 | 0.195 |
| Z7 | crit-e0.1-w45 | a(1 − e), m | 3.817e+2 (3.845e+0) | 9.204e+0 | 3.787e+2 (4.419e-2) | 3.787e+1 | 0.079 |
| Z7 | crit-e0.1-w45 | \|e\| | -5.120e-5 (7.783e-8) | 4.317e-7 | -5.103e-5 (2.111e-9) | 5.103e-6 | 0.033 |
| Z7 | crit-e0.2-w45 | e cos ω | -7.969e-4 (3.055e-9) | 3.751e-7 | -7.969e-4 (2.267e-8) | 7.969e-5 | 0.000 |
| Z7 | crit-e0.2-w45 | e sin ω | 7.132e-4 (5.522e-8) | 6.671e-7 | 7.133e-4 (3.237e-8) | 7.133e-5 | 0.002 |
| Z7 | crit-e0.2-w45 | i | 6.171e-6 (7.461e-8) | 2.643e-7 | 6.107e-6 (9.584e-10) | 6.107e-7 | 0.104 |
| Z7 | crit-e0.2-w45 | a(1 − e), m | 4.905e+2 (2.238e+0) | 8.453e+0 | 4.881e+2 (3.138e-2) | 4.881e+1 | 0.048 |
| Z7 | crit-e0.2-w45 | \|e\| | -5.859e-5 (4.386e-8) | 4.425e-7 | -5.847e-5 (1.955e-9) | 5.847e-6 | 0.020 |
| Z7 | crit-e0.2-w135 | e cos ω | -8.003e-4 (2.163e-7) | 4.298e-7 | -8.004e-4 (1.442e-8) | 8.004e-5 | 0.001 |
| Z7 | crit-e0.2-w135 | e sin ω | -7.250e-4 (3.965e-7) | 5.959e-7 | -7.249e-4 (3.669e-9) | 7.249e-5 | 0.001 |
| Z7 | crit-e0.2-w135 | i | -6.176e-6 (7.416e-8) | 2.642e-7 | -6.112e-6 (9.849e-10) | 6.112e-7 | 0.103 |
| Z7 | crit-e0.2-w135 | a(1 − e), m | -4.892e+2 (4.452e-1) | 8.469e+0 | -4.883e+2 (3.200e-2) | 4.883e+1 | 0.019 |
| Z7 | crit-e0.2-w135 | \|e\| | 5.835e-5 (4.348e-7) | 5.601e-7 | 5.849e-5 (1.818e-9) | 5.849e-6 | 0.023 |
| Z7 | crit-e0.2-w90 | e cos ω | -6.824e-4 (1.933e-6) | 4.060e-6 | -6.832e-4 (2.593e-8) | 6.832e-5 | 0.012 |
| Z7 | crit-e0.2-w90 | e sin ω | -4.203e-6 (1.426e-6) *not judged* | 5.117e-6 | -9.615e-7 (3.408e-9) | 9.615e-8 | 0.758 |
| Z7 | crit-e0.2-w90 | i | -1.210e-6 (1.960e-6) *not judged* | 1.982e-6 | -2.061e-8 (5.954e-10) | 2.061e-9 | 0.202 |
| Z7 | crit-e0.2-w90 | a(1 − e), m | -1.534e+1 (4.434e+1) *not judged* | 5.637e+1 | -1.658e+0 (1.821e-2) | 1.658e-1 | 0.103 |
| Z7 | crit-e0.2-w90 | \|e\| | -3.046e-6 (1.432e-6) *not judged* | 5.122e-6 | 1.995e-7 (1.320e-9) | 1.995e-8 | 0.755 |
| Z9 | c400-i51.6 | i | -5.783e-5 (4.563e-6) | 7.699e-6 | -5.441e-5 (3.038e-6) | 9.113e-6 | 0.250 |
| Z9 | c500-i98 | i | -6.074e-5 (5.913e-7) | 1.302e-6 | -6.013e-5 (1.390e-6) | 6.013e-6 | 0.100 |
| Z9 | c350-i90 | i | -8.974e-5 (6.115e-6) | 1.130e-5 | -8.978e-5 (1.128e-5) | 3.385e-5 | 0.002 |
| Z9 | long-e0.2-w225 | i | -5.618e-5 (3.547e-6) | 4.904e-6 | -5.824e-5 (3.007e-6) | 9.020e-6 | 0.194 |
| Z9 | c400-i0 | i | 5.260e-7 (3.852e-7) *not judged* | 7.824e-7 | 4.769e-7 (8.559e-7) *not judged* | — | 0.043 |
| Z10a | i51.6-e0.1-w45 | node (2nd-order part) | -5.748e-3 (5.518e-8) | 4.932e-7 | -5.747e-3 (4.000e-7) | 5.747e-4 | 0.001 |
| Z10a | i51.6-e0.1-w45 | angle (2nd-order part) | 7.573e-3 (2.409e-6) | 1.256e-5 | 7.573e-3 (1.038e-5) | 7.573e-4 | 0.000 |
| Z10a | i140-e0.1-w45 | node (2nd-order part) | 7.281e-3 (3.401e-6) | 3.401e-6 | 7.279e-3 (2.020e-6) | 7.279e-4 | 0.002 |
| Z10a | i140-e0.1-w45 | angle (2nd-order part) | 1.265e-2 (4.492e-6) | 2.136e-5 | 1.265e-2 (1.309e-5) | 1.265e-3 | 0.002 |
| Z10a | i10-e0.01-w45 | node (2nd-order part) | -1.127e-2 (1.006e-5) | 1.006e-5 | -1.126e-2 (3.547e-7) | 1.126e-3 | 0.005 |
| Z10a | i10-e0.01-w45 | angle (2nd-order part) | 2.680e-2 (5.791e-4) | 7.696e-4 | 2.611e-2 (1.498e-3) | 4.493e-3 | 0.257 |
| Z10b | icrit-e0.4-w0 | e cos ω | -1.967e-6 (5.620e-7) | 2.663e-6 | -1.589e-7 (6.415e-10) | 1.589e-8 | 1.073 |
| Z10b | icrit-e0.4-w0 | e sin ω | 3.218e-4 (3.356e-7) | 4.206e-6 | 3.217e-4 (4.507e-10) | 3.217e-5 | 0.005 |
| Z10b | icrit-e0.4-w0 | i | -5.501e-7 (7.183e-7) *not judged* | 1.084e-6 | 6.856e-9 (1.529e-10) | 6.856e-10 | 0.258 |
| Z10b | icrit-e0.4-w0 | \|e\| | -1.838e-6 (5.618e-7) | 2.664e-6 | -2.902e-8 (2.764e-10) | 2.902e-9 | 1.073 |
| Z10b | icrit-e0.4-w90 | e cos ω | 3.213e-4 (8.574e-7) | 3.621e-6 | 3.224e-4 (2.256e-10) | 3.224e-5 | 0.037 |
| Z10b | icrit-e0.4-w90 | e sin ω | -5.560e-6 (4.936e-6) *not judged* | 6.357e-6 | -1.585e-7 (5.900e-10) | 1.585e-8 | 0.365 |
| Z10b | icrit-e0.4-w90 | i | -9.809e-7 (1.208e-6) *not judged* | 1.506e-6 | 6.759e-9 (9.895e-11) | 6.759e-10 | 0.273 |
| Z10b | icrit-e0.4-w90 | \|e\| | -5.430e-6 (4.936e-6) *not judged* | 6.358e-6 | -2.865e-8 (2.592e-10) | 2.865e-9 | 0.365 |

"*not judged*" marks a change under three times its noise. Changes not judged under either window are shown with "—" as the new bound.

**The rule, family by family:**

| Family | largest move of a judged change | verdicts that change with the eight-start noise | decision |
|---|---|---|---|
| Z2 | **0.107** (e 0.001, the inclination: −2.677e-7 → −2.648e-7, bound 2.68e-8) | none | **regenerated**, by a margin of 0.007 |
| Z7 | **0.281** (e 0.05, the inclination against the fixed axis) | **four**, on e 0.2, ω 90°: e sin ω, i, a(1 − e) and \|e\| become judged | **regenerated** |
| Z9 | **0.250** (400 km, 51.6°: −5.783e-5 → −5.441e-5) | none | **regenerated** |
| Z10 (a) | **0.257** (e 0.01, the angle's second-order part) | none | **regenerated** |
| Z10 (b) | **1.073** (e 0.4, ω 0°: e cos ω and \|e\|) | **six**: ω 0°, e cos ω and \|e\| are not judged with the present window's eight-start noise, and i is judged with the track's; ω 90°, e sin ω, \|e\| and i become judged | **regenerated** (by the ruling in any case) |

So **all five families are regenerated**; none stays. Z2 crosses the line by the least: the e = 0.001 orbit's inclination change moves by 0.107 of its bound, and every other Z2 change by 0.003 or less.

**What the new reference does to the bounds** (all in the table above):
- **Z7, e 0.2, ω 90°** is now judged on all five elements:
  - i −2.061e-8 rad, bound 2.06e-9;
  - e sin ω −9.615e-7, bound 9.6e-8;
  - a(1 − e) −1.658 m, bound 0.166 m;
  - |e| +1.995e-7, bound 2.0e-8.
  - With the present window these changes were buried under a noise of 1.4e-6 to 2e-6 in the elements and 44 m in a(1 − e).
- **Z7's inclination** against the fixed axis moves on all five critical orbits: 8.804e-7 → 8.501e-7, 2.662e-6 → 2.588e-6, 6.171e-6 → 6.107e-6, −6.176e-6 → −6.112e-6, and −1.21e-6 (not judged) → −2.061e-8.
- **Z9**'s noise, over eight starts, stays at 2 % to 13 % of the change even with the track's window. The whole field's tesseral terms are not periodic in the revolution.
  - Two bounds tighten: 400 km from 1.37e-5 to 9.11e-6; the long orbit from 1.06e-5 to 9.02e-6.
  - The 500 km bound is about the same (6.07e-6 → 6.01e-6).
  - **The 350 km bound widens**, from 1.83e-5 to 3.39e-5: its eight-start spread is 1.13e-5 where the quarter shift gave 6.1e-6.
  - The equatorial circle stays not judged.
- **Z10 (a)**: the node bounds stay at 10 % of the second-order part. The near-circular orbit's angle bound widens from 2.68e-3 to 4.49e-3, by its eight-start spread (1.50e-3).
- **Z10 (b)**: every change is now judged, with bounds of 10 % of the change. The noise falls to 1e-10 to 6e-10 and the 5 s step differs from the 2.5 s step by 2.4e-10 in e cos ω, 2.3e-10 in |e| and 2e-13 in i at ω 0° (similar at 90°).

**The checks' own assertions under the new reference**, from the references alone:
- **Z7, the fixed axis's right to stand**: on a(1 − e) and |e| the fixed axis agrees with the core within **0.0004 to 0.016 of the new bound** on all five critical orbits. The worst case is e 0.2, ω 90°: −1.6605 against −1.6583 m, bound 0.166 m.
- **Z9, the frame's term**: on the four judged orbits the difference read in TEME of the epoch less that read in TEME of each instant is **0.0002 to 0.022 of the new bound**, under the 0.1 the test asserts.
- **Z10 (a)**, 5 s less 2.5 s on the track windows: node 1.7e-8, 5.0e-9, 2.4e-9; angle 4.4e-7, 2.1e-7, 1.5e-7. These are under 1e-3 of every bound.

**How the tests take it.** `tests/astro-propagate-nature.test.ts` reads, for Z2, Z7, Z9 and Z10, the `track` averages of `window.json` and its windows `W`:
- the change at k = 0;
- the noise as the spread over the eight starts;
- the mean method between the windows' centres.

The start states, areas and spans still come from `zonals.json`, `j2second.json` and `task7.json`, whose stored windows are no longer read by these checks. They stay as the record of what was judged before. `window.json` was written at `69518f6`; it uses the core, the front's `elementsOf` and the field, not the mean method.

### 4. The ±1 % baselines (correction)

> **Correction**, from the orchestrating session's point 2.

- **My Task 7 reply** gave the first long case's sensitivities as −0.97 % and +3.47 %. Those are 2,598.728 d and 2,715.296 d taken against the zonal-only 2,624.192 d, which is the wrong baseline. The principle speaks of the Cowell method's own whole-field lifetime moving, so the baseline is the whole-field 2,559.521 d: **+1.53 % and +6.09 %** (the reviewer's figures too).
- I checked this report and the test:
  - The table in "Z8 amended: the long cases by a stated principle" already gives +1.53 % and +6.09 % against 2,559.521 d.
  - The test computes the sensitivity against the whole-field nominal (`c.nominal`, the first case's `j2second.json` lifetime; the second case's 20×20 run in `task7.json`). It carries no constant for these figures.
  - So the error was in the reply only, and nothing in a file needed changing.
- The second long case's −1.25 % and +0.02 % are against its whole-field 2,148.200 d: 2,121.399 / 2,148.200 − 1 = −1.248 %, and 2,148.526 / 2,148.200 − 1 = +0.015 %. They stand.
- The verdicts do not change: the first case is ill-conditioned and judged against the zonals alone; the second is judged against the whole field.

### 5. What my checks hold of `eTurn` and of Z9's long-orbit miss

**`eTurn`** is drag's turning of the eccentricity vector. The implementer measured it as 21 % short of a 4,000-point quadrature on the long case's orbit at the method's own points.
- That shortfall is on the eccentric orbits only. The implementer's table shows the method's points leave nothing on the circles, so **the 21 % does not apply to P4's 550 km circle.** The +1.32 % move there is `eTurn` itself (in the implementer's one-rate-at-a-time copy), computed exactly at the method's points.
- **No check of mine is sensitive to the 21 %.**
  - On the eccentric orbits where it applies (Z8 and Z1 at e 0.05 to 0.2, near the critical inclination), `eTurn` is small: −1.6e-8 rad a day per m² on the long case's orbit, about 1.6e-4 in e over the case's 2,600 days at 4 m². Beside that, J2's and J3's forcing of the eccentricity vector is about 1e-6 a day. 21 % of it cannot be told from the lifetimes at 3 %.
  - On the circles, where `eTurn` matters, P4 holds lifetimes at 3 %. The term moved the 550 km circle by 1.32 %, so even its complete absence would pass (−1.21 %). A 21 % error there would move it by about 0.28 %.
  - Z9 prints the perigee and does not judge it.
- **So `eTurn` is unpinned**, on circles and on eccentric orbits alike. I name it so for the reviewer.

**Z9 on the long orbit**: the mean method is 12 % above the core (−6.31e-5 against −5.62e-5 rad, inside the bound at 0.652). With the track window the core gives −5.824e-5 and the bound becomes 9.02e-6. The same mean value would then sit at about 0.54 of the bound; the run below says what it is. The 12 % is not the quadrature: the implementer measured 0.1 % in `di` there.

### 6. Machine time

- `make_window.mjs`: 48 s of wall time on four processes, about 3 minutes of core time, run twice (the second time with the 5 s runs added). `--report`: under a second.
- The two test files and the typecheck: below.

### 7. The run

I ran the two test files once, after everything above was written, against the module at `69518f6`, and adjusted nothing after the run. `npm run -s typecheck` is clean.

**Both files pass: 26 tests pass, P8 is a to-do (the short-period file 11 of 11, the nature file 15); 248 s.** The ratios to the bound of everything regenerated:

**Z10 (b)**, every change now judged:

| Orbit | e cos ω | e sin ω | i | \|e\| |
|---|---|---|---|---|
| e 0.4, ω 0° | 0.005 | 0.000 | 0.019 | 0.034 |
| e 0.4, ω 90° | 0.008 | 0.004 | 0.081 | 0.051 |

The two changes that failed at 1.073 now sit at 0.005 and 0.034. The mean method gives −1.5883e-7 and −2.8918e-8; the track gives −1.5891e-7 and −2.9018e-8.

**Z10 (a)**:

| Orbit | node | angle |
|---|---|---|
| 51.6°, e 0.1 | 0.017 | 0.029 |
| 140°, e 0.1 | 0.033 | 0.030 |
| 10°, e 0.01 | 0.062 | 0.062 |

**Z7**, the five critical orbits; the elements of ω 90° marked † were not judged before:

| Orbit | e cos ω | e sin ω | i (fixed axis) | a(1 − e) | \|e\| |
|---|---|---|---|---|---|
| e 0.05, ω 45° | 0.064 | 0.076 | 0.032 | 0.036 | 0.033 |
| e 0.1, ω 45° | 0.059 | 0.069 | 0.033 | 0.034 | 0.033 |
| e 0.2, ω 45° | 0.034 | 0.039 | 0.034 | 0.034 | 0.034 |
| e 0.2, ω 135° | 0.033 | 0.039 | 0.034 | 0.034 | 0.034 |
| e 0.2, ω 90° | 0.055 | 0.142 † | 0.116 † | 0.012 † | 0.047 † |

- The fixed axis's right to stand holds on all five, as measured beforehand.
- The inclination now sits at 0.03 against bounds of 10 % of the change. On ω 90° the mean method gives −2.085e-8 rad against the track's −2.061e-8.

**Z9**, the inclination change [drag − no drag]:

| Orbit | Cowell core (noise) | mean method | ratio to the bound |
|---|---|---|---|
| 400 km, 51.6° | −5.4407e-5 (3.04e-6) | −6.0495e-5 | 0.668 |
| 500 km, 98° | −6.0130e-5 (1.39e-6) | −5.8519e-5 | 0.268 |
| 350 km, 90° | −8.9783e-5 (1.13e-5) | −9.7475e-5 | 0.227 |
| the long case's orbit | −5.8243e-5 (3.01e-6) | −6.3119e-5 | 0.541 |

- The equatorial circle is not judged.
- The frame's term cancels on all four judged orbits (asserted).
- The 400 km case moved from 0.195 to 0.668. The core's change with the track window is 6 % smaller (−5.441e-5 against −5.783e-5), so the mean method's 11 % excess over it is now the largest of the four. It is inside the bound.

**Z2**:

| Orbit | node | i | e cos ω | e sin ω |
|---|---|---|---|---|
| e 0.02 | 0.048 | 0.029 | 0.004 | 0.008 |
| e 0.05 | 0.093 | 0.044 | 0.039 | 0.043 |
| e 0.001 | 0.125 | 0.216 | 0.041 | 0.037 |

Z3: 0 m.

**Everything else** passes unchanged: P4 to P7, P10, P12, Z1, Z5 printed, Z8 (fourteen lifetimes) and the short-period file.

**Machine time:** the two test files took 249 s and the typecheck under a minute; `make_window.mjs` ran twice at 48 s each.


## Task 8: the last pins and the held-out lifetimes

> The reference author's part, on 2026-12-04, on `claude/s20-pa-p-s1` at 287c81f. **The orchestrating session froze the source at 287c81f**: nothing under `src/` changes. A check below that fails is a finding to report, not to repair. Tests, fixtures, generators and this report only. Every bound, Cowell table and estimate below was written here before the module was run against it.

### Part 1. Z11: drag's turning of the eccentricity vector, and its direct node rate

The review of Task 7 (finding 1) found two of drag's three new rates pinned by nothing: zeroing drag's node rate, or zeroing or flipping its turning of the eccentricity vector, passes every check. Z11 pins them.

**The check.**
- [with drag − without drag] over the span: the Cowell core against the mean method.
- The core: the zonals alone (20×0), NRLMSISE-00 at ECSS moderate activity, 100 kg, C_D 2.2. The zonals alone are what the mean method carries; the review's finding 2 showed that the whole field's tesseral terms do not cancel in [drag − no drag].
- The mean method: j2 and j3j4 on, from the same osculating state (the Kepler state of the elements, TEME of JD 2460389.5 + 0.5).
- The change: from the first track window to the last, by the averaging-window ruling of Task 7. The noise is the spread over eight starts, and the mean method is read between the windows' centres.
- Bound: max(10 % of the change, 3 × noise). A change under three times its noise is not judged, and is named.

**The reference** is `tests/fixtures/astro/propagate/make_task8.mjs`, which writes `task8.json` at 287c81f with the core alone.

**The estimate of what each rate does**, from the core's side and not from the module:
- Once a day, over 96 instants of a revolution of the core's drag track, I take the drag acceleration from the core's own density (`airDensity`), in air turning with the Earth.
- From it, by Gauss's equations, three revolution-averaged rates:
  - drag's **direct node rate**, r sin u N / (h sin i);
  - the inclination rate;
  - the **eccentricity vector's rate** (μ ė = a × h + v × (r × a)), on the axes of e cos ω and e sin ω.
- The vector's rate is split along the revolution-averaged vector's direction, and across it: the **turning**.
- These are integrated over the span between the windows' centres. The turning and the along part are turned by J2's first-order perigee rate from where they act to the span's end, since J2 turns any vector in those axes.
- An "indirect" term, J2's perigee and node rates changed by the shrinking orbit, is added. Its sum with the direct parts is compared with the core's own change, to show the estimate holds.
- Zeroing the turning (or the direct node rate) in the mean method would move the change by the integrated turning (or direct node rate). A flipped turning would move it by twice that.

**Seven orbits measured, three chosen.** Candidates were near-circles at 550 km 51.6° (20 m²), 400 km 98° (1 m²) and 450 km 63.4° (4 m²); perigee 250 km, e 0.05, 28.5°; and three polar orbits with the perigee at ω 45°, where sin u cos u, the direct node rate's weight, is largest. Each was measured at spans of 5 to 120 days, and all are in `task8.json`.
- **On the eccentric 28.5° orbit the turning is 2 % to 30 % of the bound**, as the implementer's table predicted: the turning is about 1 % of de on eccentric orbits. So it stands above the bound only on near-circles.
- I chose the orbits and spans where the estimate puts the zeroed rate well above the bound, and where the estimate reproduces the core's change.

**(a) The turning: e cos ω and e sin ω.**

| Orbit, span | element | Cowell [drag − no drag] (noise over eight starts) | bound | estimate: all drag terms | zeroing the turning moves it by | of the bound |
|---|---|---|---|---|---|---|
| 550 km circle, 51.6°, 20 m², 60 days | e cos ω | −1.1790e-3 (2.4e-6) | 1.18e-4 | −1.249e-3 | 1.264e-3 | **10.7** |
| | e sin ω | +9.616e-5 (7.5e-6) | 2.25e-5 | −5.1e-5 | 2.92e-4 | **13.0** |
| 450 km circle, 63.4°, 4 m², 30 days | e cos ω | +3.107e-4 (3.1e-6) | 3.11e-5 | +3.200e-4 | 3.835e-4 | **12.3** |
| | e sin ω | −3.810e-4 (1.0e-7) | 3.81e-5 | −3.701e-4 | 3.434e-4 | **9.0** |

- At 63.4° J2 does not turn the vector (the perigee rate is 0.014° a day). There the estimate reproduces the core to 3 %.
- At 550 km and 51.6° the vector turns by 3.5° a day and the estimate is coarser: within 6 % in e cos ω, and 1.5e-4 off in e sin ω. That is half the turning's 2.92e-4 there, but still 6 times the bound. Zeroing the turning would be caught on all four.
- e sin ω on the 550 km circle is small (9.6e-5) beside the vector's whole drag forcing of 1e-3, so it is the most demanding of the four.
- The two circles' areas give a perigee decay of 68 km (550 km, 60 days) and 24 km (450 km, 30 days).

**(b) The direct node rate: the node, on a polar orbit**, perigee 300 km, e 0.1, ω 45°, 4 m², 10 days.

| | Cowell [drag − no drag] (noise) | bound | estimate: direct + indirect | the direct part (zeroing moves it by) | of the bound |
|---|---|---|---|---|---|
| node | −3.514e-5 (1.9e-7) | 3.51e-6 | −1.719e-5 − 1.769e-5 = −3.487e-5 | 1.719e-5 | **4.9** |

- J2 turns no node at 90°, so the shrinking orbit changes no node rate there. The indirect part, −1.77e-5, comes instead from drag's own inclination change (−3.8e-5 rad in 10 days), which gives J2's node rate a cos i.
- The estimate reproduces the core to 0.8 %.
- Ten days: over longer spans the indirect part grows as t² and the direct part as t, so the direct share falls. It is 1.8 times the bound at 20 days and 0.2 at 30.
- The node is pinned only on such an orbit: on every circle I measured the direct node rate is under 1 % of the bound, because sin u cos u averages to nothing.
- **So the direct node rate is pinned**, by one judged change, at 4.9 times the bound by the estimate.

**Not chosen:** the orbits and spans where the zeroed rate is under three times the bound, among them the reviewer's 400 km, 98° circle at 120 days (15 and 29 times; not needed beside the two circles).

**The review's finding 6, corrected.** Task 7's section said the draconitic period is used for e ≤ 0.02. `make_window.mjs` uses it for every e below 0.05. The section, the generator's head and the test's comment now say what the generator does. No fixture orbit lies between 0.02 and 0.05, so no figure changes. `make_task8.mjs` does the same.

**Machine time:** `make_task8.mjs` 88 to 100 s of wall time on four processes, run three times while the estimate was being written. The analysis was run in the scratchpad.

#### Z11's run

I ran the two test files once, after everything above was written, against the frozen source at 287c81f, and adjusted nothing after the run. `npm run -s typecheck` is clean.

**Z11 fails on one of its five judged changes. By the coordinator's instruction I stopped there: P8 was not opened.**

| Orbit, span | element | Cowell (noise) | mean method | bound | ratio to the bound |
|---|---|---|---|---|---|
| 550 km circle, 51.6°, 60 days | e cos ω | −1.1794e-3 (2.36e-6) | −1.1475e-3 | 1.18e-4 | 0.270 |
| | **e sin ω** | +9.6159e-5 (7.49e-6) | +6.6732e-5 | 2.25e-5 | **1.310 (fails)** |
| 450 km circle, 63.4°, 30 days | e cos ω | +3.1071e-4 (3.14e-6) | +3.0361e-4 | 3.11e-5 | 0.228 |
| | e sin ω | −3.8098e-4 (1.05e-7) | −3.8516e-4 | 3.81e-5 | 0.110 |
| polar, perigee 300 km, e 0.1, ω 45°, 10 days | node | −3.5144e-5 (1.94e-7) | −3.5120e-5 | 3.51e-6 | 0.007 |

Nothing was not judged.

**The finding.** On the 550 km circle at 51.6°, over 60 days, the mean method's [drag − no drag] change of e sin ω is 2.94e-5 short of the core's: 6.67e-5 against 9.62e-5, against a bound of 2.25e-5, which is three times the eight-start noise.
- As the table above said, this is the most demanding of the four turning changes. It is a tenth of the vector's 60-day drag forcing (1.2e-3), and the turning's estimated share in it is 2.92e-4, ten times the miss.
- The other three e-vector changes, which also depend on the turning by 9 to 12 times their bounds, pass at 0.11 to 0.27.
- So a zeroed or flipped turning would fail Z11 on every change. The miss itself is a tenth of what the turning is there.
- I have not examined where the 2.9e-5 comes from, as instructed. Candidates, unmeasured:
  - the mean-to-averaged offset of a near-circle's eccentricity vector, which moves as the orbit shrinks by 68 km;
  - the drag quadrature;
  - the mean method's decay over 60 days of a 96-day life.

**The direct node rate is pinned:** the polar orbit's node change agrees at 0.007 of the bound, where zeroing the direct rate would move it by 4.9 times the bound.

**Everything else passes**: 26 tests pass, 1 fails (Z11), P8 a to-do, in 270 s. Z2, Z7, Z9, Z10 and Z8 give the ratios of Task 7 to the digit. The short-period file passes 11 of 11.

### Part 2. P8: not opened

Z11 failed on a judged change, so by the orchestrating session's instruction ("if a judged change fails, STOP there and report; do not open P8") the held-out lifetimes were **not** opened.
- No mean-method lifetime was computed against `tests/fixtures/astro/drag/orekit-drag.json`, and P8 stays an `it.todo`.
- To prepare the comparison I read the fixture's layout: the five objects, their `teme` and `gcrf` states, the eight `firstRevolution` states, and PA-R's `LIFETIME_BOUNDS` in `tests/astro-propagate-drag.test.ts`, 5,508 to 5,522 s. In doing so I saw L05's stored Orekit lifetime, 28.09 d. No other lifetime was printed, and nothing was compared with the mean method.
- **What P8 will compare when it is opened**, written down now:
  - the mean method from each object's stored `teme` state (osculating), at the fixture's epoch, with j2, j3j4 and drag, the fixture's activity (F10.7 140, its average 140, Ap 15) and spacecraft; against Orekit's `lifetime`, within 3 % of it plus PA-R's bound for that object;
  - and from the eight `firstRevolution` states (GCRF, turned to TEME by the core's `gcrfToTemeState` with the fixture's hourly Earth orientation), each lifetime counted from the first instant: (largest − smallest) / mean within 1.0 % (the ruling of 2026-12-03).

### Task 8: Z11 at a fine step, and the default step's limit

> The reference author's part, on 2026-12-04, at `fdf13b1`, with the source frozen at 287c81f. The implementer examined the failure without touching source or tests, and found the mean method's step error. I verified that through the method's public option `meanStepLoss`, without reading the source.

**1. The step dependence, my own measurement.** These are Z11's five changes, the mean method [drag − no drag] less my stored core figure, through `propagate` at four values of `meanStepLoss`. Brackets give the fraction of the bound of Z11 as it stands, and the drag run's steps. The probe was a scratch bundle of `src/astro/propagate/index.ts`; it took 1 s.

| Change | bound | 0.005 (default) | 0.0025 | 0.00125 | 0.000625 |
|---|---|---|---|---|---|
| 550 km circle, e cos ω | 1.18e-4 | +3.190e-5 (0.270; 36) | +1.490e-5 (0.126; 73) | +7.784e-6 (0.066; 146) | +4.490e-6 (0.038; 292) |
| 550 km circle, e sin ω | 2.25e-5 | **−2.943e-5 (1.310)** | +9.91e-7 (0.044) | −2.851e-6 (0.127) | −1.229e-6 (0.055) |
| 450 km circle, e cos ω | 3.11e-5 | −7.098e-6 (0.228; 16) | +1.699e-6 (0.055; 32) | −6.88e-7 (0.022; 63) | −2.76e-7 (0.009; 125) |
| 450 km circle, e sin ω | 3.81e-5 | −4.181e-6 (0.110) | −2.549e-6 (0.067) | −9.66e-7 (0.025) | −7.95e-7 (0.021) |
| polar orbit, node | 3.51e-6 | +2.38e-8 (0.007; 18) | +8.8e-9 (0.002; 35) | +5.4e-9 (0.002; 70) | +6.8e-9 (0.002; 140) |

- **The implementer's table holds**: at 0.005, 0.0025 and 0.00125 my figures for the 550 km circle equal its figures to the digits it gives.
- **How each change scales:**
  - The 550 km circle's e cos ω falls by about half with each halving (3.19 → 1.49 → 0.78 → 0.45e-5): first order in the step, flattening at the finest.
  - Its e sin ω is not monotone: −2.94e-5, then +9.9e-7, −2.85e-6, −1.23e-6. The default's error is first order but crosses zero between 0.005 and 0.0025, and from 0.00125 to 0.000625 it again halves.
  - The 450 km circle's two changes fall by 2 to 4 times per halving to 0.00125, then flatten at 3e-7 to 8e-7, near the core's own noise.
  - The node does not depend on the step (2e-8 to 5e-9, against a bound of 3.5e-6).

**2. The ruling, recorded.**

> **An amendment made after a result was seen** (the fourth in this package): the orchestrating session's ruling of 2026-12-04, recorded for the reviewer. A pin of a RATE is taken at a step fine enough that the step's own error is well under the bound; the step's error at the default is a separate, named thing.

**(a) Z11 at `meanStepLoss` 0.00125**, the bound rule unchanged: max(10 % of the change, 3 × noise), the bounds of the table in Part 1.

Why 0.00125:
- It is the first value at which the step's share of every change falls under a third of the tightest bound, 2.25e-5 / 3 = 7.5e-6. I take the step's share at a step h as twice the difference between h and h / 2, as for a first-order error.
- At 0.00125 that share is 6.6e-6 in the 550 km circle's e cos ω, 3.2e-6 in its e sin ω, 8e-7 and 3.4e-7 on the 450 km circle, and 0 on the node.
- At 0.0025 it would be 1.4e-5 in e cos ω, which is over a third of 2.25e-5.

The estimate still holds there:
- Zeroing the turning moves the four eccentricity-vector changes by 10.7, 13.0, 12.3 and 9.0 bounds, and zeroing the direct node rate moves the node by 4.9 bounds.
- That estimate is from the core's side and does not depend on the method's step.
- At 0.00125 the method's remaining distance from the core is 0.002 to 0.127 of the bound. So a zeroed (or flipped) rate would still miss by about 9 to 26 bounds less that.

**(b) At the default step**, the five changes are asserted against what the default step delivers:
- **each component of the eccentricity vector within 10 % of the LENGTH of the vector's [drag − no drag] change on that orbit**: on the 550 km circle 10 % of 1.1833e-3 = 1.18e-4; on the 450 km circle 10 % of 4.916e-4 = 4.92e-5;
- the node with the bound of (a), 3.51e-6.

All figures are printed. The test reads the length from the core's change at k = 0.

**The limit, named**: "the eccentricity vector's direction on a near-circular orbit under strong drag is first-order in the step; 3.7 % of the vector's change at the default step on the 550 km, 20 m² case (4.34e-5 of 1.183e-3); ~~a quarter step moves lifetimes by 0.16 % at most (the implementer's figure, to be checked by the reviewer)~~." I have not measured the 0.16 %.
**Corrected in Task 9**, from the Task 8 re-review's finding 2. The struck clause holds only for the 34 lifetimes it was measured on: P4, P12, Z1 and Z8, where the reviewer finds 0.160 %. As a general statement it was understated. Where the method's five-day cap on the step binds, a quarter step does not show the error. **On multi-year lifetimes the step's own error is up to about 0.7 %**:
- the reviewer, at a sixteenth of the step: sun-synchronous 600 km, 10.6 years, −0.74 %; 500 km at 98°, 3.5 years, −0.68 %;
- the same at 0d6ed6a, so it is older than this package;
- I verified the second myself through `meanStepLoss`: 1,293.385 d at the default step, 1,290.790 d at a quarter (−0.20 %), 1,284.648 d at a sixteenth (**−0.676 %**); 6 s.
The named limit therefore reads: "the eccentricity vector's direction on a near-circular orbit under strong drag is first-order in the step; 3.7 % of the vector's change at the default step on the 550 km, 20 m² case; a quarter step moves the 34 lifetimes of P4, P12, Z1 and Z8 by 0.16 % at most; on multi-year lifetimes the step's error is up to about 0.7 % (sun-synchronous 600 km, 10.6 years: −0.74 %; 500 km at 98°, 3.5 years: −0.68 %, at a sixteenth of the step), older than this package." *(Restated again in three tiers in "Task 9: the pins after the review", from the review of the repair's finding 3.)*

**What the run will show.** Point 1 already ran the module at 0.00125 and at the default, so these bounds were written knowing those figures: (a) at 0.002 to 0.127, and (b) on the 550 km circle at 0.27 and 0.25, on the 450 km circle at 0.144 and 0.085, and on the node at 0.007. The bounds follow the ruling's rule and were not chosen from those figures; the run below confirms them in the test.

#### The run (Z11 in both forms)

I ran the two test files once after the amendment and adjusted nothing after the run. `npm run -s typecheck` is clean.

**Both files pass: 27 tests pass, P8 a to-do; 249 s.** Z11 passes in both forms:

| Change | (a) at 0.00125, ratio to the bound | (b) at the default step, ratio to its bound |
|---|---|---|
| 550 km circle, e cos ω | 0.066 | 0.270 (of 10 % of the vector's change, 1.18e-4) |
| 550 km circle, e sin ω | 0.127 | 0.249 (same) |
| 450 km circle, e cos ω | 0.022 | 0.144 (of 4.92e-5) |
| 450 km circle, e sin ω | 0.025 | 0.085 (same) |
| polar orbit, node | 0.002 | 0.007 (of 3.51e-6) |

Everything else gives the figures of Task 7. Z11 passed, so P8 follows.

### Part 2. P8: the held-out lifetimes, opened once

**This is the one opening.** Before this run no mean-method lifetime of these five objects has been computed by me. What I had seen of the fixture is stated in Part 1's account: its layout, PA-R's bounds, and L05's Orekit lifetime of 28.09 d. The test below is written and these bounds recorded before it runs. It runs once, and whatever comes out is the result: nothing in the test or its bounds changes after it.

**What is compared.** The source frozen at 287c81f; the mean method at its **default** step (`meanStepLoss` unset), since P8 tests what the app delivers.
- The reference: `tests/fixtures/astro/drag/orekit-drag.json` (PA-R), `lifetimes`: the five objects L05, L28, L52, L98 (a = R + 350 km, e 0.001, i 5°, 28.5°, 51.6°, 98°, 1.6 m²) and E02 (a = R + 360 km, e 0.02, 51.6°, 1.0 m²), 100 kg, C_D 2.2.
  - Orekit 13.1.9's `lifetime`: the field to 20×20, the Sun and the Moon, NRLMSISE-00 at F10.7 140, F10.7 average 140, Ap 15, to 60 km above a sphere of 6,378,137 m.
- **(i) The lifetime.** The mean method (`propagate`, `method: 'mean'`, `state: 'osculating'`) from each object's stored `teme` state at the fixture's epoch (2024-04-15 12:00 UTC).
  - Forces: j2, j3j4 and drag on; Sun, Moon and radiation pressure off, which the method leaves out by design. Activity: the fixture's indices. Spacecraft: the object's mass, drag area and C_D. Duration 365 days.
  - **Bound: |mean − Orekit| ≤ 3 % of Orekit's lifetime + PA-R's bound for the Cowell method on that object** (`LIFETIME_BOUNDS` of `tests/astro-propagate-drag.test.ts`: 5,508.2, 5,510.9, 5,516.9, 5,520.0, 5,522.2 s).
- **(ii) The spread.** The mean method from each of the object's eight stored `firstRevolution` states.
  - The states are GCRF, turned to TEME by the core's `gcrfToTemeState` at each instant with the fixture's hourly Earth orientation, linear between entries, as PA-R's test does. Each run starts at epoch + t_k.
  - Each lifetime is counted from the first instant (t_k + lifetime_k).
  - **Bound: (largest − smallest) / mean ≤ 1.0 %**, the ruling of 2026-12-03, recorded before the opening.
  - Printed beside it: the first state turned by the core against the fixture's own `teme` state, as a check of the conversion.

#### P8's run

The test was run once, alone (`vitest run tests/astro-propagate-nature.test.ts -t P8`), against the frozen source. Nothing was changed after it. **P8 passes: all five lifetimes and all five spreads within their bounds; 18 s.** `npm run -s typecheck` is clean.

| Object | Orekit | mean method | difference | bound (3 % + PA-R's) | ratio to the bound | spread over the first revolution (bound 1.0 %) |
|---|---|---|---|---|---|---|
| L05 (5°) | 28.0897 d | 28.1095 d | +0.070 % (+0.0198 d) | 0.9064 d | 0.022 | 0.475 % |
| L28 (28.5°) | 32.9517 d | 32.9160 d | −0.108 % (−0.0357 d) | 1.0523 d | 0.034 | 0.398 % |
| L52 (51.6°) | 43.4400 d | 43.3333 d | −0.246 % (−0.1067 d) | 1.3671 d | 0.078 | 0.299 % |
| L98 (98°) | 49.0137 d | 48.9879 d | −0.053 % (−0.0258 d) | 1.5343 d | 0.017 | 0.239 % |
| E02 (e 0.02) | 31.2049 d | 31.1392 d | −0.210 % (−0.0656 d) | 1.0001 d | 0.066 | 0.309 % |

The eight lifetimes from the first-revolution states, counted from the first instant, in days:

| Object | the eight lifetimes |
|---|---|
| L05 | 28.109, 28.243, 28.187, 28.153, 28.146, 28.136, 28.185, 28.141 |
| L28 | 32.916, 33.047, 33.022, 32.968, 32.972, 32.976, 33.019, 32.991 |
| L52 | 43.333, 43.426, 43.460, 43.383, 43.389, 43.394, 43.463, 43.449 |
| L98 | 48.988, 48.898, 48.966, 48.924, 48.954, 48.967, 48.965, 49.015 |
| E02 | 31.139, 31.163, 31.189, 31.123, 31.130, 31.149, 31.219, 31.191 |

- **The conversion check:** the first state, turned to TEME by the core, equals the fixture's own TEME state to 1.1e-9 m at worst.
- **The mean method lies within 0.25 % of Orekit's lifetime on all five**, against a bound of about 3.2 %. That is closer than the 3 % the mean method is held to against the app's own Cowell method elsewhere. The comparison includes the Sun, the Moon and the tesserals, which the method leaves out.
- The largest spread is L05's 0.475 %, on the near-equatorial orbit.

**The state of both files.** The full run before P8 gave 27 pass with P8 a to-do. P8's own run passes, so the nature file now holds 16 tests and the short-period file 11, and nothing is a to-do.

**Machine time for Task 8:**
- `make_task8.mjs`: about 90 s, three times.
- The step probe: 1 s.
- Two runs of the two files: 270 s and 249 s.
- P8: 18 s.

#### What Task 8's checks do not show (the re-review's notes 3 and 4, recorded in Task 9)

- **P8 is an easy set** for what Tasks 5 to 7 repaired: five near-circular orbits at 350 km, with lifetimes of 28 to 49 days. The method before those tasks (0d6ed6a) already gave −0.03, −0.02, −0.32, +0.04 and −0.74 % on it (the reviewer's figures). P8 confirms the ordinary regime independently, against Orekit with the Sun and the Moon. It says nothing of the critical inclination or of multi-year lifetimes.
- **Z11's default-step form allows 10 % of the vector's change where the method delivers 0.9 to 2.7 %.** It is a regression guard, and it still catches the zeroed and the flipped turning at 2.3 to 15.8 times its bound (the reviewer's figures). The fine-step form is the one that judges.

## Task 9: the method under very strong drag (a known limit, pending the owner's decision), and the step's error stated correctly

> The reference author's part, on 2026-12-04, at 104aca0, with the source frozen at its 287c81f state (front.ts not opened). Tests, fixtures, generators and this report only. The independent re-review of Task 8 passed it with two findings about the step, both older than Tasks 5 to 8 (present at 0d6ed6a).

### Finding 1: very strong drag, recorded as a known limit

The re-review found that the mean method can stall just above the re-entry line under very strong drag and return a wrong lifetime and a meaningless last state. Its cause, as the reviewer gives it and which I do not confirm in the source: the 60 s floor of the step overshoots below the ground, where the density is nil. Whether this is repaired before the merge or named as a limit is the owner's decision, which has been asked for. Either way, the record below lets it become an acceptance check without new reference runs.

**(a) The Cowell references.** `tests/fixtures/astro/propagate/make_strongdrag.mjs` writes `strongdrag.json`, at 104aca0.
- The cases: a 600 km circle (e 0, node 0, mean anomaly 0; TEME of JD 2460389.5 + 0.5) at 0.5°, 28.5°, 51.6° and 98°, at 0.3, 1 and 3 m²/kg (30, 100 and 300 m² on 100 kg), C_D 2.2.
- The method: the front's Cowell method (`untilDown`), with j2, j3j4 and drag on, ECSS moderate activity.
- Added: the reviewer's two stalled cases, exactly as its probes made them (e 0.0005, a = (R + h) / (1 − e)):
  - 600 km, 0.5°, 100 m²; the mean method over 30 years with 600 samples;
  - 500 km, 0.5°, 200 m²; 400 days with 50 samples.
- The runs take 1 to 26 s each; **43 s of wall time** on four processes for the fourteen.

**(b) The mean method**, through the public options only, from the same osculating state, at the default step, a half and a quarter of it (`meanStepLoss` 0.005, 0.0025, 0.00125). "Physical": every sample finite, a above the Earth's radius, 0 ≤ e < 1. Measured in a scratch probe, and printed again by the record below.

| Case | Cowell | mean, default (steps; samples physical) | a half | a quarter |
|---|---|---|---|---|
| 0.5°, 0.3 m²/kg | 128.625 d | 129.146 d +0.40 % (404; all) | 129.063 d +0.34 % (731; 1 not) | 129.115 d +0.38 % (1,310; all) |
| 28.5°, 0.3 | 138.481 d | 138.899 d +0.30 % (415; all) | 138.971 d +0.35 % (749; all) | 138.724 d +0.18 % (1,342; 1 not) |
| 51.6°, 0.3 | 150.228 d | 150.700 d +0.31 % (439; all) | 150.351 d +0.08 % (786; all) | 150.166 d −0.04 % (1,396; all) |
| 98°, 0.3 | 140.109 d | 139.540 d −0.41 % (461; all) | 139.695 d −0.30 % (820; all) | 140.230 d +0.09 % (1,454; all) |
| 0.5°, 1 | 32.736 d | 32.817 d +0.25 % (328; all) | 32.823 d +0.27 % (584; all) | 32.822 d +0.26 % (1,029; all) |
| 28.5°, 1 | 35.061 d | 35.057 d −0.01 % (340; all) | 35.119 d +0.17 % (605; all) | 35.120 d +0.17 % (1,066; all) |
| 51.6°, 1 | 37.761 d | 37.910 d +0.40 % (359; **1 not**, last a 6,082 km) | 37.763 d +0.01 % (636; 1 not) | 37.773 d +0.03 % (1,118; 1 not) |
| 98°, 1 | 36.035 d | 36.010 d −0.07 % (366; all) | 36.007 d −0.08 % (646; all) | 36.001 d −0.09 % (1,129; all) |
| 0.5°, 3 | 11.246 d | 11.269 d +0.20 % (275; **1 not**, last a −1,832,466 km) | 11.268 d +0.20 % (482; 1 not) | 11.267 d +0.18 % (833; all) |
| 28.5°, 3 | 12.037 d | 12.047 d +0.08 % (281; **1 not**, last a 6,036 km) | 12.045 d +0.07 % (492; 1 not) | 12.045 d +0.06 % (850; 1 not) |
| 51.6°, 3 | 13.114 d | 13.104 d −0.07 % (289; **1 not**, last a −9,931 km) | 13.104 d −0.08 % (505; all) | 13.103 d −0.08 % (873; all) |
| 98°, 3 | 12.175 d | 12.154 d −0.17 % (295; all) | 12.150 d −0.20 % (514; all) | 12.150 d −0.20 % (886; all) |
| **reviewer: 600 km, 0.5°, 100 m², e 0.0005** | 34.409 d | **71.813 d, +108.7 % (54,048 steps; last a −868,814 km)** | 34.502 d +0.27 % (587) | 34.502 d +0.27 % (1,035) |
| **reviewer: 500 km, 0.5°, 200 m², e 0.0005** | 3.671 d | **not down in 400 days** (570,965 steps; stuck at a perigee of 122 km) | 3.667 d −0.11 % (421) | 3.667 d −0.11 % (709) |

**What this shows:**
- **None of my twelve cases stalls.** At the default step every one is within 0.41 % of the Cowell method, including the 1 m²/kg case at 0.5°. That case differs from the reviewer's only by e 0 against 0.0005 (and the mean method's duration and samples). **The stall is that sensitive.**
- **The reviewer's two cases stall exactly as it found:**
  - On the 600 km case the default step's answer is **wrong by a factor of 2.09** (71.813 against 34.409 d, in 54,048 steps), with a last state that has a = −868,814 km.
  - The 500 km case **never comes down** at the default step (400 days and 570,965 steps, 7 minutes of machine time), against 3.671 d.
  - **The half step is right on both** (+0.27 % and −0.11 %), as is the quarter step.
- **A second, milder defect, which the twelve show:** on four of them (51.6° at 1 m²/kg; 0.5°, 28.5° and 51.6° at 3 m²/kg) the lifetime is right but the last sample is not physical: a below the Earth's radius, or negative, down to −1.8e6 km. This happens at the half step too on some, so it is not only the default step's. It is the "meaningless last state" of the reviewer's finding, without the stall.

**(c) The record**, in `tests/astro-propagate-nature.test.ts`: the case **"known limit (PA-P): the mean method under very strong drag"**, over the fourteen cases. Each case's run at three steps is printed. What it asserts:
- **'behaves'** (eight cases): the default step within 3 % of the Cowell method, and every sample physical.
- **'last sample unphysical'** (four cases): the default step within 3 % of the Cowell method, **and, as today's defect, that a sample is not physical**.
- **'stalls late'** (the reviewer's 600 km case): **as today's defect, the default step's lifetime is more than 1.5 times the Cowell method's** (today 2.09). The half step is within 3 % of the Cowell method.
- **'stalls, never down'** (the reviewer's 500 km case, run here to 20 days rather than 400, because the stalled default run costs 17 s to 20 days and 7 minutes to 400; it is stuck at the same 122 km either way): **as today's defect, the default step does not come down.** The half step is within 3 % of the Cowell method.

The assertions marked as today's defect **fail when the behaviour is repaired**, so a repair cannot pass unnoticed: it must be recorded by moving those cases to 'behaves'. They would also fail if an unrelated change moved the stall, which is the record's purpose. The figures above were measured before the record was written; it states them, and it is not a check that was blind to them.

### Finding 2: the step's error, restated

The named limit of Task 8 is corrected in place, credited to the re-review: the 0.16 % holds for the 34 lifetimes it was measured on. On multi-year lifetimes the step's error is up to about 0.7 %, older than this package. I verified the 500 km, 98° figure myself (−0.676 % at a sixteenth of the step, in 6 s of machine time), and quote the sun-synchronous −0.74 % as the reviewer's. At a quarter step that case moves by −0.20 %, more than the 0.16 % of the 34.

### Machine time

- `make_strongdrag.mjs`: 33 s, then 43 s with the two added cases.
- The scratch probes:
  - the twelve at three steps: 11 s;
  - the reviewer's two at three steps: 7 min 20 s, nearly all of it the 500 km stalled run to 400 days;
  - the 500 km stall at 20 and 400 days: 7 min 40 s;
  - finding 2's case: 6 s.
- The two test files: below.

### The run

I ran the two test files once, after everything above was written, and adjusted nothing after the run. `npm run -s typecheck` is clean.

**Both files pass: 29 tests** (the nature file 18: P4 to P8, P10, P12, Z1 to Z11, the known-limit record; the short-period file 11); **390 s**.
- The known-limit record prints the table of (b) to the digit. Every case's assertion holds as recorded: the eight that behave, the four with an unphysical last sample, the 600 km stall at 2.09 times Cowell, and the 500 km stall not down at 20 days (23,765 steps). The half step is within 3 % on both stalls.
- Everything else gives the figures of Task 8: Z11 in both forms, P8, and Task 7's ratios.
- The record adds about 120 s to the nature file, nearly all of it the two stalled default-step runs (38 s and 17 s) and their companions.


## Task 9: the stall is this package's own (not on main); the acceptance of its repair

> The reference author's part, on 2026-12-04, at 001a615. Tests, fixtures and this report only. Every bound below was written here before any result of a repair existed; the implementer starts after this commit.

**The new fact** comes from the reviewer's check of origin/main; the figures are the reviewer's.
- **The stall is not on main.** Main takes a plain forward step, which always lowers the orbit. The same six cases come down there: the 600 km, 0.5°, 100 m² case in 39.893 d and 351 steps.
- A scan of 336 runs at 0° to 5°, 400 to 700 km and 1 to 3 m²/kg has no stall. In 28 of the 336 the last sample is under the ground (down to −226 km), from the final 60 s step.
- **The stall came in with this package's midpoint step** (df47160, Task 2): the midpoint can land below the re-entry line, where the density is nil, and the step then does nothing.
- So it is **a regression of this package**, and it is repaired before the merge. No owner decision is needed for that.
- **The freeze of the source at 287c81f is lifted for this one repair, and for nothing else.** The "known limit" record of Task 9 becomes the acceptance check below. That record and its defect assertions are removed from the test; `make_strongdrag.mjs` and `strongdrag.json` are kept.

### Z12, the acceptance (in `tests/astro-propagate-nature.test.ts`)

All runs are at the method's **default step** unless said otherwise.

**(a) The fourteen cases of `strongdrag.json`:** the twelve, and the reviewer's two with my Cowell references of 34.409 d and 3.671 d.
- Within **3 % of the Cowell method**.
- **At most 2,000 steps.** The behaving cases need 275 to 461 today, and the reviewer's two need 587 and 421 at a half step. 2,000 leaves room above all of them and lies far below a stall's tens of thousands.
- **Every sample physical**, the last one included: finite, 0 ≤ e < 1, a above the Earth's radius (6,378,137 m).
- The reviewer's two keep their number of samples (600 and 50). All fourteen run one year at most (see the guard).

**(b) The end of the run.** The last sample is the point of re-entry, so its perigee height lies at the method's re-entry line: **at most 5 km under it, and never above it.**
- **The line, from the public contract:** the exported `REENTRY_ALTITUDE` = 120 km. The method's doc comment says "both stop when the perigee is below `REENTRY_ALTITUDE` … heights are a radius less 6,378,137 m", which is how each sample's `perigeeAlt` is made.
- **The tolerance:** the natural repair shortens the last step to end at the line. Since the stop is "below the line", the last sample may lie under it but never above. 5 km allows the last step's own error at the steepest descent the fourteen show, which is a few kilometres in a step of seconds there.
- Asserted on the fourteen, and on **P4's six orbits under ECSS moderate activity** (circles of 300 to 550 km), where the last sample may also overshoot today.

**(c) A scan with the mean method alone**, 180 orbits: inclinations 0°, 0.5°, 2°, 5° and 15°; 400, 500, 600 and 700 km; 1, 2 and 3 m²/kg (100 kg, C_D 2.2); e 0, 0.0005 and 0.005 (node 0, ω 0, mean anomaly 0; the Kepler state at JD 2460389.5 + 0.5).
- **The default step's lifetime within 2 % of the half step's** (`meanStepLoss` 0.0025).
- At most 2,000 steps.
- Every sample physical.

**How long the scan runs, and the guard:**
- Measured today in a scratch probe, with a 5 s guard and two years:
  - **149 of the 180 behave** (within 2 %, under 2,000 steps). Their two runs take **51 s in all**, at most 322 ms for a default run, with lifetimes of 250 d at most and 390 steps at most.
  - **14 runs stall** and were stopped, after 6 to 12 s each.
  - Several others: the half step stalls, or the last sample is not physical.
  - The whole scan took 272 s.
- **The guard.** The method has no option that caps the steps. But its `onProgress` option is "called now and then with the fraction done; return false to stop".
  - So each run is **one year at most**: the longest lifetime in the scan is 250 d, and in the fourteen 150 d.
  - Each run is **stopped at the first progress call after 2 s of wall time**. A healthy run takes at most 0.33 s.
  - A run so stopped has no lifetime, and fails.
  - The calls come about once per 1 % of the run, 3.65 days, which a stall at 60 s steps covers in about 3.5 s. So a stall costs about 4 to 7 s, not minutes.
  - The cap on duration is stated here because there is no cap on steps.

**Nothing that passes today changes its bound** (P1 to P12, Z1 to Z3, Z6 to Z11). The repair should move lifetimes by a fraction of the last step. A case that then fails is a finding.

### The run (today's source, before the repair: Z12 is expected to fail)

I ran the two test files once on today's source, after everything above was written, and adjusted nothing after the run. `npm run -s typecheck` is clean.

**28 pass and 2 fail: Z12 (a)–(b) and Z12 (c), as expected before the repair. Everything else passes with its bound unchanged.** The run took 453 s.

**Z12 (a), the fourteen:**
- **Lifetimes:** the twelve are within 0.41 % of the Cowell method, so they pass. **The reviewer's two do not come down**: both were stopped by the guard, after 7,587 and 5,484 steps, so both fail on the lifetime and on the 2,000-step ceiling.
- **Samples:** 4 of the twelve fail because a sample is not physical: 51.6° at 1 m²/kg; 0.5°, 28.5° and 51.6° at 3 m²/kg.

**Z12 (b), the end of the run:** 13 of the 20 fail.
- **On the fourteen**, the last perigee height lies outside 115 to 120 km on 12:
  - 114.1, 110.5, 25.8, 114.1, 109.2 and 89.3 km (overshoots below the line);
  - −307, −1.4e6, −351 and −16,170 km (meaningless last states);
  - 122.4 and 121.9 km on the two stalls, which are stuck above the line.
  - Only 28.5° and 51.6° at 0.3 m²/kg pass (119.8 and 116.9 km).
- **On P4's six:** the 550 km, 20 m² circle ends at 96.2 km and fails. The other five end at 116.0 to 119.99 km and pass.

**Z12 (c), the scan:** 123 of 180 orbits fail; 161 s with the guard.
- 31 do not come down at the default or the half step, or both: stalls stopped by the guard, or a run that never came down within the year.
- 16 take more than 2,000 steps.
- 97 have a sample that is not physical, 92 of them with an otherwise right lifetime: the last sample under the ground or meaningless (as low as −1.4e8 km).
- Where both steps come down, none differs by more than 2 %.

**Machine time:** the scratch scan probe 272 s; the two test files 453 s (Z12 (a)–(b) 15 s, Z12 (c) 161 s).

## Task 9: the implementation

> The implementer's part of Task 9, on 2026-12-04, on `claude/s20-pa-p-s1` over the reference author's `18c2ca5`. Nothing under `tests/` was edited and nothing was fitted. **Both test files pass, 30 of 30, Z12 (a), (b) and (c) with nothing failing; no stop rule was met.** The mean method now ends at the re-entry line and cannot stall. Away from the end of a life nothing changes by a bit.

### The cause, as it is in the code

The step of the mean method (`meanElements` in `src/astro/propagate/front.ts`), before this task:

1. `h = max(60, min(h, loss · margin / −da))`. Near the line the margin is a few kilometres and, under strong drag, da is kilometres a second (−4.6 km/s at a perigee of 122.4 km with 1 m²/kg). The loss rule then asks for milliseconds, and the floor of 60 s rules.
2. `middle = advance(el, rates, h / 2)`: half of 60 s at the start's rate puts the middle hundreds of kilometres down, under the ground.
3. `meanRates(middle, …)`: the atmosphere model gives nothing there (−2e-22 kg/m³ at 72 km under the ground), so the drag's rates are nil (da +2.8e-11 m/s in my probe).
4. `el = advance(el, thoseRates, h)`: the whole step leaves a and e where they were. The test "perigee under the line" does not fire, the time moves on 60 s, and the same happens at the next step. **That is the stall**: the run sits at 122 km until the date has moved the density enough for a middle to land in air.
5. **The meaningless last state** is the other face of the same step: when the middle lands in thick air under the line, the whole step at those rates puts the end anywhere, under the ground or at a negative a, and the test at the end accepts it as the last sample.

Nothing in the step ever asked whether the middle or the end was a state the rates mean anything at. The forward step of main did not have a middle, so it could overshoot at the end but not stall.

### The form chosen

`meanElements` only; `advance`, the rates and the Cowell paths are untouched (the Cowell front shares none of this code).

- **`aloft(el)`**: an ellipse (a and e finite, 0 ≤ e < 1, a above 6,378,137 m) whose perigee is on the re-entry line or above it. These are the only states the method takes rates from.
- **A trial step** of length dt forms the middle as before; if the middle is not aloft it gives nothing (no rate is taken); else it gives the end as before.
- **The step rule's own step is tried first, floor of 60 s included, exactly as before.** If its middle and its end are aloft, it is the step: the same arithmetic in the same order as before.
- **If not, the step reaches the line, and it is the last one.** It is found by bisection on its length, between a shorter step that ends aloft (at first: none, length 0) and one that does not, until a step is found whose middle is aloft and whose end is an ellipse with the perigee **within `LANDING` = 10 m under the line**. Its end is the last sample and its time the lifetime.
- **Why bisection and not a smaller floor.** The floor is kept because it is right away from the end (it is what stops the loss rule from shrinking the steps without end as the margin goes to nothing), and keeping it keeps every earlier step bit for bit. A smaller floor near the end would only move the overshoot, and no fixed floor is right for both 0.01 and 3 m²/kg. The last step's length is a root-finding problem (the perigee's height at the end of a step, as a function of its length, crosses the line once), and bisection needs nothing of that function but its sign, which is all there is where the density rises a thousandfold in the step.
- **Why 10 m.** It is far inside the 5 km of Z12 (b); at the line the perigee falls tens of metres to kilometres a second, so 10 m is under a second of lifetime; and it costs 2 to 16 trial steps at the end of a run (counted on P4's six and the fourteen), against 250 to 700 steps of two rate evaluations each.
- **A start that is not aloft.** A start under the line is down at the epoch: lifetime 0, one sample, no step (as the Cowell core does). A start that is no ellipse gives its one sample and no lifetime. Before, both took steps from rates that meant nothing.
- **The bisection's three ways out** (corrected after the independent review of Task 9, its finding 1; I had written that the second and third were for rates that jump and that no run reached them, and the source's comment said the same):
  - *The first, the rule:* the shortest step found that ends under the line as an ellipse, with its middle aloft, is the last step.
  - *The second IS reached, on eccentric orbits near the line.* The reviewer's figures: 194 of 3,000 random runs, up to 148 times in one run (e 0.98, 218 m²/kg), and 60 of 2,880 starts within 100 m of the line at e 0.1 to 0.3; never on the 730 descending orbits of its scan, and never in the runs of this section. The cause, as the reviewer gives it: the perigee's rate under drag is there the small difference of two large terms, (1 − e) da/dt and a de/dt, and can halve within half a step. The middle, carried at the start's rates, is then under the line, while the end, carried at the middle's rates, is still aloft for every shorter step, so no trial ends under the line with its middle aloft. The longest step found that stays aloft is taken as an ordinary step, shorter than the step rule's, and the run goes on from its end.
  - *Why the result is still inside the band:* that step ends aloft and is not the last one. The last step of the run is still found by the first way. Every such run of the reviewer's landed within 10 m under the line, and none stalled.
  - *The third:* where no shorter step moves the time on, the run ends where it is. The reviewer never reached it (0 in every probe) and found it right by reading.

**The five properties:**
1. No rate from a state under the line or from a non-ellipse: the start of every step is aloft (the start is checked, and every step taken ends aloft or ends the run), and the middle is checked before its rates are taken.
2. The last sample's perigee is within 10 m under the line, never above it.
3. Every sample of a run that starts from an ellipse is an ellipse: all but the last are aloft, and the last is 10 m under the line. (Corrected after the review, its note 4: a start that is no ellipse returns that one sample as it is.)
4. Progress: each pass of the loop takes the step rule's step (at least 60 s where drag acts), or takes the shorter step of the bisection's second way out, which still moves the time on (t + lo > t), or ends the run. (Corrected after the review, its finding 1: I had left the second out.)
5. Below.

### Property 5: away from the end nothing changes (scratch comparison with `18c2ca5`)

- **Runs that stay up: 64 of 64 equal in every sample**, steps and lifetime (eight orbits from 250 km to 20,000 km of perigee, e 0 to 0.73, 0° to 179°; drag on and off, `j3j4` on and off, both natures; 20 days).
- **Runs that come down: every sample but the last is equal in every bit, and the number of steps is the same**, on all 43 lifetimes of the table below and on the twelve strong-drag circles (the two stalled cases have no run to compare with).
- **With a sample at every step** (three runs: P4's 550 km and 400 km circles, Z1 at 63.4° ω 225°): 452 of 453, 616 of 617 and 1,047 of 1,048 samples equal in every bit; only the last differs.
- So the step that is cut is always the last one, and before it nothing moved.

### Z12

**(a) The fourteen strong-drag cases, at the default step: all within 3 % of the Cowell method (worst −0.41 %), 246 to 461 steps, every sample physical.** (b) is the last column.

| Case | Cowell | mean | off | steps | last perigee height |
|---|---|---|---|---|---|
| 0.5°, 0.3 m²/kg | 128.625 d | 129.146 d | +0.40 % | 404 | 119.992 km |
| 28.5°, 0.3 | 138.481 d | 138.899 d | +0.30 % | 415 | 119.991 km |
| 51.6°, 0.3 | 150.228 d | 150.700 d | +0.31 % | 439 | 119.998 km |
| 98°, 0.3 | 140.109 d | 139.539 d | −0.41 % | 461 | 119.997 km |
| 0.5°, 1 | 32.736 d | 32.817 d | +0.25 % | 328 | 119.991 km |
| 28.5°, 1 | 35.061 d | 35.057 d | −0.01 % | 340 | 119.992 km |
| 51.6°, 1 | 37.761 d | 37.910 d | +0.39 % | 359 | 119.994 km |
| 98°, 1 | 36.035 d | 36.010 d | −0.07 % | 366 | 119.995 km |
| 0.5°, 3 | 11.246 d | 11.268 d | +0.20 % | 275 | 119.990 km |
| 28.5°, 3 | 12.037 d | 12.047 d | +0.08 % | 281 | 119.994 km |
| 51.6°, 3 | 13.114 d | 13.104 d | −0.08 % | 289 | 119.992 km |
| 98°, 3 | 12.175 d | 12.154 d | −0.17 % | 295 | 119.997 km |
| **the reviewer's 600 km, 0.5°, 100 m², e 0.0005** | 34.409 d | **34.508 d** | **+0.29 %** | **330** | 119.998 km |
| **the reviewer's 500 km, 0.5°, 200 m², e 0.0005** | 3.671 d | **3.667 d** | **−0.10 %** | **246** | 119.999 km |

- The two stalls: 71.813 d in 54,048 steps and "never down" before; now +0.29 % and −0.10 % from Cowell, as their half-step runs already were (+0.27 %, −0.11 %).
- The four whose last sample was not physical (a of 6,082 km, −1,832,466 km, 6,036 km, −9,931 km) now end at 119.99 km.

**(b) The end of the run: 20 of 20 in 115 to 120 km, never above.** The fourteen: 119.990 to 119.999 km. P4's six: 119.993, 119.997, 119.998, 119.996, 119.997 and 119.995 km (before: 116.045, 119.226, 119.993, 119.929, 119.993 and **96.226** km).

**(c) The scan of 180 orbits: none failing; 65 s** (it took 161 s with 123 failing). The test prints only failures, so the worst figures are from a scratch run of the same 180:
- All come down at the default step and at the half step.
- The default step against the half step: worst 0.199 % (15°, 700 km, 2 m²/kg, e 0), against the bound of 2 %.
- Steps: 390 at most (15°, 700 km, 1 m²/kg, e 0.005), against the ceiling of 2,000.
- Last perigee height: 119.990 to 120.000 km (under the line by construction) at both steps.
- With a sample at every step: no state repeats in any run, and no sample before the last is under the line.

**Everything else passes with its bound unchanged**: Z1 to Z3, Z6 to Z11, P1 to P7, P9 to P12 and P8. The printed figures of Z2, Z7, Z9, Z10 and Z11 are those of the run before; they are 30- and 60-day runs that stay up, or runs without drag.

### The lifetimes before and after

Every lifetime is shorter by the part of the last step that lay under the line: 0.5 to 59.3 s, never more than the 60 s of the floor. Steps and sample counts are unchanged on every row.

| Case | before, d | after, d | move, s | last perigee before → after, km |
|---|---|---|---|---|
| P4 400 km, 0.5° | 135.7592 | 135.7587 | −39.4 | 116.045 → 119.993 |
| P4 400 km, 28.5° | 145.1554 | 145.1551 | −26.7 | 119.226 → 119.997 |
| P4 400 km, 51.6° | 160.2703 | 160.2703 | −0.5 | 119.993 → 119.998 |
| P4 400 km, 98° | 153.7645 | 153.7644 | −15.0 | 119.929 → 119.996 |
| P4 300 km, 51.6° | 90.7369 | 90.7369 | −1.9 | 119.993 → 119.997 |
| P4 550 km, 51.6° | 96.1976 | 96.1969 | −58.9 | 96.226 → 119.995 |
| P4 400 km, measured | 102.5988 | 102.5985 | −24.4 | 119.774 → 119.995 |
| P12 (a) ω 0° / 90° / 270° | 380.5183 / 449.3349 / 411.5512 | 380.5178 / 449.3347 / 411.5507 | −48.8 / −24.4 / −43.1 | 119.5 to 119.8 → 119.99 |
| P12 (b) ω 0° / 90° / 270° | 382.5704 / 422.6809 / 439.1758 | 382.5701 / 422.6807 / 439.1751 | −28.1 / −13.1 / −58.1 | 119.4 to 119.9 → 119.99 |
| Z1, the ten | 432.7782 to 828.6319 | the same less the move | −7.5 to −56.3 | 119.66 to 119.97 → 119.99 |
| Z8, the thirteen and the two J2-alone rows | 464.0186 to 2628.1782 | the same less the move | −0.9 to **−59.3** | 118.08 to 119.98 → 119.99 |
| P8 L05 | 28.1095 | 28.1094 | −4.5 | 119.459 → 119.996 |
| P8 L28 | 32.9160 | 32.9155 | −46.2 | 117.103 → 119.994 |
| P8 L52 | 43.3333 | 43.3326 | −58.1 | 119.093 → 119.997 |
| P8 L98 | 48.9879 | 48.9874 | −45.0 | 119.667 → 119.992 |
| P8 E02 | 31.1392 | 31.1389 | −31.9 | 119.781 → 119.998 |

- **The largest move is −59.3 s**, on Z8's 63.4°, e 0.2, ω 135° case (701.3887 to 701.3880 d, −0.0001 %). **As a share of the lifetime the largest is P8's L28: −0.0016 %.**
- Z8's second long case, which the scratch table does not hold, reads 2144.841 → 2144.840 d in the test's own print.
- Against Cowell nothing moves in the digits printed: P4 +0.44, +0.27, +0.18, −0.16, −0.00, +0.08, +0.88 %; P12 and Z1 as before; Z8 worst −0.59 %, the first long case +0.15 % against the zonals alone and +2.68 % against the whole field, the second −0.16 %.
- **P8 against Orekit, before → after:** L05 +0.070 → +0.070 %; L28 −0.108 → −0.110 %; L52 −0.246 → −0.247 %; L98 −0.053 → −0.054 %; E02 −0.210 → −0.212 %. Ratios to the bound 0.022, 0.034, 0.079, 0.017, 0.066. The spreads over the eight first-revolution states: 0.473, 0.398, 0.300, 0.240, 0.309 % (were 0.475, 0.398, 0.299, 0.239, 0.309).
- P10: +0.063, +0.018, +0.077, −0.075, −0.098 % (the third was +0.076).

### The time

The 400 km, 51.6° case (bundled, plain node, the least of 15 runs after 3 warm-ups, taken three times, before and after in turn): before 318.3, 312.6, 318.0 ms; after 315.0, 312.5, 312.0 ms. **The least of three: 312.6 ms before, 312.0 ms after**; 616 steps both. The bisection adds 2 to 16 trial steps to a run.

### What I did not do

- No tuning. `LANDING` was set before any run, from the reasons above, and no lifetime was looked at to choose it.
- The step rule, its floor of 60 s, its five-day cap and `meanStepLoss` are as they were. The step's error named in Task 8 (first power of the step on a near-circle's eccentricity vector; up to 0.7 % on multi-year lifetimes) is not touched.
- The Cowell core and the Cowell front are not touched; they share no code with this.
- A start under the line now gives lifetime 0 where it gave the length of one step (60 s or more), and a start that is no ellipse gives one sample where it gave a run of meaningless ones. No test of the two files holds either; I read the callers (`ballistic.ts`, `reentry.ts`, `lifetime-altitude.ts`) and found none that depends on the old value, but I ran none of their tests.
- **The starts that are not aloft, as recorded behaviour** (the review's note 4; the behaviour is as committed at `4f0f5fc` and was not changed afterwards):
  - a start under the line (an ellipse with a above the Earth's radius, the perigee under 120 km or under the ground) returns lifetime 0 and one sample;
  - a start whose semi-major axis is under the Earth's radius returns lifetime **null**, not 0, and its one sample (`isEllipse` wants a above 6,378,137 m);
  - a start that is no ellipse (e ≥ 1, or NaN) returns its one sample, with e ≥ 1 or NaN in it, and no lifetime.
- The bisection's second way out is exercised by no run of this section and by no test; the reviewer's scan reaches it (above). The third is reached by nothing. (Corrected after the review: I had written that both need rates that jump with the step's length.)
- Only the two test files, the typecheck and scratch probes were run. The files that pin mean-method lifetimes move by under a minute each with this task.
- The drag samples still take the velocity of the mean ellipse (the side finding of the Z11 examination); that is physics, not the end of the run.

### Task 9: the comments corrected (no code change)

After the independent review of Task 9 (its finding 1 and note 4), the comments of `meanElements` and the section above were corrected to say when each of the bisection's ways out is taken, and what the starts that are not aloft return. **Not one token of code changed:** `front.ts` at `4f0f5fc` and after the correction, each compiled alone with the repository's `tsc` and `--removeComments`, give the same file byte for byte (292 lines, SHA-256 5dd5843e…2eea85). `npm run -s typecheck` is clean. No test was run, since nothing but comments changed.


## Task 9: the pins after the review

> The reference author's part, on 2026-12-04, at 4af0c5f: the implementer's repair 4f0f5fc, then a comment-only correction, so the compiled module is byte-identical. Tests and this report only. The repair passes Z12 entirely, and its independent review passed it. Three of the review's findings are the reference author's. Every bound below was written here before the run.

**What I ran against the repaired module before writing this** (scratch probes), stated so that nothing is hidden:
- the reviewer's instrumented copy of 4f0f5fc (counters on the bisection's ways out), on 75 candidate starts, to choose a family that reaches the second way out;
- the Cowell method on the chosen 37 starts (8 s);
- the edge inputs.

So the figures of (d) and (e) were seen before their bounds were written. The bounds follow the rules stated, and were not chosen from those figures.

### 1. Z12 (a): the ceiling on steps, tightened

The review's break "the step's 60 s floor removed" escaped every check: the fourteen then take 1,245 to 1,328 steps, against a ceiling of 2,000 (and 246 to 461 with the repair).
- **The rule:** (a)'s ceiling is **1.5 times the most the fourteen need with the repair (461), rounded up to 700**.
- Why that number:
  - A legitimate change of the step rule that moves the counts by tens of per cent passes.
  - The floor's removal, at 2.7 to 2.9 times the counts, fails by 545 steps or more.
- The public contract says only that each step "loses at most 0.5 % of the height left above the re-entry line". That gives about 1,235 steps from 480 km, which is what the rule without its floor takes. So a ceiling from the public rule would not see the floor, and I take the ceiling from the behaving range.
- Z12 (c)'s ceiling of 2,000 is unchanged.

### 2. Z12 (d): the bisection's second way out

**Why it shows.** On an eccentric orbit just above the line, under strong drag, the perigee's rate is a small difference of two large terms, ȧ(1 − e) and a ė. It can halve within half a step. The middle of the step (start rates) is then under the line while the end (middle rates) is aloft for every shorter step, and the run moves on by the shorter step. This is the reviewer's account.

**What I can see.** From the public options no one can see which way out a run takes. Two things show that this family reaches it:
- the reviewer's counts: 60 of 2,880 starts within 100 m of the line at e 0.1 to 0.3 (0°, 180°, 0.5° at 100 m²/kg), and 194 of 3,000 random runs;
- my own run of the reviewer's instrumented copy on the family: **5 of the 37 starts take the second way.**
  - once each: e 0.2, 100 m above, 180°, 100 m²/kg; and e 0.3, 100 m above, 0° and 0.5°, 100 m²/kg;
  - twice: e 0.3, 100 m above, 180°, 100 m²/kg;
  - **136 times: the very eccentric case, 1.4 s.**

The reviewer can confirm this on a scratch copy.

**The family, 37 starts.**
- Thirty-six regular starts: e 0.1, 0.2 and 0.3; the perigee 100 m and 1 km above the line; 0°, 0.5° and 180°; 1 and 100 m²/kg.
- One very eccentric start: e 0.98, 283 m above, 28.5°, 218 m²/kg (the reviewer's fuzz case, with ω and M set to 0).
- All from mean elements (`state: 'mean'`, so the perigee is as given), 100 kg, C_D 2.2, ECSS moderate, sixty days at most, with the guard of (c).

**Asserted:**
- The run ends with a lifetime.
- Every sample is physical.
- The last perigee height lies in the band of (b), 115 to 120 km.
- At most 700 steps.
- **Against the Cowell method**: the front's, from the same mean state, `untilDown`, so its lifetime is the body at 60 km.
  - These come down within their first revolution: Cowell's lifetimes are 401 to 7,748 s (0.07 to 0.87 of a revolution), and 1,250 s for the e 0.98 case. The Cowell runs take 8 s in all.
  - **The bound: 0 < mean ≤ Cowell.** The perigee must cross the 120 km line before the body is down to 60 km.
  - A bound in per cent, or in revolutions, between those two different events of a sub-revolution descent means nothing; their order does.

### 3. Z12 (e): the edges, a record of today's contract

As the implementer's report states it and the review confirmed, not changed:
- a start whose perigee is under the line (a 100 km circle, mean state) returns **lifetime 0 and exactly one sample**;
- a start whose semi-major axis is under the Earth's radius (a 6,000 km circle) returns **lifetime null**;
- a start that is no ellipse (7,000 km at 12 km/s, in both natures) returns **one sample and no lifetime**;
- **none throws**.

A change of any of these fails the record and must be recorded.

### 4. The step's limit, restated in three tiers

This restatement is credited to the review of the repair, finding 3; it supersedes the restatement of Task 9's first part. The step's own error at the default step:
1. **The 34 lifetimes of the checks** (P4, P12, Z1, Z8): **0.16 %** at most, from a quarter step.
2. **Multi-year lifetimes of ordinary satellites: about 0.7 %**: sun-synchronous 600 km, 10.6 years, −0.74 %; 500 km at 98°, 3.5 years, −0.68 % (I verified −0.676 %), at a sixteenth of the step.
3. **Extreme area-to-mass: up to about 2.2 %**, from the reviewer's scan:
   - 63.4°, high activity, 1,000 km, 10 m²/kg: +1.19 % against an eighth of the step, and +2.22 % against a half;
   - 98°, low activity, 600 km, 10 m²/kg, e 0.05: −1.17 %;
   - away from its jumping series, 19 of 653 orbits exceed 0.5 % between the default and a half step, 9 exceed 1 % (the reviewer's nine cases) and 1 exceeds 2 %;
   - the convergence is not monotone.
- Tiers 2 and 3 are older than this package.
- **Which of tier 3's cases lie inside ordinary use** (completed by the orchestrating session from the reviewer's follow-up, 2026-12-04; the reviewer's figures, not re-measured): of the nine orbits over 1 % between the default and a half step, eight are at 1 or 10 m²/kg. One lies inside the ordinary range (area-to-mass up to 0.3 m²/kg, 300 to 800 km) and is that range's largest: 600 × 967 km, 98°, 0.1 m²/kg, high activity, 1,189.3 d against 1,175.6 d, +1.16 % (+0.66 % against an eighth of the step); the next there are −0.47 % and −0.41 %; at 0.01 m²/kg the largest of 54 orbits is 0.20 %. Not covered by that scan: 300, 500 and 700 km, and the 149 ordinary orbits that stay up 20 years.

### The run

I ran the two test files once on the repaired source (4af0c5f), after everything above was written, and adjusted nothing after the run. `npm run -s typecheck` is clean.

**Both files pass: 32 tests** (the nature file 21, the short-period file 11); **392 s**.

- **Z12 (a), (b):** 0 failing.
  - The fourteen take **246 to 461 steps**, against the new ceiling of 700.
  - P4's six end at 119.993 to 119.998 km.
- **Z12 (c):** 180 orbits, 0 failing, 68 s.
- **Z12 (d):** 37 starts, 0 failing.
  - At most 137 steps: the e 0.98 case, whose mean lifetime is 614.8 s against Cowell's 1,250 s.
  - Every last perigee lies in the 115 to 120 km band.
  - Every mean lifetime lies in (0, Cowell].
- **Z12 (e):** the four edge records hold, and none throws.
  - The perigee under the line gives lifetime 0 and one sample.
  - a under the Earth's radius gives lifetime null.
  - The hyperbola in both natures gives one sample and lifetime null.
- **Everything else** passes with its bound unchanged. The repair moved P4's lifetimes by at most 0.001 d (c400-i98 153.764 d, c550 96.197 d), and the second long case of Z8 by 0.001 d (2,144.840 d).

**Machine time:**
- scratch probes about 1 minute: the second-way search with the instrumented copy, 15 s; Cowell on the family, 8 s; the edge inputs;
- the two test files, 392 s.

## Task 9: what the review's follow-up established, and the freeze (the orchestrating session, 2026-12-04)

The independent reviewer's notes are in its own files (`review-t9/review.md` in the session's scratchpad); the figures below are the reviewer's and were not re-measured by another seat.

**The differences from main stand explained, in this branch's favour, wherever the package added physics.** Against main (`8521107`, matched calls) the reviewer's scan of 1,032 orbits differs by −61 % to +52 % (median −3.2 %). The fifteen largest each way fall into groups, and for each group one or more short-lived cases were run with the Cowell method (whole field, same spacecraft and activity): 17 cases, this branch within 0.80 % of Cowell in every one, main 1.6 to 66 % off.

| Group | What main lacks | Cases | This branch against Cowell | Main against Cowell |
|---|---|---|---|---|
| near the equator, 28.5° and 145° | the drag sampled where the orbit is under J2 (about 10 km lower than the mean ellipse) | six, 3 to 69 d | −0.80 to +0.20 % | +12 to +50 % |
| 98°, and 51.6° eccentric | the same term with the other sign | seven, 7 to 315 d | −0.66 to +0.76 % | −13 to −34 % |
| the critical inclination | the zonals' and J2's second-order forcing of the eccentricity | one, 1,253.0 d | +0.16 % | +66 % |
| very strong drag, lives over a day | (several) | three, 6.5 to 55 d | −0.41 to −0.11 % | −1.6 to +24 % |

Not run with the Cowell method: the −61 % row itself (600 km, 63.4°, 0.1 m²/kg, low activity: 2,274 d against main's 5,860 d) and the other multi-year rows at 63.4° and 98°; each of their groups has the shorter cases above.

**A limit named here for the first time: lives under about a day.** Where the orbit comes down within some ten revolutions the averaged method is outside its ground (the orbit changes by a large part of a scale height within one revolution), and this branch is short of the Cowell method by more than 3 %: −4.1 % (600 km, 0.5°, 10 m²/kg, 16 h), −4.75 % (400 km, 15 h), −8.9 % and −18 % (200 km, 0.1 m²/kg, 6 h and 2.6 h). It is not the step (a half step gives the same) and not the end rule. Main is farther from Cowell in all four (+7 to +32 %, and −25 %). Under one revolution both methods are meaningless (Cowell 1,399 s, this branch 104 s, main 240 s). The cause as stated is the orchestrating session's reading, not a measured decomposition. No check holds this limit; it is recorded for `docs/VALIDATION.md` and for the owner as a follow-up (whether the pages should send such cases to the Cowell method).

**A note, not a limit of ordinary use:** under the reviewer's synthetic activity series that flips daily between 65 and 250 (not data) this branch is +23 % from Cowell where main is −12 % and −2.4 %; with a milder series this branch is −0.5 and −0.7 % and main −6.8 and +1.5 %. The measured-activity path is held by P4's measured row and the callers' tests only.

**The freeze.** The reviewer's verdict on Task 9 is PASS WITH FINDINGS, none blocking; its findings 1 to 3 are answered by `4af0c5f` (comments only: the compiled module is byte-identical to `4f0f5fc`) and `dad7420` (the floor, the second way out and the edges pinned; the step's limit in three tiers). The source is frozen at the arithmetic of `4f0f5fc` for the one measurement and the re-record. The first freeze (`287c81f`) was lifted for one repair, the stall under very strong drag, which the reviewer showed to be this package's own regression (brought in by the midpoint step of Task 2, not on main); the measurement made on `287c81f` is kept as information and is not the one the owner signs.

## PA-D (I5): W-O's re-baseline against S20 Appendix A, step by step

> **What this is.** This is the record that finding I5 of the [audit of 2026-12-02](physics-audit-2026-12-02.md) asks for. It was written after PA-P merged (`7195eff`), by the session that finished PA-P (`session_01JPSDqBJxjUNw5zuMxi3WzZ`). It describes W-O; it changes none of W-O's records. W-O is: plan [S20-WO](../plan/S20-WO.md); base `6121b044`; branch head `8967af7`; PR #287, squashed onto main as `d61d965` on 2026-12-01. The figures were gathered by a read-only search of W-O's plan, its reports, its branch history (`origin/claude/s20-wo`) and GitHub's run records, and then spot-checked by this session against git and GitHub. They were not measured again.

| Appendix A step | What W-O pre-registered | What was done | What was not done, or was done differently |
|---|---|---|---|
| 1. Pre-register | S20-WO.md:327 (base commit and its green heavy and fleet run, references with hashes, bounds, the lists); the held-out set at :399 | Written in [W-O-task1](W-O-task1.md):16-138 (`59a0d03`), before Task 2's first commit (`1e0ef81`): 25 SHA-256 values, the bounds, the lists. Base heavy run 46337464421 on `6121b044` | That base run was a scheduled heavy run: 36 jobs passed and its six-DOF fleet job was skipped. The fleet half of the base rests on a D-64 hash match to T-1's run 46161223893. The held-out cases were not unseen (task1.md:138; the owner's "3.ก" of 2026-11-30 accepted this, DECISIONS, "Decided 2026-11-30"). No reviewer is named in the pre-registration. The plan file hashed there was edited later (`2e2fc852`, `0d6947c`) |
| 2. One evidence set per commit | S20-WO.md:202 and :390 (one branch, one base, the evidence on one commit) | The after-evidence is spread over several commits: Task 2's figures on `c63ef04` to `7e7317e`; heavy runs on `824c8c2` and `6104d38`; green CI on `66390e1` and `8967af7`. D-64 lets a heavy run stand for later commits | No single commit carries the whole set. Main (AF-1 to AF-9) was merged in during the window (`4d593e5`). AF-8 touched a hashed file, which is why a second heavy run was made. Whether any AF pull request counts as "identical-output physics" was not established |
| 3. Before and after, both models | S20-WO.md:203; the list that must not move at :163-169 | Before: 46337464421 (plus 46161223893 by hash). After: 46359474645 (`824c8c2`) and 46642901056 (`6104d38`), each 42 of 42 jobs. The squash touches no file under `tests/heavy/` or `tests/sixdof-fleet/`, and no fleet fingerprint | The cross-engine tolerance is not mentioned; no change to it was found |
| 4. The held-out run made once | S20-WO.md:390; task1.md:138, "The implementation's held-out run is Task 4's, made once" | The twenty lifetime cases were run and reported on `c63ef04` ([W-O-task2](W-O-task2.md):130-154), then again in each fix round (:352, :360, :426-431, :455), always within the bounds | **No single run-once record exists.** C01 and C02, two of the held-out cases, were first reported as 95.933 d and 33.237 d (`98fb471`). The core's local solar time for NRLMSISE-00 was then changed (`e8d7c82`, three minutes later, and the plan by `0d6947c`), giving 95.557 d and 33.242 d (task2.md:159-165) |
| 5. Misses pinned by name | S20-WO.md:390 | The re-check's `differs` (one design) is named in the header of `tests/recheck.test.ts` (`6104d38`). The shadow case's gap is stated ([W-O-rerecord](W-O-rerecord.md) §4): the break it was meant for ("edges not located") is caught by an existing case, `the shadow is the reference's`, and a case added after the review catches "located but not cut" | The Molniya hourly-velocity factor (1.36 to 1.38) is not asserted, by design. PF-16's rows E and F of `station` and `transfer` are printed, not asserted (the other rows E are asserted; W-O-task1.md:70-77). The browser and Node step counts differ (35,758 and 35,756) and are recorded, not pinned |
| 6. The re-record table | S20-WO.md:390 | [W-O-rerecord](W-O-rerecord.md): 13 rows and the group (c) changes, signed "3.ก" on 2026-11-30 (DECISIONS, "Decided 2026-11-30, later"); later answers on 2026-12-01 | The date and words are in DECISIONS and in the table's note, not in each row. Rows 1, 3, 5 and 13 needed further answers after the signature. What each answer was read to cover is set out row by row in [W-O-rerecord-summary](W-O-rerecord-summary.md) (I6) |
| 7. An independent re-run, "confirmed N of M" | Not found in S20-WO.md. The track's own rule for independent review is S20 §9 item 3, which the owner answered "3.ก" on 2026-11-26 (DECISIONS, "Decided 2026-11-26, the plan-review chat"): the second agent and the orchestrating session review each package, and the owner signs each re-baseline from a one-page before-and-after table | Three independent reviews: the propagator; `c40b2eb` ([W-O-task3](W-O-task3.md):490); `d59ec9c` and `6104d38`, which led to `66390e1` | **No re-run of the headline numbers, and no "confirmed N of M", was found** |
| 8. No speed bought by a larger step | S20-WO.md:380-386, :397, :406 | The tolerance went from 1e-9 to 1e-13; C02 took 3.38 s → 8.45 s, and 56,676 → 35,758 steps (task3.md:462-469). The owner accepted the time ("2.ก", DECISIONS, "Decided 2026-11-30, later") | Nothing differs |
| 9. Labels and documents | S20-WO.md:331 (paths in PHYSICS and VALIDATION); labels at :277 and :369-370 | Three labels in en, ru, th (`60c8f68`; their wording "4.ก", DECISIONS, "Decided 2026-11-30, later"). `docs/PHYSICS.md`: paths, and §9.3 rewritten (`aa6c935`, `f795d38`) | **`docs/VALIDATION.md` got three path edits only** (`aa6c935`). Its rows for PF-16, for PA-R's drag reference and for the mean method came later, with PA-P (#300) |
| Stop rule: a missed bound means no merge | S20-WO.md:208 (no bound loosened without the owner, except Task 4's re-records) | The 21 failing tests were held until the owner signed. The size ceilings went to the owner under D-38 | Misses were settled by signed re-records or rewrites, then merged: `sat.dvMargin` (1.65e-9 against 1e-9) kept as `differs`; the worksheets' 1.71e-6 d against 1e-6 d re-recorded; the integrator ratio 9.0 against ≥ 30 rewritten to "> 1"; the activity longitude now held to the built point at 1e-7° |
| Stop rule: a value that must not move moves | S20-WO.md:163-169; task1.md:127-132 | Nothing on the list moved; both heavy runs 42 of 42; `expected.json` changed only in one design record | No stop was needed |

**The audit's five statements in I5, checked.**
1. No single run-once result of the held-out cases (step 4): **confirmed.**
2. The core's local-solar-time convention for NRLMSISE-00 changed after C01 and C02 had numbers: **confirmed** (`98fb471` → `e8d7c82`).
3. `tests/astro-propagate-mean.test.ts:84-95` compares the new code with the old code's answers: **confirmed**, and by design (S20-WO.md:323; the answers were made with the base's code, task1.md:163-171).
4. No independent "confirmed N of M" (step 7): **confirmed**. Independent reviews did take place.
5. `docs/VALIDATION.md` got path edits only (step 9): **confirmed** for VALIDATION. `docs/PHYSICS.md` changed in substance.

**The three moves the audit calls absorbed (rows 3, 8 and 12).**
- **Row 3, partly predicted.** The re-check's `sat.*` entries were on the list to move (S20-WO.md:151; task1.md:116). Its Table 9 named `sat.lifetime`, −9.65e-5 %. A record turning to `differs` through `sat.dvMargin` (1.65e-9 against 1e-9) was not predicted: the signed row already read "match 3, differs 1" but gave as its reason a move "inside the 0.1 % value tolerance". The cause was found after the signature (PR #287 comment of 2026-11-30, 08:06 UTC) and put to the owner, who chose on 2026-12-01 to record it as it is (question 3).
- **Row 8, not predicted.** The worksheet file was on no list (S20-WO.md:347 put it in "import path only"). Task 3 found the move (task3.md:160, :482). It was re-recorded with the owner's "3.ก" (`a220697`), and its 1e-6 d bound was kept.
- **Row 12, the move predicted, not its size.** C01 and C02 were listed as "printed, not asserted", with no bound. §2d's −0.298 % covered only part of the changes. The new integrator and the field to degree 20 were "not included" (S20-WO.md:115). The result was −0.7275 % and −0.1234 %. No breakdown of the difference was made; the audit lists it as I3.

**Not established.** Whether CI ran the mean test in each branch run; whether any AF pull request counts as an identical-output physics pull request; the reviewers' own reports beyond the summaries in the repository; why C01 moved −0.73 % where −0.30 % was predicted for part of the changes.
