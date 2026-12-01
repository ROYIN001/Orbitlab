# W-O: the re-record table, for the owner's signature (draft of 2026-11-30)

Task 4 of [S20-WO](../plan/S20-WO.md) §7. Each row gives:
- a pinned figure that W-O moves;
- its old value and its new value;
- the reason;
- what would be done on the owner's signature.

**Nothing in this table has been re-recorded yet.** The tests below fail on the branch as it stands (CI run 46357612152 on `c40b2ebe`, PR #287), and they stay failing until the owner signs.

**Signed and done (2026-12-01).** The owner signed every row on 2026-11-30 ("3.ก") and answered the last open choices on 2026-12-01 (docs/DECISIONS.md, "Decided 2026-12-01"). Every row is now re-recorded or rewritten on `claude/s20-wo`; rows 1, 3 and 5 at `6104d38` and `66390e1`, after main (`3993d3a`) was merged in. CI run on `66390e1` is green.

## 1. Tests that move, and what re-recording means for each

| # | Test | Old | New | Why it moves | On signature |
|---|---|---|---|---|---|
| 1 | `tests/eo-phy-6/propagator.test.ts`, (a) "propagate(), bit for bit as on the CO-6 base": 9 of 10 cases | `tests/eo-phy-6/ref/propagator.json`, e.g. `leo400-all-30d` 78,649 steps, `gto-sun-moon-srp-10d` 5,117, `eccentric-untilDown` 143 samples and 35,707 steps | 31,192; 2,569; 144 samples and 14,668 steps (and the hex of every sample) | the integrator is now DOP853 at 1e-13 in place of a 5(4) pair at 1e-10 (or the case's tolerance), with the base's field, Sun, Moon and frames | regenerate `ref/propagator.json` from the branch with the file's own recording mode; the cases and assertions are unchanged |
| 2 | `tests/eo-phy-6/msis-order.test.ts`, "airDensity from ECI … the same" | `ref/msis.json`: `3e22724b3440d8d1`, `3d6a23367a5a96b1`, `3d98571f19549cc1`, `3c93c9545dccf2ed` | `3e22724b343a009b`, `3d6a23367a6926d2`, `3d98571f196afe3b`, `3c93c9545dc86b78` (relative changes of 1e-12 to 1e-11) | the Earth-fixed point now comes from the base's frames | regenerate `ref/msis.json` |
| 3 | `tests/recheck.test.ts` with `tests/fixtures/recheck/expected.json`: two tests | match 4, differs 0 | match 3, differs 1: one design entry's `sat.*` figure no longer equal bit for bit | Table 9 of `wo-lifetimes/tables.txt`: inside the 0.1 % value tolerance, but the test also asks for Node's output bit for bit | re-record the `sat.*` entries of `expected.json` only; the flight entries must not move (to be checked when re-recording) |
| 4 | `tests/integrator-convergence.test.ts`, "Dormand–Prince answers to its tolerance" | error(1e-8) / error(1e-10) ≥ 30 | 9.0 | the test was written for a fifth-order pair: an eighth-order pair at a 100-fold tolerance step does not shrink the error 30-fold in the same way | rewrite the assertion for an order-8 pair. **Proposal:** the error falls as the tolerance falls (ratio > 1), and the 1e-12 run is within the case's own bound. The new figures are given to the owner first |
| 5 | `tests/activity.test.ts`, "asks the model about the right place and time" | longitude and latitude to 1e-9° (`toBeCloseTo(100, …)` within 5e-10) | 2.39e-8° | the base's frames move the Earth-fixed point (variant `b`, Table 9) | **proposal:** keep the case and compare with the base's frames as the reference, to the same 1e-9°; it is a rewrite, not a looser bound |
| 6 | `tests/power.test.ts`, "is 0.4 % below the older 1367 W/m² …" (lines 51-56) | P_SUN · c = 1367 ± 1.5 W/m² | 1361 W/m² (6 off) | D-41: the radiation pressure is 1361 W/m² over c | rewrite the case to hold `DEFAULT_CONSTANTS.radiationPressure` · c = 1361 exactly, and its title |
| 7 | `tests/satellite-attitude.test.ts:253-254` | prints "4.56e-6" | unchanged (a literal) | its comment named the old file; the printed figure is the old pressure's, so it stays as a record of what it was | no change beyond the comment already made |
| 8 | `tests/case-worksheets.test.ts`, "the Long March 5B stage through a storm …" (`:81-82`) | the worksheet's recorded quiet and storm re-entry days, run again with the fixed indices, agree within 1e-6 d | 1.71e-6 d apart (0.15 s) | not in Table 9: the worksheet records its days instead of running them on the page, and the new propagator moves them by 0.15 s | re-record the two recorded days in the worksheet's data from the branch; the bound of 1e-6 d stays |
| 9 | `tests/maneuvers.test.ts:192`, "brings the perigee down to 50 km … says when it reaches 100 km" | `stateOnPlan(…).alt` equals `ENTRY_ALTITUDE` (100 km) to 3 decimals | 4.13 km off | the owner's "4.ก" and "2.ก": `alt` is now a geodetic height, while `ENTRY_ALTITUDE` is a radius less 6,378,137 m | **proposal:** compare the radius less 6,378,137 m with `ENTRY_ALTITUDE`, as the plan's entry rule means, not the displayed height |
| 10 | `tests/real-sky.test.ts`, "writes the points of every satellite SGP4 can place …" | `skyPositions`' latitude equals `skyState`'s to 5e-7 rad | 1.5e-3 rad apart | the owner's "2.ก": the catalogue dots stay spherical, and `skyState` is now geodetic | **proposal:** compare `skyPositions` with the geocentric latitude of `skyState`'s position, which is what the dots draw |
| 11 | `tests/i18n-resolved-snapshot.test.ts`, 3 tests | the recorded digests of every key | new digests | the labels `pg.f.altNow`, `pg.f.latlon` and `life.f.j3j4` change | re-record the snapshot once the owner's wording is in |
| 12 | C01 and C02, the two Cowell lifetimes (`tests/fixtures/astro/propagate/lifetimes.json`, printed, not asserted) | C01 96.257 d; C02 33.283 d | C01 95.557 d (−0.73 %); C02 33.242 d (−0.12 %) | the new integrator at 1e-13, the field to degree 20, the base's Sun and Moon (§2d predicted −0.30 % and +4.5e-5 % for a part of these changes) | none: printed, recorded here |
| 13 | the budget (`npm run budget`) | `other chunks` 2241, `precache code` 11177, `th-*.js` 764 kB | 2278.0, 11218.6, 764.4 kB | the new propagator's chunk (+35.6 kB); the draft labels (+0.4 kB) | the owner's question of 2026-11-30 under D-38 |

## 2. Test changes made on the branch, for signature (group (c) of Task 3)

Listed with old, new and reason in [W-O-task3.md](W-O-task3.md), §2, "Group (c)". In short:
- `astro-gravity` takes the old zonal field from a fixture copy, with its assertions unchanged;
- five cases of `propagator.test.ts` and `eo-phy-6/propagator.test.ts` that tested removed functions are removed, each with the new case that covers it named;
- the `vi.mock` call count becomes a step count;
- `eclipse` keeps its `inSunlight` half;
- `vostok-descent:63` and one line of `i18n-worker-path` are removed;
- the boundary guard is re-pointed to the new module and shown live by a break.

## 3. The heavy and fleet run on the head

Run 46359474645 ("Heavy suites", `suite: both`, dispatched on `claude/s20-wo` at `824c8c2d`, 2026-11-30, 05:25 to 06:20 UTC) passed every one of its 42 jobs:
- the plan job;
- the six six-DOF fleet shards;
- 34 heavy files, among them `sixdof-fingerprint`, the four `flex-fleet` files, `flex-golden`, `history-sixdof`, `lessons-sixdof`, `lesson-packs-sixdof`, the Monte Carlo files and `reentry-agencies`;
- the coverage job.

Two conclusions:
- **What must not move did not move.** Every flight fingerprint and the six-DOF fleet held. The Apollo run (`tests/eo-phy-6/apollo11.test.ts`, a unit file) passed in CI run 46357612152.
- **`tests/heavy/reentry-agencies.test.ts`, "not decided" in §4, passes as it stands.** Nothing in it is re-recorded.

The commits after `824c8c2d` change only reports and tests. Those that may still come before the merge change only tests, data and labels, so D-64 lets this run stand for the merge's head. Any later change to a physics file would need a new run.

**A second run, after main was merged in (2026-12-01).** Merging main `3993d3a` brought AF-8's change to `src/physics/monte-carlo-job.ts` (a worker that dies before answering, three in a row, ends a Monte Carlo set as failed), a path D-64's content hash covers, so the run above no longer stood. On the owner's "ก" of 2026-12-01 it was run again, once, beyond the track's four (S20 §7 item 7): run 46642901056 ("Heavy suites", `suite: both`, on `6104d38`, 12:06 to 13:08 UTC) passed all 42 jobs. The commit after it, `66390e1`, changes only tests and documents, so D-64 lets this run stand for the merge's head.

## 4. The known gap

The case `cowell: the shadow's edges are stepped on` does not catch "edges not located". Two other cases catch the breaks it was meant for:
- `cowell: the shadow is the reference's` catches "edges not located";
- `cowell: steps are cut at the shadow's edges`, added after the review, catches "located but not cut".

The first case is kept as written.
