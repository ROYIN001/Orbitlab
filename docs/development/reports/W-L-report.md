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
