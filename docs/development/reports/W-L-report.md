# S20 W-L: the Launch side on the new base (package report)

> **What this is.** The report of package W-L ([S20-WL.md](../plan/S20-WL.md)), one section per task, as the plan's §6 says. The owner dispatched it on 2026-12-06 ("29.ก", DECISIONS, "Decided 2026-12-06"). Pull request #304, branch `claude/s20-wl`; the reference author's checks on `claude/s20-wl-checks`.

## Task 0

- **The base commit** is main `ef375870` (2026-12-06, after #303). Its D-64 hash (`node scripts/verification/d64-hash.mjs`) is `f7502372ceca0ca04dbb355d560e808ddb38990ab734d40dbb49edb51027f9d2`: 336 files, 317 reached from 59 entries (12 workers), 8 more of the old list's trees, 11 fixed.
- **The base run** (global constraints, "Runs", item 1; answer 21.ก) is PA-P's heavy and fleet run [47344839300](https://github.com/ROYIN001/Orbitlab/actions/runs/47344839300) on `ae1be30b`, green (34 heavy, 6 fleet), whose D-64 hash is the same `f7502372…`. No hashed file changed on main between `ae1be30b` and `ef375870` (#300 to #303 and #292 changed none: the hash was checked at `c27b3754`, `d97a73f6` and on #303's head). No base run is dispatched.
- **`claude/pd-r41-s1`**'s two commits, `c9cb7e50` (a failing test) and `e777aae4` (marked unfinished, 2026-10), are the branch's first commits, rebased onto the base commit with no conflict: `700bbd90` and `88df9ad5`. At `88df9ad5`, `tests/rigid-data-assumptions.test.ts` passes (4 of 4) and `npm run typecheck` is clean. Task 2's reviewer reviews them as new code against M-PHYSICS-041 and M-PLATFORM-070.

## Task 1: the pre-registration

Written before any implementation run (Appendix A).

### The expected-to-move list

The test files expected to fail from group (a) until the re-record commit, because a value they pin moves. Each failing file at a hand-off is compared with this list; a failing file outside it stops the group until the orchestrating session has found its cause (global constraints).

Sources: **P**, the parked re-baseline's failing files and goldens (`argon4-fu-rebaseline.md` on `5d942b45`: "Goldens and fingerprints", "What fails and is not a golden", "Assertions kept as they were", the 16 restored assertions in 8 files); **T**, Task 4's table; **S**, the sweep's moved values (W-L-deletions §3, item 2); **M**, W-L's own measurements (flights 4c and 4h, orbit 4h, air §1, steps and pre-check C).

**Default suite:**

| File | Sources | What moves |
|---|---|---|
| `tests/d01-fleet-fingerprint.test.ts` | P, T, M | the 27 point-mass hashes |
| `tests/rigid-flex-golden.test.ts` | P, T | three flexible goldens (first 160 s) |
| `tests/eo-phy-6/apollo11.test.ts` | P, T, M | `ref/apollo11.json`: the event digest, the entry interface, the state words |
| `tests/assessment-flights.test.ts` | P, T, M | `flights.json`, the placement test's series |
| `tests/recheck.test.ts` | P, T, M | the re-check's flight records and counts (`:259`, `:279`, the two `class-power` records) |
| `tests/lesson-packs.test.ts` | P, T, M | the five packs and their pinned lessons |
| `tests/lesson-grading-end.test.ts` | P | the 12.1 measures on the osculating ellipse |
| `tests/lessons.test.ts` | P, T | lesson 1.4 (re-set after the head run, "5.ก") |
| `tests/lessons-history.test.ts` | P | lesson 5.3 (Sputnik-1's flown orbit) |
| `tests/historical-vehicles.test.ts` | P, T | the historical checks, misses pinned by name (9.ก); `:160` on the physical apsides |
| `tests/fleet-defaults.test.ts` | P, T | `DIRECT_INSERTION_GRID`, the AVUM+ note (re-set after the head run), the excluded vehicle's mission, the instruments of one instant |
| `tests/d01-vehicles-identity.test.ts` | P | Angara-A5's point-mass kick (`ba4572d`) |
| `tests/replay.test.ts` | P | Soyuz-2.1a's max-Q instant |
| `tests/rigid-soyuz-programme.test.ts` | P | the six-DOF Progress MS at separation |
| `tests/vostok-replay.test.ts` | P | the recorder's cadence before the retro sequence |
| `tests/quickstart.test.ts` | P | the LEO and ISS starters on the osculating ellipse |
| `tests/target-plane.test.ts` | P | the crew ship's osculating perigee |
| `tests/range-safety.test.ts` | P | the heading sweep on the geodetic latitude |
| `tests/panel-verdict.test.ts` | P, T | '31.7' and '30.8' (the instruments, `d7a6fea6`) |
| `tests/data-consistency.test.ts` | P | the corridor sweep; a solid's liftoff thrust through the law |
| `tests/recovery-return.test.ts` | P, S | the tower catch, the LZ-1 divert, the landing target on the sphere (`:100`) |
| `tests/equations.test.ts` | P, S | the six-DOF Δv book (E02); `:101` through the panel; the vacuum note |
| `tests/fx5-031-judged-params.test.ts` | P | point mass judged on the physical apsides |
| `tests/physics-core.test.ts` | P, S | a vacuum-only engine in air; `:127`, `:157` retired with their modules |
| `tests/monte-carlo.test.ts` | P | the thrust factor through the chambers (two tests) |
| `tests/rigid-fleet.test.ts` | P | two strap-on groups through the thrust law |
| `tests/design-static-fire.test.ts` | P | three statements of the decided law |
| `tests/design-test-stand.test.ts` | P | two statements of the decided law |
| `tests/design-warnings.test.ts` | P | the hold-down replay's call (`holdDownRelease`, the assertion unchanged) |
| `tests/vostok-render.test.ts` | P, T | the drawn Earth on WGS-84 (24.ก, `f96d39f`), five statements |
| `tests/integrator-convergence.test.ts` | T | the step-halving case |
| `tests/rigid-runtime.test.ts` | S | `:183`, the six-DOF's gravity against `gravityJ2` |
| `tests/rigid-event-boundary.test.ts` | S | `:39`, the pad on the sphere |
| `tests/debris-impact-longitude.test.ts` | S | `:108-109`, `:142-143`, impact latitudes on the sphere |
| `tests/rigid-orbit-prediction.test.ts` | S, T | rewritten in (c)'s check commit; its pinned apsides |
| `tests/earth-orientation.test.ts` | T, M | `:46`; `:47-64` retired |
| `tests/real-sky.test.ts` | T, M | `:33` |
| `tests/eclipse.test.ts` | T, M | `:140`, `:296`; the 0.45° case `:209-223` |
| `tests/d06-satellite-launch.test.ts` | T | `:40`, `:314` (the true Sun, 3.ข) |
| `tests/orbit-playground.test.ts` | T, S | `:72-80`, `:88` (the true Sun); `:65-68` retired |
| `tests/applications.test.ts` | S | `:221` retired with its module |
| `tests/vostok-descent.test.ts` | S | `:63-70` retired with its module |
| `tests/propagator.test.ts` | S | `:24-33` retired with its module |
| `tests/validation/pslv-first-stage.test.ts` | P | the counterfactual at a peak factor of 2 (a documented row, "9.") |

**Held out** (§7; left out of hand-off runs until (b)'s commit, read once in the head run): `tests/validation/falcon9-webcast.test.ts`, `tests/validation/timelines.test.ts` (P, T: the recorded disagreements; Electron's fairing callout re-set after the head run).

**Heavy and fleet suites** (the head run only; the six-DOF hash file once, by the orchestrating session, at the end of Task 3): `tests/heavy/sixdof-fingerprint.test.ts` (P, T, M: the 21 six-DOF hashes), `tests/heavy/flex-golden.test.ts` (P, T: three), `tests/heavy/mercury-redstone.test.ts` (P), `tests/heavy/history-sixdof.test.ts` (P), and, held out, `tests/heavy/validation-falcon9.test.ts`, `tests/heavy/validation-timelines.test.ts` (P, T).

**Not expected to move**, though they fly or read the physics: every other default-suite file. Two kinds are watched at each hand-off: a test that times out before the speed work goes on the "slow" list, not the list above; and a test of the Orbit side not named here is a stop.

### Each group's prediction

As Task 3 gives them, with their measurement: (a) switch S and the table, micrometres; (b) switch W with `ba4572d`'s kick, the gate 21; (c) switch G with the terms beyond J2, the acceptance target 21 on the physical-apsides gate; (d) air §1, at most 69 m in perigee and 114 m in apogee; (e) switch V, read loosely; (f) the Orbit side's LTAN list; (g) none; (h) orbit 4h, re-derived; (i) none; (j) none; (k) pre-check C's LSHFUV, read loosely.

### Still to come in this section

The references with their hashes (the fixtures of Task 1's check commits, after Task 1's review), the bounds as committed, the must-not-move list of §1.3 with its files, and the held-out set's files with the base commit's figures.

## Task 1: the checks

On `claude/s20-wl-checks`, from the base commit, written by the reference author against the interface; the orchestrating session pushes the branch for safekeeping and cherry-picks each check commit onto `claude/s20-wl` with the code it serves, after Task 1's review.

| Check commit | Contents | At the base |
|---|---|---|
| 0, `d892ed35` | frozen copies under `tests/fixtures/astro/wl/legacy/` (26 test files changed in their import lines only; `earth-orientation.test.ts:33-45` re-pointed at `framesAt`, bounds unchanged), the constants guard (`tests/astro-wl-constants.test.ts`, 22 allowlist entries), the recorders and their outputs, the probes (`tests/fixtures/astro/evidence/wl-time/`), the generators and fixtures, `scipy==1.18.1` | every touched file passes (28 files, 553 tests, the constants guard included; first written as 27 and 549, corrected at Task 1's review); typecheck, build and `node --test tests/verification` pass; the D-64 hash is unchanged |
| "Task 2", `b88ed5a6` | seven test files of the new modules | the six that need a new module fail on "Cannot find module" only (21 tests); typecheck fails on TS2307 only, for the nine new modules; the fast field passes, as the table says |

**Rulings on the reference author's open points** (phase 1):
1. A vacuum-only engine's exit area, when no diameter is given, follows the parked model's own rule (from the area ratio and the chamber pressure, as `src/data/nozzles.ts`' header says); the interface's "else from the thrust pair" covers ground-lit engines.
2. The functions (`engineThrustAt`, `engineExitArea`) are exported from `src/physics/nozzle.ts`, the data (`NOZZLES`, `NOZZLE_GAMMA`, `NOZZLE_SOURCES`) from `src/data/nozzles.ts`, as the ledger's test imports them.
3. The ledger's nozzle records were taken from pre-check B's `engines_B.json`; Task 1's reviewer compares them with the ledger's `src/data/nozzles.ts` at `5d942b45`.
4. `utc(t)` for t = ±∞ is "not finite" (b = ±∞, as the interface forms it); NaN stays NaN.
5. The NRLMSISE-00 move is held by the re-exports and `ref/msis.json`'s pin; the moved files are not hashed, since the speed work may still change them bit for bit.
6. The fixtures' own choices (the flight clocks of the samples, the closure's orbit states) stand; the reviewer checks them.

**Phase 2** (groups (a) to (e)), a second reference-author seat: `86eb44b9` (a), `b5d45bb0` (b), `513cdf47` (c), `1eeef5af` (d), `b5f4e3a9` (e). At the base each fails only on the missing modules and the signatures its group changes (typecheck), and where a case can run, for the plan's reason: the vertical's kick and programme 3.4e-3 rad off radial; the contact (i); the 390 cases of coasts past e = 1. The coast fixture against a stand-in RK4 gives 12.24 mm and the ratio 16.21, as pre-check B.

**Rulings on phase 2's points:** `RigidDebrisOptions` gains a required `earth` from (b), and the 20 tests that build a rigid debris directly pass `flightEarth` of their own date or the fleet's lift-off (the plan's rule for tests that build a model directly); the escape's height is `geodeticFromEcef(r).h` with no turn in (b) and `earth.height(t, r)` in (c), the `vostok-descent.test.ts:73` mirror with it; `wgs84-sites.test.ts` is ported across (b), (c) and (j); `fx5-031` and `126efba9` (with `instr-NOTES.md` steps 2 to 6) travel in (c); panel-verdict's values, range-safety's headings and `rigid-orbit-prediction.test.ts`'s J2 comparisons and pinned apsides stay for Task 4's table; `instr-NOTES.md` step 7 (the six-DOF Vostok-1 now on target, a verdict change) is not edited and is read in the head run. Found: `rigid-event-boundary.test.ts:37-39` goes red from (a) (about 7e-6 m against 1e-8 m, the rate), not only from (b); it is on the expected-to-move list.

**Phase 3** (groups (f) to (k)), a third reference-author seat. No (h) commit: no test calls a signature (h) changes. **A deviation, disclosed by the seat:** while placing (g)'s callers it opened `src/` parts of ledger commits (the diffs of `src/design/test-stand.ts` and `static-fire.ts`, the `warnings.ts` hunk of `102eca5`, the export lines of the ledger's `vehicle.ts` and `nozzle.ts`); every ported statement is the ledger's own test text, and the view only confirmed names the tests use. Task 1's reviewer checks (g)'s statements against the plan's law, not against the ledger's code.

**Rulings on phase 3's points:** the hold-down case and its call travel in (b) with `102eca5`'s code; a ledger statement at Raptor 2's 40 % moves to 30 %, since with the FAA exit (11.ก) the flow stays attached down to about 36 %; the interface takes the ledger's exports the ported tests call, and (g)'s files gain `src/design/warnings.ts` and the new warning's text (wording [owner signs]); PF-04's "the transfer burn's time" is the span from the step that starts the burn to the plan's burn centre, and "plans no rendezvous" means `sim.rendezvous.plan` is null; (j) draws the pad where the flight's own turn puts it (polar motion included, about 11.8 m), so that the drawn pad's 1 m holds; the events case flies each flight to T+1,500 s or `sim.done` (Apollo 11's ascent to T+700 s), so that E3 sees Proton's third-stage separation; one LTAN (iii) also holds `nodeLocalTime`; `b18ce48c`'s test parts travel in (j). The plan is amended to match.

### Task 1's independent review (2026-12-08)

A large-tier reviewer that wrote none of the checks reviewed `ef375870..2a836181` against the amended plan. **Verdict: passes after fixes**; no critical finding. What it re-ran: the eight generators (every fixture byte-identical but for the numpy version it names), the three Node recorders (identical), the nozzle records against `5d942b45:src/data/nozzles.ts` (55 of 55; the one difference Raptor 2's FAA diameter, 11.ก), the 64 frozen declarations against the base (identical), typecheck at every commit (0 at the base and commit 0; 15 "Cannot find module" at "Task 2"; then +50, +86, +216, +0, +1, +0, +31, +3, +8, +4 for (a) to (k), each a missing module, a changed signature or a knock-on of one), check commit 0's 28 files (553 of 553) and the build, and one break of its own (one ulp in a degree-3 quotient of `cunningham`: the fast field's case fails, 705 of 800,000 components).

**Rulings on its findings:**
1. *(Important) Nothing held the setup files' import of the flight's data.* Fixed by the reference author in a check commit that travels with (a): `tests/astro-wl-data-reach.test.ts` reads the setup lists of `vite.config.ts`, `vitest.heavy.config.ts`, `vitest.sixdof-fleet.config.ts`, `scripts/validation-vitest.config.ts` and `scripts/audit-stage1/vitest.config.ts` and `tests/recheck-fixture-build.ts`, and a file that does not import `flight-data.ts` checks that a flight flies `FLIGHT_DATA`.
2. *(Important) `LessonRecord.data` was checked through `JSON.stringify` only.* Ruled: `validLessonRecord` accepts `data` only as a record of the four keys, each a string or null; `src/projects/validation.ts` joins (a)'s files (plan amended). Fixed with (a): a round trip through `validProgress` and `loadProgress` keeps `data`; a record without it stays valid; malformed `data` is refused.
3. *(Minor) Six fixtures name numpy 2.5.3; the requirements pin 2.5.5.* Regenerated with the pinned set by their generators, in a fix commit that travels with check commit 0; the values were byte-identical at the review.
4. *(Minor) Names (j)'s tests call outside the interface.* Ruled: the interface takes `f96d39f`'s and `63f631fc`'s exports that (j)'s ported tests call (`drawnFrame`, `landReturn`, the row's flag `fine`, `src/render/earth-shape`'s `ellipsoidGeometry` and `ellipsoidRadius`), as phase 3's ruling did for (g); plan amended.
5. *(Minor) The 86 km and 1,000 km boundaries themselves were never sampled.* Ruled: `earth.density` takes the table for h < 86 km, NRLMSISE-00 for 86 km ≤ h < 1,000 km, and 0 for h ≥ 1,000 km (today's `alt < 1000e3`); plan amended. Fixed with "Task 2": states at exactly each boundary (or the two doubles either side) and 1 mm either side, against `msisDensity(msisInputEarthFixed(…))` as the interface forms it.
6. *(Minor) PF-04's transfer and cross-track cases and E5 cannot show the plan's reason at the base.* Expected: their check commits are placed after (c) and (a), whose signatures they need. No change.
7. *(Minor) `wgs84-sites.test.ts`'s "physical apsides" case checks only that they are numbers.* `fx5-031-judged-params.test.ts` holds the equality. No change.
8. *(Minor) Check commit 0's count.* Corrected above (28 files, 553 tests).

