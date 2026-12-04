# W-L: the Orbit figures that move with the old base, what D-64 ought to hash, and the small leftovers

> **What this is.** Three measurements for W-L's draft plan ([S20-WL](../plan/S20-WL.md) §4, items 4h, 4l and 4m), made on 2026-12-01 on main at `d61d9654` (W-O merged, #287). It changes no source file of the repository and decides nothing. One seat made it; an independent review on 2026-12-01 found its probes reproduce and asked for their output to be committed (this revision; also the count of heavy entries in 4l). Every number below was measured in a throwaway worktree of `d61d9654` (detached, `node_modules` linked from the main checkout, removed afterwards) or read from git; the scripts are in [`tests/fixtures/astro/evidence/wl-orbit/`](../../../tests/fixtures/astro/evidence/wl-orbit/README.md). Each section separates what was measured from what it suggests. The last section lists what was not measured.
>
> **What was run.** In the scratch tree: `npx tsc --noEmit` after each source change; 86 unit test files (1,070 tests) on main and with every swap of 4h, then 8 of them per swap; three builds (`npx vite build` and `npm run budget`: main, main with 4h's swap, main with `claude/pd-r41-s1`'s diff); the 4 unit files that pin six-DOF and fleet hashes with that diff; 78 unit files and 10 copied heavy flights with the two PF-04 fallbacks instrumented; and the probes of the folder. Two workers throughout. No heavy or fleet suite was run.
>
> **What was run again for the record (revision, 2026-12-01).** `tables.sh` re-ran the cheap runs at `8c1cb97c` (its `src/` is `d61d9654`'s) and wrote their output to [`tables.txt`](../../../tests/fixtures/astro/evidence/wl-orbit/tables.txt): `graph.mjs` (4l), `probe-vulcan` (4m), `probe-geo` and `probe-recheck` on main and with the group `sun`, `probe-4h` with all four groups, and the eight files that failed under the swap with `base` and `all` at a 300 s timeout. Every figure of this report that those runs print came out the same (309 / 166 / 143 files; the Vulcan rows; the GEO case; the two `class-power` records; the direct differences; 88 of 88 tests on main and the same six value failures with all four groups). **Not re-run**, and so resting on the first runs only: the 86-file runs (1,070 tests, main and all four groups, and the five timeouts), the runs of each group alone, the cost table and the per-variant wall times, the three builds and the size table, everything about `claude/pd-r41-s1` (the hashes, the 39 tests, its size), the PF-04 counts (78 unit files and the ten copied heavy flights), and `geoRaan`'s two values.
>
> **One size margin for three reports.** The swap of 4h and `claude/pd-r41-s1` of 4m, the Launch seams of [W-L-measure-flights](W-L-measure-flights.md) and the options of [W-L-measure-refs](W-L-measure-refs.md) (the nozzle law, the Earth-orientation table) all draw on the same budget margins of main at `d61d9654`: `other chunks` 0.1 kB and `precache code` 0.6 kB, under 1 kB between them. Each report measured its own change alone; the combination was not built or measured.

---

## 4h. The Orbit figures that move when the old base's last functions go

### The question

The Orbit tools still call five old functions and the series Sun (draft §2 item 2; question 7): `sunDirectionEci` and `gmst` of `src/physics/orbital.ts`, `eopAt`, `earthAngle` and `temeToItrf` of `src/orbit/earth-orientation.ts`, and `sunPosition` of `src/physics/ephemeris-series.ts` (power). Which pinned Orbit tests move, and by how much, if each is replaced by the base's equivalent?

### How it was measured

- **The callers swapped** (grep of `src/`, Orbit side only): `orbit/passes.ts` (`sunDirectionEci` ×3, `temeToItrf` ×4), `orbit/overflights.ts` (`temeToItrf` ×2), `orbit/real-sky.ts` (`earthAngle` ×2), `orbit/eclipse.ts` (`sunDirectionEci`), `orbit/coverage.ts` (`sunDirectionEci`, `gmst`), `ui/orbit/ground-track.ts` (`sunDirectionEci`, `gmst`), `orbit/kepler.ts` and `orbit/maneuvers.ts` (`gmst`, three sites; they set every Kepler state's `theta`, so the ground track and the overflights' Kepler path), `orbit/power.ts` (`sunPosition`'s distance). Not swapped: the flight's and the displays' callers (`mission.ts`, `simulation.ts`, `apollo-entry.ts`, `main.ts`, `ui/map.ts`, `render/orbit-view.ts`, `replay/reference.ts`) and `lessons/pack-sources/common.ts:85` (measured separately below).
- **The base's equivalents** (`wl-base.ts.txt`), in the old functions' shapes, one-number UTC Julian dates in and `Vec3` out:
  - `gmst(jd)` → `gmst1982(jd2(jd))`, UT1 = UTC as today;
  - `eopAt(jd, e)` → the base's `eopAt(e, {a: jd, b: 0})` (the base's copy of today's arithmetic, given the instant as one number);
  - `earthAngle` → `gmst1982(utcToUt1(jd2(jd), dut1))`; `temeToItrf` → `polarMotion(xp, yp)·R3(gmst1982)`, the product `framesAt` forms for its `temeToItrf` (built without the nutation series `framesAt` also evaluates);
  - `sunDirectionEci(jd)` → `sunState(utcToTt(utc)).r` turned by `framesAt(utc, zero EOP).gcrfToTeme`, normalised: the base's Sun in TEME of date, the frame the Orbit tools' states are in;
  - `sunPosition`'s distance → `|sunState(TT).r|`. The AU of the two files is the same number (149,597,870,700 m).
- **The swap** (`apply.mjs`) edits import lines only, in four groups that can be applied alone or together: `eo` (the Earth's orientation), `gmst`, `sun`, `power`. The tests were not changed: a test that imports an old function directly still gets it.
- **The tests:** the union of what `select-checks --files` lists for the ten swapped files (rule `orbit`, 79 unit files) and every unit file that imports one of them: 86 files, 1,070 tests. Run on main, then with all four groups (default 5 s test timeout). The 8 files with a failure were run again with each group alone and with all, at a 300 s test timeout (`run-variants.sh`).
- **The direct differences** (`probe-4h.ts.txt`) at the tests' dates and every 1.37 days over 1990–2060.

### Result: what fails

On main, 1,070 of 1,070 pass (4 min 16 s). With all four groups, 1,058 pass and 12 fail in 8 files (4 min 59 s). Of the 12:

- **5 are timeouts**, not values: two in `tests/d06-satellite-date.test.ts`, two in `tests/design-lessons.test.ts`, one in `tests/satellite-diagrams.test.ts`. At a 300 s timeout all five pass, with every value unchanged (table "Cost" below).
- **1 was an artefact of the first version of the shim** (`tests/astro-time.test.ts`, "Earth orientation equals today's": `dut1` at an infinite date, 0.951 against NaN), from splitting the date with `jd2` before calling the base's `eopAt`. Giving the base's `eopAt` the one-number instant, as above, removed it; every row below is from the corrected shim.
- **6 move a value.** They are the Orbit rows a re-record table would need:

| Test (file:line) | Group that moves it | What it pins | Today | With the base's function | Bound |
|---|---|---|---|---|---|
| `tests/earth-orientation.test.ts:46`, "reads the dataset set for the page" | eo | `earthAngle(jd)` equal to `gmst(jd − 0.439961/86400)` | 5.45956258769926 rad | 5.4595625868378335 rad (−8.61e-10 rad, 1.8e-4″) | 12 digits (5e-13) |
| `tests/real-sky.test.ts:33`, "is where SGP4 puts it … the Earth turned by sidereal time" | eo | `skyState(o, jd).theta` `toBe` `gmst(jd)` (no table set) | 4.493313125547957 rad | 4.493313125014815 rad (−5.33e-10 rad) | bit for bit |
| `tests/eclipse.test.ts:140`, "β is Rickman's closed form" | sun | `betaAngle` against the closed form computed with `sunDirectionEci` | equal to 1e-12 rad | 8.33e-5 rad (0.0048°) at the first case that fails; the test stops there | 1e-12 rad |
| `tests/eclipse.test.ts:296`, "at GEO is the equinox's" | sun | the worst eclipse of a 30-day GEO sweep against SMAD's 69.41 min lengthened by the Sun's motion | worst at 2027-03-20 17:40:07.572 UTC, β 0.15116°, 4,174.169 s; expected 4,175.373 s; off by 1.205 s | worst at 20:25:00.000 UTC, β 0.19922°, 4,174.137 s; expected 321.277 s; off by 3,852.860 s | 2 s |
| `tests/recheck.test.ts:232`, "checks the same in Node … within the table and bit for bit" | sun | the six re-check records' counts and every rechecked number | match 3, borderline 2, differs 1 | match 2, borderline 1, differs 3 | exact |
| `tests/recheck.test.ts:252`, "says what it cannot do without the instructor's lesson file" | sun | the six records' statuses with a lesson file the page opened | borderline, match, match, borderline, match, differs | the fourth and fifth become `differs` | exact |

The GEO row needs reading: the eclipse itself moved by −0.032 s. The worst instant moved by 2 h 45 min to the start of the equinox's revolution, which now lies within an hour of the Sun crossing right ascension 0; the test's own rate of the Sun, `(sunRightAscension(jd + 1 h) − sunRightAscension(jd − 1 h))/7200 s` with the old function, is not unwrapped there and gives −8.72e-4 rad/s, so its expected duration becomes 321 s (`probe-geo.ts.txt`). The solstice half of the same case was not reached, because the test stops at its first failed assertion.

The two re-check rows are both the design lesson `class-power` (records 4 and 5 of `tests/fixtures/recheck/expected.json`), rechecked with the base's Sun (group `sun` alone; `probe-recheck.ts.txt`):

| Record | Criterion | Recorded and rechecked today | Rechecked with the base's Sun | Tolerance | Status today → with the base |
|---|---|---|---|---|---|
| 4 (`passed`) | `sat.powerMargin`, % | 10.000000002000009 | 10.000806466233758 | 1e-9 relative | borderline (bound 10) → differs |
| 4 | `sat.batteryDod`, % | 13.01070731749505 | 13.010569595490344 | 1e-9 relative | match → differs |
| 4 | `sat.eclipseMax`, min, the answer key | 35.12890975723664 | 35.12853790782392 | 2e-4 | match → differs |
| 5 (`last`) | `sat.powerMargin`, % | 6.831164394302602 | 6.8319476262401535 | 1e-9 relative | match → differs |
| 5 | `sat.batteryDod`, % | 13.01070731749505 | 13.010569595490344 | 1e-9 relative | match → differs |
| 5 | `sat.eclipseMax`, the answer key | 35.12890975723664 | 35.12853790782392 | 2e-4 | match → differs |

The THEOS-2 record (6) and the three flight records do not move. Its `sat.dvMargin` stays `differs` with the same number as today (W-O's recorded miss).

**What did not fail:** with the base's functions, `tests/passes.test.ts` (Skyfield's pass times, look angles and shadow edges), `overflights.test.ts`, `power.test.ts` (with the base's distance), `d07-coverage.test.ts`, `kepler.test.ts`, `maneuvers.test.ts`, `eclipse.test.ts`'s other 18 cases, the lesson-pack, design and requirements files of the list, and every other file pass. The groups `gmst` and `power` alone fail nothing. No unit test reads the ground track's terminator (`ui/orbit/ground-track.ts`), which is canvas drawing.

**The 0.45° case** (`tests/eclipse.test.ts:209-223`) passes, because it imports `sunPosition` and `sunDirectionEci` directly and pins the gap between those two old functions. When both are deleted the case has nothing to compare; the probe gives what a rewrite would start from (table below, third column).

### Result: the direct differences

| Date | Sun, `sunDirectionEci` against the base's Sun in TEME, deg | Series Sun (`sunPosition`, J2000 ecliptic) against the base's Sun in GCRF, deg | `gmst` − `gmst1982`, arcsec | Sun's distance, series / base − 1 |
|---|---|---|---|---|
| 2026-09-26 0 h (the eclipse tests' `JD`) | 0.00986 | 0.09023 | 1.131e-4 | 3.547e-5 |
| 2027-03-20 20:25 (equinox) | 0.00485 | 0.08769 | 1.142e-4 | 2.621e-5 |
| 2027-06-21 14:11 (solstice) | 0.00451 | 0.08720 | 1.140e-4 | 2.978e-5 |
| 2026-09-21 0 h (coverage) | 0.01123 | 0.09155 | 1.127e-4 | 2.270e-5 |
| J2000 | 0.00273 | 0.00248 | −1.800e-5 | −1.072e-5 |
| 1969-07-16 13:32 | 0.00377 | 0.10189 | −1.638e-4 | −3.410e-5 |
| 2050-01-01 | 0.00590 | 0.16239 | 2.272e-4 | −3.552e-5 |
| 1990–2060, every 1.37 d | 0.00006 to 0.01321 | 0.00001 to 0.19749 | at most 2.749e-4 | at most 8.405e-5 |

With the app's Earth-orientation table (2019-01-01, 3,197 days, swept ±30 days beyond its ends every 0.173 d): `earthAngle` old against base, at most 4.189e-4″; `temeToItrf` at |r| = 6,990 km, at most 1.070e-2 m with the table and 3.026e-3 m without. (PF-11's check gave 3e-2 m, S20 amendment 8.)

`lessons/pack-sources/common.ts:85` (`geoRaan`, the one stored number from `gmst` in the packs, `ipst-basic.ts:31`): 129.2425910936604° with `gmst`, 129.2425910625709° with `gmst1982`; both round to the stored 129.243°.

### Result: cost

The base's Sun as swapped evaluates `framesAt` (precession, nutation and the equation of the equinoxes) on every call. Per file, at a 300 s timeout, wall time of the file:

| File | Main | All four groups | Slowest test, main → all |
|---|---|---|---|
| `d06-satellite-date.test.ts` | 0.77 s | 10.2 s | 0.44 → 5.3 s |
| `design-lessons.test.ts` | 5.1 s | 25.7 s | 0.85 → 8.2 s |
| `satellite-diagrams.test.ts` | 1.2 s | 15.7 s | 1.16 → 15.7 s |
| `eclipse.test.ts` | 0.27 s | 3.3 s | 0.14 → 1.7 s |
| `recheck.test.ts` | 3.8 s | 10.0 s | 2.2 → 8.0 s |

The 8 files together: main 9 s, `eo` 11 s, `gmst` 11 s, `sun` 45 s, `power` 9 s, all 39 s (wall, including start-up).

### Result: size

One `npx vite build` and `npm run budget` of main and of main with all four groups. Every group passes in both; the table is the whole of the budget's output, with each row's change:

| Group | Main, kB | With the swap, kB | Ceiling | Margin after |
|---|---|---|---|---|
| `index-*.js` | 2115.8 | 2115.9 | 2151.5 | 35.6 |
| `index-*.css` | 182.0 | 182.0 | 182.5 | 0.5 |
| `flight.worker-*.js` | 4.5 | 4.5 | 5.0 | 0.5 |
| the other eleven workers | 0.2–0.3 | 0.2–0.3 | 1.0 | 0.7–0.8 |
| `other chunks` | 2278.9 | 2278.9 | 2279.0 | 0.1 |
| `precache` | 12341.2 | 12341.3 | 12622.0 | 280.7 |
| `precache code` | 11222.4 | 11222.5 | 11223.0 | 0.5 |
| `precache data/` | 1118.8 | 1118.8 | 1399.0 | 280.2 |
| `author-view`, `check-view`, `workspace-content` (js, css), `structure` (js, css, en, ru), `ru`, `th` | unchanged | unchanged | — | unchanged (0.1, 0.5, 1.1, 0.2, 0.1, 0.0, 0.5, 0.8, 0.8, 0.6) |
| initial load (report only) | 3824.6 | 3824.7 | — | — |

By file (bytes, hashes dropped): `index` +57, `lifetime.worker` +36, and in `other chunks` a re-split with a net change of 0 B (2,278,900 B in both): a new `sun-moon` chunk of 18,861 B, `propagate` −18,482, the `geodesy` chunk gone (−583), `kepler` +445, `real-sky` −411, `disposal` +31, `coverage` −6, `lifetime-altitude`, `recheck`, `reentry`, `reentry-job` +36 each, `profile-menu` +1. All `.js` together: +94 B. The base's Sun, frames and time were already in the page through the propagator (inv. §2.3), so the swap adds only the adapters.

### What it suggests for question 7 (interpretation)

- **The Orbit rows of a re-record table are few and small**: two sidereal-angle pins (5e-10 to 9e-10 rad, tests that compare a function with the old `gmst` by definition), one β identity (to be rewritten against the new Sun), one GEO case whose failure is its own unwrapped right ascension (the eclipse moved 0.03 s), and the re-check fixture's two `class-power` records, whose power margin, depth of discharge and eclipse answer key move by 8e-4 %, −1e-3 % and −3.7e-4 min, outside the re-check's 1e-9 and 2e-4 tolerances. The passes, overflights, coverage, power and lifetime figures that are checked against Skyfield, SMAD or the published examples do not move outside their bounds.
- **Size is not the obstacle for option ก on its own**: the swap fits every ceiling, `other chunks` unchanged to the byte; with the Launch seams (which fail two ceilings alone) and `claude/pd-r41-s1` it was not built.
- **Time is**: computing the full frame chain for every Sun direction makes three design files 5 to 13 times slower and pushes five tests past vitest's default 5 s. A switch would need a cheaper route to the Sun of date (for example the frame matrix once per call site, or a precession-only turn); which route keeps the figures above was not measured.
- So the measurement supports option ก (switch in W-L, rows in the same table), with the cost of the Sun's frame as a task of its own and the re-check fixture's design records as rows that the owner signs.

---

## 4l. What D-64 ought to hash

### How it was measured

`graph.mjs`, read-only, from the repository root at `d61d9654`: a parse by regular expressions of `import`/`export … from`, side-effect imports, `import()` and `new URL(…, import.meta.url)`, relative specifiers only, query strings dropped, resolved to `.ts`, `index.ts` or the file itself (JSON and `?raw` follow as files); type-only imports not followed. Entries: every file under `tests/heavy` (38: 34 test files and the four harness matrices `delivered-matrix.ts`, `explicit-matrix.ts`, `flex-matrix.ts`, `monte-carlo-matrix.ts`) and `tests/sixdof-fleet` (7), the two suites' configs, and the twelve worker entries of the hash list (`HANDOVER-K2.md:351-357`): 59. Covered means inside `src/physics`, `src/data`, `tests/heavy`, `tests/sixdof-fleet`, `package-lock.json` or one of the twelve worker files. Today's list hash at `d61d9654` is `ab021b97…a6` (recomputed here; as the inventory).

### Result

**309 files are reached at runtime; 166 are covered; 143 are not.** By tree, with the shortest chain from a heavy or fleet test file (a worker entry where no test file reaches it) and how many entries reach it. "Heavy" counts entries under `tests/heavy`, the four harness matrices among them; where a matrix is counted, the split into test files and matrices is given:

| Not covered | Files | Shortest chain | Reached from |
|---|---|---|---|
| `src/astro/base` | 8 | `tests/heavy/reentry-agencies.test.ts → tests/fixtures/reentry/agencies.ts → src/orbit/reentry-job.ts → src/astro/base/time.ts` | 5 heavy files (`history-sixdof`, `lesson-packs-sixdof`, `lessons-sixdof`, `reentry-agencies`, `screening-filter`); 6 workers (`requirement-trades`, `recheck`, `lifetime-altitude`, `reentry`, `screening`, `lifetime`) |
| `src/astro/propagate` | 10 | `… → src/orbit/reentry-job.ts → src/astro/propagate/index.ts` | 1 heavy (`reentry-agencies`); 5 workers |
| `src/orbit` | 38 | `tests/heavy/screening-filter.test.ts → tests/screening-cases.ts → src/orbit/omm.ts` | 29 heavy (25 test files, 4 matrices); 5 workers |
| `tests/` helpers | 13 | `tests/heavy/soyuz-aborts.test.ts → tests/abort-harness.ts` | 29 heavy (25 test files, 4 matrices) and all 7 fleet files (`tests/fleet-harness.ts`) |
| `tests/fixtures` | 2 | `tests/heavy/reentry-agencies.test.ts → tests/fixtures/reentry/agencies.ts` (and `agencies.json`) | 1 heavy |
| `tests/validation` | 3 | `tests/heavy/validation-falcon9.test.ts → tests/validation/compare.ts` | 2 heavy |
| `src/config` | 6 | `tests/heavy/history-sixdof.test.ts → src/lessons/config.ts → src/config/mission-file.ts` | 27 heavy (23 test files, 4 matrices); 3 workers |
| `src/ui` | 5 | `tests/heavy/historical-docking.test.ts → src/ui/flown.ts` | 27 heavy (23 test files, 4 matrices); 2 workers |
| `src/lessons` | 23 | `tests/heavy/history-sixdof.test.ts → src/lessons/catalog.ts` | 3 heavy; 1 worker |
| `src/design` | 11 | `tests/heavy/history-sixdof.test.ts → src/lessons/catalog.ts → src/lessons/lesson-file.ts → src/data/satellite-templates.ts → src/design/satellite-link.ts` | 3 heavy; 4 workers |
| `src/i18n` | 8 | `tests/heavy/falling-frames-sixdof.test.ts → src/ui/watch-missions.ts → src/i18n/index.ts` | 8 heavy; 1 worker |
| `src/provider` | 5 | `tests/heavy/screening-filter.test.ts → tests/screening-cases.ts → src/provider/data-provider.ts` | 1 heavy |
| `src/replay` | 3 | `tests/heavy/falling-frames-sixdof.test.ts → src/replay/recorder.ts` | 3 heavy; 1 worker |
| `src/session` | 1 | `src/session/flight.worker.ts → src/session/core.ts` | the `flight` worker only |
| `src/worksheets`, `src/workspace` | 1, 1 | via `src/lessons/lesson-file.ts`, `src/i18n/index.ts` | 3 and 8 heavy |
| `src/` top level | 2 | `tests/heavy/lessons-sixdof.test.ts → src/physics/monte-carlo.ts → src/csv-text.ts`; `src/build-info.ts` | 7 heavy (6 test files, `monte-carlo-matrix.ts`); 2 workers |
| `public/` | 1 | `tests/heavy/lesson-packs-sixdof.test.ts → public/lessons/packs/ru-24-05-06.orbitlab-lesson.json` | 1 heavy |
| `vitest.heavy.config.ts`, `vitest.sixdof-fleet.config.ts` | 2 | the suites' own configs | — |

The `src/orbit` chain from the delivered-orbit matrix, for example: `tests/heavy/delivered-matrix.ts → tests/rigid-mission-convergence-harness.ts → tests/rigid-harness.ts → src/ui/quickstart.ts → src/config/validation.ts → src/config/satellite-spec.ts → src/orbit/ballistic-range.ts`. `tests/heavy/sixdof-fingerprint.test.ts`, `flex-golden.test.ts` and `tests/sixdof-fleet/cases.ts` reach neither `src/orbit` nor `src/astro`.

**Where a hashed file imports one that is not hashed** (13 edges): each of the twelve worker entries imports its job module, which is not hashed (`requirement-trades.worker → design/requirement-trades.ts`, `recheck.worker → lessons/recheck.ts`, `lifetime-altitude.worker → orbit/lifetime-altitude.ts`, `reentry.worker → orbit/reentry-job.ts`, `screening.worker → orbit/screening-job.ts`, `lifetime.worker → astro/propagate/index.ts` and `astro/base/time.ts`, `flight.worker → session/core.ts`, `ratings.worker → design/ratings.ts` and `ui/build/ratings-budget.ts`, `readiness.worker → design/readiness-core.ts`); and two inside the hashed trees: `src/physics/monte-carlo.ts → src/csv-text.ts`, `src/data/satellite-templates.ts → src/design/satellite-link.ts`.

**Test helpers that hold pinned values and are not hashed:** `tests/flex-golden-harness.ts` (the `GOLDEN` hashes `tests/heavy/flex-golden.test.ts` checks and the sampler the six-DOF fingerprints use), `tests/fleet-harness.ts` (`flyCase`, the acceptance bands and the exclusion tables every fleet file reads), `tests/validation/reference-data.ts` (the reference the two heavy validation files compare with).

No literal file read (`readFileSync`, `fetch`) was found in a reached test file.

### What it suggests for question 10 (interpretation)

- The hash already misses code the heavy and fleet suites run, and not only `src/astro`: the test helpers under `tests/` (13, among them the two harnesses that hold goldens and acceptance bands), the job modules behind every worker entry, `src/orbit`, and the trees the lessons and the watch missions pull in. A worker entry in the list hashes a stub of imports, not the worker's code.
- `src/astro` belongs in the list now, as option ก says; once the flight imports the base it will be reached by every heavy and fleet file.
- `src/orbit` belongs too by the same rule (25 heavy test files and the four matrices reach it, and `reentry-agencies` tests its physics), but most of what reaches it are configuration and lesson helpers. A narrower and stricter rule than a list of trees is to hash the reached-file list itself, as `graph.mjs` prints it (with the configs and `.github/workflows/heavy.yml`), and to commit the script that makes it; that choice is the owner's and was not costed.

---

## 4m. The small leftovers

### `RIGID_DATA_ASSUMPTIONS` (`claude/pd-r41-s1`, `e777aae4`)

Fetched from origin. Its diff against its base `50553703` (`src/physics/rigid/vehicle-data.ts`, `src/data/vehicles.ts`, the new `tests/rigid-data-assumptions.test.ts`) applies cleanly to `d61d9654`; main still holds the old texts.

| Question | Measured |
|---|---|
| Does it enter D-64's hash? | Yes, as any file of the two trees. Applied in a temporary index: `src/physics` `aabd804d…` → `32e9c8ae…`, `src/data` `d20f1426…` → `32429361…`; the list hash `ab021b97…a6` → `f1b0066f83cea4b3d8df5da46a157e2df8c7bf149d9fd74f220c547e24e9d154`. A heavy and fleet run on main would not stand for main with this branch. |
| Does it enter a pinned value? | No pinned value found. By grep, `RIGID_DATA_ASSUMPTIONS` is only placed on the mass snapshots (`rigid/mass.ts:416`, `:422`, `:462`); nothing reads `snapshot.assumptions`, and `RigidTelemetry` (what the fingerprints sample) carries `dataRevision`, not the assumptions. Run with the diff applied: `d01-fleet-fingerprint` (28), `d01-vehicles-identity` (3), `rigid-flex-golden` (4, the six-DOF fingerprint's sampler) and the branch's new test (4): 39 of 39 pass. |
| Size | The text sits in one chunk, `simulation`, +73 B. `other chunks` 2,278,900 → 2,278,973 B against a ceiling of 2,279,000 B (27 B left); `precache code` 11,222.4 → 11,222.5 kB; `bundle budget: ok`. `HANDOVER-K2.md:527`'s estimate (+511 B over seven chunks) was for a build before T-1. |

**Its Vulcan comment against main** (`probe-vulcan.ts.txt`: Vulcan's rows flown by `flyCase` in point mass, as the comment's own measurement was):

| The comment says (measured at `5055370`) | On `d61d9654` |
|---|---|
| all nine rows (leo, iss, gto at 25/50/90 %) reach their orbits | 9 of 9 accepted by the fleet gate |
| sso is outside the Cape's range-safety window | the three sso rows are excluded by `SITE_GEOMETRY` (97.8° needs a 348.2° heading, 46.8° outside the window) |
| `KNOWN_GUIDANCE_FAILURES` is empty | empty (0 entries) |
| leo and iss at 25 % and 50 % cut off at about 136 × 1,010–1,300 km | 136 × 1,011, 136 × 1,169, 136 × 1,282, 136 × 1,299 km (first cut-off, osculating) |
| leo/90 at 134 × 538 km | 134 × 538 km |
| iss/90 at 242 × 412 km | 242 × 412 km |
| gto rows at 316–392 × 1,990 km | 316 × 1,990, 388 × 1,992, 392 × 1,992 km |
| LEO and ISS reached by T+1.1–2.3 h | `evt.targetOrbit` at T+1.13 h (iss/90) to T+2.25 h; GTO at T+5.60–5.67 h |
| before, at 30° / 80 km / 1.5°, the 90 % LEO and ISS rows "broke up with 2.7–2.9 km/s aboard" | flown with those three values changed on today's code: both rows fail (`evt.insertionAbandoned` at T+927 s and T+867 s, falling), with 3.17 and 3.42 km/s of ideal delta-v left on the last step before the failure. Main's own comment says "3.4–3.6 km/s aboard" for the same case. |

So every present-tense figure of the branch's comment holds on main. Main's comment is the stale one: it still says the two 90 % rows are `KNOWN_GUIDANCE_FAILURES` and that 80 km is the loft, where the table is empty and the guidance flies 150 km.

### The two PF-04 fallbacks: who reaches them today

`pf04-instrument.mjs` puts a hook at each site, called once per solve: `sim/rendezvous.ts:265` (the station transfer, `shot ? shot.dv : guess`) and `rendezvous/plan.ts:125` (the planner, `apsisImpulse(…) ?? guess`). With no hook installed the code is unchanged. Flown:

- **the unit files that fly a station rendezvous**: every unit file that mentions the rendezvous, the watch missions or the built-in lessons (78 files, 1,177 tests, all pass, 11 min 54 s), with the hook as a second setup file;
- **the station flights of the two heavy files**, copied without their assertions (`probe-pf04.ts.txt`): three profiles and four ports in point mass and the two-orbit profile with the six-DOF ascent (`tests/heavy/rendezvous.test.ts`), Soyuz MS-16 and MS-25 in point mass (`tests/heavy/historical-docking.test.ts`). All ten dock (two-orbit 192.3 min, four-orbit 382.1, two-day 3,036.7, six-DOF 192.3, MS-16 388.8, MS-25 3,036.7).

| Flights | Planner solves (unsolved) | Transfer solves (unsolved) |
|---|---|---|
| unit: `rendezvous-transfer-fallback` (36 nominal flights, the solver-margin case, the two step-3 flights) | 39 (0) | 39 (1) |
| unit: `rendezvous.test.ts` (plan, TORU, viewer cases) | 11 (0) | 5 (0) |
| unit: `rendezvous-fuel.test.ts` | 27 (0) | 0 |
| unit: lesson 5.2 (`lessons-round2`, `instructor-mode`, `live-stepping`), `d06-custom-satellite`, `falling-frames`, `replay-long-span` | 9 (0) | 8 (0) |
| the ten heavy-file flights | 10 (0) | 10 (0) |
| **Total** | **96 (0)** | **62 (1)** |

The one unsolved transfer is the pinned `known defect (PF-04)` case, which forces the solver to answer `null`. **No flight reaches either fallback by itself today**, the six-DOF ascent and the two historical flights included; the planner's has never been unsolved on any flight measured. Whether they are reached **after** the switch (the draft's wording) cannot be measured before the switch exists.

---

## What the three items suggest for the draft's questions (interpretation, the seat's)

- **Question 7:** option ก is supported by the numbers: the Orbit rows are six tests, two of them definitional, and the moved design figures are below a thousandth of a per cent; the swap costs no size. The new cost is time, from the base's frame chain on every Sun direction; it should be a named task of (f) in §6 of the draft, with the five tests that exceed 5 s as its check. The re-check fixture's design records move, so `tests/fixtures/recheck/expected.json` is in the Orbit rows as well as the flight rows.
- **Question 10:** the hash misses more than `src/astro`: helpers under `tests/` that hold goldens and bands, the job modules behind the worker entries, `src/orbit`. Option ก (widen now, records only) costs nothing until a run is reused; the measurement suggests widening it to the reached-file list rather than to two more trees.
- **`claude/pd-r41-s1`:** it moves D-64's hash and no pinned value, fits the size ceilings by 27 B today on its own (not built with the other W-L changes), and its Vulcan comment is true of main where main's is not. Taking it as it is in W-L's ledger would spend no extra run if it lands before W-L's base commit.
- **PF-04:** both fixes start from failing tests that force the fallback (as `rendezvous-transfer-fallback.test.ts` already does for the transfer); no pinned flight changes because of them today.

---

## Not measured, and why

- **The flight's own callers of the old functions** (`mission.ts`, `simulation.ts`, `apollo-entry.ts`) and the displays (`main.ts`, `ui/map.ts`, `render/orbit-view.ts`, `replay/reference.ts`): outside 4h's scope (Orbit side only); they belong to 4c.
- **A faster route to the base's Sun of date** and whether it keeps the figures of 4h: not tried; the swap used the base's own `framesAt`.
- **The solstice half of the GEO case and the β identity's worst case**: each test stops at its first failed assertion; only the first failure's number is recorded. The probe's sweep bounds the Sun's direction (≤ 0.0132° over 1990–2060).
- **The re-check fixture under all four groups**: the counts were the same as under `sun` alone (match 2, borderline 1, differs 3); the per-criterion numbers were dumped under `sun` only.
- **Browser journeys and the ground track's drawing**: not run; no unit test reads the terminator.
- **Heavy and fleet suites**: not run, by the budget. Their station flights were flown as copies (4m); `tests/heavy/reentry-agencies.test.ts` and `screening-filter.test.ts`, which reach the swapped files, were not run under 4h's swap.
- **4l's graph against a bundler's graph**: regular expressions only, relative specifiers only, type-only imports not followed (they do not run). Which of the reached files can change a heavy result was not judged file by file. `.github/workflows/heavy.yml` is not an import and is listed from reading.
- **The Vulcan comment's history** ("it was 30° / 80 km / 1.5°"; "before this programme … 2.7–2.9 km/s") was not checked against git history; the counterfactual flight uses today's guidance code with those three values, which is not the code of that time.
- **The PF-04 fallbacks after the switch**: the switch does not exist yet. Off-nominal flights (wind, failures, other payloads), which PF-04 also left unswept, were not flown beyond what the 78 unit files fly.

## Found beside the items, reported and not changed

- `src/data/vehicles.ts:471-496` on main: Vulcan's comment is stale (two 90 % rows "still KNOWN_GUIDANCE_FAILURES", "80 km is the loft"), as above.
- `tests/eclipse.test.ts:295` and `:235` take the Sun's rate as a difference of `sunRightAscension` without unwrapping; at an instant within an hour of right ascension 0 they give a rate of the wrong sign and size. Today's worst-eclipse instant does not fall there; the base's does.
- `git stash` is shared by every worktree of the repository: a stash this seat made in its scratch tree during 4h was popped by another agent and then dropped by this seat. Nothing was lost; the scripts here use `git checkout -- src` between variants instead.
