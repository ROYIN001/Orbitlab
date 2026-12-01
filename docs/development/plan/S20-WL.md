# S20 W-L — the Launch side moves onto the new base. Draft work plan

> **Status, 2026-12-01: a draft, not ready to dispatch.** It holds what W-L is and is not, what the inventory of today's code found that the spec's row does not say, how to treat the parked re-baseline branch, the measurements to make before any bound can be written, a proposed order of tasks, and the questions that will go to the owner. No bound is set here and nothing in it was run: every figure below is quoted from the inventory or an earlier record, with its source. Nothing in this file is a decision until the owner has answered the questions of §7. The spec is [S20-physics-foundation.md](S20-physics-foundation.md) (§5.3, §6, §7, §10, Appendix A), cited as "S20" with its line; the inventory is [W-L-inventory.md](../reports/W-L-inventory.md), made read-only on main at `d61d9654` (W-O merged, #287), cited as "inv." with its section. The template is the first draft of [S20-WO.md](S20-WO.md) (`f555cc49`).

## For the owner, in short

The questions of §7 are put to the owner in chat in Thai, with numbers, when the measurements of §4 exist. This draft writes them in English.

- **W-L is the second and last switch.** It moves the Launch section (both flight models, the lessons and Build that fly them) onto the new base: J2 in the ascent and coasts, the pads and heights on WGS-84, the guidance on the plumb line, the thrust law from the nozzle, the Earth's angle and the Sun from the base, one LTAN convention. Every recorded flight moves once and is re-recorded once, from a table the owner signs.
- **The parked re-baseline branch of 18 October is 124 commits behind main** and its geodesy has been replaced by PF-12. The draft recommends porting its pieces onto main one by one, not merging it (§3; question 1).
- **Four findings the spec's row does not say** (§2): the old base is still called by the Orbit tools too (passes, eclipses, the sky), so W-L moves some Orbit figures as well; there are three WGS-84 codes, not two; D-64's hash has missed code the heavy tests run since W-O; and the size margins are 0.1 kB and 0.6 kB, so any growth stops for the owner.
- **Nothing is measured yet.** §4 lists thirteen measurements, each with what it decides.

## 1. What W-L is, and what it is not

### 1.1 The spec's row

> W-L | Launch side. Resumes the parked re-baseline (R4.2-RB) and moves every Launch seam onto the new base in the same batch: J2 in point-mass ascent and coasts, the pad and air heights on WGS-84, guidance in the geodetic frame, the nozzle thrust law, published exit areas, sidereal time and the Sun's direction from PF-11 and PF-14, one LTAN convention (M-PHYSICS-028), long-term answers on the lifetime model (M-PHYSICS-022), the close-out. Every fingerprint is re-recorded once. | M-PHYSICS-022, -023, -024, -028, -081 to -083, -085, the datum part of -084; the two commits of `claude/pd-r41-s1` (S20:179)

It follows the re-baseline protocol of S20 Appendix A (pre-registration, one evidence set, before and after in both flight models, a held-out run made once, misses pinned by name, a re-record table the owner signs, an independent re-run, two reviewers for a re-baseline batch, S20 §8). It is the third of the four heavy and fleet runs the track allows (S20 §7, item 7; W-O spent two, the second on the owner's "ก" of 2026-12-01, `HANDOVER-S20.md:261`). The owner's earlier answers it rests on: D-51 "ทำพร้อมกัน" (`docs/DECISIONS.md:239`), coasts "ใส่เข้าไปด้วยเอาให้สมจริงที่สุด" (`:250`), the thrust law "ข" (`:251`), a vacuum engine lit in the air "เอาทางที่ตามหลักฟิสิกส์ของจริงเลยครับ" (`:253`), the re-baseline's questions of 2026-10-18 (`:299-311`, `:318-326`), and W-O's answers of 2026-11-29 that send work to W-L (`:840`, `:842`).

### 1.2 What it carries

The seams, each with the inventory's section and the site count it found:

| Seam | Item | Today | Base it moves onto | inv. |
|---|---|---|---|---|
| J2 in powered point-mass flight, coasts and orbit stepping | M-PHYSICS-023 (D-51) | central gravity in ascent (`sim/forces.ts:25`), Kepler coasts (`simulation.ts:1140`), J2 only in orbit stepping and the six-DOF | `src/astro/base/gravity.ts` (`zonalField`, `fieldAcceleration`) | §1.1 |
| The `e >= 1` fallback of `propagateKepler` | M-PHYSICS-026, moved to W-L by "1.ก" (`DECISIONS.md:840`) | a 10 s second-order chain (`orbital.ts:192-205`), nine callers, all in the flight and the Launch map | `keplerUniversal` (`astro/base/kepler.ts:52`, PF-15) | §1.1 |
| Pads, heights and the air on WGS-84 | M-PHYSICS-024 path (b) | a sphere of 6,378,137 m: `groundPositionEci`, `eciToLatLon`, `enuFrame`, about 60 `… − R_EARTH` heights in `src/physics` | `ecefFromGeodetic`, `geodeticFromEcef`, `ellipsoidNormal`, `enuBasis` | §1.2 |
| Guidance on the geodetic vertical | M-PHYSICS-082, "10.ข" (`DECISIONS.md:325`) | radial `up` in `guidance.ts:231`, `explicit-guidance.ts:432`, five sites in `simulation.ts`, abort and return guidance | `ellipsoidNormal`, `enuBasis` | §1.3 |
| The nozzle thrust law with flow separation | M-PHYSICS-081 | `engineThrust = F_vac − (F_vac − F_SL)·min(1, p/P0)` times the throttle, about 30 sites, in two files written inline | none: a new flight module (the parked `physics/nozzle.ts`, `data/nozzles.ts`) | §1.4 |
| Published exit areas | M-PHYSICS-083, "8.ใช้ขนาดตามของจริง" (`DECISIONS.md:323`) | implied by the thrust pairs (Raptor 2 1.974 m², Vulcain 2.1 4.046, F-1 9.869, Merlin 1D 0.681) | none: sourced data | §1.5 |
| The Earth's angle and the Sun | PF-10, PF-11, PF-14 | `gmst(jd)` on UTC and `gmst0 + OMEGA_EARTH·t`, two rates in one flight; the almanac Sun `sunDirectionEci` | `gmst1982`/`greenwichSiderealTime`, `sunState` | §1.6, §5 |
| One LTAN convention | M-PHYSICS-028 | Launch aims at the true Sun (`mission.ts:189-192`), the designer and the Orbit tools at the mean Sun (`orbit/kepler.ts:275-293`) | a convention, not a module (question 3) | §1.7 |
| Long-term answers on the lifetime model | M-PHYSICS-022 | the exponential table above 86 km in the flight's orbit drag and debris (`sim/forces.ts:31-42`, `simulation.ts:1374-1392`, `sim/debris.ts:726-751`) | `src/astro/propagate` (already reached from Launch through the lifetime window since W-O) | §1.8 |
| The historical flights' checks on WGS-84 | M-PHYSICS-084, datum part only (S20:183) | eight test files measured against a sphere | the seams above | §1.9 |
| The close-out | M-PHYSICS-085 | instruments on WGS-84 ("3.ก"), lessons re-set ("5.ก" of 2026-10-18), validation rows as disagreements ("9."), the 16 kept assertions retired ("11 ก"), ceilings, VALIDATION §10 note, two reviewers | — | §1.10 |
| Two silent fallbacks | PF-04 (`HANDOVER-S20.md:97`) | the station transfer's first guess (`sim/rendezvous.ts:262-268`), the planner's (`rendezvous/plan.ts:125`) | — | §1.12 |
| One definition per constant | M-PHYSICS-015, first inside the batch (S20:185) | the pairs of inv. §5 | — | §5 |
| `claude/pd-r41-s1` | R4.1, two commits, strings and a comment | — | — | §3.5 |
| The change map and D-64 | S20:187-190 | no `src/astro/base` path selects a flight check; `src/astro` is not in D-64's hash | — | §4.10, §4.11 |

### 1.3 What moves, and only through the re-record

Every flight the app computes moves: the 27 point-mass fleet hashes, the 21 six-DOF hashes, the six flexible goldens, the Apollo reference (`tests/eo-phy-6/ref/apollo11.json`), `src/lessons/assessment/flights.json` (3 flights), the flight records of `tests/fixtures/recheck/expected.json`, the five lesson packs, the four test-pinned disagreement lists and the rows of `docs/VALIDATION.md` (inv. §4.1-§4.9). Nothing of these is edited except from the signed re-record table, one row per pinned value (Appendix A, item 6).

**Must not move** (a first list, for the pre-registration; §5 completes it):

- Everything W-O delivered: `tests/eo-phy-6/ref/propagator.json` and `msis.json`, the lifetime cases of `tests/fixtures/astro/propagate/lifetimes.json`, the design records of `expected.json`. `src/astro/propagate/` imports nothing W-L edits (`tests/architecture.test.ts:160`; the guard `tests/propagator.test.ts:186`), so this holds by construction unless a base file it imports is edited.
- The base's own reference tests (`tests/astro-*.test.ts` against their fixtures) and SGP4.
- The Orbit tools' figures that read none of the functions §2 item 2 names.
- The DE441 table of the Apollo week (`src/data/ephemeris-1969.ts`), which PF-14's row keeps (S20:166).

### 1.4 What W-L leaves

- **The historical vehicles' re-derivation from sources** (Sputnik-1's R-7 loads and cut-off, Vostok-1's return, Mercury-Redstone 3's apogee target, lesson 5.3, Progress MS-19, VA267): realism work outside the four families, which waits (S20:183). W-L only re-measures their checks on WGS-84 (question 9).
- **Phase 4:** the source ledger, the sourced corrections and the profile fits of Soyuz-2.1a and 2.1b, Angara-A5, Falcon 9 and Electron (LV-1 to LV-4, S20 §5.5). "Phase 4 starts after W-L, so nothing is tuned twice" (S20:227). The other seventeen launchers are adjusted only as far as they need to meet the rows they meet today; a row lost is pinned by name (S20 §6).
- **The throttle profiles re-derived under the new law** (M-PHYSICS-080, R4.3, "9." of 2026-10-18 (ข)), and per-engine wall pressures as data appear ("7.", (ค)).
- **The ascent atmosphere** stays US Standard 1976 (S20 §10, :288); NRLMSIS 2.1 waits on its licence (S20 §10).
- **After W-O, outside both switches:** the gap of 11 % to 23 % between the two lifetime methods ("5.ก", `DECISIONS.md:844`), `sat.dvMargin`'s own tolerance (`:878`), and feeding the Earth-orientation table to the Orbit tools (S20-WO §7, "Calls made by the author").
- **OE-4's Lambert plan under J2** (PF-04's other half, `HANDOVER-S20.md:97`).

## 2. What the inventory found that the row does not say

1. **The flight imports nothing of `src/astro` today** (inv. §2.1): the simulation reaches 97 files, none under `src/astro`. Every seam of §1.2 is therefore a new import into the flight, and each of the six workers that run the flight (`flight`, `tune`, `monte-carlo`, `ratings`, `readiness`, `recheck`; inv. §2.4) starts reaching the base.
2. **The old base is called by the Orbit tools too, so W-L cannot be Launch-only and still meet S20's anti-goal** ("Two physics bases remain in the code after W-L", S20:63). Still on main and still called outside the flight: `sunDirectionEci` (passes, eclipses, coverage, the ground track, three displays; inv. §1.6), `gmst` (ten call sites outside the flight, among them `lessons/pack-sources/common.ts:85`), `eopAt`, `earthAngle` and `temeToItrf` in `src/orbit/earth-orientation.ts` (called by `orbit/passes.ts:37`, `overflights.ts:25`, `real-sky.ts:18`; read here), which PF-10's and PF-11's rows name as superseded (S20:162-163), and `ephemeris-series.ts` (`orbit/power.ts:34`). W-O left the Sun of passes and eclipses for W-L by the owner's "3.ก" (`DECISIONS.md:842`). So W-L moves Orbit figures that W-O held still (question 7).
3. **There are three WGS-84 codes, not two.** Besides `src/physics/geodesy.ts` (the flight's inverse) and `src/astro/base/geodesy.ts`, `src/orbit/applications.ts:30-48` defines `WGS84` and its own `geodeticToEcef`, used by passes, coverage and overflights (read here; inv. §5 lists its constants but §1.2 counts two modules).
4. **The `e >= 1` fallback is W-L's now, and the spec was not amended.** PF-15's row still says it is replaced "when its callers switch at W-O" (S20:167), and the W-L row does not list M-PHYSICS-026. `src/astro/base/kepler.ts` is in the `astro` rule only, so the widened rule must name it too (inv. §4.10).
5. **D-64's hash has missed code the heavy suite runs since W-O.** `tests/heavy/reentry-agencies.test.ts` runs `src/orbit/reentry-job.ts` (`tests/fixtures/reentry/agencies.ts:15-16`), which runs `src/astro/propagate`; `src/physics/lifetime.worker.ts` and `src/lessons/recheck.worker.ts`, both on the list, reach 18 `src/astro` files (inv. §2.4). Neither `src/astro` nor `src/orbit` is hashed (`HANDOVER-K2.md:351-357`). A change under them could leave a green heavy run "reusable" by D-64 while changing what that run tested (question 10). The inventory names `src/astro` only; `src/orbit` is this draft's reading and is not traced beyond this one file.
6. **The flight uses two rates for the Earth's turn** (inv. §5): `theta = gmst0 + OMEGA_EARTH·t` (`simulation.ts:843`) and `gmst(jd)` (`:1600`), 7.5e-12 rad/s apart, 4.15 m a day at the equator; the base has a third, `EARTH_ROTATION_RATE` (`frames.ts:48`).
7. **Constants with two values** (inv. §5): the Earth's GM (WGS-84's 3.986004418e14 in the flight, EGM2008's 3.986004415e14 in the field), J2 (1.08262668e-3 against the field's 1.08262617e-3), the radius (6,378,137 against the field's 6,378,136.3), the station's height (418 km in the rendezvous target, 420 km in `issRaanAt` and the preset), TDB − UTC in 1969 (a constant 39.75 s against `time.ts`). The AU of the inventory's table is one value written two ways (`1.495978707e11` = `149597870700`).
8. **The size margins leave no room** (inv. §6.1): `other chunks` 0.1 kB, `precache code` 0.6 kB, `flight.worker-*.js` 0.5 kB, `th-*.js` 0.6 kB, `ru-*.js` 0.7 kB. The parked nozzle code alone added 69.1 kB before T-1 (S20:153), and it brings new texts in three languages. A size question under D-38 is to be expected, not an exception.
9. **The Earth-orientation table is not loaded where the flight runs.** W-O ran its propagator with UT1 = UTC and no polar motion because the table is loaded only in the sky panel and a static import would add 75 kB (S20-WO §7, "Calls made by the author"). The same holds for the flight's workers (question 5).
10. **Two records about the historical flights disagree.** The owner's "2.ก" of 2026-10-18 put their re-derivation from sources in the re-baseline pull request (`DECISIONS.md:306`); S20, approved later ("1.ก" of 2026-11-26), keeps only the datum part in W-L (S20:183). S20 is the later word; question 9 confirms it.
11. **Lesson S2's navigation bound has two records** (`DECISIONS.md:322`): 1,000 m by "5.ก" of 2026-10-18, 1,500 m on main by "IMU1 ก" (`src/lessons/pack-sources/ru-24-05-06.ts:51`), "no record on GitHub reconciles them". W-L re-measures S2 (heavy `lesson-packs-sixdof`), so it needs the answer (question 12).
12. **The parked branch's measured numbers are 124 commits old** (inv. §3.1, §7). Main's pinned values still equal the "Recorded" column of its report, string for string (inv. §4), so its "before" column stands; its "after" column was measured on a geodesy, an integrator and a code base that are no longer main's.

## 3. The parked re-baseline branch: resume or redo

`claude/charming-archimedes-01p1h5-wip-rebaseline-snapshot`, head `5d942b45`, 30 commits on `0a7e69f6` (#164, 2026-10-18), 84 files, +3,910/−736; main has 124 first-parent commits since and 665 changed files (inv. §3.1, §3.3). Its 30 commits are listed in inv. §3.2; what it does not have is guidance in the geodetic frame, the published exits, the historical vehicles, the close-out and the Monte Carlo heavy results (inv. §3.2, last paragraph).

**What stands against merging it as it is:**

- A dry merge into `d61d9654` conflicts in eight files (`frame.ts` 3 hunks, `sim/debris.ts`, `i18n/th.ts`, `docs/PHYSICS.md` 4 hunks, DECISIONS and three plan tables) and auto-merges 13 more that nobody has read hunk by hunk (inv. §3.3, §7). Whether the merged tree typechecks was not checked.
- Its geodesy (`geodeticFast`, `geodeticUp`, `geodeticToCartesian`, `geocentricLatitude`, `geodeticEnu` in `physics/geodesy.ts`, and `effectiveGravityJ2`) is what PF-12 replaced: "one geodesy module remains" (S20:198). The commits that carry it (`e5bb419`, 22 physics files; `73bf55e`; `f96d39f`; `c71902b`; `52a2521`; `153832f`, `8b24c6d`) are most of the branch's physics. Merging them and then replacing them is two changes of the same lines.
- Its J2 coasts use its own `rk4Steps` at 10 s (`integrator.ts`); the base has no J2 coast stepper (inv. §3.3).
- Its tests were written beside its implementation (`tests/nozzle-law.test.ts`, `tests/wgs84-sites.test.ts`); S20 asks for references written first by a seat that does not see the implementation (S20 §7, item 1; §8). Its size was measured before T-1.
- Its guidance commits went one way and back (`153832f` "the guidance's vertical stays the radius", then `8b24c6d` "the vertical rise … along the plumb line"), and the owner's "10.ข" asks for a third state the branch never reached.

**What stands for it:** the nozzle module and its 60 sourced engine entries (`c6191ee`, `169b687`, `11b0cbb`; +1,387 lines with tests) were reviewed on 2026-10-18 and touch no file W-O changed; the branch found and fixed things beside the seams (the hold-down replay's weight `102eca5`, the landing divert's plane `a744ea7`, single burns cut off on the physical apsides `e028158`, the lessons' orbit on the physical apsides `89d57ff`); its report lists what moved and why, and the owner's answers of 2026-10-18 were given against it.

**The proposal** (question 1): **port, not merge.** A ledger of the 30 commits (and the two of `…-wip-rb-instr`, inv. §3.4, and the two of `claude/pd-r41-s1`) marks each one *taken as it is* (the nozzle files, the data, the texts; reviewed again as new code), *redone on the base* (every geodesy, J2 and guidance commit, against references written first), or *dropped* (documents and plan tables, which main records otherwise; superseded states). The branch's diff and report are then the second witness for each seam and the source of the predictions of §4c, not the code that lands. The branch is kept as it is until W-L merges.

## 4. Measurements to make before the plan is final

None of these has been run. Each says what, how, with which tool, and what it decides. Scripts go under `tests/fixtures/astro/evidence/wl-*/`, as W-O's did (the `astro` rule selects only the base's tests for them; inv. §4.10). The Python environment is PF-01's (pyerfa 2.0.1.5, Skyfield 1.55 with DE421, mpmath; S20:149); Orekit 13.1.9 runs here (S20 amendment 14). Scratch trees and builds are not committed. The budget: point-mass flights in the unit suite only; the six-DOF hash file at most once, alone (S20 §7, item 7); no heavy or fleet run.

**4a. Today's seams against independent references** (the "before" column, as W-O §2a was).
- *Pads:* `groundPositionEci` and `padEcef` (`orbital.ts:240-244`, `simulation.ts:291`) for the 20 sites of `src/data/sites.ts` against ERFA `gd2gc`. The 0.19° and 21 km of S20 §2 is a figure for Baikonur; this gives each site.
- *Vertical:* `enuFrame`'s radial `up` against ERFA's ellipsoid normal along three recorded ascents (deflection by height and latitude).
- *Earth's angle:* the flight's `gmst0 + OMEGA_EARTH·t` and `gmst(jd)` against ERFA `gmst82` and `gst00b`, with UT1 − UTC from `public/data/earth-orientation.json` where it exists, over each pinned flight's date and duration.
- *Sun:* `sunDirectionEci` against Skyfield and against the base's `sunState` turned to the frame of date, at the dates of the LTAN flights and of the passes and eclipse tests.
- Decides: the predictions of the pre-registration (S20 §7, item 5), questions 3 and 5.

**4b. One flight against an independent integration.** For four flights (Falcon 9 to the station orbit, Soyuz-2.1a to the station, a transfer orbit, a sun-synchronous orbit), record the EOM record's non-gravitational acceleration each step (`simulation.ts:1200-1211`) and integrate it again in Python (SciPy's DOP853 at 1e-13) under central gravity, J2, and the EGM2008 field to degree 20 (the PF-13 generator's recursion), from the same start. Compare with the app's state at each cut-off and at the end of the longest coast. This holds the guidance fixed (open loop), so it measures the force model and the step schedule, not how far the final orbit moves when guidance closes the loop (that is 4c). Decides: the size of J2's effect (S20 §2 quotes about 8 m/s per 500 s), whether terms beyond J2 matter in an ascent and in a coast (question 4), and the integrator's share of each bound.

**4c. How far each recorded flight moves** (the size of the re-record). In a scratch tree, switch the seams one at a time and then together, and fly the 27 point-mass fleet cases (`tests/d01-fleet-fingerprint.test.ts`, `flyCase`), the three assessment flights and the point-mass worked solutions of the lesson packs. Report per flight: perigee and apogee (physical apsides), inclination, node, cut-off times, propellant left, max-Q, and whether the fleet gate and its acceptance rows still pass. The six-DOF: once, alone, the 21 first-160 s flights. The parked branch's fleet tables and `compare_fleet.py` (`claude/charming-archimedes-01p1h5`, `handover/2026-10-17b/rebaseline-probes/`) give the method and an earlier answer to compare with. Decides: the expected-to-move list with magnitudes, the list of known misses for the launchers outside the four families (S20 §6), whether a profile has to be re-tuned in W-L (the branch had to move Angara-A5's kick from 4° to 3.5°, `ba4572d`), and question 1 (whether the branch's numbers still hold).

**4d. The cost in time.** Node micro-benchmarks per evaluation: `gravity`, `gravityJ2`, the base's `zonalField` to degree 2, `fieldAcceleration(EGM2008_20, r, 20, 20)` with the turn to the Earth-fixed frame; the geodetic height by `physics/geodesy.ts` (two passes of Bowring) and by the base's `geodeticFromEcef` (iterated), which the flight would call every step for the air; the nozzle law per call. Then whole flights: the 27 fleet cases and the longest coast, today and in the scratch tree of 4c (a numerical J2 coast in place of Kepler). Decides: question 4; whether the heavy and fleet suites stay inside their timeouts (none is lengthened, as in W-O); whether the base needs a one-pass geodetic inverse (the branch added `geodeticFast` "for budget", `c71902b`).

**4e. The size.** A scratch build of the tree of 4c with `npx vite build`, `npm run budget`, and a second build with source maps to list which chunk holds `src/astro/base/*`, the flight's modules and the nozzle data (inv. §6.2, §7: not recorded). `src/main.ts` already reaches 18 `src/astro` files through the Orbit side (inv. §2.3); whether the flight workers' new imports share those chunks or duplicate them is the question. Against S20's target of 40 kB to the flight core (S20:170) and the margins of §2 item 8. Decides: the size question of §7 under D-38, and whether an offset is looked for first.

**4f. The three WGS-84 codes** (§2 item 3). Their differences over the flight's domain (−10 km to 2,000 km, the impact points of debris) and at the pads, against ERFA. Decides: which code remains (the base's, by S20:198) and what each caller loses or gains in speed (with 4d).

**4g. The constants with two values** (§2 items 6 and 7). Change one at a time in a scratch tree and fly the 27 fleet cases and the Apollo run: the GM, J2, the rotation rate, the station's height, TDB − UTC in 1969. Separately, list the Orbit tests that move if a value in `src/physics/constants.ts` changes (95 files outside `src/physics` import it; inv. §2.2). Decides: question 6, and the literal guard of M-PHYSICS-015.

**4h. The Orbit figures that move with the old base's last functions** (§2 item 2). Swap `sunDirectionEci`, `gmst`, `temeToItrf`, `earthAngle` and `eopAt` for the base's in a scratch tree and run the Orbit tests that pin them (`tests/passes.test.ts`, `tests/eclipse.test.ts` including the 0.45° case at `:230-243`, coverage, ground track, real sky, overflights, power). PF-11's check found today's `temeToItrf` within 3e-2 m of the base's (S20 amendment 8), so passes should barely move; the Sun is the larger change. Decides: question 7 and the Orbit rows of the re-record table.

**4i. The `e >= 1` fallback.** Count how often it is reached in the pinned flights and the Apollo run, and how far `keplerUniversal` lands from the 10 s chain there. Decides: whether replacing it moves a pinned value by itself.

**4j. The nozzle law against an independent evaluation.** A Python evaluation of the isentropic area–Mach relation and Schmucker's separation criterion, from the published formulas and the branch's `NOZZLE_GAMMA` sources, at sea level, at the qualified throttle points and in vacuum for each engine of `data/nozzles.ts`; and today's law at the same points (the audit's "14–19 % high when throttled in air", S20:109). Also: whether primary sources for Raptor 2's, Vulcain 2.1's and the F-1's exit areas can be read from this machine (`assignment.tsv:444`: "The sandbox could not open web pages"). Decides: Task 1's reference for M-PHYSICS-081, and whether M-PHYSICS-083 can be done or is recorded as "kept, with the reason".

**4k. Launch's and Orbit's density at the same state** (S20 §7, item 4), 86 to 1,000 km, and where the Launch section shows a figure that depends on drag over days (the flight left in orbit, debris that decays). Decides: question 8.

**4l. What D-64 ought to hash.** The import graph from `tests/heavy/**`, `tests/sixdof-fleet/**` and the twelve worker entries, against the hash list (inv. §4.11). Decides: question 10, and whether `src/orbit` belongs with `src/astro`.

**4m. The small leftovers.** Whether `RIGID_DATA_ASSUMPTIONS` (`claude/pd-r41-s1`) enters any hash, and whether its Vulcan comment still holds (inv. §7); which flights reach the two PF-04 fallbacks after the switch (PF-04 found the planner's "not reached on the 36 flights", `reports/PF-04-silent-answers.md:118`).

Every bound the plan then sets is pre-checked with reference tools only, and a reader with no context tries the tasks before dispatch (`HANDOVER-S20.md` §5, rules 1 and 6), as for W-O.

## 5. A proposed shape (the author's, open to correction)

- **The flight imports `src/astro/base` directly**, and never `src/astro/propagate` (the guard of `tests/propagator.test.ts:186` stays). Vectors convert at the boundary (`Vec3` and `{x,y,z}`, one-number UTC dates and `Jd2`; inv. §1.0).
- **The old modules are deleted when their last caller has switched:** `src/physics/gravity.ts` (PF-13's row, S20:165), `src/physics/geodesy.ts`, the sphere functions of `orbital.ts`, the `e >= 1` branch, `sunDirectionEci` and `gmst`, the superseded part of `src/orbit/earth-orientation.ts` and of `ephemeris-series.ts` (if question 7 is "ก"). The base's tests that compare it with these modules (`tests/astro-gravity.test.ts:128-131`, `astro-geodesy.test.ts:61-68`, `astro-kepler.test.ts:126-138`) take the old values from a fixture copy, as W-O did for the zonal field (`W-O-rerecord.md` §2). The mean Sun of `orbit/kepler.ts` stays as a named convention (S20:166).
- **The flight's frame is named, not changed.** The flight integrates in an Earth-centred frame whose z axis is the spin axis and whose x axis is set by the sidereal angle. W-O took the flight's hand-off as TEME (S20-WO §7, "Calls made by the author"); using the base's GMST-82 for the angle keeps that true by construction.
- **The new flight code that has no base equivalent** (the nozzle law, a J2 coast stepper if numerical coasts are kept) lives in `src/physics`, calls the base, and gets a reference written first like any base module.
- **The change map widens in the same diff** (S20:187-190): every `src/astro/base/**` file the flight imports, `kepler.ts` included, selects what `physics-shared` selects.
- **The re-record is one table** (Appendix A, item 6), built as W-O's was (`W-O-rerecord.md`): test, case, old value, new value, reason, what is done on signature; flights and Orbit rows separated.

**Expected to move, and must not** (a sketch; the pre-registration of Task 1 completes it from 4c and 4h):

| Expected to move | Where it is pinned |
|---|---|
| every flight fingerprint and golden | inv. §4.1-§4.4 |
| recorded flights and lessons | `flights.json`, the flight records of `tests/fixtures/recheck/expected.json`, the five packs (inv. §4.5-§4.7) |
| validation lists and rows | the four `DISAGREEMENTS` lists, `docs/VALIDATION.md` (inv. §4.8) |
| the instruments and assertions the parked report found moved | inv. §4.9; `tests/integrator-convergence.test.ts:102-133` |
| the PF-04 pins | `tests/rendezvous-transfer-fallback.test.ts:193` and the planner's pin |
| LTAN-dependent tests | `tests/d06-satellite-launch.test.ts:40`, `:314`; `tests/orbit-playground.test.ts:72-80`; lesson A2 (`tests/lesson-packs.test.ts:234`) |
| Orbit tools on the old Sun and frames (if question 7 is "ก") | `tests/passes.test.ts`, `tests/eclipse.test.ts`, others found by 4h |

| Must not move | Where it is pinned |
|---|---|
| W-O's propagator and lifetimes | `tests/eo-phy-6/ref/propagator.json`, `ref/msis.json`, `tests/fixtures/astro/propagate/lifetimes.json` |
| the base's references | `tests/astro-*.test.ts` and `tests/fixtures/astro/**` |
| SGP4 | its tests |
| the design records of the re-check | `tests/fixtures/recheck/expected.json`, `sat.*` entries |

## 6. A proposed order of tasks

As in W-O: one branch (`claude/s20-wl`, from main; its commit is the base commit), one pull request, main never red between tasks. The seats are the track's: a reference author who never sees the implementation, an implementer who never edits a check or fixture, an independent reviewer, then the orchestrating session; a re-baseline batch gets two reviewers (S20 §8). No bound is loosened after a result is seen; no timeout is lengthened.

1. **Task 0, the ledger and the records** (orchestrating session, before anything else). The ledger of §3 with each commit's fate; D-64's list widened if question 10 is "ก" (records only); the base commit and its green heavy and fleet run named.
2. **Task 1, the checks, written first** (reference author, large tier). For each seam a reference from outside the app: the pads and the plumb line against ERFA; the field against PF-13's fixture; the Earth's angle against ERFA; the nozzle law against 4j's evaluation; coasts with `e >= 1` against PF-15's bounds; a step-convergence case for the point-mass schedule with J2 (M-PHYSICS-023 asks for one); point mass against six-DOF at zero angle of attack (S20 §7, item 4); the literal guard of M-PHYSICS-015. And the pre-registration: base commit, predictions per flight from 4c, the must-not-move list, the held-out set, the deliberate breaks each case must catch.
3. **Task 2, the modules, unwired** (implementer, large tier). The constants made one definition each, bit for bit (M-PHYSICS-015 goes first, S20:185); the nozzle module and data ported from the ledger; any base addition the flight needs, with its own reference. Nothing the flight calls changes yet, so the fleet hashes still pass at hand-off.
4. **Task 3, the callers, seam by seam** (implementer, large tier for the guidance and the coasts, middle tier for the rest). One commit per group, in this order, each followed by the 27 point-mass fleet cases compared with 4c's prediction (the cheap sharp check, S20 §7, item 7): (a) geodesy, pads, heights and air; (b) gravity, coasts and the `e >= 1` branch; (c) the Earth's angle, the Sun and the LTAN convention; (d) the thrust law and the exits; (e) the geodetic guidance; (f) the Orbit tools' last old functions (question 7); (g) the long-term answers (question 8); (h) the two PF-04 fixes, each from a failing test. Then the old modules are deleted, the change map widened, and the size measured in a real build. **Any growth of `other chunks` (0.1 kB of margin) or `precache code` (0.6 kB) fails the budget and stops for the owner under D-38**; so does `th-*.js` or `ru-*.js` with the new texts. `budgets.json` is not changed by a seat.
5. **Task 4, the re-baseline** (orchestrating session, then the owner). Appendix A in order: the pre-registration committed before any run; the six-DOF hash file alone first; one heavy and fleet run (the track's third); the held-out run once; misses pinned by name; the close-out of M-PHYSICS-085; the re-record table and the size table to the owner. Nothing merges before the owner signs. After the run no file on D-64's list changes, or the run is spent again (as W-O learned, `W-O-rerecord.md` §3).

The size of this batch is the open risk: W-O added one new module and moved its callers (Task 3 alone: 33 files, +85/−1,620 lines, `W-O-task3.md` §1); W-L touches about 30 thrust sites, about 60 heights, the guidance and four sets of goldens. If the ledger and 4c show it cannot be reviewed as one pull request near S20's 400-line guide (S20 §8), the plan comes back with a split that still re-records once (for example, the nozzle module unwired in its own identical-output pull request first).

## 7. Questions for the owner

Each will be put with the numbers of §4; none is asked yet. Option ก is the author's recommendation in each, so that the direction of the draft is plain.

**To be asked before the tasks are written** (their answers set the scope):

1. **The parked re-baseline branch** (§3). ก. Port its pieces onto main from a ledger: the nozzle code taken as it is, the geodesy, J2 and guidance redone on the base with checks written first (recommended: its geodesy is already replaced, and 8 files conflict). ข. Merge the branch into main, fix the 8 conflicts, then replace its geodesy.
2. **What "fly the whole guidance in the geodetic frame" ("10.ข") covers.** ก. The vertical rise, the kick, every stored pitch programme, the gravity turn's floors and azimuth holds on the geodetic vertical; PEG and IGM stay radial; the pitch readout measured from the same vertical as the guidance (recommended: the registry's text, `registry.tsv:443`, plus a readout that agrees with what is flown). ข. The same, with the readouts left radial. ค. Every local vertical in the flight, abort and return guidance included.
3. **One LTAN convention (M-PHYSICS-028).** ก. The mean Sun everywhere: Launch changes to the convention the designer, the Orbit tools and sun-synchronous missions use (recommended: the node of a sun-synchronous orbit keeps mean local time; the Launch node moves by the equation of time, up to about 16 minutes; one lesson text that says "true Sun" changes, `pack-sources/ipst-earth-space.ts:108`). ข. The true Sun everywhere: the designer and the Orbit tools change.
4. **Gravity in the flight.** ก. J2 only (the base field's degree-2 term, with its own GM and radius) in the ascent, coasts and orbit, in both flight models; the full field stays the Orbit propagator's (recommended if 4b shows the higher terms move an ascent and a coast by less than the flight's own known errors). ข. The full field to degree 20 in coasts and in orbit, J2 under thrust. ค. The full field everywhere in the flight.
5. **The Earth's rotation in the flight.** ก. The base's sidereal time with UT1 = UTC and no polar motion, as W-O did, at one rate, stated as a limit (recommended: the table is not loaded where the flight runs, and loading it costs about 75 kB against margins under 1 kB). ข. Load the Earth-orientation table into the flight (a size raise under D-38).
6. **Earth constants with two values.** ก. The field uses its own GM, radius and J2 inside the field only; `constants.ts` keeps today's values for everything else, each defined once, and a guard test names each pair that differs and why (recommended: as W-O did; nothing outside the flight moves). ข. One value each everywhere, the Orbit tools re-recorded in the same table.
7. **The old functions the Orbit tools still call** (`sunDirectionEci`, `gmst`, `temeToItrf`, `earthAngle`, `eopAt`, `ephemeris-series`). ก. Switch them in W-L, with their moved figures in the same re-record table (recommended: S20's anti-goal says no second base after W-L, and "3.ก" put passes and eclipses here). ข. A separate small switch after W-L.
8. **"Long-term answers on the lifetime model" (M-PHYSICS-022).** ก. They are the lifetime and re-entry predictions, which Launch already gets from the lifetime model through the lifetime window since W-O; the flight keeps its own air table for what it flies, labelled, and a check holds the two models' density side by side (recommended). ข. The flight also flies NRLMSISE-00 above 86 km, in orbit and for debris (cost and size not measured).
9. **The historical flights.** ก. As S20 says: their checks are measured on WGS-84 with bounds unchanged, misses pinned by name, the re-derivation from sources later (recommended: S20 was approved after "2.ก" of 2026-10-18). ข. Re-derive them in W-L, as "2.ก" said.
10. **D-64's hash and `src/astro`.** ก. Widen it now, in a records-only pull request: `src/astro`, and any other tree 4l shows the heavy suite runs (recommended: since W-O the hash misses code `reentry-agencies` runs; stricter, and costs nothing until a run is reused). ข. At W-L's pull request, as S20:190 says.

**To be asked with the runs:**

11. **The size ceilings** that the measured growth passes (D-38), with the chunk-by-chunk table of Task 3.
12. **Lesson S2's navigation bound** before S2 is re-measured: ก. 1,500 m, as on main since "IMU1 ก" (recommended); ข. 1,000 m, as "5.ก" of 2026-10-18 reads.
13. **The held-out set** for Appendix A, item 4, once 4c shows which rows W-L adjusts anything to meet.
14. **The re-record table** itself.

## 8. What this draft does not know yet

- **Every number of §4.** In particular how far each flight moves (4c), whether terms beyond J2 matter (4b), the time (4d) and the size (4e). The questions' recommendations 4 and 8 depend on them and may change.
- **Whether the parked branch merged into main typechecks or builds**, and how its 13 auto-merged files read (inv. §7). Question 1's recommendation does not need it; option ข would.
- **The design of the geodetic guidance.** It exists only as `guide-NOTES.md` on `claude/charming-archimedes-01p1h5` (`c919a57`), not on main and not read for this draft.
- **Which inertial frame the flight's state is in,** and whether `gmst0 + OMEGA_EARTH·t` or `gmst(jd)` is the intended angle; read from comments only (inv. §7).
- **The full texts of M-PHYSICS-022, -023, -024, -028 and -015** beyond 140 characters (inv. §7); S13 gives -023 and -024 in Thai (`S13-r4-vehicle-realism.md:361`, `:368`).
- **Which heights of the about 60 `… − R_EARTH` sites are heights of a point** (air, ground) and which describe an orbit's shape (inv. §1.2, §7). Only the first kind moves to the ellipsoid; the second stays a radius less the equatorial radius, as W-O decided for the Orbit side ("2.ก" of 2026-11-30).
- **Which of the validation rows were fitted and which are held out** (`docs/FLIGHT-PROFILE-METHOD.md:21`: one role per source). Appendix A's held-out run needs a set that W-L does not adjust anything to meet.
- **The heavy and fleet run's time** for a flight with numerical J2 coasts and the nozzle law (inv. §7); the fleet suite is about two hours on four cores today (S20 §7).
- **Whether the exit areas' primary sources can be read** (4j).
- **Whether `src/orbit` belongs in D-64's hash** beyond the one path traced in §2 item 5.
- **Whether one pull request is reviewable** at W-L's size (§6, last paragraph).
- **The lesson packs, row by row:** whether any stores a number recorded from a flight (inv. §7); one stored right ascension comes from `gmst` (S20-WO §2b, item 4).
