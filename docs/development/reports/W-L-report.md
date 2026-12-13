# S20 W-L: the Launch side on the new base (package report)

> **What this is.** The report of package W-L ([S20-WL.md](../plan/S20-WL.md)), one section per task, as the plan's §6 says. The owner dispatched it on 2026-12-06 ("29.ก", DECISIONS, "Decided 2026-12-06"). Pull request #304, branch `claude/s20-wl`; the reference author's checks on `claude/s20-wl-checks`.

## Task 0

- **The base commit** is main `ef375870` (2026-12-06, after #303). Its D-64 hash (`node scripts/verification/d64-hash.mjs`) is `f7502372ceca0ca04dbb355d560e808ddb38990ab734d40dbb49edb51027f9d2`: 336 files, 317 reached from 59 entries (12 workers), 8 more of the old list's trees, 11 fixed.
- **The base run** (global constraints, "Runs", item 1; answer 21.ก) is PA-P's heavy and fleet run [47344839300](https://github.com/ROYIN001/Orbitlab/actions/runs/47344839300) on `ae1be30b`, green (34 heavy, 6 fleet), whose D-64 hash is the same `f7502372…`. No hashed file changed on main between `ae1be30b` and `ef375870` (#300 to #303 and #292 changed none: the hash was checked at `c27b3754`, `d97a73f6` and on #303's head). No base run is dispatched.
- **`claude/pd-r41-s1`**'s two commits, `c9cb7e50` (a failing test) and `e777aae4` (marked unfinished, 2026-10), are the branch's first commits, rebased onto the base commit with no conflict: `700bbd90` and `88df9ad5`. At `88df9ad5`, `tests/rigid-data-assumptions.test.ts` passes (4 of 4) and `npm run typecheck` is clean. Task 2's reviewer reviews them as new code against M-PHYSICS-041 and M-PLATFORM-070.
- **The D-64 hash on the branch** (found 2026-12-08, when check commit 0 was cherry-picked): `88df9ad5` changes two hashed files, `src/data/vehicles.ts` (comments only) and `src/physics/rigid/vehicle-data.ts` (a doc comment and the text of `RIGID_DATA_ASSUMPTIONS`), so the branch's hash is `4b0a17750781af9a7ed9e372558a24967d7fc03b171bfe9c6127884250d44b2c` from that commit on; at `700bbd90` and at check commit 0 alone on the base it is still `f7502372…`. No flight value changes. The base run stands for the base commit (the before column), not for the branch; W-L's own head run (global constraints, "Runs", item 2) is the run of the branch.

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
| `tests/fleet-defaults.test.ts` | P, T | `DIRECT_INSERTION_GRID`, the AVUM+ note (re-set after the head run), the excluded vehicle's mission, the instruments of one instant; from (e), **held for the owner's word**, the fleet row `h2a202/iss/90` and the retrograde-apsis-trim case that flies it: 29.9 m/s to spare before (e), short with it (ruling 10 of (e)'s hand-off); from (g), **held for the owner's word**, the fleet row `angaraa5/sso/25`: accepted before (g), abandoned at T+693 s with it (ruling 2 of (g)'s hand-off) |
| `tests/d01-vehicles-identity.test.ts` | P | Angara-A5's point-mass kick (`ba4572d`) |
| `tests/replay.test.ts` | P | Soyuz-2.1a's max-Q instant |
| `tests/rigid-soyuz-programme.test.ts` | P | the six-DOF Progress MS at separation |
| `tests/vostok-replay.test.ts` | P | the recorder's cadence before the retro sequence |
| `tests/quickstart.test.ts` | P | the LEO and ISS starters on the osculating ellipse |
| `tests/target-plane.test.ts` | P | the crew ship's osculating perigee |
| `tests/range-safety.test.ts` | P | the heading sweep on the geodetic latitude |
| `tests/panel-verdict.test.ts` | P, T | '31.7' and '30.8' (the instruments, `d7a6fea6`); from (g), **held for the owner's word**, "never fails a row the acceptance suite flies": the verdict refuses `angaraa5/sso/25` (ruling 2 of (g)'s hand-off) |
| `tests/data-consistency.test.ts` | P | the corridor sweep; a solid's liftoff thrust through the law |
| `tests/recovery-return.test.ts` | P, S | the tower catch, the LZ-1 divert, the landing target on the sphere (`:100`) |
| `tests/equations.test.ts` | P, S | the six-DOF Δv book (E02); `:101` through the panel; the vacuum note |
| `tests/fx5-031-judged-params.test.ts` | P | point mass judged on the physical apsides |
| `tests/physics-core.test.ts` | P, S | a vacuum-only engine in air; `:127`, `:157` retired with their modules; from (g) also "records how far each ground-lit engine is from its quoted sea-level Isp" (Raptor 2 leaves the pinned list: 328.1 s delivered against 327 s quoted, on the law's thrust), a twelfth row beside the eleven the check commit marks (ruling 5 of (g)'s hand-off) |
| `tests/monte-carlo.test.ts` | P | the thrust factor through the chambers (two tests) |
| `tests/rigid-fleet.test.ts` | P | two strap-on groups through the thrust law |
| `tests/design-static-fire.test.ts` | P | three statements of the decided law |
| `tests/design-test-stand.test.ts` | P | two statements of the decided law |
| `tests/design-warnings.test.ts` | P | the hold-down replay's call (`holdDownRelease`, the assertion unchanged); of the two cases ruled for (k) at (b)'s hand-off, both are red after (k) and held for the owner: `noLiftoff` (H does its part; the rest is the replay's missing pad run: (k)'s ruling 4) and `fixedThrustOverAccel`, which passed from (g) to (j) (Falcon Heavy's core in the side boosters' tail-off, flown by the six-DOF before (k) already: (k)'s ruling 3). **Both pass from the two fixes on** (the owner's answer of 2026-12-10; "Task 3, after (k): the two fixes"): the file is 16 of 16 |
| `tests/vostok-render.test.ts` | P, T | the drawn Earth on WGS-84 (24.ก, `f96d39f`), five statements |
| `tests/integrator-convergence.test.ts` | T | the step-halving case |
| `tests/rigid-runtime.test.ts` | S | `:183`, the six-DOF's gravity against `gravityJ2` |
| `tests/rigid-event-boundary.test.ts` | S | `:39`, the pad on the sphere |
| `tests/debris-impact-longitude.test.ts` | S | `:108-109`, `:142-143`, impact latitudes on the sphere |
| `tests/rigid-orbit-prediction.test.ts` | S, T | rewritten in (c)'s check commit; its pinned apsides |
| `tests/earth-orientation.test.ts` | T, M | `:46`; `:47-64` retired |
| `tests/real-sky.test.ts` | T, M | `:33`; red from (h), by −1.2708e-6 rad: the tool reads the table's UT1 (−0.01742 s at the case's date), where orbit 4h's swap read an empty holder and found −5.33e-10 rad (ruling 1 of (h)'s hand-off) |
| `tests/eclipse.test.ts` | T, M | `:140`, `:296`; the 0.45° case `:209-223`; red from (h) with orbit 4h's figures (`:141` 8.33e-5 rad, `:297` 3,852.86 s) |
| `tests/d06-satellite-launch.test.ts` | T | `:40`, `:314` (the true Sun, 3.ข); from (e) `:300`, the case's helper stopping on `done` 0.04 s after the verdict, before the scheduled separation: the same flight, on target (ruling 8 of (e)'s hand-off); a row of Task 4's table |
| `tests/orbit-playground.test.ts` | T, S | `:72-80`, `:88` (the true Sun); `:65-68` retired; **red from (f)** as predicted (`:66` 280.46° → 281.288°; `:80` 16.44 → 0 min; `:88` +7.36, −8.72 and −14.70 min at 30, 90 and 180 days, the sweep's figures) |
| `tests/applications.test.ts` | S | `:221` retired with its module |
| `tests/vostok-descent.test.ts` | S | `:63-70` retired with its module |
| `tests/propagator.test.ts` | S | `:24-33` retired with its module |
| `tests/validation/pslv-first-stage.test.ts` | P | the counterfactual at a peak factor of 2 (a documented row, "9.") |
| `tests/i18n-resolved-snapshot.test.ts` | (a) | added at (a)'s hand-off: the new key `recheck.dataDiffers` (5,195 keys, segment `recheck`); re-recorded with the signed wording. From (g) also the count of keys, 5,197 against the pinned 5,194 ((c) took one out, (g) adds six and takes out three) |
| `tests/rendezvous-transfer-fallback.test.ts` | (b) | added at (b)'s hand-off: the flown transfer's third burn, `dv` 41.8 → 42.1 m/s (`:185`), a value of a flown flight that moves with the pad on WGS-84; a row of Task 4's table |
| `tests/linear-loop.test.ts` | (b), until (e) | added at (b)'s hand-off: the bending mode's frequency against the linear model, 0.0507 against 0.05 (`:270`); red by design from (b) to (e) and to pass again at (e)'s hand-off, bound unchanged (below). **It passes again from (e)** (`7cfa3cb5`: 16 of 16, frequency −0.00496 against 0.05) and leaves the list |
| `tests/orbit-handoff.test.ts` | (c) | added at (c)'s hand-off: `:124-125`, the hand-off's osculating perigee less the lifetime analysis's mean perigee, held between 2 and 5 km: +3.2 km → −19.0 km. A value of a flown flight (where on its revolution the Electron flight ends; the mean perigee itself is unmoved, 594.0 → 593.9 km); a row of Task 4's table |
| `tests/recovery-untargeted-events.test.ts` | (c) | added at (c)'s hand-off: `:53` from `:95`, Falcon Heavy's centre core alive and burning in the frame of its `evt.landingBurnStart`: its 9.5 s landing burn now lies inside one 10 s coast step, and the event's frame is that step's end, with the core down. The timing of a flown flight against its step grid, every outcome unchanged; a row of Task 4's table |
| `tests/debris-replay.test.ts` | (e), held | added at (e)'s hand-off, **held for the owner's word**: `:129`, a recorded Soyuz-2.1a's Blok I beside the spacecraft. On the cargo programme measured from the geodetic vertical Blok I runs dry with a 98 km perigee and is not an orbital piece (154 km before (e)); the ship still reaches its orbit (ruling 9 of (e)'s hand-off) **Passes again from (k) on** ((k)'s ruling 11: a stage that runs dry no longer releases its payload before its tail-off; Blok I on 129.9 by 245.9 km); the row stays for the record of (e)'s question |
| `tests/design-lessons.test.ts` | (f) | added at (f)'s hand-off, from the list (f) made before its change: `:256` (NAPA-2 with 0.07 m² of cells, the power margin 9.957 % → 10.337 %: the case's figure just under its bound is now over it) and `:272` (NAPA-2's `sat.revisitMax` for Bangkok, null → 28.84 days). The design's node follows the true Sun (3.ข); rows of Task 4's table |
| `tests/lesson-packs-design.test.ts` | (f) | added at (f)'s hand-off, from the same list: `:158`, pack lesson P6's third hint, the closed-form eclipse at β = 0 less the orbit's worst eclipse, held under 60 s: 53.3 s → 67.2 s (the typed eclipse 34.6 → 34.3 min). The design's node follows the true Sun (3.ข); a row of Task 4's table |
| `tests/debris-impact-longitude.test.ts` | (k) | added at (k)'s hand-off: its first case fails at its own precondition, "the contact well inside the step" (`:114`, more than 0.1 s before the step's end), for Vostok-1's Blok A. After (k) Blok A separates 0.016 s earlier and comes down in the last of the 36 sub-steps of an orbit step, so its contact time is the step's end. What the case holds, the impact longitude at the contact time to 1e-6°, is met by all three bodies (0° apart, on a scratch copy with the precondition put aside). The configuration is the reference author's to re-set; a row of Task 4's table |

**Held out** (§7; left out of hand-off runs until (b)'s commit, read once in the head run): `tests/validation/falcon9-webcast.test.ts`, `tests/validation/timelines.test.ts` (P, T: the recorded disagreements; Electron's fairing callout re-set after the head run).

**Heavy and fleet suites** (the head run only; the six-DOF hash file once, by the orchestrating session, at the end of Task 3): `tests/heavy/sixdof-fingerprint.test.ts` (P, T, M: the 21 six-DOF hashes), `tests/heavy/flex-golden.test.ts` (P, T: three), `tests/heavy/mercury-redstone.test.ts` (P), `tests/heavy/history-sixdof.test.ts` (P), and, held out, `tests/heavy/validation-falcon9.test.ts`, `tests/heavy/validation-timelines.test.ts` (P, T).

**Not expected to move**, though they fly or read the physics: every other default-suite file. Two kinds are watched at each hand-off: a test that times out before the speed work goes on the "slow" list, not the list above; and a test of the Orbit side not named here is a stop.

### Each group's prediction

As Task 3 gives them, with their measurement: (a) switch S and the table, micrometres; (b) switch W with `ba4572d`'s kick, the gate 21; (c) switch G with the terms beyond J2, the acceptance target 21 on the physical-apsides gate; (d) air §1, at most 69 m in perigee and 114 m in apogee; (e) switch V, read loosely; (f) the Orbit side's LTAN list; (g) none; (h) orbit 4h, re-derived; (i) none; (j) none; (k) pre-check C's LSHFUV, read loosely.

### The references, as reviewed

The check commits are `claude/s20-wl-checks` at **`be641c1c`** (the twelve of the table below and the three fix commits of Task 1's review, 2026-12-08); its `tests/` tree is `fa23a4c8`, its `tests/fixtures/astro/wl/` tree `d6fbce99`. Every fixture was regenerated by its own generator at the review (the eight Python generators under the pinned `requirements.txt`, DE421 SHA-256 `a20a7139da04cbc462454634918e9a9ca69127044e2cc9d4f9c16e238d2deedc`; the three Node recorders at the base) and matched byte for byte, the numpy version string aside, which the fix commit corrected. SHA-256 at `be641c1c`:

| File | Bytes | SHA-256 |
|---|---|---|
| `closure-states.json` | 5,706 | `00ba8b578773b53c178ff71f2a5b353c780521fbbda83a89d3b566a5ce9abd25` |
| `coast-start.json` | 961 | `5237d31cde55ddc2b567588cfaf91eb798a7f9a396d7b14bcac4d31ecdc82740` |
| `coast.json` | 1,750 | `0c8dedd25b0ad5430ab68f4b0ab5a5429fe97de0ffa810752d0308690d8b226e` |
| `engines.json` | 10,654 | `33882758974e9e80ae0646a995298b67156e523a25be2f70fea185fdf48ceb85` |
| `legacy-field.ts` | 4,622 | `0e058b5d762db5b6989e2cbf82258a6ccf2ed7bb31b2804c65b19f130cf5fd58` |
| `make_closure.py` | 3,117 | `3a665efe783c35e4231231e5eee1853a10be4df2ca24fd74088eadfb9e0d086a` |
| `make_coast.py` | 6,838 | `33ffb9b67c8b5a0617dbb67047b5ac345015aedf63524a89f716c7478464eef1` |
| `make_nozzle.py` | 13,537 | `e078186e665311e841b16dcf8075966db3ddab47963302a2661c5c2c0ea150bc` |
| `make_pads.py` | 3,014 | `a8179f6c2a50cc7ac05a076d0eb53948b3fabe8523abb9ae25321c5f9cf4a309` |
| `make_samples.py` | 8,401 | `d2dcfd17c17a22ed0c9f45e8f92fa8885de94f861442ef3c7619f83db258f42f` |
| `make_sun.py` | 5,147 | `68fade19471bf01c704ee8a7ae694501c0502470ee1793030036ef2ad4d44e48` |
| `make_turn.py` | 4,201 | `ad7006f4c19736913d5def1f3f3aade8808b69abdeca398501a2b48448cf5922` |
| `make_vertical.py` | 3,490 | `1be7f349b9df02c53fe2a4d1545d4b6056bc2c64b3d7dbdd42507d6ac61176de` |
| `nozzle.json` | 40,361 | `227d5a964286b8e3fe9d579e8fd244c00a024596bdb158b3dbfecf2ca4bdd656` |
| `pads.json` | 5,231 | `71d151670279f174b35d9332949b94d485af19c35e0c7ca788d9af33c810347f` |
| `record_coast.test.ts.txt` | 2,919 | `0e6d665c732a196d722f54b031f69d41a2802cedaf6cdcfc7d4ba257b52d331c` |
| `record_engines.test.ts.txt` | 1,688 | `0594e626b1af5755b35029a1169da7d5287faf02858d16e805a213532ddfdd1c` |
| `record_vertical.test.ts.txt` | 6,555 | `0d05155c092e3d8a4ec9bfece1cb1ca5f19af6ee3ee5601c445522511d8183c5` |
| `samples.json` | 520,239 | `f69d68c169cf979274f86323e773c91cb83bf05e9c96f726db610e7d5a30b9d7` |
| `sun.json` | 535,734 | `8ae65424a152292c522546bdc3153e6d9674fd53ec73e6661eb2f69541fe011c` |
| `turn.json` | 16,085 | `963074e423c2917af93fbf77de9763e09edd538019f66976a4edc4cb195ae6a8` |
| `vertical-states.json` | 106,957 | `363650c2f583cfd21d607260eb5abfd5edd4c2294e867c3f0f0469566abe0130` |
| `vertical.json` | 17,780 | `89b3ae2ef7561774ea34e0f29200bb670be4afd27ce5519f4659eb6b95a60815` |

The frozen copies under `tests/fixtures/astro/wl/legacy/` equal the base's functions they copy (64 declarations, compared at the review).

### The bounds as committed

The bounds are the plan's case table as amended at `a3adb45` (Task 1's review), written in the check commits at `be641c1c` and nowhere else; that commit pins every byte of them. No bound is changed after an implementation run; a bound found ill-posed stops the task and comes to the orchestrating session with its measurement (global constraints).

### Must not move (§1.3), with its files

SHA-256 at the base `ef375870`. A changed byte of a pinned reference, or a failing assertion of a listed test outside the expected-to-move list, stops the group until its cause is found.

| File | What it holds | SHA-256 at the base |
|---|---|---|
| `tests/eo-phy-6/ref/propagator.json` | the propagator's cases (PA-P rows 1 to 19) | `bf393cc56e144f0eb11a23db393cdcd0aac0f30983d4179b2e8a760344dc9f6f` |
| `tests/eo-phy-6/ref/msis.json` | NRLMSISE-00, moved byte for byte | `f70f007b82cb67dfc5e666a18290f06875e8722fbda8671fb815996a420a6610` |
| `tests/fixtures/astro/propagate/lifetimes.json` | held within 0.02 % plus a noise floor by `tests/astro-propagate-mean.test.ts` | `026ad7650e597912a6f46474b422c4179f9118e2d3a4ea4e6b90570984a0cf75` |
| `tests/fixtures/astro/propagate/nature.json` | bit for bit, `tests/astro-propagate-nature.test.ts:200-240` | `6ec3d738f69801c4deb04b86b0416f86b15685be6a16fc24e96865cbe15d6408` |
| `tests/sgp4.test.ts` | SGP4 | `8423828e855828e8e955b12cd762bda2efd9c24fe5dddf46cdf6fd7f05df3d54` |
| `tests/passes.test.ts` | passes | `f2ec608fe557202b1c73c8b6a14525b412a50b0816757359f9b8259093937ec1` |
| `tests/overflights.test.ts` | overflights | `685dd5c6fd7b8d0b55c7388265bb89b644fc6273e048babe69290308051c6656` |
| `tests/power.test.ts` | power | `0b5fad0982083c313fda9d0e9d5d7bc8b7e7bbf9ed886f1ba27ce4e5c42b2665` |
| `tests/d07-coverage.test.ts` | coverage | `7aef3b9370a222a2df9480a9e34d71f9e1b1b685deb3753fc3e32e680555c76a` |
| `tests/kepler.test.ts` | `kepler` | `ac9ac1af1b966e60849af84be74918e9d500c7f33d23112e8374f13080c2f22c` |
| `tests/maneuvers.test.ts` | `maneuvers` | `39635f389bb230b19d1d78c2e22a24ef3d620cd0a144024face8d90a737f8263` |
| `tests/eclipse.test.ts` | 18 of its cases; `:140`, `:296` and `:209-223` are on the expected-to-move list | `aa278f5b273f18732af5eafde4091bc9888334eedad3760305e33d520866dc47` |
| `tests/fixtures/recheck/scenario.orbitlab-lesson.json` | THEOS-2's design inputs (the LTAN, heights, the satellite); its derived node is a row of (f)'s list | `feeade4e809a07fb241d41db656e76f0bed9c2f4183144faa9e96542fc63cd0d` |
| `src/data/ephemeris-1969.ts` | the DE441 table of the Apollo week | `15bd651e12f64046c022dcb5d53d4345d8f3a9bfec029cab1b560e18f43490af` |

The base's own reference tests, `tests/astro-*.test.ts` (16 files at the base), keep every assertion; where one imports a module W-L deletes it was pointed at a frozen copy in check commit 0, its import line only (the review compared them). The Orbit figures of orbit 4h that read the LTAN are listed by Task 3 (f) before anything changes there.

### The held-out set, with the base commit's figures

Left out of hand-off runs until (b)'s commit; read once in the head run; nothing fitted to them. The base's figures are the disagreement lists the files hold at `ef375870`, which run 47344839300 (heavy and fleet) and the base's CI (75 checks green on `ef375870`) pass:

- point mass, Falcon 9 webcasts: `crs16` [T+100/speed, ses1/time], `ssoA` [maxQ/time, T+100/speed, T+140/speed, meco/speed], `iridium8` [maxQ/time, T+140/speed], `bangabandhu1` [maxQ/time, T+100/altitude, T+140/altitude, meco/speed, seco1/altitude], `gps3sv01` [maxQ/time, T+60/speed, seco1/altitude];
- point mass, timelines: twelve flights, as `tests/validation/timelines.test.ts:13-33` (Electron 2, Atlas 1, PSLV-XL 11, H3 5, H-IIA 2, Vega 3, Proton 1, Falcon Heavy 7 rows; Soyuz MS-25, Progress MS-19, Ariane 64 and Angara-A5 none);
- six-DOF, as `tests/heavy/validation-falcon9.test.ts:20-28` and `tests/heavy/validation-timelines.test.ts:14-32`.

| File | SHA-256 at the base |
|---|---|
| `tests/validation/falcon9-webcast.test.ts` | `64e5cd4b053c9c29a812d4e9bc465964a51d7e50965055ad8fdde05bfa88309e` |
| `tests/validation/timelines.test.ts` | `86b5e10df7e908e0f691525c798262e0ccc05f3f48b55356ccc4994cd2e1598b` |
| `tests/heavy/validation-falcon9.test.ts` | `d254f2d723bcda424edc40aa68eb31c393e8974d41ad959c44f0052d2a425067` |
| `tests/heavy/validation-timelines.test.ts` | `ee0cd2649a020be8f78ccd1465a2e3b016bb4e89ab42682f5db65f137cea9660` |
| `tests/validation/reference-data.ts` | `a8cf62d4159339876d34d3456928560f0019b58cf41d763bb3c092c0d2955473` |
| `tests/validation/compare.ts` | `0eb5b2ecaec35bb0a55bd587230d27ebbae5875602b537d739345202f0b1e4b8` |
| `tests/validation/flight-harness.ts` | `722990a9c868d85a4a241f75be8a6088ccbacf664c1d8394c70e3cc14c2d1345` |

The pre-registration is complete; it is committed before any implementation run.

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

**The fix round and the re-review.** A reference-author seat that saw no implementation wrote three commits, each to travel with the check commit it names: `2e233cd` with check commit 0 (the six fixtures regenerated; only the numpy version changed), `b5e77ed` with "Task 2" (the air at its two boundaries: states at exactly 86 km and 1,000 km found through `earth.height`, the doubles either side and 1 mm either side; at least one exact state is required per boundary), `be641c1` with (a) (the setup lists of the five configs and the fixture builder; `tests/astro-wl-data-setup.test.ts`, which imports no `flight-data.ts`; the stored record through `validProgress`, `saveProgress` and `loadProgress`, and eleven malformed `data` refused). Typecheck at `2a836181` 263 errors (the hand-over's count), at `be641c1` 268, the five new ones members (a) adds. A middle-tier re-reviewer found findings 1, 2, 3 and 5 addressed, no breakage, and **Task 1 passes**. Its two minor notes: the reach case reads each config's own literal `setupFiles`, so a list put in a shared constant or inherited through `mergeConfig` fails it (ruled: the implementer writes the list literally in each config, as the case reads it); the stored-format cases were run against the base's loaders in a copy, since their file cannot import at the base.

## Task 2: the modules

On the local branch `wl-task2` (from `claude/s20-wl` at `a6ac6230`), six code commits, one per item, written against the "Task 2" check commit and its fix, which the orchestrating session then cherry-picked onto the branch after the last code commit: `b351939a` and `7813513d` (cherry-picked from `b88ed5a6` and `b5e77ed0`). Typecheck and build pass at each commit with the seven check files set aside. Nothing the flight calls imports a new module: the point-mass fleet fingerprint passes unchanged.

### What each item built

1. **Constants and helpers** (M-PHYSICS-015; values unchanged, 6.ก). `G0` of `physics/atmosphere.ts` is an import (`R_EARTH_USSA` stays); `R_MEAN` of `orbit/sensors.ts` and `orbit/overflights.ts` is `R_EARTH_MEAN`; `orbit/applications.ts`'s `WGS84` is `{ a: WGS84_A, f: WGS84_F }` of the base; `TWO_PI` is defined once, in `physics/constants.ts`, for its six definitions (`src/astro/base/ltan.ts`, item 4, keeps its own `D2PI` and `wrap2pi`, as the base's other `src/astro` files keep theirs: `src/astro` may not import `physics/constants`, `tests/architecture.test.ts`); the six clamps of one form are one `clamp` in `physics/vec3.ts`; `frame.ts`'s `lerpVec` is `vec3.lerp`; the three windless air velocities are one `stillAirVelocity` in `physics/orbital.ts`; the bench diagrams' `DEG` (`ui/build/satellite-diagrams-svg.ts:13`, which is 180/π) is the constants' `RAD`. `clamp01` of `design/satellite-diagrams.ts` got its test first, `tests/satellite-diagrams-clamp.test.ts` (a new file beside `tests/satellite-diagrams.test.ts`): through `eclipseDiagram` it gives +0 for −0, 0 below 0, 1 above 1 and NaN for NaN, bit for bit. It is **not merged**: the only other `clamp01`, `render/noise.ts:96`, gives −0 for −0, and `design/` may not import `render/`, so a merge would change one of the two; the test holds the difference. The constants guard's counts fell (sensors, overflights, atmosphere and applications: 1 to 0).
2. **The fast field**, in place in `astro/base/gravity.ts`: the recursion's two work arrays kept (grown to the largest degree asked; each call writes what it reads, `w[0]` included), and the recursion's and the sum's square roots and quotients tabled once per field (a `WeakMap` on the field object), each the expression the routine formed in place. `fieldPotential` runs the same recursion. `egm2008-20.ts` and the field object are unchanged; `gravity.ts` imports nothing new.
3. **NRLMSISE-00 into the base.** `msis.ts`, `msis-data.ts` and `activity.ts` moved from `astro/propagate/` to `astro/base/` byte for byte (the SHA-256 of each equal at both paths across the commit); the old paths are one-line `export * from '../base/…'`; `msisInputEarthFixed` moved, with its two constants, into the new `astro/base/air.ts`; `density.ts` imports from the base and re-exports it; `astro/propagate/index.ts` is unchanged. The change map's `astro-propagate` rule gains exactly `activity.ts`, `air.ts`, `msis-data.ts` and `msis.ts`.
4. **The Sun of date and LTAN**, `astro/base/ltan.ts`: `sunOfDate`, `raanForLtan`, `ltanOfRaan` and `sunTrack` as the interface says; the cheap route's grid counts whole UTC hours from 1970-01-01T00:00Z. Its speed is measured in Task 3 (h).
5. **The flight's Earth**, `physics/flight-earth.ts`: `FlightEarth` as a class, its methods on the prototype and its own fields plain data; the turn formed with frames.ts's `ir`, `rz`, `polarMotion` and `matMul` as `framesAt` forms `temeToItrf`, kept for the last distinct t with its transpose; `padPosition`, `padPlaneLatitude`, `TABLE_DATA`, `defaultEarthData`, `setDefaultEarthData`. Its data, `physics/flight-data.ts`: `FLIGHT_DATA`, registered on import. `measuredActivity`, `meanCycle`, `kpToAp`, `dailyAp`, the cycle constants and their types moved unchanged into the loader-free `orbit/solar-series.ts`, which `solar-activity.ts` re-exports (it keeps `loadSolarDaily`); `eop-table.ts` gained `EOP_AS_OF`; `frames.ts` exports `ir` and `rz`, unchanged. The setup lists: `src/physics/flight-data.ts` written literally in the `test.setupFiles` of `vite.config.ts` (after `src/i18n/all.ts`), `vitest.heavy.config.ts`, `vitest.sixdof-fleet.config.ts`, `scripts/validation-vitest.config.ts` and `scripts/audit-stage1/vitest.config.ts`, and imported by `tests/recheck-fixture-build.ts`. D-64 hashes the heavy and fleet configs, so the branch's D-64 hash moves with this commit; no flight value does.
6. **The nozzle module and data**, ported from the ledger (`5d942b45:src/physics/nozzle.ts` and `:src/data/nozzles.ts`, as `11b0cbbc` left them), with two changes: Raptor 2's record gains the FAA's exit diameter (2 × 25.718 in; 11.ก) with its source in `NOZZLE_SOURCES` (its note rewritten: the law flies F_vac − p₀·A_e at sea level, 2,364 kN against the pair's 2,300 kN), and a ground-lit engine whose record gives an exit diameter takes its exit area from it (only Raptor 2 does), as `engineExitArea` says; the module comments say so. A vacuum-only engine without a diameter keeps the parked rule (its area ratio and chamber pressure). Nothing calls it yet (Task 3 (g)).

### Item 1's grep lists, made before the change (at `a6ac6230`)

- `TWO_PI` and its kin: `orbit/kepler.ts:23`, `orbit/maneuvers.ts:25`, `orbit/sgp4.ts:39` (`2 * PI`, `PI = Math.PI`), `orbit/screening-filter.ts:134`, `physics/orbital.ts:36`, `physics/reference-frames.ts:89` (merged); `astro/propagate/short-period.ts:48`, and ERFA's `D2PI` literal in `astro/base/frames.ts:52` and `astro/base/sun-moon.ts:35` (not merged: `src/astro` may not import `src/physics`, `tests/architecture.test.ts`).
- Clamps of the form `Math.max(lo, Math.min(hi, x))`: `physics/sim/rendezvous.ts:70`, `physics/sim/tli-guidance.ts:44`, `physics/rigid/debris-runtime.ts:105`, `physics/rigid/actuators.ts:36`, `physics/rigid/surfaces.ts:56`, `physics/rigid/escape.ts:348` (merged). Not merged: `orbit/playground-model.ts:73` (lo > hi behaves differently), `ui/hudlayout.ts:155` (a ternary form), `ui/home-logic.ts:38` (a local [0, 1] clamp), `physics/rigid/mass.ts:105` (`fraction`, a fixed-bounds [0, 1] clamp of the same form, like home-logic's: not a clamp of `lo` and `hi`), `physics/reference-frames.ts:92` (`clamp1`, fixed bounds), `design/satellite-diagrams.ts:33` and `render/noise.ts:96` (`clamp01`, above).
- `lerpVec`: `physics/frame.ts:597` only (the same expression as `vec3.lerp`; merged).
- Windless air-speed helpers of one form, `sub(v, cross(Ω ẑ, r))`: `physics/sim/return-guidance.ts:157`, `physics/sim/apollo-entry.ts:59` (exported, read by `sim/apollo.ts`), `physics/sim/ship-descent.ts:251` (merged). Not merged: the wind variants (`sim/fall.ts:21`, `RigidRuntime.airVelocity` at `rigid/runtime.ts:228`, `EscapeFlight.airVelocity` at `rigid/escape.ts:1035`); the inline expressions of the same arithmetic in `simulation.ts`, `sim/forces.ts`, `sim/debris.ts` and `sim/return-guidance.ts` are not helpers and stay.
- Seen and left, not in the item's list: `orbit/sensors.ts:30`'s own `DEG = Math.PI / 180`, the same double as the constants' `DEG`.

### What was measured, per case

| Case | Bound | Measured |
|---|---|---|
| the fast field | bit for bit | 800,000 of 800,000 components equal |
| the field against PF-13 | PF-13's | passes unchanged (`tests/astro-gravity.test.ts`) |
| the Earth-fixed turn | bit for bit with `framesAt`; 1e-14 per element against ERFA | passes, both |
| the table | bit for bit | passes |
| pads | 1e-6 m; the plane's latitude bit for bit | passes |
| the vertical (i) | 1e-11 rad | passes |
| NRLMSISE-00 moved | the three files unchanged; `ref/msis.json` unmoved | pass; the three moved files byte-identical |
| the air | bit for bit; the two boundaries | passes (20,000 of 20,000; both bands; both boundaries) |
| the indices | bit for bit | passes |
| the Sun of date | 0.0022°; 1e-10 rad and 3e-7 rad; bit for bit | 0.0021333°; 7.27e-12 rad away from the leap seconds, 1.82e-7 rad beside them; `earth.sun` equal |
| one LTAN (i), (ii) | 1e-9 h; 0.0022°/cos δ | 7.1e-15 h; 0.0020647° |
| the nozzle law | 1e-4 relative; Raptor 2 5e-5 m² and 10 N | 3.52e-5 at worst; 1.3405768 m²; 2,364,166.0587 N (0.0013 N off) |
| non-finite input (but for `propagateCoast`) | NaN, no throw | passes |
| constants | at most the allowlist | passes |

### The deliberate breaks

Each made once on the working tree, its case run, then undone (`git diff` clean of it before going on):

| Case | Break | What went red |
|---|---|---|
| the fast field | `α` at (3, 1) one ulp up in the field's table | the fast field: 705 of 800,000 components differ |
| the Earth-fixed turn | the pole left out | the turn; also the vertical (i) and two air cases |
| the table | the day's value held, not interpolated | the table; also the turn, the vertical (i) and an air case |
| pads | the catalogue latitude taken as geocentric | pads |
| the vertical | the radial in place of the normal (the guidance's breaks belong to (e)) | the vertical (i) |
| NRLMSISE-00 moved | one coefficient of `msis-data.ts` (`pt[1]`, 0.0162228 to 0.0162229) | `tests/eo-phy-6/msis-order.test.ts` (2 tests) and `tests/eo-phy-6/propagator.test.ts` (7); `tests/msis.test.ts`, `tests/activity.test.ts` and `tests/astro-msis-moved.test.ts` stayed green (their tolerances; the move case checks identity, not values) |
| the air | the height on the sphere; NRLMSISE-00 below 86 km | all three air cases; the band and boundary cases |
| the indices | `FLIGHT_DATA` built with the forecast left out (`null`) | the indices (i) and (ii) |
| the Sun of date | the true equinox in place of TEME; the mean Sun; the cheap route linear between hours | the Sun of date's first case (each of the first two); its cheap-route case |
| one LTAN | `raanForLtan` on the mean Sun | one LTAN (i) and (ii) |
| the nozzle law | today's linear law; hydrolox engines on kerolox's γ | both cases; the catalogue case |
| non-finite input | `indices` without its guard; `eop` by the date comparison only | the flight's Earth, with both data |
| constants | `6371e3` written as a literal in `src/orbit/sensors.ts` | **nothing** (the finding below); the same literal in `src/orbit/passes.ts` turns the guard red |

**A finding, the constants guard:** its allowlist holds the base commit's counts, so a file whose count item 1 lowered may gain its literal back unseen. After item 1, `orbit/sensors.ts`, `orbit/overflights.ts`, `physics/atmosphere.ts` and `orbit/applications.ts` each hold 0 literals against an allowance of 1, and a new `6371e3` in `sensors.ts` passes the guard. The check was not changed; lowering those four entries (or removing them) is the reference author's.

### The runs

At the last commit, once each:
- `npm run typecheck` (the seven check files set aside, as at every commit): 0 errors; with them in place, 0 as well.
- The seven check files of Task 2: 7 files, 27 tests passed (the fast field 1, NRLMSISE-00 moved 3, the Sun of date 3, the flight's Earth 12, one LTAN 2, non-finite input 4, the nozzle law 2).
- `node scripts/verification/select-checks.mjs ef375870..HEAD`: 119 changed paths, the **full set** (`physics-shared`; `scripts/audit-stage1/vitest.config.ts` also falls to the fallback rule): 4 commands, 408 unit files, 61 browser journeys, 34 heavy and 6 fleet files.
- Of those, the unit files that are not the whole default suite: `tests/architecture.test.ts`, `tests/msis.test.ts`, `tests/activity.test.ts`, `tests/propagator.test.ts`, `tests/astro-propagate-*.test.ts`, `tests/eo-phy-6/*.test.ts`, `tests/astro-*.test.ts` (the seven checks among them), `tests/i18n-worker-path.test.ts`, `tests/d01-fleet-fingerprint.test.ts` and `tests/satellite-diagrams-clamp.test.ts`: 34 files, 318 tests passed. The fleet fingerprint, the witness that nothing flown moved, passes. `node --test tests/verification/*.test.mjs`: 127 of 127.
- `npm run build`: passes. `npm run budget`: ok.

### Not run, not checked

- `npm test` (the whole default suite), anything under `tests/heavy/`, the fleet suites and the browser journeys: not run, as the brief says (the orchestrating session's gate).
- The six-DOF fingerprint and the other flight pins but the point-mass fleet fingerprint: not run; nothing they fly reads a changed value, but that is by reading, not by a run.
- The fast field's and the cheap Sun's speed: not measured (Task 3).
- `clamp01`: left unmerged, with its test (item 1); a reviewer may rule otherwise.
- The D-64 hash after item 5: not recomputed.

### Task 2's independent review and its fix round (2026-12-08 and 2026-12-09)

A reviewer read `a6ac6230..94d502a2` with the branch's check commits `b351939a` and `7813513d`, and R4.1, at `7813513d`. **Verdict: passes after fixes**; no critical finding. Its findings 1, 2 and 4 are on the checks (the constants guard's four entries; no Task 2 case reaches `earth.gravity`'s turn back; no case flies a `null` table or the default data) and go to a reference-author seat. The implementer's fix commit carries the rest:
- *Finding 3:* `turn(t)` returns the kept matrix, not a copy (the flight turns at every force evaluation). Ruled: shared and read-only, said at `FlightEarth.turn` and at the method ("callers never write into it").
- *Finding 5:* `src/physics/nozzle.ts`'s header now says what is true at this commit: the law and data exist and `tests/astro-wl-nozzle.test.ts` holds them; the flight takes its thrust from them from Task 3 (g) on; the ledger's `tests/nozzle-law.test.ts` and `evt.nozzleSeparation` arrive with (g).
- *Findings 6 and 7:* item 1's clamp list names `physics/rigid/mass.ts:105`; "`TWO_PI` defined once" says why `ltan.ts` keeps its own.
- *Finding 8:* the check commits are cited by their branch hashes; the fragment says Task 2's code is in and under review.

### R4.1 (`700bbd90`, `88df9ad5`)

Reviewed with Task 2, as Task 0 item 2 asks (M-PHYSICS-041 = M-PLATFORM-070; text and comments only, `RIGID_DATA_REVISION` unchanged, no value changed). `88df9ad5` made `RIGID_DATA_ASSUMPTIONS` match the model (slosh and bending an option, off by default; internal flow named as omitted), restated the Vulcan comment's guidance (40° / 150 km / 3° kick, parking 250 km), and `700bbd90`'s test (`tests/rigid-data-assumptions.test.ts`) passes. What it left, finished in the fix round:
- (a) The header of `src/data/vehicles.ts` (the row's "audit missed #7"), read whole against the data. Two statements did not match and were corrected: "Eight vehicles carry a `fairing.sepTime`" is ten in the file, the eight of `VEHICLES` and `HISTORICAL_VEHICLES`' `r7sputnik` (314.5 s) and `vostokk` (156 s); Angara-A5's fairing goes nine seconds after its URM-2 (`urm2`) ignites, not "ten seconds into third-stage flight", which is Proton-M's (`p3`, 10 s). The rest matches the data: the fairing times named, the altitude floor on every fairing with a time, and the solid boosters' separation delays (GEM-63 5 s, GEM-63XL 6 s, SRB-3 6 s, Long March 5's strap-ons 3 s, SRB-A 8 s, P120C 2 s). H-IIA's 250 s is M-PHYSICS-040's and was not touched.
- (b) The Vulcan comment's parking figures: not re-measured. The comment now says they were measured at `50553703`, on the branch's earlier base (2026-10), and that W-L's flight changes move them.
- (c) `88df9ad5`'s subject still says it is unfinished and not reviewed: it is history and is not rewritten; this section records its review and what was finished.

Runs before the fix commit: `npm run typecheck` 0 errors; `tests/rigid-data-assumptions.test.ts`, `tests/astro-wl-nozzle.test.ts` and `tests/d01-fleet-fingerprint.test.ts` 3 files, 34 tests passed; the fleet hashes unchanged.

### The orchestrating session's gate (2026-12-09)

At `8b8e546d` (code unchanged at `0fab42bf`, which adds only the held-out set):

- **The held-out set** (`tests/fixtures/astro/evidence/wl-gate2/`): numpy's PCG64, seed 20261209, a sampler other than the fixtures' Halton sequences, with hard points by hand (the table's first instant and a millisecond either side, its last day and a second either side, days after it, the poles, the equator, 86 km and 1,000 km and a millimetre about each). 569 instants, 1,707 places, 305 pads, against ERFA (the turn, gd2gc, c2t06a) and DE421's geometric Sun, with `FLIGHT_DATA` and `TABLE_DATA`. Every quantity is inside the bound of the case table that covers it: the turn 2.2e-16 per element (bound 1e-14), the height 4.9e-9 m (1e-6 m), gravity's frame 6.8e-16 of |g| (3e-14, the turn's bound carried), the air bit for bit with `airDensity` at `tableEop` at every state, the Sun of date 0.00214° (0.0022°: 97 % of the bound, the base Sun's own model error, as the checks' 0.0021333° found), the pads 2.0e-9 m (1e-6 m).
- **Read line by line:** `flight-earth.ts`, `flight-data.ts`, `ltan.ts`, `air.ts`, the fast field's change to `gravity.ts` (each tabled expression is the one formed in place; a call reads only what it has written: n + 1 ≤ nMax, m + 1 ≤ mMax) and `nozzle.ts`. One finding: `engineThrustAt` gives 0 for a NaN level (the ledger's `!(level > 0)`), against the base's rule that a non-finite input gives NaN, and no non-finite case covers the nozzle law (§8, point 9 asks one for every new module). Nothing calls the law before (g); ruled: NaN for a non-finite `p` or `level`, its case written by the reference author in (g)'s check commit and the change made in (g), before the flight calls it (the interface amended).
- **Runs, once:** `npm test` (the change map selects the whole default suite for `src/physics/`): 408 files, 11,247 tests, all passed, the fleet fingerprints among them; 22 min 45 s on the cloud machine. Typecheck clean at the head; CI green on every head it completed.
- **The changed files** are all Task 2's (item 1's grep lists, the moves, the new modules, the setup configs, the change map), R4.1's finish (`src/data/vehicles.ts`, comments) and the checks; no AI model name in an added line.
- **Across the fix round** the only `src/` lines changed are comments (`git diff -U0 7813513d..8b8e546d -- src`, code lines: none), so every number the modules return is the one reviewed; the held-out set was read after the fix.
- **D-64:** `313de58d…` at `7813513d` (item 5's setup files change hashed configs); W-L's own head run is the run of the branch.

**Task 2 passes the gate.** Next: Task 3 (a), with a comment on #304 first saying what is red by design.


## Task 3 (a)

The Earth's angle with the table; the flight's data and its record. On the local branch `wl-a` (from `claude/s20-wl` at `0dddd5de`), one commit, written against the group's check commit (seven check files, applied to the working tree and not staged by the implementer: the four new `tests/astro-wl-*.test.ts` of (a) and the edits to `debris-impact-longitude.test.ts`, `recovery-return.test.ts` and `rigid-return.test.ts`).

### The sites changed

The angle is `earth.angle(t)` (UT1 and the pole in the turn) in place of `gmst0 + OMEGA_EARTH·t`, at:
- `simulation.ts`: the constructor forms `earth` and `dataRecord` (`:264-267`) before `planMission`, which takes the same `data`; the pad seed and the countdown state (`:289-296`, `theta0 = earth.angle(−10)`); `step`'s `s.theta` (`:852`); `stepPrelaunch` (`:882`); `siderealAngle()` (`:1607-1609`, `earth.angle(state.t)`; it was `gmst` of the Julian date, a second rate).
- `mission.ts`: `planMission` (`:1022-1042`: `gmst0 = earth.angle(0)`, the plan's node `earth.angle(T_PLANE)` in place of `gmst0 + OMEGA_EARTH·T_PLANE`) and `launchWindows` (`:1214-1240`: the site's angle and the candidate's from one `earth` counted from `from`; the rate `dtheta / OMEGA_EARTH` stays). Both gain `data: EarthData = defaultEarthData()` (on the page that is `TABLE_DATA`).
- `sim/return-guidance.ts:279-391`: `targetPosition`, `missEastNorth`, `boostbackCommand`, `divertAcceleration`, `landingDivert` and `distanceFromTarget` take `earth` in place of `gmst0`; `rigid/debris-runtime.ts:47` (`ReturnGuidanceOptions.earth` in place of `gmst0`) with its seven readers (`:319`, `:368`, `:435`, `:464`, `:536`, `:646`, `:730`).
- `sim/debris.ts`: `:173` (`env.theta`, which `sim/fall.ts:65` reads, so `fall.ts` itself is unchanged), `:233` (the return guidance's `earth`), `:339`, `:354-356`, `:407`, `:419`, `:532`, `:573`, `:588`, `:604`, `:608`.
- `sim/rigid-link.ts:61` (`earth.angle(0)`, the roll reference, bit for bit the plan's `gmst0`) and `:74`.
- `sim/apollo-entry.ts:86-110`, `:236` (`earthFixed`, `surfaceUnit`, `perigeeOfEntry`): a local `angleAt(jd)`, the angle of an Earth built at `jd` itself; Apollo's dates are before 2019, where the flight's orientation is zero and UT1 is UTC. The functions keep their `jd0` arguments: the plan's "an earth built for Apollo's own launch date" in their place is (c)'s change of signature.

Every rotation *rate* keeps `OMEGA_EARTH`, as the plan says: `sim/forces.ts:33`, `rigid/debris-runtime.ts:104`, `simulation.ts:916`, `:944`, `:1305`, `:1316`, `:1330`, `:1384`, `:1515`, `sim/abort.ts`, `sim/crew-descent.ts:205`, `frame.ts:919`, `sim/debris.ts`'s resting bodies and air velocities, `mission.ts`'s `dtheta / OMEGA_EARTH`.

**The grep** for other places that form the angle from the date or the rate (`gmst(`, `gmst0`, `theta +`, `OMEGA_EARTH *` with a time), none changed here, with where each belongs:
- `ui/map.ts:140`, `:181` (`plan.gmst0 + OMEGA_EARTH·dt` and `theta + OMEGA_EARTH·dt` on the Launch map's Kepler forecast): the display forecast, (c)'s (the site table's row).
- `render/trails.ts:223`, `:298`, `audio/launch-audio.ts:40`: display turns of a frame by the rate, (j).
- `replay/reference.ts:85` (`gmst(launchJd)`), `render/orbit-view.ts:443`, `ui/orbit/ground-track.ts:158`, `lessons/pack-sources/common.ts:85`: `gmst` of the sphere on the display or Orbit side, (h) and (j).
- `tests/rigid-event-boundary.test.ts:38` (`plan.gmst0 + OMEGA_EARTH·t` in the test's own mirror): the file is on the expected-to-move list (about 1.2e-5 and 1.6e-5 m against 1e-8 m; the rate).

**The record and the data's reach:**
- `LessonRecord.data` and `FlightRecordInput.data` (`lessons/progress.ts`); `flightRecord` keeps a copy; `ui/lessons/lesson-mode.ts:790` writes `sim.dataRecord`; `LessonFlight` picks `earth` and `dataRecord` (`lessons/types.ts`).
- `projects/validation.ts`: `validLessonRecord` accepts `data` only as a record of exactly the four keys, each a string or null (a record without it stays valid).
- `lessons/recheck.ts`: `RecordCheck.dataDiffers` (true when the record has `data` and it differs from the re-flight's `sim.dataRecord`; false for a record without), its three construction sites; `ui/lessons/check-view.ts` shows the note `recheck.dataDiffers` beside the build note. The CSV is unchanged.
- `session/protocol.ts` (`RecordingDelta.dataRecord`), `session/core.ts` (the first delta after `start` carries it), `session/mirror.ts` (the shell's `dataRecord`).
- Imported statically by the flying workers: `session/flight.worker.ts`, `lessons/recheck.worker.ts`, `physics/monte-carlo.worker.ts`, `physics/tune.worker.ts`, `ui/build/ratings.worker.ts`, `ui/build/readiness.worker.ts` (the reach check finds no other flying worker). Dynamically, before they fly: the `InlineSession` (`session/session.ts`'s `loadFlightData`; `main.ts`'s `preview` waits for it when the mode is `inline`, and `physicsFallback` loads it before it previews on the main thread), the inline re-check (`lessons/recheck-job.ts`) and the inline ratings (`ui/build/ratings-job.ts`); a load that fails flies the table's data and records it. The setup lists were written literally in each config by Task 2.
- **One file outside (a)'s list, forced by the plan's own type change:** `lessons/grader.ts` (`shownFlight` builds a `LessonFlight` by hand, and now carries `earth` and `dataRecord`). `src/lessons/types.ts` and `src/lessons/progress.ts`, `src/projects/validation.ts`, `src/lessons/recheck-job.ts`, `src/ui/build/ratings-job.ts`, `src/main.ts` and the six worker entries are the plan's named importers and record files.

### The probe, `0dddd5de` against the commit

`flights.test.ts.txt` on both, `WL_ROUNDS=1`, `fleet,placement,lessons,apollo`, each in a scratch worktree (the two ran at once on four cores: the times in the files are not a measurement). All 27 fleet rows, the 3 placement flights, the 10 lesson flights and Apollo 11 moved; no row is unmoved.
- **The prediction held.** Apsides, largest over the 40 flights (Apollo apart): 5.4e-6 m in a perigee (lesson P1), 6.1e-6 m in an apogee (`soyuz21b/gto/50`), micrometres; the node (`raan`) at most 3.3e-5° (lesson B2; 3.1e-5° over the fleet and the placement flights: the predicted 3.2e-5°); the inclination at most 7e-13°; Δv left 3.1e-9 m/s; max-Q 1.0e-7 Pa; a time of cut-off or insertion 8e-8 s; a debris height 8.5e-7 m, an impact longitude 2.3e-7°, an impact time 2.2e-10 s. The two sun-synchronous rows' window moved 7 ms (`launch` 13:50:01.615 to .622 and 17:08:30.817 to .825; UT1 in the window search), their target node 8.3e-8°.
- **Verdicts and debris:** every fleet row's `status`, harness verdict (`fails`, the gate: 21 of 27 accepted before and after) and target event, every debris piece's outcome and aliveness, unchanged. No break-up, no NaN. Every D01 hash moved (27 of 27), as in 4c (the recorded hashes are the expected-to-move list's first row). `tests/assessment-flights.test.ts` passes: no placement flight moved at its stored four figures.
- **Apollo 11** (not in (a)'s prediction; 4c's S row): the entry interface at +0.0116 s (4c's S: +0.006 s; twice is 0.012 s, the floor 0.01 s), the state at it 39.4 m from today's (K-OMEGA, 4c: 54 m for +0.011 s); the events' times to 0.067 s at the last ones. In the band, close to its edge; `tests/eo-phy-6/apollo11.test.ts` fails as listed.
- **Not comparable at (a):** the probe's `physPe` and `physAp` are null in the head's output. The probe asks the tree which signature `physicalApsides` has by testing whether `sim.earth` exists, which it now does; (c) changes the function, so the call it then makes fails and is caught as null. The osculating `pe` and `ap` above are what (a) is compared on.
- Output: `a/probe-e5edb178.json` and `a/probe-0dddd5de.json` in the scratchpad (`e5edb178` is the commit as first made; the report and the fragment were added to it afterwards, its code the commit's).

### The deliberate breaks

Each made once on the working tree, its case run, then undone (`git diff` clean of it):
- one angle, one rate: `s.theta = this.plan.gmst0 + OMEGA_EARTH * s.t` put back in `step` (`simulation.ts:852`): `astro-wl: one angle, one rate`, the flight's `state.theta` case red (3,707 differing instants).
- the data record: the record's `spaceWeatherAsOf` left out of `sim.dataRecord` (`null`): `astro-wl: the data record`, "a flight records the data it flew with" red.
- the data record: `dataDiffers: false` always (`recheck.ts`): "the re-check says when a record's data are not the re-flight's" red.

### The runs

- The seven check files of (a), on the commit with the checks: 7 files, 38 of 38 (angle 2, reach 4, record 7, setup 2, `debris-impact-longitude` 2, `recovery-return` 19, `rigid-return` 2).
- `npm run typecheck` in the checkout with the checks: 0 errors. At the commit alone, without the uncommitted checks: 13 errors, all in `tests/recovery-return.test.ts` and `tests/rigid-return.test.ts` (their calls still pass a number for the earth: the edits to those two files are in the group's check commit); with those three edited test files copied in, 0, and `npm run build` passes there.
- `tests/architecture.test.ts` 7 of 7, `tests/i18n-worker-path.test.ts` 16 of 16, the other `tests/i18n*.test.ts`: `i18n` 19, `i18n-counts` 7, `i18n-loader` 12, `i18n-thai-terms` 4 pass; **`i18n-resolved-snapshot` 0 of 4 fail**, by the new key alone (5,195 keys against 5,194; one new first segment, `recheck`). Its header says a change that adds a string re-records the fixture in the same pull request; the fixture is not the implementer's to edit, and the wording is the owner's to sign first. Not on the expected-to-move list: the orchestrating session rules.
- `node --test tests/verification/*.test.mjs`: 127 of 127 (the directory form `node --test tests/verification` fails to start on this Node, as before).
- Files touched, run as a check on the way: `session`, `recheck-core`, `recheck-design`, `progress-storage-recovery`, `mission`, `lessons-round2`, `lesson-grading-end`, `worker-language-boundary` pass; `recheck.test.ts` (one case: the fixture's flown values moved by 1.1e-10, and `dataDiffers` is a new field), `rigid-event-boundary.test.ts` (2) and `eo-phy-6/apollo11.test.ts`, `lesson-packs.test.ts` (one case each: the window's milliseconds in the pack text, the Apollo digest) fail, every one on the expected-to-move list.
- `npm run build` passes at the commit (checks in place); the built `index.html`'s start load holds no `flight-data` chunk and no `solar-daily` chunk (both are lazy). **`npm run budget` fails** (D-38, Task 4's step): `other chunks` +19.8 kB (the lazy `flight-data` chunk 16.5 kB; `solar-daily` 207 kB is in the data), `precache code` +18.9 kB over its ceiling of 11,312 kB, `th-*.js` at its ceiling by the new line; the figures are Task 4's table, and `budgets.json` is not the implementer's.

### Wording for the owner

The note `recheck.dataDiffers`, shown beside the build note of a record whose `data` are not the re-flight's (drafts, not signed):
- en: "The data this version flies with (Earth orientation and solar activity) are not the data this flight was flown with, so a difference may come from them."
- th: "ข้อมูลที่รุ่นนี้ใช้บิน (การหมุนของโลกและกัมมันตภาพของดวงอาทิตย์) ไม่ใช่ข้อมูลที่ใช้บินเที่ยวนี้ ความต่างที่พบจึงอาจมาจากข้อมูลเหล่านี้"
- ru: "Данные, с которыми летит эта версия (ориентация Земли и активность Солнца), не те, с которыми выполнен этот полёт, поэтому расхождение может быть из-за них."

### Not run, not checked

`npm test`, anything under `tests/heavy/`, the fleet suites, the browser journeys; the six-DOF flights (the probe's `sixdof` part was not asked for, and (a) changes nothing the six-DOF reads but the debris's return target); the page's inline fallback in a browser (`?physics=inline`, the lazy chunk's load and `preview`'s wait for it are read, built and not run); `physPe` and `physAp` of the probe at (a) (above); the D-64 hash.

### Group (a)'s hand-off (the orchestrating session, 2026-12-09)

On `claude/s20-wl` the code commit `fd0f4717` (the implementer's `9c397d10`) is followed by (a)'s check commits `9ea2f7e3` and `2c60a453` (cherry-picked from `86eb44b9` and `be641c1c`), pushed together.

- **The default suite once** (`npm test`, at `2c60a453`): 412 files, 7 failed, 405 passed; 11,262 tests, 40 failed; no time-out. CI's shards on the same head failed on the same seven files. Six are on the expected-to-move list: `d01-fleet-fingerprint`, `eo-phy-6/apollo11`, `lesson-packs`, `recheck`, `rigid-event-boundary`, `rigid-flex-golden`.
- **A failing file outside the list:** `tests/i18n-resolved-snapshot.test.ts` (4 tests). Cause found: (a)'s new key `recheck.dataDiffers` (the plan's own new note) makes 5,195 resolved keys against the snapshot's 5,194 and adds the segment `recheck`. Ruled: caused by the group's predicted change; it joins the expected-to-move list, its snapshot re-recorded with the wording the owner signs (Task 4).
- **The probe**, checked by the orchestrating session from the two outputs: all 27 fleet rows moved, as predicted; apsides at most 6.1e-6 m, the node at most 3.1e-5° (predicted 3.2e-5°), Δv left 3e-9 m/s; every acceptance result (21 of 27), event, cut-off verdict and the state of all 158 debris pieces unchanged; the two sun-synchronous launch windows 7 to 8 ms later; the placement and lesson flights by at most 3.1e-5 in any figure. Apollo 11's entry interface +0.0116 s (switch S measured +0.006 s; the band, twice it, is 0.012 s: inside, near its edge) and its state there about 55 m along the path. As predicted. The probe's physical apsides are null at (a), because it reads `sim.earth` to choose `physicalApsides`'s signature, which changes only in (c); the osculating apsides carry the comparison until then.
- **Typecheck and build:** clean at the head. At the code commit alone, 13 typecheck errors, all in `tests/recovery-return.test.ts` and `tests/rigid-return.test.ts`, which pass the old argument until (a)'s check commit edits them; at the check commit, 0. Ruled: where a check commit edits an existing test to a signature its group changes, neither commit typechecks alone (the code breaks the old call, the check calls what the code adds), so the pair, pushed together, is the unit, and typecheck and build hold at each push's head. The same holds for the later groups.
- **A file outside (a)'s list:** `src/lessons/grader.ts` (`shownFlight` builds a `LessonFlight` by hand, and the interface's `Pick` of `earth` and `dataRecord` forces it). Ruled: part of (a); the plan's file list is read as including it.
- **CI's `build` job is red** at the budget step (`other chunks` +19.8 kB, `precache code` +18.9 kB, `th-*.js` at its ceiling): red by design until the D-38 table is signed, as #304's comment says. It means **the browser journeys are skipped on every push** while the budget is red (`browser-smoke` needs `build`); taken to the owner.
- **The held-out files** (`tests/validation/falcon9-webcast.test.ts`, `timelines.test.ts`) ran in this hand-off run and in CI, which runs the whole default suite on every push, and passed; the plan's "left out of hand-off runs until (b)" cannot hold in CI. Nothing was adjusted against them; (a) adjusts nothing.
- **Wording for the owner:** the draft of `recheck.dataDiffers` in three languages is in the implementer's section above, unsigned; it goes to the owner with Task 4's wording list.

**Group (a) is as predicted.** Next: (b), whose implementer lists every height site with its class before any code.


## Task 3 (b)

Geodesy on WGS-84: pads, heights and air heights; the six-DOF's contact and the stack on the ellipsoid; Angara-A5's kick. On the local branch `wl-b` (from `claude/s20-wl` at `ce857823`), one commit, written against the group's check commit (ten check files, applied to the working tree and not staged by the implementer: the new `tests/astro-wl-contact.test.ts` and `tests/wgs84-sites.test.ts`, and the edits to `custom-vehicle-rigid`, `data-consistency`, `design-warnings`, `equations`, `range-safety`, `recovery-return`, `rigid-debris` and `vostok-descent`).

**The group stopped at its hand-off** on Task 3's stop conditions (below, "The probe"): the fleet's largest apsis change is outside switch W's band, and two cases of `design-warnings.test.ts`, a file the expected-to-move list holds for the hold-down call only, fail. Nothing was changed to meet them.

### The site list (phase 1) and the orchestrating session's rulings on it

The implementer's list (`b/SITES.md` in the scratchpad, made by grep before any code): every site in `src/` where the flight or its display forms a height or a distance from `R_EARTH` (or `|r| − R`, `R + h`), one row each, classed by the plan's rule: **117** heights of a point (class 1; 61 in (b)'s files), **35** orbit shapes (class 2), **10** ground distances (class 3), **26** unsure in four groups; about 19 sites of the drawn Earth's geometry and the `R_EARTH` that is not a height (J2 terms, gravity) named and not classed. The unsure rows:
1. the guidance's `altitude` and the cut-off checks (`simulation.ts:401`, `:1268`; `guidance.ts:361-464`; `sim/ascent.ts:112`, `:194`, `:217-219`, `:324`): one number feeding the air gates and comparisons with orbit shapes;
2. the pad's eastward speed `ω·R_EARTH·cos φ` (`mission.ts:996`, `:1158`; `orbital.ts:312`, `:329`; `ui/telemetry.ts:773`; `ui/equations-model.ts:128`; `sim/debris.ts:382`);
3. the hold-down weight (`design/warnings.ts:187-188` with `simulation.ts:897-898`);
4. Apollo's entry interface (`sim/apollo.ts:581`, `:1243`; `sim/apollo-entry.ts:186`, `:222`, `:240`).

**The orchestrating session's rulings on the site list** (2026-12-09), verbatim:

> General: **(b)'s prediction is switch W's measurement (`e5bb419e`, flights 4c). Where switch W decided a site, follow it; where it did not touch a site, the plan's rule decides; where neither does, keep today's form and list it.** Classes 1, 2 and 3 of SITES.md stand as listed.
>
> 1. **The guidance's `altitude`** (`simulation.ts:401`, `:1268`, `guidance.ts:361-464`, `ascent.ts:112`, `:194`, `:217-219`, `:324`): switch W's split. The comparisons with `insertionAltitude` and the periapsis keep the radius less `R_EARTH` (class 2); the air gates read a separate ellipsoidal `height` (class 1). `s.altitude` itself is the ellipsoidal height, as the plan's rule says.
> 2. **The pad's eastward speed** `ω·R_EARTH·cos φ`: a state's velocity is always `ω × r` of the position the flight flies (the WGS-84 pad, from `padPosition`), so a body at rest on the pad has the pad's own velocity. Check that it is formed so; where it is not, form it so. `equations-model.ts:128` (forced by the check) and `telemetry.ts:773` take the WGS-84 pad's distance from the axis, √(x² + y²) of `padPosition`. The planner's estimates (`mission.ts:996`, `:1158`, `orbital.ts:312`, `:329`) follow switch W; if W left them, they stay, and are listed. `debris.ts:382`: as the state's rule if it forms a state, else as W.
> 3. **The hold-down weight** (`design/warnings.ts:187-188`, `simulation.ts:897-898`): the replay weighs the stack as the flight of **this** commit does. In (b) that is μ/|r|² at the WGS-84 pad (`padPosition`), the same in both places; (c) moves both to `earth.gravity`. Not `effectiveGravityJ2`: that was switch W's flight, not this one.
> 4. **Apollo's entry interface** (`apollo.ts:581`, `:1243`, `apollo-entry.ts:186`, `:222`, `:240`): stays on the radius, as switch W kept it (Apollo's frame is a known call of the plan, "Known and left").
> 5. **How a height is computed:** `earth.height(t, r)` wherever an `earth` and the flight's own time reach; elsewhere the base's `geodeticFromEcef(r).h` with no turn (it differs only through the pole, up to about 2 cm), each such site listed in the report with the group that will give it `earth` ((c) for `forces.ts`, the coasts and the return predictor; (j) for the display).
> 6. **Files outside (b)'s list:** `guidance.ts`, `ascent.ts`, `burns.ts`, `nav/*`, `sim/rendezvous.ts`, the Apollo files and `equations-model.ts` are part of (b) for their height sites (the plan's "about 60 sites" includes them). The importers of `src/physics/geodesy.ts` (`crew-descent`, `module-entry`, `measured-wind`, `abort.ts`, and any other) are re-pointed at the base's geodesy (`src/astro/base/geodesy.ts`) in (b), the same functions, their arguments converted if the base's differ; `physics/geodesy.ts` is deleted when its last importer has switched, if that is in (b), else listed.
> 7. `orbit-prediction.ts:90` and `:142` take the rule of `:41` and `:61` (no turn until (c)); the 140 km switch at `rigid-link.ts:149` takes the rule of the other 140 km switches.
> 8. **The stack levelled on the ellipsoid normal** (`rigid-link.ts:59-75`, after `52a2521`) is (b)'s: the plan's (b) bullet names it ("the stack on the ellipsoid, after `52a2521`"), and the contact check needs it. (e) keeps the guidance's vertical.
> 9. **The ledger's commits:** port `ba4572d` (Angara-A5's kick 4 → 3.5, the value as it is: the adjustment, frozen at this commit), `a744ea7`, `102eca5` and `52a2521`, each read against main first. `a744ea7`'s `geodeticEnu` becomes the base's ellipsoid normal (`ellipsoidNormal`, or `earth.vertical` where the code works in TEME with an `earth`), never `physics/geodesy.ts`.
> 10. The tests' harness heights (`achievedElements`' 120 km floor and the like) are instruments: not touched.

**A conflict inside ruling 1, found at the hand-off.** `e5bb419e` (the parked commit) and flights 4c's switch W are not the same change: `e5bb419e` splits the guidance's number (radius for the insertion comparisons, `height` for the air gates); 4c's switch W (`tests/fixtures/astro/evidence/wl-flights/apply_seams.py`, `w()`) put every height of `simulation.ts` on the ellipsoid, the guidance's `altitude` and the cut-off checks included, with no split. The commit follows the ruling's explicit split (`e5bb419e`); the prediction's figures are 4c's. The probe below shows what each gives.

### The sites changed

Ground points (class 1): `orbital.ts` gains `groundPointEci(earth, t, lat, lon, h)` (`turn(t)ᵀ · ecefFromGeodetic`, the pole included, as the contact case needs the stack on the normal to 1e-11), `fromEarthFixed` and `toEarthFixed`; the pad at T−10 s and each prelaunch step (`simulation.ts:299`, `:888`), the roll reference's pad and the held pad (`sim/rigid-link.ts:62`, `:75`), the landing target (`sim/return-guidance.ts` `targetPosition`), the zone's and the ship's ground lookups (`sim/debris.ts:343`, `:355`) take it. `groundPositionEci` keeps the sphere and no `src` caller (a test, `rigid-event-boundary`, still imports it; Task 4's deletions). `eciToLatLon` returns the geodetic latitude and height (switch W's form), its longitude unchanged. The pad's fade direction is the WGS-84 pad's (`simulation.ts:303`, as W).

Heights of a point (class 1), `earth.height(t, r)` where an `earth` and the flight's time reach:
- `simulation.ts`: the step's air (`:932`, which also sets the 140 km Kepler switch `:1113`, max-Q, the drag top and the fairing), the navigation's `height` (`:407`), the tail-off back-pressures (`:625`, `:1274`), ground impact and the contact's gate (`:1283`), settling on the ground (`:1311-1325`, along the radius by the height, as W), the six-DOF and point-mass orbit re-entries and `stepOrbit`'s air (`:1384-1418`), `s.altitude` and `s.lat` (`updateDerived`, one `geodeticFromEcef` of the turned position, bit for bit `earth.height`; the C01 datum gate `escape.geodetic` retired with `sim/abort.ts`'s getter); `GuidanceInputs` gains `height` (W's split: `altitudeAGL`, the gravity turn's hand-over and blend, `explicitReady` read it; `altitude` and `checkAscent` keep the radius).
- `rigid/debris-runtime.ts`: `RigidDebrisOptions.earth` (required); `rigidContactMetrics(…, earth, t)`: the tilt, the rim side, the vertical speed on `earth.vertical`, the clearance `earth.height` less the ground (`52a2521`); the returning stage's heights and back-pressure (`:232`, `:261`, `:350`, `:391`, `:550`, `:710`); `sim/debris.ts` passes `sim.earth`.
- `sim/debris.ts`: the returning stage (`:423`, `:556`, at its own `t`), the entry ceiling (`:380`, W's form), the 140 km promotions (`:702`, `:839`) and every falling piece's sub-steps at their clock (`t0 + k·h`).
- `sim/rigid-link.ts:78`: the stack levelled on `earth.vertical(t, pad)` (ruling 8); `:149` follows `s.altitude`.
- `sim/ship-descent.ts`: the ship's clearance and its air (`aeroAcceleration` gains the stage time).
- `sim/ascent.ts`: range safety reads the height itself (W's form); `sim/burns.ts:115`, `sim/rendezvous.ts:125` the tail-off's back-pressure.
- `sim/apollo.ts`: the stack's re-entry (`:528`), the service module's air and break-up, the chutes, the splash and sea level (W's forms); the entry interface stays on the radius (ruling 4).
- `frame.ts`: a piece's plume pressure (`debrisPressure`, the simulation's `earth`).

The base's `geodeticFromEcef(r).h` with no turn (no `earth` reaches yet), with the group that gives it one: `sim/forces.ts` (the force closure's air, W's `< 1000 km` guard; (c)), `rigid/runtime.ts` wind, air and 140 km switch (`RigidRuntimeOptions.earth`, (c)), `rigid/escape.ts` `altitude()` and through it the bottom clearance, `freedAlt` and the retro-pack event (the ruling of Task 1's phase 2; (c)), `rigid/orbit-prediction.ts` ground test `:41`, `:61`, `:90`, `:142` (ruling 7; (c)), `sim/return-guidance.ts` `predictDescent` (`DescentModel.earth`, (c)), `nav/navigation.ts` star-tracker gate ((c)), `sim/fall.ts`, `sim/crew-descent.ts`, `sim/module-entry.ts`, `measured-wind.ts` (re-pointed from `physics/geodesy.ts`; the debris environment's `earth`, (c)), `sim/apollo-entry.ts` air and drogue prediction (Apollo's `earth`, (c)), `frame.ts` replay's 140 km switch (`AIRLESS_HEIGHT`; the page's frames, (j)), and the display: `replay/recorder.ts` (the falling band, 10 to 100 km above WGS-84), `render/launchpad.ts` (the drawn pad on WGS-84 turned by the frame's angle, and the tower's catch height; (j) adds the pole, about 11.8 m), `ui/map.ts:179`, `ui/telemetry.ts`, `ui/watch-logic.ts`, `render/datum.ts`, `main.ts` (re-pointed from `physics/geodesy.ts`; (j)).

The pad's plane: `mission.ts` reads `padPlaneLatitude(site)` at the four sites switch W changed (`corridorReach`, `launchDirection`, `planMission`, `launchWindows`); the inclination floor (`:223`, `:470`) keeps the geodetic latitude, as W. The pad's speed (ruling 2): every state on the pad takes `groundVelocityEci(r)` of the WGS-84 position (checked: the seed, `stepPrelaunch`, `holdRigidOnPad`, `settleOnSurface`); `equations-model.ts:128` and `telemetry.ts:773` take `ω·√(x² + y²)` of the WGS-84 pad; the planner's four (`mission.ts:996`, `:1158`, `orbital.ts:312`, `:329`) and `sim/debris.ts:382` (an estimate) stay, as W left them.

The ledger's commits, each read against the checkout first (none was on main): `ba4572d` (Angara-A5's point-mass kick 4° → 3.5°, the value as it is, its comment re-worded to say it is W-L's adjustment); `a744ea7` (`divertAcceleration`'s horizontal plane square to `earth.vertical(t, at)` in place of `normalize(r)`; `geodeticEnu` not ported); `102eca5` (`holdDownRelease(spec, payload, site)`, the weight μ/|r|² at the WGS-84 pad by the base's `ecefFromGeodetic`, ruling 3, not `effectiveGravityJ2`; the flight's `stepPrelaunch` already weighs μ/|r|² of its pad); `52a2521` (the contact and the stack; its guidance part, `plumb`, is (e)'s).

Classes 2 and 3 unchanged, as ruled: every apsis, target and insertion radius; `s.downrange`, the fade distances, Apollo's splash miss. `physics/geodesy.ts` has no `src` importer left and stays: `tests/vostok-render.test.ts` ((j)) and `tests/vostok-descent.test.ts` import it.

**Files outside (b)'s list and ruling 6's,** forced: `src/replay/recorder.ts` (`tests/falling-frames.test.ts`, not on the expected-to-move list, failed three cases, 2,245 m against 450 m: the recorder's falling band was 10 to 100 km above the sphere, 11 km above the air the pieces now fall through; on WGS-84 heights it passes 4 of 4), and the display importers of `physics/geodesy.ts` (`ui/telemetry.ts`, `ui/watch-logic.ts`, `render/datum.ts`, `main.ts`), by ruling 6's "any other".

**Left on the sphere for (j)**, the display's heights (class 1, the drawn sphere's): `main.ts:242`, `:2497`'s sphere branch, `:2775`, `:2803`, `:2812`; `ui/telemetry.ts:74`'s sphere branch; `audio/launch-audio.ts:69`; `render/vostok-debris.ts:188`; `render/recovery.ts:221-281`.

### The probe, `ce857823` against the commit

`flights.test.ts.txt` on both, `WL_ROUNDS=1`, `fleet,placement,lessons,apollo`, each in a scratch worktree, run at the same time (the times are not a measurement). Output: `b/probe-ce857823.json`, `b/probe-467bf5cc.json` in the scratchpad (`467bf5cc` is the commit as first made; the report and the fragment were added to it afterwards, its code the commit's).

- **The gate:** 21 of 27 before and after, every row's harness verdict unchanged. **`angaraa5/leo/25` flies to orbit with the kick** (as at `ce857823`; under 4c's W without the kick it broke up): max-Q 24,960 Pa (−918) at T+89.1 s, Δv left 3,575.5 m/s (−37.4). No NaN. All 27 hashes moved.
- **Apsides** (osculating, the 25 rows in orbit): median 0.18 km in perigee and 0.39 km in apogee (0.29 km over both; W 0.24 km, band 0.48 km); **largest 8.98 km, `protonm/gto/50`'s apogee (W 3.6 km on that row; band 7.2 km): outside.** Row by row against 4c's W (its table to 0.1 km): `atlasv551/leo/50` +3.00, +4.62 km (W −0.1, −0.0), `longmarch2d/leo/50` +1.69, +3.39 (W −9.4, +1.4), `soyuz21a`, `sputnik8k71ps`, `vostok8k72k` perigee −0.005, −0.23, +0.001 km (W −12.9, −11.3, −13.2), and ten more rows outside twice W's figure or 10 m (the table, `b/vsW.py`).
- **The measurement that explains most of it** (scratch, not committed): the commit with the guidance's `altitude` and the cut-off checks on the ellipsoid (4c's W, no split; `b/probe-varA.json`) gives the architecture rows' perigees of 4c's W (−12.9, −9.3, −11.3, −13.2 km), `protonm/leo/50` −45.2 (W −46.1), `vegac/sso/50` −1.34 (W −1.3), `atlasv551` +0.03 (W −0.0): the split of ruling 1 is the cause of those rows' departure from W. It does not bring `protonm/gto/50` into the band (−17.3 km; W −3.6; the row G moved by 90.7 km, a GTO apogee read at its cut-off), nor `soyuz21b/gto/50` (+6.4, W +3.3). The commit's other differences from 4c's W (the pad turned with the pole, 11.8 m; `padPlaneLatitude`, which 4c's W did not switch; the debris, the six-DOF debris and the navigation's heights) were not separated.
- **Nodes** (untargeted `leo` rows): median 2.4°, largest 10.9° (`electron/leo/50`; W −3.9°): the plane now starts from the pad's geocentric latitude (W did not switch it), and Mahia's 39.3° orbit is flown at its latitude, where the node is most sensitive. Inclinations within 2e-4°.
- **Verdicts and debris:** every fleet row's status and target event unchanged. Two debris differences: `angaraa5/leo/50` (excluded; it breaks up before and after) breaks up at T+224.6 s in place of T+179.4 s, its four URM-1 boosters separating first (T+202.7 s) and still falling at the break-up (the kick, which applies to every Angara-A5 row; 4c's W, without the kick, kept T+179 s); `soyuz21a/leo/50` (excluded): its four boosters now come down at T+491.4 to 492.4 s, before the flight ends at T+492.65 s, where at `ce857823` they were still falling at the end.
- **The placement and lesson flights:** every status and verdict as before; the placement `soyuz-iss` apogee −4.0 km (W −0.9) and lesson P2's perigee +1.36 km (W −0.3) outside twice W's figures; B1 ±0.7 km, A1 +6.2 km in apogee (W +20.9), P1 +1.3 km (W −6.5).
- **Apollo 11:** the entry interface +0.023 s against `ce857823` (W +0.058 s against today, which (a) already moved by +0.012 s); the events' keys unchanged.

**Stop.** By Task 3's preamble the group stops on a figure outside the band. The orchestrating session rules, with the measurements above, on (i) which switch W the prediction is (`e5bb419e`'s split or 4c's), and (ii) `protonm/gto/50`'s apogee, which neither reaches within the band.

### Two failing cases of `design-warnings.test.ts` (on the list for the hold-down call only)

Both pass at `ce857823` and fail at the commit (with the check):
- *`noLiftoff` is the flight's `evt.noLiftoff`:* `soyuz21a` at static T/W 1.00: the flight's logged release T/W 1.02 against the replay's 1.0075, 0.0125 apart against 0.01. Flight and replay weigh the same μ/|r|² at the WGS-84 pad (measured: the flight's logged T/W falls by one hundredth at the low end, 0.93 → 0.92 at 0.90, as the replay's 0.34 %). The flight logs its T/W a step after T+0 (the hold-down release a prelaunch step late, (k)'s defect H) and rounds it to 0.01; unrounded the two stood about 0.012 apart at `ce857823` too, and the 0.34 % heavier pad moves the rounded value across the bound. Not changed: the weight is ruled (ruling 3), and H is (k)'s.
- *`fixedThrustOverAccel` names exactly the stages the fleet flies over its limit:* Falcon Heavy's core peaks at 47.2 m/s² against 45 (the bound 45.9) in one 0.1 s step at T+161.7 s, where the side boosters tail off (throttle 0.542) while the core throttles up to 1; at `ce857823` the step grid there was 161.6 → 162.1 s and the peak 45.17 m/s² at T+215 s. The 0.1 s step lands on the boosters' tail-off because the trajectory moved by the pads; it is the step schedule's defect family of (k) (changes not landed, the strap-on throttle step).

Both are on the orchestrating session to rule (Task 3's stop conditions: a failing case outside what the list foreshadows).

### The deliberate breaks

Each made once on the working tree, its case run, then undone (`git diff` of the file back to the commit's):
- pads, the catalogue latitude taken as geocentric (`groundPointEci`, the flight's ground points): `wgs84-sites` "reads the site altitude as the height at the pad" red (Baikonur's latitude off by 0.192°).
- the contact, the clearance on the sphere (`rigidContactMetrics`: `|point| − 6,378,137 m`): `astro-wl: the contact` (i) red at all 20 sites (Baikonur −11,007.6 m, Plesetsk −16,924.9 m).
- the contact, the stack levelled on the radial (`holdRigidOnPad`: `normalize(pad)`): `astro-wl: the contact` (i) red.
- the air, the height on the sphere: in `earth.density` (the case's own subject), three cases of `astro-wl: the air` red; in the flight's step (`simulation.ts`, `alt = rm − R_EARTH`), three more of (b)'s check files' cases red beyond the five above (`equations`: the point mass's Newton and Δv book, the limiter's case; `custom-vehicle-rigid`: the new-id vehicle's flight).

### The runs

- (b)'s ten check files, with the commit: 10 files, 137 tests, **5 fail**: `recovery-return` "diverts towards the target" (`:128`, the target against the sphere's point, 18,549 m: on the expected-to-move list, "the landing target on the sphere"), `range-safety`'s two reported-heading cases (on the list, "the heading sweep"), and `design-warnings`' two cases above. The contact (i) and (ii) pass at all 20 sites; `wgs84-sites` 5 of 5.
- `npm run typecheck` with the checks: 0 errors. The commit alone, without the uncommitted checks: 23 errors, all in the three test files the check commit edits (`rigid-debris` 21, `custom-vehicle-rigid` 1, `design-warnings` 1: the new required `earth`, the contact's two new arguments, the replay's site). `npm run build` with the checks: passes.
- `tests/architecture.test.ts`, `tests/i18n-worker-path.test.ts`, `tests/astro-wl-constants.test.ts`: 27 of 27. `node --test tests/verification/*.test.mjs`: 127 of 127.
- Touched files, run as a check on the way: `abort-replay-arc`, `crew-descent`, `debris-impact-longitude`, `launch-abort`, `measured-wind`, `navigation`, `rigid-return`, `rigid-wind-guidance`, `ship-descent`, `telemetry-layout`, `vostok-render`, `vostok-replay`, `vostok-viewer`, `watch-logic` pass; `falling-frames` passes after the recorder's change; `d01-vehicles-identity` fails two cases (Angara-A5's kick: on the list).

### Not run, not checked

`npm test`, anything heavy or fleet, the six-DOF flights (the probe's `sixdof` part was not asked for); `npm run budget`; the browser; the D-64 hash; the six-DOF heights left on no-turn geodesy against `earth.height` (up to about 2 cm, by the ruling).

### Group (b)'s hand-off (the orchestrating session, 2026-12-09)

**The site list and the rulings on it** are in the implementer's section. On `claude/s20-wl` the code commit is `43a85903` (the implementer's `856b0ae7`), followed by (b)'s check commit `69cbee8c` (cherry-picked from `0fe55b59`), pushed together.

**The stop at the hand-off, and the measurement that explains it.** The implementer stopped on a figure outside the band (`protonm/gto/50`'s apogee 8.98 km against twice switch W's 3.6 km) and on two debris differences. It then measured, on scratch trees from `ce857823`, one change at a time (the fleet part of the probe, one round): (b)+(c) the pads alone, then with the air's height, cannot fly (every row hits the sphere's ground at T+0.2 s: the pad and the ground test move together); (d) the heights with the guidance's altitude split, without the four ledger commits; (e) the same unsplit; (f) the commit; (f-4°) the commit with the kick at its old value; (g) flights 4c's `w()` applied to `ce857823`. Rulings:
1. **`protonm/gto/50`:** in every tree that flies, W's own included, the flight drops today's 1,276 s parking burn, and the apogee then lands anywhere from −17.3 km to +4.6 km (W: −3.6 km; the commit: −9.0 km), with 20 m/s more Δv left; the row passes in every tree. The band, built on W's one draw, does not bound this row; the move comes with the pad on WGS-84, which (b) cannot avoid. Accepted; the row is read again in the head run.
2. **The guidance's altitude stays split** (the plan's rule: a comparison with a mission's target perigee or insertion altitude is a height of the orbit's shape, the radius less `R_EARTH`; `e5bb419e` splits it the same way). Split, the insertions keep their targets (Atlas V 500.19 × 501.84 km with a second, trimming burn; Long March 2D 199.6 km and Soyuz-2.1a 200.0 km perigees); unsplit, as flights 4c's W flew it, those perigees fall 9 to 13 km because an ellipsoidal height is compared with a target on the radius. W's figures for these rows measured a variant the plan's rule does not allow; Atlas V's +4.6 km and Long March 2D's +3.4 km are accepted.
3. **Soyuz-2.1a's boosters** land where and when they did (more than 250 km from the pad, ground 0 m under both rules); the flight now ends 0.79 s later (its cut-off at T+491.40 s against T+490.61 s), so they come down before its end where they were 102 to 181 m up. Not an outcome change.
4. **Angara-A5:** the pad alone brings `angaraa5/leo/50`'s break-up (an excluded row, broken up today) from T+179.4 s to T+160.2 s; the kick, `ba4572d`'s 3.5° as it is, moves it to T+224.6 s, after its boosters separate (four more debris pieces), and puts `angaraa5/leo/25` in orbit: the gate 21 of 27, the adjustment's aim. The kick is frozen at this commit.
5. **`design-warnings.test.ts`** (on the list): two cases fail, Soyuz-2.1a's release T/W (1.02 logged, 1.0075 replayed, 0.0125 against 0.01) and Falcon Heavy's core peak in one 0.1 s step (47.2 against 45.9). The implementer traces both to the step schedule's defects (the event logged a step late; one step in a tail-off), which are (k)'s. Ruled: both must pass at (k)'s hand-off, bounds unchanged; if not, that is a stop.

**The default suite once** (`npm test` at `69cbee8c`): 414 files, 22 failed, 392 passed; 11,270 tests, 65 failed; no time-out; 26 min 8 s. CI's three shards failed on the same 22 files. Nineteen are on the list. Three are not:
- `tests/validation/timelines.test.ts`: the held-out file, which the report lists as expected to move (P, T). It runs from (b) on, as the plan says; it is not read further until the head run, so that nothing is fitted to it.
- `tests/rendezvous-transfer-fallback.test.ts` (`:185`): the flown transfer's third burn, 41.8 → 42.1 m/s, a value of a flown flight that moves with the pad on WGS-84. Ruled: joins the list (Task 4's table).
- `tests/linear-loop.test.ts` (`:270`): the first bending mode's frequency in a three-second six-DOF lift-off against the linear model, 0.0507 against a bound of 0.05; the growth rate moved too (−0.20 against a bound of 0.3). Measured by the orchestrating session: at `ce857823` −0.00496 and −0.0248; at the head +0.0507 and −0.204; at the head with only the stack's levelling put back on the radial (one line of `sim/rigid-link.ts`), −0.00496 and −0.0247. The cause is (b)'s stack standing on the ellipsoid normal (`52a2521`, which the plan places in (b)) while the guidance's vertical stays radial until (e) and gravity central until (c): at lift-off the controller corrects about 0.17° at Cape Canaveral and excites the mode. Ruled: red by design from (b) to (e); it must pass at (e)'s hand-off with its bound unchanged, else a stop.

**CI's `build` job** is red at the budget step (`other chunks` +20.7 kB, `precache code` +20.0 kB; (b) adds about 1 kB), and the journeys are skipped, as at (a).

**Group (b) is accepted as explained.** Next: (c).



## Task 3 (c)

Gravity: the flight's field (`earth.gravity`, EGM2008 to degree and order 20) at every site the site table marks (c), every coast on `propagateCoast` without drag, the gates on the physical apsides in both flight models; `propagateKepler`'s `e >= 1` branch on `keplerUniversal`. On the local branch `wl-c` (from `claude/s20-wl` at `90304fd9`), one commit, written against the group's check commit `4a3e4372` (32 files, applied to the working tree and not staged by the implementer: the new `tests/astro-wl-closure.test.ts`, `astro-wl-coast.test.ts`, `astro-wl-kepler.test.ts`, and the edits to 29 existing files).

**The group stops at its hand-off** on Task 3's stop conditions (below, "Stop"): two flights change their outcome and nothing predicted it (Vostok-1's historical point-mass flight now ends off target; the excluded `angaraa5/leo/50` no longer breaks up), one booster's outcome at a flight's end changes, and one case of the check commit cannot pass for any implementation of the interface. The acceptance target holds: the 21 rows accepted today are accepted on the physical-apsides gate, the same 21. Nothing was changed to meet any of them.

### The sites changed, by the site table's rows

- *point-mass powered flight* (`sim/forces.ts:29`): `pointMassAcceleration(earth, …)` (the interface), the field and the air's height (`earth.height`) at each evaluation's own `t`; the density stays the table's at that height ((d) puts NRLMSISE-00 above 86 km; below 86 km it is `earth.density` itself). `useJ2` is gone; its seven callers pass `earth` (`simulation.ts:1169`, `:1407`, `sim/debris.ts:559`, `:831`, `sim/apollo.ts`'s two parking-orbit closures).
- *point-mass coast* (`simulation.ts:1116`, `:1163`): `propagateCoast(this.earth, …, s.t, dt)` above 140 km with the engines off, in place of `propagateKepler`; a coast that meets the ground in the step falls to the RK4 step. The aimed burns of the point mass count their delivered impulse as six-DOF's do (`:1172`, `73bf55e`).
- *`stepOrbit`* (`simulation.ts:1407`): the field; its drag stays on the table.
- *the EOM record's gravity* (`simulation.ts:1240`): the field the step flew, at its start, in both models and the held coast; the free coast's integrator label is `'coast'` (`eom.ts`, was `'kepler'`). The equations panel checks it against the field (`ui/equations-model.ts:177`: an Earth of `TABLE_DATA` at the launch's date, `frame.jd − frame.t/86400`; its J2 formula, which it writes out, is computed in the panel, `:160`), and the note `eq.note.centralGravity` is removed from the three dictionaries (no step flies the central field; `73bf55e`).
- *the hold-down weight* (ruling 3 of (b)): the flight's `stepPrelaunch` weighs `|earth.gravity|` at the pad (`simulation.ts:907`), and the Build's replay the field at the pad Earth-fixed, by the base's `fieldAcceleration` at `ecefFromGeodetic` of the site's latitude, longitude and altitude (`design/warnings.ts:196`; `holdDownRelease` reads the site's longitude too).
- *the planner's forecasts* (`sim/burns.ts:81`, `:115`, `:135`, `:157`, `:166`, `:301`, `:400`, `:409`, `:414`): `propagateCoast`, `nextApsis`, `physicalApsides`, `shootApsisVelocity`, `shootAltitude` with `sim.earth` and the state's flight time; `73bf55e`'s and `e028158`'s burns.ts parts (below).
- *debris in flight* (`sim/debris.ts:559`, `:831`): the field at the piece's own flight time (it was a central field from `rk4Step(0, …)`).
- *debris in orbit* (`sim/debris.ts:747`): `propagateCoast` from the piece's own start of the step; a coast that meets the ground goes to the drag path.
- *return guidance's model* (`sim/return-guidance.ts:170-171`, `:187`, `:253`): `DescentModel.earth` in place of `j2`, the field and the heights at the prediction's own time (`DescentState.t`); its drag stays on the table. `sim/debris.ts:320`, `:329` pass `sim.earth` in both models.
- *ship descent* (`sim/ship-descent.ts:434`): the field.
- *six-DOF* (`rigid/runtime.ts:575`, `:591`, `:237`, `:242`, `:483`): `RigidRuntimeOptions.earth` (required), the field at each evaluation's time on the runtime's clock (the flight's), the wind, air and 140 km gate on `earth.height`; its navigation gets the same `earth`. `Simulation` forms its `earth` first in the constructor so the runtime has it (`simulation.ts:221`; `rigidOptions` is `Omit<…, 'earth'>`).
- *the six-DOF's held coast* (`sim/rigid-link.ts:177`): `propagateCoast` at `stepS` 10; the prograde rate on the field (`:49`).
- *six-DOF debris* (`rigid/debris-runtime.ts`): its runtime takes `RigidDebrisOptions.earth`.
- *the gates' measure* (`rigid/orbit-prediction.ts:62`, `:80`, `:134`, `:178`, `:230`): the interface's five functions, the field from `t0` plus the time into the coast, the ground test `earth.height` at the state's own time; `propagateJ2Coast`, `nextJ2Apsis`, `shootJ2Altitude` and `shootJ2ApsisVelocity` are gone.
- *escape* (`rigid/escape.ts:703`, `:1136`): `EscapeEnvironment.earth` (`sim/abort.ts` passes `sim.earth`); the field in its loads, `altitude(r, t)` `earth.height` at the given time, else the flight's own clock (its start until first stepped; the `vostok-descent.test.ts:73` mirror).
- *navigation* (`nav/navigation.ts:108-111`, `:365`): `NavigationOptions.earth`, the filter's free fall on the field from the last update's time, the star tracker's height gate on `earth.height`.
- *PEG and IGM* (`explicit-guidance.ts:241-247`, `:279`, `:283`): `ExplicitGuidanceOptions.earth`; PEG's predictor and its gravity terms on the field at their times. IGM's mean gravity stays its own central model (not on the table's list).
- *rendezvous* (`rendezvous/targeting.ts:28`, `plan.ts:84`, `:122`, `:131`, `station.ts:54`, `sim/rendezvous.ts:224`, `:232`, `:254`, `:297`, `:301`, `:326`, and its two rigid steps): `coast(earth, s, t0, duration, step)` on `propagateCoast` (a coast that meets the ground is a RangeError naming it); `interceptImpulse` and `apsisImpulse` with `earth` and `t0` first; `planRendezvous(earth, …)`, `StationEphemeris(earth, t0, …)`; `coastBack` its own backward loop on the field (the two-day profile's 177,000 s). One call of mine: `interceptImpulse` returns null when a trial impulse sends its coast into the ground (no solution there), instead of throwing.
- *`sim/fall.ts:40`, `sim/module-entry.ts:254`, `sim/rigid-link.ts:49`, `sim/tli-guidance.ts:109`*: the field; `DebrisEnvironment.earth` (the tracker's, read when flown, `sim/debris.ts:183`) for the bodies that fly themselves, their heights on `earth.height` (`fall.ts:29`, `crew-descent.ts:145`, `:154`, `module-entry.ts:171`, `:243`, `:248`, `:259`, `:306`).
- *Apollo's Earth term* (`sim/apollo.ts:736`, `:853`, `:1007`, `:1106`, `:1241`, `:1247`, `:1281`; `sim/apollo-entry.ts:135`, `:316`; `lunar/cislunar.ts:47`): the field; every cislunar and Apollo-entry function takes `earth` (Apollo's own, `sim.earth`) in place of its `jd0` (the Moon's and the Sun's dates are `earth.jd0`), with `sim/tli-target.ts`'s `planTli` and `TliGuidance`; `earthFixed(earth, t, r)` and the guidance's target on `earth.angle`; the CM's air and the drogue prediction on `earth.height`.
- *Apollo's entry aim* (`sim/apollo-entry.ts:243`): `perigeeOfEntry` coasts the entry interface's state to its perigee on `coastToPerigee` (the field, the Moon and the Sun, no air), the aim's and its coast's one model; the conic only where that coast finds no perigee within the hour.
- *the replay's coast* (`frame.ts:901`): `propagateCoast` from the earlier frame in an Earth of `TABLE_DATA` at that frame's `jd`, where the vehicle coasts as a point mass; a span whose coast meets the ground keeps the line.
- *the Launch map's forecast* (`ui/map.ts`): unchanged, `propagateKepler`, whose `e >= 1` branch is now `keplerUniversal` (`orbital.ts:200`).
- *`issRaanAt`*: kept, as the table says.

`src/physics/gravity.ts` has no `src` importer left (a test, `rigid-runtime.test.ts:183`, still imports it; its deletion is "Then", item 1). Left on the base's geodesy with no turn: `measured-wind.ts` (its signature is a test's, `tests/measured-wind.test.ts`; its one flight, Vostok-1's 1961 return, flies before the table, where the turn is a rotation about the axis and the height is the same to rounding).

### The ledger's commits, as ported

Each read against the checkout first; none was on main.
- `73bf55e`: its burns.ts hunks applied as they are (the physical apex check and corrections, the field periapsis for raise burns, aimed shaping burns, the final physical correction and `judgedElements` in both models, the delivered impulse counted in point mass), then put on the field versions with `earth` and the state's time; its simulation.ts part redone (the free coast on `propagateCoast`, not its `rk4Steps`; the EOM record; the point mass's `accountDeliveredDv`); its debris part redone on `propagateCoast`; its equations-model part on the field (above); its geodesy and orbital parts not taken ((b) moved the geodesy to the base); its fleet-harness part is the check commit's.
- `e028158`: `singleShotCutoff`'s circular aim and `measured` for every mission (ascent.ts), `apexOf` (burns.ts), applied as they are, the forecasts on `nextApsis` with `earth`, the tail-off's pressure at `earth.height`.
- `89d57ff`: `flightElements` (`lessons/measures.ts:65`, the end event's time, else the head's) and the Monte Carlo final orbit (`monte-carlo.ts:112`) on `physicalApsides(earth, …)` in both models.
- `e443bb3`: the replay's interpolation, redone on `propagateCoast` (above).

### The probe, `90304fd9` against the code

`flights.test.ts.txt` on both, `WL_ROUNDS=1`, `fleet,placement,lessons,apollo`, each in a scratch worktree, the head's with the check commit applied (its harness judges on the physical apsides); `c/probe-90304fd9.json` and `c/probe-226cc60a.json` in the scratchpad (`226cc60a` is the commit as first made; the report's runs were filled in afterwards, its code the commit's; a run of the same code before the commit, `c/probe-wip.json`, gives the same 27 hashes and figures). The physical apsides are readable from (c) on; at `90304fd9` they are null (the probe's own signature test).
- **The gate:** 21 of 27 accepted at `90304fd9` (the osculating gate) and 21 at the head on the physical apsides, the same 21 rows; every row's harness verdict and `status` unchanged but `angaraa5/leo/50`'s (below). All 27 hashes moved. No NaN.
- **Apsides** (osculating, against `90304fd9`): median 2.33 km in perigee, 10.71 km in apogee; the largest `ariane64/gto/50`'s apogee, +171.4 km, which `e028158`'s `apexOf` puts on the target's 35,714.7 km physical (35,890.1 km osculating). The `leo` rows' osculating apogees rise 8 to 22 km because the planner now brings their physical apsides into the band (falcon9 500.0 × 501.6 km physical, 500.3 × 510.2 osculating; vegac 499.7 × 500.1 against 500.0 × 518.9). The prediction was switch G "with the companion fixes, none": these are measured and reported, for the orchestrating session to rule. The node moves up to 2.4° (`angaraa5/leo/25`), Δv left by −47.5 (Saturn V) to +55.4 m/s (`angaraa5/leo/25`).
- **Placement and lessons:** every status and lesson verdict as before (B1, B2, A1, A2 solved and wrong, P1, P2, R1 solved and wrong, R2). Physical apsides: B1 500.0 × 501.7 km, A1 252.1 × 35,725 km, A2/R1 590.0 × 604.5 km, P1 35,670.6 × 35,673.6 km, P2 547.9 × 553.1 km. The placement `f9-leo` apogee +11.9 km, `soyuz-iss` −0.9 km.
- **Apollo 11:** the entry interface +0.0405 s against `90304fd9` (the state at the step after it 4.2 km away); its events' keys unchanged.
- **Time** (not a measurement: other runs shared the four cores): the fleet's 27 rows 5.0 s at `90304fd9`, 23.9 s at the head.

### Stop

1. **Vostok-1's point-mass flight ends off target** (`tests/historical-vehicles.test.ts`, on the list for its historical checks, but a verdict that changes: "vostok1 reaches the flown orbit", "Vostok-1's over-burn", and through it "Vostok-1 home" and "as the flight reports it"). At `90304fd9` the guidance cuts off at 168 × 230 km and the backup flies 25.4 m/s on: `evt.backupCutoff` at T+674.2 s, 168.0 × 314.5 km physical, `evt.targetOrbit`, 37 m/s left. At the head the aim is never met: Blok E burns to depletion (`evt.stageCutoff` T+677.9 s), 168.0 × 268.5 km physical, `evt.lowPerigee`, `evt.insufficientDv`, `evt.offTargetOrbit`, 2 m/s left; through the return, the sphere lands 100.7 km from the flown place, 100.5 km beyond it along the track (at `90304fd9` 19.3 km short of it, the case failing there too). Mercury-Redstone 3's case fails at both (30.8 km at the head, 32.4 km at `90304fd9`, against 25 km). Measured on the head tree, one change at a time in the force closure (`sim/forces.ts:29`), everything else as committed: the central field there gives Vostok-1 the flight of `90304fd9` (backup at T+674.2 s, 168.0 × 314.7 km, on target); `gravityJ2` there (degree 2 alone) gives the head's (168.0 × 268.2 km, off target). So the degree-2 term under thrust in the point mass's ascent does it, not the ported planner or judging. Sputnik-1's flight is off target at both (`evt.offTargetOrbit`, failing at `90304fd9` too).
2. **`angaraa5/leo/50` (excluded) no longer breaks up.** At `90304fd9`: max-Q 36.4 kPa at T+212.2 s, `evt.structuralFailure` (46 kPa) and `evt.vehicleLost` at T+224.6 s, after the boosters separate at 36 km. At the head: max-Q 25.8 kPa at T+95.6 s, the boosters separate at 43 km, the core cuts off at T+330.6 s at 52 km and `evt.insertionAbandoned` (perigee −4,464 km, 5,056 m/s left): failed either way, its debris now five pieces (the core). The same one-change measurement: the central field in the closure gives the break-up at T+224.6 s; `gravityJ2` gives the head's flight. Flights 4c's switch G (`tables.txt:30`) and ALL (`:261`) kept the break-up; the parked branch's ws1 (`tables.txt:396`) shows the head's −4,464.9 × 35.8 km and 5,056 m/s.
3. **`soyuz21a/leo/50` (excluded):** its fourth booster's impact moves past the flight's end (T+492.67 s): at `90304fd9` it came down at T+492.40 s, at the head it is still falling when the flight ends, as (b)'s ruling 3 found for its boosters. Not a change of where it comes down.
4. **A check that cannot pass:** `astro-wl: the force closure` asserts before comparing that each recorded state's `earth.height` is under 10 km; `protonm/gto/50`'s 21 states of `vertical-states.json`, recorded on the sphere at the base commit (Baikonur's pad 11.07 km above the ellipsoid there), sit at 11.17 to 12.33 km. The comparison itself holds: a copy of the case with the precondition at the comment's own 86 km passes, 65 of 65 states bit for bit at the four stage times. Not changed; the reference author's.

Also outside the list's foreseen values (each measured, for the ruling):
- `tests/debris-replay.test.ts` (6 cases, not on the list) and `tests/falling-frames.test.ts`'s long flight (a 5 s time-out): both pass with the replay's coast put back on `propagateKepler` (one change in `frame.ts`), everything else as committed. The cases pin the replay to the Kepler arc, which the site table's row "the replay's coast" replaces; the time-out is the cost of the field in the replay (with Kepler it passes inside its 5 s).
- `tests/rendezvous-transfer-fallback.test.ts` (on the list for `:185`): the third burn 42.1 → 42.4 m/s; "the transfer is solved on every nominal flight" times out (51.6 s against 30 s; 9.2 s at `90304fd9`: the slow list); "where the solver gives up" reads `position radial −` 300 km and `duration −` 300 s where it read none and 1,000 s (trial coasts that now meet the ground).
- `tests/fleet-defaults.test.ts` (on the list): beyond the two cases failing at `90304fd9` (the excluded vehicle's mission, the direct-insertion grid), "disagreements with the published callout" (Electron's fairing jettison joins, the callout `tests/validation/timelines.test.ts` re-sets after the head run) and the AVUM+ case (Vega-C's AVUM+ now relights at T+339 s, the physical apex correction of `73bf55e` flown in point mass, where it waited for the first apogee).

### The deliberate breaks

Each made once on the working tree, its case run, then undone (`git diff` of the file back to the commit's):
- coasts past e = 1, the 10 s chain kept (`orbital.ts`): `astro-wl: coasts past e = 1` red, 390 of 390 states off.
- the coast integration, a 20 s step (the default `stepS`): the coast integration red (the default no longer the 10 s step), and the gates' measure (5.4 cm in a radius, 1.8e-5 s).
- the force closure, the turn held over a step (the closure's field and height at the step's start `t0`): the case red at the 10 km precondition (4. above), and its 86 km copy red on the comparison, 195 stage evaluations differing.
- the gates' measure, the field's degree cut to 2 (`flight-earth.ts`'s field): the gates' measure red (99.8 m in a radius, 0.078 s) and the coast integration (248 m).

### The runs

- (c)'s check files, with the commit: 30 test files (and the two helpers), 517 tests; **22 files pass, 8 fail with 27 cases**: `recovery-return` 1 (`:128`, the target against the sphere's point, as at (b)), `rigid-runtime` 1 (`:183` region, the six-DOF's gravity against `gravityJ2`: on the list), `rigid-orbit-prediction` 5 (the analytic-J2 comparisons and pinned apsides: on the list, Task 4's), `rendezvous-transfer-fallback` 3 (above), `historical-vehicles` 6 (Sputnik-1 and Mercury-Redstone 3 failing at `90304fd9` too; Vostok-1's four, the stop), `fleet-defaults` 4 (two failing at `90304fd9` too; two above), `debris-replay` 6 (above), `astro-wl-closure` 1 (the stop's 4.). `astro-wl-kepler` 2 of 2, `astro-wl-coast` 5 of 5 pass; `wgs84-sites` (the field in the point mass, the Δv book, the physical apsides on the verdict), `fx5-031`, `navigation`, `rendezvous-fuel`, `rendezvous`, `quickstart`, `target-plane`, `vostok-descent`, `crew-descent`, `entry-heating`, `launch-abort`, `explicit-guidance`, `rigid-orbit-planning`, `apollo-computed-guards`, `falling-frames` (its long flight within 5 s on this run, past it on an earlier one) and the six `RigidRuntime` files pass.
- `npm run typecheck` with the checks: 0 errors; `npm run build` with them: passes. The commit alone, without the uncommitted checks: 72 errors, every one in 21 of the test files the check commit edits (the new signatures: `earth` and `t0` first, `RigidRuntimeOptions.earth`, `NavigationOptions.earth`, `ExplicitGuidanceOptions.earth`, `DescentModel.earth`, the environments' `earth`, `pointMassAcceleration`'s), so `npm run build` (which runs the typecheck first) fails there; the pair is the unit, as ruled at (a).
- `tests/architecture.test.ts`, `tests/i18n-worker-path.test.ts`, `tests/i18n.test.ts` (no orphan key), `tests/astro-wl-constants.test.ts`, `tests/equations.test.ts` (the gravity check on the field, both models' Newton and Δv books), the must-not-move witnesses `tests/eo-phy-6/propagator.test.ts`, `msis-order.test.ts`, `tests/astro-propagate-nature.test.ts`, `astro-propagate-mean.test.ts`, `tests/msis.test.ts`, `tests/propagator.test.ts`, and `tests/astro-kepler.test.ts`, `navigation`: all pass. `tests/i18n-resolved-snapshot.test.ts` (on the list) fails 3 of 4 (the key count is back at 5,194; the digests differ by the removed note). `tests/design-warnings.test.ts` (on the list) fails its two cases ruled for (k): Soyuz-2.1a's release T/W now 0.0115 apart (0.0125 at (b)), Falcon Heavy's core peak 47.2 m/s² as at (b). No file under `tests/eo-phy-6/ref/` or `tests/fixtures/astro/propagate/` is touched.
- `node --test tests/verification/*.test.mjs`: 127 of 127.
- The probe on the commit and on `90304fd9` (above), each once.

### Wording for the owner

- `eq.note.centralGravity` removed in three languages (no step flies the central field), as `73bf55e` removed it.
- Not changed, and no longer true: `mc.point.about.final` ("in six-DOF the apsides the next revolution flies under J2"): the final orbit is the physical apsides in both models, in the field.

### Left for (d) and later

- Drag on every coast that the site table gives it (`propagateCoast`'s `drag` option is not added), NRLMSISE-00 above 86 km in the closure, `stepOrbit`, the debris, the six-DOF, the escape and Apollo's entry ((d)); the equations panel's check of the step's air.
- The point mass's gravity loss in the Δv book stays μ/r² projected (`simulation.ts:1194`), as `73bf55e` left it; IGM's mean gravity and `localGravity` (the landing-burn estimates) stay central.
- `src/physics/gravity.ts` and the J2-named types: deletion and renaming are "Then", item 1.
- The speed (the fleet, the rendezvous planner, the replay): Task 3's "Then", item 2.

### Not run, not checked

`npm test`, anything heavy or fleet, the six-DOF flights (the probe's `sixdof` part was not asked for), the browser, `npm run budget`, the D-64 hash.

### Group (c)'s hand-off (the orchestrating session, 2026-12-09)

On `claude/s20-wl` the code commit `caa7f80d` (the implementer's `98ca3f4e`) is followed by (c)'s check commit `06b312b4` (from `4a3e4372`) and the check fix `611fa5bd` (a reference author's `d3838b08`, ruled below: the closure's precondition below 86 km; `debris-replay.test.ts`'s expectations on the replay's coast on the field, bounds unchanged), pushed together; at the head both fixed files pass, 19 of 19, and typecheck is clean. A second check fix, `26a61799` (ruling 13), followed when shard 3 had been read. The hand-off was written by two orchestrating sessions: rulings 1 to 10 by the second, the rest by the third.

**Rulings made:**

Implementer's commit `98ca3f4e` on `wl-c` (from `90304fd9`); its section "## Task 3 (c)" in the report. It stopped at the hand-off; the acceptance target holds: the same 21 of 27 rows accepted, now on the physical-apsides gate.

1. **Vostok-1's point-mass flight ends off target** (168 × 268 km physical against 168 × 314 km, no backup cut-off; 4 cases of `historical-vehicles.test.ts`, which is on the list). Measured by the implementer: swapping only the closure's field, central gravity restores the old flight and J2 alone reproduces the new one. The flight is right to feel J2; its programme was tuned on central gravity. Ruled: a historical miss under answer 9.ก ("historical checks on WGS-84, misses pinned"); nothing is tuned to recover it; it goes to Task 4's table by name, **[owner signs]**.
2. **`angaraa5/leo/50`** (an excluded row) no longer breaks up: it ends in `insertionAbandoned` at T+331.7 s (it broke up at T+224.6 s after (b)). The same single swap explains it, and the parked branch's table shows the same outcome (−4,465 km perigee, 5,056 m/s left). Accepted: the row stays excluded.
3. **`soyuz21a/leo/50`'s fourth booster** now comes down after the flight ends instead of just before (end-of-flight timing, as (b)'s ruling 3). Not an outcome change.
4. **The closure check's precondition** (`tests/astro-wl-closure.test.ts:103`: every recorded state below 10 km) contradicts its own case and the plan's row ("below 86 km"); Proton's recorded states sit 11.2 to 12.3 km above the ellipsoid. The comparison itself is bit for bit (65 of 65 with an 86 km limit, measured by the implementer). Ruled: the check's to fix; a reference author sets the precondition to 86 km, the comparison unchanged.
5. **`debris-replay.test.ts`** (6 cases) holds the replayed arc equal to `propagateKepler` (`:15`, e.g. `:517`'s `propagateKepler(SHIP.r, SHIP.v, 450)` within 1e-3 m; now 1,376 m, J2 over 450 s), while the site table replaces the replay's Kepler coast with the coast the flight flew. A check that (c)'s check commit should have moved and did not. Ruled: a reference author points those expectations at the plan's coast (`propagateCoast`, field alone, `TABLE_DATA`), bounds unchanged; the replay's choice of interpolation (cubic, line) is unchanged.
6. **`falling-frames.test.ts`**: a 5 s time-out on one of two runs (passes with the replay's coast on Kepler). Ruled: the "slow" list (global constraints), cleared by the speed work; not a stop.
7. **`rendezvous-transfer-fallback`'s "solved on every nominal flight"**: 51.6 s against its 30 s limit (9.2 s at the base). Ruled: the "slow" list.
8. **`interceptImpulse` returns null** when a trial impulse sends its coast into the ground (the field coast reports the ground), where it threw; two of the solver table's values move with it (`rendezvous-transfer-fallback.test.ts`, on the list). Accepted as the coast's contract (the interface's coast returns null); recorded.
9. **Wording for the owner:** `eq.note.centralGravity` removed in three languages, as `73bf55e` did; `mc.point.about.final` is no longer accurate and was left unchanged. Both go to Task 4's wording list **[owner signs]**.
10. **Typecheck:** the code commit alone has 72 errors, all in the 21 test files (c)'s check commit edits; with the checks, 0; the pair is the unit, as ruled at (a).

**Left open on 2026-12-09, when the work moved to a new session (W-L-handover.md):** CI's run on `8eaad139` (the same code as `611fa5bd`) had `build` red at the budget step only and shards 1 and 2 read, with two failing files that had no cause yet, `tests/orbit-handoff.test.ts:124` and `tests/recovery-untargeted-events.test.ts:53`; that run was cancelled by the hand-over's push before shard 3 reported, and the local `npm test` had not finished. The session that continues (`session_01TKnZLJKCVDTNmwBuUUghQh`) closes the hand-off below.

**The hand-off run** (the owner's ก of 2026-12-09: CI's sharded run on the pushed head, in place of a local `npm test`): run [48426960458](https://github.com/ROYIN001/Orbitlab/actions/runs/48426960458) on `8ded4bde` (the code of `611fa5bd`, then documents). `typecheck` green. `build` red at the budget step only: `other chunks` +24.1 kB, `precache code` +22.9 kB (`th-*.js` 0.3 kB under its ceiling); the journeys skipped. The three shards: 417 files, 35 failed; 11,281 tests, 96 failed.

| Shard | Files failed | On the list | Not on it |
|---|---|---|---|
| 1 (139 files, 1,058 s) | 13 | `d01-vehicles-identity`, `eo-phy-6/apollo11`, `lesson-packs`, `lessons-history`, `lessons`, `linear-loop`, `rigid-event-boundary`, `rigid-flex-golden` | the held-out `validation/timelines` (not read); `mission` (a time-out); `design-ratings`; `orbit-handoff`; `recovery-untargeted-events` |
| 2 (139 files, 738 s) | 12 | `assessment-flights`, `d01-fleet-fingerprint`, `historical-vehicles`, `i18n-resolved-snapshot`, `lesson-grading-end`, `range-safety`, `recheck`, `rendezvous-transfer-fallback`, `replay`, `rigid-runtime`, `rigid-soyuz-programme` | `falling-frames` (a time-out) |
| 3 (139 files, 1,457 s) | 10 | `design-warnings` (the two cases ruled for (k)), `fleet-defaults`, `integrator-convergence`, `panel-verdict`, `recovery-return`, `rigid-orbit-prediction`, `vostok-replay` | `ascent` (a time-out); `explore` (a time-out); `rigid-replay-arc` |

Twenty-six files are on the list and one is held out. The eight others, each with its cause (rulings 11 to 15):

11. **`tests/orbit-handoff.test.ts:124`** (`osculatingHigher`, the hand-off's osculating perigee less the mean method's first perigee: −18,988 m, where the case holds it between 2 and 5 km). Measured by a measurement seat (large tier) at `90304fd9` and at the head, and on scratch copies of the head with one change each:
    - **No height convention is mixed** (the earlier suspicion): both terms are a radius less 6,378,137 m (`orbital.ts:87`; `astro/propagate/front.ts:56`, `:176`), and neither is an ellipsoidal height or a physical apsis.
    - **The Orbit side did not move:** the first sample equals `meanFromOsc` of the handed state within 0.1 m at both commits, and the mean perigee is 593,993 m at `90304fd9` and 593,899 m at the head.
    - **The flight's end moved.** The test's Electron (Mahia, `sso`, 150 kg, point mass) ended at T+3,530.9 s at `90304fd9`, on an osculating circle (e = 1.1e-5) its planner had aimed, at an argument of latitude of 72°. At the head the planner judges the physical apsides (`73bf55e`, `e028158`): the shaping burn leaves 624 × 578 km osculating, a 7 m/s correction is flown one revolution later (T+6,529.9 to 6,548.0 s), and the flight ends at T+6,549.2 s at 258°, judged 597.6 × 602.5 km physical (`evt.offTargetOrbit` at both commits; Δv left 1,676.6 → 1,666.7 m/s).
    - **−19 km and +3.2 km are two phases of one oscillation.** Over one revolution of the head's final orbit on the flight's own coast, the osculating perigee less the mean perigee runs from −20.5 km (267°) to +8.5 km (357°), J2's short-period terms, while the mean perigee stays within 0.2 km (593.85 to 594.02 km); the hand-off falls at 258°.
    - **One change at a time:** the central field in the closure −16.7 km; the free coast on `propagateKepler` +5.1 km; the planner's and judging's gates as before (c), alone, a flight that never settles (a conic planner on a field coast: five corrections by T+20,000 s; not a measure); the Kepler coast and those gates together +3.2 km, and the file passes 8 of 8.
    - **Ruled:** not a defect of (c)'s code and not an Orbit-side change. The window pins where on its revolution one flown flight ends, a value of a flown flight that (c)'s planner moves; the file joins the expected-to-move list. Its bound is an existing assertion and changes only through Task 4's table **[owner signs]**. The row will propose a form that does not depend on the phase (the conversion made and seen: the first sample at the mean perigee, as `:122` holds already, and the osculating perigee away from it by more than the 500 m of that check).
12. **`tests/recovery-untargeted-events.test.ts:53`** (from `:95`: Falcon Heavy's centre core alive and burning in the frame of its `evt.landingBurnStart`). Measured by the same seat:
    - **Every outcome is unchanged:** the two side boosters and the centre core land at both commits (the core 7 km from where it landed, 27.52°, −70.62° → 27.46°, −70.64°).
    - **The step grid moved.** After SECO the point mass now flies `73bf55e`'s physical-apex raise (3 m/s, T+486.25 to 486.59 s, apogee 499 → 511 km), which puts the coast's 10 s steps 2.38 s later (… 527.84, 537.84 s; at `90304fd9` … 525.46, 535.46 s). The core's landing burn lights in the sub-step from 527.84 s, a step boundary, and the core is down at 537.34 s, 0.5 s before the next: the 9.5 s burn lies inside one step. The event is stamped at the end of the step that lit the burn (537.84 s; a falling body's burn events are stamped so at both commits), and that frame, stored at exactly the event's time, shows the core down. At `90304fd9` the burn ran 527.46 to 537.46 s and the boundary at 535.46 s fell inside it.
    - **One change at a time:** the free coast on `propagateKepler`, the debris in flight on the central field and the debris in orbit on `propagateKepler` each leave it failing; the physical-apex raise for the six-DOF only again (one line, `sim/burns.ts:300`) passes 3 of 3, and so does the central field in the closure, which keeps the raise and moves SECO by 0.2 s.
    - **The recording is as `FlightRecorder.pullEvents` promises:** the header's promise covers a step that ends with the burn still lit.
    - **Ruled:** not a defect of (c)'s code, not a debris outcome and not a recording defect: the timing of a flown flight against its step grid. The file joins the list; `expectPinned`'s requirement is an existing assertion and changes only through Task 4's table **[owner signs]** (the row will propose: the frame at the event's time and the body in it, as now; alive and burning where the step that lit the burn ends with it lit, and down in that frame otherwise). Known and left: a falling body's events are stamped at the end of the vehicle's step, up to 10 s after the instant in a coast, today's behaviour, which belongs to the event location §1.4 leaves for the package after W-L.
13. **`tests/rigid-replay-arc.test.ts:260`** ("leaves a point-mass vehicle and the bodies beside it on their Kepler arcs, bit for bit": 1.7 mm at 0.5 s) holds the replay's point-mass coast equal to `propagateKepler`, which the site table's row "the replay's coast" replaces. The same kind as ruling 5, found only now because shard 3 had not reported. **Ruled:** the check's to move. A reference author, on the checks' lineage and without the implementation, pointed the three expectations at the plan's coast (the helper of `debris-replay.test.ts`), `toEqual` unchanged (`2a5d6f6`, cherry-picked as `26a61799`). At the head the case passes bit for bit, the two replay files 35 of 35, and typecheck is clean.
14. **Time-outs: the slow list** (global constraints; cleared by the speed work, no limit lengthened). The three found in this run (`ascent`, `explore`, `mission`) were run once more by the orchestrating session at the head with the limit raised in a scratch copy, to tell a slow flight from one that does not end; the others were measured by the implementer (above):
    - `tests/ascent.test.ts`, "Soyuz-2.1a from Baikonur with a 7.15 t crew ship reaches orbit" (an autotune): 36.2 s on CI against 30 s; the file passes 10 of 10 with the limits raised.
    - `tests/explore.test.ts`, "lightens an overloaded Soyuz …": 5.4 s on CI against 5 s (1.2 s at `90304fd9` on this machine); passes.
    - `tests/mission.test.ts`, "autotune covers all vehicles": 526 s on CI against 300 s (its own comment: 64 s on an idle machine at the time it was written). On CI the case ran to its end and tuned all 14 vehicles (its log prints each one's programme), failing on the limit alone.
    - `tests/falling-frames.test.ts`, the long flight to the station: 7.9 s on CI against 5 s (ruling 6).
    - `tests/rendezvous-transfer-fallback.test.ts`, "the transfer is solved on every nominal flight": 77.6 s on CI against 30 s (ruling 7).
    - `tests/fleet-defaults.test.ts` (on the list for other cases), "no flight breaks up after it has reported an insertion" and "no flight reports a parking orbit below the insertion floor": 311.8 s and 305.4 s on CI against 300 s; both passed on the implementer's machine.
15. **`tests/design-ratings.test.ts`**, "computes each rating and records it against the published figure": `expected [ 'ariane64', 'payloadGTO', false ] to deeply equal [ …, true ]`. It passed on `8eaad139`'s run and fails on `8ded4bde`'s, the same code. Cause found: the rating search stops at a wall-clock budget, 8 s by default (`src/design/ratings.ts:247`, `stoppedBy: 'timeBudget'`); on the run that passed, the two calls of Ariane 64's search took 8.26 s and 7.68 s, at the budget's edge, and on this run the search stopped unconverged. The same kind as a time-out: the slow list. The page is not affected (the Build's worker passes no time budget, 40 flights: `src/ui/build/ratings-budget.ts:10`). Until the speed work this case passes or fails with the runner's speed; that is said here so that a later run is not read as a change.

**The probe**, run again by the orchestrating session on `90304fd9` and on the head (the earlier outputs did not carry over), one after the other, and compared from the two outputs (`c/probe-90304fd9.json`, `c/probe-8ded4bde.json` in the scratchpad):
- **The gate:** 21 of 27 accepted at both, the same 21 rows; at the head on the physical apsides. All 27 hashes moved; no NaN.
- **Apsides** (osculating, the 25 rows in orbit at both): median 2.0 km in perigee (2.3 km over all 27, the implementer's figure) and 10.7 km in apogee; the largest `ariane64/gto/50`'s apogee, +171.4 km. The accepted rows' physical apsides: the 500 km rows within 498.5 to 501.6 km (`soyuz21b/leo/50` 494.7 × 505.3 km, `angaraa5/leo/25` 496.5 × 503.2 km), the transfer rows' apogees 35,714.7 to 35,727.3 km, the sun-synchronous rows 590.0 × 604.5 km and 597.2 × 603.2 km.
- **Burns:** fifteen rows fly more burns than at `90304fd9`, each still ending in `evt.targetOrbit`: eleven `leo` rows and `pslvxl/sso/50` one more (the physical-apex raise shortly after the cut-off), `atlasv551` and `vulcan` two more (ending about 2,720 s later), `electron/leo/50` two more, a revolution apart (T+9,085 s and T+14,003 s), ending at T+14,004 s where it ended at T+3,392 s. No other row's event set changes but `angaraa5/leo/50`'s (ruling 2).
- **Nodes, Δv, times:** the node by a median of 0.53° and at most 2.40° (`angaraa5/leo/25`); the inclination at most 0.019° (`vegac/sso/50`); Δv left by −47.5 (Saturn V) to +55.4 m/s (`angaraa5/leo/25`), median 6.0 m/s; max-Q at most 348 Pa on the rows in orbit.
- **Debris:** 162 pieces at `90304fd9`, 163 at the head; the two differences are rulings 2 and 3 (`angaraa5/leo/50`'s core, `soyuz21a/leo/50`'s fourth booster). Impact points of the 135 pieces that come down in both move by a median of 3.1 km (95th percentile 64.7 km); one moves far: `angaraa5/leo/25`'s URM-2, a nearly orbital stage, comes down 844 s later and 7,849 km on (25.3° S, 132.0° E → 63.0° S, 162.0° W), the outcome an impact at both.
- **Placement and lesson flights:** every status and verdict as before; the figures the implementer reports.
- **Apollo 11:** the entry interface +0.0405 s, the state at the step after it 4.2 km away; the 64 events' keys unchanged, their times by at most 9.46 s (a stage's impact at T+1,191 s; `lunarSoi` +5.96 s; the others under 2.6 s).
- **Time** (not a measurement): the fleet's 27 rows 5.2 s at `90304fd9`, 25.7 s at the head.

16. **The probe's figures.** (c)'s prediction with the companion fixes is "none": the figures are measured and ruled on. **Ruled:** accepted. The acceptance target holds (the same 21 rows, on the physical-apsides gate); the osculating apsides move because the planner now brings the physical apsides to the target, and the added burns are `73bf55e`'s physical-apex raise and final physical correction flown in the point mass as in the six-DOF, which is what "11 ก" asks. Recorded for the speed work and for Task 4's table: `electron/leo/50` now takes two more revolutions to finish.

**Group (c) is accepted as explained.** Carried forward:
- **The slow list** (the speed work must clear it; a case still timing out after it is part of the speed stop): ruling 14's seven cases in six files and ruling 15's.
- **Rows for Task 4's table found at this hand-off [owner signs]:** `orbit-handoff.test.ts:124-125` (ruling 11), `recovery-untargeted-events.test.ts:53` (ruling 12), Vostok-1's point-mass flight off target (ruling 1), `rendezvous-transfer-fallback.test.ts`'s solver table (ruling 8).
- **Wording for the owner:** ruling 9.
- **The journeys** the change map selects for (a) to (c), all 61, run once on this head's build in a separate cloud session (the owner's ก); the result is recorded below when it reports.

Next: (d).

**After the hand-off (2026-12-10):**
- **The confirming run:** CI's run [48432620933](https://github.com/ROYIN001/Orbitlab/actions/runs/48432620933) on `93c4a35a` (the second check fix and this hand-off's text): 417 files, 32 failed (13, 12 and 7); 11,281 tests, 91 failed. Twenty-eight files on the list, one held out, three slow (`mission`'s autotune at 300 s; `design-ratings`' 8 s budget again; `falling-frames` at 5 s). `rigid-replay-arc`'s re-pointed case passes there. Shards 1 and 2 fail the same cases as on `8ded4bde`, case for case; shard 3 ran in 1,195 s where it took 1,457 s, and `ascent`'s Soyuz case (18.6 s against 30 s), `explore`'s (4.5 s against 5 s) and `fleet-defaults`' two 300 s cases (256 s and 257 s) passed: a slow-list case passes or fails with the runner's speed.
- **`mission`'s autotune case** (ruling 14) was also run at the head with its limit raised in a scratch copy: it passes, 1 of 1, in 468 s on a shared machine (not a measurement).
- **The browser journeys for (a) to (c)** (the owner's ก of 2026-12-09), run once by a separate cloud session (`session_01TKnZLJbwoaDXQxe5F7n8Jw`) on a production build of `93c4a35a` (Node 22.23.5, four cores, software WebGL; 2026-12-09 23:42 UTC, 4,364 s): of the 61 the change map selects, 6 are held with the teaching tools and listed, not run (`case-worksheet-exports`, `classroom-preparation`, `fx2-design-check-focus`, `instructor-loading`, `lesson-packs`, `recheck`); 55 ran, **54 passed and one failed, `af7-chunk-retry`**, in its third part (the solar history behind the re-entry cases): after one refused load of the `solar-daily` chunk NAPA-2's case ends as failed with its reason, as it should, and run again it ends as failed with `Cannot read properties of undefined (reading 'from')` where it should give its prediction. Run once more alone, as the session's instructions allowed, it failed the same way; the first run is the result. **A stop:** a journey that passes on main fails on the branch. Its cause is being measured (a seat, on builds of the base, Task 2's head, (a)'s head and this head; no fix before the ruling); the ruling follows in this report.


## Task 3 (d)

The air above 86 km: every site the site table marks (d) takes the flight's air, `earth.density(t, r)` (the table below 86 km, NRLMSISE-00 with `FLIGHT_DATA`'s indices from 86 km to the 1,000 km top, by the flight's own turn, "Ac"), at the evaluation's own flight time; the three coasts the table gives drag fly it through `propagateCoast`'s new `drag` option. On the local branch `wl-d` (from `claude/s20-wl` at `93c4a35a`), one commit, written against the group's check commit `9ba78beb` (one new case in `tests/astro-wl-closure.test.ts`, applied to the working tree and not staged by the implementer).

**The group stops at its hand-off** on the band (Task 3, "What counts as predicted"): the fleet's largest apsis moves are outside twice air §1's figures (`falcon9/leo/50` +374 m in osculating perigee against a predicted 69 m; `protonm/gto/50` −177 m in apogee, inside 2 × 114 m, but its cut-off and node outside the floors), and the placement and lesson flights built on Falcon 9 move by up to 451 m. No "stop at once" condition met: every row's status and harness verdict, the gate (the same 21 of 27 on the physical apsides), every debris outcome, no break-up and no NaN, as predicted. What moves it was measured one change at a time on scratch trees (below, "Stop"): two sites air §1 did not switch, the step's air at the step start (which the fairing's placard reads) and drag on the long coasts. Nothing was changed to meet the band.

### The grep, made before the code, and what each site does after (d)

Every read of `atmosphere(`, `density(` or a density in the flight (`src/physics/**`) and in the UI file that checks a step (`src/ui/equations-model.ts`), at the base `93c4a35a`'s lines:

*Air (the site table's rows, or the paragraph under it):*
- `sim/forces.ts:36-43`, the point-mass closure ("point-mass powered flight"): `earth.density(t, r)` at each evaluation's `t`, times `densityFactor`; Mach and the drag coefficient on `atmosphere(h)`'s speed of sound at the ellipsoidal height; the 1,000 km top kept. Through it: `stepOrbit` (`simulation.ts:1407`), the debris in flight (`sim/debris.ts:559`, `:831`), Apollo's two parking-orbit closures.
- `simulation.ts:935-940`, the step's air at its start ("the state's dynamic pressure and Mach above 86 km", the plan's `:913-915`): `ρ = earth.density(s.t, s.r)` × the density factor, the table's speed of sound and pressure. It feeds the step's `q` (max-Q, the structural and insertion checks, the six-DOF load relief), the Δv book's drag, the EOM record's `density` and `dynamicPressure`, and `checkFairing(alt, q, ρ, …)` (`:1275`).
- `simulation.ts:1416-1420`, `stepOrbit`'s g-load readout ("`stepOrbit`: air"): `earth.density`.
- `simulation.ts:1557-1559`, `updateDerived`'s `s.q` ("the state's dynamic pressure"): `earth.density(s.t, s.r)`; `s.mach` on the table's speed of sound. My reading of the sentence (it names `:913-915`, the step's air, and "the state's dynamic pressure", which is `s.q`): put to the orchestrating session.
- `sim/ship-descent.ts:422-423` ("ship descent"): `earth.density(t, r)`.
- `rigid/runtime.ts:242-243` ("six-DOF", and through its runtimes "six-DOF debris"): `earth.density(time, r)` × the density factor, the table's speed of sound.
- `rigid/escape.ts:1072-1111` and `:1159` ("escape, its air at `:1065`, `:1152`"): the aerodynamics, the parachutes and the heat flux on `earth.density(t, r)`.
- `sim/crew-descent.ts:154-157` ("crew descent"): the opening load on `earth.density`; its drag flies through `sim/fall.ts`.
- `sim/fall.ts:42-45` ("`sim/fall.ts` … air where the site flies drag"): `earth.density(tt, r)` at each RK4 stage.
- `sim/module-entry.ts:251-252` ("`sim/module-entry.ts:255` (and its air)"): the drag at each stage; and its two heat fluxes, `:172` and `:261`, read as "its air" by the escape row's precedent (`:1152` is the escape's heat flux). Named for a ruling: if "its air" means the drag only, the two heat fluxes go back to the table.
- `sim/apollo-entry.ts:72`, `cmAerodynamics` ("Apollo's entry aerodynamics from 122 km, `:133`, `:308`"): `earth.density(t, r)`; through it the entry's flight, the guidance's prediction (`:135`) and `sim/apollo.ts:1242` (the service module after separation, below the entry interface).

*Drag added to a coast (`J2CoastOptions.drag`):*
- the point-mass coast (`simulation.ts:1163`): `{ area: frontalArea, mass: totalMass, densityFactor }`, `cd` undefined (the closure's slender curve, as the step it replaces).
- debris in orbit (`sim/debris.ts:747`): `{ area: d.area, mass: d.mass, cd: d.cd }`, no density factor (the debris in flight fly none today).
- the six-DOF's held coast (`sim/rigid-link.ts:177`): the stack's reference area (`snapshot.aero.referenceArea`), its mass, `cd` undefined, the flight's density factor.

*Unchanged:*
- every ambient pressure (the thrust's back-pressure, the tail-off, the stack's snapshot): `simulation.ts:561`, `:582`, `:588`, `:628`, `:885`, `:1284`; `frame.ts:404`, `:523`; `sim/burns.ts:114`, `:134`; `sim/rendezvous.ts:124`; `sim/rigid-link.ts:73`, `:96`; `sim/ship-descent.ts:299`, `:400`; `sim/debris.ts:439`, `:531`, `:770`; `rigid/debris-runtime.ts:278`, `:293`, `:365`, `:371`, `:521`, `:595`, `:612`, `:724`; `sim/return-guidance.ts:203`, `:215`, `:240` ("NRLMSISE-00 gives the density only").
- the return guidance's own drag (`sim/return-guidance.ts:174-176`, `:426-427`) and the six-DOF return's estimates (`rigid/debris-runtime.ts:302`, the terminal braking distance below 20 km; `:406-407`, the fins' steering q): "the vehicle's predictors take the field and keep their own drag".
- the planner's forecasts, the gates' measure, the rendezvous coasts, Apollo's entry aim and the replay's coast: no drag, as (c) left them (`physicalApsides`, `nextApsis` and the shooting functions ignore `drag`).
- *Unsure, left as it is, for a ruling:* `sim/apollo-entry.ts:87`, `limited` (the guidance's 5 g load test, table at the ellipsoidal height; not named; it decides at heights where the two airs agree in practice); `ui/equations-model.ts:69`, `:91` (the panel's fallback air for a frame with no record, the table at `frame.altitude`; the page holds no flight indices, and `tests/equations.test.ts` reads the orbit frame's "no air" from it).

**The equations panel's check of the step's air** (left by (c)): the panel checks the step's drag against `e.dynamicPressure` and `e.density`, which the record now takes from the air the step flew at its start (above); no panel code changed.

**Files outside the table:** `rigid/orbit-prediction.ts` (the interface's `J2CoastOptions.drag`, forced); `simulation.ts`'s `densityFactor` loses `private` (an `@internal` readonly), forced so that the held coast in `sim/rigid-link.ts` can fly the flight's factor, as the interface says.

### The probe, `93c4a35a` against the code

`flights.test.ts.txt` on both, `WL_ROUNDS=1`, `fleet,placement,lessons,apollo`, one after the other, each in a scratch worktree (`d/base` at `93c4a35a`; `d/head` at `93c4a35a` with this commit's code and the check, applied as one patch); `d/probe-93c4a35a.json`, `d/probe-head.json` in the scratchpad, compared by `d/compare.py`.
- **The gate:** 21 of 27 accepted at both, on the physical apsides, the same rows; every row's status, harness verdict and set of cut-off and special events unchanged. No NaN, no break-up.
- **Apsides** (osculating, all 27): median 0.73 m in perigee, 0.78 m in apogee; the largest `falcon9/leo/50` +373.7 m in perigee and −156.2 m in apogee (physical −102.1 / +57.0 m), `protonm/gto/50` −176.6 m in apogee, `sputnik8k71ps/leo/50` +153.0 m in apogee, `longmarch5/leo/50` +18.4 m in perigee; the rest within 15 m. Physical apsides: largest 102.1 m in perigee, 176.6 m in apogee. **Predicted** (air §1): at most 69 m and 114 m; the band, twice, 138 m and 228 m: `falcon9/leo/50`'s perigee is outside.
- **Nodes, Δv, times:** the node by at most 4.8e-4° (`atlasv551/leo/50`; air §1 1.4e-6°, floor 1e-4°: outside), the inclination 3.7e-5°; Δv left by at most 1.03 m/s (`h3/leo/50`; air §1 −0.02 to +0.01: outside); max-Q unchanged on every row (below 86 km); the last cut-off by up to 1.11 s (`electron/leo/50`), 0.53 s (`vulcan`), 0.41 s (`pslvxl/leo/50`) (air §1 0.10 s: outside).
- **Debris:** 163 pieces at both, every outcome and aliveness unchanged (paired by name and creation time). Impact points by a median of 3.3 m; the largest the fairings of `vulcan` (18.5 km, 5.6 s earlier), `atlasv551` (16.7 km), `h3` (15.1 km).
- **Placement and lessons:** every status and lesson verdict unchanged. `f9-leo` −450 m in apogee, `f9-leo-engine-out` +181 m; lesson B1 −451 m in osculating perigee (physical +30 / −65 m), A1 and R2 +424 m in apogee, P2 −137 m in perigee (physical +4 / −2 m), P1 +4.4 m; the stored placement figures' largest differences (`maxDiff`) the same at both.
- **Apollo 11:** the entry interface +0.0021 s against `93c4a35a` (predicted −0.008 s with July 1969's indices: inside the band and the 0.01 s floor), its state 9.7 m away; the events' keys unchanged, their times by at most 0.0097 s.
- **Time** (not a measurement): the fleet's 27 rows 26.1 s at `93c4a35a`, 42.7 s at the head.

### Stop: what moves the fleet beyond air §1, measured one change at a time

Air §1's switch Ac changed the closure's air alone (its coasts were Kepler conics without drag, and the step's start air, which the fairing reads, stayed on the table). Three scratch trees of the head, each probed as above (`d/s1`, `d/s2`, `d/s3`; outputs `d/probe-s1.json` to `s3.json`):

| Tree | Change from the head | Largest osc. Δ perigee / apogee | Node, Δv left |
|---|---|---|---|
| head | — | 373.7 m / 176.6 m | 4.8e-4°, 1.03 m/s |
| s1 | the step's start air (`simulation.ts:941`) back on the table | 12.5 m / 176.6 m | 1.3e-4°, 0.018 m/s |
| s2 | the point-mass coast without drag (`simulation.ts:1171`) | 374.9 m / 156.1 m | 4.8e-4°, 1.03 m/s |
| s3 | both | 12.5 m / 45.4 m | 1.9e-5°, 0.0015 m/s |

- **The step's air moves the fairing.** `checkFairing` judges the placard on the step's ρ and q, now NRLMSISE-00's at 107 to 110 km: Falcon 9's fairing goes at T+215.50 s where it went at T+218.25 s (108 km against 110 km), Sputnik's 8K71PS's at T+146.7 s against T+147.2 s (`d/diag/ev-*.json`, the events of four rows at both commits). The rows whose fairing falls above 86 km move with it: `falcon9`, `sputnik8k71ps`, `longmarch5`, `h3`, `atlasv551`, `vulcan`, `pslvxl/*`, the Falcon 9 placement and lesson flights; it is also where the fairings' impact points move 15 to 18 km. This is the plan's reading ((k) F: the fairing rule "in the terms (b) and (d) have given the step… ρ = `earth.density`… the placard jettisons fall at 109 to 119 km, where NRLMSISE-00 and the table differ"), but air §1 did not measure it.
- **The coast's drag moves the long coasts.** `protonm/gto/50` (burns at T+9,933 s, T+20,220 s, T+39,506 s) and `electron/leo/50` (two more revolutions since (c), ending near T+14,000 s): with drag on the coasts their burns come 0.07 to 0.18 s and 1.1 s earlier and Proton's apogee −177 m (+45 m without it). Air §1's coasts had none (the plan: "adds drag to three coasts that fly none today", "so that … (d)'s [figures compare] with air §1").
- **Without both, the closure's air alone (s3)** moves the fleet by at most 12.5 m in perigee (the failed `protonm/leo/50`) and 45 m in apogee, within air §1's 69 m and 114 m; Apollo the same +0.0021 s.

For the orchestrating session to rule: whether the two sites, which the plan's own sentences put in (d), are accepted with these figures. Nothing was tuned.

### The deliberate breaks

Each made once in the working tree on `sim/forces.ts`, `tests/astro-wl-closure.test.ts` run, then the file restored (compared byte for byte with a copy):
1. the closure above 86 km on the table (`air = atm.rho`): "above 86 km" red, 40 stage evaluations differing.
2. the closure's air held at the step's start time (`earth.density(t0, r)`): both cases red, 185 differing below 86 km and 33 above.
3. the air's height on the sphere at the closure (`alt = |r| − R_EARTH`): "below 86 km" red, 28 differing (above 86 km the speed of sound is the table's 1,000 K plateau, the same on either height).

### The runs

- The check file with the commit: `tests/astro-wl-closure.test.ts` 2 of 2 (with `astro-wl-coast` 5 of 5).
- The test files of the modules touched, a few at a time: 37 files, 558 tests, 551 pass; the 7 failing are all in the base's failing list: `rigid-orbit-prediction` 5 (Task 4's), `rigid-runtime` 1 (`:188`, against `gravityJ2`; its drag at 1 km passes), `falling-frames` 1 (the long flight's 5 s time-out, 8.3 to 8.6 s: the slow list). Passing among them: `equations`, `crew-descent`, `entry-heating`, `vostok-descent`, `launch-abort`, `fairing-rule`, `ship-descent`, `reentry`, `rigid-debris`, `debris-release`, `debris-replay`, `apollo-computed-guards`, `apollo-own-launch`, `abort-replay-arc`, `crew-dragon`, `monte-carlo`, `rigid-fleet`, `rigid-replay-arc`, `rigid-orbit-planning`, `target-plane`, `quickstart`, the six-DOF unit files.
- `npm run typecheck` with the check: 0 errors; `npm run build`: passes. The commit alone (the check file at its committed text): 0 errors (no signature a test calls changes: `drag` is optional).
- `tests/architecture.test.ts`, `tests/i18n-worker-path.test.ts`, `tests/astro-wl-constants.test.ts`: 27 of 27. `node --test tests/verification/*.test.mjs`: 127 of 127.
- The must-not-move witnesses `tests/eo-phy-6/propagator.test.ts`, `msis-order.test.ts`, `tests/msis.test.ts`, `astro-propagate-nature`, `astro-propagate-mean`, `tests/propagator.test.ts`: 80 of 80; nothing under `tests/eo-phy-6/ref/` or `tests/fixtures/astro/propagate/` touched.
- The probe on `93c4a35a` and the head, and on the three scratch trees, each once.

### Left for later

- The placard rule judged on the step's end state, and its landing ((k) F), which will move the fairings again.
- The speed: the fleet's flying time rises again (NRLMSISE-00 at every evaluation from 86 km, the coasts' drag); "Then", item 2.
- The rulings asked above: the two sites outside air §1's band; `updateDerived`'s `s.q`; the module entry's heat flux; `limited` and the panel's fallback air.

### Not run, not checked

`npm test`, anything heavy or fleet, the browser, `npm run budget`, the D-64 hash; the six-DOF flights (the probe's `sixdof` part was not asked for); the decay of an orbit to `evt.reentry` (no probed flight reaches it); `tests/eo-phy-6/apollo11.test.ts`, `historical-vehicles`, `fleet-defaults` (on the list; not run here).

### Group (d)'s hand-off (the orchestrating session, 2026-12-10)

On `claude/s20-wl` the code commit `5dec4ce8` (the implementer's `b76de6d`) is followed by (d)'s check commit `3bc521db` (from `9ba78beb`), pushed together. The implementer was stopped by the tool's usage limit at 00:04 UTC, after its probes, and resumed at 03:02 UTC; the commit's source is, byte for byte, the patch its probes ran on (`d/wip.patch` of 23:56 UTC against the commit's diff), and the check file in its tree is the check commit's.

**The probe**, checked by the orchestrating session from the implementer's two outputs (`d/probe-93c4a35a.json`, whose 27 hashes and other flights equal the orchestrating session's own run of the same code at (c)'s hand-off, and `d/probe-head.json`):
- **The gate:** 21 of 27 at both, the same rows, on the physical apsides; every status, verdict and event set unchanged; 26 of 27 hashes moved (`angaraa5/leo/50`'s does not: the flight is abandoned at 52 km). No NaN, no break-up.
- **Apsides** (osculating, the 25 rows in orbit): median 0.73 m and 0.78 m; the largest `falcon9/leo/50`'s perigee, +373.7 m (physical −102.1 m), `protonm/gto/50`'s apogee, −176.6 m, `sputnik8k71ps/leo/50`'s apogee, +153.0 m. The node at most 4.8e-4°, Δv left at most 1.03 m/s, the last cut-off at most 1.11 s. Predicted (air §1): 69 m and 114 m, so a band of 138 m and 228 m: **outside**, as the implementer says.
- **Debris:** 163 pieces at both, every outcome unchanged; impact points by a median of 3.3 m, the largest a fairing's 18.5 km (`vulcan/leo/50`). On `falconheavy/leo/50` the fairings now go at T+217.30 s, before the centre core separates at T+217.80 s, where they went at T+219.80 s, after it: the order of two events half a second apart, and of the pieces' numbers; no outcome changes.
- **Placement, lessons, Apollo 11:** every status and verdict unchanged; the Falcon 9 flights by up to 451 m; Apollo 11's entry interface +0.0021 s (predicted −0.008 s; inside the 0.01 s floor), its state 9.7 m away, its 64 events' keys unchanged and their times within 0.0097 s.
- **Without the two sites** (`d/probe-s3.json` against the base): at most 2.1 m in a perigee and 45.4 m in an apogee over the rows in orbit (12.5 m on the failed `protonm/leo/50`), the node 1.9e-5°, Δv left 0.0015 m/s: inside air §1's figures.

**Rulings** (the implementer's stop and its questions):
1. **The figures outside air §1's band are accepted as explained.** The measurement separates them into two sites that the plan's own text gives (d) and that air §1 did not switch: the step's air at its start, which the fairing's placard reads (Falcon 9's fairing at T+215.50 s for T+218.25 s, Sputnik's launcher's at T+146.7 s for T+147.2 s), and drag on the coasts above 140 km (Proton's and Electron's long coasts). With both put back, the rest is inside air §1's figures. Nothing is tuned.
2. **`updateDerived`'s `s.q` reads `earth.density`** (the plan: "the state's dynamic pressure and Mach above 86 km read `earth.density` and the table's speed of sound"). Accepted: the state shows the air the step flew. It carries no Monte Carlo factor, as before.
3. **The module entry's two heat fluxes** (`sim/module-entry.ts:172`, `:261`) read the air its drag flies. Accepted: one air for a body at an instant; the site table's own escape row counts a heat flux as "its air" (`rigid/escape.ts:1152`).
4. **Left on the table, and they stay:** `sim/apollo-entry.ts:87` (`limited`, the entry guidance's own 5 g test: a predictor keeps its own air, as the return guidance does, and below 86 km the two are one); `ui/equations-model.ts:69`, `:91` (the panel's air for a frame that carries no record: the page holds no flight indices). Both are named here for Task 3's reviewer.
5. **Outside the table's files, forced:** `rigid/orbit-prediction.ts` (the interface's `J2CoastOptions.drag`); `Simulation.densityFactor`, read by the held coast, no longer `private`. Accepted.
6. **The slow list:** `falling-frames`' long flight now takes 8.3 to 8.6 s on the implementer's machine against its 5 s (it was on the list). The fleet's flying time, 26.1 s at the base and 42.7 s at the head, is the speed work's (not a measurement).

**One deliberate break made again** by the orchestrating session on the implementer's tree (the closure's air above 86 km put back on the table, then restored and compared): the new case red, 40 stage evaluations differing, the implementer's figure. At the head, with the check commit, typecheck is clean and the check file passes 2 of 2.

**The hand-off run:** CI's run [48462091325](https://github.com/ROYIN001/Orbitlab/actions/runs/48462091325) on `7afb7875`. `typecheck` green; `build` red at the budget step only (`other chunks` +24.5 kB, `precache code` +23.3 kB: (d) adds 0.4 kB); the journeys skipped. **Shards 1 and 3 did not finish: each was cancelled at the `test` job's 30-minute limit** (`.github/workflows/ci.yml:75`). Shard 2 finished (11 minutes): 12 failing files, 52 cases, the same as before (d) case for case, and (d)'s new case passes.

| Head | Shard 1 | Shard 2 | Shard 3 (the job's whole time, s) |
|---|---|---|---|
| Task 2's (`0dddd5de`) | 714 | 461 | 890 |
| (a)'s (`2c60a453`) | 553 | 607 | 521 |
| (b)'s (`69cbee8c`) | 700 | 613 | 860 |
| (c)'s (`93c4a35a`) | 1,069 | 771 | 1,217 |
| (d)'s (`7afb7875`) | cut at 1,817 | 651 | cut at 1,816 |

What the two cut shards had reported, read from their logs against the complete run on `93c4a35a`, and what the orchestrating session then ran itself:
- **Shard 1:** every one of its 139 files had started; `mission.test.ts` (11 of 15 cases) and `watch-missions-flights-z.test.ts` (3 of 4) had not finished. **Shard 3:** 138 of 139; `watch-missions-flights-f.test.ts` had reported nothing, `rigid-return.test.ts` (1 of 2) and `watch-missions-flights-v.test.ts` (1 of 4) had not finished.
- **Those five files, run at `7afb7875` on the orchestrating session's machine** (one run, three workers, 945 s): 28 cases, 27 pass; the one failing is `mission`'s autotune case, the slow list's (933 s against 300 s; all 14 vehicles tuned).
- **Cases failing that did not fail before (d):** thirteen. Twelve are time-outs, each a flight-heavy case past its own limit: `design-ratings` "stops at its time and flight budgets" (5 s), `lesson-packs` "11.2, 12.2, 13.2 and 14.1 (circles)" (5 s), `lessons` "1.2 into the station's plane" (5 s), `physics-core` "delta-v budget closes (B14)" (5 s), `explore` "lightens an overloaded Soyuz" (5 s; it passed on the faster of (c)'s two runs), `explicit-guidance` "PEG puts a stage into its orbit and plane from far off it" (5 s), `panel-verdict` "is never 'ready' for a BEYOND_CAPABILITY row" (30 s), `ascent`'s Soyuz-2.1a, Electron and Falcon 9 to the ISS cases (30 s), and `fleet-defaults`' two 300 s cases (527 s and 556 s). The thirteenth is an assertion (ruling 7).
- **CI's wall times are not a measure of (d):** cases of the Orbit side that (d) cannot reach also ran longer on that run (`astro-propagate-nature`'s 159 s case in 245 s, `ballistic`'s 135 s case in 188 s), the workers sharing a busier machine. The probe's figure for (d) is the fleet's 26.1 s to 42.7 s.

**Rulings, continued:**

7. **`tests/physics-core.test.ts`, "fairing jettison placard"** (`:236`: 1,359.26 against `FAIRING_HEAT_FLUX_LIMIT`, 1,135): the test forms the heating at the jettison itself with the table's density (`atmosphere(altitude).rho`, `:226-227`), while the flight now judges its placard on `earth.density`, as the plan's (d) and (k) F say; at Falcon 9's 108 km the two airs differ. A mirror that (d)'s check commit should have moved (§6, "Deletions", *Mirrors that a frozen copy cannot keep*). **Ruled:** the check's to move. A reference author, on the checks' lineage and without the implementation, formed the heating with `sim.earth.density(sim.state.t, sim.state.r)`, every bound unchanged (`c2abad0`, cherry-picked as `d21b3afe`); it searched `tests/**` for another mirror of the kind and found none. At the head `physics-core`, `fairing-rule` and `chunk-retry` pass 47 of 47 and typecheck is clean.
8. **The slow list grows** by the twelve cases above (and keeps (c)'s). None is a stop; no limit is lengthened.
9. **CI's 30-minute limit** is a new fact: from (d) on, the hand-off run the owner's ก of 2026-12-09 chose cannot finish on two of three shards, and every later group will meet the same limit until the speed work. For (d) the reading was completed from the cut logs and the five files run locally (above). How the later hand-offs are read is put to the owner (2026-12-10): the answer-preserving part of the speed work brought forward, before (e); or the job's limit raised on this branch until the speed work; or the suite run locally again. No limit is changed without the owner's word.

**Group (d) is accepted as explained.** Next: (e), once the owner has answered.

## Task 3 (a), a fix after the journeys (2026-12-10)

**What failed.** All the browser journeys were run once on a local production build of `93c4a35a`. One of them failed, and it failed again when run alone: `af7-chunk-retry`, part 3. NAPA-2 is refused its solar history once, and that first run ends `failed` as it should. Run again, it also ends `failed`, with "Cannot read properties of undefined (reading 'from')" (requests for the chunk: 2, the second at `?retry=1`). Each tree below was built and its journey run once:

| Commit | What it is | Journey |
|---|---|---|
| `ef375870` | main's base of the package | pass |
| `0dddd5de` | Task 2's head | pass (the last) |
| `fd0f4717` | Task 3 (a) (its `tsc` fails in two test files that its check commit fixes; built with `npx vite build`) | **fail (the first)** |
| `2c60a453` | group (a)'s head | fail |
| `93c4a35a` | the head after (c) | fail |

**The mechanism.**
- `fd0f4717` brought `src/physics/flight-data.ts` into the build. Its `import SOLAR from '../data/solar-daily.json'` gives the history a second, static importer beside the page's lazy one. With two importers, the bundler emits the history as a shared chunk and names its exports itself.
- At `0dddd5de` the chunk ended `export{e as default};`, and the page read it with `import(\`./solar-daily-Bvt8ZPKr.js\`).then(e=>e.default),[],import.meta.url),e=>e.default)`.
- From `fd0f4717` the chunk ends `export{t as n,s as t};`: `n` is a namespace object the bundler builds (`e({ap:…,default:()=>s,…})`), and `t` is the history itself. There is no `default`. The bundler rewrote the page's first-load path to `import(\`./solar-daily-Cj3AozvS.js\`).then(e=>e.n).then(e=>e.default)`, but it left the retry's `pick`, `e=>e.default`, as written.
- AF-7's retry (`src/lazy-chunk.ts`) imports the chunk at a fresh address and hands the raw chunk namespace, `{n, t}`, to `pick`. A direct import of each built chunk shows the keys: `[ 'default' ]` at `0dddd5de` and `[ 'n', 't' ]` at `93c4a35a`.
- So `pick` returned `undefined`, and `lazyChunk` kept it. `measuredActivity(undefined, …)` then failed at `h.from` (`solar-series.ts:96`). Every later call on that page got the same `undefined`.

**The fix** (the orchestrating session's ruling on candidate A, made independent of the bundler's names).
- `src/orbit/solar-activity.ts` exports `solarDailyIn(namespace)`. It recognises a history by its own fields (`from` and `to` strings, `f107` and `ap` arrays) and looks in this order: the namespace's `default`; then the `default` of any of its exports; then an export that is itself a history. It hands back that very object.
- A namespace that holds no history throws a TypeError that names the solar history. It never returns `undefined`.
- `loadSolarDaily()`'s chunk is `lazyChunk(() => import('../data/solar-daily.json').then(solarDailyIn), solarDailyIn)`, so both the first load and the retry read their module through it. A load that hands over no history is therefore a failed load with a reason, and it is not kept.
- `lazyChunk`'s signature and behaviour are unchanged. Its header comment, which said a lazy chunk "exports only that", now says what was measured: a chunk with a second, static importer is shared, and the bundler names its exports.
- `solarDailyIn` lives in `solar-activity.ts`, which the page's start load already holds (`main.ts` → `ui/lifetime.ts`). No flying worker imports that module, so no worker gains a module or a byte: all 12 worker files have the same sizes as at `7afb787`.

**Not taken** (the ruling):
- B: no retry design was shown to work on Chromium 153.
- C1: about 207 kB of precache, and a size is the owner's decision.
- C2: changes the interface's synchronous `FLIGHT_DATA`.
- D: a wrapper's own import of the data chunk resolves to the address that already failed, so a refused data chunk stays dead; the journey asks for the data chunk at a new address.
- E: `vite.config.ts` is not this fix's to touch.

**Known and left.**
- `assessment-view`'s `lazyChunk` use (identity `pick`) keeps its shape only while nothing imports that module statically. At `7afb787` its chunk ends `export{q as datasetIds,…,ee as renderAssessment}` and the page imports it without a rewrite. That module is outside W-L's change.
- The page's lazy imports of `flight-data` (`.then(e=>e.t)` in the build) have no retry. They fall back to the table's data by design (group (a): "a load that fails flies the table's data and records it").

**Runs** (each once, on `wl-a-fix` with the reference author's six new cases applied uncommitted):
- `npx vitest run tests/chunk-retry.test.ts`: 13 of 13.
- `tests/activity.test.ts` 28/28, `architecture` 7/7, `astro-wl-data-reach` 4/4, `i18n-worker-path` 16/16, `lifetime-job` 5/5, `sky-import` 5/5, `sky-interval` 7/7, `sky-tour` 9/9, `sky` 4/4. With chunk-retry, 98 of 98.
- `npm run typecheck`: clean with the check file. Also clean with the check file set aside (`git stash` of that file alone, then restored; `cmp` identical).
- `npm run build`: exit 0.

**The built lines after the fix** (`npm run build`).
- The chunk is unchanged, `solar-daily-Cj3AozvS.js`, 206,985 B, ending `export{t as n,s as t};`.
- The page's lazy import now carries the same reader on both paths:
  ```
  function zT(e){if(typeof e==`object`&&e){let t=e;if(RT(t.default))return t.default;let n=Object.keys(t).map(e=>t[e]);for(let e of n){let t=typeof e==`object`&&e?e.default:void 0;if(RT(t))return t}for(let e of n)if(RT(e))return e}throw TypeError(`The solar history (src/data/solar-daily.json) is not in the module that was loaded`)}var BT=LT(()=>jn(()=>import(`./solar-daily-Cj3AozvS.js`).then(e=>e.n).then(zT),__vite__mapDeps([0,1]),import.meta.url),zT);
  ```
- `index.html`'s module preloads, by name without hashes, are the same 32 as a build of `7afb787`.
- The start load (the entry, the preloads and their static imports, 33 files at both) holds no `solar-daily`, `flight-data` or space-weather chunk.
- `src/orbit/solar-series.ts`: its code (`AP_OF_KP`, found only in that source file) is already in the base's start load, in `index-*`, `simulation-*` and `recheck-*`, and is equally there with the fix. The fix neither adds it nor removes it. It is recorded here against the plan's list for the D-38 step.
- Sizes (`vite build`), `7afb787` → fix: `index` 2,113.93 → 2,114.40 kB (gzip 636.33 → 636.48); `solar-daily` 206.98 → 206.98 kB; `flight-data` 16.53 → 16.53 kB.

**The journey**, once, alone, on that build: `af7-chunk-retry` passes (1/1, 30.3 s), all three parts.
- Parts 1 and 2: "test page: chunk requested 2 times; opened true (no query), ?retry=1".
- Part 3: the refused load ends `failed` ("Failed to fetch dynamically imported module: …/solar-daily-Cj3AozvS.js"); run again, `{"threw":null,"state":"done","reason":"","predicted":true}`.

**The deliberate break.** The retry's `pick` was put back on `.default` (`(m) => (m as { default: SolarDaily }).default`), then restored (`cmp` identical).
- No unit case goes red (chunk-retry 13 of 13). The unit level cannot take the fresh-address path, because that `import()` is the browser's.
- That tree was built once (`npx vite build`; the import reads `….then(e=>e.n).then(zT),…,e=>e.default)`) and the journey run once. It failed as at `93c4a35a`: NAPA-2 run again ended `failed`, "Cannot read properties of undefined (reading 'from')" (requests for the chunk: 2). The journey is the check that sees this.

**Not run, not checked.**
- Not run: `npm test`, heavy, fleet, the other journeys, `npm run budget`, `tests/validation/*`.
- Not checked: Firefox and Safari. On Safari the error names no address, so the retry calls `load()` again, which this fix reads through the same `solarDailyIn`.

### The orchestrating session's ruling and check of the fix (2026-12-10)

- **Ruled** from the seat's measurement (its first phase, no code): a defect of group (a)'s change, the fix as the section above gives it, the candidates not taken for the reasons there. The cases the fix is written to were added first by a reference author on the checks' lineage, to the interface `solarDailyIn` (`aa0cabe`: six new cases in `tests/chunk-retry.test.ts`, failing there for want of the function; the seven earlier cases untouched).
- **On `claude/s20-wl`:** the fix `4711b1f0` (the implementer's `81717fd`), then its check commit `0e58aede` (from `aa0cabe`), pushed together. At the head `tests/chunk-retry.test.ts` passes 13 of 13 and typecheck is clean (the orchestrating session's own run; with `astro-wl-data-reach`, `i18n-worker-path` and `architecture`, 40 of 40 on the implementer's tree).
- **The journey** `af7-chunk-retry` passes on a build of the fix, run once, alone (the implementer's log, read by the orchestrating session: NAPA-2 run again `done`, predicted); with the retry's reader put back, the same journey fails as before. The other 54 journeys were not run again: the fix touches one module of the Orbit side's loader, and every journey runs once more after (j), and on CI after the D-38 signature.
- **For the D-38 step** ("Then", item 4): the plan's list of what the start load must not hold names `src/orbit/solar-series.ts`, whose code is in the base's start load already through `solar-activity.ts`'s re-export; the data files are not. The list item is ruled on at that step.
- **Why CI did not see it:** the journeys have been skipped on every push since (a), with the budget red; this is the case the owner's ก of 2026-12-09 was made for.

## Task 3 (e)

The vertical (2.ก): the registry's list on `earth.vertical`, by the design of guide-NOTES (`c919a57`, "Mode by mode"). `GuidanceInputs` gains `plumb?: Vec3`, which `Simulation.stepFlight` sets to `earth.vertical(t, r)` at the position the guidance knows (`known.r`, the navigation's where it has one); without it every command is the one before (e), bit for bit (the check holds it against the frozen copy). The vertical rise flies the plumb line n̂; the kick turns from n̂ into the plane, `cos θ·v̂(1 − f) + sin θ·ĥ(1 − f)`, and its end test measures in that frame; a stored programme is measured from the geodetic vertical, `sin θ·v̂(λ) + cos θ·ĥ(λ)` with λ = max(0, 1 − (90° − θ)/Θ_f); the gravity turn's azimuth hold and pitch floor are measured in the geodetic plane frame (n̂_p, ĥ_p); the closed loop, PEG and IGM fly the radius as before. Each mode reports its pitch from the vertical it flies (the closed loop from the radius); the explicit guidance's readouts are on the plumb line. The attitude on the pad and the six-DOF's roll reference take the plumb line. On the local branch `wl-e` (from `claude/s20-wl` at `ec3c0fc8`), one commit, written against the group's check commit `2fa1d02b` (`tests/astro-wl-vertical.test.ts`, the frozen `tests/fixtures/astro/wl/legacy/guidance.ts`, a line of `tests/fixtures/astro/README.md`), applied to the working tree and not staged by the implementer.

**Θ_f = 1° is a new modelling constant** (answer 25 (ก)): `PROGRAMME_LEAN_FADE_DEG` in `src/physics/guidance.ts`, the pitch-over over which a stored programme's across-plane lean is faded out. It is W-L's, not a vehicle's figure.

**The group stops at its hand-off** on Task 3's "stop at once" conditions: the excluded row `angaraa5/leo/50`, which ended `evt.insertionAbandoned` at the base, now breaks up (`evt.structuralFailure` at T+291.4 s), and one of its debris pieces (the URM-1 core) is no longer made. V did not predict it. What moves it was measured one change at a time (below, "Stop"). Separately, the six-DOF Progress MS (`tests/rigid-soyuz-programme.test.ts`, on the expected-to-move list) loses 64 km of perigee to the in-plane part of the lean (below). `tests/linear-loop.test.ts` passes, its bound unchanged. Nothing was changed to meet any figure.

### The sites, listed before the code (at `ec3c0fc8`'s lines), and what each became

Every site in the four files that forms an "up", a pitch or a horizontal from the radius.

*`src/physics/guidance.ts`:*
- `:236` `enuFrame(inp.r)` and `:237` the downrange d̂ on the rotating azimuth: **stay radial**. They are the design's r̂ and d̂ ("d̂ … ⊥ r̂ (as now)"), from which ĉ = r̂ × d̂, ε⊥ = n̂·ĉ, n̂_p and ĥ_p are formed once per update (`inp.plumb ?? up`, so that without `plumb` all of them are r̂ and d̂ themselves).
- `:239` the command's default `dir = up`: the plumb line (every phase assigns it; no effect).
- `:258-261` the kick's end test (`dot(v, up)`, `dot(v, downrange)`): **the kick's frame**, v̂(1 − f) and ĥ(1 − f) (design: "The end test measures the velocity's angle from v̂(1 − f) and ĥ(1 − f)").
- `:486` the vertical rise (and a programme's 90° part): **the plumb line** (design: "n̂, unchanged: the stack stands on it").
- `:496-498` a stored programme: **the geodetic vertical with the lean faded over Θ_f** (design's row "Stored programme").
- `:502-505` the kick: **from the plumb line into the plane** (design's row "Kick").
- `:510` the gravity turn's fallback direction (no speed), `:520-523` the R-7 azimuth hold, `:527-532` the pitch-rate floor (`pitchNow`, `pitchMinRad`, the re-composed direction): **the geodetic plane frame** n̂_p, ĥ_p (design's row "Gravity turn"; plan: "the gravity turn's floors and azimuth holds").
- `:544` the gravity turn's reported pitch: **from n̂_p** (design: "the reported pitch from n̂_p"); `:559` the q·α placard's reported pitch: **from the vertical the mode flies** (v̂(1 − f) in the kick, v̂(λ) in a programme, n̂_p in the turn, the radius in the closed loop: "the reported pitch is on the same vertical the mode flies").
- `:278-482` `closedLoopDir` (`up`, `rHat`, `vz`, `vh`, `hDir`, the in-plane command) and `:86-99` `planeNormalThrough`: **stay radial** (design: "Closed loop (linear tangent): r̂, kept"; its targets are geocentric).
- `:582-611` `desiredVelocity` (orbital burns): **stays radial** ("the attitude in orbit", not on 2.ก's list).

*`src/physics/explicit-guidance.ts`:*
- `:442` (the plan's `:432`) `up = normalize(input.r)`, from which `standardPitchDeg` and `pitchDeg` are read: **the plumb line**, passed as the update's new optional `plumb` (the same vector the standard law receives), the radius without it ("the pitch readout on the same vertical"; the brief: "`explicit-guidance.ts:432`'s readout is on the geodetic vertical").
- `:181-182`, `:339-345` PEG's and IGM's `rHat` and their desired velocity: **stay radial** ("PEG and IGM stay radial").

*`src/physics/simulation.ts`:*
- `:896` (the plan's `:876`) the attitude on the pad each prelaunch step, `s.dir = normalize(s.r)`: **the plumb line**.
- `:315` the same attitude seeded at T−10 s (`dir: normalize(r)`): **the plumb line**, as the same site (the attitude on the pad before the first prelaunch step replaces it). Not named by line in the plan: put to the orchestrating session.
- `:953-954` the step's `up` and `vz`, `:413` the navigation's `vz`, `:1576` `s.vz`: **stay radial** (the vertical speed, `:926`, `:1534`).
- `:995` the explicit guidance's plane `iy` (`planeNormalThrough(normalize(known.r), …)`): **stays radial** (PEG and IGM).
- `:1021` `burnCommand(…, up)`: **stays radial** (orbital burns).
- `:1209` the Δv book's gravity loss, `sinGamma = dot(s.v, up)/|v|`: **stays radial** (the loss identity is written with the central term along the radius; not a guidance frame). Listed as unsure only in kind; left as it is.
- `:1331-1341` the landed body put on the surface: (b)'s (`:1293`), unchanged. `:1432-1433` the attitude in orbit: **stays radial** (`:1390`).
- New: `stepFlight` forms `plumb = earth.vertical(s.t, known.r)` once per ascent step and gives it to both guidances.

*`src/physics/sim/rigid-link.ts`:*
- `:62-67` `rigidSide()`, the launch-plane roll reference: **the plumb line at the pad** at T+0 (`earth.vertical(0, pad)`), from which east, north and the heading are formed. East is unchanged (n̂ lies in the pad's meridian); north and the side are now square to the plumb line on which the stack stands.
- `:78-80` the stack levelled on `earth.vertical(t, pad)`: (b)'s (ruling 8), unchanged, not doubled.

No file outside the four was changed.

### `tests/linear-loop.test.ts`

Passes, 16 of 16, bound unchanged. The diverging mode, printed from a scratch copy of the case (`e/linear-loop-head.txt` in the scratchpad): frequency `omega/m.growthFrequency − 1` = **−0.00496** (7.1400 against 7.1756 rad/s; bound 0.05), growth `sigma/m.growthRate − 1` = **−0.0245** (2.8362 against 2.9075 s⁻¹; bound 0.3). At `ce857823` (before (b)) the orchestrating session measured −0.00496 and −0.0248; after (b), +0.0507 and −0.204. With the vertical rise on the plumb line the stack's command at release equals its attitude on the pad, and the step that excited the mode is gone.

### The probe, `ec3c0fc8` against the commit

`flights.test.ts.txt`, `WL_ROUNDS=1`, `fleet,placement,lessons,apollo`, one after the other, each in a scratch worktree (`e/base` at `ec3c0fc8`; `e/head` at `ec3c0fc8` with this commit's source applied as one patch, `e/wip.patch`); outputs `e/probe-ec3c0fc8.json` and `e/probe-head.json` in the scratchpad, compared by `e/compare.py` (`e/compare-out.txt`).
- **The gate:** 21 of 27 accepted at both, the same rows, on the physical apsides; every accepted row's status, verdict and set of cut-off and special events unchanged. 27 hashes moved. No NaN. **One break-up: `angaraa5/leo/50`** (excluded; below).
- **Apsides** (osculating, the 25 rows in orbit at both): median 23.7 m in perigee, 161.0 m in apogee (43.9 m over both); the 16 gated `leo` rows' apogee, 4c's measure, median 45.4 m (V 0.24 km). Largest: `electron/leo/50`'s apogee +4.56 km (physical +205 m; it ends 295 s earlier, at T+13,708.5 s, its last correction a revolution's coast after the others), `protonm/gto/50`'s apogee +2.05 km, `soyuz21b/gto/50`'s −1.57 km, `vegac/sso/50`'s perigee −0.88 km, `angaraa5/leo/25`'s −0.70 km (V's largest 16.6 km, `protonm/gto/50`). Physical apsides: median 27.3 m, largest 0.71 km in perigee (`vegac/sso/50`) and 2.05 km in apogee (`protonm/gto/50`). **Inside V's band.**
- **Nodes, inclinations, Δv, max-Q, times:** the free node of the `leo` rows by a median of 0.18° (V 7.3°), largest `angaraa5/leo/25` 16.7° and `vulcan/leo/50` 15.6° (V up to 13.1°: within twice; these rows' inclination is their site's latitude, where the node is the most sensitive); the sun-synchronous rows' targeted node 1.6e-4° and 3e-6°. Inclination at most 0.0118° (`electron/leo/50`; V 0.0018°: **outside**, as is `angaraa5/leo/25`'s 0.0037°). Δv left −72.4 m/s (`angaraa5/leo/25`) to +47.9 m/s (`saturnv/leo/50`), median of the absolute 2.1 m/s (V −16 to +5: **outside** on those two rows and `vostok8k72k` +29.0, `longmarch2d` +25.9, `sputnik8k71ps` +18.3). Max-Q −199 Pa to +136 Pa. SECO by at most 6.05 s; the last cut-off by up to 295 s (`electron/leo/50`, above) and +73 s (`vulcan/leo/50`, its final correction).
- **Debris:** 163 pieces at the base, 162 at the commit. Two outcome differences: `angaraa5/leo/50` (the break-up: its URM-1 core is not made, its four URM-1 boosters still falling at the earlier end); `soyuz21a/leo/50`'s fourth booster now comes down at T+492.41 s, before the flight's end at T+492.66 s, where at the base it was still falling at the end (T+492.67 s) — the end-of-flight timing of (b)'s ruling 3 and (c)'s ruling 3, every booster on the ground at both. Impact points by a median of 3.5 km; the largest `angaraa5/leo/25`'s URM-2 (a nearly orbital stage, 7,692 km, 1,021 s earlier), then its URM-1 core and fairings (689 to 704 km), `vulcan/leo/50`'s first stage (396 km).
- **Placement flights:** every status as before (coast, coast, burn). `f9-leo` +1 m / −16 m, `f9-leo-engine-out` +2 m / −335 m, `soyuz-iss` −52 m / +854 m. The stored series' largest differences: `f9-leo-engine-out` thrust 755 kN (at T+520) → **2,019 kN at T+64** (below, "T+64 s"), `soyuz-iss` vInertial 68 → 74 m/s; `f9-leo`'s series are one sample shorter than the stored ones at both (133 against 136), so the probe gives no figure there; its largest thrust difference sits at T+64 at the commit.
- **Lessons:** every flight's target event as before; `tests/lesson-packs.test.ts -t "each point-mass pack lesson"` run on both trees: **the same three fail at both, on the same criteria** (A1 and R2: `a` 24,367.1 → 24,368.1 km against 24,406.9 → 24,407.5 km expected; P1: `period` 1,436.07 min against 1,430.3 → 1,428.5 min); 5 pass at both. **A1 does not change verdict**: it already fails at the base (it is on the base's failing list), so V's prediction "A1 failing" holds but is not a change. Figures: B1 +77 / −116 m, A1 and R2 −22 m / +1.36 km, A2 and R1 (Vega-C) −885 / +528 m, P2 +77 / −90 m, **P1 −35.1 km in both apsides** (35,673.6 → 35,638.5 km; ends 9 s earlier; V moved P1 by nothing it reported, ALL by −43 km: outside the band, read loosely).
- **Apollo 11:** the entry interface −0.0040 s (V +0.070 s), its state 94.7 m away; the 64 events' keys unchanged, their times by at most 11.98 s (a stage's impact).
- **Time** (not a measurement): the fleet's 27 rows 52.3 s at the base, 49.2 s at the commit.

### Stop: `angaraa5/leo/50` breaks up, measured one change at a time

At the base the row (excluded, a Briz-M stack flown out of Plesetsk) flies its gravity turn below 52 km and ends `evt.insertionAbandoned` at T+331.7 s; at the commit it breaks up at T+291.4 s (`evt.structuralFailure`, q 46 kPa, falling at 274 m/s). Its history: broken up at the package's base (T+179.4 s), after (b) at T+224.6 s, after (c) abandoned (ruling 2 of (c)): a row at the edge of its performance. Scratch probe `e/angara-probe.test.ts.txt` (the row as the fleet harness flies it, its state each second) on `e/head` with one change put back at a time (`e/variant.py`; the tree restored and compared with `e/wip.patch` after each):

| Tree | Change from the commit | Outcome |
|---|---|---|
| base | — | abandoned at T+331.7 s |
| commit | — | break-up at T+291.4 s |
| turn | the gravity turn's floor and hold back on r̂, d̂ | break-up at T+320.1 s |
| vert | the vertical rise back on r̂ | break-up at T+315.1 s |
| pad | the attitude on the pad back on r̂ | break-up at T+291.4 s |
| kick | the kick and its end test back on r̂, d̂ | abandoned at T+331.7 s, as the base |

**The kick's frame is the cause.** The kick ends when the air velocity is `kickAngle` (3.5°, `ba4572d`) from the kick's vertical; measured from v̂(1 − f) = n̂_p at its end, the angle is reached 0.1 s (one step) earlier than from r̂ (the plumb line's lean down the plane, ε∥). The turn's pitch floor, `90° − kickAngle − maxTurnRate·(t − kickEnd)` at 0.3°/s, then lies 0.03° lower from T+21 s to about T+55 s, where it binds (83.83° → 83.80° at T+30 s, 77.83° → 77.80° at T+50 s). From T+60 s the commit's flight runs flatter (T+150 s: 29.9 km against 30.1 km, climbing 260 against 268 m/s; T+200 s: 40.9 against 42.3 km), turns down at about T+240 s instead of climbing on to 52 km, and falls back into the air. This is the design as written (the end test in the kick's frame); nothing was tuned. For the orchestrating session to rule: whether this excluded row's outcome change is accepted as explained.

### Not stopped at, reported: what the lean costs the R-7's programme in six-DOF (`tests/rigid-soyuz-programme.test.ts`, on the list)

The Progress MS case (Baikonur, the cargo programme, six-DOF), printed from a scratch copy (`e/pm-probe.test.ts.txt`; outputs `e/pm-*.txt`):

| Tree | Core at T+287.4 s | Fairing at T+183.2 s | Progress at separation (osc.) |
|---|---|---|---|
| base | 142.26 km | 97.63 km | 182.9 × 212.3 km |
| commit | 141.48 km | 97.35 km | **118.8 × 228.3 km** |
| commit, programme back on r̂, d̂ | 142.26 | 97.63 | 183.0 × 212.5 |
| commit, programme with the in-plane lean ε∥ removed (the across lean still faded) | 142.26 | 97.63 | 183.0 × 212.5 |
| commit, vertical rise / pad attitude / roll reference back on r̂ (each alone) | 141.48 | 97.35 | 118.5 to 118.8 × 228.3 to 228.4 |
| commit, no `plumb` passed | 142.26 | 97.63 | 182.9 × 212.3 |

The across-plane part, faded over Θ_f, costs about 0.1 km; **the in-plane part ε∥ (the programme measured from the geodetic vertical, which 2.ก keeps) costs 64 km of Progress's perigee** and 0.78 km of the core's height at separation (the case's bound 141.5 km: 141.48 km; at the base the case already failed on the perigee, 182.9 against 193 km). By guide-NOTES ("Re-fitting the R-7 programme belongs to the historical-vehicle data step … Report it; do not change data here"), no data was changed. The point-mass R-7 rows move little (`soyuz21a/leo/50` +0.33 km in apogee, `soyuz-iss` −52 m / +854 m).

### Why the Falcon 9 placement flights' thrust jumps at T+64 s

A sampling of throttle chatter, not a change of the flight. Falcon 9's first stage flies its max-Q bucket (`maxQThrottle`: throttle 0.75 while q > 22 kPa, `guidance.ts`'s throttle line, a switch with no hysteresis). From T+58 s to T+67 s q rides the 22 kPa line and the throttle switches between 0.75 and 1 every 0.1 to 0.5 s (51 switches at the base, 50 at the commit, in 0.1 s steps; scratch probe `e/t64-probe.test.ts.txt`, outputs `e/t64-base.json`, `e/t64-head.json`). The 4 s series reads the telemetry at T+64 s: at the base that step is throttled (6,058 kN, q 21,995 Pa), at the commit it is not (8,077 kN, q 22,033 Pa); 0.25 × 8,077 kN = 2,019 kN, the jump, and the g-load sample with it. The time-averaged throttle over T+58 to T+67.5 s is 0.8537 at both. **It is there with the design's fade** (2,019 kN at T+64 on both flights) as under 4c's V: any change of the trajectory that moves q by a few tens of pascals at that instant flips that sample. Not changed (the bucket's switching is the vehicle data's and the throttle law's, not (e)'s).

### The deliberate breaks

Each made once in the working tree, the case run, the file restored and compared byte for byte (`cmp` with a copy in `e/breaks/`):
1. `plumb` radial (`Simulation` passing `normalize(known.r)`): `tests/linear-loop.test.ts` red, frequency 0.0507 against 0.05 ((b)'s figure); `tests/astro-wl-vertical.test.ts` stays green (it does not fly a `Simulation`).
2. the guidance ignoring `inp.plumb`: `astro-wl-vertical` (ii) red (22 of 22 states missed), (iii) the kick red (0.003357 rad = 0.192° from n̂, Baikonur's lean) and the programme red (|dir·ĉ| 0.003357); `linear-loop` red, 0.0507.
3. the lean not faded (λ = 1 throughout a programme): `astro-wl-vertical` (iii) "a stored programme at θ = 90° − Θ_f has no across-plane part" red, |dir·ĉ| = 0.002963.

### The runs

- `tests/astro-wl-vertical.test.ts`: 5 of 5. `tests/linear-loop.test.ts`: 16 of 16.
- `rigid-wind-guidance`, `explicit-guidance`, `ascent`: 30 tests, 28 pass; 2 time-outs, both on the base's list: `ascent`'s Soyuz-2.1a crew ship (41.8 s) and Electron (36.2 s) against 30 s (the slow list). `explicit-guidance`'s PEG case (on the list as a time-out) passed.
- The six-DOF lift-off files `rigid-simulation`, `rigid-guidance-attitude`, `rigid-staging-integration`, `rigid-flex-flight`, `custom-vehicle-rigid`, `baikonur-pads`, `astro-wl-contact`: 40 of 40. `rigid-soyuz-programme`, `rigid-event-boundary`, `rigid-control-clock`, `rigid-pointing`, `rigid-burn-alignment`, `rigid-runtime`: 40 tests, 36 pass, 4 fail, all on the base's list (`rigid-event-boundary` 2, `rigid-runtime` 1, `rigid-soyuz-programme` 1: above).
- The readers of the reported pitch: `mcp`, `telemetry-layout`, `replay`: 133 tests, 131 pass; `replay`'s two (Soyuz-2.1a's max-Q instant) on the list.
- `lesson-packs -t "each point-mass pack lesson"` on both trees: 3 of 8 fail at both, the same (above).
- `npm run typecheck` with the checks: 0 errors; `npm run build`: passes. The commit alone (the two new check files removed and the README at `ec3c0fc8`'s text): 0 errors (`plumb` is optional); the three files restored, `sha256sum -c` OK.
- `tests/architecture.test.ts`, `tests/i18n-worker-path.test.ts`, `tests/astro-wl-constants.test.ts`: 27 of 27. `node --test tests/verification/*.test.mjs`: 127 of 127.
- The probe on `ec3c0fc8` and on the commit, each once; the scratch probes above.

### Left for later

- The ruling on `angaraa5/leo/50`; the pad's seeded attitude at T−10 s (`simulation.ts:315`) taken as the same site as `:896`.
- The R-7 programme's re-fit for the geodetic vertical (the historical-vehicle data step), with Progress MS's 64 km.
- Falcon 9's bucket switching every step at q = 22 kPa (a throttle law without hysteresis): not (e)'s.

### Not run, not checked

`npm test`, anything heavy or fleet, `tests/validation/*`, the browser, `npm run budget`, the D-64 hash; the probe's six-DOF part; the HUD's and the charts' reading of the reported pitch (guide-NOTES' open point: what the HUD compares `pitchCmd` with) was not checked; `historical-vehicles` (Vostok-1 and Sputnik-1 fly the R-7's kick and programme; on the list) was not run; the slow-list time-outs were not run with raised limits.

### Group (e)'s hand-off (the orchestrating session, 2026-12-10)

On `claude/s20-wl` the code commit `7cfa3cb5` (the implementer's `e98aa01`) is followed by (e)'s check commit `601d046b` (from `2fa1d02b`), pushed together. The commit's source is, byte for byte, the patch its probe ran on (`e/wip.patch`). At the head, with the check commit: `tests/astro-wl-vertical.test.ts` 5 of 5, `tests/linear-loop.test.ts` 16 of 16, typecheck clean (the orchestrating session's own runs).

**Before it, the run on `ec3c0fc8`** (the fixes after (d)): CI's run [48468804621](https://github.com/ROYIN001/Orbitlab/actions/runs/48468804621). `build` red at the budget step only (`other chunks` +24.5 kB, `precache code` +23.8 kB, the journey's fix adding 0.5 kB to `index`). Shard 1 finished this time, in 1,715 s: 14 failing files, 27 cases, eleven files on the list, two slow (`design-ratings`, whose 8 s budget now stops Soyuz-2.1a's rating; `mission`'s autotune, 1,286 s), one held out, none outside; `physics-core`'s fairing case passes there and `chunk-retry` passes 13 of 13 in shard 2. Shard 2 finished in 1,296 s (651 s on the run before, a slower runner): the cases of the run before and three more time-outs (`rendezvous`' two TORU cases at 5 s, `d06-satellite-verdict`'s "offers the rockets that can fly it" at 60 s). Shard 3 was cut at 30 minutes again, with the same three files unfinished and no failing file outside the lists.

**The conditional re-check of (b)'s hand-off holds:** `tests/linear-loop.test.ts` passes again, its bound unchanged (frequency −0.00496 against 0.05, growth −0.0245 against 0.3; before (b) they were −0.00496 and −0.0248).

**The probe**, checked by the orchestrating session from the implementer's two outputs (`e/probe-ec3c0fc8.json`, whose 27 hashes equal (d)'s head; `e/probe-head.json`):
- **The gate:** 21 of 27 at both, the same rows; 27 hashes moved; no NaN. One excluded row breaks up (ruling 1).
- **Apsides** (osculating, the 25 rows in orbit): median 24 m in perigee and 161 m in apogee; the largest `electron/leo/50`'s apogee, +4.56 km, and `vegac/sso/50`'s perigee, −0.88 km. Predicted (switch V, no fade): median 0.24 km, largest 16.6 km: **inside**.
- **Outside V's figures** (the band is read loosely here): the inclination by up to 0.0118° (`electron/leo/50`); Δv left by −72.4 m/s (`angaraa5/leo/25`) to +47.9 m/s (`saturnv/leo/50`); the free node of `angaraa5/leo/25` by 16.7°; lesson P1 (the geostationary flight) −35.1 km in both apsides, with one correction burn fewer.
- **Debris:** 163 pieces, then 162: `angaraa5/leo/50`'s core is not made (ruling 1); `soyuz21a/leo/50`'s fourth booster is down 0.25 s before the flight's end where it was still falling at it (the end-of-flight timing of (b)'s and (c)'s ruling 3).
- **Placement, lessons, Apollo 11:** every status as before; no lesson changes its verdict (A1, P1 and R2 fail their packs' pinned figures at the base and at the commit alike: `lesson-packs`, on the list since (c)); Apollo 11's entry interface −0.0040 s, 94.7 m, its events' keys unchanged.

**The default-suite files that fly the R-7 and the six-DOF missions**, run by the orchestrating session on the implementer's tree to see whether a verdict changes (14 files, one run: the six `watch-missions-flights-*`, `rigid-soyuz-programme`, `custom-vehicle-soyuz-sixdof`, `historical-vehicles`, `lessons-history`, `quickstart`, `target-plane`, `rigid-mission-convergence`, `rigid-simulation`): 65 cases, 62 pass. The three failing are on the base's list (`lessons-history` 5.3; `historical-vehicles`' Mercury-Redstone 3; `rigid-soyuz-programme`, ruling 3). **No case fails that passed at the base; five that failed pass again:** Vostok-1's four cases of `historical-vehicles.test.ts` (the flown orbit on the flown timeline, the over-burn's backup cut-off into 168 × 314 km, the flight's own report, the way home) and Sputnik-1's flown orbit.

**Rulings:**
1. **`angaraa5/leo/50`** (excluded) breaks up at T+291.4 s (`evt.structuralFailure`) where after (c) it was abandoned at T+331.7 s. Measured by the implementer, one change put back at a time: only the kick back on the radial frame restores the earlier end. The kick's end test, in the kick's own frame as the design has it, ends the kick one 0.1 s step earlier; the turn's pitch floor then lies 0.03° lower from T+21 s to T+55 s, and this row, at the edge of its performance (broken up at the base and after (b), abandoned after (c)), falls back into the air. **Accepted:** a failed flight at both, the row stays excluded; nothing is tuned.
2. **The figures outside V's** (above): accepted as measured. V put the whole frame on the geodetic latitude with no fade; the design flown here is not V, and the plan reads this band loosely.
3. **The six-DOF Progress MS on the R-7's cargo programme** (`tests/rigid-soyuz-programme.test.ts`, on the list): at its separation 182.9 × 212.3 km before (e), **118.8 × 228.3 km** with it, the core 0.78 km lower at its cut-off (141.48 km against the case's 141.5 km). Measured by the implementer: the across-plane lean, faded over Θ_f, costs about 0.1 km; **the in-plane lean of the programme, measured from the geodetic vertical as 2.ก decides, costs the 64 km**; with that part alone taken out the flight is the base's. No data was changed (W-L tunes nothing but (b)'s kick; guide-NOTES leaves the programme's re-fit to the vehicle data's own step). **Ruled:** not a stop of the group (the file is on the list, and no default-suite verdict changes: above), and not accepted silently either: how far the lean moves the other six-DOF R-7 flights the app offers is being measured (the implementer, no code), and the figures go to the owner, whose decision 2.ก is and whose re-record table will carry the miss.
4. **The pad's attitude seeded at T−10 s** (`simulation.ts:315`) on the plumb line with the prelaunch steps' (`:896`): accepted, one site.
5. **The Falcon 9 placement flights' thrust at T+64 s** (the plan's question to this group): a sample of throttle chatter. From T+58 s to T+67 s the max-Q bucket switches the throttle between 0.75 and 1 every few tenths of a second as q rides its 22 kPa threshold; the series' T+64 s sample falls on a full-throttle step where it fell on a throttled one (2,019 kN, a quarter of the thrust). It is there with the design's fade as under V; the mean throttle over the span is 0.8537 at both. A switch without hysteresis, which §1.4 leaves for the package after W-L. Accepted as diagnosed.
6. **Vostok-1's point-mass flight is on target again** (and Sputnik-1's flown orbit): (c)'s ruling 1 recorded it as a historical miss for Task 4's table; from (e) it is not one. The table is made from the head run, so the row is what that run shows; the carried-forward entry is withdrawn.
7. **For Task 3's reviewer:** the plan's break "`plumb` radial" (the `Simulation` passing the radius) leaves `astro-wl-vertical` green, which flies no `Simulation`; `tests/linear-loop.test.ts` is the check that sees it (0.0507 against 0.05).

**The hand-off run:** CI's run [48476552919](https://github.com/ROYIN001/Orbitlab/actions/runs/48476552919) on `7be83737`. `typecheck` green; `build` red at the budget step only (`other chunks` +25.0 kB, `precache code` +24.2 kB: (e) adds 0.5 and 0.4 kB); the journeys skipped. Shard 1 finished (1,035 s): 12 failing files, 24 cases. Shard 2 finished (786 s): 12 files, 47 cases. **Shard 3 was cancelled at the 30-minute limit again**, with 138 of its 139 files reported: 9 failing files, 21 cases. The three files it had not finished (`watch-missions-flights-f`, no result; `watch-missions-flights-v`, 1 case of 4; `rigid-return`, 1 of 2) were run by the orchestrating session at the head: 9 of 9 pass (477 s).

Of the 33 failing files, 25 are on the list, 5 are slow (`ascent`, `explore`, `mission`, `falling-frames`, and `design-ratings`, whose 8 s budget stops Ariane 64's rating on this run), 2 are held out (`validation/timelines`, and from this run `validation/falcon9-webcast`: ruling 12) and **one is outside the list: `tests/debris-replay.test.ts`** (ruling 9). Against the run on `ec3c0fc8`, case by case:
- **Four cases fail that passed there**, none a time-out: `tests/d06-satellite-launch.test.ts:300` (ruling 8); `tests/debris-replay.test.ts:129` (ruling 9); `tests/fleet-defaults.test.ts`'s fleet row `h2a202/iss/90` and its "a retrograde apsis trim moves the apsis it was aimed at", which flies the same row (ruling 10). Shard 3 of the run on `ec3c0fc8`, cut as it was, had reported the last two as passing.
- **Seventeen cases pass that failed there.** Ten on their assertions: `linear-loop` (above); Vostok-1's four cases and Sputnik-1's flown orbit (`historical-vehicles`, ruling 6); `lessons.test.ts`'s 1.4 (ruling 11); `recovery-untargeted-events.test.ts:53` (ruling 11); `fleet-defaults`' "disagreements with the published callout" and `vostok-replay`'s point-mass cadence case (ruling 11). Seven that were time-outs there (`lessons` 1.2, `physics-core`'s B14, `d06-satellite-verdict`, `rendezvous`' two TORU cases, `explicit-guidance`'s PEG case, `ascent`'s Falcon 9 to the station): the slow list, which comes and goes with the runner.
- Every other failing case is the same, in the three shards as far as they reported.

Each of the three stops was measured by the implementer on its scratch trees, the base and the commit with one change put back at a time (no code, no commit; its files `e/two-stops.md` and `e/r7-sixdof-lean.md` in the scratchpad), and the two causes that are (e)'s were made again by the orchestrating session on a scratch tree of its own at `7be83737`, with the repository's own cases as the instrument: with the kick and its end test back on r̂ and d̂ (two lines of `guidance.ts`), both `h2a202/iss/90` cases pass; with the programme's in-plane lean alone taken out (the programme's vertical built on r̂, the across-plane lean still faded), `debris-replay.test.ts:129` passes, and on the unchanged head it fails as on CI.

8. **`tests/d06-satellite-launch.test.ts:300`** (the THEOS-2 class design on Vega-C from Kourou: no `evt.payloadSep`). **The flight is the same at both and on target** (judged 612.0 × 625.8 km, then 612.4 × 625.3 km; no correction after the shaping burn at either). Its verdict comes 0.23 s later, at T+3,160.04 s where it came at T+3,159.81 s, and the separation is scheduled 15 s after the verdict at both. The case's helper flies the recorder in 5 s advances and stops when `sim.done` is true between two of them; `Simulation.done` is true from the verdict on (`simulation.ts:697-703`: the status `orbit`, no tail-off), with the separation still scheduled. Before (e) the verdict fell inside an advance, whose next step ran on to the separation; now it falls 0.04 s past an advance's end and the loop stops there. Flown on, the commit separates the payload at T+3,175.04 s. No single change gives the base's flight back; the kick or the vertical rise back on r̂ pass only by moving the whole burn 42 s earlier. **Ruled:** not an outcome of the flight and not a defect of (e): where a flown flight's verdict falls against the helper's 5 s grid, the kind of (c)'s ruling 12. The file is on the list already; the case joins it. The helper's loop and the assertion are the check's and change only through Task 4's table **[owner signs]** (the row will propose: the helper flies on until the scheduled separation is flown). Known and left: `done` is true 15 s before a scheduled separation, today's behaviour.
9. **Soyuz-2.1a's cargo programme in the point mass: Blok I is no longer left in orbit** (`tests/debris-replay.test.ts:129`, outside the list; the point-mass counterpart of ruling 3). The case's flight (Progress MS, Baikonur, `iss`, recorded to 15 s after the separation):

   | | `ec3c0fc8` | the commit |
   |---|---|---|
   | The end of Blok I's burn | a commanded cut-off at T+532.13 s, `evt.parkingOrbit`, 155 × 238 km | **Blok I runs dry** at T+532.22 s (`evt.stageCutoff`, `evt.lowPerigee`), no `evt.parkingOrbit` |
   | The ship 15 s after the separation (osculating) | 154.7 × 237.9 km | 100.8 × 239.2 km |
   | The ship's raise burn, as scheduled | 81 m/s | 112 m/s |
   | Blok I as a piece | `orbit`, perigee 154.0 km | no outcome yet, perigee **98.3 km** (a piece is called `orbit` above 120 km, `sim/staging.ts:337`) |

   One change at a time: the programme back on r̂ and d̂, or its in-plane lean alone taken out, gives the base's flight back (154.5 km, Blok I in orbit at 153.8 km); the kick, the vertical rise, the turn and the pad's attitude do not. **The cause is ruling 3's: the programme measured from the geodetic vertical, its in-plane lean ε∥ (0.09° at Baikonur on this azimuth), which 2.ก keeps.**

   **Why the cargo flight and not the crew's** (the implementer left this open; read by the orchestrating session from its outputs): the cargo flight has no margin to pay with. In six-DOF its Blok I burns to depletion at the base, at the commit and with the lean taken out alike (the cut-off at T+532.08 s on all three, no Δv left at the separation), and in the point mass the base's commanded cut-off, at T+532.13 s, comes within 0.1 s of the stage running dry (the commit's stage, lit 0.03 s later, is dry at T+532.22 s). What the lean costs the open-loop part therefore comes off the insertion whole: the semi-major axis at the separation falls by 24 km in six-DOF, about 14 m/s of speed, and with it 64 km of perigee. The crew programme's flight has the margin: its closed loop cuts Blok I off 0.16 s later (T+526.30 → 526.46 s) on the same 200 × 240 km, and the ship docks at both, 0.8 s apart.

   **Ruled:** not a defect of (e)'s code (the design's stored programme, as written), and an outcome of a flown flight that the prediction did not have: Blok I's fate, the missing `evt.parkingOrbit` and the `evt.lowPerigee` on a flight the app offers. The ship still reaches its orbit at both (six-DOF: 34 kg more of its own propellant, 583 → 548 kg). guide-NOTES foresaw the kind ("if the in-plane part alone still costs Progress several km, that is the decision's physics … report it; do not change data here") and not the size. **Held for the owner's word**, with ruling 10: nothing is tuned, re-fitted or pinned before it. The file joins the list as held.
10. **`h2a202/iss/90`** (`tests/fleet-defaults.test.ts`: the fleet row "h2a202 → iss with 90 % payload (9000 kg) from tanegashima", and the retrograde-apsis-trim case on the same flight): accepted on the run on `ec3c0fc8`, **`evt.insufficientDv` and `evt.offTargetOrbit` with (e)**. A kick and gravity-turn flight, no stored programme:

   | | `ec3c0fc8` | the commit |
   |---|---|---|
   | The cut-off into the parking orbit | T+915.42 s, 136.8 × 765.2 km, 208.8 m/s left | T+919.98 s, 136.9 × **876.5 km**, **159.4 m/s** left |
   | The raise burn | asks 96 m/s, flown | asks 125 m/s with 78.5 m/s left: the stage runs dry at T+6,515.11 s, 411.7 × 590.1 km |
   | The end | `evt.targetOrbit`, **29.9 m/s to spare** | off target, nothing left |

   One change at a time at the commit: the kick back on r̂ and d̂ passes with 0.9 m/s to spare (190.1 m/s at the cut-off); the kick and the vertical rise together, 14.1 m/s; the vertical rise alone, the turn's floor and the pad's attitude do not pass. Over the 34 fleet rows at 90 % payload this is the only verdict that changes; three more lose over 30 m/s and keep more than 1.6 km/s (`angaraa5/gto/90` −71.0, `h3/sso/90` −47.6, `h3/iss/90` −42.4 m/s), and the next smallest margins rise (`atlasv551/iss/90` 41.4 → 61.9 m/s, `saturnv/leo/90` 69.3 → 142.3 m/s). **The cause is the kick's frame, as ruling 1's:** the kick turns from the plumb line into the plane and ends by its own frame, and a row with 29.9 m/s to spare no longer closes. **Ruled:** not a defect of (e)'s code, and a verdict of a flown flight that the prediction did not have (the probe's 27 rows fly 25 % and 50 % payloads; the 90 % rows are `fleet-defaults`' own). H-IIA 202 is outside S20's four families, and S20 §6 gives the two ways: the launcher adjusted only as far as needed to meet the rows it meets today, or the row pinned by name as a known miss and reported at the gate. W-L's plan has one adjustment, frozen at (b), and no seat chooses another. **Held for the owner's word.** The two cases join `fleet-defaults`' row of the list as held.
11. **Cases that pass again, each a value or a verdict that (c) or (d) had moved and (e) moves back:** `lessons.test.ts`'s 1.4 (the 18 t flight passes its lesson again; it had failed since (c)); `recovery-untargeted-events.test.ts:53` (Falcon Heavy's centre core is alive and burning in its landing burn's frame again: the step grid of (c)'s ruling 12 has moved once more); `fleet-defaults`' "disagreements with the published callout" (the list is the six it was); `vostok-replay`'s point-mass cadence case. Accepted as measured. The rows (c)'s hand-off carried to Task 4's table for the first two are what the head run shows, as ruling 6 says of Vostok-1's: the form (c)'s ruling 12 proposes for `:53` is still proposed, since the case passes or fails with the step grid.
12. **A second held-out file fails from (e):** `tests/validation/falcon9-webcast.test.ts`, one case, which the last complete run passed. Not read, as the plan has it: a held-out miss is a finding of the head run (Task 4, item 2), and nothing is fitted to it. Said here because the question of rulings 9 and 10 goes to the owner after this file was seen to fail, though without its content.
13. **The six-DOF flights on a stored programme** (ruling 3's measurement; each flown once at the base, at the commit and at the commit with the programme's in-plane lean taken out): Progress MS on the cargo programme is the only one that moves (ruling 9's figures; it still reaches its target orbit at all three). Soyuz MS on the crew programme docks at all three (T+12,320.0, 12,320.8 and 12,320.3 s; 199.7 × 240.1 km and 199.7 × 240.3 km at the separation). `soyuz21a/leo/50` and `soyuz21b/leo/50` in six-DOF keep their verdicts (the first fails at all three the same way, the second is accepted), apsides within 0.2 km and Δv left within 2 m/s. Apollo 11's parking orbit moves by 0.2 km, its cut-off by 0.02 s. With the in-plane lean taken out every flight is the base's within 0.2 km and 0.5 kg. No watch mission flies a Progress MS.

**Group (e) is held at its hand-off on rulings 9 and 10, which are the owner's**; everything else of it is accepted as explained. The question put to the owner on 2026-12-10, for both: pin the two flights by name at Task 4 and tune nothing in W-L (the plan's line, recommended); or adjust inside W-L, each adjustment frozen at its commit (the cargo programme's core pitches re-fitted by the procedure its own comment in `src/data/vehicles.ts` gives; H-IIA 202's kick as far as its row needs); or take the in-plane lean out of stored programmes until their numbers are re-fitted from sources, with H-IIA's row pinned. Whichever is chosen lands as a follow-up to (e) with its own check and run, as (a)'s fix after the journeys did. Group (f) changes no guidance and no flight model (the Sun of the LTAN on the Orbit side, and Launch's `raanFromLtan`), and its first step is a list made before any change: it is started on this head while the question is open.

Carried forward from this hand-off:
- **Held for the owner:** `tests/debris-replay.test.ts:129`, the six-DOF Progress MS of `tests/rigid-soyuz-programme.test.ts` (ruling 3), `fleet-defaults`' `h2a202/iss/90` (two cases).
- **Rows for Task 4's table [owner signs]:** `tests/d06-satellite-launch.test.ts:300` (ruling 8).
- **The slow list on this run** (nine time-outs and the rating budget): `ascent`'s Soyuz-2.1a crew ship (44.9 s against 30 s) and Electron (42.8 s); `explore`'s overloaded Soyuz (8.7 s against 5 s); `fleet-defaults`' two 300 s cases (477 s and 493 s); `mission`'s autotune; `falling-frames`' long flight; `rendezvous-transfer-fallback`'s "solved on every nominal flight"; `lesson-packs`' "11.2, 12.2, 13.2 and 14.1 (circles)"; `design-ratings`' 8 s budget.
- **CI's 30-minute limit** has now cut shard 3 on three runs in a row ((d)'s two and this one); the question put to the owner on 2026-12-10 (the speed work brought forward, or the job's limit raised on the branch, or a local run in a separate session) is open, and each hand-off meanwhile completes the cut shard locally, as here.

**After the hand-off (2026-12-10): the confirming run.** CI's run [48483016651](https://github.com/ROYIN001/Orbitlab/actions/runs/48483016651) on `5216f731` (the same code as `7be83737`; this hand-off's text). `build` red at the budget step only, the same figures. Shard 2 finished (672 s): 12 files, 47 cases, the same case for case. **Shards 1 and 3 were both cancelled at 30 minutes** on a slower runner (shard 1's reported case times sum to 3,784 s against 2,941 s on the run before). Shard 1 reported all 140 files, with `mission` (11 of 15 cases) and `watch-missions-flights-z` (3 of 4) unfinished, both complete on the run before; shard 3 reported its 138, as before. **No assertion fails that passed on the run before.** Five more time-outs, each at its limit's edge: `lessons.test.ts`'s 1.2 (5.4 s), 1.4 (5.2 s) and 3.1 (5.8 s) and `navigation.test.ts`'s "follows the truth with perfect sensors" (5.1 s) against 5 s; `ascent`'s Falcon 9 to the station (30.2 s against 30 s). New on the slow list: `lessons`' 1.4 and 3.1, `navigation`'s strapdown case.

## Task 3 (f)

The Sun and LTAN (3.ข): one LTAN, the true Sun of date in TEME with the Earth-orientation table, in Launch and in Orbit. Orbit's `raanForLocalTime`, `nodeLocalTime` and `meanSunRightAscension` and Launch's `raanFromLtan` and `resolveTarget`'s node for `raanMode 'ltan'` become calls of `src/astro/base/ltan.ts` with the date `{ a: jd, b: 0 }` and `src/orbit/eop-table.ts`'s `tableEop`. Built on `5216f731` (groups (a) to (e)); the check commit `1896c4f6` (part (iii) of `astro-wl: one LTAN`) is applied and not touched. Nothing is deleted: the four exports stay for the tests that import them until Task 4.

**Not stopped.** The prediction held: nothing on the flight side but the node of the four flights aimed at an LTAN (0.0097°, a launch time 2.3 s later, below); on the Orbit side exactly the cases of step 1's list, and nothing outside it among the files run. Three of the list's rows are in files the plan did not name (marked "not named" below). No must-not-move value moves.

### Step 1: the list, made before any change (at `5216f731`)

**By reading.** Every caller of the four functions in `src/`, `tests/`, `scripts/`: the plan's `orbit/presets.ts:27`, `orbit/lifetime-altitude.ts:101`, `orbit/applications-setup.ts:154`, `design/satellite-handoff.ts:54`, `design/requirement-trades.ts:237`, `ui/orbit/playground.ts:828` and `:1425`, `mission.ts`'s `resolveTarget` (`:464`); no other source file calls them. Not named by the plan, found by the grep: tests `d06-build-orbit-handoff.test.ts:193`, `d07-coverage.test.ts:50`, `d07-inverses.test.ts:41` (all pass at both, below), `scripts/audit-stage1/satellite.test.ts` (the brief names it); and the readers through `resolveTarget` on the flight side: `launchWindows` (`mission.ts:1220-1248`), `planMission` (`:1030`), `lessons/assessment/flights.ts:34`, `design/satellite-launch.ts:144` (`byLtan` sets `raanMode 'ltan'`), `ui/panel.ts`, `mcp.ts`. The orbit preset `sso` and the satellite templates NAPA-2 (22.5 h), THEOS-2 class (22.25 h) and `earthObs` (10.5 h) are the data that carry an LTAN; the Thai catalogue's `ltdn` goes through `thaiOrbit`.

**By a run.** Scratch tree `f/swap` (`5216f731` with the two source files pointed at `ltan.ts`, nothing else), against `wl-f` at the base (before any change to it). The files: an import walk (`f/walk2.mjs`, from `orbit/kepler.ts` and `physics/mission.ts` up through every importer) gives 326 default-suite files; 110 of them import `Simulation` (directly or through a helper under `tests/`) and name no LTAN, and are left out as the brief says (CI covers them at the hand-off, the probe below the flights aimed at an LTAN); **215 files** (`f/fileset-main.txt`; 216 with `scripts/audit-stage1/satellite.test.ts`, run under its own config) are kept, among them the 13 flying files that name an LTAN (`fleet-defaults`, `mission`, `historical-vehicles`, `panel-verdict`, `d06-satellite-launch`, ...). `tests/validation/*` and the heavy and fleet suites were not walked or opened. Results (`f/base-main.json`, `f/swap-main.json`, compared case by case by `f/cases.py`): at the base 9,282 cases, 25 failed (every one of them in `known-failing-cases-at-base.txt`, the check's (iii) among them); on the scratch tree 9,281, 30 failed. **Seven cases changed status: six passing to failing, and the check's (iii) failing to passing.** The same four time-outs at both. At both, the `d06-satellite-launch` THEOS-2 flight fails at `:300`, and `scripts/audit-stage1/satellite.test.ts` at `:142`, as before (ruling 8 of (e)'s hand-off); the audit script's evidence JSON was compared (below).

**The list: re-record rows for Task 4's table** (old = the pinned or base value, new = what the case gets with the true Sun; no bound, no assertion changed):

| # | Case, file and line | Pinned / base | Now | Named by the plan |
|---|---|---|---|---|
| 1 | `orbit-playground.test.ts:66`, "follows the mean Sun of the Astronomical Almanac" (`meanSunRightAscension(J2000)`) | 280.46° | 281.28839°; `:68` a tropical year later 280.46002° → 281.29029°; `:69`'s round trips stay exact (0 h) | yes (`:65-68`, retired with the function) |
| 2 | `orbit-playground.test.ts:80`, "agrees with the launch planner within the equation of time" (`worst > 10`, `< 17`) | worst difference over 2026 (5-day steps) 16.443 min | 0.000 min (the two are now one function) | yes (`:72-80`) |
| 3 | `orbit-playground.test.ts:88`, "stays put on a sun-synchronous orbit" (`< 1` min) | the preset's node local time 10:30 ± 0.00005 min at 30, 90, 180 d | +7.359, −8.723, −14.702 min (the preset turns at the mean Sun's rate; its local time by the true Sun follows the equation of time). `:92` (the ISS drift, `> 1`) 11.865 → 11.742 min, still passing | yes (`:88`) |
| 4 | `design-lessons.test.ts:256`, "a figure shown beside its bound": NAPA-2 with 0.07 m² of cells, power margin | 9.9572 % (a fail, "never shown as 10 %") | 10.3371 % (a pass, so `gradeDesign` says `pass` where the case expects `fail`) | **not named** |
| 5 | `design-lessons.test.ts:272`, "a figure that does not apply, in words": NAPA-2's `sat.revisitMax` for Bangkok | null ("not seen once in 30 days") | 28.844 | **not named** |
| 6 | `lesson-packs-design.test.ts:158`, P6 hint 3: the closed-form eclipse at β = 0 less the orbit's worst eclipse (`< 60` s) | 53.267 s (2,126.436 less 2,073.169); typed eclipse 34.6 min | 67.202 s (2,126.436 less 2,059.235); 34.3 min | **not named** |
| 7 | `recheck.test.ts:259` and `:279` (already failing at the base, on the list): the re-check's counts | `{ match 1, borderline 1, differs 4, cannotRefly 0 }` | `{ 0, 0, 6, 0 }`: the two `class-power` design records differ (`sat.powerMargin` recorded 10.000000002 and 6.8312, re-checked 10.4306 and 7.2494; `sat.batteryDod` 13.0107 → 12.9372), and the imager's (`class-theos`) `sat.dataPerDay` 160.725 → 160.177 now differs too (`sat.lifetime` 19.468 → 19.545 years, `sat.dvMargin` 33.223 → 33.425, both already missing at the base) | yes (the re-check's counts, "derived again") |
| 8 | `d06-satellite-launch.test.ts:314` (and `:40`'s comment: "10.5 minutes on 1 October"), the node's offset between the design (mean Sun) and the flight (true Sun) | 2.588° (10.35 min) at 2026-10-01 22:00 UTC | 0.0069° (0.03 min). NAPA-2's case passes at both; THEOS-2's stops at `:300` at both, so `:314` is not reached there | yes (`:40`, `:314`) |

Cases that read the LTAN and pass at both with no pinned figure of their own (their assertions compare the code with itself): `d07-coverage.test.ts` (on the must-not-move table; hash unchanged), `d07-inverses.test.ts`, `d06-build-orbit-handoff.test.ts:193`.

**Presets, designs and fixtures: the derived node, old to new** (`f/fig-base.json`, `f/fig-swap.json`; inclinations and every other element unchanged; `f/fig.test.ts`, run as a scratch test in each tree):
- Preset `sso` (LTAN 10.5) at 2026-09-26 12:00 UTC (the playground tests' date): node 162.8069° → 160.6437° (−2.1632°). Local time of the node still 10:30 by construction.
- **The THEOS-2 record** (`tests/fixtures/recheck`'s design inputs are unchanged, bytes and hash): the node `designOrbit` derives for the THEOS-2 class design (LTAN 22.25 h) at the record's design date 2026-10-05: **347.4349° → 344.5795°** (−2.8554°); at 2026-10-01: 343.4923° → 340.9516°. NAPA-2 (22.5 h): 2026-10-01 347.2423° → 344.7016°; 2026-10-05 351.1849° → 348.3295°. `earthObs` (10.5 h): 2026-10-01 167.2423° → 164.7016°.
- `thaiOrbit` (`applications-setup.ts:154`) at 2026-09-26 12:00: THEOS-2 (mid of 10 to 10.5) 339.0569° → 336.8937°; THEOS (10) 335.3069° → 333.1437°. `circularOrbit` (`lifetime-altitude.ts:101`, SSO, LTAN 22.25 h, any height) 339.0569° → 336.8937°. `requirement-trades.ts:237` follows the same function at its `jd0`.
- In general: for one date the shift is the mean Sun's right ascension less the base's Sun of date (the equation of time, up to about 16.4 min): over 2026 at 5-day steps from −4.105° to +3.548°.
- **Launch's `raanFromLtan` / `resolveTarget`** (almanac Sun → base Sun of date; the same Sun the check holds to Skyfield): +0.0069° on 2026-10-01; over the years 1961, 1975, 2000, 2015, 2026, 2035, 2049 at 5-day steps from −0.0044° to +0.0130° (at most 3.1 s of the Earth's turn). That is the flight-side figure of the probe below.

**Must-not-move items that would move: none.** Statuses at the base and on the scratch tree are the same for `kepler`, `maneuvers`, `passes`, `overflights`, `power`, `d07-coverage`, `eclipse` (the 18 and the three on the list), `sgp4` and the propagator's references; the THEOS-2 scenario fixture and the other pinned files are not touched (`git status`). Of the Orbit figures checked against outside references only `d07-coverage` reads the LTAN, through its placement of the orbit, and checks a brute-force against a fast method on that one orbit.

### The sites, and what each became

- `src/orbit/kepler.ts`: `raanForLocalTime(hours, jd)` = `raanForLtan(hours, u, tableEop(u))` and `nodeLocalTime(raan, jd)` = `ltanOfRaan(raan, u, tableEop(u))`, `u = { a: jd, b: 0 }`, names and signatures kept; `meanSunRightAscension(jd)` = `raanForLtan(12, u, tableEop(u))` (the Sun's right ascension, the check's definition), its name kept for the tests that import it (**unsure, ruling asked:** the name says "mean" and the value is the true Sun's; the alternative is to leave the function on the mean formula until Task 4, which keeps `orbit-playground.test.ts:66-68` and `d06`'s `:316` meaning what they say but contradicts the brief's "become calls"; I followed the brief). `DEG` left the import (unused). `SUN_RATE` stays.
- `src/physics/mission.ts`: `resolveTarget` for `'ltan'` calls `raanForLtan(orbit.ltan ?? 10.5, u, tableEop(u))`, `u = { a: julianDate(launchTime), b: 0 }`; `raanFromLtan(date, h)` is the same call and stays for the tests (`orbit-playground`, `d06-satellite-launch`, the audit script); `sunRightAscension` left the import. `physics/mission.ts` now imports `orbit/eop-table.ts` (a forced import of the plan's own design; `tests/architecture.test.ts` passes; the start chunk grows by 70 bytes, 2,114.40 → 2,114.47 kB, since the table is already on the page).
- The callers `presets.ts`, `lifetime-altitude.ts`, `applications-setup.ts`, `satellite-handoff.ts`, `requirement-trades.ts`, `playground.ts` are unchanged: they call the two kept functions.
- No file outside the plan's was changed (`design/satellite-spec.ts` is a comment of the wording table, below; the plan names `satellite-launch.ts` and `kepler.ts`).

### Wording for the owner

No user-visible text (`src/i18n/*`, packs, lessons) says "mean" of the node's local time, so **no text in the three languages is changed**. The texts that did say it are code comments (English only):

| File and place | Before | After |
|---|---|---|
| `src/orbit/kepler.ts`, doc of `meanSunRightAscension` | "The mean Sun's right ascension at Julian date `jd`, rad: the fictitious Sun that keeps mean solar time, moving along the equator at `SUN_RATE` (its mean longitude, 280.460° at J2000.0 plus 0.9856474° a day — the Astronomical Almanac's low-precision solar formula)." | "The Sun's right ascension at Julian date `jd` (UTC), rad: the base's Sun of date in TEME (`sunOfDate`, src/astro/base/ltan.ts) with the Earth orientation of `tableEop`, the right ascension the local time of the node is counted from (12 h: the node pointing at the Sun). The name is the mean Sun's, from before the true Sun was made the one LTAN convention (plan S20-WL, 3.ข); the function stays, as tests still import it, until Task 4's re-record." |
| `src/orbit/kepler.ts`, doc of `nodeLocalTime` | "The mean local solar time at the ascending node, hours in [0, 24): 12 h when the node points at the mean Sun. This is the LTAN a sun-synchronous mission is specified by (Landsat's and Sentinel-2's 10:30 is at the descending node, twelve hours from this one). The launch planner's `raanFromLtan` (src/physics/mission.ts) aims at the true Sun instead; the two differ by the equation of time, at most about 16 minutes." | "The local solar time at the ascending node, hours in [0, 24): 12 h when the node points at the true Sun of date (`ltanOfRaan`, src/astro/base/ltan.ts, with the Earth orientation of `tableEop`). This is the LTAN a sun-synchronous mission is specified by (Landsat's and Sentinel-2's 10:30 is at the descending node, twelve hours from this one), and the one the launch planner's `resolveTarget` aims at: the Orbit tools and Launch read one Sun." |
| `src/orbit/kepler.ts`, doc of `raanForLocalTime` | "... at mean local time `hours` on Julian date `jd`, rad." | "... at local solar time `hours` (the true Sun's) on Julian date `jd`, rad." |
| `src/design/satellite-launch.ts:47-52` | "The local time is carried as it is, though the two do not read it alike: the Launch section aims a node's local time at the true Sun (`raanFromLtan`, src/physics/mission.ts), the design at the mean Sun (`raanForLocalTime`, src/orbit/kepler.ts), so the flight's node is the design's moved by the equation of time — up to about 16 minutes (4°), 10.5 minutes on 1 October (tests/d06-satellite-launch.test.ts measures it)." | "The local time is carried as it is, and the two read it alike: the Launch section aims a node's local time at the true Sun (`resolveTarget`, src/physics/mission.ts), the design at the same one (`raanForLocalTime`, src/orbit/kepler.ts), both through `raanForLtan` (src/astro/base/ltan.ts), so the flight's node is the design's, with no equation-of-time offset between them (tests/d06-satellite-launch.test.ts measures it)." |
| `src/design/satellite-spec.ts:45` (not named by the plan) | "the ascending node's mean local time, h (with `sso`)" | "the ascending node's local solar time, h (with `sso`)" |

Read and **left as they are** (the owner may want to see them): `ipst-earth-space.ts:108` (the plan's; the debrief already says "the app sets this crossing by the true Sun", in all three languages: it was true of Launch and is now true of the Orbit tools too); `ipst-earth-space.ts:44` (a learning-outcome title about mean solar time); `lessons/builtin/track6.ts:24` (the real THEOS-2 crosses at "approximately the same local mean solar time", a statement about the real satellite and the published 10:00 to 10:30: **unsure**, ruling asked) and `:41`, `i18n` `wsc.theos2.q.lst` (local mean time at a longitude, UTC + longitude ÷ 15°: another quantity); the comments of `satellite-handoff.ts:42` and `requirement-inverses.ts:179` ("the node keeps pace with the mean Sun": the J2 rate against the mean Sun's motion, which is true).

### The probe, `5216f731` against the commit

`flights.test.ts.txt`, `WL_ROUNDS=1`, `fleet,placement,lessons,apollo`, `--maxWorkers=1`, one after the other, each in its own scratch worktree (`f/base` at `5216f731`, 89 s; `f/head` at `5216f731` with this commit's source applied as one patch, `f/wip.patch`, 99 s); outputs `f/probe-base.json` and `f/probe-head.json`, compared by `f/compare.py` (`f/compare-out.txt`) and a row-by-row field comparison.
- **Flight side: not moved, but for the four flights aimed at an LTAN.** Of the 27 fleet rows, **25 are identical in every field but the timing** (status, verdict, hash, apsides, node, inclination, Δv, max-Q, cut-offs, every debris piece: bit for bit); the gate is 21 of 27 at both, the same rows; no NaN, no break-up change, 162 debris pieces at both with no outcome change. The placement flights (3) and 11 of the 13 lesson flights are identical; Apollo 11's entry interface 0.0 s, end state 0.0 m, events identical.
- **The flights that aim at an LTAN** (`raanMode 'ltan'`: the `sso` preset): `vegac/sso/50`, `pslvxl/sso/50`, and the lessons A2 solved and R1 solved (Vega-C to the sun-synchronous orbit). Their target node moves by +0.0097° (`targetRaan` 150.8333° → 150.8429° and 150.9568° → 150.9665°), the flight's node by +0.0097°; their launch time by **+2.32 s** and **+2.33 s** (`2026-09-15T13:50:02.777Z` → `13:50:05.097Z`, `17:08:27.750Z` → `17:08:30.077Z`; the window follows the node); apsides by at most 0.17 mm (perigee) and 0.07 µm, inclination by 7e-12°, Δv left by 5e-10 m/s, cut-off times by at most 5e-10 s, status and verdict (`orbit`, `evt.targetOrbit`) unchanged, no debris outcome changes; the two rows' hashes move (the launch instant). The cause is the whole of the figure: the almanac Sun of the launch against the base's Sun of date, 0.0097° on that date (the range above), moving the window by the Earth's rotation rate (240 s per degree).
- Timing, a note: the fleet's `ms` and the lessons' differ by the machine's load only.

### The deliberate break

"Orbit's function left on the mean Sun", on the scratch tree `f/swap`: `src/orbit/kepler.ts` put back to `5216f731`'s (the mean formula) with `resolveTarget` on the new call, the check file as in `wl-f`; `wl-f` itself was not touched for it. `npx vitest run tests/astro-wl-ltan.test.ts`: **(iii) red**, parts (i) and (ii) green (1 failed, 2 passed): "raanForLocalTime(0.25, 2461299) = 6.252026635194101, raanForLtan 6.231251423731992 (2026-09-15T12:00:00.000Z): expected 16880 to be +0" — 16,880 of the check's instants-by-hours-by-sites mismatch, the first at 2026-09-15 (a difference of 0.0208 rad = 1.19°, the equation of time that day). With the code in place the file passes, 3 of 3.

### The runs

- `npx vitest run tests/astro-wl-ltan.test.ts`: 3 of 3 pass (the check's three parts).
- `npm run typecheck`: clean, with the check in place; **and the commit alone**, the check file put back to its committed text (`git checkout --`) for the run: clean; the check restored from the aside copy and shown byte for byte the same (`sha256` `2f45b095b94c…`, `cmp` identical). `npm run build`: passes.
- `tests/architecture.test.ts`, `tests/i18n-worker-path.test.ts`, `tests/astro-wl-constants.test.ts`: 27 of 27. The i18n tests (`i18n-counts`, `i18n-loader`, `i18n-resolved-snapshot`, `i18n-thai-terms`, `i18n`, `profiles-i18n`): 45 of 48; the three failures are `i18n-resolved-snapshot`'s, on the list since (a) (the key `recheck.dataDiffers`); no i18n file is changed here. `node --test tests/verification/*.test.mjs`: 127 of 127.
- **The step-1 file set on the commit** (`f/head-main.json`; 215 files): 9,282 cases, 9,252 pass, 30 fail. Against the base: **exactly step 1's list moved** (the six cases of rows 1 to 6, and the check's (iii) failing to passing, 25 − 1 + 6 = 30). Every one of the 30 is either in `known-failing-cases-at-base.txt` or one of the six; the same four time-outs as at the base (`d06-satellite-verdict`, `fleet-defaults` ×2, `mission`'s autotune). `scripts/audit-stage1/satellite.test.ts` (its own config, `ORBITLAB_AUDIT_DIR=f/audit-*`): fails at `:142` at the base and on the scratch tree, as before; its evidence JSON moves exactly as the list says (the design's node less the launch's, 2.588° → 0°; the actual node's local time of its flights 22.324 h → 22.499 h and 22.063 h → 22.239 h; the flights' launch instants +1.6 s; the annual equation-of-time samples −14.2 to +16.4 min → ±0.04 min). The count is of the scratch tree, as the source of the commit is the same code (the comment of `raanFromLtan` was restored afterwards: comment only, `typecheck` re-run).
- **Speed, a note only** (one run each, the same 215 files, three workers, wall time): the base 26 min 49 s, the commit 24 min 50 s (sum of the files' own times 4,177 s and 4,353 s: the load of the machine decides at this size). The files that changed most: `fleet-defaults` 1,009 s → 1,070 s, `mission` 939 s → 978 s, `build-catalogue-matrix` 768 s → 785 s, `build-legacy-ratings` and `build-ratings-unfinished` 1.25 times (29 s → 36 s, 30 s → 38 s). No test reaches a time-out because of the change; no timeout is changed. The speed target is group (h)'s: `nodeLocalTime` now calls `sunOfDate` (`framesAt` and the Sun) on every call, and `ui/orbit/playground.ts:1425` calls it once per displayed frame (the HUD's LTAN), which is where `sunTrack` belongs (group (h)).

### Left for later groups

- Task 4: the rows above (1 to 8), the re-check's fixture figures (`expected.json`, the results fixture; they derive from the design records at 2026-10-05), and the deletion of `meanSunRightAscension` and `raanFromLtan` with their last importers (`orbit-playground.test.ts`, `d06-satellite-launch.test.ts`, `scripts/audit-stage1/satellite.test.ts`).
- Group (h): the speed of `nodeLocalTime` and `raanForLocalTime` where a tool calls them in bulk (`sunTrack`).
- The expected-to-move list gains `design-lessons.test.ts` (`:256`, `:272`) and `lesson-packs-design.test.ts` (`:158`), and `tests/astro-wl-ltan.test.ts` leaves the red-by-design set.

### Not run, not checked

`npm test`, `tests/heavy/`, the fleet suites, the browser and `tests/validation/*` were not run or opened; the 110 flying files that name no LTAN were left out of the step-1 sets (CI's run at the hand-off covers them); the bundle budget (`scripts/bundle-budget.mjs`) was not run (the start chunk grew by 70 bytes, measured above); the Pages journeys. The lesson packs' JSON files (`public/lessons/packs`) were not regenerated; `lesson-packs.test.ts` is on the list for other reasons.

### Group (f)'s hand-off (the orchestrating session, 2026-12-10)

On `claude/s20-wl` the code commit `c5819650` (the implementer's `dad38fa`, middle tier) is followed by (f)'s check commit `a871694c` (from `1896c4f6`), pushed together. Started on `5216f731` while (e)'s rulings 9 and 10 wait for the owner: (f) changes no guidance and no flight model.

**Checked by the orchestrating session:**
- The commit's source is the patch its probe ran on (`f/wip.patch`) but for one comment (`raanFromLtan`'s, put back to its one line); the probe's base output has (e)'s head hashes, 27 of 27.
- At the head, with the check commit: typecheck clean; `tests/astro-wl-ltan.test.ts` 3 of 3; the files of the list (`orbit-playground`, `design-lessons`, `lesson-packs-design`, `d06-satellite-launch`, `recheck`, `d07-coverage`, `d07-inverses`): 100 cases, 91 pass, 9 fail: the list's six with the implementer's figures (281.2884°; 0 min; +7.359 min at 30 days; `pass` for `fail`; 28.8437; 67.2015 s), `recheck`'s two (on the list) and `d06-satellite-launch.test.ts:300` ((e)'s ruling 8).
- The source callers of the kept functions are the seven sites the plan names and no other (`resolveTarget` calls `raanForLtan` itself); `meanSunRightAscension` and `raanFromLtan` have no source caller left.

**The probe**, read from the implementer's two outputs (`f/probe-base.json`, `f/probe-head.json`) with the orchestrating session's own comparer:
- **The gate:** 21 of 27 at both, the same rows; no NaN; no status, verdict, event set or debris outcome changes; 162 pieces at both.
- **25 of the 27 rows are the same in every field**, hash included; the three placement flights, Apollo 11 and 11 of the 13 lesson flights likewise.
- **The four flights aimed at an LTAN** (`vegac/sso/50`, `pslvxl/sso/50`, lessons A2 and R1 as solved): the node +0.0097°, the launch 2.3 s later, the apsides by at most 0.17 mm, the inclination by 7e-12°; two fleet hashes move.

**Rulings:**
1. **The flight side.** Predicted: none (flights 4c switched no LTAN). Measured: the four flights above and nothing else. The cause is the whole of the figure: Launch's almanac Sun (`sunRightAscension`, a low-precision formula) against the base's Sun of date in TEME, 0.0097° apart on 2026-09-15 (between −0.0044° and +0.0130° over 1961 to 2049, the implementer's sweep), which moves the window by the Earth's turn. **Accepted as measured.** The two rows' hashes are among Task 4's 27.
2. **The list made before the change is the list that moved.** Six cases turn red, three of them in two files the plan did not name (`design-lessons.test.ts:256`, `:272`; `lesson-packs-design.test.ts:158`); the check's (iii) turns green; nothing else changes status among the 215 files run at the base, on the scratch tree and on the commit (9,282 cases). Every one reads the node a design derives from its local time (`raanForLocalTime`), which moves with the equation of time, between −4.1° and +3.5° over 2026. **Accepted:** the two files join the expected-to-move list, and the rows go to Task 4's table **[owner signs]**. Three of them are not a number to copy, and the table will say so: `design-lessons.test.ts:256` needs a design whose margin sits just under its bound again (0.07 m² of cells now gives 10.34 %, over it); `:272` needs a place or a window the design does not see (NAPA-2 now sees Bangkok within 28.8 days); `lesson-packs-design.test.ts:158` holds pack lesson P6's hint to within 60 s of the orbit's worst eclipse, and the two are 67.2 s apart on the new node, so either the bound or the lesson's design changes, with the pack.
3. **No must-not-move value moves:** the Orbit figures checked against outside references keep their statuses (`kepler`, `maneuvers`, `passes`, `overflights`, `power`, `eclipse`, `sgp4`, the propagator's), `d07-coverage`'s hash is unchanged, and the THEOS-2 scenario fixture's bytes are untouched; its derived node at the record's date, a row of this list as the plan has it, goes 347.43° → 344.58°.
4. **`meanSunRightAscension` returns the true Sun's right ascension under its old name** (the implementer's first concern). As the plan has it ("become calls of `src/astro/base/ltan.ts`") and as the check commit's message says of the two exports tests still import. It has no source caller; it and `raanFromLtan` are deleted with their last importers at Task 4. **Accepted.**
5. **Wording: no text in the three languages changes.** Five code comments are corrected, one in a file the plan did not name (`src/design/satellite-spec.ts:45`, a field's comment: accepted). Read and left, and right to leave: `lessons/builtin/track6.ts:24` says the real THEOS-2 crosses "at approximately the same local mean solar time", which is what a sun-synchronous orbit keeps (its node paces the mean Sun); `track6.ts:41`, `wsc.theos2.q.lst` and `orbit/overflights.ts` speak of the mean solar time of a place, another quantity. **For the owner's wording list at Task 4, as a note and not a change:** under 3.ข the node's local time the Orbit tools show for a sun-synchronous orbit now moves through the year with the equation of time (+7.4, −8.7 and −14.7 minutes at 30, 90 and 180 days for the preset), where it stood still; no lesson text says so yet.
6. **`src/physics/mission.ts` imports `src/orbit/eop-table.ts`**: the interface's own design ("LTAN takes the table, everywhere"); `tests/architecture.test.ts` passes; the start chunk grows by 70 bytes. Accepted.
7. **Speed, for group (h):** `nodeLocalTime` now costs a Sun of date (`framesAt` and the Sun) on each call, and `ui/orbit/playground.ts:1425` calls it once per displayed frame. Not a stop here (the plan measures the Orbit tools' speed in (h), where `sunTrack` belongs); carried to (h) by name.
8. **`scripts/audit-stage1/satellite.test.ts:142`** (its own config, in no CI job) fails at the base and at the commit alike: it flies `d06-satellite-launch`'s THEOS-2 flight through the same helper and asks for the separation. (e)'s ruling 8; it joins that row of Task 4's table.

**The hand-off run:** CI's run [48496165962](https://github.com/ROYIN001/Orbitlab/actions/runs/48496165962) on `0b1c1871`. `typecheck` green; `build` red at the budget step only (`other chunks` +25.0 kB, `precache code` +24.4 kB: (f) adds 0.2 kB); the journeys skipped. **All three shards finished** (1,324 s, 1,295 s and 1,349 s): 418 files, 37 failed; 11,294 tests, 99 failed (13 files and 26 cases, 15 and 52, 9 and 21). Twenty-nine files are on the list (`debris-replay` and `fleet-defaults`' `h2a202/iss/90` held for the owner), six are slow (`ascent`, `mission`, `falling-frames`, `rendezvous`, `d06-satellite-verdict`, and `design-ratings`' budget), two are held out, **none is outside**. Against the run on `7be83737`, case by case: the six cases of (f)'s list fail and nothing else does on an assertion (`orbit-playground` 3, `design-lessons` 2, `lesson-packs-design` 1); four more time-outs on shard 2, whose runner took 1,295 s where it took 786 s (`d06-satellite-verdict`'s two cases, 7.4 s against 5 s and 107 s against 60 s; `rendezvous`' TORU "docks by hand" 6.1 s and "misses a contact" 8.2 s against 5 s); three time-outs of the run before pass (`lesson-packs`' circles, `explore`'s overloaded Soyuz, `fleet-defaults`' "no flight breaks up after it has reported an insertion"). (f) does not slow `d06-satellite-verdict`: on one machine its two cases take 3.9 s and 61.9 s at the base and 3.7 s and 61.6 s at the commit (the implementer's two runs of the file set). New on the slow list: `d06-satellite-verdict`'s "is the setup panel's verdict…", `rendezvous`' "docks by hand".

**Group (f) is accepted.**

Carried forward:
- **Rows for Task 4's table [owner signs]:** the implementer's rows 1 to 8 (`orbit-playground.test.ts:66`, `:80`, `:88`; `design-lessons.test.ts:256`, `:272`; `lesson-packs-design.test.ts:158`; the re-check's counts, `{1, 1, 4, 0}` → `{0, 0, 6, 0}`, to be derived again at (h); `d06-satellite-launch.test.ts:314` and `:40`'s comment), the presets' and designs' derived nodes, the two `sso` rows' hashes.
- **Wording for the owner:** ruling 5's note.
- **For (h):** ruling 7.


## Task 3 (g)

The thrust law and the exits: one law, `engineThrustAt(e, p, level)` (`src/physics/nozzle.ts`), at every thrust site of inventory §1.4, in place of today's linear law times the throttle. Built on `0b1c1871` (groups (a) to (f)); the check commit `e9d51e23` (ten files) is applied and not touched (`sha256` of the ten recorded before the first edit and compared after every run: identical). Ported as new code from the ledger's `c6191ee` (the sites, the Build, the warning), `169b687` and `11b0cbb` (already in the tree with Task 2's modules, the data), `93423a5` and `7d5ef17` (the texts); `c6191ee`'s patch was applied with a three-way merge and the six conflicts (imports and the `th.ts` neighbours) resolved by hand against this tree's `earth`, `groundPointEci` and `stillAirVelocity`.

**Stopped.** No prediction for this group; its figures are below, in full. One row's outcome changes: **`angaraa5/leo/50` (an excluded row, already `failed` at the base) breaks up at T+192.0 s instead of T+291.4 s, before the strap-ons separate, so its four debris pieces no longer exist.** Measured one site at a time (below): the cause is the core's steady-thrust line in `VehicleModel.thrust`, RD-191 throttled in the air. Nothing was changed to get past it; the commit is the law at every site, as the brief asks. Also reported: one assertion outside the eleven marked ones and outside the known-failing file (`physics-core` "records how far each ground-lit engine is from its quoted sea-level Isp", a consequence of Raptor 2's catalogue value), and one i18n count case.

### The sites, listed before the code (by grep at `0b1c1871`), and what each became

`git grep -n "thrustSL\|thrustVac\|engineThrust\|P0"` over `src/` (154 lines, kept as `g/thrust-grep-before.txt`), read line by line.

| Site (base lines) | Was | Became |
|---|---|---|
| `physics/vehicle.ts:215-223` `engineThrustSL`, `engineThrust` | `e.vacuumOnly ? thrustVac : thrustSL`; `F_vac − (F_vac − F_SL)·min(1, p/P0)` | `engineThrustSL(e) = engineThrustAt(e, P0, 1)`; `engineThrust` removed (the plan's "Deletions"); `engineThrustAt` and `nozzleFlow` imported, `engineThrustAt` re-exported |
| `vehicle.ts:251-255` `engineIsp(e, p)` | `engineThrust(e, p)/(G0·ṁ)` | `engineIsp(e, p, level = 1)` = `engineThrustAt(e, p, level)/(G0·ṁ·level)`; NaN for a non-finite `p` or `level` |
| `vehicle.ts:620-667` core, core tail-off, boosters, tail-off, hot stage | `n·engineThrust(e, p)·level` | `n·nozzleFlow(e, p, level).thrust` (steady), `n·engineThrustAt(e, p, level)` (tail-off); the steady flow with separated flow and past start-up is returned in `ThrustResult.separated` |
| `vehicle.ts:794` `tailoffDeltaV` | `engineThrust(e, p)·level·τ·fraction` | `tailoffImpulse(e, p, level, τ, from)`: closed form in vacuum, Simpson (24 intervals) in air, the law not being linear in the level |
| `vehicle.ts:1187`, `:1190` `liftoffThrust` | `engineThrustSL(·)·solidProfile(0)` | `engineThrustAt(·, P0, solidProfile(0))` (the profile is a level through the law) |
| `vehicle.ts` (new) | | `SeparatedEngine`, `ThrustResult.separated`, `tailoffImpulse` |
| `physics/simulation.ts:1200-1206` (EOM record) | `runningEngines(...)` | `runningEngines(..., atm.p)`; `EomRecord.separated`; `reportSeparation` (event `evt.nozzleSeparation`, `warn`, once per group and flight) called after both thrust calls of the pre-launch and the flight step |
| `physics/eom.ts:61-85` `engineExitArea`, `runningEngines` | `(F_vac − F_SL)/P0` times the level | `engineExitArea` from `nozzle.ts` (re-exported), the whole exit area of an engine once it runs; the engines it really runs (`litEngines`); `separated` |
| `sim/ship-descent.ts:303`, `:404` | `engineThrust(e, p)`·`LANDING_PLAN_LEVEL`; `need/(engines·perEngine)` | `engineThrustAt(e, p, LANDING_PLAN_LEVEL)`; the least thrust at `minThrottle` through the law; the level that gives the thrust asked for is `engineLevelFor` |
| `rigid/debris-runtime.ts:265, 280, 352, 358, 508, 582, 599` (now `:278-293, :365-371, :500, :521-531, :595, :612`) | `engineThrust(stage.engine, p)·health` and `thrust/setThrust` as a ratio | `engineThrustAt(·, p, 1)` or at the level; the throttle that gives a thrust is `engineLevelFor`; `hoverSet` compares with the thrust at `minThrottle`; `rc.thrustSL` is the law at P0 and the throttle |
| `rigid/mass.ts:355, :371, :451` | `engineThrust(·, p)·throttle` | `engineThrustAt(·, p, throttle)` |
| `sim/return-guidance.ts:202, :213, :239` | inline `thrustVac − (thrustVac − thrustSL)·p` on `EntryBurnModel`/`LandingBurnModel` | the models carry `engine` (and `count`); thrust is `engineThrustAt`; `landingEngineCount(engineThrustSL(·), …)`; the landing level is `engineLevelFor` |
| `sim/debris.ts:429, :520, :771` (now `:452, :544, :786-808`) | inline `rc.thrustVac − (rc.thrustVac − rc.thrustSL)·pressure` | `recoveryThrust`, `recoveryLevel` (`rc.engines` × the law for `rc.engine`); `setRecoveryEngines` stores the count; `entryEngineCount`, `landingEngineCount` on `engineThrustSL(e)`; `Debris.recovery.engines` (`sim/types.ts`) |
| `dispersion.ts:144` | `thrustSL·f`, `thrustVac·f` | `thrustVac·f` and `thrustSL + (f − 1)·thrustVac`: the thrust factor moves the same newtons at sea level, the exit area `(F_vac − F_SL)/P0` the law reads is kept |
| `design/budget.ts:218` | `engineThrust(e, 0)·profile` | `engineThrustAt(e, 0, profile)` |
| `design/test-stand.ts:193` | `engineThrust(engine, p)·level` | `engineThrustAt(engine, p, level)`; `engineIsp(engine, p, level)`; `StandRun.separatedAt`; the comparison of a throttled engine's Isp in air is not made |
| `design/static-fire.ts:73`, `:118` | refusal `'vacuumOnlyAtPressure'` | removed: a vacuum engine fires in air with what its nozzle gives; `'solidShutdown'` stays |
| `ui/equations-model.ts:138-140` | `thrust = vac − p·Ae` checked; note `eq.note.vacuumOnly` | the check is skipped with `eq.note.separated` when the flow separates; `eq.note.noExitArea` where there is no exit area |
| `data/parts.ts:545` | Raptor 2 `thrustSL: 2300 * kN` | `2364166.0586573533` (see Raptor 2) |
| **Not named by the plan, changed (forced or ported):** `design/build-tour.ts:26, :101` (`engineThrustSL` → `engineThrustAt(e, P0, profile)`), `design/warnings.ts` and `design/warning-text.ts` (`vacuumEngineInAir`), `ui/build/stand-panel.ts` (the refusal box and the separated note), the three `src/i18n/*.ts`, `physics/nozzle.ts` (the non-finite rule and three comments that said "until (g) nothing calls it"), and two comments that named the removed function (`data/parts.ts:225`, `rigid/vehicle-data.ts:357`) | | |
| **Read and left as they are (vacuum figures, not the law):** `design/warnings.ts:270, :296` (acceleration at `thrustVac`), `sim/burns.ts:437`, `sim/apollo.ts` (`thrustVac` of the injection and the mixture shift), `sim/staging.ts:182`, `explicit-guidance.ts:89`, `mission.ts:1067`, `vehicle.ts:1139`, `simulation.ts:486, :736` (vacuum thrust figures of the planner and the events), `design/sizing.ts:240` (`engineThrustSL`, now the law at P0), `config/vehicle-spec.ts` (validation of the pair), `render/plume.ts` (a pressure ratio for the picture, not a thrust), `ui/build/part-card.ts` (shows the catalogue) | | |

No site is unsure.

### What was taken from each ledger commit, and what was not

- `c6191ee`, its `src/` files except `nozzle.ts` and `data/nozzles.ts` (Task 2's): all of them, as above. Not taken: its tests (the check commit's). The `evt.nozzleSeparation` event, ported with the simulation, adds a `warn` event to a flight whose engine runs separated at a steady level; RD-191 on Angara-A5's core reports it at T+17.6 s, 0.6 km (the probe's rows show it in `events`).
- `169b687`, `11b0cbb`: already in the tree (Task 2), unchanged here but for the NaN rule.
- `93423a5`, `7d5ef17`: the texts, taken as they are (the table below).
- Changed against the ledger: Raptor 2's thrust (below), and `engineThrustAt` and `nozzleFlow` return NaN for a non-finite `p` or `level` (the ruling at Task 2's gate; the ledger's law gave 0 for a NaN level and the vacuum thrust for a NaN pressure).

**The non-finite rule's case:** the check commit has no case for it (`grep -in "nan\|finite" tests/nozzle-law.test.ts` finds none for the law), so none is in this commit and I did not write one (a test file is not mine to touch). The change is in `nozzle.ts`; `engineIsp` also gives NaN. For the reference author: a case on `engineThrustAt(e, NaN, 1)`, `(e, 1e5, NaN)`, `(e, Infinity, 1)`, `(e, 1e5, Infinity)` giving NaN.

### Raptor 2

Exit area 1.9740 m² (the pair, 2,500 − 2,300 kN over 101,325 Pa) → 1.34058 m² (FAA, 25.718 in radius). Sea-level thrust `F_vac − p₀·A_e` = 2,500,000 − 101,325 × 1.3405768 = **2,364,166.0587 N**, written to the double the law gives (`thrustSL: 2364166.0586573533`, `parts.ts`): the plan's 2,364,166 N rounded to the newton would fail `design-static-fire`'s steady-state case, which asks `count × thrustSL` to be the stand's thrust exactly (`toBe`; Starship Super Heavy 33 engines: 78,017,479.94 against 78,017,478). The delivered sea-level Isp is 328.1 s against the quoted 327 s (0.3 %): Raptor 2 leaves the list of engines more than 2 % off (`design-static-fire` takes it as the check commit says), and **so `physics-core` "records how far each ground-lit engine is from its quoted sea-level Isp" fails** (`['Rutherford 2.6 %', 'Vulcain 2.1 5.0 %']` against its `['Raptor 2 2.4 %', …]`): an assertion the check commit did not mark among its eleven; it is a twelfth row of Task 4's table, `physics-core.test.ts` being on the expected-to-move list. Starship's fleet row moves (below). F-1 and Vulcain 2.1 keep their pair-implied exit areas, `NOZZLE_SOURCES` says why (no primary size found), as before.

### Wording for the owner

All of it the ledger's (`93423a5`, `7d5ef17`), none of it changed by me; text not listed is not changed. A removed key has no "after"; a new key has no "before". (Six keys are new, three removed; the key count of each language is +3.)

| Key | Lang | Before | After |
|---|---|---|---|
| `evt.nozzleSeparation` | en | (none) | "Nozzle flow separation: {engine} ({stage}) at area ratio {at} of {eps}, {alt} km up" |
| `evt.nozzleSeparation` | th | (none) | "การไหลแยกตัวในหัวฉีด: {engine} ({stage}) ที่อัตราส่วนพื้นที่ {at} จาก {eps} สูง {alt} กม." |
| `evt.nozzleSeparation` | ru | (none) | "Отрыв потока в сопле: {engine} ({stage}), степень расширения {at} из {eps}, высота {alt} км" |
| `tl.evt.nozzleSeparation` | en | (none) | "Nozzle flow separation" |
| `tl.evt.nozzleSeparation` | th | (none) | "การไหลแยกตัวในหัวฉีด" |
| `tl.evt.nozzleSeparation` | ru | (none) | "Отрыв потока в сопле" |
| `build.warn.vacuumEngineInAir` | en | (none) | "A vacuum engine is lit in the air: below about {h} its flow separates inside the nozzle, giving {sl} of its {vac} at sea level, with side loads it is not built for." |
| `build.warn.vacuumEngineInAir` | th | (none) | "มีเครื่องยนต์สำหรับสุญญากาศถูกจุดในอากาศ ต่ำกว่าราว {h} การไหลแยกตัวในหัวฉีด ที่ระดับน้ำทะเลได้ {sl} จาก {vac} และมีแรงด้านข้างที่หัวฉีดไม่ได้ออกแบบมารับ" |
| `build.warn.vacuumEngineInAir` | ru | (none) | "В воздухе включается высотный двигатель: ниже примерно {h} поток отрывается внутри сопла, у земли он даёт {sl} из {vac}, с боковыми нагрузками, на которые не рассчитан." |
| `build.warn.vacuumEngineOnPad` | en | "A vacuum engine is lit on the pad. Its nozzle is made for the near-vacuum high up and cannot work in the thick air at sea level: give it an engine made for the pad." | "A vacuum engine is lit on the pad: at sea level its flow separates in the bell, and the side loads would break a real nozzle. Use an engine made for the pad." |
| `build.warn.vacuumEngineOnPad` | th | "มีเครื่องยนต์สำหรับสุญญากาศถูกจุดบนฐานปล่อย หัวฉีดของเครื่องยนต์นี้ออกแบบมาสำหรับที่สูงซึ่งแทบไม่มีอากาศ จึงทำงานในอากาศหนาแน่นที่ระดับน้ำทะเลไม่ได้ ให้ใช้เครื่องยนต์ที่ออกแบบมาสำหรับจุดบนฐานปล่อย" | "มีเครื่องยนต์สำหรับสุญญากาศถูกจุดบนฐานปล่อย ที่ระดับน้ำทะเลการไหลในหัวฉีดจะแยกตัวจากผนัง และแรงด้านข้างจะทำให้หัวฉีดจริงเสียหาย ให้ใช้เครื่องยนต์ที่ออกแบบมาสำหรับจุดบนฐานปล่อย" |
| `build.warn.vacuumEngineOnPad` | ru | "На старте включается высотный двигатель. Его сопло рассчитано на почти пустое пространство наверху и не может работать в плотном воздухе у земли: поставьте двигатель, предназначенный для старта." | "На старте включается высотный двигатель: у земли поток в его сопле отрывается от стенок, и боковые нагрузки разрушили бы настоящее сопло. Поставьте двигатель для старта." |
| `build.refuse.vacuumEngineOnPad` | en | "A vacuum engine cannot be lit on the pad: its nozzle only works high above the air. The first stage and the strap-ons need engines made for sea level." | "A vacuum engine cannot be lit on the pad: at sea level its flow separates in the bell and the side loads would break it. The first stage and strap-ons need sea-level engines." |
| `build.refuse.vacuumEngineOnPad` | th | "เครื่องยนต์สำหรับสุญญากาศจุดบนฐานปล่อยไม่ได้ เพราะหัวฉีดทำงานได้เฉพาะที่สูงเหนือชั้นบรรยากาศ ท่อนแรกและบูสเตอร์ต้องใช้เครื่องยนต์สำหรับระดับน้ำทะเล" | "เครื่องยนต์สำหรับสุญญากาศจุดบนฐานปล่อยไม่ได้ ที่ระดับน้ำทะเลการไหลในหัวฉีดจะแยกตัว และแรงด้านข้างจะทำให้หัวฉีดเสียหาย ท่อนแรกและบูสเตอร์ต้องใช้เครื่องยนต์สำหรับระดับน้ำทะเล" |
| `build.refuse.vacuumEngineOnPad` | ru | "Высотный двигатель нельзя включать на старте: его сопло работает только высоко над атмосферой. Первой ступени и боковым блокам нужны двигатели для работы у земли." | "Высотный двигатель нельзя включать на старте: у земли поток в сопле отрывается, и боковые нагрузки разрушили бы его. Первой ступени и боковым блокам нужны двигатели для работы у земли." |
| `build.eng.stand.note.pad` | en | "Nobody publishes figures at this pressure: the model scales the thrust between the sea-level and vacuum figures in proportion to the air pressure, and the mass flow stays the same." | "Nobody publishes figures at this pressure: the model takes the air pressure times the exit area off the vacuum thrust; the mass flow stays the same." |
| `build.eng.stand.note.pad` | th | "ไม่มีใครเผยแพร่ค่าที่ความดันนี้ แบบจำลองปรับแรงขับระหว่างค่าที่ระดับน้ำทะเลกับค่าในสุญญากาศตามสัดส่วนความดันอากาศ ส่วนอัตราการไหลของมวลคงเดิม" | "ไม่มีใครเผยแพร่ค่าที่ความดันนี้ แบบจำลองหักความดันอากาศคูณพื้นที่ปากท่อออกจากแรงขับในสุญญากาศ อัตราการไหลของมวลคงเดิม" |
| `build.eng.stand.note.pad` | ru | "При таком давлении характеристик никто не публикует: модель берёт тягу между значениями у земли и в пустоте пропорционально давлению воздуха, а массовый расход не меняется." | "При таком давлении характеристик не публикуют: модель вычитает из пустотной тяги давление воздуха, умноженное на площадь среза; расход не меняется." |
| `build.eng.stand.note.throttled` | en | "The stand fired at {p} % throttle, so its thrust is not set against the full-thrust figures; its Isp is, because the model's Isp does not change with the throttle." | "Fired at {p} % throttle: its thrust is not set against the full-thrust figures, nor, in air, its Isp (the air pushes on the exit with the same force at any throttle). In vacuum the Isp does not change with the throttle." |
| `build.eng.stand.note.throttled` | th | "แท่นจุดทดสอบที่ระดับแรงขับ {p} % จึงไม่นำแรงขับไปเทียบกับค่าที่แรงขับเต็มที่ แต่เทียบแรงดลจำเพาะได้ เพราะในแบบจำลองแรงดลจำเพาะไม่เปลี่ยนตามระดับแรงขับ" | "จุดที่แรงขับ {p} % จึงไม่เทียบแรงขับกับค่าที่แรงขับเต็มที่ และในอากาศไม่เทียบแรงดลจำเพาะด้วย (อากาศกดปากท่อด้วยแรงเท่ากันทุกระดับแรงขับ) ในสุญญากาศแรงดลจำเพาะไม่เปลี่ยนตามแรงขับ" |
| `build.eng.stand.note.throttled` | ru | "Стенд работал на {p} % тяги, поэтому его тяга не сравнивается с характеристиками на полной тяге; удельный импульс сравнивается, потому что в модели он от уровня тяги не зависит." | "Тяга {p} %: тяга не сравнивается с полной, а в воздухе и удельный импульс (воздух давит на срез с той же силой при любой тяге). В пустоте удельный импульс от тяги не зависит." |
| `build.eng.stand.note.vacuumOnly` | en | "A vacuum engine's sea-level figures in the data are placeholders, not measurements, and the model never uses them." | "A vacuum engine's sea-level figures in the data are placeholders the model never uses: in air it gives what its nozzle really gives there." |
| `build.eng.stand.note.vacuumOnly` | th | "ค่าที่ระดับน้ำทะเลของเครื่องยนต์สำหรับสุญญากาศในข้อมูลเป็นเพียงค่าสมมุติ ไม่ใช่ค่าวัด และแบบจำลองไม่เคยนำไปใช้" | "ค่าที่ระดับน้ำทะเลของเครื่องยนต์สำหรับสุญญากาศเป็นค่าสมมุติที่แบบจำลองไม่ใช้ เมื่อจุดในอากาศจะได้แรงขับเท่าที่หัวฉีดให้ได้จริง" |
| `build.eng.stand.note.vacuumOnly` | ru | "Значения у земли для высотного двигателя в данных — заглушки, а не измерения, и модель их никогда не использует." | "Значения у земли для высотного двигателя — заглушки, модель их не использует: в воздухе он даёт то, что там действительно даёт его сопло." |
| `build.eng.stand.note.separated` | en | (none) | "Here the flow leaves the nozzle wall at area ratio {at} of {eps}: the bell beyond feels the outside air, which gives more thrust than a full nozzle. The side loads a real nozzle takes this way are not modelled." |
| `build.eng.stand.note.separated` | th | (none) | "ที่นี่การไหลแยกตัวจากผนังที่อัตราส่วนพื้นที่ {at} จาก {eps} หัวฉีดส่วนที่เลยไปรับอากาศภายนอก แรงขับจึงมากกว่าตอนไหลเต็มหัวฉีด แบบจำลองไม่ได้คิดแรงด้านข้างที่หัวฉีดจริงรับในสภาพนี้" |
| `build.eng.stand.note.separated` | ru | (none) | "Здесь поток отрывается от стенки при степени расширения {at} из {eps}: дальше на раструб действует наружный воздух, и тяга больше, чем у полного сопла. Боковые нагрузки настоящего сопла на таком режиме не моделируются." |
| `build.eng.stand.refuse.vacuumOnly` | en | "{engine} is a vacuum engine. Its nozzle is built for the near-vacuum of space and would not run full in air, so no sea-level figure is published for it and the model has none to fire it with: in air it would report its full vacuum thrust, which is wrong. It fires in the vacuum chamber only." | (none) |
| `build.eng.stand.refuse.vacuumOnly` | th | "{engine} เป็นเครื่องยนต์สำหรับสุญญากาศ หัวฉีดออกแบบมาสำหรับสภาพเกือบสุญญากาศในอวกาศ และจะทำงานได้ไม่เต็มที่ในอากาศ จึงไม่มีการเผยแพร่ค่าที่ระดับน้ำทะเล และแบบจำลองก็ไม่มีค่าให้ใช้ ถ้าจุดในอากาศ แบบจำลองจะรายงานแรงขับสุญญากาศเต็มที่ ซึ่งผิด จึงจุดทดสอบได้ในห้องสุญญากาศเท่านั้น" | (none) |
| `build.eng.stand.refuse.vacuumOnly` | ru | "{engine} — высотный двигатель. Его сопло рассчитано на почти полную пустоту космоса и в воздухе не работало бы на расчётном режиме, поэтому характеристик у земли для него не публикуют и в модели их нет: в воздухе она показала бы полную пустотную тягу, а это неверно. Его испытывают только в барокамере." | (none) |
| `build.eng.stand.toVacuum` | en | "Fire it in the vacuum chamber" | (none) |
| `build.eng.stand.toVacuum` | th | "จุดทดสอบในห้องสุญญากาศ" | (none) |
| `build.eng.stand.toVacuum` | ru | "Испытать в барокамере" | (none) |
| `eq.note.vacuumOnly` | en | "A vacuum engine: the model gives it no sea-level operating point, so no pressure term." | (none) |
| `eq.note.vacuumOnly` | th | "เครื่องยนต์สุญญากาศ: แบบจำลองไม่มีจุดทำงานที่ระดับน้ำทะเลให้ จึงไม่มีเทอมความดัน" | (none) |
| `eq.note.vacuumOnly` | ru | "Высотный двигатель: у модели нет для него режима у Земли, поэтому члена с давлением нет." | (none) |
| `eq.note.noExitArea` | en | (none) | "Equal sea-level and vacuum thrust in the data: no exit-area term." |
| `eq.note.noExitArea` | th | (none) | "ในข้อมูลแรงขับที่ระดับน้ำทะเลกับในสุญญากาศเท่ากัน จึงไม่มีเทอมพื้นที่ปากท่อ" |
| `eq.note.noExitArea` | ru | (none) | "В данных тяга у Земли и в пустоте одинакова: члена с площадью среза нет." |
| `eq.note.separated` | en | (none) | "The flow separates inside a nozzle: the bell beyond feels the outside air, so the thrust is above this full-nozzle formula." |
| `eq.note.separated` | th | (none) | "การไหลแยกตัวในหัวฉีด หัวฉีดส่วนที่เลยจุดแยกรับความดันอากาศภายนอก แรงขับจึงสูงกว่าสูตรนี้ที่ถือว่าไหลเต็มหัวฉีด" |
| `eq.note.separated` | ru | (none) | "Поток отрывается внутри сопла: за отрывом на раструб действует наружное давление, и тяга выше, чем по этой формуле для полного сопла." |

### The probe, `0b1c1871` against the commit

`flights.test.ts.txt`, `WL_ROUNDS=1`, `fleet,placement,lessons,apollo`, `--maxWorkers=1`, one after the other, each in its own scratch worktree (`g/base`, 105 s; `g/head`, the base with this commit's source applied as one patch `g/wip.patch`, 115 s); outputs `g/probe-base.json`, `g/probe-head.json`, compared by `f/compare.py` (`g/compare-out.txt`). No prediction: the figures, as measured.

- **The gate: 21 of 27 at both, the same rows**; every row's status and harness failures (`fails`) are the same sets; no NaN in the head's output; 4 orbit-kind debris pieces and 136 impacts at both (a piece alive at the end: 22 → 18, the four of `angaraa5/leo/50`).
- **Hashes: all 27 rows' fingerprints change**. Per row, osculating (Pe, Ap) and physical apsides, node, inclination, Δv left, max-Q, and the largest shift of a recorded cut-off or burn event (m, °, m/s, Pa, s):

| Row | ΔPe | ΔAp | ΔPhysPe | ΔPhysAp | Δnode ° | Δinc ° | ΔΔv left m/s | Δmax-Q Pa | max cut-off dt s |
|---|---|---|---|---|---|---|---|---|---|
| soyuz21a/leo/50 | −0.05 | −382.31 | −0.05 | −383.00 | 0.000029 | 9e-8 | 0.0000 | −6.8 | 0.0014 |
| soyuz21b/leo/50 | 96.78 | −98.57 | 96.52 | −98.55 | −0.000002 | −1.0e-6 | −0.0275 | 0 | 0.074 |
| protonm/leo/50 | 46.59 | 8.28 | none | none | 0.000011 | 2e-7 | 0 | −8.0 | 0 |
| angaraa5/leo/50 (failed) | −863,247 | −13,089 | none | none | 0.0874 | −0.0036 | +1,877 | +20,100 | 0 (break-up 291.4 → 192.0 s) |
| falcon9/leo/50 | −168.59 | 103.90 | 83.34 | −20.19 | 0.000559 | −1.7e-6 | −3.2996 | −215.3 | 0.130 |
| falconheavy/leo/50 | 313.93 | −80.36 | −35.36 | 91.79 | 0.002914 | −3.5e-6 | −10.0424 | −411.4 | 0.400 |
| atlasv551/leo/50 | −0.30 | −17.85 | −0.50 | 0.49 | −0.005130 | −9.1e-6 | +1.7961 | −262.7 | 1.327 |
| vulcan/leo/50 | 0.28 | −3.42 | −0.70 | 0.59 | −0.011701 | 1.4e-6 | +7.7025 | −46.1 | 1.987 |
| ariane64/leo/50 | −193.29 | 182.52 | 131.35 | −183.37 | −0.011217 | 2.1e-5 | +12.7397 | +530.9 | 2.212 |
| vegac/leo/50 | 8.25 | −15.04 | −9.62 | 6.75 | −0.011955 | −2.8e-6 | +0.5983 | +559.3 | 9.095 |
| longmarch2d/leo/50 | 0.00 | −0.04 | 0.00 | −0.04 | 0 | 0 | 0 | 0 | 0 |
| longmarch3be/leo/50 | 0.11 | 0.02 | 0.04 | 0.04 | 0 | 0 | −0.0005 | 0 | 1.0e-4 |
| h2a202/leo/50 | 7.41 | −14.31 | −8.32 | −6.33 | 0.003015 | 7.1e-6 | +5.3865 | +88.4 | 0.670 |
| longmarch5/leo/50 | 0.05 | 0.01 | 0.02 | 0.02 | 0 | 0 | −0.0003 | 0 | 8.5e-5 |
| h3/leo/50 | 2.50 | −12.58 | −5.50 | −4.41 | 0.009652 | 2.9e-7 | +4.3675 | +66.8 | 0.592 |
| pslvxl/leo/50 | −22.39 | −22.23 | −37.75 | −37.01 | 0.001673 | 2.39e-4 | +22.7470 | +558.7 | 5.730 |
| electron/leo/50 | −0.16 | 1.97 | 0.15 | 0.16 | 0.000007 | 4.4e-6 | +0.0002 | 0 | 0.099 |
| starship/leo/50 | 698.05 | 70.45 | 118.68 | 347.20 | −0.009079 | 1.0e-5 | +16.1017 | +67.7 | 0.293 |
| sputnik8k71ps/leo/50 | 0.00 | −0.96 | 0.00 | −0.96 | 0 | 0 | 0 | 0 | 0 |
| vostok8k72k/leo/50 | 0.00 | −2.69 | 0.00 | −2.69 | 0 | 0 | 0 | 0 | 0 |
| saturnv/leo/50 | 0.21 | 0.11 | 0.14 | 0.16 | 0 | −3e-8 | −0.0034 | 0 | 0.0010 |
| protonm/gto/50 | 20.63 | 286.05 | 20.86 | 286.19 | 0.000167 | −1.3e-5 | +0.0367 | −12.4 | 7.449 |
| soyuz21b/gto/50 | 0.03 | −249.63 | 0.04 | −249.63 | 0.000002 | 1e-8 | −0.0235 | 0 | 0.139 |
| ariane64/gto/50 | 216.97 | 4,182.83 | 216.50 | 4,189.47 | −0.002323 | 5.9e-6 | +11.5696 | +535.8 | 1.740 |
| vegac/sso/50 | 353.76 | −252.84 | 281.86 | −369.76 | −0.001469 | 8.5e-5 | +0.1129 | +557.6 | 0.150 |
| pslvxl/sso/50 | −11.03 | −9.79 | −26.04 | −67.64 | −0.002411 | −1.1e-5 | +22.1610 | +558.3 | 4.318 |
| angaraa5/leo/25 | 1,863.20 | −1,267.44 | 42.43 | −44.63 | 1.650928 | 0.0020 | −38.4392 | +583.8 | **51.681** |

- **The largest moves.** Apsis (the rows that reached orbit): ariane64/gto +4,182.8 m (physical +4,189.5), angaraa5/leo/25 +1,863.2 / −1,267.4 m, starship +698 m (Pe) and +347 m (physical Ap), vegac/sso +354 / −253 m. Δv left: angaraa5/leo/25 −38.44 m/s, pslvxl +22.75 and +22.16, starship +16.10, ariane64 +12.74 and +11.57, falconheavy −10.04, vulcan +7.70, h2a202 +5.39, h3 +4.37, falcon9 −3.30. Time: angaraa5/leo/25's parking-orbit burn ends 51.7 s later (T+929.8 → 981.5 s; its stage separation at 331.6 s and cut-off 761.2 → 761.0 s hardly move), vegac/leo 9.1 s, protonm/gto 7.4 s, pslvxl 5.7 and 4.3 s, ariane64 2.2 and 1.7 s, vulcan 2.0 s, atlasv551 1.3 s; max-Q +530 to +584 Pa for ariane64, vegac, pslvxl and angaraa5/leo/25, −411 Pa falconheavy, −263 atlasv551, −215 falcon9.
- **Debris:** 158 pieces at the base, 154 at the head: all 136 impacts at both, **the only outcome change is `angaraa5/leo/50`'s four pieces (above)**. Impact points: median move 0.89 km; largest: angaraa5/leo/25's URM-2 1,020 km (−133 s), its fairings 270 km (−54 s); then pslvxl 25.7 km (4.3 s), ariane64/gto 17.7 km, ariane64/leo 13.1 km, vulcan 9.2 km.
- **Placement flights (3):** statuses `coast`, `coast`, `burn` at both; f9-leo ΔPe +0.08, ΔAp +671.4 m, Δv −3.50 m/s; f9-leo-engine-out −2.8 / −394.6 m, −3.56 m/s; soyuz-iss −3.6 / −219.9 m, 0.00 m/s; the recorded series differ at most by: f9-leo none (identical samples); f9-leo-engine-out 4.3 m, 22 m/s, 0.24 Pa, 3.21 g, 2,019 N; soyuz-iss 13.1 m, 74 m/s, 0.26 Pa, 0.424 g, 0.274 kg, 34.7 N.
- **Lesson flights (13):** all `orbit`, all with the same events and target verdicts (`evt.targetOrbit`, or `evt.offTargetOrbit` for the wrong ones); B1 +671.7 / −244.6 m, B2 +34.7 / −35.1, A1 −12.7 / −3,952.3, A2 and R1 +353.8 / −252.8 (A2 wrong and R1 wrong the same), P1 +36,467 / +36,479 (a failed-to-insert lesson's end state at both: it moves with the flight's duration), P2 +20.7 / +182.1, R2 as A1; Δv −3.5 to +0.1 m/s.
- **Apollo 11:** entry interface +0.0127 s, end state 59.7 m, the same events, at most 0.050 s apart (point mass, from the pad: its Saturn V stages fly the law).
- Timing, a note only: the fleet's time 56.1 s → 62.3 s (the machine's load decides).

### Stop: `angaraa5/leo/50`, measured one site at a time

At the base the row (an excluded Briz-M stack, `failed`) breaks up at T+291.4 s (`evt.structuralFailure`, q 46 kPa, `evt.vehicleLost`), after the strap-ons separate at T+202.7 s. At the commit it breaks up at T+192.0 s, before them: max-Q arrives later (T+105.6 s, 27.3 kPa, against T+96.2 s, 25.9 kPa), the climb is lower from T+30 s (altitude 1.468 km against 1.475 at T+30 s, 5.34 against 5.43 km at T+60 s), `evt.nozzleSeparation` at T+17.6 s: the core's RD-191 throttled (`minThrottle` 0.3) in the air at 0.6 km runs with its flow separated (area ratio 23.5 of 37). RD-191 core, thrust law against today's linear law (kN, level:law/old): at sea level 0.9: 1,711/1,728, 0.8: 1,502/1,536, 0.7: 1,293/1,344, 0.6: 1,084/1,152; at 5 km 0.7: 1,372/1,400; at 14 km 0.7: 1,439/1,446. Scratch trees on the commit's source (`g/vcore`, `vboost`, `vtail`, `vall`; each only the named lines of `vehicle.ts` `thrust()` put back on the old law, `g/mkvar.sh`), the row as the fleet harness flies it (`e/angara-probe`):

| Tree | Old law at | Outcome |
|---|---|---|
| base | everywhere | break-up T+291.4 s, strap-ons separate T+202.7 s, max-Q T+96.2 s |
| commit | nowhere | break-up T+192.0 s, no separation, max-Q T+105.6 s |
| `vcore` | the core's steady thrust | **as the base: break-up T+291.4 s, separation T+202.7 s, max-Q T+96.2 s** |
| `vboost` | the strap-ons' steady thrust | as the commit (192.0 s) |
| `vtail` | the core's and the strap-ons' tail-off | as the commit (192.0 s) |
| `vall` | all five lines of `thrust()` | as the base |

`angaraa5/leo/25` (which reaches orbit at both) takes the same site: with the core's steady line on the old law its events are the base's to 0.1 s (max-Q T+87.5 s; the commit's T+92.2 s). So the whole of the row's change, and Angara-A5's, is the law on the throttled core. Not tuned.

### The landings

No fleet row lands a stage (the probe's debris: impacts and orbit pieces only; no `landed`). The default-suite files that fly a landing, once, on the commit: `recovery-return` (19 cases: 18 pass, the one failing, "diverts towards the target and against the drift over the ground", is in the known-failing file and fails at the base with the same figure, 18,548.97 against 1e-6), `rigid-recovery`, `rigid-return`, `ship-descent` (the three pass), `debris-impact-longitude`, `debris-release`, `crew-descent`, `reentry`, `plume-throttle`, `launch-abort`, `custom-vehicle`, `custom-vehicle-rigid`, `rigid-replay-arc` and `watch-missions-flights-a`, `-f`, `-g`, `-s`, `-v`, `-z` pass; `debris-replay` (Soyuz-2.1a's Blok I), `falling-frames` (the long flight to the station) and `historical-vehicles` (Mercury-Redstone 3) fail on cases that are in the known-failing file. No landing is lost or gained among them.

### The deliberate breaks

Both on scratch trees (`g/vcore`, `g/vgam`: the commit's source, the ten check files copied in, the committed tree untouched).
1. **Today's linear law at one flight site** (`vcore`, the core's steady thrust in `thrust()`): `npx vitest run` of `nozzle-law`, `monte-carlo`, `rigid-fleet`, `design-test-stand`, `design-static-fire`, `physics-core`, `design-warnings`: 19 red against 13 on the commit's tree. The cases red beyond the commit's: `design-static-fire` "fires a vacuum-only engine in air with the thrust its nozzle gives there" (101,800 against < 101,800), "…each sample at its own level", "pays for every newton-second … in vacuum, at the law's in air" (2,958.9757986 against < 2,958.9757986), "flies a throttled burn in air at the law's Isp, lower than at full thrust" (0.0363 against < 1e-12); `design-test-stand` "fires a vacuum engine in air with its nozzle separated" (347.94 s against < 295.8); `design-warnings` "fixedThrustOverAccel names exactly the stages the fleet flies over its acceleration limit" (falconheavy peaks 46.1 and 18.3 against 45); `rigid-fleet` "vegac puts the thrust the flight model flies into its chambers" (1.01165 against 1) and "pslvxl …" (1.01104).
2. **γ of the wrong family** (`vgam`: `NOZZLE_GAMMA` hydrolox 1.26 ↔ kerolox 1.22 swapped): `nozzle-law` 2 red (a vacuum engine at sea level: Merlin Vacuum and RL10C-1 from their geometry, 0.02785 against 5e-6; "closes the vacuum thrust with the geometry": Merlin 1D 0.2616 against < 0.25) and `astro-wl-nozzle` 1 red (worst 2.29e-2 against 1e-4 over 34 engines): 3 red, 21 pass.

### The sizes

`npm run build`, then `node scripts/bundle-budget.mjs` on the build's log, **reported, not gated**: the base (`0b1c1871`, built the same way) → the commit: `index-*.js` 2,114.5 → 2,114.7 kB (+0.2); `other chunks` 2,393.0 → 2,403.2 (+10.2; ceiling 2,368.0, over by 35.2 against 25.0); `precache code` 11,336.4 → 11,348.1 (+11.7; ceiling 11,312.0, over by 36.1 against 24.4); precache 12,455.1 → 12,466.9; initial load 3,920.4 → 3,930.8. **Two language chunks pass their ceilings with the new texts:** `ru-*.js` 598.5 → 599.1 kB (ceiling 599.0, +0.1) and `th-*.js` 764.7 → 765.5 (ceiling 765.0, +0.5); `en` is in `index`. No INEFFECTIVE_DYNAMIC_IMPORT.

### The runs

- The ten check files and `astro-wl-nozzle` (11 files): 267 pass, 13 fail. The 13: the **eleven** the check commit marks (`physics-core` 1, `monte-carlo` 2, `rigid-fleet` 1, `equations` 1, `data-consistency` 1, `design-static-fire` 3, `design-test-stand` 2), `design-warnings` "noLiftoff is the flight's evt.noLiftoff" (in the known-failing file; the same assertion and value at the base, 0.011537 against 0.01), and `physics-core` "records how far each ground-lit engine…" (the twelfth, above). `nozzle-law.test.ts` passes whole (all its cases, with every new statement of the other files); the new statements beside the eleven all pass.
- `npm run typecheck`: clean with the checks in place; **the commit alone**, the ten check files put back to their committed text (the nine `git checkout --`, `nozzle-law.test.ts` moved aside): one error, `tests/physics-core.test.ts(18,40)` TS2724, its import of `engineThrust`, which the commit removes and the check commit's text of that file replaces (as the check commit's message says: the check files travel with their code); the check files restored from the copies taken before the first edit, `sha256` of all ten and `cmp` identical, typecheck clean again. `npm run build`: passes.
- `tests/architecture`, `i18n-worker-path`, `astro-wl-constants`, `i18n-counts`, `i18n-loader`, `i18n`, `i18n-thai-terms`, `profiles-i18n`: 71 of 71. `i18n-resolved-snapshot`: 4 fail, the three on the list since (a) and the key-count case "holds the same number of keys in each language" (5,197 against 5,194: +3 keys, the table above), new here, a pinned value (Task 4's row). `node --test tests/verification/*.test.mjs`: 127 of 127.
- Files of the modules touched, a few at a time: `rigid-mass`, `rigid-debris`, `rigid-budget`, `design-explore-model`, `design-staging-model`, `design-stage-table`, `design-optimal-staging`, `design-readiness`, `design-review-model`, `monte-carlo-job-failures`, `recovery-panel`, `recovery-untargeted-events` (12 files, 147 of 147); `design-budget`, `design-build-tour`, `design-sizing`, `design-part-card`, `astro-wl-nonfinite` pass; the landing files above (18 files: 148 of 151, the three known-failing). Slow list: `physics-core` "delta-v budget closes (B14)" timed out at 5 s once (in the batch with `design-static-fire`, `design-test-stand` and `rigid-fleet`, as the known-failing file lists) and passed in the run of the eleven files; no timeout is changed.
- Not the default suite: `npm test` was not run.

### Left for later groups

- Task 4's rows: the eleven marked assertions and the twelfth (`physics-core`'s Isp list), `i18n-resolved-snapshot` (the digests and the count), every pinned flight value of the rows above (hashes of 22 rows), Raptor 2's catalogue thrust (Build's part card shows 2,364 kN), the lesson-pack, placement and Apollo figures above.
- To the reference author: a case for the non-finite rule (above); `physics-core`'s twelfth case, to be marked beside the eleven.
- To the orchestrating session: the ruling on `angaraa5/leo/50`; whether `evt.nozzleSeparation` (a `warn` event in the flight's log, ported as the ledger had it) is wanted in the recorded events; Raptor 2's thrust written as the double.

### Not run, not checked

`npm test`, `tests/heavy/`, the fleet suites, the browser, `tests/validation/*` (not opened); the six-DOF fleet rows (the probe's six-DOF part was not run: `sixdof` is not among the brief's parts); the bundle budget is red by design (above); the Build panel's rendering of the new notes and the warning in the browser; the lesson-pack JSON files; the 110 default-suite files that name no thrust site and no LTAN were not run (CI covers them at the hand-off).

### Group (g)'s hand-off (the orchestrating session, 2026-12-10)

On `claude/s20-wl` the code commit `9f8e2be1` (the implementer's `f8fa89c`, middle tier) is followed by (g)'s check commit `912cb426` (from `e9d51e23`) and a case owed to it, `39d832f0` (a reference author's `1142d24`, ruling 6), pushed together. The implementer stopped at its hand-off on `angaraa5/leo/50`; **the orchestrating session's own run of the fleet's acceptance grid, made before the push, found a second stop that the probe's rows could not show: `angaraa5/sso/25`, an accepted row, is lost** (ruling 2).

**Checked by the orchestrating session:**
- At the head, with the check commits: typecheck clean; the eleven files of (g)'s checks (`astro-wl-nozzle`, `nozzle-law` and the nine others): 281 cases, 268 pass, 13 fail: the eleven the check commit marks, `physics-core`'s Isp list (ruling 5) and `design-warnings`' `noLiftoff` (on the list, for (k)); every new statement of the law passes.
- The probe, from the implementer's two outputs with the orchestrating session's comparer: the gate 21 of 27 at both, the same rows; no NaN; 27 hashes move; one row changes its event set and debris (`angaraa5/leo/50`); the figures are the implementer's table to the digit (largest: apogee +4,183 m `ariane64/gto/50`, perigee +1,863 m and Δv left −38.4 m/s `angaraa5/leo/25`, node 1.65° and the end 51 s later on the same row). Lesson P1 flies one correction burn more and ends 36.5 km higher in both apsides (35,635 → 35,672 km), back where it was before (e); its verdicts in the packs are the hand-off run's to show (`lesson-packs` is on the list).
- **The fleet's acceptance grid** (`tests/fleet-defaults.test.ts -t "fleet acceptance with default guidance"`, on the implementer's tree): 131 rows, 2 fail: `h2a202/iss/90` (held since (e)) and `angaraa5/sso/25` (ruling 2).
- Both of the implementer's one-line measurements made again on a scratch tree of the orchestrating session's own (the core's steady thrust in `VehicleModel.thrust` back on the linear law times the level, nothing else): `angaraa5/leo/50` then breaks up at T+291.4 s after its strap-ons leave at T+202.7 s, as at the base (T+192.0 s at the commit); `angaraa5/sso/25` then passes its acceptance case, and fails it on the unchanged commit.

**Rulings:**
1. **`angaraa5/leo/50`** (excluded; failed at the base and at the commit) breaks up at T+192.0 s, before its strap-ons separate, where it broke up at T+291.4 s: its four strap-ons are no longer pieces. The cause is the law on the core's RD-191, held at 30 % beside its strap-ons (ruling 2). **Accepted**, as (c)'s ruling 2 and (e)'s ruling 1: a failed flight at both, the row stays excluded, nothing is tuned.
2. **`angaraa5/sso/25` is lost** ("angaraa5 → sso with 25 % payload (6125 kg) from plesetsk": accepted on CI's run on `0b1c1871`; with (g) `status failed`, `evt.insertionAbandoned` at T+693 s). Measured by the implementer (no code; its file `g/angara-sso25.md` in the scratchpad) and the deciding variant made again by the orchestrating session:

   | | `0b1c1871` | the commit |
   |---|---|---|
   | The strap-ons' separation, T+202.8 s | 58.1 km, 2,984 m/s, flight-path angle 12.7° | 46.1 km, 3,038 m/s, **6.6°** |
   | The core's cut-off, T+330.6 s | 136.2 km, apogee 162.8 km | 85.1 km, apogee **81.7 km** |
   | The second stage (URM-2, 4.2 m/s²) | climbs to 223 km, cuts off at T+761 s; Briz-M closes the orbit | tops out at 111 km at T+465 s and sinks under thrust; at T+693 s, 74 km, falling at 188 m/s, q reaches the 1.1 kPa of the abandon test |
   | The end | `evt.targetOrbit` at T+4,413 s, 604 × 596 km, 3,087 m/s left | abandoned, failed |

   **The cause, in the law and in the vehicle's data.** Angara-A5's core is held at `throttleWithBoosters` 0.3 from T+17.5 s (20 s after its ignition, at 0.6 km) until its strap-ons burn out at T+201.8 s. The law takes the air's pressure on the exit, p·A_e, off the thrust at every level, where the linear law took it in proportion to the level, and at that level near the ground the flow separates in the bell (`evt.nozzleSeparation` at T+17.6 s; separated to about T+55 s, 4.7 km): RD-191 at 30 % gives 510.7 kN at sea level against 576.0 kN (−11 %), 536.3 against 599.8 kN at 5 km, 582.5 against 613.7 kN at 10 km, 617.7 against 624.2 kN at 20 km. That is 66 kN of the stack's 8.3 MN over the first minute and a half, **8.6 m/s of speed by the separation**; the gravity turn, which follows the velocity, turns it into a path 12 km lower and 6° flatter there (the commit's stack is 54 m/s *faster* at T+203 s), and the weak second stage cannot lift it. With the core's steady thrust alone back on the linear law the flight is the base's in every figure (3,086.7 m/s left). The other Angara-A5 rows of the grid reach orbit at both (`leo/25` separates at 10.8° against 13.0° and keeps 3,520 of 3,559 m/s; `gto/25`, `gto/50`, `gto/90` within 2 % of their Δv left), and Falcon Heavy's six rows, the other vehicle with a core held beside its strap-ons (0.55, Merlin 1D), lose 10 m/s each with no change of path.

   **Ruled:** not a defect of (g)'s code: the law is the one the plan decides, held to the published formulas at each engine's minimum throttle by `astro-wl: the nozzle law`, at every site. **An accepted fleet row of one of S20's four families is lost, and the prediction ("none: the law was not flown") did not have it. Held for the owner's word**, with (e)'s rulings 9 and 10: nothing is tuned or pinned before it. Said with the question: the throttle step 20 s after ignition is the model's (the same rule for every vehicle with `throttleWithBoosters`), and group (k)'s item V moves that step by a tick and, by its own prediction, `angaraa5/leo/25`'s insertion apogee from 509 to 812 km, so Angara-A5's rows will move once more before Task 3 ends.
3. **The probe's figures** (no prediction: measured and ruled on): **accepted as measured.** The gate and every verdict of the 27 rows, of the placement and lesson flights and of Apollo 11 are unchanged; no landing is lost or gained in the default-suite files that fly one (the implementer's run: `recovery-return`, `rigid-recovery`, `rigid-return`, `ship-descent`, the six `watch-missions-flights-*` and eleven more). The flights move where an engine is throttled in the air or flies Raptor 2's new exit, as refs 4j led one to expect: the rows without throttling move by centimetres to metres (`longmarch2d`, `sputnik8k71ps`, `vostok8k72k`, `saturnv`).
4. **Raptor 2's catalogue sea-level thrust is written as the law's double** (`thrustSL: 2364166.0586573533`, where the plan writes 2,364,166 N). `tests/design-static-fire.test.ts`'s steady-state case holds a stand's thrust equal to the count times the catalogue's figure with `toBe`, and with the rounded figure Super Heavy's 33 engines differ from the law by 1.94 N; `astro-wl: the nozzle law` and `nozzle-law.test.ts` hold the figure to 10 N and to the newton. **Accepted as committed:** the figure is "the sea-level thrust following from the law", no assertion moves for it, and Build shows 2,364 kN. It is a row of Task 4's table **[owner signs]**, which will name the alternative: the whole newton in the catalogue, with that one equality held to the newton for an engine whose exit is given.
5. **A twelfth assertion fails beside the eleven the check commit marks:** `tests/physics-core.test.ts`, "records how far each ground-lit engine is from its quoted sea-level Isp": Raptor 2 delivers 328.1 s against its quoted 327 s on the law's thrust and leaves the pinned list of engines more than 2 % off (`design-static-fire`'s own list was moved by the check commit, this one was not). On the list; a row of Task 4's table.
6. **The non-finite rule's case was owed and is now written.** Task 2's gate ruled that `engineThrustAt` gives NaN for a non-finite `p` or `level`, "its case written by the reference author in (g)'s check commit"; the check commit did not carry it. A reference-author seat (large tier, on the checks' lineage at `e9d51e23`, the implementation not in its tree) added it to `tests/astro-wl-nozzle.test.ts`: for Merlin 1D, Raptor 2, Merlin Vacuum and GEM-63, each kind of engine the law evaluates, a NaN, +∞ or −∞ pressure or level gives NaN without a throw, and the ordinary values a finite thrust. Run by the orchestrating session: it passes on (g)'s code (3 of 3), and on the law as it was before (g) it fails ("Merlin 1D, p NaN, level 1: expected 914000 to be NaN").
7. **`evt.nozzleSeparation`**, a `warn` event of the flight where an engine runs at a steady level with its flow separated, came with `c6191ee`, which the plan takes as it is. Every Angara-A5 flight now records it at T+17.6 s (the core's RD-191 at 30 %, 0.6 km). **Accepted** as ported; its texts are on the owner's wording list (ruling 8), and the recorded flights' event lists gain it (rows of Task 4's hashes and records).
8. **Wording for the owner [owner signs]:** the implementer's table above, all of it the ledger's (`93423a5`, `7d5ef17`): six new keys (`evt.nozzleSeparation`, `tl.evt.nozzleSeparation`, `build.warn.vacuumEngineInAir`, and the stand's and the panel's notes), three removed, the pad warning and refusal and two stand notes reworded, in three languages.
9. **Sizes, for the D-38 table:** `other chunks` now 35.2 kB over its ceiling and `precache code` 36.1 kB over ((g) adds 10.2 and 11.7 kB); **two language chunks pass their ceilings with the new texts**, `th-*.js` by 0.5 kB (765.5 of 765.0) and `ru-*.js` by 0.1 kB (599.1 of 599.0).
10. **Files the plan does not name**, changed: `design/build-tour.ts` (two calls of the sea-level thrust through the law), `design/warning-text.ts`, `ui/build/stand-panel.ts`, `physics/sim/types.ts` (the recovery's engine count), `physics/nozzle.ts` (the non-finite rule, and comments), and two comments that named the removed `engineThrust`. Forced by the removal or ported with `c6191ee`: accepted. `dispersion.ts`'s thrust factor now moves the sea-level thrust by the vacuum thrust's newtons, so that the exit area the law reads is kept: the ledger's form, held by the check commit's two `monte-carlo` statements.
11. **Typecheck:** the code commit alone has one error, `tests/physics-core.test.ts`'s import of the removed `engineThrust`, which the check commit replaces; with the checks, 0; the pair is the unit, as ruled at (a) and (c).
12. **A change of the orchestrating session's own practice, from this group on:** before a group that touches the flight is pushed, it runs the fleet's acceptance grid on the group's tree (131 rows, about seven minutes). The probe's 27 rows fly 25 % and 50 % payloads, to `leo` but for five; (e)'s `h2a202/iss/90` and (g)'s `angaraa5/sso/25` were both outside it, and the first was seen only on CI.

**Group (g) is held at its hand-off on ruling 2, which is the owner's**; everything else of it is accepted as explained. Group (h) changes the Orbit tools and no flight, and is started on this head while the question is open.

**The hand-off run:** CI's run [48509608079](https://github.com/ROYIN001/Orbitlab/actions/runs/48509608079) on `97ad37ad`. `typecheck` green; `build` red at the budget step only (`other chunks` +35.2 kB, `precache code` +36.1 kB, `th-*.js` +0.5 kB, `ru-*.js` +0.1 kB: ruling 9's figures). **All three shards finished** (1,627 s, 646 s and 1,222 s): 419 files, 43 failed; 11,333 tests, 110 failed (14 files and 30 cases, 17 and 54, 12 and 26). Thirty-seven files are on the list, four are slow (`mission`, `falling-frames`, `explore`, and `design-ratings`' budget), two are held out, **none is outside**. Against the run on `0b1c1871`, case by case:
- **The eleven marked assertions and the twelfth fail**, with `i18n-resolved-snapshot`'s count and `tests/validation/pslv-first-stage.test.ts` (on the list by name since Task 1, "the counterfactual at a peak factor of 2 (a documented row)"; the plan's (g): "the validation rows it moves are recorded as disagreements"; not read).
- **`angaraa5/sso/25`** fails in `fleet-defaults` (ruling 2) **and, the same row seen from the panel, in `tests/panel-verdict.test.ts`**, "never fails a row the acceptance suite flies": "angaraa5/sso/25: Beyond the capability of Angara-A5 / Briz-M with this payload and orbit: flown through insertion, the stack does not reach orbit". The verdict's own probe flies the row, so the Launch section now refuses it before the flight; it joins ruling 2 as held.
- **`lessons.test.ts`'s 1.4 fails again:** the 18 t flight's `reserve` is 148.6 m/s against the lesson's 150 m/s (149.8 m/s after (d); passing after (e)); Falcon 9 keeps 3.3 m/s less with the law. A lesson's figure at its bound, on the list by name ("lesson 1.4, re-set after the head run").
- A second case of the held-out `validation/timelines` fails (not read).
- `d06-satellite-launch.test.ts:300` passes again ((e)'s ruling 8: it passes or fails with where the verdict falls on its helper's 5 s grid), and `design-warnings`' `fixedThrustOverAccel` (as at the head locally).
- Time-outs: `explore`'s overloaded Soyuz (6.5 s against 5 s) and `lesson-packs`' circles fail; `ascent`'s two, `d06-satellite-verdict`'s two, `rendezvous`' two TORU cases and one of `fleet-defaults`' 300 s cases pass. The slow list, with the runner.

Group (g) stays held on ruling 2 alone.

**The question to the owner, as it now stands (2026-12-10):** three flights fall short on the branch, each by the design as decided and none by a defect: Soyuz-2.1a's cargo programme ((e), ruling 9), `h2a202/iss/90` ((e), ruling 10) and `angaraa5/sso/25` ((g), ruling 2). For each: pinned by name as a known miss at Task 4, or adjusted inside W-L with the adjustment frozen at its commit, or (for the stored programme) the in-plane lean taken out until the programme is re-fitted. The orchestrating session's recommendation: one decision for all of them **after group (k)**, with the whole acceptance grid in hand, because (k) moves Angara-A5's rows again; until then the rows are carried as held, and nothing merges before the owner's signature in any case.

Carried forward from this hand-off:
- **Held for the owner:** `angaraa5/sso/25`, with (e)'s three cases.
- **Rows for Task 4's table [owner signs]:** the eleven marked assertions and `physics-core`'s twelfth; Raptor 2's catalogue thrust (ruling 4); `i18n-resolved-snapshot`'s count and digests; the wording (ruling 8).
- **For the D-38 table:** ruling 9.


## Task 3 (h)

The Orbit tools' last old functions, on the base: `gmst`, `sunDirectionEci`, `eopAt`, `earthAngle`, `temeToItrf`, `sunPosition`/`AU` and `geodeticToEcef` have no caller left among the Orbit tools and the Orbit UI that group (h) names. Built on `97ad37ad` (groups (a) to (g)); group (h) has no check commit. No test, fixture or generator was touched or staged (`git status`: twelve `src/` files and this report and the fragment). Nothing is deleted. Scratch work (the worktrees `main`, `base`, `head`, the scripts, the logs and the two probe files) is in `/tmp/claude-0/s/537600833662/scratchpad/h/`.

**One figure is outside "no more than twice orbit 4h's", and is reported as the brief asks:** `tests/real-sky.test.ts:33` moves by −1.2708e-6 rad, not orbit 4h's −5.33e-10 rad (about 2,400 times). The measurement that explains it is below ("The moved cases"): orbit 4h's swap read the page's holder, empty in that test (UT1 = UTC); the tool now reads `tableEop`, as the plan's §6 and the owner's ruling of 2026-12-02 say, and at that test's date (the table's last day) UT1 − UTC is −0.017420 s. Everything else was run to its end so that the ruling has the whole evidence; the commit is the plan's switch, nothing changed to get past it. The speed target is **met, by 0.06** (1.44 against 1.5, below).

### The sites, listed before the code (by grep at `97ad37ad`)

`grep -rnE "\b(gmst|sunDirectionEci|sunRightAscension|eopAt|earthAngle|temeToItrf|sunPosition|moonPosition|geodeticToEcef)\b|\bAU\b|\bWGS84\b" src` outside `src/astro`, read line by line. The Sun's route: **`sunTrack`** where a tool asks at many nearby instants (the cache holds the hour's four nodes, so a run of consecutive instants costs an interpolation: 0.36 µs against 27 µs for `sunOfDate`, measured); **`sunOfDate`** where it asks once, or at instants hours apart (a `sunTrack` call that changes the hour costs four `sunOfDate`).

| Site | Was | Became | Sun route and why |
|---|---|---|---|
| `orbit/passes.ts:70` `inSunlight` | `sunDirectionEci(jd)` | `sunTrack(tableEop)` (module-level, `sunDirection`) | `sunTrack`: the shadow is asked at every sample of an eclipse walk, a pass's visible stretch and the magnitude's 10 s steps |
| `passes.ts:79` `sunElevation`, `:82` | `sunDirectionEci`, `temeToItrf` | the same `sunTrack`; `temeToItrfAt` | `sunTrack`: every `lookFrom` and `visibleWithin` step |
| `passes.ts:89`, `:97` (`lookFrom`, `elevation`) | `temeToItrf(r, jd)` | `temeToItrfAt(r, jd)` (new `orbit/earth-turn.ts`, `tableEop`) | (no Sun) |
| `passes.ts:237-240` `magnitudeAt` | `geodeticToEcef`, `sunDirectionEci`, `temeToItrf` ×2 | `ecefFromGeodetic`, the same `sunTrack`, `temeToItrfAt` | `sunTrack`: `brightest` steps every 10 s |
| `orbit/overflights.ts:56-60` | `temeToItrf` ×2, `geodeticToEcef` | one `temeToItrfMatrix(jd)` applied to the position and the velocity; `ecefFromGeodetic` | (no Sun; its `daylight` is `sunElevation` of `passes.ts`) |
| `orbit/real-sky.ts:67`, `:115` | `earthAngle(jd)` | `earthAngleAt(jd)` = `gmst1982(utcToUt1(jd2(jd), tableEop(utc).dut1))` | (no Sun) |
| `orbit/eclipse.ts:68` `betaAngle` | `sunDirectionEci(jd)` | `sunOfDate(utc, tableEop(utc))` | `sunOfDate`: one Sun per β; the callers' dates (`worstEclipse`'s one per season, a design's one, `requirement-inverses`' bisection) are not consecutive hours. 13 calls of `sunOfDate` for the 24 templates' figures against 892,108 of the track (measured) |
| `orbit/coverage.ts:111` `sunElevationAt`, `:111` `gmst` | `sunDirectionEci`, `gmst` | `sunOfDate`; `siderealAngle(jd)` (`gmst1982(jd2(jd))`, UT1 = UTC as `gmst` was) | `sunOfDate`: one per look, looks an orbit apart (hours), where `sunTrack` would refill four nodes each |
| `coverage.ts:160`, `applications.ts:74`, `overflights.ts:60`, `passes.ts:237` | `geodeticToEcef(s)` | `ecefFromGeodetic(s.lat, s.lon, s.h)` (the sweep's four, "bit for bit, refs 4f": the two expressions are the same operations) | (no Sun) |
| `orbit/kepler.ts:205`, `:214` `stateAt` | `gmst(jd)` | `siderealAngle(jd)` | (no Sun) |
| `orbit/maneuvers.ts:487` | `gmst(jd)` | `siderealAngle(jd)` | (no Sun) |
| `orbit/power.ts:71-73` `solarFlux` | `sunPosition(jd)`, `AU` | `sunState(utcToTt(jd2(jd))).r`, the base's `AU` (the same number, 149,597,870,700 m) | (distance only; 12 µs a call) |
| `ui/orbit/ground-track.ts:156-158` terminator | `sunDirectionEci(jd)`, `gmst(jd)` | `sunTrack(tableEop)` (module-level); `siderealAngle(jd)` when there is no state | `sunTrack`: the map redraws at every frame |
| `ui/orbit/playground.ts:828`, `:1425` | `nodeLocalTime(raan, jd)` | `nodeLocalTimeAtFrame(raan, jd)` (new, `orbit/kepler.ts`): `sunTrack(tableEop)`, the node counted from it as `ltanOfRaan` counts it | `sunTrack`: once per displayed frame (group (f)'s ruling 7 left it); within 4e-10 h of `nodeLocalTime`. `nodeLocalTime` itself keeps its body (`ltanOfRaan`, `sunOfDate`) for the planner and the designs |
| `orbit/earth-orientation.ts` `eopAt`, `earthAngle`, `temeToItrf` | | **unchanged**; no source importer left (below) | |

**Not named by the sweep's list, changed (forced by the switch):** `src/orbit/earth-turn.ts` (new, 38 lines: `temeToItrfMatrix`, `temeToItrfAt`, `earthAngleAt`, `siderealAngle`), because the base's `framesAt` takes a UTC pair and an orientation and also evaluates the precession-nutation chain these tools never read (orbit 4h built the same product); the matrix is formed as `framesAt` forms its `temeToItrf`, operation for operation, with the helpers Task 2 exported (`ir`, `rz`, `polarMotion`, `matMul`), so it is `framesAt(utc, tableEop(utc)).temeToItrf` bit for bit, at 0.69 µs. `nodeLocalTimeAtFrame` in `kepler.ts` (above). Comments that named the old functions in `passes.ts`, `coverage.ts`, `eclipse.ts`, `power.ts` and `real-sky.ts`.

**Left, with their callers, for group (j):** `lessons/pack-sources/common.ts:16`, `:85` (`gmst`); `render/orbit-view.ts:23`, `:443`, `:498` (`gmst`, `sunDirectionEci`); `replay/reference.ts:17`, `:85` (`gmst`); `main.ts:96`, `:2581` (`sunDirectionEci`); `ui/map.ts:6`, `:94` (`sunDirectionEci`); `physics/lunar/ephemeris.ts:18` (`sunPosition`, `moonPosition`: Apollo's fallback). The flight's callers are done by (a) and (f). `ui/orbit/sky-panel.ts:64` keeps `setEarthOrientation` (the Sky panel's holder, which stays). No site is unsure; one is a call for the orchestrating session: the playground's, the ground track's, `coverage`'s and `maneuvers`' Earth angle stay `gmst1982` on UT1 = UTC (the sweep's column; designed orbits have no real clock to correct), while `real-sky`'s and the passes' take the table's UT1 and pole, so a real satellite's state and a designed orbit's state on the same page differ in angle by UT1 − UTC (at most 0.9 s of rotation), as they did before.

### The moved cases, against orbit 4h's six

The Orbit-side file set: an import walk from each test file to the twelve changed source files (`h/walk.mjs`; 179 files reach one), leaving out the 46 that fly a Launch flight (CI covers them): **133 files, 1,565 cases**, run at `97ad37ad` (13 failing, all in the known-failing file) and on the commit (16 failing), `h/cases.py` comparing case by case (`h/set-base.json`, `h/set-head.json`). Moved: **three cases, all named by orbit 4h**:

| Case | Group in 4h | Old | New | Orbit 4h |
|---|---|---|---|---|
| `eclipse.test.ts:141` β is Rickman's closed form | sun | 1e-12 rad | 8.3328e-5 rad (0.0048°) | 8.33e-5 rad: the same |
| `eclipse.test.ts:297` at GEO is the equinox's | sun | off by 1.205 s | off by 3,852.860 s (worst at 20:25 UTC; the Sun's unwrapped rate) | 3,852.860 s: the same |
| `real-sky.test.ts:33` the Earth turned by sidereal time | eo | `gmst(jd)` 4.493313125547957 | 4.493311854746473 rad (−1.2708e-6) | −5.33e-10 rad: **2,400 times** |

The explanation of the third, one old function put back at a time (`h/probe-rs.txt`, at the test's date, JD 2461310.19984368, the table's last day): `tableEop` gives UT1 − UTC = −0.017420 s; the sidereal angle on UT1 = UTC is 4.493313125014815 rad, orbit 4h's figure to the digit (−5.33e-10 rad from `gmst`); the angle on the table's UT1 is 4.493311854746473 (−1.2708e-6 rad = ω × −0.017420 s). Orbit 4h's `eo` swap passed the page's holder, empty in the test; the plan sends the tools to the table. The bound is `toBe`; the case is a row of Task 4's table either way, its figure now −1.27e-6 rad.

Of orbit 4h's other three: `earth-orientation.test.ts:46` **does not move** (it calls `earthAngle` and `gmst` themselves, which stay until Task 4 retires it); `recheck.test.ts:259` and `:279` were already red at the base (group (f)), **with the same assertion text at the base and on the commit**. **The re-check's counts, derived again** (`h/zz-recheck-probe.test.ts`, the test's own call, printed): `{ match 0, borderline 0, differs 6, cannotRefly 0 }` at `97ad37ad` and on the commit, the six statuses `differs` in both (`h/recheck-base.json`, `h/recheck-head.json`); only the two `class-power` records move, as orbit 4h found: the power margin 10.430602 → 10.431550 (+9.5e-4) and 7.249361 → 7.250282 (+9.2e-4), the depth of discharge 12.937218 → 12.937056 (−1.6e-4), the answer key of `sat.eclipseMax` 34.930488 → 34.930051 min (−4.4e-4 min), against 8e-4, −1.4e-4 and −3.7e-4 in orbit 4h. In a case already red at both: `lesson-packs-design.test.ts:158` (P6's third hint, on (f)'s list) reads 67.2015 → 67.2222 s (+0.021 s), still over its 60 s bound; the other twelve failing cases give the same assertion text at both. No test, preset, design or figure outside these moved; the list of a failing file at the commit is the known-failing file's, plus the three.

**Must-not-move:** `passes` (12 of 12), `overflights` (9 of 9), `power` (22 of 22), `d07-coverage` (7 of 7), `kepler` (16 of 16), `maneuvers` (20 of 20) pass; `eclipse` passes 18 of its 20 (the two above). The pinned files' hashes: no file of the D-64 hash list changed (the change map's test, `tests/verification/*.test.mjs`, 127 of 127).

### The speed target

The eight files, `npx vitest run` of the eight with the json reporter, wall time by `date`, nothing else running (load average 0.8 over the minute before the first run; one tree at a time, round robin main, base, head, three rounds, 09:02 to 09:05 by the machine's clock, four cores), each tree in its own scratch worktree: `ef375870` (main), `97ad37ad` (the base of (h)), the commit's source.

| Tree | Wall, three runs | Median | Against main |
|---|---|---|---|
| `ef375870` | 16.33, 16.19, 16.48 s | **16.33 s** | 1.00 |
| `97ad37ad` | 23.99, 23.34, 24.04 s | **23.99 s** | 1.47 |
| the commit | 23.01, 25.75, 23.52 s | **23.52 s** | **1.44** |

**Met: 1.44 against 1.5.** The margin is 0.06: the base was at 1.47 before this group's change, so groups (a) to (g) used almost all of it (the finding the brief asks for: `recheck.test.ts` 8.9 → 19.2 s of it, `design-lessons.test.ts` 12.4 → 13.4 s, the flights of record and the design figures). The file medians (seconds; the slowest test of each in brackets), main / base / commit: `recheck` 8.89 (5.45) / 19.24 (10.52) / 19.00 (10.51); `design-lessons` 12.43 (2.78) / 13.44 (2.80) / 12.55 (2.44); `satellite-diagrams` 1.80 (1.79) / 1.76 (1.76) / **3.95 (3.95)**; `d06-satellite-date` 1.44 (0.75) / 1.55 (0.93) / 1.86 (1.09); `eclipse` 0.47 / 0.52 / 0.89 (0.26); `earth-orientation`, `real-sky`, `astro-time` under 0.1 s. **No test is past its 5 s timeout** except `recheck`'s two, which carry their own 120 s (`recheck.test.ts:266`, `:280`) and were at 10.5 s at the base already; the slowest of the others on the commit is `satellite-diagrams` at 3.95 s (4.67 s in its worst run): within the limit by 0.3 s.

Where the commit's added cost is (measured with counters, `satellite-diagrams`' 24 templates): 892,108 calls of the cheap route and about 71,000 `tableEop` calls, of which most are nodes: `sunTrack` refills **all four** nodes when the hour changes, though a walk forward needs one (the three others are the last interval's). A sliding window in `sunTrack` (a change in `src/astro/base/ltan.ts`, same values bit for bit, not mine to make) would cut the nodes by three quarters, about 1.4 s of `satellite-diagrams`' 2.2 s. Not done; reported for the orchestrating session.

### The probe

`flights.test.ts.txt` as the brief gives it, `WL_ROUNDS=1`, parts fleet, placement, lessons and apollo, on the commit (134 s) and on `97ad37ad` (142 s), each in its own scratch worktree one after the other (`h/probe-head.json`, `h/probe-base.json`): **every row the same in every field but its timing** (57 differing fields, all `ms`, `medianMs` or `msPerRound`).

### The size

`tsc --noEmit` clean at both. `npx vite build`, then `node scripts/bundle-budget.mjs`: red at the base and on the commit in the same groups (the table is the owner's to sign); the groups' sizes at the base then the commit, kB: `index-*.js` 2114.7 → 2114.8, `other chunks` 2403.2 → 2402.9, `precache` 12466.9 → 12466.6, `precache code` 11348.1 → 11347.8, `workers` unchanged. By file, all `.js` together **−173 B** (orbit 4h: +94 B): `simulation` +1,298, `ltan` +326, `kepler` +304, `index` +89, `real-sky` −729, `ephemeris-series` −1,355 (its last Orbit importer gone; the chunk is no longer built), `coverage` −51, `profile-menu` −42. The initial load 3930.8 → 3930.6 kB.

### The runs

- `npm run typecheck`: clean; `npx vite build`: passes; `node scripts/bundle-budget.mjs`: reported above, red as at the base.
- `npx vitest run tests/architecture.test.ts tests/i18n-worker-path.test.ts tests/astro-wl-constants.test.ts tests/astro-wl-ltan.test.ts`: 4 files, **30 of 30** pass. `node --test tests/verification/*.test.mjs`: **127 of 127**.
- The Orbit-side set: 1,565 cases in 133 files at the base (1,552 pass, 13 fail), 1,565 on the commit (1,549 pass, 16 fail): the three moved cases above, the 13 others identical.
- The re-check probe, the flights probe and the speed runs above.

### Old functions with no source importer left

`eopAt`, `earthAngle`, `temeToItrf` of `orbit/earth-orientation.ts` (only tests, and the module's own `earthAngle` and `temeToItrf` read `gmst` and `eopAt`); `sunRightAscension` of `orbital.ts` (only `orbital.ts` itself: its flight caller went at (f)); `geodeticToEcef` and `WGS84` of `orbit/applications.ts` (only tests and the module's own constants); `AU` and `sunPosition` of `physics/ephemeris-series.ts` (no Orbit importer; `moonPosition` and `sunPosition` still have `lunar/ephemeris.ts:18`). **Still imported by source** (group (j)): `gmst` (`earth-orientation.ts`'s own, `lessons/pack-sources/common.ts`, `render/orbit-view.ts`, `replay/reference.ts`), `sunDirectionEci` (`ui/map.ts`, `render/orbit-view.ts`, `main.ts`).

### Not run, and not checked

Not run: `npm test`, anything under `tests/heavy/`, the fleet suites, the browser, `tests/validation/*`; the 46 test files that fly a Launch flight (the probe above covers the flights). Not checked: the Orbit UI in a browser (the ground track's terminator, the playground's readout: the changes are the Sun's route and the Earth angle, read by no unit test of the canvas); the playground's local time of the node against `nodeLocalTime` beyond the bound 4e-10 h the cheap route's 1e-10 rad gives (`astro-wl-ltan` holds the route); the timings of the Orbit tools' own search loops (`passes`, `overflights`: their files pass inside their bounds, and the set's wall time was 207 s at the base, 228 s on the commit).

### Group (h)'s hand-off (the orchestrating session, 2026-12-10)

On `claude/s20-wl` the code commit `943536bb` (the implementer's `a2a5c54`, middle tier) is followed by `59110bcd` (a reference author's `f436482`): the cases owed to the two things (h) adds (ruling 3). Task 1 has no check commit for (h). Started on `97ad37ad` while (g)'s ruling 2 waits for the owner: (h) changes the Orbit tools and no flight.

**Checked by the orchestrating session:**
- At the head: typecheck clean; `tests/astro-wl-earth-turn.test.ts` 3 of 3, and with the turn made to ignore the table's UT1 (one line, on a scratch tree) its first case fails at 566 of the 1,688 instants, those with an orientation in the table.
- The Orbit files that hold outside references, with the files (h) moves (`passes`, `overflights`, `power`, `d07-coverage`, `kepler`, `maneuvers`, `eclipse`, `real-sky`, `earth-orientation`, `applications`, `satellite-diagrams`, `astro-wl-ltan`, `astro-sun-of-date` and the new file): 144 cases, 141 pass; the three that fail are the three moved cases, with the implementer's figures.
- The probe, from the implementer's two outputs with the orchestrating session's comparer: all 27 rows the same, no hash moved, the gate 21; the placement and lesson flights and Apollo 11 the same.
- The speed measure made again, twice (ruling 5).

**Rulings:**
1. **Three cases move, all of them orbit 4h's.** `eclipse.test.ts:141` (8.33e-5 rad) and `:297` (3,852.86 s) are orbit 4h's figures to the digit. **`real-sky.test.ts:33` moves by −1.2708e-6 rad where orbit 4h found −5.33e-10 rad**, outside "twice its figure": orbit 4h's swap passed the page's holder, empty in that test (UT1 = UTC), and the plan since sends these tools to the table (the owner's answer of 2026-12-02), whose UT1 − UTC is −0.017420 s at the case's date: the Earth's rate times that is the figure, and with the table left out the tool gives orbit 4h's to the digit (the implementer's measurement). **Accepted as explained**; rows of Task 4's table. `earth-orientation.test.ts:46` does not move until its old functions go. The re-check's counts, derived again as the plan asks: `{ 0, 0, 6, 0 }` at the base and at the commit, the two `class-power` records' figures moving by about 9e-4 as in orbit 4h. `lesson-packs-design.test.ts:158` (on (f)'s list) reads 67.22 s where it read 67.20 s.
2. **No must-not-move value moves:** `passes` 12 of 12, `overflights` 9 of 9, `power` 22 of 22, `d07-coverage` 7 of 7, `kepler` 16 of 16, `maneuvers` 20 of 20, `eclipse` 18 of 20 (the two above), no file of the D-64 list changed.
3. **Two additions the sweep's list does not have, and their cases.** `src/orbit/earth-turn.ts` (the turn from TEME to the Earth-fixed frame on the table, the Earth angle, the sidereal angle) and `nodeLocalTimeAtFrame` in `orbit/kepler.ts` (the node's local time from the cheap Sun, for the playground's every frame: (f)'s ruling 7). The sweep's replacement, `framesAt(utc, eop).temeToItrf`, evaluates the precession-nutation chain these tools never read, at every step of a pass search; orbit 4h's own swap built the product without it. **Accepted** as forced by the speed target, with their interface ruled here and held by cases a reference-author seat wrote without the implementation (large tier, on the checks' lineage): `temeToItrfMatrix(jd)` is `framesAt(u, tableEop(u)).temeToItrf`, `u = jd2(jd)`, bit for bit, and with it `temeToItrfAt`, `earthAngleAt` and `siderealAngle` against `matVec`, `gmst1982` and `utcToUt1`, at the 1,688 instants; `nodeLocalTimeAtFrame` within 1e-10 / cos 23.45° rad (4.164e-10 h) of `nodeLocalTime` on the circle, at the cheap route's 10,000 instants and six nodes; a non-finite input gives NaN in every number and no throw (the plan's §8, point 9: a case for every new module). The local time's bound is the cheap route's 1e-10 rad on the Sun's direction, carried to a right ascension at the obliquity; the ruling first wrote 4e-10 h, and the reference author's doubt corrected it.
4. **The designed orbits' Earth angle stays on UT1 = UTC** (`siderealAngle`: `stateAt`, the manoeuvres' track, the coverage walk, the ground track), as the sweep's column has it and as `gmst` was; the real satellites' sky and the passes take the table's UT1 and pole. A real satellite and a designed orbit drawn on one page therefore differ in angle by UT1 − UTC (0.017 s at the table's end: 1.3e-6 rad, 8 m on the ground), as they did before (h). **Known and left**, and named for Task 3's reviewer: each gives one answer on every page and in every worker, which is what the owner's answer of 2026-12-02 asks.
5. **The speed target is not met on the weight of the runs.** The plan's measure: `npx vitest run` of the eight files together, wall time, the median of three runs, against `ef375870`, no more than 1.5 times. Seconds:

   | | `ef375870` | `97ad37ad`, (h)'s base | the commit |
   |---|---|---|---|
   | The implementer's three (09:02 to 09:05) | 16.33, 16.19, 16.48 | 23.99, 23.34, 24.04 | 23.01, 25.75, 23.52: **1.44** |
   | The orchestrating session's first three | 18.09, 16.77, 15.27 | 25.21, 26.57, 24.43 | 27.41, 25.89, 24.15: 1.54 |
   | Its second three (nothing else running, the trees in the reverse order) | 16.83, 14.89, 15.30 | 26.84, 24.14, 24.59 | 26.79, 22.86, 26.77: 1.75 |
   | The median of the nine | 16.33 | 24.43 (**1.50**) | 25.75 (**1.58**) |

   One run differs from the next by up to 8 %, more than the margin on either side of 1.5. **What the measure times is `recheck.test.ts`**: the eight run in parallel, and the wall time is the longest file's, 8.9 s at `ef375870` and 19 to 21 s at (h)'s base: the flights it re-flies, slowed by groups (c) and (d). (h)'s own cost is elsewhere and small: `satellite-diagrams` 1.8 → 4.0 s (its slowest test 3.95 to 4.7 s, under the 5 s limit on this machine), `d06-satellite-date` +0.3 to 0.7 s, `eclipse` +0.4 s; orbit 4h's swap without the cheap route took these files from 9 s to 39 s. No test passes its 5 s limit here but `recheck`'s two, which carry their own 120 s.

   **Ruled: the target is taken as missed** (the larger sample; the group's base alone is at the limit), nearly all of it by the groups before (h). As the plan has it, the figures go to the owner with the speed task's. Nothing is changed in (h) to meet it, no timeout is lengthened, no test is changed. What the implementer names as recoverable, about 1.4 s of `satellite-diagrams` (`sunTrack` refills its four nodes at each change of hour where one would do), is an answer-preserving change of Task 2's `ltan.ts` and belongs to the speed work. The stop is the owner's to lift: said to the owner on 2026-12-10, with the question of that day on the speed work's place (before the remaining groups, or after (k) as planned). Until the owner's word Task 3 goes on with (i), which changes a rendezvous fallback and no speed.
6. **`satellite-diagrams`' slowest test** sits at four fifths of its limit on this machine; on a slower CI runner it may time out. If it does, it is a slow-list case of (h)'s making, cleared by ruling 5's change in the speed work.
7. **Size:** every `.js` together 173 B smaller (orbit 4h: +94 B). The budget is red in the same four groups as at (g).
8. **Left for (j)**, as the sweep has them: `lessons/pack-sources/common.ts:85`, `render/orbit-view.ts:443`, `:498`, `replay/reference.ts:85`, `main.ts`, `ui/map.ts:94`, Apollo's fallback `lunar/ephemeris.ts:18`. **Without a source importer after (h):** `eopAt`, `earthAngle` and `temeToItrf` of `orbit/earth-orientation.ts`, `sunRightAscension`, `geodeticToEcef` and `WGS84`; they stay for the tests that import them until "Then", item 1, and Task 4.

**Group (h) is accepted as explained but for ruling 5**, which is carried to the speed work and is the owner's.

**The hand-off run:** CI's run [48516323086](https://github.com/ROYIN001/Orbitlab/actions/runs/48516323086) on `fb51f5db`. `typecheck` green; `build` red at the budget step only (`other chunks` +34.9 kB, `precache code` +35.8 kB, `th-*.js` +0.5 kB, `ru-*.js` +0.1 kB: 0.3 kB less than at (g) in the first two). **Shards 1 and 3 were cancelled at 30 minutes**, on slow runners (shard 3's reported case times sum to 5,153 s against 3,326 s on the run before).
- Shard 2 finished (1,348 s): 20 files, 61 cases. New against the run on `97ad37ad`: `eclipse`'s two predicted cases; five time-outs of the slow runner (`d06-satellite-verdict` 2, `rendezvous`' TORU 3).
- Shard 1 reported all 140 files, `mission` 11 of its 15 cases. New: `real-sky.test.ts:33`, predicted; nothing else.
- Shard 3 reported 138 of 139 files (`watch-missions-flights-f` no result; `watch-missions-flights-v` 1 case of 4; `rigid-return` 1 of 2). New: six time-outs (`ascent`'s three at 41.6, 55.1 and 30.3 s against 30 s; `explicit-guidance`'s PEG case at 5.6 s against 5 s; `fleet-defaults`' two 300 s cases at 538 and 581 s). No assertion fails that passed on the run before. `satellite-diagrams` passes there (ruling 6).
- The four unfinished files, run by the orchestrating session at the head: 24 cases, 23 pass; the one failing is `mission`'s autotune at its 300 s limit (the slow list).

No file is outside the lists. Group (h) stands as ruled.

Carried forward:
- **For the owner, with the speed task's figures:** ruling 5.
- **Rows for Task 4's table [owner signs]:** `real-sky.test.ts:33`, `eclipse.test.ts:141`, `:297`, the re-check's `class-power` figures.
- **For the speed work:** `sunTrack`'s refill at a change of hour; `recheck.test.ts`'s flights.
- **For Task 3's reviewer:** ruling 4.


## Task 3 (i)

The two PF-04 fixes, each from its failing test, by answer 22 (ก): where the station transfer and the planner found no solution, the flight no longer flies the guess in silence; it says so, flies no burn on the guess, and stays in `orbit`. Built on `fb51f5db` (groups (a) to (h)); the check commit's file `tests/astro-wl-pf04.test.ts` (`ff94ac38`) is applied to the tree uncommitted and byte for byte (sha256 `b8184272…`, as in the commit). No test, fixture or generator was touched or staged. The work was started by a first seat that was cut off; its diff was read in full by the second, who made the runs that were left and wrote this section. Changed: `src/physics/rendezvous/plan.ts`, `src/physics/sim/rendezvous.ts`, and four new keys in each of `src/i18n/en.ts`, `ru.ts`, `th.ts`. No file outside the plan's list (the plan names the two sources and the event texts).

### The two fallbacks as they were (at `fb51f5db`)

- **The transfer** (`sim/rendezvous.ts`, `startBurn()`, the `transfer` burn): `interceptImpulse(earth, tc, here, plan.tArrive - tc, aim.r, guess, 5)` returned null where no impulse reached the aim point within 5 m (12 passes spent, or, by group (c)'s ruling 8, a trial impulse sending its coast into the ground); the code then took `dv = guess`, the first guess `raiseImpulse(here, |aim|)` (about 30 m/s on the check's flight where the solution is 41.8 to 42.1 m/s), set `this.solved`, started the burn and logged `evt.rendezvousBurn` (`info`) with the guess's size. Nothing said the solver had failed; the flight went on to a braking burn and Kurs 107 km out and ended in `evt.rendezvousFuelDepleted`.
- **The planner** (`rendezvous/plan.ts`, `planRendezvous()`, the transfer burn's case): `apsisImpulse(earth, tb, s, tArrive - tb, rAim, guess) ?? guess`: the guess went into the plan as the burn's impulse, the plan went on from the state it gives, and `evt.rendezvousPlan` (`info`) announced a plan that no solution backed. Orbit 4m: no recorded flight reaches either today.

### The two as they are

- **Planner:** where `apsisImpulse` returns null, `planRendezvous` throws a new exported `RendezvousPlanUnsolved(profile)`. It has one source caller, `Rendezvous.start()`, which catches that class only (anything else is rethrown), sets `plan = null`, and calls the new private `leaveInOrbit('evt.rendezvousPlanUnsolved')`: the event at `warn`, at the plan's time (the step in which `evt.rendezvousPlan` would have been logged), before any burn; no plan; the flight in `orbit`. No re-plan and no abort is added.
- **Transfer:** where `interceptImpulse` returns null, `startBurn()` calls `leaveInOrbit('evt.rendezvousTransferUnsolved')` and returns before `this.solved`, `b.dv`, the burn state or `evt.rendezvousBurn`: the event at `warn` in the step that called the solver (the transfer burn's time: from the burn's start to its centre), no burn flown.
- **`leaveInOrbit`** (new, private): phase `aborted`, `manualMode` off, `toru` null, `status` and `note` `orbit`, thrust and throttle 0, then the event. After it, the flight coasts (`aborted` coasts) with no further rendezvous event; the plan, when there is one, is kept (the transfer case), so the panel's data stay readable.
- No solver, tolerance, profile or constant is changed; no bound, timeout or assertion; nothing skipped; no pinned value re-recorded.
- **What the player sees, besides the log (no new HUD text, as it is, for the owner):** after an unsolved plan the HUD shows the note "Target orbit achieved" and no rendezvous panel; after an unsolved transfer it shows the phase `aborted` ("Docking called off", with its detail text "Docking has been called off. The spacecraft continues on its orbit; see the event log for the cause.") and the note "Target orbit achieved". Both are existing texts; whether the note should say so differently is the owner's.

### The wording, for the owner to sign

New events carry a timeline label (`tl.evt.*`) as their neighbours (`rendezvousFuelDepleted`, `dockingAborted`) do. Nothing else is changed in any language.

| Key | Language | Text |
|---|---|---|
| `evt.rendezvousPlanUnsolved` | en | Rendezvous not planned: no transfer solution to the station; the spacecraft stays in its orbit |
| | ru | Сближение не спланировано: нет решения для перелёта к станции; корабль остаётся на своей орбите |
| | th | ไม่วางแผนการนัดพบ: หาคำตอบการเปลี่ยนวงโคจรไปยังสถานีไม่ได้ ยานคงอยู่ในวงโคจรเดิม |
| `evt.rendezvousTransferUnsolved` | en | Transfer burn not flown: no solution for the intercept; the rendezvous stops and the spacecraft stays in its orbit |
| | ru | Импульс перелёта не выдан: нет решения для перехвата; сближение прекращено, корабль остаётся на своей орбите |
| | th | ไม่จุดเครื่องยนต์เปลี่ยนวงโคจร: หาคำตอบการสกัดกั้นไม่ได้ หยุดการนัดพบ ยานคงอยู่ในวงโคจรเดิม |
| `tl.evt.rendezvousPlanUnsolved` | en | No rendezvous plan |
| | ru | Сближение не спланировано |
| | th | ไม่มีแผนนัดพบ |
| `tl.evt.rendezvousTransferUnsolved` | en | No transfer burn |
| | ru | Нет импульса перелёта |
| | th | ไม่เผาเครื่องเปลี่ยนวงโคจร |

The two HUD lines above ("Target orbit achieved" after either; "Docking called off" after an unsolved transfer) are existing texts, listed so that the owner sees them with the new ones. The Thai and Russian texts were written without a native reader: signing them is the owner's.

### The known-defect case now fails where it pins the silence

`tests/rendezvous-transfer-fallback.test.ts` is left as it is; its `known defect (PF-04)` case stops at its first failing assertion (`:201`); read with every `expect` made soft on a scratch copy (`i/soft-known-defect-2.txt`; the file itself untouched), it fails at ten lines: `:201` (the transfer's event is `evt.rendezvousTransferUnsolved`, not `evt.rendezvousBurn`), `:202` (no `burn` parameter: undefined, not `dv3`), `:203` (no `dv`: undefined, not 31.1), `:206` (the solving step's events are not `['evt.rendezvousBurn info']`: it holds the warn), `:211` (the flight's warn or fail events are not `['evt.rendezvousFuelDepleted fail']`), `:214` (nothing after: `[]`, not the five events of the flown guess), `:220` and `:221` (the late range and the arrival range are NaN: no arrival to measure), `:224` (the distance at the arrival is 0.74 m from the bound, not 107,195 m), `:225` (the note is `orbit`, not `rendezvousFuelDepleted`). Still holding: `:198` (the solver gave no solution), `:199` to `:200` (the guess's size), `:226` (phase `aborted`) and `:227` (no docking). These are rows of Task 4's table (they pin the silence, which answer 22 ends).

### The probe, against the prediction ("no recorded flight moves")

The probe (`WL_ROUNDS=1`, parts fleet, placement, lessons, apollo, `--maxWorkers=1`) on the base (scratch worktree `i/base-wt`, `i/probe-base.json`) and on the base with this diff applied (`i/tree-wt`, `i/probe-tree.json`), each 1 of 1 passed, 105 to 107 s; compared row by row with the earlier groups' script (`i/probe-compare.txt`): the gate 21 of 27 and 21 of 27, the same rows; hashes moved 0 of 27; rows with a changed status, verdict, event set or debris outcome 0; every apsis, inclination, node, dv left, max-Q and end time differs by 0.0000 at the largest; debris 158 and 158 with the same outcomes, 136 impact points moved by 0.00 km and 0.00 s; every placement and lesson flight "hash same"; Apollo 11: the same 64 event keys, the largest event time change 0.0000 s, TLI and entry the same. **The prediction holds: no flight moves, and none reached a fallback unforced.**

### The deliberate breaks (the plan's, for PF-04)

Each on the scratch worktree `i/tree-wt`, the file restored and compared byte for byte afterwards (`cmp`), the check copied there for the run only:

| Break | Cases red | Message |
|---|---|---|
| transfer: the event logged after the burn (`i/breakA.ts`) | the transfer case; the cross-track case (2 of 3) | `a burn logged before the event: expected [ { t: 6939.74…} ] to deeply equal []`; `300 m: the solver answered null; the step logged evt.rendezvousBurn info, evt.rendezvousTransferUnsolved warn: expected false to be true` |
| transfer: the event logged, the guess flown (`i/breakB.ts`) | the transfer case (1 of 3) | `no burn flown on the guess: expected [ { t: 6939.74…} ] to deeply equal []` |
| planner: the guess flown, the old line (`plan.ts` of the base) | the planner case (1 of 3) | `the step that planned: expected [ 'evt.rendezvousPlan info' ] to include 'evt.rendezvousPlanUnsolved warn'` |

The planner's "event after the burn" is not a case of its own (the plan logs before any burn by its place in `start()`); not made.

### The runs (counts)

- `tests/astro-wl-pf04.test.ts` 3 of 3. `tests/rendezvous-transfer-fallback.test.ts`: four cases fail, the three in the known-failing file (the solver table at `:135`, the 41.8 against 42.1 m/s at `:188`, and the nominal flights' time-out, 99 to 114 s against 30 s) and the known-defect case (above). Together 3 passed, 4 failed of 7 (`i/run-final-fallback.txt`).
- `rendezvous.test.ts`, `rendezvous-fuel.test.ts` and the six `watch-missions-flights-*` files, once, `--maxWorkers=1`: 8 files, 58 of 58 passed, 1,833 s (`i/run-dock.txt`); the three TORU cases the known-failing file lists passed for this run (a run's time-out in that file passing is not a finding).
- Earlier seat's runs, quoted: `architecture`, `i18n-worker-path`, `astro-wl-constants` and the i18n files, 10 files of 11 passed, 109 of 113 cases; the four failing are `i18n-resolved-snapshot` (on the known-failing file already), which now counts **5,201 keys against the pinned 5,194** (the base's 5,197 plus the four new keys); `node --test tests/verification/*.test.mjs` 127 of 127.
- `npm run typecheck` passes with the check in place and without it (the check file moved aside and put back; sha256 `b8184272…` as in `ff94ac38`); `npm run build` passes (earlier seat's).

### The sizes (earlier seat's `node scripts/bundle-budget.mjs`, against the base built in a scratch worktree; reported, not gated)

`precache` code 11,347.8 to 11,350.1 kB (+2.3), `ru-*.js` 599.1 to 599.7 (+0.6), `th-*.js` 765.5 to 766.3 (+0.8), `index-*.js` unchanged at 2,114.8. The language chunks that were over their ceilings stay over by that much more.

### Would have been made otherwise

Nothing that changes behaviour. One choice to name: the unsolved transfer leaves phase `aborted` (the panel's existing "Docking called off") rather than clearing the rendezvous; this keeps the plan readable and adds no HUD text, and is the only reading under which the check's "flies nothing after" holds with the existing coast. The planner throws a typed error that its one caller catches, rather than returning null, so that no future caller can use a missing plan.

### Not run, and not checked

`npm test`, `tests/heavy/`, the fleet suites, the browser and `tests/validation/*` (never, by the brief). The HUD's two lines were read in the source, not seen in a browser. The Thai and Russian wording was not read by a native speaker. The planner's flight path was forced only by the check's mock of `apsisImpulse`, as no real flight reaches it.

### Left

The owner's signature on the table; Task 4's rows for the known-defect case's ten lines; the slow list (the nominal flights' case, 99 to 114 s).

### Group (i)'s hand-off (the orchestrating session, 2026-12-10)

On `claude/s20-wl` the code commit `ddda0d83` (the implementer's `c050233`, middle tier) is followed by (i)'s check commit `4bf03ff6` (from `ff94ac38`), pushed together. Two seats made it: the first wrote the source and had the check passing, and was cut off three times before its runs were done; a second took the working tree over, read the diff before anything else ("I would have made nothing different"), made the runs that were left and the commit. Nothing of the first seat's work was lost, and its figures are quoted as its own in the section above.

**Checked by the orchestrating session:**
- The diff, read: 48 lines in `rendezvous/plan.ts` and `sim/rendezvous.ts`, and four keys in each language.
- At the head, with the check commit: typecheck clean; `tests/astro-wl-pf04.test.ts` passes; `rendezvous` and `rendezvous-fuel` pass; `rendezvous-transfer-fallback` fails four cases: the three it failed before (the nominal flights' time-out; the solver table; 41.8 against 42.1 m/s) and its known-defect case, now red where it pins the silence, as the check commit said it would be.
- The probe, from the two outputs with the orchestrating session's comparer: no hash moves, 27 of 27; the gate 21; its base output has (h)'s head hashes.
- The fleet's acceptance grid on the group's tree: 131 rows, the two held rows fail (`h2a202/iss/90`, `angaraa5/sso/25`), nothing else.

**Rulings:**
1. **The prediction holds: no recorded flight moves**, and no flight reaches either fallback unforced (the probe; the docking flights of `watch-missions-flights-*`, 58 of 58 in the implementer's run; the grid).
2. **The planner says "no plan" by throwing** a typed error, `RendezvousPlanUnsolved`, which its one source caller (`Rendezvous.start()`) catches: the event at `warn` at the plan's time, no plan, the flight in `orbit`. The return type of `planRendezvous` is as it was, so the four test callers keep theirs. Every other reach of the planner (the panel, the verdict, the lessons, Monte Carlo, the session) is through a stepped `Simulation` (the implementer's audit). **Accepted:** a later caller cannot fly on a missing plan in silence.
3. **The unsolved transfer leaves the rendezvous in its phase `aborted`, the plan held as a coast**, where it might have cleared the rendezvous: the reading under which the check's "flies nothing after, to the plan's arrival" holds with the existing coast, and it adds no text. Accepted.
4. **The known-defect case of `tests/rendezvous-transfer-fallback.test.ts`** is red at the lines that pin the silence (`:201`, `:202`, `:203`, `:206`, `:211`, `:214`, `:220`, `:221`, `:224`, `:225`; read by the implementer on a scratch copy with the assertions made soft). Rows of Task 4's table ("the PF-04 pins"), as the check commit says.
5. **Wording for the owner [owner signs]:** the implementer's table above: `evt.rendezvousPlanUnsolved`, `evt.rendezvousTransferUnsolved` and their timeline labels, in three languages; the Thai and Russian texts have had no native reader. **And, for the owner to see with them, what the HUD shows after each, in texts that exist today:** after an unsolved plan, the note "Target orbit achieved" and no rendezvous panel; after an unsolved transfer, "Docking called off" with its detail, and the same note. The events say what happened; whether the note should is the owner's to ask.
6. **The deliberate breaks:** the transfer's event logged after the burn (2 of the check's 3 cases red), the transfer's guess flown (1 red), the planner's guess flown (1 red); each restored and compared byte for byte. The plan's two breaks, the second made at both sites.
7. **Sizes, for the D-38 table:** `th-*.js` now 1.3 kB over its ceiling and `ru-*.js` 0.7 kB over (the four keys add 0.8 and 0.6 kB), `precache code` +2.3 kB, `index` unchanged. `i18n-resolved-snapshot` counts 5,201 keys against the pinned 5,194.

**Group (i) is accepted as explained.**

**The hand-off run:** CI's run [48525973601](https://github.com/ROYIN001/Orbitlab/actions/runs/48525973601) on `5c1da38b`. `typecheck` green; `build` red at the budget step only (`other chunks` +35.8 kB, `precache code` +38.1 kB, `th-*.js` +1.3 kB, `ru-*.js` +0.7 kB: the implementer's figures). **Shard 3 was cancelled at 30 minutes**, on a slow runner (its reported case times sum to 5,000 s against 3,326 s on the last run it finished).
- Shard 2 finished (954 s): 19 files and 58 cases fail. New against the run on `fb51f5db`: the known-defect case of `rendezvous-transfer-fallback` (ruling 4: it passed before (i), pinning the silence). `astro-wl-pf04` passes; four time-outs of the run before pass (`d06-satellite-verdict` 1, `rendezvous`' TORU 3).
- Shard 1 finished (1,360 s): 15 files and 31 cases fail. Against the last shard 1 that finished (the run on `97ad37ad`) the only new case is (h)'s `real-sky.test.ts:33`; nothing of (i)'s; `mission`'s autotune at its limit and `design-ratings`' budget as before.
- Shard 3 reported 137 of 139 files (`worker-language-boundary` and `watch-missions-flights-f` no result; `watch-missions-flights-v` 1 case of 4; `rigid-return` 1 of 2). New against the last shard 3 that finished (the run on `97ad37ad`): four time-outs (`ascent`'s Soyuz crew ship at 53.8 s and Electron at 44.0 s against 30 s; `fleet-defaults`' two 300 s cases at 534 and 499 s). No assertion fails that passed before.
- The four unfinished files, run by the orchestrating session at the head: 11 cases, all pass.

No file is outside the lists. Group (i) stands as ruled.

Carried forward:
- **Rows for Task 4's table [owner signs]:** the known-defect case's pins (ruling 4); the wording (ruling 5).
- **For the D-38 table:** ruling 7.


## Task 3 (j)

The callers no group above reaches, and the drawn Earth on WGS-84 (answer 24 (ก)). Built on `5c1da38b` (groups (a) to (i)) in the tree `wl-j`; the check commit `031fff5b`'s five files (`tests/lunar-ephemeris.test.ts`, `vostok-render.test.ts`, `wgs84-sites.test.ts`, `render-aerial.test.ts`, `render-atmo-shell.test.ts`) are applied to the tree uncommitted and byte for byte (sha256 of the five kept in the scratch directory, compared after the one run that put them aside). No test, fixture or generator was touched or staged; no bound, timeout or assertion changed; nothing skipped; no pinned value, golden image or lesson-pack file re-recorded. The work was made in small steps, the site list first.

**Nothing under `src/physics/` changed but `lunar/ephemeris.ts`** (the fallback). **No wording changed** (comments only; `docs/PHYSICS.md` takes `b18ce48c`'s paragraph, true here).

### The sites, listed by grep before any code (tree at `5c1da38b`; the plan's lines have moved)

A star marks a site the plan does not name, with the reason. "Draws / reads out / computes" is the site's kind.

| site (old line) | read today | becomes | kind |
|---|---|---|---|
| `main.ts:96` import; `:2581` `sunDirectionEci(frame.jd)` | the old low-precision Sun | the Sun of date from the cheap route (`sunTrack(tableEop)` of `astro/base/ltan.ts`, as `ui/orbit/ground-track.ts` takes it) at `jd2(frame.jd)` | draws (sky, exposure, shading, pad floodlights) |
| `main.ts:2604` `enuFrame(frame.r)` (the stack's side and the camera's up) | radial frame | `enuBasis` of the base at the geodetic latitude of `frame.r` (the plumb line group (e) stands the stack on) | draws |
| `main.ts:2764` `enuFrame(focus.r)` (a stage flown home) | radial frame | the same `enuBasis` | draws |
| `main.ts:2788` `enuFrame(lunar)` (the Moon's frame) | radial about the Moon | **stays** (`enuFrame` stays for the Moon, plan §6) | draws |
| `main.ts:2497` (debris readout height of a Vostok return; already `geodeticFromEcef` since (b)) and `:242`, `:2775`, `:2803`, `:2812` (heights by `norm(r) − R_EARTH`) * | the sphere's height | `geodeticFromEcef(r).h`, as `f96d39f` has them (the vostokPartner's 100 km, the followed stage's `agl`, the camera's height for the shadows, the Vostok shadow focus) | reads out / draws |
| `main.ts:2393`, `:2451-2463` (the trail and the predicted conic through `onDrawnSphere`) * | mapped onto the drawn sphere | drawn as flown (the mapping retired) | draws |
| `render/orbit-view.ts:443` `gmst(bareJd)` | GMST (UTC as UT1) | `siderealAngle(jd)` of `orbit/earth-turn.ts`: the angle every designed orbit's state turns by (`stateAt`), as (h) ruled | draws |
| `render/orbit-view.ts:498` `sunDirectionEci(jd)` | old Sun | `sunTrack(tableEop)` at `jd2(jd)` | draws |
| `render/orbit-view.ts` globe `SphereGeometry(RE, 96, 64)` * | sphere | `ellipsoidGeometry(RE, 96, 64)` (`f96d39f`) | draws |
| `render/datum.ts:35` `geodeticFromEcef` (was `geodeticHeight`) in `onDrawnSphere`; `:58` `R_EARTH` in `onDrawnGround` | the display mapping onto the sphere; the sphere at rest on the sphere | mapping retired (`onEllipsoid`, `onDrawnSphere` gone); `landReturn` (was `onEllipsoid`); the sphere at rest stood on the WGS-84 ground | draws |
| `render/debris.ts:54` `enuFrame(r)` (a spent part's roll) | radial | `enuBasis` at the geodetic latitude of `r` | draws |
| `render/launchpad.ts:251` `enuFrame(r)`; `siteEci` (the pad turned by the frame's angle only) | radial; pad without the pole | `enuBasis(latitude, inertial longitude)`; the pad turned by the flight's own turn, the pole included (see "the pole") | draws |
| `render/recovery.ts:68` `enuFrame(eci)`, `SurfaceAnchor` on `R_EARTH + h`; `:~250` the sea's and the steppe's latitude by `asin(z/r)` | radial frame on the sphere; geocentric latitude | `SurfaceAnchor(lat, lon, height)` at the geodetic latitude and height (`ecefFromGeodetic`), up on the ellipsoid's normal (`enuBasis`); the sea's and the steppe's latitude geodetic | draws |
| `render/steppe.ts` (comments) * | sphere | the same code; the comments say the ground is the WGS-84 one (`f96d39f`) | draws |
| `render/scene.ts` globe, clouds, the rim shell, the sky's camera, `uAerialCam` * | sphere | `ellipsoidGeometry`, the rim shell flattened along z, the sky and the haze from the camera on its radius at its WGS-84 height, the sky pass's margin 25 km (`f96d39f`, `b18ce48c`) | draws |
| `render/atmosphere.ts` (the sky pass's margin; the uniform `uAerialCam`) * | 10 km | 25 km; the uniform declared (`b18ce48c`) | draws |
| `render/vostok-debris.ts:~188` glow height * | `|r| − R_EARTH` | `geodeticFromEcef(r).h` (`f96d39f`) | draws |
| `audio/launch-audio.ts:69` `heightOver` * | `|r| − R_EARTH − ground` | `geodeticFromEcef(r).h − ground` (`f96d39f`; the ground's elevation is above WGS-84 since (b)) | reads (the sound's height) |
| `ui/map.ts:93` `sunDirectionEci(jd)` | old Sun | `sunTrack(tableEop)` at `jd2(jd)` | draws (the terminator) |
| `ui/map.ts:140`, `:181`, `:199` `eciToLatLon(r, θ)` | `eciToLatLon` (geodetic since (b)) | `geodeticFromEcef` with the longitude counted from θ, `wrapPi`: the same numbers, the function not called | draws |
| `ui/telemetry.ts:74` `debrisRowAltitude`; `:812` the crew rows (`geodeticFromEcef` since (b)) | a stage's height above the sphere, a return's bodies above WGS-84 | every body above WGS-84; the row's flag `wgs84` is `fine` (`f96d39f`) | reads out |
| `ui/watch-logic.ts:457` | `geodeticFromEcef` already (b) | nothing changes in the code; its comment says "as every flight's" (`f96d39f`) | reads out |
| `ui/watch-missions.ts` (comment on Vostok's pad) * | comment | the ledger's text, true since (b) | comment |
| `replay/reference.ts:85` `gmst(launchJd) − gmst(ref.launchJd)` | GMST | `earthAngleAt` (the angle the flights turned by, with the table's UT1) | computes |
| `lessons/pack-sources/common.ts:85` `geoRaan` | `gmst(jd)` | `siderealAngle(jd)` (a design's orbit turns the Earth by it) | computes (a lesson's stored number) |
| `physics/lunar/ephemeris.ts:18` (Apollo's fallback) | `moonPosition`, `sunPosition` of `ephemeris-series.ts` | the base's `moonState`, `sunState` at the TT of the UTC date, then the same precession and central difference | computes (only outside the DE441 week) |

### What was taken from the two ledger commits, and what was not

- **`f96d39f` (the drawn Earth is the WGS-84 ellipsoid), taken:** `render/earth-shape.ts` (`ellipsoidGeometry`, `ellipsoidRadius`, on the base's `WGS84_F`); the globe, the clouds, the rim shell flattened along z and the sky's camera in `scene.ts`; the orbit view's globe; `datum.ts` (the mapping `onEllipsoid`/`onDrawnSphere` retired; `landReturn`; the sphere at rest stood on the ground WGS-84 gives, along the radius); `recovery.ts` (`SurfaceAnchor` at a geodetic latitude, longitude and height, up on the ellipsoid's normal; the sea's and the steppe's latitude geodetic); `steppe.ts`'s comments; `launchpad.ts` (the pad where the physics stands the vehicle, on the ellipsoid's normal); `vostok-debris.ts` and `audio/launch-audio.ts` (heights above WGS-84: the glow, the sound's height: the commit names the audio, the plan's list does not); `main.ts`'s hunks (the vostokPartner's 100 km, the trail and the predicted conic as flown, the followed stage's `agl`, the camera's height for the shadows, the Vostok shadow focus, the watch subject's height); `telemetry.ts` (every row's height above WGS-84, the row's flag `fine`); `watch-logic.ts`'s and `watch-missions.ts`'s comments (true since (b)).
- **`f96d39f`, not taken:** `src/physics/geodesy.ts`'s `geodeticEnu` (the module goes; the base's `enuBasis` is the ellipsoid's normal frame, called where the commit called `geodeticEnu`) and every `geodeticHeight` (the base's `geodeticFromEcef(r).h`); the rotation-credit row of the telemetry (`vRot`) and the launch pad's `groundPositionEci` placement (group (b) did both already, on the base); `tests/vostok-render.test.ts` (the check commit's); `onLand` as the capsule's flag (here `DescentCapsule.datum === 'wgs84'`, in `src/physics/rigid/escape.ts`, which is not touched: its comment still says group (j) retires the mapping, and does).
- **`b18ce48c` (the haze and the sky pass over the WGS-84 globe), taken:** `atmosphere.ts` (the sky pass's margin 10 km to 25 km; the uniform `uAerialCam`), `scene.ts` (`uAerialCam`: the camera on its radius at its WGS-84 height, in the globe's and the clouds' aerial perspective, set from the same `skyEci` the sky pass takes), and `docs/PHYSICS.md`'s paragraph (true of this tree). Its tests are the check commit's.
- **Added by this tree's differences, named:** the pad is drawn where the flight's own turn puts it, **the pole included** (plan §5, "(j) draws the pad where the flight's own turn puts it": 9.5 m at Baikonur and 11.8 m at the fleet's lift-off, the check's 1 m). `LaunchPadView.siteEci` forms the turn as `earth.turn` forms it: the frame's Earth angle, and the pole `polarMotion(xp, yp)` of `tableEop` at the frame's `jd` (read again only when `(xp, yp)` changes), so `render/launchpad.ts` now imports `orbit/eop-table.ts` and `astro/base/frames.ts`. **The check's frame has no `jd`** (`{ t, theta, debris, stages, altitudeAGL, thrust, throttle, r }`), so the pole cannot come from a date there: for a frame with no date the pad is where the vehicle's own place puts it when the vehicle stands within 50 m of it, and the angle alone otherwise. The dated path is the app's (every frame `captureFrame` makes has `jd`); I flew three pads (Baikonur, Plesetsk, Cape) 3 s on the pad, took the frame `captureFrame` makes and drew the pad: 0, 2.3e-10 and 9.3e-10 m from `sim.state.r`. **No check holds the dated path** (break G below stays green): a reviewer should read it. The landing zones, the drone ship, the sea and the steppe are placed by the Earth's angle alone (as `recovery.ts` did, on the ellipsoid now): they are not on the plan's list for the pole, and the physics' landing target (`groundPointEci`) includes it, so a drawn zone can stand up to the pole's 12 m from the physics' target; left, named.

### The callers' replacements, and the choices in them

- **The Sun** (`main.ts`, `ui/map.ts`, `render/orbit-view.ts`): `sunTrack(tableEop)` (the cheap route, as `ui/orbit/ground-track.ts` takes it) at `jd2(jd)`. The old Sun and the base's Sun of date differ over 2026, sampled every 6 h, by 0.0113° at most, 0.0052° on average (the picture's sky, exposure, terminator).
- **The Earth angle**: the orbit view's bare Earth takes `siderealAngle` (the designed orbits' own: `stateAt`'s `theta`, (h)'s ruling 4); the lesson source's `geoRaan` takes `siderealAngle` too (a design's orbit turns the Earth by it): **129.243° as before** (the unrounded 129.2425911° moves by 5e-8°); the replay's `alignTrajectory` takes `earthAngleAt` (the angle the flights turned by: the table's UT1), a choice between the two the sweep leaves blank: it differs from `siderealAngle`'s by the Earth's rate times the two launches' UT1 - UTC difference (up to about 50 m on the ground between launches months apart) and `compare.test.ts` (6 digits) is unchanged.
- **`enuFrame`**: the stack's side and camera frame (`main.ts`), a followed stage's (`main.ts`), a spent part's roll (`render/debris.ts`), the pad's and the recovery anchors' take the base's `enuBasis` at the geodetic latitude (the plumb line group (e) stands the stack on); `enuFrame` stays for the Moon's frame (`main.ts`, `enuFrame(lunar)`), abort and return guidance and the readout frames (§6).
- **Apollo's fallback** (`lunar/ephemeris.ts`): the base's `moonState` and `sunState` (GCRF) at `utcToTt(jd2(jd))`, then the same precession and central difference as before (the check's `fallbackMoon` is this). It is reached only outside the DE441 week, by the drawn Moon (`main.ts`) of every flight outside it; **the probe never reaches it** (a counter in a scratch copy: 0 calls over the whole probe, Apollo 11 included). Its values move (rows for Task 4's table, old to new): the Moon, against the DE441 table at the table's days (every 24 h, the week), the series was within 281 km at the worst and the base is within 10.8 km; the two differ by 284 km at the worst (60 to 143 km at the days sampled); outside the week the two differ by 182 km on 2026-10-01 and 132 km on 1969-08-01; the Sun, against the table, the series was 271,000 km off (0.1°) and the base is 969 km off. No pinned value reads it.


### The moved cases (the import-walk set, base against this tree, each at its own run)

The set: 81 files chosen by an import walk from every test file to the changed sources (`j/walk.mjs`), the long flights left out (the six `watch-missions-flights-*`, `eo-phy-6/apollo11`), run once at the base with the five check files in place (`j/base`, 909 cases: 880 passed, 30 failed; 12 of the failures outside the known-failing file, all in the group's five files) and once at this tree (919 cases: 898 passed, 21 failed; 16 in the known-failing file, 5 the marked ones). Compared case by case (`j/cmp-cases.mjs`), 25 cases moved, exactly these:

- **The five marked ones of `vostok-render.test.ts`, red from (j) on, as the check commit says:** "puts a body on the real ground on the drawn ground", "moves only a Vostok return…" (red at the base through the renamed call, red here through the value: 12.97 km), "stands on the drawn ground, whatever the recording's chord…", "puts the fields on the drawn sphere…", "reads the hatch, the seat and the module… Blok E above the sphere" (red at the base through the renamed flag, red here through the value). Three of them moved passed to failed, two stay failed.
- **Every new statement green:** `vostok-render` 4 (the return where it flies; the sphere at rest on the WGS-84 ground; the fields on the WGS-84 ground, the worst vertex under 5 cm; every body above WGS-84), `render-aerial` 4 (the pinned shader lines and the skip replay), `render-atmo-shell` 1 (the haze's camera over Plesetsk's pad), `wgs84-sites` 10 of 10 (the file could not load at the base: the missing module).
- **Two time-outs in the known-failing file passed** (`rendezvous.test.ts` TORU: "docks by hand…", "misses a contact…"): not findings.
- **No other case moved.** The 16 failures left in the known-failing file are the same cases, with the same messages (`lesson-packs.test.ts`'s six included: its "each file what its source writes" is on the expected-to-move list already, and the lesson source's one stored number is unchanged, above).

### The probe, against the prediction ("no recorded flight moves")

The probe (`WL_ROUNDS=1`, `WL_PARTS=fleet,placement,lessons,apollo`, `--maxWorkers=1`), on the base (`j/base`, `j/probe-base.json`, 96 s) and on the base with this diff applied (`j/tree`, `j/probe-tree.json`, 93 s), each 1 of 1, compared with the earlier groups' script (`j/probe-compare.txt`): the gate 21 of 27 and 21 of 27, the same rows; **hashes moved 0 of 27**; rows with a changed status, verdict, event set or debris outcome 0; every apsis, inclination, node, dv left, max-Q and end time differs by 0.0000 at the largest; debris 158 and 158, 136 impact points moved by 0.00 km and 0.00 s; every placement and lesson flight "hash same"; Apollo 11: the same 64 event keys, the largest event time change 0.0000 s, TLI and entry the same, the state after the entry interface 0.0 m apart. **The prediction holds. The probe's Apollo part, and the whole probe, never reaches the fallback** (a counter in a scratch copy, 0 calls; the counter was shown to count by one call outside the week).

### The deliberate breaks

Each on the scratch worktree `j/tree` with the five check files copied in, one file changed, restored and compared byte for byte (`cmp`); logs in `j/breaks/`. The five marked ones are red in every row that runs `vostok-render` (C to F) and are left out of the "red" column.

| Break | Cases red besides the marked ones |
|---|---|
| A. a pad drawn on the sphere (`launchpad.ts`: the pad at `R_EARTH + altitude`, geocentric) | `wgs84-sites`: "draws every pad on the flattened globe, where the physics puts it, to a metre" (1 of 10) |
| B1. the fallback left on the series (`lunar/ephemeris.ts` of the base) | none: `lunar-ephemeris` 8 of 8 |
| B2. the fallback's Moon is the base's Sun; B3. the base's Moon 1.2 h late | none: 8 of 8; with `astro-propagate-units`, `astro-wl-constants`, `fx3-thai-moon-labels`, `sky` (B2): 30 of 30 |
| C. the globe left a sphere (`ellipsoidGeometry` unflattened) | `wgs84-sites`: "builds a globe whose every vertex lies on WGS-84…" (1) |
| D. the haze's camera not at its WGS-84 height (`uAerialCam` from `camEci`) | `render-atmo-shell`: "the haze sees the camera at its height above WGS-84…" (1) |
| E. the sphere at rest stood on the 6,378.137 km sphere (`datum.ts`) | `vostok-render`: "stands on the drawn WGS-84 ground…" (1) |
| F. a telemetry row's height above the sphere (`telemetry.ts`) | `vostok-render`: "reads every body above WGS-84, the hatch, the seat and the module to a tenth in the return" (1) |
| G. the dated pad without the pole (`launchpad.ts`) | none: `wgs84-sites` 10 of 10 |

**Two findings for the reviewer: the check holds no wiring of Apollo's fallback** (B1 to B3: the re-pointed test computes its own base Moon, `fallbackMoon`, and compares it with the table, so it holds the base's Moon against DE441, and `lunar/ephemeris.ts`'s fallback branch is called by no check; the drawn Moon of every flight outside the week goes through it), **and none holds the dated pad's pole** (G: the check's frame has no date, the fallback branch of `siteEci` carries it). Neither is mine to add (no test is written here); they are rows for Task 4's reference author.

### The runs (counts)

- The five check files: 73 cases, 68 pass; the five red are the marked ones (`j/set-head.json` among the 81 files).
- The import-walk set, above: 919 cases, 898 passed, 21 failed (16 known, 5 marked); 5 min 35 s at this tree, 6 min 8 s at the base (not a measurement).
- `npm run typecheck` passes with the five in place; with the five put back to their committed text it fails at five lines of the old `tests/vostok-render.test.ts` (TS2305 on `onDrawnSphere` and `onEllipsoid`, TS2339 on the row's `wgs84`: the old file is what the check commit replaces), and the five were restored byte for byte (sha256 compared). `npm run build` passes.
- `npx vitest run tests/architecture.test.ts tests/i18n-worker-path.test.ts tests/astro-wl-constants.test.ts`: 3 files, 27 of 27. `node --test tests/verification/*.test.mjs`: 127 of 127.
- **`select-checks`** (the changed files of this commit, with the report and the fragment): the full set, because `physics/lunar/ephemeris.ts` is `physics-shared`: commands typecheck, build, budget; unit 421/421; browser 61/61; heavy 34/34; sixdof-fleet 6/6. The render, launch-ui, audio, watch, replay and lessons rules are named for the others (`app-build`, `render`, `launch-ui`, `audio`, `watch`, `replay`, `lessons-worksheets`, `composition-root`, `privacy-inventory`). The journeys that look at the picture are a separate session's.

### The sizes (`node scripts/bundle-budget.mjs` on the build's log, base built in `j/base`; reported, not gated)

`index-*.js` 2,114.8 to 2,115.2 kB (+0.4), `other chunks` 2,403.8 to 2,402.4 (-1.4), `precache` code 11,350.1 to 11,349.1 (-1.0), `ru-*.js` and `th-*.js` unchanged (599.7 and 766.3). The budget stays red in the same four groups as at the base (other chunks +34.4, precache code +37.1, ru +0.7, th +1.3).

### Which old functions have no source importer left

`groundPositionEci`, `sunDirectionEci`, `sunRightAscension` (`orbital.ts`), the whole of `src/physics/geodesy.ts` (`geodeticHeight`, `geodeticLatitude`, `geodetic`, `WGS84_A`, `WGS84_F`), and the whole of `src/physics/ephemeris-series.ts`: none is imported by a source file now (comments name them); tests still import them, so they stay until Task 4. `gmst`: one source importer, `orbit/earth-orientation.ts` (the Sky panel's holder, kept by (h)); **`eciToLatLon` keeps five source importers, all under `src/physics/`** (`simulation.ts`, `sim/fall.ts`, `sim/ship-descent.ts`, `sim/debris.ts`, `rigid/debris-runtime.ts`), which this group may not change (it already returns the geodetic latitude, since (b)); `enuFrame` stays by §6; `onEllipsoid` and `onDrawnSphere` of `render/datum.ts` are gone.

### Would have been made otherwise

Nothing that changes a flight. Three things a reviewer may want otherwise: the dateless-frame branch of the pad's pole (it exists because the check's frame has no `jd`; a dated frame is the app's); `earthAngleAt` for the replay's alignment (a choice between two, above); and that the landing zones and the steppe take no pole.

### Not run, and not checked (the picture)

`npm test`, `tests/heavy/`, the fleet suites, `tests/validation/*` and the browser, never, by the brief: **nothing was seen**. A person, or a journey, should look at: the globe's limb and haze from the pad and from orbit (the flattened globe, the rim shell, the sky over Plesetsk (the ledger found it black without the camera put on its radius), the polar limb where the 25 km margin matters); a pad at high latitude, Plesetsk above all, and the pad's terrain rim; a landing zone at the Cape and the drone ship's sea; Vostok's return (the capsule over the steppe, its fields, Gagarin on the ground, the sphere at rest, the shadows) and the telemetry's debris and crew heights (the hatch and the seat to a tenth, a stage above WGS-84 now); the orbit view's flattened Earth with its Sun and its turn; the map's terminator and tracks; the sound's height. Also the old Sun's 0.011° and the pole's 12 m on the pad.

### Left

Task 4's rows: the five marked assertions; the fallback's old to new values (above); the check's two gaps (the fallback's wiring, the dated pad); `DescentCapsule.datum`'s comment in `src/physics/rigid/escape.ts`, which says group (j) retires the mapping (physics, not touched here); the five `eciToLatLon` physics importers.

### A fix at the hand-off

`src/render/launchpad.ts` had a second path for a frame with no date: where the vehicle stood within 50 m of the pad (`PAD_STANDS_WITHIN`), the vehicle's own place marked the pad. It existed because the check's hand-made frame carried no `jd`, and it made "the pad drawn where the physics stands the vehicle, to a metre" true by taking the vehicle's place for the pad's. It is removed, with the constant. A frame with no finite date now gets the pad where the Earth's angle alone puts it (the pole unknown, up to 15 m); nothing reads the vehicle's place to place the pad. A dated frame, the only kind the app has (`VisualFrame.jd` is required), is unchanged: the pole of `tableEop` included.

The check's frame was at fault and is given its date by a reference author (`jd: sim.julianDate()`). Verified on a scratch copy of `tests/wgs84-sites.test.ts` (removed, never staged), the one frame of the pad case given that date: the case passes. Distance between the drawn pad and the vehicle, m:

| Pad | dated | dateless |
|---|---|---|
| baikonur | 4.7e-10 | 9.55 |
| plesetsk | 4.7e-10 | 10.49 |
| cape | 0 | 11.18 |
| kourou | 9.3e-10 | 11.69 |
| starbase | 9.6e-10 | 9.87 |

The five check files as they stand: `wgs84-sites` red on the pad case (the frame is not yet dated) and the five marked cases of `vostok-render` red; `render-aerial` and `render-atmo-shell` green. `npm run typecheck` passes.

### Group (j)'s hand-off (the orchestrating session, 2026-12-10)

On `claude/s20-wl` the code commit `5afc8e70` (the implementer's `042b3ecc`, middle tier) and its fix `e6136fb7` (the implementer's `e8b7dc7c`, ruling 2) are followed by (j)'s check commit `080276bd` (from `031fff5b`) and a reference author's fix to it, `5cea7cfa` (from `88efecf0`, large tier, written on the checks' lineage without the implementation: rulings 2 and 3), pushed together.

**Checked by the orchestrating session:**
- Read line by line: the pad (`render/launchpad.ts`), the fallback (`physics/lunar/ephemeris.ts`) and the replay's alignment (`replay/reference.ts`), and the fix's diff. The rest of the picture's files were read against the implementer's table of sites only: the picture is for the journeys and for Task 3's independent reviewer (ruling 9).
- At the head, with the two check commits: typecheck clean; the five check files, 74 cases, 69 pass. The five that fail are the marked ones of `vostok-render`, with the implementer's figures (12.97 km). The pad case passes with its frame dated; the new fallback case passes.
- Three deliberate breaks on a scratch tree at the head, each restored: the fallback's Moon a minute late (the new case red: 64.09 km against 1 mm); the fallback's Sun read at the UTC date taken as TT (red: 1,002.6 km); the dated pad without the pole (the pad case red: 9.55 m against 1 m). The implementer's breaks B1 to B3 and G, which no check saw, are seen now.
- The probe, from the implementer's two outputs with the orchestrating session's comparer: no hash moves, 27 of 27; the gate 21; its base output has (i)'s tree's hashes. The fix changes `render/launchpad.ts` only.
- The fleet's acceptance grid was not run on this group's tree: no flight reads what changed. Under `src/physics/` only the fallback of `lunar/ephemeris.ts` changed, and the one profile that flies by the Moon starts only with the whole mission inside the DE441 table (`sim/apollo.ts`, `inEphemerisTable`).

**Rulings:**
1. **The prediction holds: no recorded flight moves** (the probe). In the import-walk set (the implementer's run) the cases that moved are the check commit's: the five marked ones, the new statements, and two time-outs that passed.
2. **The pad of a frame with no date.** The implementer's first commit drew the pad at the vehicle's own place when a frame had no date and the vehicle stood within 50 m: a path made for the check's hand-made frame, which carried no `jd`, and one under which "the pad where the physics stands the vehicle, to a metre" could not fail. **The check was at fault, not the code's dated path**: a picture can take the pole only from a date, and every frame the app makes has one. The reference author dated the frame (`jd: sim.julianDate()`, the bound of 1 m unchanged); the implementer removed the path and its constant. A frame with no date now gets the pad where the Earth's angle alone puts it, 9.5 to 11.7 m from the vehicle at the five pads measured; the app makes no such frame.
3. **A case for Apollo's fallback, which none called.** The interface, ruled from the plan's §6 "Deletions" (the fallback onto the base's `moonState` and `sunState`): outside the DE441 week `r = P · b(jd)` and `v = P · (b(jd + 60 s) − b(jd − 60 s)) / 120 s`, with `P = precessionFromJ2000(jd)` and `b` the base's position at `utcToTt(jd2(jd))`; held to 1e-3 m and 1e-6 m/s (rounding room, not a tolerance on the model) at four dates from 1961 to 2049, with the base's Moon a minute on asserted more than 50 km away so that the bound is seen to tell.
4. **The fallback's values move** (the implementer's figures: the Moon by up to 284 km between the series and the base, and against DE441 at the table's days from 281 km to 10.8 km at the worst; the Sun from 271,000 km off to 969 km). The plan's deletion, so predicted in kind; no pinned value reads it and no flight flies on it (above); the drawn Moon of every flight outside Apollo's week does. Rows of Task 4's table.
5. **The landing zones, the drone ship, the sea and the steppe are drawn without the pole**, by the Earth's angle alone, as they were before (j); the physics' landing target has the pole since (b). A stage that lands on its target can therefore stand up to 12 m from the drawn zone's centre. **Known and left** ((j)'s list in the plan names the pad, not these), and named for Task 3's reviewer and the owner: the pad's dated turn would serve them the same way, a small change if it is wanted.
6. **The replay's alignment takes `earthAngleAt`** (the table's UT1, the angle the flights turned by) where the sweep leaves the choice open; the designed orbits' views and the lesson source's `geoRaan` take `siderealAngle`, as (h)'s ruling 4 has the designed orbits. Accepted: `compare.test.ts` is unchanged and the lesson's stored 129.243° is unchanged (5e-8° in the unrounded figure).
7. **The five marked assertions of `tests/vostok-render.test.ts`** are red from (j) on, as the check commit says. Rows of Task 4's table.
8. **Sizes, for the D-38 table** (the implementer's figures): `index-*.js` +0.4 kB, `other chunks` −1.4 kB, `precache code` −1.0 kB; the budget red in the same four groups (`other chunks` +34.4, `precache code` +37.1, `ru-*.js` +0.7, `th-*.js` +1.3 kB).
9. **Nothing of the picture was seen by a seat** (the implementer's own words). The browser journeys are run once more on this push's head by a separate cloud session (the decision of 2026-12-09), asked this time to describe what the screenshots of a pad, the globe's limb, a landing and Vostok's return show; its result is recorded below when it reports. A person should still look, at what the implementer lists under "Not run, and not checked (the picture)": above all the limb and the haze over Plesetsk, a pad at high latitude, a landing zone, Vostok's return and the orbit view's flattened Earth.
10. **Without a source importer after (j):** `groundPositionEci`, `sunDirectionEci`, `sunRightAscension`, the whole of `src/physics/geodesy.ts` and of `src/physics/ephemeris-series.ts`; they stay for the tests that import them until "Then", item 1, and Task 4. `eciToLatLon` keeps its five importers under `src/physics/`, and the comment on `DescentCapsule.datum` in `src/physics/rigid/escape.ts` still speaks of (j) as to come: both for "Then", item 1.

**Group (j) is accepted as explained.**

**The hand-off run:** CI's run [48533719382](https://github.com/ROYIN001/Orbitlab/actions/runs/48533719382) on `6c11c4eb`. `typecheck` green; `build` red at the budget step only (`other chunks` +34.4 kB, `precache code` +37.0 kB, `ru-*.js` +0.7 kB, `th-*.js` +1.3 kB: the same four groups, 1.4 and 1.1 kB less than at (i) in the first two). **All three shards finished**, the first run since `97ad37ad` in which they did: 421 files, 49 fail; 11,347 cases, 126 fail.
- Shard 1 (948 s): 16 files and 35 cases fail. New against the run on `5c1da38b`: the five marked cases of `vostok-render` (ruling 7). `lesson-packs`' circles case, a time-out of the run before, passes.
- Shard 2 (1,330 s): 20 files and 62 cases fail. New: four time-outs of the slow list (`d06-satellite-verdict` 1, `rendezvous`' TORU 3), the four that timed out on `fb51f5db` and passed on `5c1da38b` (this runner took 1,330 s where that one took 954 s). No assertion new.
- Shard 3 (1,576 s): 13 files and 29 cases fail. Against the last shard 3 that finished (the run on `97ad37ad`): three time-outs new (`ascent`'s Electron at 30 s; `fleet-defaults`' two 300 s cases), all seen on the cut run on `5c1da38b`; no assertion new. The held rows (`h2a202/iss/90` twice, `angaraa5/sso/25`) as before.

No file is outside the lists. Group (j) stands as ruled.

**The journeys** (the decision of 2026-12-09), run once on `6c11c4eb` by a separate cloud session that changed nothing (Node v22.23.5, four cores, 2026-12-10, the runner's 3,888 s): `npm run build` passes; 61 journeys listed, 55 run and 6 held by design (the teaching tools: `case-worksheet-exports`, `classroom-preparation`, `fx2-design-check-focus`, `instructor-loading`, `lesson-packs`, `recheck`); **55 of 55 pass**, none run again. Asked to describe the pictures, the session opened 14 of the runner's 99 screenshots (about 640 by 400): a Soyuz on its pad by night, at dusk and by day stands upright on the ground, nothing floating or sunk at that size, the day sky blue; the orbit view's globe is whole, with a soft edge of air and no gap or cut; an ascent at T+3:08 with a stage falling away. **It saw no defect, and it saw none of the scenes (j) changes most**: no screenshot shows a high-latitude pad, the limb and the haze from the pad or the early ascent, a stage landing on a zone or a ship, Vostok's return, or the map's day and night line at a size that can be judged. Ruling 9 stands for those: they are still for a person, or for a session that drives the app to them and takes the pictures; said to the owner on 2026-12-10.

**The pictures** (ruling 9), taken by a second cloud session that drove a production build to the scenes and changed nothing (1280 by 800 at scale 2, software WebGL as the journeys, no console error in any run): 18 pictures at `4b377ae2`, then 12 comparison pictures at `4b377ae2` and at `5c1da38b`, the commit before (j), on a private page handed to the owner. The scenes: Soyuz-2.1b from Plesetsk on 2026-06-21 at 09:00 UTC (the pad close, wide and low; T+60 s and T+150 s; after insertion; the globe from orbit), Falcon 9's landings in Watch (LZ-1 and the drone ship), Vostok-1's return in Watch (under its canopy at 2.3 km, and at rest on the ground with its shadow), the map at T+12:00 and the orbit view. Not reached: a low camera over a pole, and the cosmonaut on the ground. The orchestrating session looked at ten of them itself (five of the first set, and of the pairs the pad at the earlier commit, "ten wheel steps" and "twice that distance").
- **(j) repairs the picture at Plesetsk.** At `5c1da38b` (the physics on WGS-84 since (b), the Earth still drawn as a sphere) the sky at T+60 s is a white-out above a hard black edge and the pad's scene is washed grey-white; at the head the sky is blue with a bright haze at the horizon. The state between (b) and (j) was never on main.
- **The dark oval at the foot of the pad is at both commits:** the pad's own, not (j)'s.
- **New with (j): a blue band along the edge of the pad's ground patch**, when the exterior camera is pulled back about 30 km at T+60 s over Plesetsk. The arc is at both commits (the edge of the local ground round the pad); after (j) the globe's haze shows as a blue band just outside it. One pose, and a matter of look; whether Baikonur and the Cape show it is not known (their pictures in that pose look straight down). **Named for Task 3's reviewer** (`render/launchpad.ts`'s terrain against `scene.ts`'s haze; the implementer had listed "the pad's terrain rim" among what to look at), for the fix round if the reviewer calls it a seam.
- Vostok's return, the two landings (the booster standing 2 to 5 m from the zone's centre, the app's own miss being 2 m), the globe from orbit and the map's Sun (its marker at about 42° E 23° N, where the Sun stands at 09:12 UTC on that date, the night shading opposite): nothing wrong seen.

Carried forward:
- **Rows for Task 4's table [owner signs]:** rulings 4 and 7.
- **For Task 3's reviewer:** rulings 5 and 6, the picture's files (ruling 9), and the blue band at the pad's ground patch (the pictures).
- **For the owner:** ruling 5's choice and ruling 9's look at the picture, with the journeys' result and the pictures' page.
- **For the D-38 table:** ruling 8.

## Task 3 (k)

The step schedule's six defects and the sub-step count (answers 27 (ก) and 28 (ก)). Built on `6c11c4eb` (groups (a) to (j)) in the tree `wl-k`; the check commit `2a836181`'s two files (`tests/astro-wl-steps.test.ts`, `tests/integrator-convergence.test.ts`'s comment) are applied to the tree uncommitted and byte for byte (sha256 `f464e14a…` and `85703b0e…`, as in `k/check-sha.txt`; compared again after the one run that put them aside). No test, fixture or generator was touched or staged; no bound, timeout or assertion changed; nothing skipped; no pinned value, hash or lesson-pack file re-recorded. The work was made in small steps, the site list first, then one defect at a time with `tests/astro-wl-steps.test.ts` and `tests/integrator-convergence.test.ts` run after each (`k/runs/`).

### The sites, listed by grep before any code (tree at `6c11c4eb`; the plan's lines have moved)

| site (old line) | read today | becomes | defect |
|---|---|---|---|
| `simulation.ts:212` the constructor's `opts` type, `:225` beside `rigidDt`'s check | no such option | `pointMassSubsteps?: number`; an integer of at least 1 (default 1), else `RangeError`; kept in a `readonly` field | sub-step count |
| `simulation.ts:1210` (the point-mass branch's `rk4Step`; `:1207` descent and `:1448` the debris step are other branches and stay) | one `rk4Step` over the step | `pointMassSubsteps` RK4 sub-steps over the same step, the acceleration closure built once (the step's held decisions); one sub-step is today's call | sub-step count |
| `simulation.ts:933` `if (s.t >= 0)` (the hold-down release) | step end must be at or past 0 | past `−1e-9`, the slack `processScheduledActions` already uses for the same action (`:555`, `:558`) | H (shared) |
| `simulation.ts:1291` and `:1305` (`s.t += dt` before `consume` for the six-DOF only, after the staging handlers for the point mass) | the point mass's clock is the step's start while `consume` and the handlers run | one unconditional advance before `consume`, as the six-DOF's | S |
| `sim/staging.ts:111` `s.t + delay`, `:255` `s.t + sepDelay`, `:240` `prev.cutoffTime + …` | read the clock the point mass had not yet advanced | **no edit**: they take the advanced clock by S (the plan names them as the sites S reaches) | S |
| `simulation.ts:798` (`suggestedDt`, after the transient clamp) and `:803-807` (the planned-change clamp) | ends a step on a pending action and on `nextPlannedChange` only | adds, for `!this.rigidRuntime` and not prelaunch, a clamp on `VehicleModel.nextKnownChange` (the list of the events case) and on the fairing's next crossing | L, F |
| `vehicle.ts:757` `nextPlannedChange` | thrust steps, commanded cut-off, hot light | stays; a new `nextKnownChange(t)` beside it adds start-up ends, tail-off ends, thrust-ramp ends, engine events, jettisons, the strap-on throttle step and the timed fairing | L |
| `simulation.ts:1107` `if (this.rigidRuntime && active && thr.burning)` (the split at the propellant boundary) | six-DOF only | `active && thr.burning`, both models; for the point mass the slew limit (`:1173`) is applied after it, over the step the split left | L |
| `simulation.ts:1316` `checkFairing(alt, q, atm.rho, vAirMag)` | the step-start height, q, ρ and air speed | the step's end state: `earth.height`, `earth.density` times the density factor, ½ρv², and the air speed from `airVelocity` (six-DOF) or `v − ω×r` (point mass); the end state is kept for the next step's prediction | F (shared) |
| `sim/staging.ts:280` `fairingReleased` (the rule) and `:366` `checkFairing` | the rule and its action | the rule stays as it is; a new `fairingGaps` beside it predicts the crossings of its four conditions from two end states, for the point mass's steps to end on | F |
| `vehicle.ts:647` (`thrust`) and `:852` (`consume`) `tSince > 20` | the throttle step applies one step after a landed 20 s | `>= 20 − 1e-9` at both | V (shared) |
| `vehicle.ts:874` (core), `:913` (strap-on), `:937` (hot stage) `usablePropellant <= tailoffReserve(…)` | the sensor trips at or below the reserve | at or below the reserve plus `flow × 1e-6`, the slack the split uses (`simulation.ts:1118`, `:1127`, `:1133`) | U (shared) |
| `vehicle.ts:869` (the commanded cut-off's own `> reserve`) | commanded cut-off with propellant above the reserve | **unsure, left as it is** (a margin of `flow × 1e-6` where the two branches both read true; the first wins; no flight reaches it) | U |

Not changed, though read: `simulation.ts:1207` (descent), `:1448` (debris), `stepOrbit`, the coasts (`propagateCoast`), `rigid/runtime.ts:593` (the six-DOF's own sub-steps), `sim/apollo.ts:399` (its own reserve arithmetic).

**The order, stated:** (1) the sub-step count (independent of the rest; it turns the sub-step case's refusals and its k = 1 against 64 green or not); (2) U; (3) V; (4) H; (5) S; (6) L, in two parts (the depletion split, then `nextKnownChange`); (7) F, in two parts (the end state's judging, then the crossings). Each followed by the two files.

**What was found that the plan does not say (sites the table does not carry).** The depletion split, now flown by the point mass, is split again on the level of the step it left (up to three passes; a step the tanks never limited stands at once, so the six-DOF's 0.01 s steps are bit for bit what they were): the reserve is a tail-off at the step's flow, and a 0.25 s step that runs the tanks short flies a lower level than the shorter step the split leaves, which put Apollo 11's S-II 5.2e-4 s late (E2, E3). The point mass's slew limit is applied over the step the split left (it was applied over the step asked for). The landed instant is rounded up to the instant itself (`s.t + dt >= instant`), and a fairing's clock instant is ahead until `t` is at it, since its rule reads `t >= instant` with no slack. These are mine to explain, not the plan's; each is a few lines in `simulation.ts` and `vehicle.ts`.

### Each defect, in the order made, and what it turned green (`k/runs/01…11`; the two files after each)

| step | defect | turns green | figures after the last step |
|---|---|---|---|
| 1 | sub-step count | the sub-step case: seven `RangeError`s, k = 1 against 64 at T+500 s on three rows, its bounds | k = 1 within 2.5 mm, k = 8 within 0.093 mm of k = 64 (bounds 5 cm, 2 mm); k = 1 at T+500 s at least 4.4e-4 m (bound 1e-6 m) |
| 2 | U | E6 (three vehicles) | trips in the step |
| 3 | V | E1b on Falcon Heavy | 1.8e-14 s |
| 4 | H | E4 on the five liquid-first rows, own step and k = 2, 4 | evt.liftoff at −1.9e-14, −5.1e-16, −4.7e-15 s |
| 5 | S | nothing alone: the cut-off event stamps move to the step end (E2 7.7e-2 → 2.2e-3 s on Falcon 9) | |
| 6a | L, the split (second pass included) | E2 and E3 on all seven rows (with S) | E2 exactly 0, E3 ≤ 1.1e-13 s |
| 6b | L, known instants | E1 and E1b on all rows but Soyuz's timed fairing; then rounded up: Soyuz | E1 ≤ 3.4e-12 s (Apollo), E1b ≤ 3.4e-12 s |
| 7a | F, judged on the end state | nothing alone: E5 stays red (crossing 0.14 s, 0.12 s before the end) | |
| 7b | F, the landing | E5 on Falcon 9 and Falcon Heavy | the crossing 6.0e-8 s before the jettison step end |

After step 7: `astro-wl-steps.test.ts` 9 of 9; `integrator-convergence.test.ts` the step-halving case still red ("T+500 s, k = 2 to 4 against k = 1 to 2, position"), on the known-failing list, bounds unchanged (Task 4's row).

**What was taken from the scratch (`apply_probe.py`, `scratch-src.diff`) and what was not.** Taken as an idea, written again: the landing on the placard's quantities by a secant on the heat flux's and q's logarithm and on the height (the scratch aimed 1e-7 s past; here each step aims 2 % short until the prediction is within 2e-6 s, then 6e-8 s past, so an error of the secant cannot take the step over the crossing by more than that); the end-state judging; the clock before `consume`; the point mass in the split; the nanosecond of slack of H; the list of instants of L (from the plan's, not the scratch's `__nextKnown`). Not taken: P, D, E, G, Q, X, the diagnostics B, A, R, N, and the scratch's switches and `__probe` plumbing. Not in the scratch: the second pass of the split, the round-up of a landed instant, the fairing's no-slack instant, the slew over the split step.

### Stops

**The group is stopped on three findings; nothing was changed to get past any of them.** Measured one defect at a time on scratch trees (`k/wt-v`, the commit with one defect taken back out; `k/tools/variant.py`).

1. **`design-warnings.test.ts`, "noLiftoff is the flight's `evt.noLiftoff`" still fails** (`soyuz21a` at static T/W 1.00: release T/W 0.0115 apart against 0.01), the case the hand-off of (b) said (k) must turn green. H does what it should: the flight now releases in the replay's own step (−1.9e-14 s; the replay's `end` = 0). The flight's unrounded T/W there is 1.01632 (1.01672 with H taken out, a step later), the replay's 1.00846; logged rounded 1.02. The 0.0079 is mass: `padBurnS: 2` (the R-7's pad run, `simulation.ts:338`, at ignition) takes about 2.4 t from the flight (302,822 kg at release) that `holdDownRelease` (`src/design/warnings.ts`) does not carry (about 305.2 t), 0.8 % of T/W. Falcon 9 (no pad run) agrees to 0.004. H moves the figure by 0.0004. **What would turn it green is not in group (k)'s files and is not a defect of the step schedule.**
2. **`design-warnings.test.ts`, "fixedThrustOverAccel names exactly the stages the fleet flies over its acceleration limit" fails with the commit and passes at the base** (not in the known-failing file): Falcon Heavy's core peaks at 47.38 m/s² at [161.2279, 161.3279] s against 45 (the bound 45.9), 45.17 at the base. Variants: S, L's known instants, F, U, V, H taken out: 47.38 to 47.40; **L's depletion split taken out: 45.17.** The side boosters' depletion now lands at its instant with its tail-off starting from the full level (`stopLevel = level`); at the base the sensor trips up to a step late with `stopLevel` scaled down to the propellant left, a weaker tail-off. The core, no longer throttled once the boosters are `burnedOut`, goes to 1.0 while they still tail off (boost 0.548 in the step): 17.24 MN over 363.9 t. The model's rule (core unthrottled at the boosters' burnout, the tail-off 0.25 s) is not (k)'s; the static warning does not name the core. The peak was 47.2 at (b)'s hand-off at the same place and ruled for (k) to remove; it is the exactness of L that puts it back.
3. **A debris outcome changes: `soyuz21a/leo/50`, the fourth of the Blok B/V/G/D boosters** (impact at 492.41 s at the base; alive at the flight's end, 492.609 s, in the tree; the other three impact, 0.45 to 0.5 s later). Variants: **S taken out restores it** (end 492.619, impacts 491.87 to 492.37, all four); L, H, F, U, V taken out do not. S times the separation from the burnout step's end (117.910 s against 117.871 at the base, 117.810 without S): the plan's own E3; the falls are 0.5 s later on the debris's step grid, and the flight ends (at the insertion, 492.6 s) 0.25 s before the last impact. It is a coincidence of the flight's end with a falling piece, not a different fall (the three others impact at 492.36, 491.86, 492.36 s).

### The probe (base and tree, each once in its own scratch worktree; `k/probe-base.json`, `k/probe-tree.json`, `k/probe-compare.txt`; 534 s and 533 s)

- **Gate 21 of 27 and 21 of 27, the same rows; no row flipped.** Statuses unchanged on 27 rows; the verdicts (`acceptanceFailures`) unchanged; hashes moved 27 of 27 (as predicted); no NaN.
- Point mass, end state, 25 rows in orbit at both (the prediction's insertion figures are not in the output; the end-state ones are): osculating perigee median 31 m, at most 1.08 km (`angaraa5/leo/25`); apogee median 85 m (band 0.48 km), at most 7.13 km (`protonm/gto/50`; band 20.2); node median 0.0010° (band 0.0016°), **at most 0.429° (`angaraa5/leo/25`, band 0.012°; outside it)**; Δv left median 1.0 m/s, at most 37.3 m/s (same row); max-Q median 8.6 Pa, at most 76.7 Pa (same row); end time median 0.16 s, **at most 122.4 s (`electron/leo/50`: its trim burns end at T+13,586 s against 13,708; the same status, the same verdict)**. `angaraa5/leo/25`: the insertion 50 s later (the end 51 s), the parking orbit at 1,032.6 s against 981.4 (V, as predicted: 509 → 812 km on the plan's day).
- Debris: 158 and 158 pieces; **one outcome changes** (stop 3); 135 impact points, median 710 m, 95th percentile 19.5 km, largest 424 km and −53.7 s (`angaraa5/leo/25`'s URM-2).
- Placement flights: statuses the same (`coast`, `coast`, `burn`); the recorded series no longer matched at the base in `assessment-flights` (known), the flown series differ from the stored by at most 4.3 m in height, 22 m/s. Lessons: all `orbit`, the verdicts the same; **P1 loses one `evt.burnComplete` in its list (10 → 9 cut-offs, the end 21,464 s earlier on the trim burn, the same target)**: named, not ruled.
- Apollo 11: 64 event keys, the same; TLI the same; entry interface 0.033 s earlier; the state after the entry interface 146 m apart; the largest event time change 10.2 s.
- **Six-DOF** (three flights): `falcon9/leo/50`, `ariane64/gto/50`, `vegac/sso/50` all `orbit`, no acceptance failures at both; end times −0.129 s, 0 and 0 s.

### The landings and the other flight files

Not run (the stop; see below).

### The deliberate breaks (`k/runs/brk-*.txt`, each on `k/wt-v`, the three source files written from the tree with one defect out; the tree itself untouched)

| break | red |
|---|---|
| S out | E2, E3 on all seven rows (up to 0.22 s) |
| L out (both parts) | E1, E1b, E2, E3 |
| L's split out | E2, E3 on all seven |
| L's known instants out | E1 on six rows, E1b on four |
| H out | E4 on the five liquid-first rows (0.1 s) |
| F out (judged on the start; no landing) | E5 on Falcon 9 and Falcon Heavy |
| F's landing out | E5, the crossing 0.144 s and 0.122 s before the end |
| U out | E6; E2, E3 on Apollo 11 (1.7e-3 s) |
| V out | E1b on Falcon Heavy (0.1 s) |
| sub-step option ignored | the three lower bounds (k = 1 against 64 is 0 m) |

Every defect is seen by at least one statement.

### The sizes (`node scripts/bundle-budget.mjs` on the builds' logs, base and tree built in scratch worktrees; reported, not gated)

`index-*.js` 2,115.0 and 2,115.0 kB, `other chunks` 2,402.4 to 2,405.5 (+3.1), `precache` code 11,349.0 to 11,352.0 (+3.0), `ru-*.js` and `th-*.js` unchanged. The budget is red in the same four groups as at the base.

### The runs (counts)

- `astro-wl-steps` and `integrator-convergence`: 12 passed of 13 (the step-halving case red, known).
- `design-warnings`, `physics-core`, `fairing-rule`, `engine-transients`, `debris-release`: 64 cases, 60 pass; at the base 61 pass: the new red one is `fixedThrustOverAccel` (stop 2); `noLiftoff` and `physics-core`'s two (Isp list) are the known ones.
- `npm run typecheck` passes with the two check files in place, and without them (the commit alone; the files restored byte for byte, sha256 compared). `npm run build` passes. `tests/architecture`, `tests/astro-wl-constants`: 11 of 11. `node --test tests/verification/*.test.mjs`: 127 of 127.
- One run of the two files was killed once (exit 137, `k/runs/11`) while `tsc` ran beside it; a rerun was clean; not reproduced.

### Not run, and not checked

`npm test`, `tests/heavy/`, the fleet suites, `tests/validation/*` and the browser, never, by the brief. **Not run because of the stop:** the recoveries, descents, aborts and debris files (`recovery-*`, `ship-descent`, `rigid-return`, `debris-*`, `launch-abort`, `crew-descent`), the `watch-missions-flights-*` files, and the rest of the files that import the three sources (`ascent`, `explicit-guidance`, `monte-carlo` …): no landing, docking or stage outcome beyond the probe's was checked, and no comparison with the known-failing file beyond the five files above.

### Would have been made otherwise

The fairing's placard landing could be one prediction on the binding crossing, not on each of four (it costs about 15 steps a flight). The second pass of the split could live in `VehicleModel.thrust`, which knows its own tank limit.

### Group (k)'s hand-off (the orchestrating session, 2026-12-10)

On `claude/s20-wl` the code commit `9799fffa` (the implementer's, middle tier; its subject says "stopped for a ruling", which this section gives) is followed by (k)'s check commit `419f10e7` (from `2a836181`), pushed together. The implementer stopped on three findings and changed nothing to get past them; it had not yet run the landings. Each stop was made again by the orchestrating session before anything else ran.

**Checked by the orchestrating session:**
- The diff, read in full: `simulation.ts`, `vehicle.ts`, `sim/staging.ts`.
- At the head, with the check commit: typecheck clean; `tests/astro-wl-steps.test.ts` 9 of 9; `integrator-convergence`'s step-halving case red as before (1,551.9 against 1,458.8: on the list, Task 4's row); `design-warnings` 14 of 16 (rulings 3 and 4).
- The probe, from the implementer's two outputs with the orchestrating session's comparer: the figures of ruling 1; its base output has (j)'s tree's hashes.
- The fleet's acceptance grid on the group's tree: 131 rows, the two held rows fail (`h2a202/iss/90`, `angaraa5/sso/25`), nothing else. Neither comes back with (k).
- The landings, descents, aborts, debris and watch missions, which the implementer had not run: 21 files, 170 cases, 167 pass. The three that fail: `recovery-return.test.ts:128` (on the list), `falling-frames`' long flight (a time-out of the slow list), and the first case of `debris-impact-longitude` (ruling 10). No landing, docking, abort or debris outcome is lost or gained: `rigid-return` 2 of 2, `ship-descent`, the recoveries and the six files of watch missions pass.
- Stops 1 to 3, each made again on a scratch tree (rulings 2 to 4).

**Rulings:**
1. **The prediction, read loosely as the plan asks: the gate holds, 21 of 27 and the same rows; no verdict changes.** All 27 hashes move. End-state figures over the 25 rows in orbit: the osculating perigee by a median of 31 m and at most 1.08 km (`angaraa5/leo/25`), the apogee by 85 m and at most 7.13 km (`protonm/gto/50`), both inside the band. **Outside it:** the node, a median of 0.0010° but 0.429° on `angaraa5/leo/25` (the band's largest 0.012°): the row the plan names as V's (509 to 812 km on the plan's day), whose Briz-M burn to the parking orbit now ends 51 s later with 37 m/s more spent, the same verdict; and `electron/leo/50`'s end 122 s earlier (its third trim burn falls at another passage of an orbit of 3 km between its apsides; the same status and verdict). Lesson P1 makes one trim burn fewer and ends 29.6 km lower (35,642 by 35,645 km) with the same verdict: with the other lesson flights, rows of Task 4's lesson-pack table. Apollo 11 keeps its 64 event keys, its entry interface 0.033 s earlier. The three six-DOF flights reach orbit with no acceptance failure (end times −0.129, 0 and 0 s): what the shared defects H, F, U and V move there is the hash file's to measure ("Then", item 3). **Accepted as explained.**
2. **Stop 3, a debris outcome on `soyuz21a/leo/50`: not a change of outcome.** The fourth strap-on is alive at the flight's end, 492.609 s, where the base had it down at 492.410 s. Flown on by the orchestrating session, it is 0.1 m above the ground at the flight's end and impacts at 492.859 s, one step of the debris's own 0.5 s grid later, 0.9 km from the base's point, as the other three are. The separation is 0.039 s later (117.910 against 117.871 s: S, the plan's E3), and the probe reads a falling piece where the flight stops. The same fall.
3. **Stop 2, `design-warnings`' "fixedThrustOverAccel names exactly the stages the fleet flies over its acceleration limit": held for the owner; (k) is as planned.** Falcon Heavy's core is flown at 47.38 m/s² for one 0.1 s step against its limit of 45 (the case allows 2 %); no other of the 21 vehicles differs between the base and the tree. What happens, step by step: the side boosters run dry at 161.2279 s at the level they flew (0.665) and tail off from it; in the step that follows, the core, no longer held at its `throttleWithBoosters`, is commanded to 1.0, and the acceleration limit does not hold it back, because it reckons the thrust the throttle commands (`thrustAccelFull`, from `thrustFullVac`, which counts no booster that has burned out) and not the 9 MN still tailing off: 17.24 MN over 363.9 t. At the base the point mass's sensor tripped up to a step late and scaled the tail-off's start down to the propellant left (0.496), and the same step gave 41.1 m/s². **The six-DOF, which has always split its step at the boundary, flies the transient at the base already:** 51.99 m/s² at the boosters' burnout, six 0.01 s ticks above 45.9 (measured on `6c11c4eb`). So L brings the point mass to what the six-DOF flew, as the plan says, and the case, which flies the point mass, now sees a hole in the limit that was there. At (b)'s hand-off the same 47.2 m/s² appeared when the step grid happened to fall there, and was put down to the step schedule; that was half of it. **A fix was measured, not made** (a scratch tree, five lines in `simulation.ts`: the throttle command is capped so that the commanded thrust and the thrust tailing off together stay under the limit): the case passes, Falcon Heavy's core peaks at 45.17 m/s², and of the probe's 27 rows three move (`falconheavy/leo/50` by 25 m in its physical apsides, `longmarch5/leo/50` by 9 m, `angaraa5/leo/25` by under 1 m), the gate and every outcome the same. It is a change of the guidance outside (k)'s list, so a change of scope: **the owner's.**
4. **Stop 1, `design-warnings`' "noLiftoff is the flight's evt.noLiftoff": held for the owner; H does its part.** With H the flight releases in the replay's own step, and the two still stand 0.0115 apart against 0.01 on `soyuz21a` at static T/W 1.00. The rest is mass: the flight takes the R-7's run on the pad (`padBurnS: 2`, about 2.4 t) off its tanks at ignition, and the design warning's replay (`holdDownRelease`, `src/design/warnings.ts`) does not, so the replay weighs 0.8 % more; the flight's logged figure is rounded to 0.01 besides. (b)'s hand-off took H for the whole of it; H is 0.0004. **A fix was measured, not made** (a scratch tree, six lines in `holdDownRelease`: the replay takes the same run off): the case passes over its whole sweep, and with ruling 3's fix beside it `design-warnings` is 16 of 16. No flight moves; the warning's release figure for the two R-7s rises by 0.8 %. A file outside (k)'s list: **the owner's**, with ruling 3.
5. **Three things the plan does not say, accepted as explained and named for Task 3's reviewer:** the split at the propellant boundary is made again on the level of the step it left, up to three passes (the reserve is a tail-off at the step's own flow; one pass left Apollo 11's S-II 5.2e-4 s late against E2's 1e-6 s; a step the tanks never limited stands at once, so the six-DOF's ticks are bit for bit what they were); the point mass's slew limit turns by the rate times the step as flown, where it took the step as asked; a landed instant is rounded up to the instant itself, and a fairing's clock instant is held ahead until the clock is at it. Each follows from landing a step exactly; none is a model decision.
6. **The site left as unsure stays as it is:** the commanded cut-off's own `> reserve` (`vehicle.ts`), which no flight reaches.
7. **The sub-step case's bounds are met with room:** k = 1 within 2.5 mm of k = 64 (5 cm), k = 8 within 0.093 mm (2 mm), k = 1 at T+500 s at least 4.4e-4 m from it (1e-6 m). Every defect is seen by a statement when taken back out (the implementer's ten breaks).
8. **Sizes, for the D-38 table:** `other chunks` +3.1 kB, `precache code` +3.0 kB, the rest unchanged; red in the same four groups.
9. **The expected-to-move list:** `tests/design-warnings.test.ts`'s row is brought up to rulings 3 and 4, and `tests/debris-impact-longitude.test.ts` is added (ruling 10). What else (k) moves is read from the hand-off run.
10. **`tests/debris-impact-longitude.test.ts`, "a point mass that comes down part-way through an orbit step": fails at its own precondition, accepted as explained.** The case asks that each body's contact fall more than 0.1 s before the end of its orbit step, so that the longitude at the contact time can be told from the one at the step's end. A point-mass body is stepped through an orbit step in sub-steps of about 0.5 s, and its contact time is the end of the sub-step in which it comes down. After (k) Vostok-1's Blok A separates at 303.184 s, not 303.200 s, and comes down in the last of 36 sub-steps: its contact time is the step's end, 788.397 s (at the base, 0.495 s before it). The two fairings come down 1.49 s before their step's end, as before. With the precondition put aside on a scratch copy the statement the case exists for holds for all three, 0° apart. The model is right and the case's configuration has moved: the reference author's to re-set, a row of Task 4's table.

**Group (k) is accepted as explained but for rulings 3 and 4**, which are the owner's.

**The hand-off run:** CI's run [48551013267](https://github.com/ROYIN001/Orbitlab/actions/runs/48551013267) on `4b377ae2`. `typecheck` green; `build` red at the budget step only (`other chunks` +37.5 kB, `precache code` +40.0 kB, `ru-*.js` +0.7 kB, `th-*.js` +1.3 kB: the implementer's +3.1 and +3.0 kB). **Shard 3 was cancelled at 30 minutes** (its reported case times sum to 5,060 s against 4,272 s on the run before).
- Shard 1 finished (1,367 s): 15 files and 35 cases fail. New against the run on `6c11c4eb`: `lesson-packs`' circles case, a 5 s time-out of the slow list. **Gone: the held case of `debris-replay` (ruling 11).**
- Shard 2 finished (1,318 s): 21 files and 63 cases fail. New: the first case of `debris-impact-longitude` (ruling 10); nothing else.
- Shard 3 reported 139 of 140 files (`watch-missions-flights-f` no result; `watch-missions-flights-v` 1 case of 4; `rigid-return` 1 of 2: all three run by the orchestrating session at the head's code before the push, and pass). New against the run on `6c11c4eb`: `fixedThrustOverAccel` (ruling 3), and three time-outs: `ascent`'s Soyuz crew ship (52.2 s against 30 s), `explicit-guidance`'s PEG case (6.3 s against 5 s) and, new to the slow list, case (iii) of `astro-wl-ltan` (5.36 s against 5 s; 2.0 to 3.2 s on the four runs before, and nothing of (k)'s reaches it). A second case of the held-out `validation/falcon9-webcast` fails (not read before the head run).

No assertion fails outside the lists and the two held cases.

11. **Found in the hand-off run: (e)'s held case of `tests/debris-replay.test.ts` passes from (k) on, by S.** The case's own flight (Soyuz-2.1a with a Progress to the station's orbit, 2026-09-20), flown by the orchestrating session at (k)'s base and at the head: at the base Blok I runs dry in the step from 532.212 s, the payload is released at 532.212 s, the step's start, and Blok I keeps 22.7 kg; the ship is left on 99.5 by 239.2 km (osculating) and Blok I on 96.9 by 238.1 km, not an orbital piece. At the head the tail-off burns out, the payload is released at its end, 533.462 s, the ship is on 130.8 by 246.7 km and Blok I on 129.9 by 245.9 km, an orbital piece again. **The cause is the defect S itself:** `Staging.separatePayload` holds the payload while the stage tails off, "so releasing the payload in the middle of it hands that impulse to the spent stage" (its comment), and the point mass called it with the clock still at the step's start, before the cut-off time, so that a stage that ran dry let its payload go before its tail-off: 7.5 m/s here. The six-DOF, with its clock advanced first, never did. Blok I still runs dry on the programme measured from the geodetic vertical ((e)'s ruling 9: the ship's perigee was 155 km before (e), 99.5 km after it, 130.8 km now), so that ruling's question to the owner stands as a choice, with no failing case behind it any more. The expected-to-move list's row is brought up to this. The orchestrating session's own run of the landings before the push had this case passing and did not see it, having compared only what newly failed: said to the owner on 2026-12-10, with the correction.

Carried forward:
- **For the owner:** rulings 3 and 4 (two small fixes outside (k)'s list, each measured), asked on 2026-12-10. **Answered the same day: both are made in this package** ("ข้อ 1 เลือก ก."; `docs/DECISIONS.md`, "Decided 2026-12-10"), as one commit after the speed work's first round, which changes no answer and is under way in the same files. **And the two fleet rows that fall short are adjusted, not pinned** ("ข้อ 2 เลือก ข."): each launcher's own default guidance as far as needed, once, then frozen; a row that still cannot be met is pinned by name at Task 4.
- **Rows for Task 4's table [owner signs]:** the step-halving case of `integrator-convergence`; the lesson packs (ruling 1); every pinned hash; `debris-impact-longitude`'s configuration (ruling 10).
- **For Task 3's reviewer:** ruling 5.
- **For the D-38 table:** ruling 8.

## Task 3, "Then", item 1

The implementer's section (a local branch `wl-then1` from `claude/s20-wl` at `4b377ae2`, group (k)'s hand-off). The plan's item 1: delete what no importer holds, switch the five physics importers of `eciToLatLon`, widen the change map. Nothing was stopped at; no test, fixture or generator was edited, staged or committed; no bound, timeout or assertion changed.

### The importers, listed by grep before any code (tree at `4b377ae2`; `src/`, `tests/`, `scripts/`, `public/`)

The list is made by a regular-expression import graph (static `import` and `export … from`, dynamic `import()`, side-effect imports; relative specifiers resolved), then `grep -w` of each name for uses that are not imports. A frozen copy under `tests/fixtures/astro/wl/legacy/` is a copy, not an importer. `public/` holds no importer. Labels are the sweep's ([W-L-deletions](W-L-deletions.md)).

| Item (the plan's "What is deleted, settled") | Importers today | Done |
|---|---|---|
| `gravity.ts`: `gravity` | none | **deleted** |
| `gravity.ts`: `gravityJ2` | `tests/rigid-runtime.test.ts:7` (re-record, NEW row: `toEqual(gravityJ2(r))`) | **kept for Task 4** |
| `geodesy.ts`: `geodeticLatitude` | none | **deleted** |
| `geodesy.ts`: `geodetic`, `geodeticHeight`, `WGS84_A`, `WGS84_F` | `tests/vostok-descent.test.ts:11` (`:64-69` retire; `:73` must follow). `geodetic` is read by `geodeticHeight` | **kept for Task 4** |
| `orbit/applications.ts`: `geodeticToEcef` | `tests/applications.test.ts:23` (`:221` retire) | **kept for Task 4** |
| `orbit/applications.ts`: `WGS84`, private `E2` | no file imports them; `geodeticToEcef` (kept) uses them | **kept with it** |
| `orbital.ts`: `groundPositionEci` | `tests/rigid-event-boundary.test.ts:7` (re-record, NEW row: the pad on the sphere to 1e-8 m) | **kept for Task 4** |
| `orbital.ts`: `eciToLatLon` | five in `src/physics/` (`simulation.ts:55`, `sim/fall.ts:15`, `sim/ship-descent.ts:35`, `sim/debris.ts:23`, `rigid/debris-runtime.ts:16`); `tests/debris-impact-longitude.test.ts:27` (follow, NEW row) | **five switched** (below); **kept for Task 4** for the one test |
| `orbital.ts`: `gmst` | `src/orbit/earth-orientation.ts:25` (the Sky panel's holder); `tests/earth-orientation.test.ts:14` (retire), `tests/real-sky.test.ts:13` (re-record, plan), `tests/physics-core.test.ts:4` (`:127` retire) | **source importer stays by the plan**; kept for Task 4 |
| `orbital.ts`: `sunDirectionEci` | `tests/physics-core.test.ts:4` (`:157` retire); called by `sunRightAscension` (kept) | **kept for Task 4** |
| `orbital.ts`: `sunRightAscension` | `tests/d06-satellite-launch.test.ts:52` (plan, `:314`), `scripts/audit-stage1/satellite.test.ts:14` (retire) | **kept for Task 4** |
| `orbital.ts`: the `e >= 1` branch of `propagateKepler` | gone since (c) (`keplerUniversal`); `propagateKepler` has `sim/apollo-entry.ts:24`, `ui/map.ts:6` and nine tests | **stays by the plan** (elliptic branch) |
| `orbit/earth-orientation.ts`: `eopAt`, `earthAngle` | `tests/earth-orientation.test.ts:11` (`:46-64` retire, plan) | **kept for Task 4** |
| `orbit/earth-orientation.ts`: `temeToItrf` | none | **deleted**, with the `Vec3`/`v3` import only it used |
| `orbit/earth-orientation.ts`: `setEarthOrientation`, `earthOrientation`, `Eop` | `src/ui/orbit/sky-panel.ts:64`; `tests/earth-orientation.test.ts`, `tests/passes.test.ts:21` | **stays by the plan** (the Sky panel's holder) |
| `physics/ephemeris-series.ts`: `sunPosition`, `moonPosition`, `AU`, `V3` | none in `src/`; `tests/eclipse.test.ts:30` (`sunPosition`, plan `:209-223`), `tests/propagator.test.ts:10` (all four, `:24-33` retire) | **kept for Task 4** |
| `orbit/kepler.ts`: `meanSunRightAscension` | `tests/d06-satellite-launch.test.ts:53` (plan), `tests/orbit-playground.test.ts:18` (`:66-68` retire), `scripts/audit-stage1/satellite.test.ts:15` (retire) | **kept for Task 4** |
| `orbit/kepler.ts`: `nodeLocalTime`, `raanForLocalTime` | six source callers (`design/requirement-trades.ts:85`, `design/satellite-handoff.ts:33`, `orbit/applications-setup.ts:19`, `orbit/lifetime-altitude.ts:40`, `orbit/presets.ts:13`, `ui/orbit/playground.ts:28`) and the tests | **stay by the plan** (calls of the base) |
| `SUN_RATE`, `enuFrame`, `groundVelocityEci` | `tests/kepler.test.ts:23` and `tests/orbit-playground.test.ts:18`; `enuFrame`: `main.ts:96`, `guidance.ts:35`, `reference-frames.ts:34`, `sim/abort.ts:18`, `sim/return-guidance.ts:31` and tests; `groundVelocityEci`: `simulation.ts:55`, `sim/rigid-link.ts:19` | **stay by the plan** |
| `mission.ts`: `raanFromLtan` | `tests/orbit-playground.test.ts:16` (`:77`, plan), `scripts/audit-stage1/satellite.test.ts:16` (retire); `resolveTarget` no longer calls it | **kept for Task 4** |
| `rigid/orbit-prediction.ts`: `propagateJ2Coast`, `nextJ2Apsis`, `shootJ2*`; `rendezvous/targeting.ts`: `coastJ2` | the names no longer exist (renamed at (c): `propagateCoast`, `nextApsis`, `shoot*`, `coast`); comments only in `tests/astro-wl-coast.test.ts`, `tests/rigid-orbit-prediction.test.ts` | nothing to do |

**Deleted: three exports** (`gravity`, `geodeticLatitude`, `temeToItrf`) and the one import only `temeToItrf` used. I took the item as the export, as the sweep's table lists them; a module with a test importer on one export keeps that export and loses the unimported ones. **Kept for Task 4: twelve rows**, all with test or `scripts/` importers only, none edited. **Nothing else has a source importer that the plan says should have none**: the only source importers left of a deleted item are `eciToLatLon`'s five (switched here) and `gmst`'s one (the plan's).

The old "what no source importer has left" of (h) and (j) is as they said, with these corrections on today's tree: `sunDirectionEci` and `groundPositionEci` have a test importer each (`physics-core.test.ts`, `rigid-event-boundary.test.ts`); `geodesy.ts` and `ephemeris-series.ts` stay whole for tests (`vostok-descent.test.ts`, `eclipse.test.ts`, `propagator.test.ts`).

### The five `eciToLatLon` sites

`eciToLatLon(r, θ)` was `{ lat: geodeticFromEcef(r).lat, lon: wrapPi(Math.atan2(r.y, r.x) − θ), alt }` (group (b)). Every site now writes the first two members in place, with `alt` dropped (none read it); `θ` is the argument it had.

| Site | Before | After |
|---|---|---|
| `simulation.ts` `updateDerived` (`:1657`, the hot path) | `eciToLatLon(s.r, s.theta)` | `{ lat: geodeticFromEcef(s.r).lat, lon: wrapPi(Math.atan2(s.r.y, s.r.x) − s.theta) }`; `s.lat` stays `geo.lat` (the Earth-fixed position's), and the downrange keeps the inertial `lat`, as before |
| `sim/fall.ts` `placeOf` | `.lon` of `eciToLatLon(r, env.theta(t))` | `wrapPi(Math.atan2(r.y, r.x) − env.theta(t))` (its `lat` was already `geodeticFromEcef(r).lat`) |
| `sim/ship-descent.ts` `touchdown` | `eciToLatLon(s.r, s.theta)` | the pair, in place |
| `sim/debris.ts` (five calls: `:386`, `:622`, `:639`, `:720`, `:869`) | `eciToLatLon(…)` | one file-local `latLonAt(r, θ)` with the same two members |
| `rigid/debris-runtime.ts` `:454` | `eciToLatLon(p.r, rg.earth.angle(p.t))` | the pair, in place |

**How each was shown bit for bit.** By construction (the expression is the function's own, the arguments the sites' own), and by a scratch check outside the repository (`then1/bit.ts`, bundled with the tree's `rolldown`): the old `eciToLatLon` against the new pair, `Object.is` on both numbers, over 2,000,007 inputs (2,000,000 pseudo-random positions in a 20,000 km cube with random angles, and seven edge cases: `y = −0` with `x < 0`, `y = +0`, the poles, `NaN`, `Infinity`): **0 differ**. Written with the base's `g.lon` instead of `Math.atan2` (as group (j)'s `ui/map.ts` has it, a display), it would differ on 2 of them (`y = −0`, `x < 0`: the base maps −π to +π, `wrapPi` of the two differs in the last bit), so the physics' sites keep the `atan2`. The probe (below) is the flight-level check: 27 of 27 hashes and every debris impact point the same.

Not switched to `geo.lat` at `simulation.ts`: the Earth-fixed position's latitude is not the inertial one's to the last bit, and the downrange reads the inertial one. Would have been simpler otherwise, and would move bits.

`eciToLatLon` stays in `orbital.ts` for `tests/debris-impact-longitude.test.ts:27` (Task 4). The comment on `DescentCapsule.datum` (`rigid/escape.ts`) is brought up to date: `render/datum.ts` keeps `landReturn` and the sphere at rest, and the mapping group (j) retired is named as retired.

### The change map

`src/astro/base` holds fourteen files and **the flight reaches all fourteen** (a walk of the relative imports from `src/physics/**`, the propagator pruned, and again from `src/physics/simulation.ts` alone: both give fourteen). Each, with the first importer that reaches it from `simulation.ts`:

| Base file | Reached by |
|---|---|
| `activity.ts`, `air.ts`, `egm2008-20.ts`, `gravity.ts`, `time.ts` | `physics/flight-earth.ts` |
| `msis.ts` (and `msis-data.ts` through it) | `physics/flight-earth.ts` |
| `frames.ts` (and `nutation-2000b.ts` through it) | `physics/orbital.ts`; also `flight-earth.ts` |
| `geodesy.ts` | `physics/simulation.ts` itself (and eight more physics files) |
| `kepler.ts` | `physics/orbital.ts` |
| `ltan.ts` (and `sun-moon.ts`, `sun-moon-tables.ts` through it) | `physics/mission.ts`; `sun-moon.ts` also `physics/lunar/ephemeris.ts` |

The other non-physics files the flight reads: `src/orbit/eop-table.ts` (`mission.ts`, `flight-data.ts`), `src/orbit/solar-series.ts` (`flight-data.ts`), `src/data/**`, `src/types.ts`.

**Before:** `physics-shared` had `src/physics/**`, `src/data/**`, `src/config/vehicle-spec.ts`, `src/config/validation.ts`; the base files selected only `astro` and (eleven of them) `astro-propagate`; `ltan.ts`, `sun-moon*.ts` and `kepler.ts` only `astro`. **After:** `physics-shared` also lists the fourteen base files by name (a list, as `astro-propagate`'s is, so that a future base file the flight does not import does not select the fleet), `src/physics/flight-earth.ts`, `src/physics/flight-data.ts` (both already matched by `src/physics/**`: named as the plan asks, with no effect of their own), `src/orbit/solar-series.ts` and `src/orbit/eop-table.ts`; the `astro` rule's `paths` gain `tests/astro-wl-*.test.ts`. `astro-propagate`'s list is untouched. `tests/verification/*.test.mjs`: **127 of 127 pass with the map as widened and the tests unchanged**; none of them needed to move.

The four selections (`node scripts/verification/select-checks.mjs --files …`, base `4b377ae2` against this tree; unit / browser / heavy / fleet counts, of 422 / 61 / 34 / 6):

| Changed file | At the base | At this tree |
|---|---|---|
| `src/astro/base/gravity.ts` | 125 / 0 / 3 / 0 (`astro`, `astro-propagate`) | **422 / 14 / 34 / 6** (`physics-shared` added) |
| `src/physics/flight-earth.ts` | 422 / 14 / 34 / 6 | 422 / 14 / 34 / 6 (as before: `src/physics/**`) |
| `src/orbit/eop-table.ts` | 88 / 4 / 3 / 0 (`orbit`) | **422 / 17 / 34 / 6** (`orbit` and `physics-shared`) |
| `tests/astro-wl-steps.test.ts` | 2 / 0 / 0 / 0 (itself and repo hygiene) | **39 / 0 / 0 / 0** (`astro` added, and the three build commands) |

**Findings, not acted on.** (1) The explicit list of fourteen is the whole directory; nothing guards that a new base file the flight imports is added (`change-map.test.mjs` holds only `astro-propagate`'s list), so the rule is only as good as the next author's reading of S20 §5.3. A glob `src/astro/base/**` would be the same today and never stale; the plan says "every file the flight imports", so I listed them. (2) `tests/fixtures/astro/wl/legacy/*.ts` (the frozen copies Task 1 made; imported by `eclipse`, `sensors`, `recovery-return`, `launch-abort`, `physics-core` and others) sit under the `astro` rule, which selects only `tests/astro-*.test.ts`: a change to a frozen copy does not select the tests that import it. (3) `src/provider/space-weather.ts` and `src/astro/propagate/index.ts` are imported by `solar-series.ts` and `eop-table.ts` as types only; a change to them selects `orbit` and not `physics-shared`, which cannot move a flight number. (4) The data the flight reads, `public/data/earth-orientation.json` and `space-weather.json`, select everything (`toolchain-and-public`); `src/data/solar-daily.json` selects `physics-shared`. Nothing the flight reads at run time is left unselected.

### The probe (base `4b377ae2` and this tree, each once in its own scratch worktree; `then1/probe-base.json`, `probe-tree.json`, `probe-compare.txt`)

`WL_ROUNDS=1 WL_PARTS=fleet,placement,lessons,apollo`, one test passing in each. **27 of 27 hashes the same** (`hash` and `hashes`), all 27 fleet records the same in every field but the timing (`debris` impact points included), the three placement flights, the ten lesson flights and Apollo 11 the same in every field but the timing: 14 of 14. The timing is not a measure here (shared machine).

### The sizes (`node scripts/bundle-budget.mjs` on each build's log; base built in `then1/wt-base`; reported, not gated)

`index-*.js` 2,115.0 to 2,115.0 kB, `other chunks` 2,405.5 to 2,405.6 (+0.1), `precache` 12,470.8 to 12,470.9 (+0.1), `precache code` 11,352.0 to 11,352.1 (+0.1), `initial load` 3,933.4 to 3,933.5 (+0.1), `ru-*.js` and `th-*.js` unchanged (599.7, 766.3). The budget stays red in the same groups as the base (`other chunks` +37.5 to +37.6, `precache code` +40.0 to +40.1 over their ceilings). For the D-38 table: +0.1 kB in four groups (three deleted exports against five in-place pairs and a helper).

### The runs (each once)

- `npm run typecheck`: clean. `npx vite build`: built, no `INEFFECTIVE_DYNAMIC_IMPORT`.
- `node --test tests/verification/*.test.mjs`: **127 of 127**.
- `npx vitest run tests/architecture.test.ts tests/astro-wl-constants.test.ts tests/propagator.test.ts`: 3 files, **32 of 32**.
- The test files that import what was touched, found by grep of the direct importers of `fall`, `ship-descent`, `debris`, `debris-runtime`, `escape`, `geodesy`, `gravity` and `earth-orientation`, with the brief's seven and the neighbours that fly a landing or read a pad (24 files): `debris-impact-longitude`, `debris-release`, `debris-replay`, `ship-descent`, `recovery-untargeted-events`, `crew-descent`, `vostok-replay`, `astro-wl-contact`, `custom-vehicle-rigid`, `earth-orientation`, `entry-heating`, `launch-abort`, `passes`, `r7-sequence`, `rigid-debris`, `rigid-runtime`, `vostok-descent`, `vostok-render`, `real-sky`, `recovery-return`, `recovery-panel`, `rigid-return`, `falling-frames`, `rigid-event-boundary`: **248 cases, 236 pass, 12 fail; all 12 are in `known-failing-cases-at-base.txt`**: `debris-impact-longitude` (1: the precondition of ruling 10), `falling-frames` (1: the 5,000 ms time-out of the slow list), `real-sky` (1), `recovery-return` (1), `rigid-event-boundary` (2), `rigid-runtime` (1), `vostok-render` (5). No assertion fails that the file lacks.

### Would have been made otherwise

A glob for the base files (finding 1). `latLonAt` once, shared, in a module of its own, in place of the same two members in four files: it would be `eciToLatLon` renamed, and `orbital.ts` is the module Task 4 empties. `geodeticLatitude` could stay with its module until Task 4; it goes now because nothing reads it.

### Not run, not checked

`npm test`, `tests/heavy/`, the fleet suites, the browser and `tests/validation/*`, as the brief says. The 24 files above are not the whole default suite: a test that reads a latitude or longitude through a path I did not find by grep would show only in the full run. The picture was not looked at (no drawn Earth changed). The base's `geodeticFromEcef` for a non-finite position was checked by the scratch run (NaN, Infinity), not by a test of the repository.

### "Then", item 1's hand-off (the orchestrating session, 2026-12-10)

On `claude/s20-wl` the commit `70242943` (the implementer's, middle tier). No check commit travels with it: the step adds no interface, and it may move no answer.

**Checked by the orchestrating session:**
- The diff, read in full. The five sites carry the old function's own two lines in place (`geodeticFromEcef(r).lat`, and `wrapPi(atan2(y, x) − θ)` for the longitude), so they are bit for bit by construction; the implementer's 2,000,007 inputs agree.
- The three deleted exports have no importer in `src/`, `tests/`, `scripts/` or `public/` (grep, and typecheck, which reads `tests/`).
- At the commit: typecheck clean; `node --test tests/verification/*.test.mjs` 127 of 127, the tests and their inputs unchanged.
- The probe, from the implementer's two outputs with the orchestrating session's comparer: no hash moves, 27 of 27; every one of the 135 impact points the same to the metre and the second; the placement and lesson flights and Apollo 11 the same.

**Rulings:**
1. **"Item" is read as the export, not the module**, as the implementer took it: an export no file imports goes now (`gravity` of `physics/gravity.ts`, `geodeticLatitude` of `physics/geodesy.ts`, `temeToItrf` of `orbit/earth-orientation.ts`); a module goes when its last export does. Accepted.
2. **Twelve rows wait for the owner's signature at Task 4**, each kept by tests or `scripts/` alone (the implementer's table): `gravityJ2`; `geodetic`, `geodeticHeight`, `WGS84_A`, `WGS84_F`; `geodeticToEcef` with `WGS84`; `groundPositionEci`; `eciToLatLon`; `gmst` (with its one source importer, the Sky panel's holder, which stays by the plan); `sunDirectionEci`; `sunRightAscension`; `eopAt` and `earthAngle`; the whole of `ephemeris-series.ts`; `meanSunRightAscension`; `raanFromLtan`. The re-record commit deletes each with the test that keeps it (plan §6, "Deletions").
3. **`eciToLatLon` has no source importer left.** The five under `src/physics/` that (j) could not touch are switched here, bit for bit (above).
4. **The change map is widened as the plan says:** the fourteen `src/astro/base` files, all of which the flight reaches, and `flight-earth.ts`, `flight-data.ts`, `orbit/solar-series.ts` and `orbit/eop-table.ts` are named under `physics-shared`; `tests/astro-wl-*.test.ts` under `astro`. A change to `src/astro/base/gravity.ts` selected 125 unit files and 3 heavy ones and now selects what a change to the physics does (422 unit files, 14 journeys, 34 heavy files, the 6 fleet files); `orbit/eop-table.ts` likewise. `astro-propagate`'s list, which a test holds exact, is unchanged.
5. **Two things the map still lacks, named for Task 3's reviewer** (the implementer's findings; neither is the plan's to add here): nothing holds `physics-shared`'s list of base files equal to what the flight reaches, as `tests/verification/change-map.test.mjs` holds `astro-propagate`'s, so a base file added later could be missed (a case for a reference author); and a change to a frozen copy under `tests/fixtures/astro/wl/legacy/` selects the `astro` tests, not the tests that import the copy.
6. **The evidence files of the plan's measurements** (`tests/fixtures/astro/evidence/**/*.ts.txt`, `apply_seams.py`) name functions that are gone now. They are records of the tree of their day and are not run again; the speed probe (`wl-time/flights.test.ts.txt`) names none of them.
7. **Sizes:** +0.1 kB in four groups; for the D-38 table with the rest.

**Item 1 is accepted.**

**The hand-off run:** CI's run [48557284208](https://github.com/ROYIN001/Orbitlab/actions/runs/48557284208) on `7ecef964`. `typecheck` green; `build` red at the budget step only (`other chunks` +37.6 kB, `precache code` +40.1 kB, `ru-*.js` +0.7 kB, `th-*.js` +1.3 kB). **All three shards finished:** 422 files, 49 fail; 11,356 cases, 128 fail.
- Shard 1 (1,386 s): 15 files and 34 cases fail: the cases of the run on `4b377ae2` less `lesson-packs`' circles case, a time-out of the slow list that passes here.
- Shard 2 (1,323 s): 21 files and 63 cases fail: the same 63 as on `4b377ae2`.
- Shard 3 (1,579 s): 13 files and 31 cases fail. It is the first shard 3 to finish on (k)'s code. Against the last that finished (the run on `6c11c4eb`): `fixedThrustOverAccel` ((k)'s ruling 3); `ascent`'s 30 s time-out is the Soyuz crew ship's here, not Electron's; a second case of the held-out `validation/falcon9-webcast` (from (k); not read). The two time-outs of the cut run on `4b377ae2` (`astro-wl-ltan`'s case (iii), `explicit-guidance`'s PEG case) pass here.

No assertion fails outside the lists and the two held cases of `design-warnings`, and nothing moves with item 1. Item 1 stands as ruled.

Carried forward:
- **Rows for Task 4's table [owner signs]:** ruling 2's twelve.
- **For Task 3's reviewer:** ruling 5.

## Task 3, "Then", item 2: the speed, measured

A measurement seat (large tier), 2026-12-10, 13:32 to 14:20 UTC; its figures, checked by the orchestrating session against the raw outputs (the medians and ratios below computed again from the four JSON files and the job list: the same). No tracked file changed; the two probe files were copied into the trees and removed after use. **The base commit** is `ef375870`. **The head** is `7ecef964` (groups (a) to (k) and "Then", item 1), each in its own worktree with the repository's `node_modules` (`package-lock.json` is the same at both). Four cores, Node v22.23.5, Playwright's Chromium 158.0.8127.88. One command ran at a time, the load under 0.5 before each run, no restart and no kill during the runs.

**Against ×3, on each of the three measures:**

| Measure | Base | Head | Ratio | Spread | Verdict |
|---|---|---|---|---|---|
| 1. Unit probes: the 27 fleet rows, the median of three rounds' sums | 3.63 s | 58.21 s | **×16.0** | rounds differ by up to 24 % (base) and 14 % (head); any pairing ×12.1 to ×17.4 | **missed** |
| 2. A browser worker: the median of three runs, per flight | 0.343 to 0.632 s | 1.805 to 4.993 s | **×5.2 to ×7.9** | the worst pairings ×4.8 to ×6.9 | **missed**, on every flight |
| 3. The heavy and fleet suites, projected at the six-DOF ratio ×1.66 | run 47344839300 | not run | | | **one heavy job reaches 90 % of its limit** (`monte-carlo-falcon9-peg`: 41.7 → 69.3 min against 54); no fleet job or fleet test does |

### 1. Unit probes

The head's committed probe (`tests/fixtures/astro/evidence/wl-time/flights.test.ts.txt`), copied into each tree and run unchanged, base then head, each once: `WL_ROUNDS=3 npx vitest run tests/wl-time-flights.test.ts --maxWorkers=1`, every part. Both runs report `deterministic: true`.

| Fleet rows' flying time, summed (s) | R1 | R2 | R3 | Median |
|---|---|---|---|---|
| `ef375870` | 4.48 | 3.62 | 3.63 | **3.63** |
| `7ecef964` | 63.16 | 54.16 | 58.21 | **58.21** |

Each row's median (s) at the base and the head, and the ratio, the largest shares first: `ariane64/gto/50` 0.17 → 5.67 (×34); `protonm/gto/50` 0.16 → 4.06 (×25); `pslvxl/leo/50` 0.26 → 3.84 (×15); `pslvxl/sso/50` 0.21 → 3.77 (×18); `soyuz21b/gto/50` 0.12 → 3.35 (×27); `soyuz21b/leo/50` 0.26 → 2.91 (×11); `longmarch5/leo/50` 0.15 → 2.87 (×20); `h3/leo/50` 0.12 → 2.56 (×21); `vulcan/leo/50` 0.21 → 2.40 (×12); `longmarch3be/leo/50` 0.12 → 2.32 (×19); `electron/leo/50` 0.10 → 2.19 (×22); `ariane64/leo/50` 0.14 → 2.12 (×15); `atlasv551/leo/50` 0.22 → 2.04 (×9); `h2a202/leo/50` 0.12 → 1.98 (×16); `angaraa5/leo/25` 0.35 → 1.89 (×5); `vostok8k72k/leo/50` 0.15 → 1.76 (×12); `falconheavy/leo/50` 0.14 → 1.69 (×12); `protonm/leo/50` 0.16 → 1.53 (×10); `saturnv/leo/50` 0.11 → 1.48 (×13); `vegac/sso/50` 0.07 → 1.44 (×22); `soyuz21a/leo/50` 0.08 → 1.37 (×16); `vegac/leo/50` 0.06 → 1.36 (×24); `falcon9/leo/50` 0.11 → 1.34 (×12); `starship/leo/50` 0.07 → 0.99 (×15); `sputnik8k71ps/leo/50` 0.06 → 0.69 (×12); `longmarch2d/leo/50` 0.03 → 0.51 (×16); `angaraa5/leo/50` 0.04 → 0.11 (×2.4). A base row takes 0.03 to 0.43 s, so one row's ratio carries the timer's noise; the sum is the figure. The three GTO rows and the two PSLV rows carry 21 of the head's 58 s.

| Beside the figure (s; three rounds, the median) | Base | Head | Ratio |
|---|---|---|---|
| placement `f9-leo` | 0.06 | 1.02 | ×17.6 |
| placement `f9-leo-engine-out` | 0.05 | 1.22 | ×22.7 |
| placement `soyuz-iss` | 0.10 | 1.13 | ×11.6 |
| lesson B1 | 0.07 | 1.41 | ×20.6 |
| lesson A1 | 0.06 | 3.45 | ×55.7 |
| lesson P1 | 0.25 | 3.78 | ×15.4 |
| Apollo 11 | 4.73 | 15.29 | ×3.23 (within its spread of 3: pairings ×2.70 to ×4.23) |
| six-DOF `falcon9/leo/50` | 96.81 | 125.84 | **×1.30** (pairings ×1.21 to ×1.70) |
| six-DOF `ariane64/gto/50` | 135.89 | 225.71 | **×1.66** |
| six-DOF `vegac/sso/50` | 63.27 | 103.62 | **×1.64** |

**Where the time goes:** the point-mass flights (×10 to ×35 a fleet row, ×12 to ×56 for the placement flights and the lessons). The six-DOF flights, whose own steps dominate, slow by ×1.3 to ×1.7.

### 2. A browser worker

The head's committed `worker.mjs`, copied into the base tree and run unchanged on a production build of each tree (`npx vite build`); both runs `ok`, no console error.

| Flight (s; three runs, the median) | Base | Head | Ratio | Worst pairing |
|---|---|---|---|---|
| placement `f9-leo` | 0.388 | 2.025 | **×5.22** | ×4.91 |
| placement `f9-leo-engine-out` | 0.343 | 1.805 | **×5.26** | ×4.87 |
| placement `soyuz-iss` | 0.426 | 2.205 | **×5.18** | ×4.79 |
| `pslvxl/sso/50` | 0.632 | 4.993 | **×7.90** | ×6.92 |

The worker's first reply (its module load) grows from 0.04–0.08 s to 0.09–0.18 s, a small part of the total. The head's worker sends 33 to 111 replies over the same 6,000 s where the base's sent 7 to 15.

### 3. The heavy and fleet suites, projected (not run)

From the base run, 47344839300 (34 heavy jobs, 6 fleet jobs, green), each job's duration times the largest of the three six-DOF ratios, ×1.66, against 90 % of its limit (`heavy.yml`: a heavy job 60 minutes, the fleet job 300; `vitest.sixdof-fleet.config.ts:13`, `testTimeout: 3_600_000`, the line the plan cites as `:11`):

| Job | Base (min) | ×1.66 | 90 % of the limit | Reached |
|---|---|---|---|---|
| fleet `ariane64-h2a202-protonm-starship` | 61.0 | 101.3 | 270 | no |
| fleet `h3-atlasv551-angaraa5-pslvxl` | 59.5 | 98.9 | 270 | no |
| fleet `electron-longmarch5-vegac-falcon9` | 41.9 | 69.5 | 270 | no |
| heavy `monte-carlo-falcon9-peg` | 41.7 | **69.3** | 54 | **yes** (at ×1.30 too: 54.3) |
| heavy `monte-carlo-soyuz21b` | 27.8 | 46.2 | 54 | no |
| heavy `monte-carlo-falcon9-standard` | 27.3 | 45.3 | 54 | no |
| heavy `reentry-agencies` | 22.1 | 36.7 | 54 | no |
| the other 27 heavy jobs | 0.5 to 18.9 | at most 31.3 | 54 | no |

The slowest fleet test, `protonm/gto/50`, goes from 4.8 to 7.9 min against 54; none of the 164 reaches its limit. **The projection takes every heavy job to slow by the six-DOF ratio, as the plan has it; a heavy job that flies point-mass flights would slow by far more** (measure 1), and which do was not looked at by the seat.

**Not measured:** the head run's own heavy and fleet sum (not dispatched); the heavy tests' own time limits.

### The orchestrating session's ruling on the measurement (2026-12-10)

1. **All three measures miss ×3**, the first two by far. The figures were made again from the seat's raw outputs and are the same.
2. **The heavy Monte Carlo jobs fly the six-DOF model** (`tests/heavy/monte-carlo-matrix.ts`, read, not run), so the six-DOF ratio is the right one for the job that reaches its limit: `monte-carlo-falcon9-peg` needs that ratio under about ×1.29 (54 against 41.7 min), and Falcon 9's own six-DOF flight is at ×1.30 with a spread from ×1.21 to ×1.70. No timeout may be lengthened, so the head run cannot be dispatched as things stand.
3. **The head is more than twice as slow as the measurement of 2026-12-01 forecast** on the tree of its day ([W-L-measure-air-field](W-L-measure-air-field.md) §4: ×6.9 against the base with the fast routes, the debris flying 70 % of the force evaluations). Why is the speed work's first question.
4. **By the plan the speed work is one implementer round and one fix round of changes that keep every answer bit for bit**; the first round started the same hour (large tier). If the unit probes or the browser stay above ×3 after it, Task 3 stops before the head run and the options that change an answer go to the owner, each with its measured cost. Said to the owner on 2026-12-10 with these figures.

## Task 3, "Then", item 2: the speed work, round 1

The implementer's seat (large tier), 2026-12-10, 14:25 to 17:50 UTC, on the local branch `wl-speed` from `7ecef964`. **Stopped at the end of the exact means, the target missed:** six changes, each kept, each bit for bit on every check; the fleet's flying time falls to 0.70 to 0.81 of the head's, measured head and tree in turn, and is still about ×12 to ×15 the base commit's against ×3. What would bring it further changes an answer, and is listed below for the owner, not made.

**The machine drifted over the afternoon, and that bears on every figure below.** The same tree (`7ecef964`, the fleet part alone) took 57.67 s at 14:46, 47.97 s at 17:03, and 38.49, 35.37 and 44.53 s between 17:27 and 17:40 (a restart came at 17:33), with one command at a time and the load under 0.5 before each run. So a figure is only compared with one made beside it; the per-change table's medians, made one after another over three hours, carry the drift too, and the interleaved runs are the measure of the gain.

### 1. The profile, before any change (at `7ecef964`)

**How:** a scratch test (not committed) flies one flight as the probe flies it, named by an environment variable; `npx vitest run <it> --maxWorkers=1 --pool=forks --execArgv=--cpu-prof --execArgv=--cpu-prof-dir=<dir> --execArgv=--cpu-prof-interval=250`, one flight per run, in a scratch worktree of the head; a script keeps the samples whose stack passes through the test's flight and sums each function's self and total time. The counts come from a second scratch worktree with counters in `flight-earth.ts` and by context (the vehicle's step; `stepDebris`; the coasts and forecasts of `rigid/orbit-prediction.ts`). The counters move no hash. Profiles, tables and counts: `scratchpad/speed/prof/head/`, `prof/count/`.

| Flight (profiled s) | Field: `fieldAcceleration` + `cunningham`, self (total) | NRLMSISE-00 (`msisDensity`, total) | Where from (total) | Other self |
|---|---|---|---|---|
| `ariane64/gto/50` (6.27) | 27.6 + 21.8 (49.6) | 19.5 | the apex forecast of the raise burn (`checkBurn` → `apexOf` → `nextApsis`) 51.4; `stepDebris` 22.1 | `geodeticFromEcef` 5.1, `eopAt` 4.3; the turn 8.4 total |
| `pslvxl/sso/50` (4.27) | 16.5 + 12.7 (29.4) | 33.7 | `stepDebris` 49.4; `scheduleNextBurn`'s forecasts 12.9 | `geodeticFromEcef` 7.7, `eopAt` 3.0 |
| `soyuz21b/leo/50` (5.25) | 13.6 + 10.5 (24.3) | 34.6 | `stepDebris` 43.5; forecasts 7.0 | `geodeticFromEcef` 8.5, `eopAt` 2.8 |
| lesson A1 (4.83) | 29.8 + 22.6 (52.6) | 14.9 | `apexOf` → `nextApsis` 56.9; `stepDebris` 12.8 | `eopAt` 4.5, `geodeticFromEcef` 4.0 |
| placement `f9-leo` (2.22) | 16.8 + 13.8 (30.9) | 27.4 | `scheduleNextBurn` 22.7 (of it `shootApsisVelocity` 14.9); `stepDebris` 23.3 | `geodeticFromEcef` 4.5, `eopAt` 3.2 |
| Apollo 11 (19.53) | 30.8 + 23.6 (54.5) | 5.8 | the cislunar coasts (`cislunarGravity` 51.0; `targetEntry` → `coastToPerigee` 42.0); `stepDebris` 14.9 | the Moon and Sun's ephemeris about 9 |
| six-DOF `falcon9/leo/50`, first 200 s (33.53) | 1.1 + 0.8 (2.0) | 5.0 | the rigid model: `allocate` (actuators) 36.5, `integrateRigidStep` 23.3 | the flight's Earth in all about 11 (density 6.0, height 2.3, gravity 2.1) |

The flight's Earth's evaluations, counted on the same flights (vehicle / debris / coasts and forecasts):

| Flight | Field | Density (NRLMSISE-00 calls) | Turns formed |
|---|---|---|---|
| `ariane64/gto/50` | 32,667 / 80,224 / 653,478 | 122,637 (66,392) | 413,340 |
| `pslvxl/sso/50` | 30,744 / 121,468 / 122,701 | 161,021 (80,309) | 177,390 |
| `soyuz21b/leo/50` | 52,415 / 137,420 / 65,879 | 203,714 (91,479) | 177,061 |
| lesson A1 | 18,357 / 19,232 / 490,857 | 43,407 (20,514) | 276,176 |
| placement `f9-leo` | 17,696 / 18,460 / 115,441 | 41,880 (19,062) | 87,704 |
| Apollo 11 | 1,946,536 / 389,308 / 4,436 | 108,899 (50,028) | 1,247,929 |
| six-DOF, 200 s | 86,781 / 21,324 / 0 | 230,826 (67,288) | 99,802 |

Every density call followed a height call at the same place and instant (both turned r and solved the geodetic place again, and NRLMSISE-00's input solved it a third time). Of the debris's turns, 91 % (`ariane64`) to 99 % (A1) were of an instant one of the last eight turns had had. A turn read the table through `eopAt`, which parsed the table's start date from a string at every call, and formed the table's orientation twice (`turn` and the `angle` inside it).

**Against air §4.** That tree flew the 27 rows' 2.07 million field evaluations with 207,512 (10 %) in the coasts and forecasts, and the debris made 70.7 % of the closure's. The head's debris make the same share of the closure (`ariane64`: 80,224 of 112,891). **What the head spends that the tree of air §4 did not is the forecasts on the full field:** air §4 left the planner's predictions on their own J2 ("Not measured, and why"), and group (c) put every forecast on `earth.gravity`. On `ariane64/gto/50` the coasts and forecasts are 653,478 of its 766,369 field evaluations (85 %), on lesson A1 491,000 of 528,000 (93 %), most of them in `apexOf`: once the conic is within 5 % of a transfer's apogee, the raise burn's cut-off asks the field's apex at every step, and each ask flies up to 1.5 revolutions at 10 s. Those two flights carry ×34 and ×56 of then2's table. The rest of the difference is the turn's cost per instant (the date string, the orientation twice), which air §4's scratch wiring did not pay.

### 2. The changes, one at a time

Each change had all of the checks below on the tree with it. The timing is the fleet part, `WL_ROUNDS=3 WL_PARTS=fleet`, median of three, made right after the checks, with a wait for the load to fall under 0.5 first.

| # | Change | Files | What it removes | Fleet before → after (s) | Kept |
|---|---|---|---|---|---|
| 1a | NRLMSISE-00's input without `new Date(t)` and `Date.UTC` at every call: the year's bounds and its 1 January kept, read when `trunc(t)` (what `new Date` reads) is in that year | `src/astro/base/air.ts` | two `Date` objects and a calendar computation per density call above 86 km | 57.67 → 57.23 | yes (within the noise; exact; a call is about 0.1 µs cheaper in a bench) |
| 1b | the field routine without its per-call arrays and holders: `nonFinite`'s rest array, `cut`'s pair and `cunningham`'s `{ v, w }` written out, the indices at(n, m) stepped as integers; every floating-point operation and its order as before | `src/astro/base/gravity.ts` | three allocations and the index arithmetic per field evaluation (bench: 3.0 → 2.6 µs) | 57.23 → 56.37 | yes (within the noise; exact; `astro-fast-field` 800,000 of 800,000) |
| 2 | one turn per instant, kept for the last eight distinct instants with its transpose and its angle; `angle(t)` reads a kept turn's; a turn reads the table once, not twice | `src/physics/flight-earth.ts` | most of the debris's turns (the pieces step at the same instants in turn) and half of each turn's orientation | 56.37 → 45.07 | yes |
| 3 | one Earth-fixed place per (t, r): the turned position, its geodetic place and the field and density formed there are kept for the last place asked (t and r compared with `Object.is`); NRLMSISE-00's input takes the geodetic place already solved (`msisInputAt`; `msisInputEarthFixed` now calls it) | `src/physics/flight-earth.ts`, `src/astro/base/air.ts` | two of the three geodetic solutions and two of the three turnings of r per evaluation above 86 km; the density and field asked again at a place just asked | 45.07 → 44.63 | yes |
| 4 | `eopAt`'s table start formed once per table and `from` (a `WeakMap`) | `src/astro/base/time.ts` | a string built and parsed at every turn formed | 44.63 → 40.99 | yes |
| 5 | densu's spline below za formed once while its inputs are the same doubles: re, the node count, the nodes' heights and temperatures and the two end gradients kept as a key, which densm clears when it writes the same arrays | `src/astro/base/msis.ts` | the spline of every species after the first in one call of gts7 (all but the anomalous oxygen's) | 40.99 → 39.66 | yes |
| 6 | the closure's Earth-rate vector formed once | `src/physics/sim/forces.ts` | one object per evaluation | 39.66 → 39.43 | yes (within the noise; exact) |

**The gain, interleaved (the measure of it):** the fleet part, the head (in a scratch worktree) and the final tree in turn: head 38.49 s, tree 27.01, head 35.37 (17:27 to 17:34); after the restart, tree 36.18, head 44.53 (17:35 to 17:40). **The tree takes 0.70 to 0.81 of the head's time.** The table's 57.67 → 39.43 (0.68) overstates it: part of that trend was the machine.

**Tried and dropped, or not tried:** none was dropped for moving an answer. Not made, as too small for its risk on the profile: a memo of the field for the bisection's repeated first RK4 stage in `nextApsis` (about 25 % of a bisection's evaluations, under 1 % of a flight's); a cache of `physicalApsides` and `nextApsis` by their arguments (2 to 5 repeats in 30 to 100 calls a flight); `Math.cos` reused across `globe7`'s parameter sets where the phases are equal (several are 0); `indicesAt`'s object per call.

### The checks (the definition of "kept"), each change and the final tree

- **The probe**, `7ecef964` once (`speed/out/probe-base.json`) against the tree after each change (`speed/out/c*/probe.json`), `WL_ROUNDS=1`, fleet, placement, lessons, Apollo: **27 of 27 hashes the same, 3,408 of 3,408 values the same** after every change (every figure of every row, each debris piece's outcome, impact point and time, the placement and lesson flights, every Apollo 11 figure and event time; compared as JSON values, which round-trip every double). The final timing runs, three rounds of every part on the tree and on `7ecef964`, agree too: 3,468 of 3,468 values, the six-DOF flights' status, end time and verdicts included.
- **The six-DOF:** a scratch test flies `falcon9/leo/50` as the probe does and hashes, **at every step**, t, r and v as doubles and the state (with the rigid state) as the probe's sampler writes it, then the telemetry and the event log. The first 200 s (21,001 steps) are the same hash as `7ecef964`'s after every change. **The whole flight (86,194 steps, to 3,251.36 s, in orbit, 23 events) is the same hash on the final tree** (`b83a248c…`).
- **The base's references** (`tests/astro-*.test.ts`, `msis`, `eo-phy-6/msis-order`, `activity`, `atmosphere-standard`, `propagator`): 41 files, 312 cases, 312 pass at `7ecef964` and after each change. One exception: on change 6's run, `astro-wl-ltan` (iii), a case of the slow list, timed out at 5.03 s against its 5 s. Nothing of change 6 reaches it, and it took 3.0 to 4.2 s on the other runs and 3.1 s alone. On the final tree's run all 312 pass.
- `npm run typecheck`: clean after each change. `tests/architecture.test.ts`: 7 of 7. `node --test tests/verification/*.test.mjs`: 127 of 127.

### The final timing, against ×3

**Unit probes** (the measurement's way, `WL_ROUNDS=3`, every part; the tree 16:38 to 17:02, then `7ecef964` 17:03 to 17:26; then2's `ef375870` beside them):

| | `ef375870` (then2) | `7ecef964` | the tree | × `ef375870`: head, tree |
|---|---|---|---|---|
| fleet, the rounds' sums (s) | 4.48, 3.62, 3.63 | 47.97, 48.66, 42.19 | 47.55, 45.41, 44.26 | |
| **fleet, median** | **3.63** | **47.97** | **45.41** | ×13.2, **×12.5** |
| placement `f9-leo` / `-engine-out` / `soyuz-iss` | 0.06 / 0.05 / 0.10 | 0.98 / 1.20 / 0.91 | 0.94 / 0.95 / 0.93 | tree ×16.2 / ×17.6 / ×9.6 |
| lessons B1 / A1 / P1 | 0.07 / 0.06 / 0.25 | 1.12 / 2.46 / 3.03 | 1.23 / 2.59 / 3.06 | tree ×17.9 / ×41.9 / ×12.5 |
| Apollo 11 | 4.73 | 13.55 | 15.38 | tree ×3.25 |
| six-DOF `falcon9/leo/50` | 96.81 | 119.40 | 121.09 | head ×1.23, **tree ×1.25** |
| six-DOF `ariane64/gto/50` | 135.89 | 174.09 | 193.64 | head ×1.28, **tree ×1.43** |
| six-DOF `vegac/sso/50` | 63.27 | 77.23 | 89.50 | head ×1.22, **tree ×1.41** |

This run gives the tree only 0.95 of the head's fleet time, and the six-DOF flights slower on the tree. The tree ran first, in the half hour before the head, while the machine was getting faster (above). The interleaved fleet runs (0.70 to 0.81), the six-DOF's 200 s runs made with each check (24.6 to 30.3 s on the trees of changes 2 to 6 against 33.9 s at `7ecef964`) and its whole flight (112.5 s against 139.6 s) put the tree faster than the head. Neither six-DOF figure is a clean pairing. **In the same hour as the tree's last fleet run, `ef375870` flew the fleet in 2.41 s**, against the tree's 36.18 s (×15.0) and the head's 44.53 s (×18.5). Against then2's 3.63 s, the tree's 27.01 to 45.41 s are ×7.4 to ×12.5. **Missed, whichever pairing: ×7 to ×15 against ×3.**

**The browser worker** (`npm run build`, then `worker.mjs`, three runs, the median; the tree 17:41, `7ecef964` 17:43, and `ef375870` built again and run at 17:45 for the same hour):

| Flight (s) | `ef375870` now (then2) | `7ecef964` | the tree | tree × `ef375870` now (then2) | tree / head |
|---|---|---|---|---|---|
| placement `f9-leo` | 0.234 (0.388) | 1.506 | 1.285 | **×5.49** (×3.31) | 0.85 |
| placement `f9-leo-engine-out` | 0.246 (0.343) | 1.489 | 1.250 | **×5.09** (×3.64) | 0.84 |
| placement `soyuz-iss` | 0.352 (0.426) | 1.842 | 1.448 | **×4.11** (×3.40) | 0.79 |
| `pslvxl/sso/50` | 0.445 (0.632) | 3.115 | 2.582 | **×5.80** (×4.09) | 0.83 |

All runs `ok`, no console error. **Missed on every flight:** ×4.1 to ×5.8 in the same hour (×3.3 to ×4.1 against then2's base, which ran on a slower machine). The worker records `7ecef964` as the tree's commit, since the tree was not committed when it ran; it ran on the tree's build.

**The six-DOF and the heavy jobs:** the tree's ratios as measured are ×1.25, ×1.43 and ×1.41. These are above the ×1.29 at which a heavy job of the base run (`monte-carlo-falcon9-peg`, 41.7 min) reaches 90 % of its 60-minute limit: 41.7 × 1.43 = 59.6 min against 54. The six-DOF's slowing is mostly not the flight's Earth (about 11 % of its first 200 s). The rigid model's actuator allocation is 36.5 % of it, and W-L's means do not reach that.

### What would change an answer (for the owner; not made, not measured here)

Shares are of the head's profiles above. Every one moves recorded flights.

| Option | What it addresses on the profile | What it would move |
|---|---|---|
| **The forecasts on a cheaper field** (degree 2 in closed form, or J2, for `nextApsis`, `physicalApsides` and the shooting), or a forecast asked less often (the raise burn's apex not at every step) | `ariane64/gto/50` 51 %, lesson A1 57 %, placement `f9-leo` 23 %, `pslvxl/sso/50` 13 %, `soyuz21b/leo/50` 7 % | every cut-off judged on the physical apsides (group (c)'s `73bf55e`, `e028158`), hence the end orbits and every pinned hash; a GTO's apogee by the field's beyond-J2 terms (refs 4b: metres to tens of metres) |
| **The debris on degree 2** (the plan's example) | the debris's share of the field: about 5 % of `ariane64/gto/50`, 13 % of `pslvxl/sso/50` and of `soyuz21b/leo/50` | debris impact points: a median 12 m, at most 19.8 km (`angaraa5/leo/25`'s URM-2), outcomes unchanged (air §2); two hashes through the impact events |
| **The debris on a cheaper air** (the table above 86 km, or a density held over a sub-step) | the debris's share of NRLMSISE-00: about 10 % of `ariane64/gto/50`, 20 % of `pslvxl/sso/50`, 14 % of `soyuz21b/leo/50` | impact points: NRLMSISE-00 against the table moved them a median of 19 m and the URM-2 by 192.8 km (air §1) |
| **Apollo's cislunar coasts on a lower degree far from the Earth** | Apollo 11: the cislunar field 51 %, `targetEntry`'s coasts 42 % | Apollo 11's entry interface and its state there |
| The Earth's angle held over a step | the turn: under 8 % before change 2, less after | not within 1e-15 (air §2: 2.8e-10 to 8.4e-7 of g) |

### The sizes (`node scripts/bundle-budget.mjs` on each `npm run build`'s log; reported, not gated)

Against `7ecef964` built in a scratch worktree: `other chunks` 2,405.6 → 2,407.4 kB (+1.8), `precache code` 11,352.1 → 11,353.9 kB (+1.8), `precache` +1.8; the rest the same. Red in the same four groups as at the head (`other chunks`, `precache code`, `ru-*.js`, `th-*.js`), none newly.

### The runs (counts)

- The checks above, at each change and on the final tree. The probe at the base once, after each change once; the six-DOF's 200 s after each change, the whole flight at the base and on the final tree.
- The test files that import the modules touched (`astro/base/air`, `gravity`, `time`, `msis`, `physics/flight-earth`, `sim/forces`; found by grep, `tests/heavy`, the fleet suites, the browser and `tests/validation` left out): **63 files, 783 cases, 762 pass, 21 fail, all 21 on `known-failing-cases-at-base.txt`**. Of the file's 23 cases in these files, two now pass: `rendezvous` TORU's "docks by hand…" and "turns the spacecraft at the rate asked…", time-outs of CI's runner.
- `npm run build` on the tree and on `7ecef964`: both built. The unit probe with every part on both. The browser worker on both and on `ef375870`.
- A restart of the machine at 17:33 cut one fleet timing of the interleaved series. It was discarded and made again.

### Second round, would look at

The forecasts' cost per evaluation is now the field's arithmetic itself. What remains exact there: the bisection's repeated first stage, and `physicalApsides` asked again at one state. In NRLMSISE-00: `globe7`'s cosines of equal phases, and `densu`'s calls that differ only in the altitude. The vehicle's density at the step's start may be formed again by the first RK4 stage when another place is asked between the two (a second kept place; not counted). Outside W-L's code, the six-DOF's actuator allocation (36.5 % of its first 200 s); whether it can be made faster bit for bit was not looked at.

### Not run, not checked

`npm test`, `tests/heavy/` (the six-DOF hash file included: the orchestrating session's, "Then", item 3), the fleet suites, the browser journeys, `tests/validation/*`: not run, as the brief says. The heavy and fleet jobs' own times: not measured; projected above from the six-DOF ratio. The 63 files are not the default suite: a test that reads the flight's Earth through a path the grep did not find shows only in the full run, though every recorded flight the probe covers is bit for bit. The changes' gains one by one are as unsure as the machine's drift makes them; only the whole is measured interleaved.

### The speed work's first round: hand-off (the orchestrating session, 2026-12-10)

On `claude/s20-wl` the commit `7a4a461d` (the implementer's `5b3dd3a9`, large tier, cherry-picked onto the documents commit `25edd527`; its section above follows the measurement's, both kept). The seat was cut once by a restart of the machine at 17:33 UTC and resumed from where it stood; nothing was lost, and the one timing the restart cut was made again.

**Checked by the orchestrating session:**
- `src/physics/flight-earth.ts`'s change read line by line: the kept turns are found by the instant's own value and the kept place by t and the three coordinates' values (`Object.is`), never by an object's identity, each per flight's Earth; a kept value is the one forming it again would give. The other five files by their description and the checks.
- At the head with the commit: typecheck clean; the physics base's references (`tests/astro-*.test.ts`, `msis`, `eo-phy-6/msis-order`, `activity`, `atmosphere-standard`, `propagator`), 41 files, 312 of 312.
- The probe flown again at the head and set against the seat's output at `7ecef964`: no hash moves, 27 of 27, **and every value of every row is the same** (the 27 fleet rows, each debris piece's outcome, impact point and time; the three placement flights, the ten lesson flights and Apollo 11: 14 of 14), compared as written, the times left out.
- The fleet's acceptance grid was not run again: no flight moves by a bit.

**Rulings:**
1. **The six changes are exact and are kept.**
2. **The target is missed after them, on each of the first two measures and by far:** the fleet's flying time is 0.70 to 0.81 of the head's (the tree and the head in turn), ×7 to ×15 the base commit's according to the pairing, against ×3; the browser worker ×4.1 to ×5.8 in the same hour. The six-DOF flights stand at ×1.25 to ×1.43 on a pairing that is not clean, at or above the ×1.29 at which one heavy job of the base run reaches 90 % of its limit.
3. **Why the head is slower than the measurement of 2026-12-01 forecast** ([W-L-measure-air-field](W-L-measure-air-field.md) §4, ×6.9): that measurement left the planner's forecasts on their own J2, and the plan's site table then put every forecast on the flight's field, which group (c) did. On `ariane64/gto/50` 85 % of the field's evaluations are forecasts and coasts (the raise burn asks the field's apex at every step near its cut-off, each ask flying up to a revolution and a half); on lesson A1, 93 %. The rest, the cost of forming the Earth's turn, this round removed.
4. **The machine's speed drifted by a third over the afternoon** (the same tree's fleet part from 57.7 s to 35 to 48 s): from here on a ratio is read only from runs made in turn.
5. **The exact means are used up.** What the implementer would look at in a second round is under a few per cent in all. The plan's fix round cannot bring ×12 to ×3, and is not spent on it. **By the plan Task 3 stops here, before the head run [stop: speed].** The options that change an answer (the implementer's table above: the forecasts on a cheaper field or asked less often; the debris on degree 2; the debris on a cheaper air; Apollo's cislunar coasts on a lower degree) are measured next, each with its gain and with how far it moves the recorded flights, and put to the owner; nothing that changes an answer is chosen by a seat. Said to the owner on 2026-12-10.
6. **Sizes, for the D-38 table:** `other chunks` and `precache code` +1.8 kB each.

**The first round is accepted.** Its hand-off run is CI's on the head it is pushed with: the same failing cases as on `7ecef964` are expected, less time-outs.

**No run started on `fd9ff09b`.** CI runs on `pull_request` only, and from main's `dc44311b` (#307, 16:54 UTC) the pull request was in conflict with main in one document, `docs/development/HANDOVER-S20.md` (the branch had rewritten §1's line of 2026-12-05, and main added a line after the old one). GitHub then makes no merge ref, and nothing started for `7a4a461d` or `fd9ff09b`; found at 20:05 UTC, when the run was to be read. **Main is merged into the branch here**, earlier than Task 4's merge: `68549b22` (#305 to #309 and #279: documents, reference-side evidence and, with P3-E0 and P3-E1, the new `src/astro/tools/` with its three test files and fixtures; nothing that existed changes outside the documents), both lines of the document kept. The D-64 hash is the same before the merge and after it (`8150f35e…`, 347 files), so no file a heavy or fleet suite reaches came with it. The first round's hand-off run is CI's on the merge's head; the three new test files run there against this branch's base for the first time. At Task 4 main is merged again as the plan has it, whatever it holds by then. On the merge's tree before the push: typecheck clean; the verification tests of CI's `plan` job, 132 of 132; main's three new test files and the repository's hygiene check, 46 cases, pass.

**The hand-off run:** CI's run [48650067980](https://github.com/ROYIN001/Orbitlab/actions/runs/48650067980) on `2aae189f` (this round's tree with main merged in). `typecheck` green; `build` red at the budget step only (`precache code` 11,353.9 kB, 41.9 kB over its ceiling). Shards 1 and 2 finished (1,009 s and 877 s); shard 3 was cut at its 30 minutes with two files unfinished, `watch-missions-flights-v` and `-f`, whose reported cases had passed; the orchestrating session ran both at the head, 7 of 7.
- Shard 1: 15 files and 34 cases fail, the 34 of the run on `7ecef964`.
- Shard 2: 19 files and 58 cases fail; against `7ecef964`, five time-outs pass (`d06-satellite-verdict` 2, `rendezvous`' TORU 3); nothing new.
- Shard 3 (141 files reported, two in part): the failed cases by name are the 29 of `7ecef964`'s shard 3 outside the held-out file, which has its two as before; nothing new. The sum of its case times was 5,106 s against 4,344 s on `7ecef964`: a slower runner.
- Main's three new files, run here against this branch's base for the first time: `astro-tools-calendar` 10 of 10 (held to ERFA bit for bit, after this round's change to `time.ts`), `astro-tools-views` 10 of 10, `astro-tools-lambert` 17 of 17.

No new failing case. **The first round stands as ruled.**

**A link committed by mistake, and taken out (the orchestrating session's own error).** The documents commit of that push (`5ca7d7bc`) was made on the orchestrating session's scratch tree with `git add -A`, which staged that tree's link to the installed modules (`node_modules`: `.gitignore`'s `node_modules/` names a directory, and a link is not one). It reached the branch in `2aae189f`. On the orchestrating session's machine the fast-forward of the main checkout then put the link, now a link to itself, in the place of the installed modules, from 21:19 to 21:55 UTC: nothing could be run from any tree linked to them, and the two seats then at work installed the modules in their own trees (the same lockfile, the same Node; the measurement seat made its two failed runs again). CI was not touched (its `npm ci` installs over the link). Found when a local run exited with no output; the first sign, a "File exists" from `ln -s` at 21:20, had been passed over. `481eccc1` removes the link and nothing else; the modules were installed again from the lockfile; the name is in the clone's own exclude file; and the orchestrating session stages by path from here, as it asks of every seat.

CI's run on `481eccc1` ([48656861165](https://github.com/ROYIN001/Orbitlab/actions/runs/48656861165)), the same tree less the link, is a second reading of the same code, and **all three shards finished**, the first run since `7ecef964`'s in which they did: 425 files, 46 fail; 11,393 cases, 122 fail. Shard 1 (1,050 s): one time-out more than on `2aae189f` (`lesson-packs`' circles case). Shard 2 (1,203 s): two (`d06-satellite-verdict`). Shard 3 (1,300 s): 11 files and 27 cases fail; against `7ecef964`'s, four time-outs pass (`ascent`'s Soyuz crew ship, `explore`'s, `fleet-defaults`' two 300 s cases) and nothing is new; the two files the run before left unfinished pass, 7 of 7. Every case that came or went is a time-out of the slow list.

## Task 3, "Then", item 2: the options that change an answer, a first menu measured

*Measured by a measurement seat (large tier) on 2026-12-10, 18:00 to 21:15 UTC, at `fd9ff09b`, in scratch worktrees; nothing committed, no tracked file changed, no test, fixture, bound or timeout edited; `npm test`, the heavy and fleet suites and the journeys not run, `tests/validation/*` not opened. One command at a time; every timed run waited for a one-minute load under 0.5; the machine did not restart and every run exited 0. The seat chose nothing. Its outputs are under the orchestrating session's scratch space (`options/`: a probe and a comparison per variant, five timing sessions, the worker's runs, the switch's diff); this section is written from its report by the orchestrating session, which made every ratio below again from the raw files.*

### The switch, and that it is exact when off

Each option sits behind a switch read once (`WL_OPT`, or a constant for a build) in a scratch module: an option wraps the flight's Earth at the sites named for it, and with none on each wrapper hands back the flight's own Earth. With none on, against the head's probe: 27 of 27 hashes and 3,408 of 3,408 values the same; the six-DOF's first 200 s of `falcon9/leo/50`, hashed at every step, gives the head's hash (21,001 steps).

### The sites, classed before any code (by grep; T a state that is flown or recorded, F a forecast made for a decision)

| Site | Class | Option |
|---|---|---|
| the vehicle's point-mass step and coasts, `stepOrbit`, the ship's descent; the rigid vehicle, the escape system, the held coast; the rendezvous spacecraft and the station; Apollo's own steps | T | none (Ac on Apollo's cislunar coast only) |
| the debris: point-mass pieces (`sim/debris.ts`), their orbital coast with drag, `stepReturning`; the rigid pieces through their runtime's Earth | T (debris) | Dg2, Da1, Da2 |
| the planner (`sim/burns.ts`: the burn's forecast, the gate's measure, the apex, the shots, the apsis times); `physicalApsides` in `lessons/measures.ts` and `monte-carlo.ts` | F | F |
| the guidance predictors (`explicit-guidance.ts`'s PEG and IGM, `tli-guidance.ts`, `return-guidance.ts`'s descent prediction) | F | F |
| the rendezvous plan and its impulses; Apollo's targeting (`cislunar.ts`'s coasts, `apollo.ts`'s `coast` and `planInjection`, the entry guidance's predictor) | F | F (and Ac on the cislunar ones) |
| navigation's `freeFall` (an estimator); Vostok-1's return bodies (flown through the debris tracker's environment, but the capsule and the cosmonaut) | unsure | none: left on the full models |

### The variants

- **F2, F4, F8:** every F site on the field to degree and order 2, 4 or 8, turned as the flight's own; the T sites keep 20 × 20; no drag added or removed.
- **Dg2:** the debris's own flight on degree and order 2 (all five terms), point-mass and rigid pieces alike.
- **Da1:** the debris's NRLMSISE-00 asked once at each step's start and held over the step's stages at or above 86 km. **Da2:** the debris above 86 km on the table's own extension, as before group (d).
- **Ac:** in Apollo 11's cislunar coasts and their targeting, the Earth's field at 2 × 2 beyond ten radii, 8 × 8 from three to ten, 20 × 20 below.
- **ALL2** = F2, Dg2, Da1, Ac; **ALL4** = F4, Dg2, Da1, Ac; and F2, Dg2, Da1 without Apollo's.

Made otherwise than written: Da1 on a rigid piece holds the density over each vehicle step, not each 0.01 s sub-step; Ac's coast is the code's own `cislunar` state and the translunar phase (the LM's, the ascent stage's and the CSM's steps near the Moon stay on 20 × 20); where F and Ac meet at an Apollo site, the lower degree.

### How far the answers move, and the fleet's gain

The probe once per variant against the head's (the orchestrating session's comparer). The gain is the fleet part, three rounds, the variant's median over the mean of the two reference medians flown before and after it (smaller is faster). The end apsides are over the 25 rows in orbit at both.

| Variant | Fleet time / reference | Gate | Largest end-apsis change (row) | Median end-apsis change (osculating perigee, apogee; physical perigee, apogee), m | Debris's impact points: median, 95th percentile, largest | Lessons and placement flights, largest | Apollo 11's entry interface: time; state apart |
|---|---|---|---|---|---|---|---|
| F2 | 0.756 | 21, same rows | 260 m (`pslvxl/leo/50`, osculating perigee) | 7.6, 46; 47, 57 | none moves | 784 m (placement `f9-leo`, the coast's end apogee) | −0.006 s; 77 m |
| F4 | 0.795 | same | 190 m (`longmarch5/leo/50`) | 9.2, 11.5; 21, 8.5 | none | 139 m | −0.001 s; 86 m |
| F8 | 0.760 | same | 39 m (`protonm/gto/50`, apogee) | 2.4, 10.4; 7.8, 3.7 | none | 18 m | −0.006 s; 67 m |
| Dg2 | 0.898 | same | 0 (no vehicle moves) | 0 | 8.5 m, 108 m, 1.27 km (`angaraa5/leo/25`, URM-2) | 0 | 0 |
| Da1 | 0.850 | same | 0 | 0 | 0.2 m, 29 m, 0.29 km (URM-2) | 0 | 0 |
| Da2 | 0.813 | same | 0 | 0 | 2.1 m, 28 m, 0.08 km (`soyuz21b/leo/50`, Blok I) | 0 | 0 |
| Ac | not a fleet option | same | 0 | 0 | none | 0 | +0.002 s; 8.6 m |
| ALL2 | 0.468 | same | as F2 | as F2 | 8.7 m, 86 m, 0.98 km | as F2 | −0.008 s; 78 m |
| ALL4 | 0.528 | same | as F4 | as F4 | 8.7 m, 85 m, 0.98 km | as F4 | +0.127 s; 579 m |
| F2, Dg2, Da1 | 0.472 | same | as F2 | as F2 | 8.7 m, 86 m, 0.98 km | as F2 | as F2 |

**No row changes its status, its verdict or its event set in any variant, and the gate's 21 rows are the same in every one.** One debris piece changes its outcome wherever Dg2 is on: `soyuz21a/leo/50`'s boosters, still falling 0.1 m above the ground at the flight's end at the head ((k)'s ruling 2), touch within it. Every lesson flight, graded by the lesson's own grader on a scratch test, has the head's verdict and the head's state in every criterion in all ten variants, the two "wrong" ones still failing. Apollo 11 keeps its 64 events, its translunar injection's time and its entry interface's speed and angle in every variant; its largest event shift is `evt.throttleRecovery`, by about 2.0 s, wherever F or Ac is on. The other figures of F (node, the Δv left, the end time): at most 0.001° (`soyuz21b/gto/50`, F2), 0.065 m/s and 5.3 s (`atlasv551/leo/50`). The probe's own measure of the physical apsides stayed on the full field in every variant, so the changes above are of the flown orbit, not of the instrument.

### Against the base commit, the same hour (the base's tree flown first and last in each session)

| Measure | Base | The head | ALL2 | ALL4 | F2, Dg2, Da1 | Against |
|---|---|---|---|---|---|---|
| The fleet's flying time (median of three rounds) | 2.50 s | ×14.5 to ×16.3 | **×7.2** | **×8.4** | **×7.1** | ×3 |
| The placement flights (`f9-leo`, engine out, `soyuz-iss`) | 0.05, 0.05, 0.08 s | ×15 to 17, ×16 to 18, ×8 to 9 | ×7.9, ×8.6, ×4.9 | ×7.6, ×8.5, ×4.9 | ×7.0, ×8.1, ×5.2 | ×3 |
| Lessons B1, A1, P1 | 0.06, 0.05, 0.21 s | ×14 to 16, ×38 to 40, ×11 to 13 | ×7.5, ×12.9, ×6.3 | ×7.7, ×14.3, ×6.4 | ×7.0, ×13.1, ×6.5 | ×3 |
| Apollo 11 | 3.45 s | ×3.2 to 3.4 | ×2.2 | ×1.7 | ×1.7 | ×3 |
| The browser worker (`f9-leo`, engine out, `soyuz-iss`, `pslvxl/sso/50`; a build of each) | 0.25, 0.26, 0.37, 0.48 s | ×5.5, ×5.1, ×4.2, ×5.7 | ×3.30, ×3.08, ×2.84, ×3.42 | ×3.22, ×3.15, ×2.82, ×3.36 | not built | ×3 |
| Six-DOF `falcon9/leo/50`, two passes | 74.2, 71.2 s | ×1.2 to ×1.5 | ×1.25, ×1.27 | ×1.22, ×1.33 | ×1.28, ×1.60 | ×1.29 |
| Six-DOF `ariane64/gto/50` | 105.7, 96.2 s | ×1.5 to ×1.9 | ×1.23, ×1.55 | ×1.28, ×1.51 | ×1.29, ×1.62 | ×1.29 |
| Six-DOF `vegac/sso/50` | 51.3, 48.9 s | ×1.5 to ×1.6 | ×1.14, ×1.35 | ×1.17, ×1.34 | ×1.26, ×1.44 | ×1.29 |

Ac's own gain is on Apollo 11: 0.665 of the head's time; it changes no other flight's. **The six-DOF figures are the least sure:** one round a run, and the base's own `falcon9/leo/50` took 64.1 s at the start of the first pass and 84.2 s at its end. Against the references flown before and after it, a combination's six-DOF time is 0.90 to 1.05 of the head's on `falcon9/leo/50`, 0.78 to 0.92 on `ariane64/gto/50` and 0.77 to 0.90 on `vegac/sso/50`. The three six-DOF flights keep their status (`orbit`) and have no acceptance failure under every combination; their end times move by at most 0.6 s.

### Not measured

The single options' gains outside the fleet part; Ac in the six-DOF; the browser worker for F2, Dg2, Da1 and for F8 in any combination. **Named by the seat as a large lever that was not on the menu:** asking the raise burn's apex less often (`apexOf`, asked at every step near the cut-off, each ask a coast of up to a revolution and a half); and, outside W-L's code, the six-DOF's actuator allocation (36.5 % of its first 200 s in the first round's profile).

### The orchestrating session's ruling on the first menu (2026-12-10)

1. **The figures stand.** Every gain, every multiple of the base and the worker's ratios were made again by the orchestrating session from the seat's raw files and agree; the comparisons were read as written.
2. **The first menu does not reach the target on the unit probes, whatever is taken from it:** the fleet stands at ×7.1 to ×8.4 the base commit's with everything on, against ×3. In the browser worker everything on comes to ×2.8 to ×3.4, at the target or just above it. The six-DOF flights cannot be told from ×1.29 on this machine's hour: the figure that decides whether one heavy job fits in its limit needs a cleaner measure than a whole flight timed once.
3. **Of the three levels of F, 8 × 8 gives the gain of 2 × 2** (0.760 against 0.756, within the noise) **and moves the flights least** (39 m at the most, against 260 m): what a forecast costs under degree 8 is no longer the field's sum. F2 and F4 have nothing to say for themselves beside F8.
4. **Da1 keeps the owner's answer 8.ข** (the debris flies NRLMSISE-00) and Da2 undoes it for the debris; the probe cannot show what Da2 changes most, the life of a piece left in orbit, since such a piece only stays alive to the flight's end in both.
5. **What the menu left out is larger than what it holds.** It lowers the model at the forecasts and the debris; it does not touch how often and how finely the forecasts are flown, which the first round's profile and the seat both name: on `ariane64/gto/50` and lesson A1 the raise burn's apex is asked at every step near the cut-off, each ask a coast of half a day at 10 s. Such changes keep every model the owner chose and change an answer only as a tolerance does. **They are measured next, with a profile of where the time goes once F8, Dg2 and Da1 are on, and a cleaner six-DOF figure, and the whole is put to the owner once.** Nothing is chosen meanwhile.

## Task 3, after (k): the two fixes

The implementer's section (a local branch `wl-kfix` from `claude/s20-wl` at `2aae189f`; the owner's answer of 2026-12-10, "ข้อ 1 เลือก ก."). Nothing was stopped at; no test, fixture or generator was edited, staged or committed; no bound, timeout or assertion changed.

### The sites, listed by grep before any code

| Site | What it forms | Became |
|---|---|---|
| `guidance.ts`, the throttle of `Guidance.update` (the standard law; closed loop included) | the ascent's one throttle command: `maxQThrottle`, the load relief, then `maxAccel / thrustAccelFull` | **the rule** (below) |
| `simulation.ts`, `stepFlight`, the call of `guidance.update` | its inputs; the same step for the point mass and the six-DOF (`dt` 0.1 s and 0.01 s) | passes `thrustAccelTail`; one site serves both models |
| `explicit-guidance.ts` (PEG, IGM) | steers only: `update` returns a direction; `burnProfile` reads `maxAccel` to plan | stays: forms no throttle; the plan's cap is a forecast |
| `sim/burns.ts:957`, `burnCommand` (orbital burns) | `maxAccel / (thrustFullVac / mass)` | stays: an orbital burn starts minutes after the last cut-off and strap-ons are gone; no engine of the stack tails off |
| `rigid-link.ts`, `applyManualEngineCommand`, and `simulation.ts` `rigidRuntime.command.mode === 'manual'` | the pilot's own throttle | stays: a command the user gives is not the law's |
| `vehicle.ts`, `thrust(…, throttleCmd, dt)` and `consume` | clamp to `minThrottle`, the engines' levels | stays: the six-DOF's engines are fed from the same `thrust` result |

### The rule, as coded

`GuidanceInputs.thrustAccelTail?` (optional, absent = 0) is the thrust acceleration of the engines shut down and tailing off, at the step's start. In `guidance.ts` the limit is `throttle <= (maxAccel - tail) / thrustAccelFull`, floored at 0, applied when `thrustAccelFull + tail > maxAccel`. With no tail it is the old line bit for bit (`x - 0`, and `thrustAccelFull > 0` is implied by the old condition). `simulation.ts` passes `this.vehicle.thrust(s.t, p, 0).thrust / mass` when a limit is set (`thrust` with a command of 0 lights nothing and returns the tail-offs alone: a stage's core, a strap-on group, a hot stage).

**The open choice: the tail-off's thrust at the step's start, not its mean over the step.** The tail-off is an exponential decay (and the tank clamp only lowers it), so the start's value is the largest the step can hold and the mean cannot pass the limit. The thrust is the real one at the step's pressure; the commanded part is, as before, in vacuum (the larger).

### B

`VehicleModel.takePadRun(padBurnS)` in `vehicle.ts` holds the run's arithmetic as it stood in `Simulation`'s ignition callback; both the flight (`simulation.ts`, which keeps its own `state.mass` update) and `holdDownRelease` call it, so it is **shared**, bit for bit (the probe's 27 hashes, below). `vehicle.ts` is a file beyond the brief's list: both callers already hold a `VehicleModel`, and the other way round (the physics importing `design/`) would break the layering.

### Taken from the scratch (`variant-R-and-A.diff`), and not

Taken: the idea and the figures to compare with (the thrust at command 0 as the tail; the run taken off at `k === 0` after the ground-lit strap-ons are lit). Not taken: the code. The scratch sat inline in `simulation.ts` with the cap in the caller; here the rule is in `guidance.ts` beside the law it limits, as an input, and B is one function.

### The probe, against the prediction

27 rows, base and tree each in its own worktree: **hashes moved 3 of 27, the other 24 the same**; the gate 21 of 27, the same rows; no verdict, status, event set or debris outcome changed (158 pieces, same outcomes); no NaN. `falconheavy/leo/50`: physical apsides -25.4 m and +22.3 m (osculating perigee +118 m, apogee -45 m), end 0.072 s; `longmarch5/leo/50`: -3.4 and +8.6 m, dv left -0.17 m/s, end 0.193 s; `angaraa5/leo/25`: -0.4 and 0.0 m, node 0.00018 deg. Placement flights, lessons and Apollo 11 hashes the same. As predicted. Files: `kfix/probe-base.json`, `kfix/probe-tree.json`.

### Peak thrust acceleration, point mass (`kfix/peak-*.txt`)

| Vehicle (limit) | Base, stage 0 | Tree |
|---|---|---|
| Falcon Heavy (45) | 47.378 | **45.167** |
| Long March 5 (45) | 54.363 | 54.363 (fixed thrust over the limit, warned) |
| Angara-A5 (50) | 33.351 | 33.351 |

### The six-DOF (the scratch test, Falcon Heavy to T+166 s)

Base: peak 51.986 m/s^2 after T+100 s at 161.162 s, **6 ticks above 45.9**. Tree: peak **44.559** m/s^2 at 161.232 s, **0 ticks above 45.9**; boosters' burnout 161.1622 s and separation 163.1622 s in both.

### The flights run (default suite, at the tree, `--maxWorkers=1`)

`ascent`, `recovery-panel`, `recovery-return`, `recovery-untargeted-events`, `rigid-return`, `watch-missions-flights-a/f/g/s/v/z` (grep: Falcon Heavy in the three recovery files, H-IIA 202, Proton-M and Soyuz-2.1a in `ascent`; the watch files name the vehicles otherwise): 11 files, 57 cases, 55 pass; the two failures are on the known-failing list (`ascent`'s Soyuz crew ship, a time-out of 35.8 s; `recovery-return`'s divert case). No landing, docking or lesson verdict changed.

### Deliberate breaks (each restored, `cmp` identical, the source diff's hash the same after)

- the rule out in the point mass only: `fixedThrustOverAccel` red (1 failed, 15 passed);
- the rule out in the six-DOF only: the scratch test back to 51.986 and the six ticks; `design-warnings` 16 of 16 (it flies the point mass);
- B out: `noLiftoff is the flight's evt.noLiftoff` red (1 failed, 15 passed).

### Sizes

`other chunks` +0.2 kB (2,407.4 to 2,407.6), `precache code` +0.3 kB (11,353.9 to 11,354.2), measured on the base and on the tree; the budget is red in the same four groups as at the base (+39.6, +42.2, +0.7, +1.3 kB), reported, not gated.

### Runs

`design-warnings` 16 of 16 (2 red at the base). The test files of what the change reaches (found by grep: `astro-wl-vertical`, `design-sizing`, `design-warning-text`, `explicit-guidance`, `r7-sequence`, `rigid-wind-guidance`, `ship-descent`, `control-tuning`, `custom-vehicle`, `design-assemble`, `lessons-round2`, `rigid-event-boundary`, `workspace-eo-sto-1`): 124 of 126 pass; the two that fail (`rigid-event-boundary`'s pad cases) are on the known list and fail the same at the base. `npm run typecheck` clean; `tests/architecture.test.ts` 7 of 7; `node --test tests/verification/*.test.mjs` 127 of 127.

### Not run and not checked

`npm test`, `tests/heavy/`, the fleet suites and the six-DOF fleet, the browser, `tests/validation/*`; the six-DOF flights other than Falcon Heavy's; the unit tests of `guidance.ts` with a tail (the rule's statement has no case of its own: the two `design-warnings` cases and the breaks above are its check).

### The two fixes: hand-off (the orchestrating session, 2026-12-10)

On `claude/s20-wl` the implementer's commit `6e78725d` (middle tier), cherry-picked onto `481eccc1`; its base `2aae189f` is the same tree but for a link taken out since (the speed work's first round, its hand-off).

**Checked by the orchestrating session:**
- The four source files' diff read line by line, about thirty lines. `VehicleModel.thrust` read for what it returns at a command of 0: nothing from a core or a strap-on group that is burning (a group not burnt out is passed over when no throttle is commanded, the solids with it), the tail-off of a core or a group that has shut down, and the stage above where it is lit through the truss; it writes nothing to the vehicle.
- The implementer's two probe outputs, by the orchestrating session's comparer. Its base output is the speed work's head's: 0 of 27 hashes, 3,408 values the same. Base to tree: 3 of 27 hashes move (`falconheavy/leo/50`, −25.4 and +22.3 m in its physical apsides; `longmarch5/leo/50`, −3.4 and +8.6 m; `angaraa5/leo/25`, −0.4 m); the gate 21, the same rows; no status, verdict, event set or debris outcome changes; the placement flights, the lessons and Apollo 11 the same in every value.
- At the head with the commit: typecheck clean; `tests/design-warnings.test.ts` 16 of 16; the orchestrating session's scratch flight of Falcon Heavy in the six-DOF model made again: the peak after T+100 s is 44.559 m/s², no tick above 45.9 (51.99 and six ticks before the commit).
- **The fleet's acceptance grid** at the head with the commit: 131 rows, 129 pass; the two that fail are the two held rows, `angaraa5/sso/25` and `h2a202/iss/90`, as before the commit.

**Rulings:**
1. **Both fixes are as the owner approved them** (DECISIONS, "Decided 2026-12-10 (the S20 track: W-L after its last group; chat)", the first row), and the prediction holds: three rows move, by 25 m at the most, no verdict changes; B moves no flight.
2. **`src/physics/vehicle.ts`, a file beyond the brief's list, is accepted.** The pad run's arithmetic is one function there (`takePadRun`), moved from `Simulation` as it stood and called by the flight and by the replay; the other way round would have the physics import `src/design`. Both vehicles with a pad run (Soyuz-2.1a and Soyuz-2.1b) are among the probe's rows, and their three hashes are the same: the flight's side of the move is bit for bit.
3. **The tail-off's thrust is taken at the step's start,** the implementer's choice where the brief left one: it only falls through the step. Falcon Heavy's core then peaks at 45.17 m/s² in the point mass, 0.4 % over its limit of 45 and inside the case's 2 %, and at 44.56 in the six-DOF. What holds the point mass's peak that little above 45 was not looked for.
4. **No committed case holds the rule in the six-DOF.** `design-warnings` flies the point mass; the six-DOF's figure rests on the orchestrating session's scratch flight. One site serves both models, so a change at that site is seen by the point mass's case; a change in how the six-DOF takes its throttle would not be. **Named for Task 3's reviewer,** with the scratch flight, as a case a reference author could add in the fix round.
5. **Left as they are, the implementer's reasons accepted:** PEG and IGM (they form no throttle), the orbital burns' own limit in `sim/burns.ts` (no strap-on is attached minutes after the last cut-off), the pilot's throttle.
6. **For Task 4's table [owner signs]:** the three rows' new values come with the re-record; the hold-down release figure the warning shows for the two Soyuz vehicles rises by 0.8 % (the scratch measurement at (k)'s hand-off), and no pinned text or value was found to read it (`design-warning-text` and `r7-sequence` pass).
7. **Sizes, for the D-38 table:** `other chunks` +0.2 kB, `precache code` +0.3 kB.

**The two fixes are accepted.** The expected-to-move list's row for `tests/design-warnings.test.ts` is brought up to date. The hand-off run is CI's on the head this is pushed with: the two cases are expected to leave shard 3's failing list, and nothing else to change but time-outs.

**The hand-off run:** CI's run [48661506302](https://github.com/ROYIN001/Orbitlab/actions/runs/48661506302) on `be1f8123`. `typecheck` green; `build` red at the budget step only (`precache code` 11,354.2 kB, 42.2 kB over its ceiling: 0.3 kB more than before the fixes, as measured). **All three shards finished:** 425 files, 46 fail; 11,393 cases, 121 fail.
- Shard 1 (939 s): 15 files and 34 cases fail, the 34 of the runs on `7ecef964` and `2aae189f`.
- Shard 2 (625 s): 19 files and 58 cases fail, the 58 of the run on `2aae189f`.
- Shard 3 (1,722 s, its job 29 of its 30 minutes): 12 files and 29 cases fail. **`design-warnings`' two cases have left the list, as expected**, and the file passes. Against the run on `481eccc1`, four time-outs of the slow list are back (`ascent`'s Soyuz crew ship, `explore`'s, `fleet-defaults`' two 300 s cases), the four that passed on that run's faster runner; no assertion is new.

No file is outside the lists. The two fixes stand as ruled.

Carried forward:
- **For Task 3's reviewer:** ruling 4.
- **For Task 4's table [owner signs]:** ruling 6.
- **For the D-38 table:** ruling 7.

## Task 3, "Then", item 2: a second menu measured, every model kept

*Measured by the same measurement seat (large tier) from 2026-12-10, 21:20 UTC, to 2026-12-11, 01:54 UTC, at `fd9ff09b`, in scratch worktrees with their own installed modules; nothing committed, no tracked file changed, no test, fixture, bound or timeout edited; `npm test`, the heavy and fleet suites and the journeys not run, `tests/validation/*` not opened. The seat chose nothing. One command at a time; every timed run waited for a one-minute load under 0.5 and exited 0. The container restarted once during the timing (23:52 UTC); the session it cut, D2, was made again from its start. The seat handed back before its chain of timing scripts ended; the chain went on alone and was cut in its last session (D1b, at its third run) when the seat ended. The orchestrating session ran that session's remaining runs (D1c) and one more (D6) itself with the seat's scripts, one run at a time on the quiet machine, 01:54 to 02:20 UTC. This section is written by the orchestrating session, which made every ratio below from the raw files. The switch as measured is kept in `tests/fixtures/astro/evidence/wl-speed/` (a diff against `fd9ff09b`; it is a measuring instrument, not a proposal for the code).*

### Where the time is once the first menu's F8, Dg2 and Da1 are on

A CPU profile of six point-mass flights and one six-DOF flight, the samples classed by the site that asked and by the leaf (shares of the flight's own time, %):

| Flight | The vehicle's own step (of which NRLMSISE-00; the field) | The debris, point mass | The forecasts |
|---|---|---|---|
| `ariane64/gto/50` | 43.9 (16.5; 4.5) | 13.9 | the raise burn's apex 38.5; the judged apsides 2.4 |
| `falcon9/leo/50` | 64.2 (21.6; 5.8) | 14.2 | the shots 15.8; the apsides 2.5 |
| `pslvxl/sso/50` | 58.5 (19.6; 5.9) | 31.0 | the shots 7.9; the apsides 1.2 |
| `soyuz21b/leo/50` | 70.6 (27.4; 7.7) | 23.9 | the shots 3.6; the apsides 0.8 |
| lesson A1 | 42.5 (12.5; 4.2) | 7.9 | the apex 45.6; the apsides 4.0 |
| placement `f9-leo` | 70.4 (21.8; 8.3) | 10.5 | the shots 15.7; the apsides 2.2 |
| six-DOF `falcon9/leo/50` | 83.5 (5.4; 1.2), the actuator allocation alone 41.8 | rigid pieces 14.7; point mass 1.5 | 0.1 |

The rest of the vehicle's step (19 to 32 % of a point-mass flight) is the simulation's own code, spread thin: the orchestrating session looked into it and found no single thing (`stepFlight` at most 6 %, then `stepOnce`, the guidance, the vector helpers, the nozzle). With nothing on, the raise burn's apex is 51.7 % of `ariane64/gto/50` and 65.2 % of lesson A1: `BurnSequencer.apexOf` asks `nextApsis` at every step once the conic is within 5 % of a transfer's apogee, 81 asks of about 1,870 steps each on `ariane64/gto/50`. It is the only forecast asked at every step of a phase. **The six-DOF's time is the rigid model's own:** at the base commit `allocate` of `src/physics/rigid/actuators.ts` is 35.6 % of `falcon9/leo/50` and that file's anonymous functions 14.0 %, together 49.6 % (26.2 and 15.6 % in the row above), and no leaf of W-L's models is in the base's profile at all.

### The variants

Each sits behind the first menu's switch and is exact when off (27 of 27 hashes and 3,408 of 3,408 values shown again each time the switch module changed). None lowers a model: the field stays 20 × 20 and the air NRLMSISE-00 at every site.

- **G. The forecasts' ground check by the sphere first.** A forecast's step is above the ground when its radius is beyond the ellipsoid's equatorial radius, and only otherwise asks the ellipsoidal height. Exact by construction.
- **Q. The raise burn's apex asked when it can matter.** `apexOf` keeps, per burn, the apex of its last ask and the conic's apoapsis then, and asks the field again only when the conic's apoapsis has moved by half the distance from that apex to the line the caller compares it with; between asks it returns the kept apex moved by the conic's change. The asks fall from 81 to 10 on `ariane64/gto/50`, 39 to 8 on `protonm/gto/50`, 31 to 7 on `soyuz21b/gto/50`, 61 to 8 on lesson A1.
- **S20, S30, S60. The forecasts' default step** 20, 30 or 60 s in place of 10 s (fourth-order Runge–Kutta, the guard at 60 s as today).
- **Sa. The forecasts' step by where the orbit is:** the step times max(1, (r / (R + 200 km))^1.5), at most 600 s; an apsis is refined at the step its sample was taken with. With S30 the product.
- **Va1. The vehicle's NRLMSISE-00 once per step,** as Da1 is for the debris: at or above 86 km the density is asked at the step's start and held over its stages, in the point mass's powered step and coasts, `stepOrbit`, and over one vehicle step of the six-DOF.
- **Dz. The point-mass piece's sub-step above the air:** 8 s where a sub-step starts above 150 km, in place of 2 s.
- **Dr, Dr100. The six-DOF's rigid pieces stepped four times coarser** where a step starts above 150 km (100 km).
- **K1** = G, Q. **K2** = G, Q, S30, Sa, Da1, Va1. **K3** = K2, Dz, Dr; **K3b** = K2, Dz, Dr100. **K4** = K3 with the first menu's F8 and Dg2 (the forecasts on 8 × 8, the debris on 2 × 2).

**Made, and found to be no option:** Dz thins only the vehicle steps longer than 2 s, and gains nothing. Dr and Dr100 thin nothing at all: in a six-DOF ascent a piece is stepped on the vehicle's own 0.01 s step, so a coarser step for it would be a change of the debris tracker, not of a switch. Dr never engages on `falcon9/leo/50` at 150 km; on `vegac/sso/50` it takes 44,650 coarser steps and every piece's outcome and impact point stay the same.

### How far the answers move

The probe once per variant against the head's (the orchestrating session's comparer), the lessons graded by their own graders. The end apsides are over the 25 rows in orbit at both.

| Variant | Hashes moved, of 27 | Largest end-apsis change (row) | Median end-apsis change, osculating perigee, apogee; physical perigee, apogee (m) | Debris's impact points: median, 95th percentile, largest | Lessons and placement flights, largest apsis | Apollo 11's entry interface: time; state apart |
|---|---|---|---|---|---|---|
| G | 0 | 0 | 0 | none moves | 0 | 0 |
| Q | 0 | 0 | 0 | none | 0 | 0 |
| S20 | 21 | 0.47 m (`electron/leo/50`) | 0.0001, 0.0002; 0.002, 0.003 | none | under 0.1 m | 0 |
| S30 | 21 | 0.86 m (`longmarch3be/leo/50`) | 0.002, 0.001; 0.015, 0.015 | none | 1.6 m (lesson R1's wrong answer) | 0 |
| S60 | 21 | 7.7 m (`soyuz21b/leo/50`) | 2.5, 1.8; 2.0, 2.4 | none | 6.6 m | 0 |
| Sa | 21 | 3.9 mm (`soyuz21b/gto/50`) | under 0.0003 | none | 0 | 0 |
| Va1 | 26 | 1.94 m (`protonm/gto/50`, apogee) | 0.057, 0.004; 0.016, 0.092 | 0 m, 0.1 m, under 5 m | 1.6 m | +0.129 s; 572 m and 0.78 m/s |
| Dz | 0 | 0 | 0 | at most 0.27 mm | 0 | 0 |
| Dr, Dr100 | 0 | 0 | 0 | none | 0 | 0 |
| **K2**, K3, K3b | 26 | **1.58 m** (`protonm/gto/50`, apogee) | 0.17, 0.013; 0.035, 0.13 | 0.2 m, 29 m, 0.28 km (`angaraa5/leo/25`, URM-2: Da1's) | 1.6 m | +0.129 s; 572 m and 0.78 m/s (Va1's) |
| K4 | 26 | 40.6 m (`protonm/gto/50`, apogee) | 1.8, 10.4; 7.5, 3.8 | 8.7 m, 85 m, 0.99 km | 17.8 m | −0.009 s; 63 m |

**No row changes its status, its verdict or its event set in any variant; the gate's 21 rows are the same in every one; every lesson keeps the head's verdict.** No debris piece changes its outcome except under K4, where Dg2 lets `soyuz21a/leo/50`'s boosters touch the ground within the flight, as in the first menu. Apollo 11 keeps its 64 events and its entry interface's speed and angle (11,032 m/s, −6.48°) in every variant; under Va1 its entry interface comes 0.129 s later, the only event moved by more than 0.04 s. The other figures of K2: the node and the inclination by at most 3.3e-6°, the Δv left by 0.0002 m/s, the end time by 0.06 s. The six-DOF flights under Va1, K2, K3b and K4 keep their status and have no acceptance failure; `falcon9/leo/50` ends at 3,251.360 s as at the head (3,251.551 s under K4).

**Q is exact on every recorded flight and not by construction:** between asks it trusts the conic for the apex's change, so a flight can be made on which a cut-off moves by a step. G is exact by construction.

### The fleet's gain

The fleet part, three rounds; a variant's median over the mean of the two reference medians flown before and after it (smaller is faster).

| Session | Variant | Fleet time / reference | The two references (s) |
|---|---|---|---|
| D1 | G | 0.965 | 35.1, 36.9 |
| D1 | Q | 0.948 | 36.9, 38.4 |
| D1 | Sa | 0.820 | 38.4, 47.6 (more than 10 % apart) |
| D1b, D1c | Sa | 0.964 | 34.7, 34.2 (the second flown five minutes after, at the next session's start) |
| D1 | S30 | 0.872 | 47.6, 38.5 (more than 10 % apart) |
| D1c | S30 | 0.817 | 34.2, 35.0 |
| D1 | S60 | 0.739 | 38.5, 36.7 |
| D1 | Va1 | 0.983 | 36.7, 31.4 (more than 10 % apart) |
| D1c | Va1 | 0.926 | 35.0, 34.5 |
| D1 | Dz | 1.035 | 31.4, 29.2 |
| D2 | **K1** | **0.909** | 31.6, 32.2 |
| D2 | **K2** | **0.508** | 32.2, 34.0 |
| D2 | K3 | 0.515 | 34.0, 33.4 |
| D2 | **K4** | **0.359** | 33.4, 34.6 |

The machine's own speed moved during D1 (its reference took 29 to 48 s), so the three single options whose references differ by more than a tenth were timed again, and the second reading is the one to take: Sa 0.964, S30 0.817, Va1 0.926. D2's references are within 6 % of each other. The single options' second readings and Da1's 0.850 of the first menu multiply to 0.56, beside K2's measured 0.508.

### Against the base commit, the same hour

The base's tree flown first and last in each session (D2, D3) or first in each cycle (D4, D4v); the browser worker on a build of each tree with the options fixed in it (D5).

| Measure | Base | The head | K1 | K2 | K4 | Against |
|---|---|---|---|---|---|---|
| **The fleet's flying time** (median of three rounds) | 2.04, 2.45 s | ×14.1 to ×15.4 | ×12.9 | **×7.5** | **×5.4** | ×3 |
| Placement `f9-leo`, engine out, `soyuz-iss` | 0.04, 0.04, 0.08 s | ×17 to 18, ×18 to 19, ×9 to 10 | ×17.8, ×17.4, ×9.2 | ×10.2, ×9.7, ×6.1 | ×5.9, ×6.8, ×4.6 | ×3 |
| Lessons B1, A1, P1 | 0.06, 0.05, 0.18 s | ×15 to 16, ×37 to 41, ×12 to 14 | ×14.5, ×13.8, ×12.1 | ×8.9, ×5.8, ×6.0 | ×5.3, ×4.5, ×4.6 | ×3 |
| Apollo 11 | 3.17, 3.43 s | ×3.3 to ×3.5 | ×3.3 | ×4.5 (see below) | ×1.9 | ×3 |
| **The browser worker** (`f9-leo`, engine out, `soyuz-iss`, `pslvxl/sso/50`; median of three) | 0.24, 0.25, 0.33, 0.46 s | ×5.0 to 5.2, ×4.9 to 5.1, ×4.3 to 4.7, ×5.4 to 5.7 | ×5.1, ×4.9, ×4.2, ×5.4 | **×3.39, ×3.33, ×3.05, ×3.87** | **×2.77, ×2.72, ×2.60, ×2.82** | ×3 |
| **Six-DOF `falcon9/leo/50`** (five cycles: the median, the range) | 60.6 to 64.6 s | ×1.46 (×1.39 to ×1.51) | not timed | **×1.31** (×1.26 to ×1.39); K3b ×1.32 (×1.29 to ×1.35) | **×1.26** (×1.19 to ×1.39) | ×1.29 |
| Six-DOF `vegac/sso/50` (three cycles) | 40.4 to 41.8 s | ×1.68 (×1.67 to ×1.69) | not timed | ×1.36 (×1.36 to ×1.49); K3 ×1.39 (×1.31 to ×1.49) | not timed | ×1.29 |

Every worker run is `ok` with no console error. K1's builds reach the same clocks as the head's; K2's differ by a millisecond on one flight; K4's by up to 0.06 s.

**The six-DOF, read as the heavy job it stands for** (`monte-carlo-falcon9-peg`, 41.7 minutes at the base, a limit of 60, the plan's mark at 54): the head 60.8 minutes (58.1 to 63.0), over the limit itself; K2 54.7 (52.6 to 57.8); K4 52.6 (49.5 to 58.1). No variant is surely under the mark, and K4 cannot be told from K2.

### Apollo 11 under K2

Apollo 11 took 1.32 of the head's time under K2 in D3, and 0.57 under K4. Apollo alone, three rounds, each option between references of 10.6 to 11.1 s (D6): S30 0.976, Sa 1.016, Da1 0.978, G with Q 0.988, **Va1 1.299**, K2 1.288. **The slowing is Va1's, and it is the switch's making, not the option's.** The switch's hold asks the ellipsoidal height at the start of every vehicle step, wherever the vehicle is; the flight's own force asks it only where the radius is within 1,000 km of the surface (`sim/forces.ts:33`). Far from the Earth each of Apollo's steps thus pays a turn of the Earth and a geodetic conversion that the head never makes. Made with the flight's own check first, Va1 has nothing to add to a step above the drag's top, and Apollo under K2 is expected at the head's ×3.3 to ×3.5, not ×4.5; that was not measured. The fleet's rows spend few steps that high, so K2's 0.508 stands.

### Not made, not measured

- A unit of `monte-carlo-falcon9-peg` flown as the job flies it: the permission check refused the scratch test twice (it imports from `tests/heavy/`); the orchestrating session ruled it not run and nothing made in its place. The six-DOF figure is the probe's own `falcon9/leo/50`, in cycles.
- K1 in the six-DOF; K4 on `vegac/sso/50`; `ariane64/gto/50` in the six-DOF (the first menu's whole-flight figures stand for it, unsure as they are).
- The browser worker for K2 with F8 alone.
- A rigid piece stepped coarser than the vehicle (a change of the debris tracker).
- **The six-DOF's actuator allocation**, outside W-L's models: a bit-for-bit rewrite of `allocate` (its arrays and closures are made anew at each of up to 256 iterations of every call) was not tried. On the base's profile it is half the six-DOF's time, so it is the one change that could bring the six-DOF under the base commit's own time without moving any answer.

### The orchestrating session's ruling on the second menu (2026-12-11)

1. **The figures stand.** Every gain, every multiple of the base, the six-DOF's cycles and the worker's ratios were made by the orchestrating session from the raw files; the comparisons were read as written. The seat's own tables agree where it gave them.
2. **K1 moves no recorded answer and gains a tenth on the fleet** (0.909), almost all of it on the transfers and lesson A1 (0.37): the apex asked at every step was those flights' cost, not the fleet's.
3. **K2 keeps every model the owner chose and halves the fleet's time** (0.508 of the head's; ×7.5 the base). No orbit moves by more than 1.6 m, no verdict, gate or event set changes; what moves most is Da1's (a debris impact point by 0.28 km at the most, a median of 0.2 m) and Va1's (Apollo 11's entry interface 0.129 s later).
4. **No option of either menu reaches ×3 on the unit probes:** ×7.5 with every model kept, ×5.4 with the forecasts and the debris on lower fields besides. What is left is the vehicle's own step on the models chosen (4.ค, 17.ก, 18.ข) and the simulation's own code at the step schedule of group (k). That measure's target cannot be met by anything measured.
5. **In the browser worker K2 comes to ×3.05 to ×3.87, above the target on every flight, and K4 to ×2.60 to ×2.82, under it.** What separates them is the first menu's F8 and Dg2, which lower two models the owner chose (18.ข for the forecasts, 4.ค for the debris) and move an orbit by 41 m and an impact point by a kilometre. In seconds, for placement `f9-leo`, it is 0.83 against 0.67 s for a fast-forward of 6,000 s of flight (0.24 s at the base, 1.2 to 1.3 s at the head).
6. **The six-DOF is the stop that no option lifts.** With nothing on, the head would take `monte-carlo-falcon9-peg` past its limit (60.8 minutes of 60); K2 brings it to 54.7, at the plan's mark of 54, and K4 cannot be told from K2. The head run cannot be dispatched on a projection that sits on the mark. Three ways remain, none a seat's to choose: the six-DOF's actuator allocation made faster bit for bit (the plan's fix round is unspent, but the file is the rigid model's, outside W-L's models: a matter of scope); the job's limit lengthened; the job split in two. The last two are the owner's by the plan's own words.
7. **Dropped:** Dz, Dr and Dr100 (no gain, or nothing thinned); S20 (dominated by S30); S60 (0.739, but metres at every low orbit where S30 stays under a metre). F2, F4, Da2 and Ac were ruled on with the first menu.
8. **For the implementer of whatever is chosen:** Va1 is made with the flight's own radius check before any height is asked (above); Q is exact on the recorded flights and not by construction, so it comes with a case of its reference author's; the switch is a measuring instrument and no part of it is taken as code.
9. **The whole goes to the owner now, as one question** (2026-12-11): which options are taken, with the target on the unit probes and in the browser stated as missed by the figures above; and what is done about the heavy job's limit. Nothing is chosen meanwhile and no implementer is seated.

### The run on the second menu's commit, and a probe of the six-DOF's allocation (the orchestrating session, 2026-12-11)

**CI's run [48697614800](https://github.com/ROYIN001/Orbitlab/actions/runs/48697614800) on `8c64293c`** (the section above and its evidence; no source file changed). `typecheck` green; `build` red at the budget step only (`precache code` 42.2 kB over its ceiling, as before). All three shards finished: 425 files, 45 fail; 11,393 cases, 118 fail. Shard 1 (1,052 s): the 34 cases of the run on `be1f8123`, case for case. Shard 2 (638 s): its 58, case for case. Shard 3 (1,290 s): 26, its 29 less three time-outs of the slow list that pass on this run's faster runner (`ascent`'s Soyuz crew ship, `fleet-defaults`' two 300 s cases). No assertion is new and no file is outside the lists.

**The probe.** Ruling 6 above names one way out of the six-DOF's stop that moves no answer, and says it was not tried. Before the question went to the owner, the orchestrating session tried it in a scratch tree (the measuring switch's tree at `fd9ff09b`; nothing committed to the code): whether the six-DOF's actuator allocation can be made faster bit for bit, and what that is worth.

- **What was made.** `allocate` of `src/physics/rigid/actuators.ts` ends in a projected-gradient loop of up to 256 iterations, and each iteration makes its arrays and closures anew. The reaction jets' allocation always takes that loop, at every control step. The probe flies the loop on flat arrays made once per call, each floating-point operation in the loop's own order (the residual column by column, the gradient's sums from zero, the group's projection before the box, the largest change, the momentum's factor formed as written), behind an environment switch. The interior solution tried first for the gimbals is untouched, and a column whose length is not the target's takes the loop as written. 76 lines of diff, kept in `tests/fixtures/astro/evidence/wl-speed/allocation-probe.diff.txt`.
- **Bit for bit, on two whole flights.** The six-DOF flight hashed at every step (the time, the position, the velocity and the rigid state at each step, then the telemetry and the event log; `sixdof-every-step.test.ts.txt` beside the diff), once with the loop as written and once with the probe's: `falcon9/leo/50`, 86,194 steps, `b83a248c…` both times; `vegac/sso/50`, 75,411 steps, `ba3ca327…` both times.
- **What it is worth.** One flight per run in turn, the base commit's tree first in each cycle, the load under 0.5 before each run, every run exit 0, every flight in orbit with no acceptance failure:

| Six-DOF flight (× that cycle's base: the median, the range) | The head | The fast loop alone | The fast loop with K2 | Against |
|---|---|---|---|---|
| `falcon9/leo/50`, three cycles (base 54.6 to 62.2 s) | ×1.44 (×1.39 to ×1.50) | **×0.93** (×0.89 to ×1.07) | **×0.82** (×0.80 to ×0.91) | ×1.29 |
| `vegac/sso/50`, two cycles (base 40.1 to 40.5 s) | ×1.73 (×1.67 to ×1.79) | ×1.36 (×1.32 to ×1.40) | ×1.12 (×1.10 to ×1.13) | ×1.29 |

  The fast loop alone takes 0.65 of the head's time on `falcon9/leo/50` and 0.79 on `vegac/sso/50`; with K2, 0.58 and 0.65.
- **Read as the heavy job at its limit** (`monte-carlo-falcon9-peg`, Falcon 9's flights, 41.7 minutes at the base, the mark at 54): 38.9 minutes with the fast loop alone (37.1 to 44.5 over the cycles), 34.1 with K2 as well. The other heavy jobs are under the mark at the head's own worst ratio (27.8 minutes × 1.79 = 49.8).
- **Not checked:** the other vehicles' six-DOF flights; whether either flight ever takes the loop with the gimbals' groups (a saturated nozzle), so that path's equality rests on the reading of the code alone; the heavy and fleet suites themselves; the browser (the six-DOF is not in its measure).

**Ruling.** The six-DOF's stop can be lifted without moving any answer: the loop made as the probe makes it brings Falcon 9's six-DOF flight under the base commit's own time. It is a probe and no part of it is code. Making it is a change to a file of the rigid model, which W-L's plan does not name; the plan's fix round, of changes that keep every answer bit for bit, is unspent and fits it; whether W-L makes it is a matter of scope and goes to the owner in the same question. If it is made, it is made by an implementer with a case from a reference author that holds `allocate`'s answers bit for bit on inputs recorded from flights, the gimbals' saturated path among them, and the six-DOF flights' every-step hashes are shown the same before and after.

## Task 3, "Then", item 2, the fix round: the allocation's case (reference author)

*Written by the reference author on 2026-12-11, 04:10 to 04:40 UTC, on `wl-s1` from `claude/s20-wl` at `c2212405`. Nothing under `src/` changed; no existing test, fixture, bound or timeout edited; `npm test`, the heavy and fleet suites, the browser and `tests/validation/*` not run or opened. One command at a time with `--maxWorkers=1`; wall times are not measurements. The reference is the base's own code: every expected value in the fixture was returned by `c2212405`'s functions, none worked out another way.*

**What is recorded, and how.** `tests/fixtures/astro/evidence/wl-speed/allocation-record.test.ts.txt`, copied into `tests/` of the tree and removed after use, wraps the two exports `allocateEngineGimbals` and `allocateRcs` with a vitest module mock that calls the actual functions (`importOriginal`); the runtime's own calls go through it. For a kept call it stores every argument as the call received it (encoded before the call; re-encoded after it, no argument of any kept call was changed by the call) and the whole returned value, or a throw with its name and message. Its three parts: `flight` (one six-DOF flight), `made` (the entries flights seldom reach, run through the base's code), `assemble` (the fixture).

**The flights and the sample's rule.** Flown as the probe flies them, `flyCase(c, 'cubesats', { model: 'sixDof', wind: 'calm', seed: 20260919 })`; every flight reached orbit:

| Flight | Flight time | Gimbal calls (saturated) | Jet calls (saturated) | Calls with no engine / no jet (coasts) |
|---|---|---|---|---|
| `falcon9/leo/50` | 3,251 s | 314,442 (267,058) | 308,358 (258,985) | 223,405 / 225,515 |
| `vegac/sso/50` | 3,151 s | 392,492 (327,509) | 386,948 (349,435) | 312,794 / 312,794 |
| `ariane64/gto/50` | 19,861 s | 639,925 (519,684) | 627,367 (538,491) | 490,643 / 490,643 |

Per flight and function, four samples: the calls with an empty engine or jet set (a coast; nearly all of the "saturated" calls are these, so they are sampled apart); the other calls returning `saturated: true`; the rest; and the first call of every kind. A sample is an even stride over its calls in flight order (the stride doubles whenever more than 256, 128 or 16 are held), so it spans the whole flight: the powered stages, the coasts and, on `ariane64/gto/50`, the burns in orbit to t = 19,806 s. The fixture keeps every k-th of each stride sample, at most 16 (rest), 8 (saturated) and 2 (empty), and the first call of each kind not already kept. A kind is, for the gimbals, the number of engines, how many are live (thrust and throttle above zero), each engine's number of hinge axes, a zero demand, and `saturated` or a throw; for the jets, the number of jets, how many have thrust, a zero demand, `saturated`, and whether `characteristicLength` is 1. Every kind the flights make is in the fixture (falcon9 9, vegac 17, ariane64 13): engine sets of 0, 1, 2, 3, 4, 6 and 10 specs with 0, 1, 5 or 9 live; jet sets of 0, 4 and 12. Recorded entries: gimbals 90 (falcon9 23, vegac 36, ariane64 31), jets 58 (falcon9 20, vegac 18, ariane64 20).

**The made entries** (222 gimbals, 208 jets; each run through the base's code for its `out`):

- *Gimbals:* one two-axis engine (the existing test's spec) about x, y, z, yz, xyz and a skew axis at 0.3, 1.05, 10 and 1,000 times a rough authority (24), and at the travel's edge found by bisection on the base's own `saturated`, the last demand below and the first above, about six axes (12); a roll demand on one on-axis chamber with the centre of gravity on the axis and 1e-17 m, 1e-9 m and 1 mm off it (16); one engine with one axis (14, with its edge) and with none (6); a zero, −0, 5e-324, 1e-300 and 1e300 demand on each axis and on all three, `Number.MAX_VALUE`, NaN and Infinity (10); throttles below `minThrottle`, between, above 1, negative, NaN, a missing `minThrottle`, a short throttle list (7); no engine at all (2); two engines (22: about five axes, the edge, one at zero throttle, one at zero `maxThrust`, both of each, a zero demand); one nozzle reaching its stop beside a free one (7); two crossed one-axis engines and a gimballed and fixed pair (14); five engines, a centre and a one-axis ring (22: sweeps, the edge, one and two out, every engine out, a zero `maxThrust`, zero, 1e300 and 1e-300); nine engines as the octaweb (15: sweeps, the edge about yz and about x, one out, zero); and every first engine set of each size in each flight (51, nine sets: sweeps, the first engine out, zero). 172 return `saturated`, 46 do not, 4 throw (`Invalid thrust allocation input` 3, `Throttle must be finite` 1).
- *Jets:* sets of four (a roll set), eight (a ring), twelve (the existing test's six couples), sixteen (the couples and four more), five unpaired jets and one jet, each about three or four axes at 1e-12 to 1e12 times a rough capacity (the twelve: 13 factors on 4 axes; the others 5 factors on 3 axes; the one, 4 factors), and a zero demand (149 in all); `characteristicLength` 1, 3.7 and 70 (15); the centre of gravity at the jets' plane, 50 m from it and 3 m aside (18); jets with no thrust, a third with none, an empty set (5); −0, 5e-324, 1e-300 and 1e300 demands; a zero, negative or NaN length, a NaN or infinite demand, a zero Isp (10); and every first jet set of each size in each flight (30, five sets). 142 return `saturated`, 60 do not, 6 throw (`Invalid RCS target` 5, `Invalid RCS specification` 1).

**The encoding.** At recording, each number is written as the 16 hex digits of its IEEE-754 bits, checked to come back bit for bit (57.0 million numbers over the three flights, 44,576 in the made part). In the fixture the specs are stored once (`engines`, 148; `jets`, 110) and each entry names them by index; each spec, each entry's other arguments and its result is packed as an index into `shapes` (38 structures, object keys sorted), the base64 of the eight big-endian bytes of each number in order, and its strings and booleans in order. The assemble part checks that every packed value gives back the recorded hex digits; the test checks it again for every one of the fixture's 27,314 numbers, and that −0, the smallest subnormal, the limits and NaN survive the codec. Hex alone made 628 kB; packed, 415,501 bytes.

**The test**, `tests/rigid-actuators-allocation-bits.test.ts`: for each entry it calls the function with fresh copies of the recorded arguments and compares the whole result: every number by its bits, every boolean, string, `undefined`, array length and set of keys; a recorded throw must be a throw with the same name and message. A failure names the entry's index, function, source (flight and time, or the made label), the path and the first differing number in hex. No timeout is set.

**The runs.**

- The new test at the commit: 4 of 4 cases, 578 of 578 entries (gimbals 312: falcon9 23, vegac 36, ariane64 31, made 222; jets 266: falcon9 20, vegac 18, ariane64 20, made 208), in about 1.5 s.
- The recording is of the base and repeatable: `falcon9/leo/50` recorded twice, both samples' files byte for byte the same (sha256 `afea635e…611e`, 314,442 + 308,358 calls each).
- The test bites: flipping the lowest bit of one recorded output number fails the test at that entry and names it, for the gimbals (entry 53, `falcon9/leo/50` at t = 73.1 s, `out.commands[1].deflections[0]`, `bf30f32baba43366` against `…67`) and for the jets (entry 137, `vegac/sso/50` at t = 347.48 s, `out.duties[0]`, `…f865` against `…f864`). Flipping the lowest bit of an input is noticed too: the made entry 152 (one engine, a demand of 0.3 about y; its demand's x from 0 to 5e-324) fails at `out.residualMomentBody.x` (0 against 5e-324), and the recorded entry 53 (its demand's x) fails at `out.residualMomentBody.x` (`bee53867aac80000` against `bee53867aaca0000`). The fixture was restored and checked by its sha256.
- At the commit: `npm run typecheck` exit 0; `npx vitest run tests/rigid-actuators-control-aero.test.ts tests/repo-hygiene.test.ts tests/architecture.test.ts` 39 of 39 (23, 9, 7), with the new file 43 of 43; `node --test tests/verification/*.test.mjs` 127 of 127.
- The change map selects the new test for a change to `src/physics/rigid/actuators.ts`: the rule `physics-shared` (`src/physics/**`) selects every unit file (426, this one among them); nothing changed there.

**What is not covered.** Three flights of the fleet, in calm air with one seed; no other vehicle's engine layout is recorded. In flight no demand is ever exactly zero, every jet set with jets has every jet's thrust, and no call of Falcon 9's first stage with its nine engines live, nor of Ariane 64's with five, returns `saturated`: those paths are reached only by the made entries (the nine and five engine sets, the edges), so whether the gimbals' grouped path is taken on a recorded flight input is still not shown. Throws are recorded only for made inputs; no flight call throws. `characteristicLength` in flight is never 1. The authority and capacity used to scale the made demands are rough figures, only to spread them; the edges are exact by bisection on the base's answer. The case says nothing about the time a call takes, and the six-DOF flights' every-step hashes before and after the change remain the implementer's to show.

### The allocation's case: hand-off (the orchestrating session, 2026-12-11)

**The owner's answer** (2026-12-11, one message for both questions of the speed stop: "ข้อ 1 เลือก ก. ข้อ 2 เลือก ก. ครับ"; `docs/DECISIONS.md`, "Decided 2026-12-11"): K2 is made in the code, and W-L makes the allocation's loop faster with every answer the same bit for bit. The second is made first, since it moves no answer; K2 follows as a group of its own.

On `wl-s1` the reference author's commit is `b4d13f98` (large tier): the case, its fixture and the recorder; nothing under `src/`. Checked by the orchestrating session:

1. **The case passes at its commit,** 4 of 4, 578 entries, in the orchestrating session's own run. The test was read line by line: every number is compared by the 16 hex digits of its bits, a zero's sign included; keys, lengths, strings and booleans exactly; a recorded throw by its name and message.
2. **The entries reach every path of the allocation.** An instrumented scratch copy of `actuators.ts` (counters only, not committed) under the case: of the 308 gimbal calls that reach `allocate`, the interior solution is returned 192 times, refused by the box 49 times, by a group twice, and not formed for loss of rank 51 times, with no, one, two and three rows of authority (61, 14, 109, 110); the loop is entered 102 times for gimbals (groups of none, one and two axes, each both projected and not, thousands of iterations of each) and 250 times for jets; it settles in one iteration, two, 3 to 16, 17 to 100 and 101 to 255 (67, 69, 52, 33, 23 calls) and reaches its cap of 256 in 108; 24 calls have no authority at all and 22 no actuator. Thirteen shapes of gimbal set (up to ten engines) and seven of jet set (up to sixteen). So the gimbals' saturated path, which the reference author found no flight to reach, is held by 102 made entries.
3. **The case bites.** On the probe's loop (the evidence diff, behind its switch) it passes 578 of 578. Three deliberate breaks of that loop, each restored: one gradient sum over the rows in the other order, 61 entries differ (6 gimbals, 55 jets); the two-axis group's length as a square root of the sum of squares, 35 (gimbals); the momentum's factor multiplied before it is divided, 94 (9 and 85).
4. **One grep of the reference author's printed parts of the functions' bodies,** which its brief asked it not to read; it says so itself. Every expected number in the fixture is recorded by running the base's code and none is reasoned, so nothing in the case can lean on what was seen. Noted, not a defect.
5. **Not covered, as the reference author lists:** only three flights, calm air, one seed. The implementer shows five six-DOF flights' every-step hashes the same before and after.

**The case is accepted as the check commit of the fix round.** The implementer is seated on it (large tier): `src/physics/rigid/actuators.ts` only.

## Task 3, "Then", item 2, the fix round: the allocation, bit for bit (implementer)

*Written by the implementer on 2026-12-11, 04:35 to 05:20 UTC, on `wl-s1` at `9c281c10` (the case's commit `b4d13f98` under it). One file of `src/` changed, `src/physics/rigid/actuators.ts` (54 lines in, 13 out); nothing under `tests/` edited; `npm test`, the heavy and fleet suites, `tests/monte-carlo.test.ts`, `tests/rigid-sensitivity.test.ts`, the browser and `tests/validation/*` not run or opened. One command at a time with `--maxWorkers=1`, except one run of the case (about 2 s) during the base's first flight; wall times are not measurements.*

**The loop as it was, and as it is.** `allocate`'s projected-gradient loop made, at each of up to 256 iterations, a copy of the target, a `forEach` closure per column, a fresh `next` by `map` with a `reduce` per column, an array per group for `Math.hypot(...)`, a `forEach` for the box, an array of changes spread into `Math.max`, a fresh `extrapolated` by `map`, and a `forEach` to copy `next` into `x`. It now makes, once per call: the columns copied into one `Float64Array` (a column per stride of the longest of the target and the columns, with each column's own length kept), the residual, `next` and `extrapolated` as `Float64Array`s; `x` is still the plain array `columns.map(() => 0)` that is returned. Operation by operation, in the order as written before:

- *The Lipschitz sum:* per column a sum from zero of `value * value` over its rows in order, added in column order to a sum from zero (the two `reduce`s, as loops).
- *The residual:* the target's rows copied, rows past the target set to NaN (as `undefined - …` made them; no caller has such a row), then column by column, row by row, `residual[row] -= column[row] * extrapolated[axis]`.
- *The gradient:* per column, `sum = sum + column[row] * residual[row]` from zero over its rows in order, then `next = extrapolated + step * sum`.
- *The group's projection, before the box:* `Math.hypot` with the same arguments in the same order (two, one or none written out; any other length spread as before), each axis divided by the length when it is above 1.
- *The box and the largest change:* `clamp(next, lo, 1)` stored, then `change = Math.max(change, Math.abs(value - x))` from 0 in axis order (`Math.max(0, …)` spread is the same fold, NaN included).
- *The momentum:* `nextAcceleration` as written; `(acceleration - 1) / nextAcceleration` formed once (the double the expression formed for every axis), then `extrapolated = value + momentum * (value - x)` and `x = value`, axis by axis.
- *The stop:* `change < 1e-11` after `acceleration` is moved on, as before.

**What was taken from the probe, and what was not.** Taken: the flat column copy and the `Float64Array` scratch storage (measured on their own, below), the two-, one-argument `Math.hypot` calls, the momentum formed once, the running maximum. Not taken: the environment switch and the old loop beside it; the probe's refusal of a column whose length is not the target's (here the loop takes every shape, the stride and each column's length handling it); its rebuilt `Array.from` result (the returned `x` is the plain array made at the top, as before); its `for … of` over the groups.

**A in two steps, each measured on `falcon9/leo/50` (single runs).** Base 111.7 s (a second run; the first, 104.0 s, had the case's 2 s run beside it). A first with plain arrays (`x.slice()`, a pushed residual) and the columns read in place: 76.7 s, the five flights' hashes the same as the base's (the table's pairs, `treeA-*.json`). Then the columns copied flat and the scratch in `Float64Array`: 62.2 s, the hash the same; kept as A. The final tree: 61.0 s.

**B, each part on its own.** A CPU profile of the A tree (`falcon9/leo/50` to 600 s, 45,879 ticks): `allocate`'s own time 11.7 % (its loop's arithmetic); its lines before the loop (the interior solution and the Lipschitz sum) about 192 ticks, 0.4 %; `allocateEngineGimbals`' own lines about 400 ticks, 0.9 %, its vec3 calls included; `allocateRcs`' column closure 0.7 % inclusive.

| Part of B | Made | Case | `falcon9/leo/50` | Kept |
|---|---|---|---|---|
| `allocateRcs`' columns without `rcsWrench([spec], [1], …)` (a function with its checks in their order, `0 + value` for the zero wrench's sum) | yes | 4 of 4 | 62.05 s against 62.16 s, the hash the same (0.2 %) | dropped |
| the interior solution's arrays in `allocate` | no | | at most 0.4 % by the profile | dropped |
| what `allocateEngineGimbals` and `engineWrench` build | no | | under 0.9 % by the profile | dropped |

So no part of B is in the commit; every throw, its message, its order and every returned shape is as at the base.

**The case:** 4 of 4, 578 of 578 entries (gimbals 312, jets 266), after A as first written, after the flat copy, after the RCS columns and at the final tree.

**The flights, hashed at every step** (`sixdof-every-step.test.ts.txt` copied in as `tests/wl-speed-sixdof.test.ts` and removed after; the JSON in the scratch `s1/hash/`):

| Flight | Base (`9c281c10`) | Tree | Steps | End time (s) | Status | Single run, base → tree |
|---|---|---|---|---|---|---|
| `falcon9/leo/50` | `b83a248c24f592aa…` | `b83a248c24f592aa…` | 86,194 | 3251.3597495800373 | orbit | 111.7 → 61.0 s |
| `vegac/sso/50` | `ba3ca3275415f63f…` | `ba3ca3275415f63f…` | 75,411 | 3150.9703512945653 | orbit | 80.2 → 57.7 s |
| `ariane64/gto/50` | `8e1ba1bccfc0e454…` | `8e1ba1bccfc0e454…` | 138,099 | 19861.18543328846 | orbit | 181.0 → 117.5 s |
| `falconheavy/leo/50`, to 400 s | `ea4b70f37a55829d…` | `ea4b70f37a55829d…` | 41,002 | 400.0082476792347 | ascent | 74.8 → 49.6 s |
| `soyuz21b/leo/50`, to 400 s | `fb33e04e4a620459…` | `fb33e04e4a620459…` | 41,001 | 400.00999999975767 | ascent | 53.1 → 46.5 s |

Every pair has the same full hash, step count, end time (to the last digit), status and event count (23, 26, 33, 14, 18). The falcon9 and vegac hashes are the probe's.

**The runs at the final tree.**

- The 14 files of the brief: 200 cases, 199 pass, 1 fails: `rigid-runtime`'s "reports the initial physical force acceleration, including rotated propulsion and aerodynamic drag", in the known-failing file with the same first error line; no other case of these files is in that file, and none other fails.
- `npm run typecheck` exit 0; `tests/architecture.test.ts` and `tests/repo-hygiene.test.ts` 16 of 16; `node --test tests/verification/*.test.mjs` 127 of 127.
- `npm run build` exit 0; `node scripts/bundle-budget.mjs` red as at the base: `precache code` 11,354.7 kB, 42.7 kB over its ceiling (the base, built the same hour: 11,354.2 kB, 42.2 kB over); `other chunks` +40.2 kB (base +39.6), `ru-*` +0.7 and `th-*` +1.3 as at the base; the initial load 3,936.2 kB raw (base 3,935.6).

**The deliberate breaks,** each made in the final file, the case run, the file restored and `cmp` equal to the final file: (1) the gradient's sum over the rows in the other order: 61 entries fail (6 gimbals, 55 jets); (2) the two-axis group's length as `Math.sqrt` of the sum of squares: 35 (gimbals); (3) the momentum's factor multiplied before it is divided (`(acceleration - 1) * (value - x) / nextAcceleration`): 94 (9 gimbals, 85 jets). The same counts as on the probe.

**Stops:** none.

**Not run and not checked:** the fleet, heavy, Monte Carlo and sensitivity suites and the browser; any six-DOF flight but the five; times other than single runs on a shared machine (the orchestrating session times the result). The NaN rows past the target and the `Math.hypot(...)` of a group of three or more are reached by no caller and by no entry of the case; they follow the old code by reading. A NaN's payload may differ between a `Float64Array` and a plain array; no entry of the case returns a NaN.

### The allocation, bit for bit: hand-off (the orchestrating session, 2026-12-11)

On `wl-s1` the implementer's commit is `d73edb77` (large tier): `src/physics/rigid/actuators.ts` alone (+54 −13), its section above and the fragment's line. Checked by the orchestrating session:

1. **The diff, read line by line against the loop it replaces.** The Lipschitz sum is formed column by column from zero and added in the columns' order; the columns are copied once into one flat array; at each iteration the residual is the target less each column's share, column by column; each gradient sum starts from zero and runs over the rows in order; a group's length is `Math.hypot` of the same arguments (by the group's size, with the forms for none and for three or more kept) and the projection comes before the box; the largest change is carried by `Math.max`, so a NaN would still carry; the momentum's factor is formed once, as written; each value's extrapolation is taken before its `x` is overwritten. `x` is the plain array made at the top of the function and is what is returned. The interior solution and every other function of the file are untouched.
2. **The case at the commit,** in the orchestrating session's own tree: 4 of 4 (578 entries). With `rigid-actuators-control-aero` and `rigid-runtime` beside it: 50 cases pass and one fails, `rigid-runtime`'s "reports the initial physical force acceleration", which is on the list. `npm run typecheck` clean.
3. **Whole flights, hashed at every step.** The implementer's ten files, read: the five pairs are the same in hash, step count, end time, status and events (`falcon9/leo/50`, `vegac/sso/50`, `ariane64/gto/50` to their ends; `falconheavy/leo/50` and `soyuz21b/leo/50` to T+400 s). The orchestrating session's own runs at the commit: `falcon9/leo/50`, 86,194 steps, `b83a248c…`; `vegac/sso/50`, 75,411 steps, `ba3ca327…`: the base's, and the hashes of the probe's own runs.
4. **The time, in cycles** (one flight per run in turn, the base commit's tree first in each cycle, the load under 0.5 before each run, every run exit 0, every flight in orbit with no acceptance failure, the commit's end times the head's to the last digit):

| Six-DOF flight (× that cycle's base: the median, the range) | The head before (`9c281c10`) | The commit (`d73edb77`) | Commit / head | Against |
|---|---|---|---|---|
| `falcon9/leo/50`, three cycles (base 64.1 to 67.0 s) | ×1.43 (×1.33 to ×1.43) | **×0.85** (×0.84 to ×0.89) | 0.62 (0.59 to 0.64) | ×1.29 |
| `vegac/sso/50`, two cycles (base 45.2 and 48.0 s) | ×1.53 (×1.51 to ×1.55) | **×1.21 (×1.18 to ×1.24)** | 0.79 (0.78 to 0.80) | ×1.29 |

5. **Read as the heavy job at its limit** (`monte-carlo-falcon9-peg`, 41.7 minutes at the base, the mark at 54): **35.6 minutes** (35.0 to 37.0 over the cycles), before K2. The six-DOF's stop of the second menu's ruling 6 is lifted with no answer moved.
6. **B is dropped whole, and that stands:** the one part made (the jets' columns without `rcsWrench`) gained 0.2 % against the brief's 2 %, and the others are under one per cent of the profile. So no throw, message, order of refusal or returned shape can have changed, and none did in the case's ten recorded throws.
7. **The implementer's two concerns, read.** A row past the target and a group of three axes or more are reached by no caller: the jets' columns have six rows against six targets, the gimbals' three against three, and an engine has "zero, one or two" hinge axes by its type's own words. Both are kept as the old code had them (a row past the target is NaN from its first subtraction either way; the general form of `Math.hypot` is kept). A NaN's payload enters no arithmetic.
8. **The size:** `precache code` 42.7 kB over its ceiling at the commit against 42.2 kB at its base built the same hour, +0.5 kB.

**The allocation is accepted.** The hand-off run is CI's on the head this is pushed with. Expected: the lists of the run on `c2212405`, with the new file's four cases passing; time-outs of the slow list may come or go, and with the six-DOF faster some may go for good.

Carried forward:
- **For Task 3's reviewer:** points 2 and 7 of the case's hand-off and of this one (no flight reaches the gimbals' saturated path, which rests on 102 made entries; the reference author saw parts of the functions' bodies).
- **For the D-38 table:** point 8.
- **For Task 4:** nothing; no value moved.

**The run before this one, for the record:** CI's run [48702978093](https://github.com/ROYIN001/Orbitlab/actions/runs/48702978093) on `c2212405` (the probe's section and evidence; no source file changed). `typecheck` green; `build` red at the budget step only (42.2 kB over, as before). All three shards finished: 425 files, 46 fail; 11,393 cases, 122 fail (35, 58 and 29): the lists of the runs before it. In shard 1 `lesson-packs`' circles time-out of the slow list is back, and `design-ratings`' one case names another rating in its message (`soyuz21a`'s low-orbit payload after 8.5 s, where the two runs before named `ariane64`'s after 53 s): its search stops at a wall-clock budget, so which rating is first left unrated moves with the runner's speed. It is the same slow-list case, not a new assertion.

## Task 3, "Then", item 2, the options chosen: their cases (reference author)

*Written by the reference author on 2026-12-11, 05:40 to 06:05 UTC, on `wl-s2` from `claude/s20-wl` at `234de8ee`. Nothing under `src/` changed; no existing test, fixture, bound or timeout edited; `npm test`, the heavy and fleet suites, the browser and `tests/validation/*` not run or opened. One command at a time with `--maxWorkers=1`; wall times are not measurements. Every bound is from the prediction tree (`c2212405` with the measuring switch, `WL_OPT`), by scratch tests added there and removed after (kept as `s2/ref/*.test.ts.txt` in the session's scratch, not committed); none of the switch's code is in the cases.*

**The interface** (none of it exists at the base; typed by casts in one place at the top of the file, which the implementer leaves as they are): `new Simulation(cfg, { ..., apexEveryStep: true })`, the apex asked at every step as before K2, default false; `sim.burns.apexAsks`, how many times `apexOf` has asked the field; `new Simulation(cfg, { ..., airEachStage: true })`, NRLMSISE-00 asked at every stage of every step, the vehicle's and its debris's, in both flight models, default false; `J2CoastOptions.forecast?: boolean`, 30 s when no `stepS` is given (the given one otherwise), lengthened at each step's start by max(1, (|r| / (R + 200 km))^1.5), at most 600 s; without it, as today.

**The cases**, `tests/astro-wl-numerics.test.ts`, 21 cases, each with its own timeout (120 s at most); fleet rows built as `tests/astro-wl-steps.test.ts` builds them, flown as `flyCase` flies them:

- **N1, the apex asked when it can matter (Q)**: `ariane64/gto/50`, `soyuz21b/gto/50`, `protonm/gto/50` and lesson A1 (`ipst-a-kepler3`, its worked solution to the lesson's end), each flown to the end with and without `apexEveryStep`. The flight bit for bit (the step count, the end time, position, velocity and mass, every event's key and time). The count, read per step from `apexAsks`: with `apexEveryStep` the steps that ask are one run, one ask each, and the asks are the run's length; without it, at least one ask and at most a third as many, the first at the run's first step and every one inside it.
- **N2, the forecast rule (S30, Sa), at the functions**, on seven states at a flight's Earth (`flightEarth` of 2026-09-15 12:00 UTC on `FLIGHT_DATA`, t0 = 0, as `tests/rigid-orbit-prediction.test.ts` makes its own): circles at 200 and 500 km (51.6°), a Sun-synchronous circle at 600 km (97.8°), a 250 × 35,786 km transfer from its perigee and from its apogee (28°), a circle at 20,000 km (55°), and a suborbital arc from 100 km at 2.5 km/s across and 1 km/s up. *The accuracy*, `{ forecast: true }` against `{ stepS: 1 }`: `propagateCoast`'s end position after 600 s, one revolution and (the transfers) half of one; `nextApsis`'s radius and time of each kind; `physicalApsides`' two radii and times; `shootApsisVelocity`'s speed from the 200 km circle to an apex at 500 km (tolerance 1 mm). The arc gives null both ways for the coasts, the periapsis and the physical apsides (its apex at 118 s is found both ways). *The gain*: the field's evaluations counted by a wrapper of the flight's Earth, `propagateCoast` over one revolution and `physicalApsides`, with the forecast against the default. *The default*: on three states, no `stepS` and `{ forecast: false }` equal `{ stepS: 10 }` bit for bit for the four functions; a `stepS` of 5, 20 and 60 s at 20,000 km (where the factor would be 7.6) is taken as given, read from the times at which the field is asked (each step's four RK4 stages from t0, for each function).
- **N3, the air held over a step (Da1, Va1)**: `protonm/gto/50`, `electron/leo/50`, `soyuz21b/leo/50`, `pslvxl/sso/50`, each flown to the end with and without `airEachStage`: the status, the event keys, the end time and the osculating apsides within one bound per figure for every row, and the end position and velocity within the end time's bound times the end speed (and 6 m) and times the field's pull (and 0.01 m/s); every debris piece's id, name, outcome and state the same both ways, each impact point within a bound along the ground (a great circle on the equatorial radius) and each impact time. *Live*: at least one row's end positions more than 1e-6 m apart. *The sub-stepped step*: `falcon9/leo/50` with `pointMassSubsteps: 8` to T+500 s (its SECO is at 510.8 s; 100 or more steps above 86 km), the vehicle's time, position, velocity and mass the same bit for bit at every step with and without `airEachStage` (the vehicle only: whether a debris piece's own steps hold the air in such a flight is not asked). *The six-DOF*: `falcon9/leo/50` (`{ model: 'sixDof', wind: 'calm', seed: 20260919 }`) to the first step at or after T+250 s, both ways: the same time and status, the position within a bound, and not equal.

**The bounds** (N1 and N2: each about three times the prediction tree's figure, never under 1 mm or 1e-6 s; N3: one bound per figure for every row, from the fleet's largest figure times three, rounded up, after the orchestrating session's fix round; the figure is beside each bound in the file):

| Case | What | Measured | Bound | Ratio |
|---|---|---|---|---|
| N1 | the four flights, `WL_OPT=K2` against `G,S30,Sa,Da1,Va1` | equal bit for bit (end state, mass, steps, events, debris) | equal | — |
| N1 | asks with / without (ariane64, soyuz21b, protonm, A1) | 81/10, 31/7, 39/8, 61/8; one run each | run; ≤ 1/3 | — |
| N2 | coast 600 s: 200, 500, 600 km, transfer at perigee, at apogee, 20,000 km (m) | 0.0602, 0.0576, 0.0579, 0.1224, 0.00113, 0.0252 | 0.18, 0.18, 0.18, 0.37, 0.0034, 0.076 | 3.0 |
| N2 | coast one revolution, same order (m) | 1.832, 1.897, 1.921, 271.9, 8.838, 7.256 | 5.5, 5.7, 5.8, 820, 27, 22 | 3.0 |
| N2 | coast half a revolution, the transfer at perigee, at apogee (m) | 34.99, 0.701 | 105, 2.1 | 3.0 |
| N2 | `nextApsis` apoapsis radius (m) / time (s), same order, then the arc | 0.0656, 0.0678, 0.380, 23.79, 0.589, 0.2595, 0.0072 / 2.28e-4, 1.66e-4, 6.05e-3, 0.01344, 2.18e-4, 0.01195, 1.19e-6 | 0.2, 0.21, 1.14, 72, 1.8, 0.78, 0.022 / 7e-4, 5e-4, 0.019, 0.041, 6.6e-4, 0.036, 1.4e-5 | 3.0; the arc's time 12 (below) |
| N2 | `nextApsis` periapsis radius (m) / time (s), the six orbits | 0.361, 0.375, 0.284, 0.103, 0.640, 1.438 / 5.28e-3, 5.73e-3, 0.0328, 0.0269, 1.02e-4, 1.411 | 1.1, 1.13, 0.85, 0.31, 1.92, 4.4 / 0.016, 0.018, 0.1, 0.081, 3.1e-4, 4.3 | 3.0 |
| N2 | `physicalApsides` lowest, highest radius (m); their times (s) | as the apsides where an apsis is not the start; 0 where it is (the circles' and transfers' start); SSO 0.318, 0.0685; 0.0273, 2.46e-4 | 3 × measured; 1 mm and 1e-6 s where 0 | 3.0 |
| N2 | shot speed, 200 → 500 km (m/s) | 1.08e-4 | 3.3e-4 | 3.1 |
| N2 | evaluations, forecast / default: 500 km coast, physical apsides; transfer coast, physical apsides | 0.313, 0.345; 0.055, 0.063 | ≤ 0.40; ≤ 0.15 | — |
| N3 | end apsides, perigee and apogee (m): protonm, electron, soyuz21b, pslvxl | 7.37e-3 / 1.94; 0.519 / 0.237; 4.34e-3 / 0.2175; 0.798 / 0.0110; the fleet's largest 1.94 (Va1) | 6, every row | 3.1 on the fleet's largest |
| N3 | end time (s) | 1.66e-3, 0.0272, 1.40e-4, 2.86e-4; the fleet's largest 0.075 (Va1; 0.061 under K2) | 0.25, every row | 3.3 |
| N3 | end position (m) / velocity (m/s) | 7.008, 200.1, 0.669, 0.852 / 2.66e-4, 0.2215, 7.19e-4, 7.27e-4 | 0.25 s × the end speed + 6 m / 0.25 s × μ/r² + 0.01 m/s | follows the end time |
| N3 | largest impact point apart (m) | 64.9, 3.46, 93.2 (Blok I), 29.0; the fleet's largest 0.29 km (`angaraa5/leo/25`'s URM-2, Da1) | 1,000, every piece | 3.4 |
| N3 | largest impact time apart (s) | 1.43e-5, 2.28e-7, 0, 4.89e-5; the fleet's largest 0.5 (a `vegac/sso/50` fairing, K2 against the head: one 0.5 s debris sub-step below 60 km) | 1.5, every piece | 3.0 |
| N3 | six-DOF position at T+250 s (m) | 1.35e-3 (26,001 steps, 250.0093 s both ways) | 0.01, and > 0 | 7.4 (three times, rounded up) |

The suborbital arc's apex time is bounded at 1.4e-5 s, not 3.6e-6 s: the apsis is bisected to the default `timeToleranceS` (1e-5 s), so two calls that differ only in their step land up to that far apart; at the base (the forecast ignored, a 10 s step against 1 s) it came out 4.8e-6 s apart, over three times the tree's 1.19e-6 s. Electron's end positions are 200 m apart because its end is 0.027 s apart (its last event), not because its orbit moved: its apsides move by 0.52 and 0.24 m; so N3 bounds the end position and velocity through the end time's bound. **`angaraa5/leo/25` is left out of N3** (the fix round): its default guidance is to be adjusted once after the speed work (`docs/DECISIONS.md`, "Decided 2026-12-10 (the S20 track: W-L after its last group; chat)", second row), so a bound on today's flight of its most sensitive piece would hold a flight that will no longer exist. Measured there: the end 1.72 m, 1.9e-3 m/s and 2.2e-4 s apart, the apsides 0.018 and 0.004 m, and its URM-2's impact point **284 m**, the largest impact-point change measured on any row; that figure stands in these tables only. `soyuz21b/leo/50` takes its place, measured the same way. Every figure is inside the second menu's (K2's largest end apsis 1.58 m and Va1's 1.94 m on `protonm/gto/50`; Da1's largest impact point 0.28 km on `angaraa5/leo/25`'s URM-2); no status, event key set or debris outcome changes, so no stop.

**Q under K2: exact.** In the prediction tree the four flights are the same bit for bit with Q and without it under the rest of K2 (`WL_OPT=K2` against `WL_OPT=G,S30,Sa,Da1,Va1`): the step count (7,118, 5,451, 9,845, 3,776), the end state, the mass, every event's key and time and every debris piece. Without Q the asks are one run of steps (`ariane64/gto/50` steps 7,032 to 7,112), one each; with it, 10, 7, 8 and 8 asks inside that run, the first at its first step. So N1 asserts equality, as the brief allows.

**The cases bite on the options, in the prediction tree.** N2's ten cases were run there through a shim that maps `forecast: true` to the switch's `forecastEarth(earth)`: all pass under `WL_OPT=S30,Sa`; under `S30` alone the gain fails on the transfer (0.334 and 0.338 against 0.15); under `Sa` alone it fails at 500 km (0.937, 0.941 against 0.40) and on the transfer (0.166, 0.172); under `S60,Sa` the accuracy fails on six of the seven states (a 600 s coast at 200 km 0.99 m against 0.18). N1's and N3's flights were flown there by the same configurations and loop as the file's.

**At the base** (`234de8ee`, the interface absent): 21 cases, 14 pass and 7 fail, in 84.6 s (97.1 s after the fix round, with `soyuz21b/leo/50` in place of `angaraa5/leo/25`; the same 7 failures). Failing, each for the missing interface only: N1's four rows, at their counts alone (`apexAsks` undefined: "a number", "steps that ask", "one ask per step", "the asks are the run's steps", "at least one", "a third"; their flights are equal and pass, as the hard assertions come first); N2's gain (the forecast ignored: 2,272 of 2,272 evaluations); N3's "live" (0 m apart on every row); the six-DOF's "not equal" (0 m; its bound passes). Passing: N2's seven accuracy cases and the shot (at the base the "forecast" is the 10 s default, inside every bound), N2's default; N3's four rows (the two flights equal); the sub-stepped flight. The file's time at the base: 84.6 s, of which the six-DOF pair 33.3 s and N1's four rows 19.4 s; with K2 the rows' flights fall to about half and the file is expected near 60 s, the six-DOF pair its largest part.

**The runs at the commit:** `npm run typecheck` exit 0; `npx vitest run tests/astro-wl-steps.test.ts tests/astro-wl-coast.test.ts tests/repo-hygiene.test.ts tests/architecture.test.ts --maxWorkers=1` 4 files, 30 of 30; `node --test tests/verification/*.test.mjs` 127 of 127. The change map selects the file for a change under `src/physics/` (rule `physics-shared`, every unit file: 427, this one among them, for `orbit-prediction.ts`, `burns.ts`, `simulation.ts` and `debris.ts` each) and for a change to the file itself (rule `astro`, `tests/astro-wl-*.test.ts`).

**What is not held by a case.** G (exact by construction). Which sites take the forecast rule: the case holds the functions' option, not that the planner, the guidance predictors, the lesson and Monte Carlo measures, the rendezvous plan and Apollo's targeting ask it, nor that the flown coasts (the vehicle's free coast, a debris piece's orbital coast, the six-DOF's held coast) do not: those are the implementer's to show by grep and the probe's comparison of the 27 rows, the lessons and Apollo 11. `shootAltitude` (one shot of the two is held). A step longer than 60 s given with `forecast: true` (the interface does not say whether it is refused). Whether a debris piece's steps hold the air in a sub-stepped flight. Apollo 11 and the six-DOF's debris; the six-DOF only to T+250 s. Nothing was dropped for time: the optional `protonm/gto/50` and lesson A1 (N1) and `pslvxl/sso/50` (N3) are in. `angaraa5/leo/25` was taken out of N3 for the guidance change ahead, not for time.

### The options chosen: before any code, and the cases' hand-off (the orchestrating session, 2026-12-11)

K2 follows the allocation as a group of its own. Before any seat was given it, the orchestrating session measured what it meets in the code as it stands, on the measuring switch (`tests/fixtures/astro/evidence/wl-speed/options-switch.diff.txt`); nothing below is a change to the code.

1. **Which committed cases K2 touches.** In the switch's tree, 25 test files (the seventeen `astro-wl-*` files, `rigid-orbit-planning`, `rigid-orbit-prediction`, `rigid-replay-arc`, `target-plane`, the `debris*` files, `quickstart`; 144 cases) with nothing on and with K2: **one case changes**, `tests/astro-wl-steps.test.ts`'s "the sub-step count", by two of its soft bounds: k = 8 against k = 64 at T+500 s comes to 2.005 mm on the step-halving case's Falcon 9 and 2.720 mm on `ariane64/gto/50`, against 2 mm. It is Va1 alone; Da1 and G, Q, S30, Sa change nothing in that case:

| The point mass at T+500 s (m) | k = 8 against k = 64, nothing on | with Va1 | k = 1 against k = 64, nothing on | with Va1 | The case's bounds |
|---|---|---|---|---|---|
| the step-halving case's Falcon 9 | 6.0e-5 | 2.005e-3 | 2.5e-3 | 0.0199 | 2e-3; 0.05 |
| `ariane64/gto/50` | 2.9e-5 | 2.720e-3 | 1.9e-3 | 0.0227 | 2e-3; 0.05 |
| `vegac/sso/50` | 9.3e-5 | 1.74e-3 | 4.4e-4 | 0.0153 | 2e-3; 0.05 |

   The air held over a step is a first-order hold. Held in each sub-step, as the switch holds it, a sub-stepped flight converges at first order and passes the case's bound; held over the undivided step only, the sub-stepped flights are as today and the flight as flown (one sub-step) stands 15 to 23 mm from the fine one, inside the case's 50 mm. **Ruling: the hold is the undivided step's.** A step flown in sub-steps asks the air at each stage as today. No bound is touched, and the flights are the measured K2's, since every flight is flown undivided. **What the held air costs, said plainly:** the ascent's own integration error at T+500 s goes from about 2 mm to about 20 mm. It is the same effect as the 1.9 m at the end of a transfer and Apollo 11's entry interface 0.129 s later, which the owner had with the question.
2. **The forecast rule is the forecast sites' only.** In the switch, S30 and Sa act where a site's Earth is a forecast's (21 calls in eight files); the functions' own default stayed 10 s for the flown coasts (the vehicle's free coast, a debris piece's orbital coast, the six-DOF's held coast), for every test and for the probe's own measure. So in the code the rule is asked for by name at those sites and the functions' default stays. Apollo 11's targeting is not such a site under K2: the switch hands it the flight's own Earth unless a lower field is on, which is why S30 and Sa left Apollo to the bit.
3. **G writes no new number.** `tests/astro-wl-constants.test.ts` fails in the switch's tree with nothing on, because the switch writes the equatorial radius as a literal; the code takes it from the constant that exists.
4. **The prediction.** The switch applied to the head's source (`c2212405`; the allocation since then moves no bit): with nothing on, the head's probe in every value (27 of 27 hashes, 3,408 of 3,408 values); with K2, the gate's 21 rows the same, no row's status, verdict or event set changed, the largest end-apsis change +1.6 m (`protonm/gto/50`, apogee). That probe is kept as `tests/fixtures/astro/evidence/wl-speed/probe-K2-predicted.json`. The six-DOF under K2, hashed at every step: `falcon9/leo/50`, 86,194 steps, ends at 3,251.3596 s in orbit, `e542a09c…`; `vegac/sso/50`, 75,411 steps, ends at 3,150.9702 s in orbit, `ef7a0a67…`. **The implementer's flights are to equal these in every value**, or each difference is explained and inside the plan's band.
5. **Not made, and not chosen:** a hold of first order (the density's slope with height taken from the last two step starts) would give the accuracy back at the same one ask a step. It is another option than the one measured and put to the owner, so it is named here and left.

**The cases.** On `wl-s2` the reference author's commits are `291a7be1` and `ce77db34` (large tier): `tests/astro-wl-numerics.test.ts`, 21 cases against four names that do not exist yet (`apexEveryStep` and `airEachStage` as options of a flight, `sim.burns.apexAsks`, `forecast` as an option of the orbit-prediction functions), so that the old paths stay reachable and each option is held by a comparison with what it replaces, not by a pinned figure. Checked by the orchestrating session:

1. **Read whole.** N1 flies three transfers and lesson A1 with and without `apexEveryStep`: the flights equal bit for bit, the asks one run of steps with the option and at most a third without. N2 holds the forecast rule at the functions on seven states against a step of 1 s, counts the field's evaluations through an Earth that counts them (at most 40 % of the default's over a revolution at 500 km, 15 % over a transfer's), and holds that without `forecast` a call is today's to the bit. N3 flies four rows with and without `airEachStage` (the vehicle's end, every debris piece's outcome, impact point and time), a sub-stepped flight bit for bit both ways (ruling 1), and one six-DOF flight to T+250 s.
2. **At the base, in the orchestrating session's own run:** 21 cases, 14 pass, 7 fail, each failure from the missing interface alone (the four N1 counts, N2's gain, N3's two "live" assertions); the bounds and the equalities pass, as they must where the options are ignored.
3. **One fix round, asked by the orchestrating session.** N3 first bounded each row at three times that row's own figure (a perigee within 22 mm, an impact time within a microsecond), and flew `angaraa5/leo/25`. Such bounds break on any later change to a vehicle's flight with nothing wrong in the held air, and Angara-A5's default guidance is to be adjusted after the speed work (the owner's answer of 2026-12-10). `ce77db34`: one bound per figure for every row, from the fleet's largest measured figure times three, rounded up (an end apsis within 6 m, the end time within 0.25 s, an impact point within 1 km, an impact time within 1.5 s, the six-DOF's position at T+250 s within 1 cm); `soyuz21b/leo/50` in Angara-A5's place. The largest impact-point change measured, the URM-2's 284 m, is therefore held by no case and stands in the tables.
4. **Q is exact under the rest of K2 on the four flights** (the reference author's measurement in the prediction tree: K2 against K2 without Q, bit for bit, debris included), so N1 asserts equality. It remains exact by measurement, not by construction: a later change to one of those flights can break N1 with nothing wrong in Q. For the reviewer.
5. **Not held by a case:** G (exact by construction); which sites ask the forecast rule (the probe's prediction is that check); `shootAltitude`; Apollo 11; the debris in a sub-stepped flight.
6. **The file's time:** 97 s at the base on this machine, about a minute expected after K2 (the six-DOF pair is a third of it).

**The cases are accepted as the check commits of K2.** The implementer is seated on them (large tier), in two commits: G and Q first, where no value of the probe may move; then the forecast rule and the held air, where the probe and the six-DOF hashes are to equal the prediction.

## Task 3, "Then", item 2, the options chosen: made in the code (implementer)

*Written by the implementer on 2026-12-11, 06:05 to 06:50 UTC, on `wl-s2` at `3ed71205` (the cases' commits `291a7be1` and `ce77db34` under it). Two commits: `bb2d70be` (G and Q) and the commit carrying this section (S30, Sa, Da1, Va1). Nothing under `tests/` edited, staged or committed; the probe's and the six-DOF's scratch tests copied into `tests/` for their runs and removed after. `npm test`, the heavy and fleet suites, `tests/monte-carlo.test.ts`, the browser and `tests/validation/*` not run or opened. One command at a time with `--maxWorkers=1`; wall times are not measurements.*

**The sites, listed by grep before any code** (`propagateCoast|nextApsis|physicalApsides|shootApsisVelocity|shootAltitude|coast|apsisImpulse|interceptImpulse` over `src/`, read against the switch's 21 `forecastEarth(...)` calls in eight files):

| Site | The switch | Now |
|---|---|---|
| `sim/burns.ts`: `rigidForecastAt`'s `propagateCoast`, `extremesOf`'s `physicalApsides`, `apexOf`'s `nextApsis`, `physicalApexShot`'s `shootApsisVelocity`, `physicalObjectiveShot`'s `shootAltitude`, the scheduler's `nextApsis` (apoapsis, periapsis), `physicalApsides` and `propagateCoast` | 9 calls, `forecastEarth` | `{ forecast: true }` on each (in the shots' options, which their inner `nextApsis` and `physicalApsides` take by the spread as before) |
| `lessons/measures.ts`, `flightElements`' `physicalApsides` | 1 | `{ forecast: true }` |
| `physics/monte-carlo.ts`, `orbitOf`'s `physicalApsides` | 1 | `{ forecast: true }` |
| `rendezvous/plan.ts`, `planRendezvous`: two `coast`, one `apsisImpulse` | 3 | `coast(…, undefined, true)`, `apsisImpulse(…, undefined, true)`: `rendezvous/targeting.ts`'s `coast`, `apsisImpulse` and `interceptImpulse` take a last argument `forecast` (default false) passed to `propagateCoast` with their step |
| `sim/rendezvous.ts`: `coast(…, half, 1)`, `interceptImpulse(…, 5)`, `coast(…, 10)` twice | 4 | the same with `forecast` true (`interceptImpulse(…, 5, undefined, true)`) (the step given, 1, 5 or 10 s, lengthened by the rule; the transfer's tolerance stays the seventh argument the two PF-04 tests read) |
| `physics/explicit-guidance.ts` (`Peg`), `sim/return-guidance.ts` (`predictDescent`), `sim/tli-guidance.ts` | 3 | unchanged: they fly `earth.gravity` themselves and end in no orbit-prediction function, so S30 and Sa never reached them |
| Apollo (`lunar/cislunar.ts`, `sim/apollo.ts`, `sim/apollo-entry.ts`) | `apolloForecastEarth`, the flight's own Earth under K2 | unchanged |
| the vehicle's free coast (`simulation.ts`), the six-DOF's held coast (`rigid-link.ts`), a debris piece's orbital coast (`debris.ts`), `frame.ts`'s replay coast, `rigid/orbit-prediction.ts`'s own inner calls | not forecasts | no `forecast`: 10 s (or their step) as before; the three flown coasts take the held air (below) |

**Each part, as coded.**

- **G** (`rigid/orbit-prediction.ts`, `aboveGround`): `norm2(r) > R_EARTH * R_EARTH || earth.height(t, r) > 0`, the square formed once (`EQUATORIAL_RADIUS2`); no new literal (`astro-wl-constants` passes).
- **Q** (`sim/burns.ts`, `apexOf(el, b, line)`): the caller passes its own line, `target + tolA` for a lowering burn and `target - tolA` otherwise, with its `tolA`; per burn (a `WeakMap` on the `BurnPlan`) the apex of the last ask and the conic's apoapsis then are kept; when `|C − C_kept| < 0.5 · |line − A_kept|` the answer is `A_kept + (C − C_kept)`, otherwise the field is asked (`apexAsks` counted) and the pair kept. `apexEveryStep` (a `Simulation` option, set on `burns`) skips the kept pair. The early return for the burns not near a transfer's apogee is first, as before.
- **S30, Sa** (`J2CoastOptions.forecast`): `checkedStep` returns the step (`stepS`, else 30 s with `forecast`, 10 s without; still refused above 60 s) and whether it is lengthened; each step of `propagateCoast`, `nextApsis` and `physicalApsides` is `min(600, dt · max(1, (norm(r) / (R_EARTH + 200 km))^1.5))` from the state at its start, then cut to what is left. `physicalApsides` keeps each extreme sample's step (the start's is `dt`) and, with `forecast`, refines it by `nextApsis`' body (`apsisSearch`, after the state's check) at that step as given, `maxTimeS` twice it; without `forecast` the refinement is the call it was. `checkedDuration`, the step budget and the bisection's tolerance check read `dt`, as in the switch.
- **Da1, Va1** (`sim/forces.ts`): `heldDensity(earth, t, r)` is NaN unless `norm(r) − R_EARTH < 1,000 km` (the force's own check, first: ruling 2), then the height is asked and the density returned where it is at or above 86 km and under the 1,000 km top (`MSIS_FROM`, `AIR_TOP`, exported by `flight-earth.ts`); `pointMassAcceleration` takes it as a last argument and uses it in place of `earth.density` where the stage's own height is at or above 86 km. `RigidRuntime.heldDensity` does the same in its `environment` (the stage's height, already asked there, checked against 86 km and the top), set by the step's owner before `step` and back to NaN after. `J2CoastOptions.drag.holdAir` makes `propagateCoast` hold it per step. The sites: the point mass's step when `pointMassSubsteps` is 1 (ruling 1: a sub-stepped step holds nothing), its free coast, `stepOrbit`, the six-DOF's two runtime steps and its held coast; a debris piece's `stepReturning` step, its point-mass sub-steps, its orbital coast and a rigid piece's `step`. `airEachStage` (a `Simulation` option, read by the debris and the held coast) makes every one of them NaN.

**Taken from the switch, and not.** Taken: its arithmetic, operation by operation (the ground check, Q's comparison and its return, the factor and its cap, the refinement's step and horizon, which stages take the held value and where it is formed), and its sites. Not taken: the module, the environment variable, the wrapper Earths and their caches, `gravityDegree`, the options it measured and K2 does not hold (F, Dg2, Da2, Ac, S20, S60, Dz, Dr); `fixedStep` as an option (the refinement is an internal path); the height asked at every step's start (ruling 2); the hold in each sub-step (ruling 1).

**Commit 1's probe** (`bb2d70be`, the probe's four parts, one round, against `kfix/probe-tree.json`): 27 of 27 hashes and **3,408 of 3,408 values the same**. N1's four cases pass. The asks with and without `apexEveryStep` on the three transfers: 81 and 10 (`ariane64/gto/50`), 31 and 7 (`soyuz21b/gto/50`), 39 and 8 (`protonm/gto/50`), each pair over the same step count (7,118, 5,451, 9,845); the same at commit 2.

**Commit 2's probe** against the prediction (`probe-pred-K2.json`, the switch at the base's source with `WL_OPT=K2`): 27 of 27 hashes and **3,408 of 3,408 values the same**; nothing to explain. **The six-DOF, hashed at every step**, against `hash-pred-K2-*.json`: `falcon9/leo/50` 86,194 steps, ends at 3,251.3595844663514 s in orbit, 23 events, `e542a09c…`; `vegac/sso/50` 75,411 steps, 3,150.970198530155 s, orbit, 26 events, `ef7a0a67…`: hash, steps, end time, status and events the prediction's, both. So no verdict, gate row, event set or debris outcome differs from the prediction.

**The cases:** `tests/astro-wl-numerics.test.ts` 21 of 21 (67.2 s).

**Apollo 11's time** (the probe's `apollo` part, three rounds, the base's tree `3ed71205` then the final tree, one after the other): the base 11.69 s (12.39, 11.12, 11.69), the final tree **15.46 s** (15.72, 15.42, 15.46), ×1.32: slower than the base, against the expectation. Measured why, the hold left in place and its arithmetic not touched:
- the final tree with `heldDensity` answering NaN at once (no air held anywhere, everything else K2): 11.72 s (11.72, 12.14, 11.16), the base's entry interface to the bit;
- a CPU profile of one round each: `heldDensity` itself 0.09 s; the whole difference is Apollo's targeting, `planTei` 5.6 → 9.4 s and `coastToPerigee` 5.7 → 9.2 s;
- `targetEntry` counted (a counter added in a scratch copy of `apollo-entry.ts` in each tree, removed after): the same three solves (T+487,422, 487,498 and 541,797 s), **20 Newton iterations and 75 coasts at the base, 32 and 123 with K2**.

So the cost is not a height asked that the flight does not ask (ruling 2 holds: the radius is checked first, and the hold costs 0.09 s): it is Va1's own answer. The held air moves Apollo's flight a little (the second menu's figure: its entry interface 572 m and 0.129 s from the head's), and from the states it then has the entry targeting takes 12 more iterations of its Newton loop to converge. The switch's 1.29 and 1.30 in the second menu were this same effect, not its height asks. Ruling 2's expectation (the head's time) cannot be met without changing what the measured K2 does, so it is reported here and not worked around.

**The test files, at the final tree** (`--maxWorkers=1`, one run, 67 files): the 18 `astro-wl-*` files (the numerics file among them), `rigid-orbit-planning`, `rigid-orbit-prediction`, `rigid-replay-arc`, `target-plane`, `quickstart`, the four `debris*`, `design-warnings`, `explicit-guidance`, `rendezvous`, `navigation`, `atmosphere-standard`, `msis`, `astro-msis-moved`, `eo-phy-6/msis-order`; and the files that import what changed (found by grep): for `lessons/measures.ts` `lesson-event-answers`, `lesson-grading-end`, `lesson-packs`, `lessons-history`, `lessons-round2`, `lessons`, `recheck-core`, `worksheets`; for `monte-carlo.ts` `csv-export-cells`, `dispersed-flight-panel`, `dispersed-flight`, `mcp`, `monte-carlo-job-failures`; for `rendezvous/targeting.ts` `rendezvous-transfer-fallback`; for `rigid/runtime.ts` `control-tuning`, `custom-vehicle-rigid`, `launch-abort`, `rendezvous-fuel`, `rigid-aero-tables`, `rigid-debris`, `rigid-flow-derivative`, `rigid-rcs-inventory`, `rigid-runtime`, `vostok-descent`; for `sim/debris.ts` `crew-descent`, `entry-heating`; for `flight-earth.ts` `astro-sun-of-date`, `data-consistency`, `falling-frames`, `historical-vehicles`, `range-safety`, `recovery-return`, `wgs84-sites`. **727 cases: 698 pass, 29 fail, every one of the 29 in the known-failing file**; no case that passes at the base fails. Compared case by case: 23 have the file's first error line; the other six are the file's within its 160 recorded characters (`lesson-packs` A1, P1, R2, `lessons-history` 5.3, `lessons` 1.4, whose lines are longer) or where the file holds the log's header and not an error (`lesson-grading-end`'s "on the main thread"). Not run, by the brief: `monte-carlo`, `fleet-defaults`, `rigid-fleet`; not run for time: `rigid-sensitivity`.

**The rest:** `npm run typecheck` exit 0; `tests/architecture.test.ts` and `tests/repo-hygiene.test.ts` 16 of 16; `node --test tests/verification/*.test.mjs` 127 of 127; `npm run build` exit 0 and `node scripts/bundle-budget.mjs` red as at the base: `precache code` 11,356.8 kB, 44.8 kB over (the base built the same hour: 11,354.7 kB, 42.7 kB over: **+2.1 kB**); `other chunks` +42.3 kB (base +40.2); the initial load 3,938.2 kB (base 3,936.2).

**The deliberate breaks,** each made in the final tree, the cases named run, the file restored and `cmp` equal (the source diff's hash the same after all of them):

| Break | Run | Seen |
|---|---|---|
| (1) Q asks again only at the whole distance | N1 | no: 4 of 4 pass |
| (2) Q's kept apex returned without the conic's change | N1; and the whole probe | **no**: 4 of 4 pass, and the probe under it equals the prediction in all 3,408 values |
| (3) the factor's exponent 1 for 1.5 | N2 | yes: the transfer from its apogee, `nextApsis`' apoapsis time 7.10e-4 s against 6.6e-4 |
| (4) `forecast` on by default | N2 | yes: the gain (712 of 712) and "the default stays" |
| (5) the hold kept over a sub-stepped step (held at its start) | N3's sub-step case, `astro-wl-steps` | the sub-step case only; held in each sub-step, as the switch held it: both, `astro-wl-steps` at 2.0047 mm against 2 mm |
| (6) the vehicle's hold out, the debris's kept | N3 | yes: "live" (0 m on every row) and the six-DOF's "not equal" |
| (7) `airEachStage` ignored by the six-DOF | N3's six-DOF case | yes: 0 m apart |

On (1) and (2): near the line Q's halving makes it ask at every step, so on the recorded flights the cut-off step is always an asked one and the kept apex, moved or not, never decides it. N1 holds the asks and the flight, not that term; neither does any value of the probe.

**Sizes:** commit 1, three files, +34 −8; commit 2, thirteen files of `src/`, +159 −61 (`orbit-prediction.ts` +63 −20, `simulation.ts` +25 −5, `forces.ts` +18 −4, `targeting.ts` +12 −6, `debris.ts` +11 −4, `runtime.ts` +9 −2, `burns.ts` +9 −9, the rest four lines or fewer each), and this section and the fragment's line.

**Stops:** none. The probe and both hashes are the prediction's; every case that passed at the base passes.

**Not run and not checked:** `npm test`, the heavy and fleet suites, `tests/monte-carlo.test.ts`, `tests/rigid-sensitivity.test.ts`, the browser and `tests/validation/*`; Monte Carlo's and the rendezvous's own forecast sites beyond what the probe's rows, `soyuz-iss` and the files above fly; a six-DOF flight other than the two; times other than the single runs and Apollo's three rounds on a shared machine (the orchestrating session times the result). A `stepS` above 60 s given with `forecast` is refused, as without it.

### The options chosen, made in the code: hand-off (the orchestrating session, 2026-12-11)

On `wl-s2` the implementer's commits are `bb2d70be` (G and Q; three files, +34 −8) and `e5c07f96` (S30, Sa, Da1, Va1; thirteen files under `src/`, +159 −61; its section above; the fragment's line), large tier. Checked by the orchestrating session:

1. **Both diffs, read line by line.**
   - *G:* `aboveGround` answers by the square of the radius against `R_EARTH` squared before it asks the height. `R_EARTH` is the ellipsoid's equatorial radius, and no point of the ellipsoid lies beyond that sphere: exact. No literal added.
   - *Q:* `apexOf` takes the line its caller compares with; the kept pair is per burn; the field is asked when the conic's apoapsis has moved by half the distance from the kept apex to the line or more, and counted. One call site, one call a step.
   - *The forecast rule:* `forecast` on `J2CoastOptions`; the step from each step's start; the 60 s guard on the base step as before; an apsis refined at its sample's step by the search's own body. It is passed at the switch's forecast sites that end in an orbit-prediction function (nine in `burns.ts`, the lesson measure, Monte Carlo's measure, and the rendezvous plan and flight through `rendezvous/targeting.ts`'s three functions, which take it as a last argument, default false). The guidance predictors fly the field themselves and are untouched, and so is Apollo's targeting.
   - *The held air:* one function, `heldDensity`, with the flight's own radius check before any height (ruling 2); the point mass's closure takes the held value where the stage's own height is at or above 86 km; the rigid runtime the same through a field its owner sets before a step and clears after. The vehicle's five sites and the debris's four are the switch's. The point mass's own step holds only when `pointMassSubsteps` is 1 (ruling 1). `airEachStage` turns every one of them off.
2. **The orchestrating session's own runs,** in its own tree, each commit checked out in turn:
   - at `bb2d70be` the probe (the fleet, the placement flights, the lessons, Apollo 11) against the head's: **27 of 27 hashes and 3,408 of 3,408 values the same.** No flight moves with G and Q.
   - at `e5c07f96` the probe against the prediction (`probe-K2-predicted.json`): **27 of 27 hashes and 3,408 of 3,408 values the same.** The code flies exactly what the switch flew, and so exactly what was measured and put to the owner.
   - at `e5c07f96`: `tests/astro-wl-numerics.test.ts` with `astro-wl-steps`, `astro-wl-constants` and the allocation's case, 38 of 38 cases (21 of them the new file's); `npm run typecheck` clean; `falcon9/leo/50` in the six-DOF hashed at every step, 86,194 steps, `e542a09c…`: the prediction's.
3. **The seven deliberate breaks:** five are caught by the cases (the factor's exponent, the rule made the default, the hold kept in a sub-stepped step, the vehicle's hold taken out, `airEachStage` ignored by the six-DOF). **Two of Q's are not, and cannot be:** asking again only at the whole distance, and returning the kept apex without the conic's change. Between asks the answer is the kept apex moved by less than half its distance to the line, so it can never reach the line: **a cut-off is only ever decided on a fresh ask of the field.** What `apexOf` returns between asks decides nothing, and no flight can tell the difference. Q is therefore exact wherever the field's apex moves less than twice as fast as the conic's between two asks, which is the nature of the thing and not an accident of the recorded flights. The second menu's "exact on every recorded flight and not by construction" was too cautious, and N1's bit-for-bit equality is safer than its own hand-off said.
4. **Apollo 11 is a third slower with K2, and the orchestrating session's account of why was wrong.** The second menu's section ("Apollo 11 under K2", and its ruling 8) put the slowing on the switch's hold asking a height at every step, and expected the code to show none. The code has the radius check first, the hold itself costs 0.09 s, and Apollo still takes **15.46 s against 11.69 s** (the implementer's three rounds each; 11.72 s with the hold switched off). The cause, measured by the implementer and again by the orchestrating session with a counter in a scratch copy of `targetEntry`:

| `targetEntry`'s three solves | Before the held air (`bb2d70be`) | With it (`e5c07f96`) |
|---|---|---|
| the return burn as an impulse (T+487,498 s) | 15 iterations, the cap; taken on the loose rule, 0.0127° off the aimed latitude | 15 iterations, the cap; **refused** (0.0237° off, the loose rule allows 0.02°), so the raw guess stands |
| the return burn as flown (T+487,422 s) | 2 iterations, converged | **14 iterations**, converged |
| the mid-course correction (T+541,797 s) | 1 iteration, converged | 1 iteration, converged |

   The impulse solve does not converge in either tree: that is in the code as it was before K2. Before, its last try was just inside the loose rule and gave the flown burn's solve a good start; with the held air the state at the return burn is a little elsewhere, the last try is just outside, the solve falls back to its guess, and the flown burn's solve needs fourteen iterations of its fifteen. Each iteration is four coasts to the Earth. The flown burn's solve converges on the tight rule both ways, and if it did not the flight flies its best aim and corrects at mid-course, as the code says, so the mission is not at risk; its entry interface is 0.129 s later with the same speed and angle, as measured. **So the time is K2's own, through a solve that was already at its limit.** Said to the owner on 2026-12-11 with the correction. Not made, and not K2's: why the impulse solve stalls in latitude. Finding that would speed Apollo in both trees and would move its answers, so it is a matter for the owner.
5. **The size:** `precache code` 44.8 kB over its ceiling at `e5c07f96`, 42.7 kB at its base built the same hour: +2.1 kB.
6. **The implementer's other runs, read:** 67 test files, 727 cases, 698 pass and 29 fail, every one of the 29 on the list and none that passed at the base; the cases that pin a flight's figure keep failing, now on K2's figures.

**K2 is accepted.** The hand-off run is CI's on the head this is pushed with. Expected: the new file's 21 cases pass; the cases on the list that pin a flight's figure fail as before, on other figures; the time-outs of the slow list should thin, the point-mass flights being about half as long; a failing case outside the list is looked into before anything else.

**The allocation's hand-off run, for the record:** CI's run [48722222921](https://github.com/ROYIN001/Orbitlab/actions/runs/48722222921) on `234de8ee`. `typecheck` green; `build` red at the budget step only (42.7 kB over). All three shards finished: 426 files, 46 fail; 11,397 cases, 123 fail (35, 58 and 30). They are the 122 of the run before and one more time-out in a file of the slow list: `tests/ascent.test.ts`, Electron to a Sun-synchronous orbit, 34.9 s against its 30 s on a slow runner (15.9 to 24.7 s on the three runs before), a point-mass flight the allocation does not touch. The new file's four cases pass. No assertion is new; the allocation stands as ruled.

Carried forward:
- **For Task 4's table [owner signs]:** every pinned figure of a flight moves with K2 by the amounts of the second menu (an end apsis by 1.6 m at the most, a debris impact point by 0.28 km at the most, Apollo 11's entry interface by 0.129 s); the table is made from the head run, after the two launchers' guidance.
- **For the owner, with the re-measurement:** the ×3 target as it stands after the work; Apollo 11's time (point 4) and what could be looked at there.
- **For Task 3's reviewer:** point 3 (two breaks no case can catch, and why); point 4 (the earlier account corrected); the cases' hand-off, points 3 to 5.
- **For the D-38 table:** point 5.

## Task 3, "Then", item 2: the speed after the work, measured again (the orchestrating session, 2026-12-11)

*Measured by the orchestrating session on 2026-12-11, 07:05 to 07:50 UTC, in scratch worktrees; one run at a time, the one-minute load under 0.5 before each timed run, every run exit 0 (27 runs, then 8 for the slow cases). **B** is the base commit's tree (`ef375870`), **R** the head after the allocation and before K2 (`234de8ee`), **T** the head with K2 (`59a45888`). The probe and the worker are the committed ones (`tests/fixtures/astro/evidence/wl-time/`); the six-DOF timer is `wl-speed/one-sixdof.test.ts.txt`.*

### K2's hand-off run

CI's run [48732155961](https://github.com/ROYIN001/Orbitlab/actions/runs/48732155961) on `59a45888`. `typecheck` green; `build` red at the budget step only (`precache code` 44.8 kB over its ceiling, +2.1 kB with K2; `ru-*.js` and `th-*.js` over by 0.7 and 1.3 kB as before). **All three shards finished:** 427 files, 44 fail; 11,418 cases, 117 fail (34, 58 and 25), in 647, 1,028 and 789 s (1,495, 933 and 1,647 s on the run before). Compared case by case with the whole run before, since a new file deals the files to the shards again:

- **no case is new;**
- **`tests/astro-wl-numerics.test.ts` passes, 21 of 21** (shard 2);
- **six time-outs of the slow list are gone:** `ascent`'s two (the Soyuz crew ship and Electron to a Sun-synchronous orbit, 30 s), `explore`'s (5 s), `fleet-defaults`' two (300 s), `lesson-packs`' circles (5 s);
- 32 cases of the list fail on other figures: 26 of the fleet fingerprint's 27 hashes (K2 moves 26 of 27, as predicted), `rigid-flex-golden`'s Soyuz-2.1a hash, `orbit-handoff`'s lifetime figure (−19,014.116 to −19,013.894), `integrator-convergence`'s step-schedule figure (1,551.8664 to 1,551.8708 against 1,458.82), `fleet-defaults`' direct-insertion grid (3.580684 to 3.580637 against 3), `rigid-soyuz-programme`'s 141.498046098 to 141.498046126 against 141.5, and `design-ratings`' wall-clock case, which names another rating again.

No file is outside the lists. **K2 stands as ruled.**

### The three measures, against ×3

| Measure | Base | The head before the allocation and K2 | The head now | Against |
|---|---|---|---|---|
| **1. Unit probes:** the 27 fleet rows' flying time (three rounds, the median; B first and last) | 2.90, 2.63 s | 38.35, 38.51 s: ×13.9 | 19.55, 19.39 s: **×7.0 to ×7.1** | ×3 |
| **2. A browser worker** (`f9-leo`, engine out, `soyuz-iss`, `pslvxl/sso/50`; a build of each; three runs, the median; B T B T) | 0.25, 0.24 to 0.26, 0.34 to 0.38, 0.45 to 0.51 s | ×5.0 to 5.2, ×4.9 to 5.1, ×4.3 to 4.7, ×5.4 to 5.7 (the second menu's session) | **×3.43 to 3.55, ×3.49 to 3.64, ×3.03 to 3.14, ×3.72 to 3.73** | ×3 |
| **3. The heavy and fleet suites, projected** at the six-DOF's ratio | 41.7 minutes for the longest heavy job | ×1.46: 60.8 minutes of a limit of 60 | **×0.79: 32.9 minutes** (32.3 to 33.8); the next-longest at Vega-C's ×1.06, 29.5 minutes | under 54 minutes for each heavy job |

Beside the figures (× the base, both runs of each): placement `f9-leo` ×6.7 to ×7.0, engine out ×6.6 to ×7.3, `soyuz-iss` ×4.8 to ×5.4; lessons B1 ×6.4 to ×6.5, A1 ×5.8 to ×7.6, P1 ×4.7 to ×5.1; Apollo 11 ×4.1 (×3.2 to ×3.3 before K2: the entry targeting, as in K2's hand-off). The six-DOF in cycles: `falcon9/leo/50`, three cycles, ×0.79 (×0.77 to ×0.81) where the allocation alone gave ×0.89 (×0.77 to ×1.07 in these cycles; ×0.85 in its own); `vegac/sso/50`, two cycles, ×1.04 (×1.02 to ×1.06) against ×1.23. K2 takes the fleet's time to 0.507 of the head before it, as the second menu measured on the switch (0.508).

**The verdict, as the owner's answer of 2026-12-11 has it:** the ×3 target is **missed on the unit probes (×7.0) and in the browser worker (×3.0 to ×3.7)**, at these figures, with every model the owner chose kept; **the third measure is met**, and no heavy job is projected near its limit, so the head run can be dispatched at Task 4.

### The slow list after the work

Sixteen files were on the slow list (a case timing out before the speed work, to be cleared by it). After the allocation and K2, on CI's run above, **four cases still fail on time**. Each was timed at B and at T with its limit lifted in a scratch copy of its file (never committed):

| Case | Its limit | B | T | T on CI | With the limit lifted |
|---|---|---|---|---|---|
| `tests/mission.test.ts`, "autotune covers all vehicles > every vehicle reaches a parking orbit with half its rated LEO payload" | 300 s (its own comment: "there to catch a hang, not to time the tuner") | 60.5 s | 442.7 s (×7.3) | 359 s (1,072 s before K2) | passes |
| `tests/rendezvous-transfer-fallback.test.ts`, "the transfer is solved on every nominal flight" | 30 s | 6.7 s | 64.6 s (×9.7) | 100.1 s (100.5 s before K2) | passes |
| `tests/falling-frames.test.ts`, "keeps them through a long flight to the station" | the default 5 s | 0.80 s | 7.16 s (×9.0) | 12.0 s (9.7 s before K2) | passes |
| `tests/design-ratings.test.ts`, "computes each rating and records it against the published figure" | none reached; `computedRatings`' own default budget, 8 s of wall time per vehicle (`src/design/ratings.ts`) | 7.8 s; every search converges, the slowest in 1.99 s | Ariane 64's transfer rating stops at the 8 s budget, unconverged | the same, the rating named moving with the runner's speed | not a limit of the test: see below |

- The two rendezvous cases are not faster with K2: a flight to the station is nine to ten times the base's, where the fleet is seven.
- **The rating search in the app is not cut short.** The Build section calls it with `BUILD_RATING_OPTIONS`, bounded by forty flights and by no wall time ("a slow device waits longer, with the progress line and Stop", D-67 (a)). The 8 s is the function's default for a caller that gives no budget, which only this test is. In the app a rating that took two seconds takes about fourteen.
- By the plan a case still timing out after the speed work is part of the speed stop, and no timeout is lengthened without the owner. **These four go to the owner** (2026-12-11), with the figures above.

### Ruling

1. **The speed stop's work is done:** the first round of exact changes, the allocation bit for bit, and K2. Nothing further that keeps the owner's models is known to bring the unit probes or the browser to ×3; the second menu's ruling 4 stands.
2. **The target is recorded as missed on two measures at the figures above,** by the owner's answer, and met on the third.
3. **Four cases cannot pass at the speed chosen** and wait for the owner's word on their limits. Until then they are on the list as the speed stop's own.
4. Apollo 11's time and the entry targeting's stalled solve are carried to the owner as a matter apart (K2's hand-off, point 4).

## Task 3, "Then": the two launchers' default guidance

*Written by the implementer on 2026-12-11, 07:55 to 10:00 UTC, on `wl-adjust` from `claude/s20-wl` at `9f1d9500`, by the owner's answer of 2026-12-10 ("ข้อ 2 เลือก ข."): each launcher's own default guidance adjusted as far as needed to regain its row, once, and frozen. Nothing under `tests/` edited, staged or committed; the scratch probe (`adjust/rows-probe.test.ts.txt`: every `fleetCases()` row of one launcher flown by `flyCase(c)`, one `guidanceDefaults` value set on the spec in memory, the figures written per row) and the W-L probe copied into `tests/` for their runs and removed after. One command at a time with `--maxWorkers=1`; wall times are not measurements. Outputs in the scratchpad's `adjust/out/`.*

"Margin" is the Δv left at the end of the flight (`deltaVRemaining()`); a failed row's figure is what was aboard when it ended. The probe's in-memory value and the value written in the file fly the same flight: at the commit every row of both launchers has the event list and the Δv left of the scan's run at the chosen value.

### H-IIA 202: `pitchMax` 35 → 36

**At the base**, `tests/fleet-defaults.test.ts -t "h2a202 →"`: 11 of 12 pass; `iss/90` fails (`no evt.targetOrbit`). Its flight: SECO at T+920.6 s with 154.8 m/s on an apogee of 897 km; the shaping burn, then the raise burn runs the LE-5B dry (`evt.stageCutoff`, `evt.insufficientDv`, `evt.offTargetOrbit`). The other rows' smallest margin is `leo/90`, 325.8 m/s. The rows, at the base and at the commit, with the six-DOF's:

| row | base: status, failures, Δv left | commit: status, failures, Δv left | change | six-DOF base | six-DOF commit |
|---|---|---|---|---|---|
| `h2a202/leo/25` | orbit, —, 3614.9 | orbit, —, 3614.9 | +0.0 | orbit, —, 3564.1 | orbit, —, 3564.1 |
| `h2a202/leo/50` | orbit, —, 2094.2 | orbit, —, 2094.4 | +0.2 | orbit, —, 2052.7 | orbit, —, 2052.8 |
| `h2a202/leo/90` | orbit, —, 325.8 | orbit, —, 300.7 | -25.1 | orbit, —, 283.4 | orbit, —, 260.1 |
| `h2a202/iss/25` | orbit, —, 3500.1 | orbit, —, 3500.0 | -0.1 | orbit, —, 3452.8 | orbit, —, 3452.8 |
| `h2a202/iss/50` | orbit, —, 1953.9 | orbit, —, 1956.1 | +2.2 | orbit, —, 1917.4 | orbit, —, 1918.9 |
| `h2a202/iss/90` | orbit, no targetOrbit, 0.0 | orbit, —, 86.0 | +86.0 | orbit, —, 53.3 | orbit, —, 73.1 |
| `h2a202/sso/25` | orbit, —, 4346.5 | orbit, —, 4346.4 | -0.1 | orbit, —, 4304.6 | orbit, —, 4304.6 |
| `h2a202/sso/50` | orbit, —, 3487.9 | orbit, —, 3487.9 | +0.0 | orbit, —, 3449.6 | orbit, —, 3449.6 |
| `h2a202/sso/90` | orbit, —, 2381.5 | orbit, —, 2384.4 | +2.9 | orbit, —, 2354.8 | orbit, —, 2356.8 |
| `h2a202/gto/25` | orbit, —, 2401.5 | orbit, —, 2400.9 | -0.6 | orbit, —, 2348.4 | orbit, —, 2348.4 |
| `h2a202/gto/50` | orbit, —, 1488.3 | orbit, —, 1488.3 | +0.0 | orbit, —, 1439.7 | orbit, —, 1440.7 |
| `h2a202/gto/90` | orbit, —, 347.1 | orbit, —, 348.7 | +1.6 | orbit, —, 308.0 | orbit, —, 310.5 |

**The scan**, one parameter at a time; the parameters H-IIA sets (`kickAngle` 4, `maxTurnRate` 0.3, `pitchMax` 35, `loftAltitude` 0), and `pitchMin` (not set: the library's −15) because the brief names it. "Smallest other margin" is over the other rows that pass; "largest other move" is the largest change of Δv left against the base.

**`kickAngle`**, every row:

| value | `h2a202/iss/90`: status, failures, Δv left | other rows failing | smallest other margin | largest other move |
|---|---|---|---|---|
| 3 | orbit, no targetOrbit, 0.0 | none | leo/90 249.1 | leo/90 -76.7 |
| 3.25 | orbit, no targetOrbit, 0.0 | none | leo/90 269.4 | iss/50 -56.4 |
| 3.5 | orbit, no targetOrbit, 0.0 | none | leo/90 288.5 | leo/90 -37.3 |
| 3.75 | orbit, no targetOrbit, 0.0 | none | leo/90 307.4 | leo/90 -18.4 |
| 3.9 | orbit, no targetOrbit, 0.0 | none | leo/90 318.5 | iss/50 -7.3 |
| 4.1 | orbit, no targetOrbit, 0.0 | none | leo/90 333.0 | leo/90 +7.2 |
| 4.25 | orbit, —, 10.3 | none | leo/90 343.7 | leo/90 +17.9 |
| 4.5 | orbit, —, 64.2 | none | leo/90 361.3 | leo/90 +35.5 |
| 4.75 | orbit, no targetOrbit, 110.5 | none | leo/90 378.4 | leo/90 +52.6 |
| 5 | orbit, —, 147.5 | none | leo/90 395.2 | leo/90 +69.4 |
| 5.5 | orbit, —, 188.9 | none | leo/90 419.9 | iss/50 +98.1 |
| 6 | orbit, —, 214.0 | none | leo/90 433.5 | iss/50 +113.0 |

**`maxTurnRate`**, every row:

| value | `h2a202/iss/90`: status, failures, Δv left | other rows failing | smallest other margin | largest other move |
|---|---|---|---|---|
| 0.2 | orbit, no targetOrbit, 0.0 | none | leo/90 308.1 | leo/90 -17.7 |
| 0.24 | orbit, no targetOrbit, 0.0 | none | leo/90 325.8 | leo/25 +0.0 |
| 0.26 | orbit, no targetOrbit, 0.0 | none | leo/90 325.8 | leo/25 +0.0 |
| 0.28 | orbit, no targetOrbit, 0.0 | none | leo/90 325.8 | leo/25 +0.0 |
| 0.29 | orbit, no targetOrbit, 0.0 | none | leo/90 325.8 | leo/25 +0.0 |
| 0.31 | orbit, no targetOrbit, 0.0 | none | leo/90 325.8 | leo/25 +0.0 |
| 0.32 | orbit, no targetOrbit, 0.0 | none | leo/90 325.8 | leo/25 +0.0 |
| 0.34 | orbit, no targetOrbit, 0.0 | none | leo/90 325.8 | leo/25 +0.0 |
| 0.36 | orbit, no targetOrbit, 0.0 | none | leo/90 325.8 | leo/25 +0.0 |
| 0.4 | orbit, no targetOrbit, 0.0 | none | leo/90 325.8 | leo/25 +0.0 |

**`pitchMax`**, every row:

| value | `h2a202/iss/90`: status, failures, Δv left | other rows failing | smallest other margin | largest other move |
|---|---|---|---|---|
| 25 | failed, status failed; no targetOrbit, 2173.5 | leo/90 (status failed; no targetOrbit) | gto/90 494.4 | leo/90 +1485.1 |
| 28 | failed, status failed; no targetOrbit, 1474.2 | leo/90 (status failed; no targetOrbit) | gto/90 443.0 | leo/90 -323.0 |
| 30 | failed, status failed; no targetOrbit, 2.8 | leo/90 (status failed; no targetOrbit) | gto/90 409.4 | leo/90 -325.8 |
| 32 | failed, status failed; no targetOrbit, 0.0 | leo/90 (no targetOrbit) | gto/90 376.1 | leo/90 -325.8 |
| 34 | orbit, no targetOrbit, 0.0 | none | gto/90 345.3 | leo/90 +26.8 |
| 36 | orbit, —, 86.0 | none | leo/90 300.7 | leo/90 -25.1 |
| 38 | orbit, —, 71.4 | none | leo/90 250.3 | leo/90 -75.5 |
| 40 | orbit, —, 13.8 | none | leo/90 204.5 | leo/90 -121.3 |
| 45 | orbit, —, 24.8 | none | leo/90 257.4 | leo/90 -68.4 |

**`pitchMin`**, every row:

| value | `h2a202/iss/90`: status, failures, Δv left | other rows failing | smallest other margin | largest other move |
|---|---|---|---|---|
| -25 | orbit, no targetOrbit, 0.0 | none | gto/90 318.2 | gto/90 -28.9 |
| -20 | orbit, no targetOrbit, 0.0 | none | leo/90 320.9 | gto/90 -14.5 |
| -10 | orbit, no targetOrbit, 0.0 | none | leo/90 284.0 | leo/90 -41.8 |
| -5 | orbit, no targetOrbit, 0.0 | none | leo/90 201.7 | leo/90 -124.1 |
| 0 | orbit, no targetOrbit, 0.0 | none | leo/90 62.6 | leo/90 -263.2 |
| 5 | orbit, no targetOrbit, 0.0 | none | leo/90 110.3 | leo/90 -215.5 |
| 10 | failed, status failed; no targetOrbit, 0.0 | none | leo/90 254.7 | gto/25 +75.1 |

**`loftAltitude`**, every row:

| value | `h2a202/iss/90`: status, failures, Δv left | other rows failing | smallest other margin | largest other move |
|---|---|---|---|---|
| 10000 | orbit, no targetOrbit, 55.5 | none | leo/90 308.4 | leo/90 -17.4 |
| 25000 | orbit, no targetOrbit, 0.0 | none | leo/90 319.8 | sso/90 -10.8 |
| 50000 | orbit, no targetOrbit, 0.0 | none | leo/90 272.5 | leo/90 -53.3 |
| 100000 | failed, status failed; no targetOrbit, 0.0 | none | leo/90 121.0 | leo/90 -204.8 |
| 150000 | orbit, no targetOrbit, 0.0 | none | leo/90 277.6 | leo/90 -48.2 |

The two parameters that regain the row, in fine steps on the row alone:

`h2a202/iss/90` alone, `kickAngle` in fine steps:

| value | status, failures | Δv left at the end | SECO: Δv left, apogee km | after SECO |
|---|---|---|---|---|
| 4.15 | orbit, no targetOrbit | 0.0 | 182, 834.4 | 1 burns done, `stageCutoff; insufficientDv; offTargetOrbit` |
| 4.2 | orbit, no targetOrbit | 0.0 | 190.3, 816.3 | 2 burns done, `stageCutoff; insufficientDv; offTargetOrbit` |
| 4.25 | orbit, — | 10.3 | 198.3, 799.6 | 3 burns done, `targetOrbit` |
| 4.3 | orbit, — | 21.8 | 205.8, 784.5 | 3 burns done, `targetOrbit` |
| 4.35 | orbit, — | 33.4 | 213.3, 769.4 | 3 burns done, `targetOrbit` |
| 4.4 | orbit, — | 44.4 | 220.5, 755.6 | 3 burns done, `targetOrbit` |
| 4.45 | orbit, — | 54.4 | 227.3, 743 | 3 burns done, `targetOrbit` |
| 4.5 | orbit, — | 64.2 | 233.9, 731.3 | 3 burns done, `targetOrbit` |
| 4.55 | orbit, — | 73.8 | 240.4, 719.9 | 3 burns done, `targetOrbit` |
| 4.6 | orbit, no targetOrbit | 84.9 | 246.8, 709 | 2 burns done, `burnPredictionUnavailable; offTargetOrbit` |
| 4.65 | orbit, no targetOrbit | 93.8 | 253, 698.8 | 2 burns done, `burnPredictionUnavailable; offTargetOrbit` |
| 4.7 | orbit, no targetOrbit | 102.3 | 258.9, 689.4 | 2 burns done, `burnPredictionUnavailable; offTargetOrbit` |
| 4.75 | orbit, no targetOrbit | 110.5 | 264.7, 680.4 | 2 burns done, `burnPredictionUnavailable; offTargetOrbit` |
| 4.8 | orbit, no targetOrbit | 118.5 | 270.4, 671.8 | 2 burns done, `burnPredictionUnavailable; offTargetOrbit` |
| 4.85 | orbit, no targetOrbit | 126.1 | 275.8, 663.9 | 2 burns done, `burnPredictionUnavailable; offTargetOrbit` |
| 4.9 | orbit, no targetOrbit | 133.2 | 281.1, 656.8 | 2 burns done, `burnPredictionUnavailable; offTargetOrbit` |
| 4.95 | orbit, no targetOrbit | 140.7 | 286.4, 649.3 | 2 burns done, `burnPredictionUnavailable; offTargetOrbit` |
| 5 | orbit, — | 147.5 | 291.5, 642.9 | 2 burns done, `targetOrbit` |
| 5.1 | orbit, — | 161.0 | 301.5, 630 | 2 burns done, `targetOrbit` |
| 5.2 | orbit, — | 171.4 | 309.4, 620.7 | 2 burns done, `targetOrbit` |

`h2a202/iss/90` alone, `pitchMax` in fine steps:

| value | status, failures | Δv left at the end | SECO: Δv left, apogee km | after SECO |
|---|---|---|---|---|
| 35.25 | orbit, no targetOrbit | 11.3 | 185.4, 755.1 | 2 burns done, `burnPredictionUnavailable; offTargetOrbit` |
| 35.5 | orbit, no targetOrbit | 49.8 | 201.4, 670.2 | 2 burns done, `burnPredictionUnavailable; offTargetOrbit` |
| 35.75 | orbit, — | 72.7 | 209.4, 615.3 | 2 burns done, `targetOrbit` |
| 36 | orbit, — | 86.0 | 212.7, 578.5 | 2 burns done, `targetOrbit` |
| 36.25 | orbit, — | 92.6 | 212.6, 554.2 | 2 burns done, `targetOrbit` |
| 36.5 | orbit, — | 95.4 | 210.6, 537 | 2 burns done, `targetOrbit` |
| 36.75 | orbit, — | 94.3 | 206.7, 526.9 | 2 burns done, `targetOrbit` |
| 37 | orbit, — | 91.4 | 201.9, 520.2 | 2 burns done, `targetOrbit` |
| 37.5 | orbit, — | 82.8 | 190.9, 511.7 | 2 burns done, `targetOrbit` |

**Reading the scan.** `maxTurnRate` does not bind at 0.24 and above (every row's Δv left as at the base); `pitchMin` and `loftAltitude` never regain the row and from −10 and 25 km on cost it more. Two parameters regain it, each in a band with a failure on both sides: the kick from 4.25° to 4.55° (three burns after SECO, as before group (e)), then 4.6° to 4.95° fail by `evt.burnPredictionUnavailable` with 85 to 141 m/s aboard (the planner's forecast of the third burn, not a shortage), then two burns from 5°; the ceiling from 35.75° (two burns), with 35.25° and 35.5° failing the same way, and every value tried up to 45° passing, the margin highest near 36.5° (95.4 m/s).

**Side by side**, the first values that leave the row a margin I take as enough: at least the 29.9 m/s it had before group (e), and the scan's next value either side also passing.

| | `kickAngle` 4.35 | `pitchMax` 36 |
|---|---|---|
| `iss/90`, Δv left | 33.4 m/s | 86.0 m/s |
| the next value either side | 4.3: 21.8, 4.4: 44.4 (both pass) | 35.75: 72.7, 36.25: 92.6 (both pass) |
| how far the nearest failure stands | 0.15° below (4.2: tanks dry), 0.25° above (4.6: forecast unavailable) | 0.5° below (35.5: forecast unavailable); none above up to 45° |
| the other 11 rows | all move, +20.6 to +25.0 m/s | 10 within 3 m/s; `leo/90` −25.1 (325.8 → 300.7) |

(the other rows at 4.3 and 4.4, and at 35.75 and 36.25: +17.7 to +28.5 and −31.4 to +3.4 m/s; `adjust/out/h2-cand-*.json`)

**Chosen: `pitchMax` 36.** It moves the other rows least (the closed loop's ceiling binds where the second stage asks for more than 35°, which is mostly the heavy rows `leo/90` and `iss/90`; the kick changes every row's whole ascent), it leaves the row the larger margin and the farther failure, and no realism is claimed for either value. 35.75° is nearer today's but has a failing value 0.25° under it. **The cause in one clause:** with the kick turned from the plumb line and ended in its own frame (group (e)), the second stage cut off on an apogee 111 km higher with 49 m/s less; with the ceiling a degree higher it cuts off at T+915.3 s on 579 km with 212.7 m/s, and two burns (no trim) reach the target. Two parameters were not needed.

**At the commit**, `-t "h2a202 →"`: 12 of 12 pass. `iss/90` 86.0 m/s; the smallest margin among the other rows 325.8 (`leo/90`) before, 300.7 (`leo/90`) after. The case `a retrograde apsis trim moves the apsis it was aimed at` (which flies `h2a202/iss/90`) passes.

**The six-DOF** (H-IIA has no `guidanceDefaultsSixDof`, so it flies 36° too): the twelve rows `tests/sixdof-fleet/ariane64-h2a202-protonm-starship.test.ts` flies for it, flown by `flyCase(c, 'cubesats', { model: 'sixDof', wind: 'calm', seed: 20260919 })` at the base and with 36°: 12 of 12 in orbit with no acceptance failure at both (table above); `iss/90` 53.3 → 73.1 m/s, `leo/90` 283.4 → 260.1, the rest within 2.5 m/s. No override needed.

### Angara-A5: `kickAngle` 3.5 → 3.1

**At the base**, `-t "angaraa5 →"`: 4 of 5 pass; `sso/25` fails (`status failed`, `no evt.targetOrbit`): the strap-ons separate at 44.6 km and 5.5° (group (g) measured 46.1 km and 6.6° on its commit), the stack tops out at 91 km and is abandoned in the air at T+564.4 s. The other rows' smallest margin is `gto/90`, 1,711.0 m/s.

| row | base: status, failures, Δv left | commit: status, failures, Δv left | change | six-DOF base | six-DOF commit |
|---|---|---|---|---|---|
| `angaraa5/leo/25` | orbit, —, 3482.8 | orbit, —, 3458.4 | -24.4 | orbit, —, 3506.9 | orbit, —, 3506.9 |
| `angaraa5/sso/25` | failed, status failed; no targetOrbit, 5297.9 | orbit, —, 3059.4 | -2238.5 | orbit, —, 3098.4 | orbit, —, 3098.4 |
| `angaraa5/gto/25` | orbit, —, 3458.0 | orbit, —, 3455.4 | -2.6 | orbit, —, 3306.2 | orbit, —, 3306.2 |
| `angaraa5/gto/50` | orbit, —, 2637.3 | orbit, —, 2636.0 | -1.3 | orbit, —, 2642.4 | orbit, —, 2642.4 |
| `angaraa5/gto/90` | orbit, —, 1711.0 | orbit, —, 1708.7 | -2.3 | orbit, —, 1755.3 | orbit, —, 1755.3 |

**The scan** (Angara-A5 sets `kickAngle` 3.5, `maxTurnRate` 0.3, `pitchMax` 25, `loftAltitude` 150 km; `pitchMin` the library's −15):

**`kickAngle`**, every row:

| value | `angaraa5/sso/25`: status, failures, Δv left | other rows failing | smallest other margin | largest other move |
|---|---|---|---|---|
| 2.5 | orbit, —, 2902.3 | none | gto/90 1643.9 | leo/25 -166.7 |
| 2.8 | orbit, —, 2971.5 | none | gto/90 1635.1 | gto/90 -75.9 |
| 3 | orbit, —, 3026.6 | none | gto/90 1657.2 | gto/90 -53.8 |
| 3.1 | orbit, —, 3059.4 | none | gto/90 1708.7 | leo/25 -24.4 |
| 3.2 | orbit, insertion at T+1904 s, limit 1900 s, 2458.1 | none | gto/90 1715.6 | leo/25 +26.4 |
| 3.3 | orbit, —, 3045.0 | none | gto/90 1718.7 | leo/25 +76.4 |
| 3.4 | orbit, insertion at T+2038 s, limit 1900 s, 2169.8 | none | gto/90 1718.3 | leo/25 +80.0 |
| 3.6 | failed, vehicleLost; structuralFailure; status failed; no targetOrbit, 8173.5 | none | gto/90 1686.6 | leo/25 -675.1 |
| 3.7 | failed, vehicleLost; structuralFailure; status failed; no targetOrbit, 8867.1 | leo/25 (vehicleLost; structuralFailure; status failed; no targetOrbit) | gto/90 1629.1 | leo/25 +4050.5 |
| 3.8 | failed, vehicleLost; structuralFailure; status failed; no targetOrbit, 9503.9 | leo/25 (vehicleLost; structuralFailure; status failed; no targetOrbit), gto/90 (status failed; no targetOrbit) | gto/50 2661.8 | gto/90 +5205.9 |
| 4 | failed, vehicleLost; structuralFailure; status failed; no targetOrbit, 10133.5 | leo/25 (vehicleLost; structuralFailure; status failed; no targetOrbit), gto/50 (vehicleLost; structuralFailure; status failed; no targetOrbit), gto/90 (vehicleLost; structuralFailure; status failed; no targetOrbit) | gto/25 3760.2 | gto/90 +7878.5 |

**`maxTurnRate`**, every row:

| value | `angaraa5/sso/25`: status, failures, Δv left | other rows failing | smallest other margin | largest other move |
|---|---|---|---|---|
| 0.2 | orbit, —, 2695.8 | none | gto/90 1638.5 | leo/25 -246.8 |
| 0.22 | orbit, —, 2779.9 | none | gto/90 1669.3 | leo/25 -217.0 |
| 0.24 | orbit, —, 2891.3 | none | gto/90 1667.0 | leo/25 -181.4 |
| 0.26 | orbit, —, 2976.8 | none | gto/90 1639.7 | gto/90 -71.3 |
| 0.28 | orbit, —, 3064.9 | none | gto/90 1715.5 | gto/90 +4.5 |
| 0.29 | orbit, —, 3085.4 | none | gto/90 1720.1 | leo/25 +85.9 |
| 0.31 | failed, vehicleLost; structuralFailure; status failed; no targetOrbit, 8600.3 | leo/25 (status failed; no targetOrbit) | gto/90 1655.4 | leo/25 +2239.6 |
| 0.32 | failed, vehicleLost; structuralFailure; status failed; no targetOrbit, 9551.6 | leo/25 (vehicleLost; structuralFailure; status failed; no targetOrbit), gto/90 (vehicleLost; structuralFailure; status failed; no targetOrbit) | gto/50 2708.6 | gto/90 +5833.9 |
| 0.34 | failed, vehicleLost; structuralFailure; status failed; no targetOrbit, 10344.4 | leo/25 (vehicleLost; structuralFailure; status failed; no targetOrbit), gto/25 (vehicleLost; structuralFailure; status failed; no targetOrbit), gto/50 (vehicleLost; structuralFailure; status failed; no targetOrbit), gto/90 (vehicleLost; structuralFailure; status failed; no targetOrbit) | — | gto/90 +8453.2 |
| 0.36 | failed, vehicleLost; structuralFailure; status failed; no targetOrbit, 10725.3 | leo/25 (vehicleLost; structuralFailure; status failed; no targetOrbit), gto/25 (vehicleLost; structuralFailure; status failed; no targetOrbit), gto/50 (vehicleLost; structuralFailure; status failed; no targetOrbit), gto/90 (vehicleLost; structuralFailure; status failed; no targetOrbit) | — | gto/90 +9160.1 |
| 0.4 | failed, vehicleLost; structuralFailure; status failed; no targetOrbit, 11114.9 | leo/25 (vehicleLost; structuralFailure; status failed; no targetOrbit), gto/25 (vehicleLost; structuralFailure; status failed; no targetOrbit), gto/50 (vehicleLost; structuralFailure; status failed; no targetOrbit), gto/90 (vehicleLost; structuralFailure; status failed; no targetOrbit) | — | gto/25 +9819.2 |

**`pitchMax`**, every row:

| value | `angaraa5/sso/25`: status, failures, Δv left | other rows failing | smallest other margin | largest other move |
|---|---|---|---|---|
| 15 | failed, status failed; no targetOrbit, 6472.9 | leo/25 (status failed; no targetOrbit), gto/25 (status failed; no targetOrbit), gto/50 (status failed; no targetOrbit), gto/90 (status failed; no targetOrbit) | — | gto/90 +4192.3 |
| 18 | failed, status failed; no targetOrbit, 6365.9 | leo/25 (status failed; no targetOrbit), gto/90 (status failed; no targetOrbit) | gto/50 2882.4 | gto/90 +2501.6 |
| 20 | failed, status failed; no targetOrbit, 6280.6 | leo/25 (status failed; no targetOrbit) | gto/90 1788.4 | leo/25 +717.4 |
| 22 | failed, status failed; no targetOrbit, 5869.6 | none | gto/90 1705.3 | leo/25 -729.3 |
| 24 | failed, status failed; no targetOrbit, 5512.3 | none | gto/90 1730.9 | leo/25 -34.6 |
| 26 | failed, status failed; no targetOrbit, 5033.7 | none | gto/90 1692.4 | gto/25 -159.6 |
| 28 | failed, status failed; no targetOrbit, 3723.3 | none | gto/90 1613.9 | gto/25 -416.3 |
| 30 | failed, status failed; no targetOrbit, 3413.2 | none | gto/90 1642.8 | gto/50 -486.7 |
| 35 | failed, status failed; no targetOrbit, 3083.7 | none | gto/90 1167.3 | gto/90 -543.7 |
| 40 | failed, status failed; no targetOrbit, 3080.0 | leo/25 (no targetOrbit), gto/90 (status failed; no targetOrbit) | gto/50 2602.6 | gto/90 +2021.4 |
| 45 | failed, status failed; no targetOrbit, 3137.7 | none | gto/90 1300.9 | leo/25 -761.5 |
| 50 | failed, status failed; no targetOrbit, 3174.0 | none | gto/90 1040.7 | leo/25 -1056.8 |
| 60 | failed, status failed; no targetOrbit, 3230.5 | leo/25 (status failed; no targetOrbit) | gto/90 629.1 | gto/90 -1081.9 |

**`pitchMin`**, every row:

| value | `angaraa5/sso/25`: status, failures, Δv left | other rows failing | smallest other margin | largest other move |
|---|---|---|---|---|
| -25 | failed, status failed; no targetOrbit, 5297.9 | none | gto/90 1691.9 | gto/25 -21.4 |
| -20 | failed, status failed; no targetOrbit, 5297.9 | none | gto/90 1705.2 | gto/25 -14.3 |
| -10 | failed, status failed; no targetOrbit, 5297.9 | none | gto/90 1712.9 | gto/25 +19.7 |
| -5 | failed, status failed; no targetOrbit, 5297.9 | none | gto/90 1675.6 | gto/25 +47.2 |
| 0 | failed, status failed; no targetOrbit, 5297.9 | none | gto/90 1681.0 | gto/25 +85.2 |
| 5 | failed, status failed; no targetOrbit, 5297.9 | none | gto/90 1678.9 | gto/50 +144.2 |
| 10 | failed, status failed; no targetOrbit, 5297.9 | none | gto/90 1674.1 | gto/25 -374.6 |

**`loftAltitude`**, every row:

| value | `angaraa5/sso/25`: status, failures, Δv left | other rows failing | smallest other margin | largest other move |
|---|---|---|---|---|
| 50000 | failed, status failed; no targetOrbit, 5297.9 | none | gto/90 1711.0 | leo/25 +0.0 |
| 100000 | failed, status failed; no targetOrbit, 5297.9 | none | gto/90 1711.0 | leo/25 +0.0 |
| 120000 | failed, status failed; no targetOrbit, 5297.9 | none | gto/90 1711.0 | leo/25 +0.0 |
| 140000 | failed, status failed; no targetOrbit, 5297.9 | none | gto/90 1711.0 | leo/25 +0.0 |
| 145000 | failed, status failed; no targetOrbit, 5297.9 | none | gto/90 1711.0 | leo/25 +0.0 |
| 155000 | failed, status failed; no targetOrbit, 5297.9 | none | gto/90 1711.0 | leo/25 +0.0 |
| 160000 | failed, status failed; no targetOrbit, 5297.9 | none | gto/90 1711.0 | gto/50 -0.1 |
| 180000 | failed, status failed; no targetOrbit, 5297.9 | none | gto/90 1711.0 | gto/50 -0.1 |
| 200000 | failed, status failed; no targetOrbit, 5297.9 | none | gto/90 1711.1 | gto/25 -0.8 |
| 250000 | failed, status failed; no targetOrbit, 5297.9 | none | gto/90 1711.4 | gto/25 -0.9 |

The two parameters that regain the row, in fine steps on the row alone (the URM-2's cut-off is at T+761.3 s whatever the value; at it the flight either coasts to apoapsis and Briz-M circularises there, when the apoapsis is within 3 km of the insertion apoapsis, about 197 km here (`onCoreBurnout`, `sim/staging.ts`), or Briz-M burns on from the cut-off, a slow kick stage that reaches its insertion late):

`angaraa5/sso/25` alone, `kickAngle` in fine steps:

| value | status, failures | Δv left | insertion (s) | URM-2's cut-off: apoapsis km, then | strap-ons' sep. γ ° |
|---|---|---|---|---|---|
| 2.5 | orbit, — | 2902.3 | 761.3 | 312.4, coast to apoapsis | 15.85 |
| 2.55 | orbit, — | 2910.9 | 761.3 | 311.6, coast to apoapsis | 15.79 |
| 2.6 | orbit, — | 2919.3 | 761.3 | 311.1, coast to apoapsis | 15.73 |
| 2.65 | orbit, — | 2928.1 | 761.3 | 310.1, coast to apoapsis | 15.65 |
| 2.7 | orbit, — | 2940.3 | 761.3 | 307, coast to apoapsis | 15.56 |
| 2.75 | orbit, — | 2955.0 | 761.3 | 302.1, coast to apoapsis | 15.46 |
| 2.8 | orbit, — | 2971.5 | 761.3 | 295.6, coast to apoapsis | 15.35 |
| 2.85 | orbit, — | 2989.5 | 761.3 | 287.4, coast to apoapsis | 15.22 |
| 2.9 | orbit, — | 3008.0 | 761.3 | 277.9, coast to apoapsis | 15.07 |
| 2.95 | orbit, — | 3027.4 | 761.3 | 266.3, coast to apoapsis | 14.89 |
| 3 | orbit, — | 3026.6 | 761.3 | 252.8, coast to apoapsis | 14.68 |
| 3.05 | orbit, — | 3044.6 | 761.3 | 237.5, coast to apoapsis | 14.42 |
| 3.1 | orbit, — | 3059.4 | 761.3 | 220.8, coast to apoapsis | 14.11 |
| 3.15 | orbit, — | 3065.3 | 761.3 | 203.2, coast to apoapsis | 13.75 |
| 3.2 | orbit, insertion at T+1904 s, limit 1900 s | 2458.1 | 1904 | 196.7, Briz-M flies on | 13.32 |
| 3.25 | orbit, — | 3059.1 | 761.3 | 198.5, coast to apoapsis | 12.8 |
| 3.3 | orbit, — | 3045.0 | 761.3 | 197.8, coast to apoapsis | 12.14 |
| 3.35 | orbit, — | 3087.5 | 1462 | 181.3, Briz-M flies on | 11.27 |
| 3.4 | orbit, insertion at T+2038 s, limit 1900 s | 2169.8 | 2038.2 | 142.4, Briz-M flies on | 10.02 |
| 3.45 | failed, status failed; no targetOrbit | 3607.3 | — | 81.7, Briz-M flies on | 7.91 |

`angaraa5/sso/25` alone, `maxTurnRate` in fine steps:

| value | status, failures | Δv left | insertion (s) | URM-2's cut-off: apoapsis km, then | strap-ons' sep. γ ° |
|---|---|---|---|---|---|
| 0.25 | orbit, — | 2924.2 | 761.3 | 312.3, coast to apoapsis | 15.73 |
| 0.255 | orbit, — | 2946.4 | 761.3 | 306.7, coast to apoapsis | 15.56 |
| 0.26 | orbit, — | 2976.8 | 761.3 | 294.7, coast to apoapsis | 15.35 |
| 0.265 | orbit, — | 3010.2 | 761.3 | 278.1, coast to apoapsis | 15.08 |
| 0.27 | orbit, — | 3024.8 | 761.3 | 255.4, coast to apoapsis | 14.73 |
| 0.275 | orbit, — | 3055.3 | 761.3 | 227, coast to apoapsis | 14.24 |
| 0.28 | orbit, — | 3064.9 | 761.3 | 197.8, coast to apoapsis | 13.61 |
| 0.285 | orbit, — | 3058.5 | 761.3 | 198.6, coast to apoapsis | 12.76 |
| 0.29 | orbit, — | 3085.4 | 1471.2 | 189.2, Briz-M flies on | 11.52 |
| 0.2925 | orbit, — | 2663.9 | 1824.4 | 160.9, Briz-M flies on | 10.63 |
| 0.295 | orbit, insertion at T+2090 s, limit 1900 s | 1992.0 | 2090.5 | 122.4, Briz-M flies on | 9.35 |
| 0.2975 | failed, status failed; no targetOrbit | 3718.1 | — | 67.4, Briz-M flies on | 7.38 |

**Reading the scan.** `loftAltitude` changes nothing (every row's figures as at the base, 50 to 250 km), `pitchMin` nothing on the row, and `pitchMax` raises the path after the strap-ons (the row's peak 91 → 456 km) without bringing the strap-ons' separation off 44.6 km and 5.5°: the row is abandoned at every value from 15° to 60°, and other rows fail below 22° and at 40° and 60°. Two parameters regain it, both by turning the stack over less in the strap-on phase: the kick at or below 3.3°, and the turn rate at or below 0.2925°/s. Near the coast test's line the row passes or fails by which branch the cut-off takes and by a few seconds of the 1,900 s insertion clock (3.2°: 1,904 s; 3.4°: 2,038 s; 3.25° and 3.3° coast and pass, 3.35° burns on and passes): there a pass is an accident of the step. Below it the row coasts every time, the cut-off apoapsis rising about 15 km per 0.05°.

**Side by side**, the first values that leave the row a margin I take as enough: the URM-2 cut off on the coast branch at least 20 km over the coast test's line (about 197 km), and the next scan value either side passing on the same branch.

| | `kickAngle` 3.1 | `maxTurnRate` 0.275 |
|---|---|---|
| `sso/25`: Δv left; the cut-off apoapsis | 3,059.4 m/s; 220.8 km | 3,055.3 m/s; 227.0 km |
| the next value either side | 3.05 (237.5 km) and 3.15 (203.2 km): coast, pass | 0.27 (255.4 km) and 0.28 (197.8 km): coast, pass |
| the nearest failure | 3.2° (0.1° above): insertion 4 s late | 0.295 (0.02 above): insertion 190 s late |
| the other point-mass rows | `leo/25` −24.4, the three `gto` −1.3 to −2.6 m/s | `leo/25` −15.4, the three `gto` −1.3 to −2.6 m/s |
| the six-DOF | unchanged: it flies its own `kickAngle` 8 (`guidanceDefaultsSixDof`) | moved: its turn rate is `guidanceDefaults`' (not flown) |

**Chosen: `kickAngle` 3.1.** In the point mass the two move the other rows nearly alike (`leo/25` 9 m/s apart, of 3,460); the kick leaves every six-DOF row as it was by construction (measured: the five rows' event lists and Δv left identical), where the turn rate would move all five; and it is the parameter W-L already adjusted for this launcher. 3.15° is nearer today's but its cut-off is 6 km over the line with a failing value 0.05° above it. **The cause in one clause:** the nozzle law gives the core, held at 30 % beside its strap-ons, less thrust in the low air (group (g)), the gravity turn followed it down to a 5.5° separation, and a kick 0.4° smaller turns the stack over that much later: the strap-ons separate at 14.1° (the base's flight before (g): 12.7°) and the URM-2 cuts off on an apogee of 221 km. Two parameters were not needed. The other side of today's value is nearer its edge too: `leo/25` broke up from 3.7° (group (b)'s edge was 4.5°), so 3.1° is also 0.6° under the break-up where 3.5° was 0.2°.

**At the commit**, `-t "angaraa5 →"`: 5 of 5 pass. `sso/25` 3,059.4 m/s, insertion T+761.3 s, `evt.targetOrbit` T+4,441.1 s; the smallest margin among the other rows `gto/90` 1,711.0 before, 1,708.7 after.

**The six-DOF**, the five rows `tests/sixdof-fleet/h3-atlasv551-angaraa5-pslvxl.test.ts` flies for it, at the base and at the commit: 5 of 5 in orbit with no failure at both, every event list and Δv left identical (it flies `kickAngle` 8).

### No other launcher moves: the probe

`tests/fixtures/astro/evidence/wl-time/flights.test.ts.txt`, `WL_ROUNDS=1 WL_PARTS=fleet,placement,lessons,apollo`, in two scratch worktrees (`adjust/wt-base` at `9f1d9500`, `adjust/wt-tree` the same with this commit's `vehicles.ts`), base then tree; `adjust/probe-base.json`, `adjust/probe-tree.json`. **24 of 27 hashes the same; the three that move are the two launchers' rows**, and the placement, lesson and Apollo parts are equal in every figure but the times.
- `h2a202/leo/50`: SECO 0.02 s earlier, `evt.targetOrbit` T+3,530.5 → 3,531.4 s, the physical apsides within 1.4 m, Δv left +0.2 m/s; the same five debris pieces, impact points within 0.005°.
- `angaraa5/leo/25`: accepted at both; `evt.targetOrbit` T+3,952.6 → 3,984.8 s, apsides 496.3 × 503.4 → 496.0 × 503.6 km, node 137.4° → 135.2°, Δv left −24.4 m/s, max-Q 25.4 → 24.0 kPa; the same eight pieces, the strap-ons' impact about 2.6° east.
- `angaraa5/leo/50` (excluded, failed at both): at the base it breaks up at T+188.7 s (`evt.structuralFailure`, q 46 kPa, before its strap-ons separate); at the commit **it no longer breaks up**: the strap-ons separate, the core cuts off at T+330.7 s, and the flight ends failed at T+782.9 s (`status failed`, `no evt.targetOrbit`), eight debris pieces where there were none. No NaN, and no break-up that was not there.

### Where else the launchers are flown

At the commit, one run, 24 files, `--maxWorkers=1`: `watch-missions-flights-g` (Angara-A5's first flight) and `-z` (H-IIA's Hayabusa2), `watch-missions`, `historical-vehicles`, `ascent`, `mission` (the autotune), `design-warnings`, `build-catalogue-matrix`, `fx3-catalogue-load`, `satellite-catalogue`, `panel-historical`, `range-safety`, `fairing-rule`, `exhaust-trails`, `d06-satellite-spec`, `data-consistency`, `design-budget`, `design-build-tour`, `design-remix`, `design-stage-table`, `parts`, `i18n`, `rigid-flex-golden`, `d01-vehicles-identity`. **6,708 cases: 6,697 pass, 11 fail, every one in the known-failing file with its first error line**; no case that passed at the base fails. The lessons' bank names Angara-A5 only as a picture (`b-vehicle-similar`); it flies neither launcher. `tests/panel-verdict.test.ts`: 18 of 19 at the commit against 17 at the base: `never fails a row the acceptance suite flies` passes (at the base it named `angaraa5/sso/25`, "the probe says it does not reach orbit"); the corridor case fails as listed.

### The rest

`npm run typecheck` exit 0; `node --test tests/verification/*.test.mjs` 127 of 127; `npm run build` exit 0 and `node scripts/bundle-budget.mjs` red exactly as the base built the same hour (`precache code` 11,356.8 kB, 44.8 kB over; `other chunks` +42.3 kB; the initial load 3,938.2 kB): no size moves.

**Sizes:** `src/data/vehicles.ts` +16 −5 (two values and their comments); this section; the fragment's line.

**Runs:** the scratch probe 26 times in the point mass (5 and 12 rows at the base, 5 coarse scans each, 2 fine scans each, 2 candidate sets each, 5 and 12 rows at the commit), 5 times in the six-DOF (each launcher's rows at the base and at the chosen value, and one timing flight: 35 six-DOF flights); `fleet-defaults` filtered to each launcher at the base and the commit (4 runs) and to the trim case (1); `panel-verdict` at the base and the commit; the W-L probe twice; the 24 files once; typecheck, the verification tests, two builds.

**Not run and not checked:** `npm test`, the whole of `fleet-defaults`, `d01-fleet-fingerprint`, `tests/heavy/`, `tests/sixdof-fleet/` as files (their rows flown by the scratch test instead, the six-DOF wind case not), the browser, `tests/validation/*`. The two adjustments are not checked against other launch dates or payloads than the grid's; the `evt.burnPredictionUnavailable` band that bounds both H-IIA candidates (a forecast the planner could not make, with 11 to 141 m/s aboard) is a finding, not looked into.

### The two launchers' default guidance: hand-off (the orchestrating session, 2026-12-11)

On `wl-adjust` the implementer's commit is `81dc4bc1` (large tier): `src/data/vehicles.ts` (+16 −5), its section above, the fragment's line. Checked by the orchestrating session:

1. **The diff, read line by line.** Two values and their comments, nothing else under `src/`: H-IIA 202's `pitchMax` 35 → 36 and Angara-A5's `kickAngle` 3.5 → 3.1. Each launcher has one parameter changed, as the owner's answer of 2026-12-10 asks ("ข้อ 2 เลือก ข."); no test, fixture or bound is touched.
2. **The whole of `tests/fleet-defaults.test.ts` at the commit,** run by the orchestrating session (384 s): 164 cases, 161 pass, 3 fail. **The acceptance grid: 131 of 131 rows** (129 before). The three that fail are on the list and fail as they did, to the digit where they print one: the dedicated mission of Sputnik's launcher, Vega-C's AVUM+ deviation, and the direct-insertion grid (Soyuz-2.1a, 3.5806368442261487 against 3). The three cases that named the two rows now pass: the rows themselves and `a retrograde apsis trim moves the apsis it was aimed at`, which flies `h2a202/iss/90`.
3. **The probe at the commit,** run by the orchestrating session: equal to the implementer's in every value (27 of 27 hashes; 3,476 values). Against the flights of the head before it (K2's prediction, which the head flies in every value): **24 of 27 hashes the same; 134 values differ and every one belongs to three rows of the two launchers** (`angaraa5/leo/25` 66, `angaraa5/leo/50` 27, `h2a202/leo/50` 41). The gate stays 21 of 27. The placement flights, the lessons and Apollo 11 are the same in every value.
4. **The failures by `evt.burnPredictionUnavailable` beside H-IIA's chosen value are not K2's.** The scan found the row failing with propellant aboard right beside the values that fly: `pitchMax` 35.25° and 35.5° (11 and 50 m/s left), `kickAngle` 4.6° to 4.95° (85 to 141 m/s left). The longer forecast step of K2 was the first suspect, so the orchestrating session flew `h2a202/iss/90` at `pitchMax` 35, 35.25, 35.5 and 36 and at `kickAngle` 4.5, 4.75 and 5 on the tree before K2 (`234de8ee`) and on the head with it (`9f1d9500`): **the same status, the same failures, the same Δv left and the same event times at all seven values.** It is the planner finding no solution for the burn after the first two, which ends the flight in the orbit it has with a warning (`evt.burnPredictionUnavailable`): the base's behaviour, its code unchanged from `ef375870`. *(Corrected on 2026-12-11 after Task 3's review: this point first said that ending came with group (i) and that the flight flew a guess before. Group (i) changed `rendezvous/plan.ts` and `sim/rendezvous.ts` only. Whether the base has the same bands of guidance was not flown: the two trees compared here are before and after K2.)* It is carried to the owner as a finding of its own (ruling 3).
5. **Angara-A5's four rows filed beyond capability,** flown by the orchestrating session at the base and at the commit, because the probe showed one of them ending otherwise: all four still fail, each with the same negative ascent margin as before (−735 to −1,533 m/s: the rule they are filed under holds, and its case passes). How they end moves with the kick:

| row | at `9f1d9500` | at the commit |
|---|---|---|
| `angaraa5/leo/50` | breaks up at T+188.7 s, peak 31 km | no break-up; strap-ons and core spent, the insertion abandoned at T+782.9 s, peak 140 km, eight pieces |
| `angaraa5/leo/90` | breaks up at T+144.6 s, peak 20.8 km | breaks up at T+164.3 s, peak 25.4 km |
| `angaraa5/sso/50` | breaks up at T+174.7 s, peak 28.2 km | breaks up at T+291.9 s, after the strap-ons leave, peak 45.6 km |
| `angaraa5/sso/90` | breaks up at T+140.3 s, peak 19.8 km | breaks up at T+156.0 s, peak 23.5 km |

6. **The implementer's other runs, read:** the two launchers' six-DOF rows (twelve and five) in orbit at the base and at the commit, Angara's identical; 24 files where the launchers are flown, 6,708 cases with 11 failing, all on the list; `panel-verdict` 18 of 19, its case `never fails a row the acceptance suite flies` passing now that the row flies; `typecheck` clean; no size moves. The six-DOF rows were not flown again by the orchestrating session: the six-DOF hash file is its next step, and the fleet suite is the head run's.

**Ruling.**

1. **Accepted, and frozen.** Each row is regained by one value of the launcher's own default guidance and no row is lost. Neither launcher's default guidance is adjusted again in W-L; a row of theirs that a later step loses is pinned by name, as the owner's answer says.
2. **How much room the values have, as measured, for the owner to see.** H-IIA's row passes at every `pitchMax` tried from 35.75° to 45° and fails 0.5° under the chosen 36°; its margin is 86 m/s (29.9 m/s before group (e)), and `h2a202/leo/90` pays 25 m/s for it (301 m/s left; 260 in the six-DOF). Angara's row passes at every `kickAngle` tried from 2.5° to 3.15° and fails 0.1° above the chosen 3.1°, where the insertion comes 4 s past its 1,900 s clock; between 3.2° and 3.4° it passes or fails with the step. The seat chose, of the values that pass with the next scanned value passing on either side, the one that moves the other rows least; no realism is claimed for either figure.
3. **A finding for the owner, not fixed here:** on `h2a202/iss/90` there are bands of guidance, next to the values that fly, where the flight ends off its target with 11 to 141 m/s aboard because the planner has no solution for its next burn (point 4). It is not this step's and not K2's, and the ending itself is the base's (point 4, as corrected). The default now stands 0.5° from one such band.
4. **Text that no longer describes the flights, for the re-record table:** the reason `tests/fleet-harness.ts` files Angara-A5's four heavy rows under ("the trajectory flattens at 32 km and the vehicle breaks up by T+146-202 s") was already off at the base (T+140 to 189 s, 20 to 31 km) and is now wrong for `leo/50`, which is abandoned at T+783 s without breaking up. No assertion reads it; a reference author corrects it with the re-record.
5. **Pinned figures that move with this step,** all on the list already: the fingerprint's hashes of `h2a202/leo/50` and `angaraa5/leo/25` (K2 moved 26 of the 27; these two move again), and whatever the heavy and fleet suites pin for the two launchers, which the head run records.

**The run on `9f1d9500`, for the record:** CI's run [48739883479](https://github.com/ROYIN001/Orbitlab/actions/runs/48739883479), a commit of documents: 427 files, 44 fail; 11,418 cases, 117 fail (34, 58 and 25), the cases of K2's hand-off run one for one with the same first line each; `build` red at the budget step only (44.8 kB over).

The hand-off run is CI's on the head this is pushed with. Expected: the 117 cases less the three that named the two rows, and `panel-verdict`'s; the fingerprint's two hashes failing on other figures; a failing case outside the list is looked into before anything else.

## Task 3, "Then", item 3: the six-DOF hash file, and the two cross-checks (the orchestrating session, 2026-12-11)

*Run by the orchestrating session on its own machine, 10:05 to 11:30 UTC, at `9be77e03` and at the base commit `ef375870`, one thing at a time with `--maxWorkers=1`. The instruments are scratch tests kept as evidence in `tests/fixtures/astro/evidence/wl-cross/` (each copied into `tests/` of a tree for its run and removed after), and every table below is in that folder's `results.txt`. Nothing under `src/` or `tests/` is changed by this section. The cross-checks are the two the plan moved out of Task 1 (§6): measured, reported with their method and ruled on; neither is a pre-registered bound.*

### The default guidance's hand-off run

CI's run [48760518062](https://github.com/ROYIN001/Orbitlab/actions/runs/48760518062) on `9be77e03`. `typecheck` green; `build` red at the budget step only (`precache code` 44.8 kB over, unchanged). All three shards finished (1,332 s, 839 s and 995 s): 427 files, 44 fail; 11,418 cases, **113 fail** (34, 58 and 21). They are the 117 of the run before less the four that named the two rows, which pass: the acceptance grid's `h2a202/iss/90` and `angaraa5/sso/25`, `a retrograde apsis trim moves the apsis it was aimed at`, and `panel-verdict`'s `never fails a row the acceptance suite flies`. Three of the fingerprint's hashes fail on other figures (`h2a202/leo/50`, `angaraa5/leo/25`, and the excluded `angaraa5/leo/50`, the three rows the probe showed moving), and `design-ratings`' wall-clock case names another rating again. No case is new. The two launchers' step stands as ruled.

### The hash file, once

`tests/heavy/sixdof-fingerprint.test.ts` (21 catalogue vehicles, each its `leo` row at 50 % payload, six-DOF in the flex goldens' crosswind, the first 160 s), at `9be77e03`, alone: 22 cases, 1 passes (one row for every vehicle) and **21 of 21 hashes differ from the pinned ones**, as they must: every six-DOF flight now flies the flight's field, its air and the ellipsoid's ground. 249 s for the 21 flights. The 21 hashes flown are in `results.txt` (§1); they are rows of Task 4's re-record table, taken there from the head run.

A hash says that a flight moved and nothing else, so the same 21 missions were flown again by an instrument (`sixdof-160s.test.ts.txt`, the hash file's own mission builder and stepping) at the base and at the head, for their outcomes and figures.

- **No flight breaks up in its first 160 s, at the base or at the head.** All 21 are in `ascent` at T+160 s at both; every state is finite.
- **The events are the same keys in 20 of 21.** Angara-A5 gains `evt.nozzleSeparation` at T+17.5 s (group (g): the core's nozzle, throttled beside its strap-ons). On the other 20 the event that moves most moves by 0.05 to 2.7 s (Starship's max-Q, 52.3 to 49.6 s).
- **How far, at T+160 s, head against base** (each flight's own altitude and speeds):

| | median of the 21, absolute | largest |
|---|---|---|
| altitude | 379 m | −4,851 m (`angaraa5`, the nozzle law) |
| inertial speed | 4.4 m/s | +35.7 m/s (`sputnik8k71ps`) |
| radial speed | 4.7 m/s | −149 m/s (`angaraa5`) |
| the axis from the radius | 0.37° | −4.9° (`sputnik8k71ps`) |
| mass | 0 kg | −1,340 kg (`falconheavy`, the limiter counting the tail-off); Starship +483 kg (+9,067 kg at T+60 s, Raptor on its other exit) |
| peak dynamic pressure | 0.05 kPa (under 0.6 kPa on 20) | +1.7 kPa (`angaraa5`, 26.5 to 28.2 kPa) |

### Point mass against six-DOF

`models.test.ts.txt`: `falcon9/leo/50`, `ariane64/gto/50` and `vegac/sso/50`, the point mass as the fleet suite flies it and the six-DOF as the probe flies it (calm wind), each stopped after T+161 s; at T+60, T+120 and T+160 s the state of each is the cubic Hermite interpolant of the two steps that bracket the mark (no step is shortened to land on it). No zero angle of attack is imposed. Six-DOF minus point mass:

| flight | mark | base: distance, speed difference, planes apart | head: distance, speed difference, planes apart |
|---|---|---|---|
| `falcon9/leo/50` | T+60 s | 842 m, 41.7 m/s, 0.07° | 829 m, 41.0 m/s, 0.50° |
| | T+120 s | 4,777 m, 84.4 m/s, 0.10° | 4,779 m, 125.6 m/s, 4.11° |
| | T+160 s | 7,157 m, 174.3 m/s, 0.20° | **11,734 m, 350.4 m/s, 6.22°** |
| `ariane64/gto/50` | T+60 s | 179 m, 11.8 m/s, 0.03° | 166 m, 11.1 m/s, 0.01° |
| | T+120 s | 11,525 m, 376.7 m/s, 0.05° | 11,717 m, 376.9 m/s, 0.03° |
| | T+160 s | 26,192 m, 338.1 m/s, 0.02° | 26,407 m, 338.8 m/s, 0.01° |
| `vegac/sso/50` | T+60 s | 176 m, 11.0 m/s, 1.35° | 156 m, 9.3 m/s, 1.11° |
| | T+120 s | 5,151 m, 143.7 m/s, 2.28° | 5,231 m, 143.0 m/s, 2.23° |
| | T+160 s | 9,500 m, 84.3 m/s, 0.56° | 9,493 m, 81.3 m/s, 0.55° |

Two of the three keep their difference within 2 % at T+120 and T+160 s (and are 13 to 20 m nearer at T+60 s): the models stand as far apart as they did, which is the difference of their pitch programmes and of an attitude that has to be turned. **Falcon 9's difference grows, and all of the growth is across the plane** (across-track +9,760 m and +304 m/s at T+160 s; −196 m and −10 m/s at the base): the two models leave the Cape on headings 6° apart.

### What Falcon 9's row showed: the kick leaves the ground heading off the plan

Diagnosed with `heading.test.ts.txt` (the plan's fields and the Earth-relative heading flown, both models).

- **The plan.** `falcon9/leo/50` asks for the site's lowest inclination. At the base the plan's launch azimuth over the ground was 88.14° (the pad's 28.56° taken as geocentric); at the head it is 86.17° (the pad's geocentric latitude, 28.40°, group (b)). North of east at both.
- **The base flew neither model on it.** Point mass 95.1° at T+20 s, 98.5° at T+90 s; six-DOF 93.6° and 95.9°: both 5 to 10° south of the plan. On the sphere with a central field a vertical rise drifts toward the equator in the rotating frame (the centrifugal term, 0.014 m/s²), and a kick of 1.5° starts the turn with only 2 m/s of horizontal speed.
- **The head flies the six-DOF near it and the point mass across east.** Six-DOF 86.1° at T+20 s, 89.1° at T+90 s, 87.2° at T+150 s. Point mass 86.0°, 92.6°, 94.3°: it crosses east, and the closed loop, which flies to the inclination from wherever the vehicle is, takes the southern node.
- **The cause is the kick of group (e)** ("from the plumb line into the plane", `guidance.ts`, `leaned(1 − f)`): over the kick the vertical it is measured from loses the plumb line's lean across the flight plane, ε⊥ (0.16° at the Cape), so the thrust leans across the plane toward the equator by ε⊥ while the kick itself is 1.5° (point mass) or 3.5° (Falcon 9's six-DOF). In the local-level frame the velocity then leaves the kick about atan(ε⊥ / sin kick) off the planned heading: 6.1° and 2.6°, against 6.0 to 6.4° and 2.2 to 2.9° measured. The turn follows the velocity, and nothing in the local-level frame pushes it back.
- **A scratch experiment, not in the code** (`kick-plumb.diff.txt`: the kick kept about the plumb line, `leaned(1)` at its two sites, switched by `WL_KICK=plumb`): point mass 85.3 to 85.6° at T+70 to T+90 s and 86.5° at T+150 s; six-DOF 86.0 to 86.3° and 86.6°. Both on the plan, and the two models' planes 0.06° apart at T+160 s (6,769 m, 171.9 m/s).

**Over the fleet.** The heading at T+90 s less the plan's azimuth, for the probe's 27 rows in both models, at the base, at the head and with the experiment (`results.txt`, §5; the measure is good to about 0.3°). Over the 22 rows that fly a kick (the two Sun-synchronous rows and Soyuz-2's three stored-programme rows apart):

| | point mass: median, largest | six-DOF: median, largest |
|---|---|---|
| base | 3.6°, 16.9° (`saturnv`) | 4.7°, 25.8° (`saturnv`) |
| head, as committed | 2.3°, 8.6° (`longmarch2d`) | 2.0°, 8.5° (`longmarch2d`) |
| the kick about the plumb line | 0.6°, 1.6° (`sputnik8k71ps`) | 0.3°, 1.1° (`angaraa5`) |

At the head seven launchers, each with a kick of 1.5°, are 5.1 to 8.6° off their planned azimuth in the point mass (Long March 2D, Saturn V, Falcon Heavy, Falcon 9, Starship, H3, Long March 5); W-L has halved what the base flew, and the experiment brings every one within 1.6°. Soyuz-2's programme rows are within 0.5° at all three. The two Sun-synchronous rows are about 7° off their plan at all three alike (`pslvxl/sso/50` +7.3°, `vegac/sso/50` −6.9°): not the kick and not W-L's; **not looked into**.

**What the experiment costs, measured on the scratch tree** (`results.txt`, §3 and §6):

- `tests/fleet-defaults.test.ts`: 164 cases, 161 pass, the same three of the list fail; **the acceptance grid 131 of 131**.
- The probe against the head's flights: 24 of 27 hashes move; **the gate stays 21 and no verdict changes**; the Δv left on the accepted rows moves by −1.7 to +2.0 m/s, `angaraa5/leo/25` by +34.1; the physical perigee by a median of 4.4 m (largest −922 m, Starship), the apogee by 28.6 m (largest +5.6 km, `sputnik8k71ps`), the inclination by 0.004° at most, and the node of a free-node row by up to 15.8° as it comes back to the planned side.
- The 21 six-DOF flights' first 160 s: no break-up, the same event keys in all 21, the altitude at T+160 s within a median of 13 m (largest −191 m, `vostok8k72k`).
- **The two launchers' adjustment is still needed and still enough.** With the experiment and their guidance as it was, `h2a202/iss/90` (`pitchMax` 35) and `angaraa5/sso/25` (kick 3.5°) still fail; with the adjusted values all twelve and all five rows pass (`iss/90` 84.1 m/s; `sso/25` 3,060 m/s; Angara's `gto/25` gives up 83 m/s and keeps 3,372).

This changes every answer of a flight that flies a kick, so it is not the orchestrating session's to choose. **Put to the owner on 2026-12-11** with two options: the kick made about the plumb line now, as a group of its own (a reference author's case, an implementer, the grid and the probe by the orchestrating session, a hand-off run), before the head run and the re-record; or group (e)'s kick kept as written and the deviation recorded for a later package. Nothing is changed in the code until the answer.

### Open loop

`open-loop.test.ts.txt`, at the head, the four flights of the plan's measurement 4b (`falcon9/iss/50`, `soyuz21a/iss/50`, `ariane64/gto/50`, `vegac/sso/50`; the Soyuz row is filed under the architecture exclusions and ends off its target at T+491.9 s, as it did). **Method.** `rk4Step` and `pointMassAcceleration` are wrapped by module mocks that call the real functions, so each flight is the flight as flown. After every step the vehicle's own integrator calls are picked out as the chain that leads from the state before the step to the state after it, bit for bit; every step of the four flights has one (3,121 to 7,016 steps, one call each; none without a chain). A reference then integrates the same force closure over each call's own interval with DOP853 (the repository's `src/astro/propagate/dop853.ts`, SciPy's tableau, held against SciPy by the Orbit side's tests), adaptive inside the interval and never across a step's boundary, at a relative tolerance of 1e-13 with 1e-7 m and 1e-10 m/s absolute (measurement 4b's), from the flight's state at its first integrated step after lift-off. It is open loop: each closure holds the thrust, the attitude, the mass and the mass flow its step flew with. Three references: **A**, the closure as the step holds it, the air above 86 km held at the step's start included (the integration alone); **B**, the same closure made again with the air asked at every evaluation (the integration and K2's hold together); **A2**, as A at tolerances a hundred times looser, to show how far the reference itself can be trusted.

The flight minus the reference:

| flight | at the last cut-off of the ascent: A | B | at the flight's end: A | B | A against A2 at the end |
|---|---|---|---|---|---|
| `falcon9/iss/50` | T+514 s: 1.16 mm, 3.0e-6 m/s | 19.3 mm | T+3,150 s: 26.9 mm, 2.8e-5 m/s | 0.67 m, 7.0e-4 m/s | 0.6 mm |
| `soyuz21a/iss/50` | T+491 s: 5.81 mm, 1.5e-5 m/s | 4.77 mm | T+492 s: 5.83 mm | 4.79 mm | 0.9 mm |
| `ariane64/gto/50` | T+790 s: 5.80 mm, 1.1e-5 m/s | 37.1 mm | T+7,085 s: 37.1 mm, 4.6e-5 m/s | 1.43 m, 1.6e-3 m/s | 6.3 mm |
| `vegac/sso/50` | T+339 s: 0.68 mm, 2.2e-6 m/s | 8.45 mm | T+3,198 s: 21.2 mm, 2.0e-5 m/s | 0.61 m, 6.2e-4 m/s | 2.8 mm |

Reading: the flight's own integration stands 0.7 to 5.8 mm from the reference at its last ascent cut-off and 21 to 37 mm after a coast of 2,600 to 6,000 s, which is the coast case's own figure (0.025 m over 6,050 s at 10 s steps). Measurement 4b found 3 µm on the old flight, whose field was central and whose coasts were conics; the field and the air now vary inside a step. With the air asked at every evaluation the flight is 8 to 37 mm off at the cut-off and 0.6 to 1.4 m at its end: that is K2's hold, as it was measured before it was chosen (no orbit by more than 1.6 m).

### Ruling

1. **Item 3 is done.** Every six-DOF hash moves; no flight breaks up; the figures are above. The 21 hashes are re-recorded at Task 4 from the head run.
2. **Point mass against six-DOF:** unchanged on two flights; on the third it found that the kick of group (e) leaves the ground heading 5 to 8.6° off the plan's azimuth on seven launchers (half of what the base flew, for another cause), and that the two models can then fly opposite nodes. With the owner, as above. If the kick is kept, this is recorded as a known deviation with these figures.
3. **Open loop:** millimetres at the cut-off and centimetres after an orbit's coast for the integration alone; up to 1.4 m at the end of a transfer coast with the held air, inside what the owner took with K2. Nothing is stopped.
4. **The two Sun-synchronous rows fly about 7° off their plan's azimuth at the base and at the head alike.** Not W-L's and not examined here; it goes to the owner's list with the kick.
5. **Not run:** the heavy suite beyond the one file, the fleet suite, the browser; the cross-checks at any commit between the base and the head; the six-DOF in the open-loop check (it is the point mass's, as 4b was).

## Task 3, "Then", item 4: the size [D-38] (the orchestrating session, 2026-12-11)

*Measured by the orchestrating session at the base commit `ef375870` and at the head (`fa6caccc`, the code of `9be77e03`), each in a scratch worktree: `npx vite build`, then `node scripts/bundle-budget.mjs` on the build's log; a second build of each with `--sourcemap`, whose maps give every chunk's bytes to its source modules; and the head built once more after `npm run snapshots` (every source answered: space weather as of 2026-12-11 06:00 UTC, the Earth-orientation table 3,273 days, the satellite catalogue). The tools and every table are evidence in `tests/fixtures/astro/evidence/wl-size/` (`tables.txt`). kB of 1,000 bytes, raw. `budgets.json` is not touched: a ceiling is raised on the owner's word only.*

### The groups against their ceilings

| group | base | head | change | ceiling | head against it | the head with the refreshed data |
|---|---|---|---|---|---|---|
| `precache code` | 11,307.8 | 11,356.8 | **+49.0** | 11,312.0 | **+44.8 over** | 11,358.3 |
| `other chunks` | 2,363.2 | 2,410.3 | +47.1 | 2,368.0 | **+42.3 over** | 2,411.8 |
| `precache data/` | 1,118.8 | 1,118.8 | 0 | 1,394.0 | 275.2 unused | 1,120.5 |
| `precache` (code and data) | 12,426.6 | 12,475.6 | +49.0 | 12,706.0 | 230.4 unused | 12,478.8 |
| `th-*.js` | 764.6 | 766.3 | +1.7 | 765.0 | **+1.3 over** | 766.3 |
| `ru-*.js` | 598.5 | 599.7 | +1.2 | 599.0 | **+0.7 over** | 599.7 |
| `index-*.js` | 2,116.5 | 2,115.0 | −1.5 | 2,151.5 | 36.5 unused | 2,115.0 |
| `flight.worker-*.js` | 4.5 | 4.6 | +0.1 | 5.0 | 0.4 unused | 4.6 |

Every other named group is as at the base to 0.1 kB. Reported only: the start load (the page and what it links) 3,909.5 → 3,938.2 kB (+28.7; 34 → 35 files); `precache code` compressed, +15.0 kB by gzip and +12.4 kB by brotli. The S20 rule's target (S20:170) is 40 kB added to the flight core: **W-L adds 49.0 kB in all, about 47 of them in the flight's own chunks** (3.7 of those moved out of `index`), so the target is passed and the rule sends the figures to the owner.

### Chunk by chunk (+48,932 B)

| what | chunks | bytes |
|---|---|---|
| **the forecast in the code** (answer 23.ข: the flight builds its solar indices from the bundled history and the forecast) | `flight-data-*` new: `public/data/space-weather.json` and 167 B of code | +16,539 |
| **the flight's own code** | `mission-*` +14,876: the nozzle law and its table (`physics/nozzle.ts` 3,911, `data/nozzles.ts` 4,055, group (g)), `flight-earth.ts` 3,089, `vehicle.ts` +2,022. `simulation-*` +11,342: `orbit/solar-series.ts` 3,663 (out of `index`, below), `simulation.ts` +2,800, and eleven files by 340 to 770 B each (the coast, staging, the rendezvous, the allocation, the debris, the burns, the guidance) | +26,218 |
| the base's own chunks, dealt again | `eop-table-*` 159,740 → 94,855, with `msis-*` (42,482) and `propagate-*` (24,586) new beside it: NRLMSISE-00 moved from `astro/propagate` to `astro/base` at the same size (30,080 → 30,313 B), the fast field +494 B, `base/air.ts` 506 B | +2,183 |
| wording, three languages | `th-*` +1,641, `ru-*` +1,207, English inside `recheck-*` +1,237 (the notes of groups (g) and (i), and the re-check's note) | +4,085 |
| small | `ltan-*` new 916; `orbital-*` +955; `readiness-core-*` +656 (the design warnings); `kepler-*` +295; six workers +34 to +37 each and `flight.worker-*` +140; `rolldown-runtime-*` new 158; fourteen chunks by 1 to 146 B | +4,025 |
| gone or smaller | `index-*` −1,420 (`solar-activity.ts` −3,173, the series' code now in `simulation-*`); `ephemeris-series-*` gone −1,355; `real-sky-*` −729; `geodesy-*` gone −583 (in `eop-table-*` now); four chunks by 3 to 13 B | −4,118 |

### What the plan says the start load must not hold

| | where it is at the head | in the start load? |
|---|---|---|
| `src/physics/flight-data.ts` | `flight-data-*` | **no**: the page asks for it with `import()` at three places; the six flying workers import it outright |
| `public/data/space-weather.json` | inside `flight-data-*` (and still a file of `precache data/`, which the Orbit side fetches) | **no** |
| `src/data/solar-daily.json` | `solar-daily-*`, 207.0 kB, as at the base | **no** |
| `src/orbit/solar-series.ts` | `simulation-*`, 3,663 B of code and no data | yes, as its code was at the base, inside `solar-activity.ts` in `index-*` (3,809 → 636 B there): moved, not added |

**The Orbit side's lazy history chunk** (answer 23.ข's question) is where it was: `solar-daily-*` is still a chunk of its own, loaded by the Orbit side when first needed (`solar-activity.ts:60`) and now also imported by `flight-data-*`. The Earth-orientation table is in the start load by design since PA-P, one copy (`eop-table-*`). New in the start load by name are `msis-*`, `propagate-*` and `ltan-*`; the first two are bytes that were inside `eop-table-*` at the base.

### The refresh (answer 19.ข)

The deploy refreshes the data before it builds. Against the head built with the committed data, the head built with today's: `eop-table-*` +1,811 B (76 more days of the table, 23.8 B a day, R-21's figure), `flight-data-*` −277 B (the forecast's window), nothing else; +1.5 kB of code in all. A Pages build therefore stands 1.5 kB above a pull request's today, and gains about 0.7 kB a month.

**The flights move with the refreshed data, and this is new with W-L.** The probe at the head, flown with today's data against the committed data (`tables.txt`, §8): **all 27 fleet hashes differ**; the gate stays 21 and no verdict changes; the physical apsides move by a median of 2.4 and 2.7 cm, the Δv left by 2e-7 m/s; three rows move further where a decision falls the other way (`electron/leo/50`: the target reached 395 s later, perigee +161 m; `sputnik8k71ps/leo/50`: apogee +6.0 km). The placement flights and every lesson flight move; Apollo 11 (1969) does not. The fleet flies on 2026-09-15: its indices come from the committed history, but the 81-day mean around that day reaches past the history's end (2026-09-25) into the forecast file, and the table's last days are revised by each refresh. Before W-L no flight read either file.

**The Pages journey `recheck` was not run: it is held.** The runner lists it as "held, not run: the teaching tools are held back (owner, 2026-10-17)" and the orchestrating session did not lift the hold. In its place the same check was made in Node (the `check_results` call of `tests/recheck.test.ts`, its whole answer written out) with the committed data and with today's. The counts cannot show anything yet: at the head all six records differ from the fixture either way, W-L's flights having moved (a row of the re-record table). The values do: **11 of the answer's values move with the data** (`tables.txt`, §9). The fixture's class is dated 2026-10-06, after the committed history's end, so its flights read the forecast outright: one failed flight's Δv left goes from 25.65 to 23.59 m/s (8 %, its tolerance 1 %), an expected period by 1e-5, the rest by 1e-6 or less.

### Ruling, and what goes to the owner

1. **The table is the owner's to sign.** The orchestrating session's proposal keeps the `precache` total where it is and moves 50 kB of the data side's unused room to the code side, as #302 did: `precache code` 11,312 → 11,362 (3.7 kB over today's Pages figure, about 150 days of the table's growth), `other chunks` 2,368 → 2,415 (3.2 kB over it), `precache data/` 1,394 → 1,344 (223.5 kB still unused), `precache` 12,706 unchanged, `th-*.js` 765 → 767, `ru-*.js` 599 → 600. The named reason: W-L's flight base, by the table above. The other ways: raise the total by the same 50 kB and leave the data side its room; or raise nothing and take size out first, where the one piece above 8 kB is the forecast in the code (16.5 kB), which answer 23.ข put there.
2. **`src/orbit/solar-series.ts` in the start load is accepted:** code that was already there under another module's name, 3.7 kB, no data. The three things the plan's list is about (the flight's data module, the history, the forecast) are out of it.
3. **How Pages judges the re-check** (the plan's stop). Nothing on Pages asserts those counts today: the journey is held, and Pages' unit shards run with the committed data. When the teaching tools return, the journey will meet, on a refreshed build, records flown with other data than the build's: the re-check's `dataDiffers` note is made for exactly that, and the journey must then hold its counts on a build with the committed data and judge the records whose data differ apart. That is a change to a journey, a reference author's, made when the hold is lifted; it is on the owner's list from today.
4. **For the owner, before the merge:** Pages runs its browser journeys on the refreshed build, and W-L's flights are not the same there as on a pull request's build. The journeys' one run on CI after the signature flies the committed data and cannot see it. The orchestrating session recommends one more run of the journeys, on a build made after `npm run snapshots`, in a session of its own, before the pull request merges.
5. **Not measured:** the sizes at any commit between the base and the head (each group's report has its own); the browser's memory or load time; the journeys on a refreshed build (point 4).

### The run on `fa6caccc`, and what it adds to the question of the time limits

CI's run [48773191315](https://github.com/ROYIN001/Orbitlab/actions/runs/48773191315) on `fa6caccc` (the section before this one and its evidence; no code). `build` red at the budget step only, the four groups above. All three shards finished (753 s, 1,028 s and 1,347 s): 428 files, 48 fail; 11,433 cases, **117 fail** (34, 58 and 25); one file and 15 cases more than the run before are main's `tests/astro-tools-relative.test.ts` (#311), which CI's merge ref carries and which passes. The failures are the 113 of the run before and **four time-outs on shard 3, whose runner was a third slower than the one before it** (1,347 s against 995 s). No assertion is new.

| case | its limit | on this run | on the three runs before |
|---|---|---|---|
| `tests/ascent.test.ts`, Soyuz-2.1a with a 7.15 t crew ship | 30 s | 31.2 s | 18.9, 19.2, 26.4 s |
| `tests/explore.test.ts`, "lightens an overloaded Soyuz …" | 5 s | 6.9 s | 3.6, 3.4, 4.2 s |
| `tests/astro-wl-ltan.test.ts`, (iii) | 5 s | 5.5 s | 2.9, 3.1, 3.9 s |
| `tests/satellite-diagrams.test.ts`, "every template's diagrams carry its figures exactly …" | 5 s | 5.6 s | 1.8, 3.2, 2.6 s |

The first two were on the slow list before the speed work and came back; the last two are new names, each a case that runs at 40 to 80 % of the default limit on an ordinary runner. With the four cases that fail on every run (the section "the speed after the work, measured again"), this is what the suite looks like at the speed the owner took: across the twelve shard runs since K2, one slow runner added four time-outs, and other cases stand as near their limits (`d06-satellite-verdict`'s "offers the rockets that can fly it", 56.4 s of 60 s on one run; `ascent`'s Electron, 20.9 s of 30 s). The question on the limits, which is with the owner, is therefore put again with this beside it: the four cases alone would leave the suite failing now and then on a slow runner.

## Task 3's independent review (the orchestrating session, 2026-12-11)

The plan's step after "Then": an independent review of Task 3, one fix round, a re-review. **Two reviewers were seated where the plan says one,** because Task 3's range (`0dddd5de..c73d6e51`, from Task 2's gate to the head) changes 105 files under `src/`. Each was read-only, large tier, in a worktree of its own at `c73d6e51`, with a scope of its own and the points the earlier hand-offs had set aside for the review; neither was given a conclusion to confirm. Reviewer 1 read the flight's physics that both models share (the flight's Earth and its data, the simulation and its forces, the guidance, the planner, the mission, the base's files, the `astro-wl` cases). Reviewer 2 read the six-DOF, group (j)'s callers, the lessons, the design tool, the stored record, the change map and the other tests. The orchestrating session then read every finding against the code and measured the ones that can be measured.

### The run on `c73d6e51`, for the record

CI's run [48777536786](https://github.com/ROYIN001/Orbitlab/actions/runs/48777536786), a commit of documents and evidence: 428 files, 44 fail; 11,433 cases, **113 fail** (34, 58 and 21), the cases of the default guidance's hand-off run one for one with the same first line each; the four time-outs of the slow runner before it are gone (shard 3 took 982 s; 1,347 s then). `build` red at the budget step only (44.8 kB over). This list of 113 is what the fix round is read against.

### The findings, each checked

| | finding (the reviewer's class) | checked by the orchestrating session | ruled |
|---|---|---|---|
| 1 | **The pitch-over kick leaves the ground heading off the plan** (reviewer 1: blocking; reviewer 2: a note). The cross-check's finding of the section before this one. Reviewer 1 adds that an existing case pins the design as written: `tests/astro-wl-vertical.test.ts`, "the kick starts on the plumb line and ends in the plane, at the kick angle from its vertical". | Read: so. A fix changes that one case's expectation. | With the owner since the cross-check (the question of 2026-12-11), now with this added: the fix re-sets one existing case, by a reference author. Not in this round. |
| 2 | **Nothing holds that a flown `Simulation` gives the guidance the plumb line** (both reviewers, each from its own deliberate break: should fix). With the radius passed in its place every `astro-wl` case still passes; the break is seen only by `tests/linear-loop.test.ts`'s bending-mode bound, 0.05074 against 0.05. | Read: so. Group (e)'s hand-off named that case as the one that sees it. | A case (R1 below). |
| 3 | **A detached rigid body flies on one air density for a whole simulation step** (reviewer 1: should fix; reviewer 2: a note, "safe on today's timelines"): `stepDebris` sets the held density once and the piece then flies up to 10 or 30 s of 0.01 s ticks on it. No case sees the hold removed. | Read: so. Measured below: it is not safe on Vega-C's timeline. | **A defect of the speed options' code:** the hold was ruled the undivided step's, and a detached rigid body's undivided step is its tick. Fixed in this round, with a case (R2). |
| 4 | **The drone ship is stationed 9 to 11 m from the landing point it is placed on** (reviewer 2: should fix, measured 11.43 m at 32° N), and **impact points and the ground track take their latitude and longitude without the pole** (reviewer 1: a note, at most 15 m). The predicted point is turned into latitude and longitude without the pole's motion and turned back with it (since group (b)). | Read both drone-ship sites and the four others: so; the two halves are not inverses. The guidance aims at the shifted station, so the miss is measured consistently; the ship is 11 m from the prediction, of a 30 m radius. | One function from a point of the flight to its latitude and longitude, used at every such site: the plan's own review focus (the base's functions take Earth-fixed vectors). Fixed in this round, with a case (R3). Impact coordinates move by at most about 15 m. |
| 5 | **Flights on the main thread without the flight's data** (reviewer 2: should fix, from reading; reviewer 1: a note): (a) the readiness review flown without a worker does not load the data first, where the ratings and the re-check do; (b) with no physics worker the page builds its inline session at once and the first flight flies the table's data, recorded honestly in its record; (c) with the page in its inline mode and the data still loading, a Launch press is lost. | (a) and (b) read: so. (c) read by the reviewer only: the implementer confirms it before changing anything. | (a), (b) and, if confirmed, (c) fixed in this round; a case for (a) (R4). No unit case reaches `src/main.ts`, and no journey either (*corrected after the re-review: this cell first named the journeys' run as its check; every journey flies with the worker*). |
| 6 | **The orchestrating session's own account was wrong** (reviewer 1): the default guidance's hand-off said the ending by `evt.burnPredictionUnavailable` came with group (i). It is the base's behaviour: the event and its code are unchanged from `ef375870`, and group (i) touched `rendezvous/plan.ts` and `sim/rendezvous.ts` only. | So (13 occurrences in `sim/burns.ts` at the base and at Task 2's gate). | Corrected in place in that hand-off (point 4 and ruling 3), with a mark. The conclusion there stands: not K2's and not the step's. |
| 7 | **The change map's list of the base's files is right today and nothing holds it** (both: a note). | Item 1's hand-off said the same. | A guard case (R5). |

### What the hold costs on Vega-C, measured

`vegac/sso/50` in the six-DOF has what the finding needs: from T+351 s the vehicle coasts in 10 s steps while the Zefiro 40 and the fairing halves fall from 180 km and the Zefiro 9 flies on between 200 and 380 km: 125 steps of 10 s with a rigid piece between 86 and 1,000 km. `ariane64/gto/50` has none (its core is at 40 km when the long steps begin): there the hold over a step and the hold over a tick give the same pieces to the last digit, 0.0 to 8.3 m from the flight with no hold.

| against the air asked at every stage | as committed (one density a step) | held over each tick (a scratch switch) |
|---|---|---|
| Zefiro 40's impact | 778 m, 0.43 s early | 2.2 m |
| fairing halves' impacts | 105 m, 77 m (0.05 s, 0.03 s early) | 0.2 m, 0.2 m |
| fairing halves at the first step after T+500 s | 131.8 m, 106.0 m (8.7, 6.4 m/s) | 0.21 m, 0.20 m |
| the vehicle | the same | the same |

The P120C is the same both ways, 15.09 m from the air-at-every-stage flight at T+500 s and 18.6 m at its impact: it is below 86 km before the vehicle's long steps begin, so for it the two holds are one, and that difference is the hold's own, inside what the options' cases allow an impact point. The instruments, the switch's diff (given to the reference author as the "right code" for its case) and the tables are in `tests/fixtures/astro/evidence/wl-review/`.

### Notes that are not fixed in W-L, for the owner's list

- **Apollo 11's trans-Earth burn can fly a raw guess with no event** (reviewer 1): `sim/apollo.ts` takes `targetEntry(...) ?? guess` and then `dv ?? impulse`; with K2 the impulse solve is refused, so the fall-back is the raw guess, and a flown solve that failed too would fly it silently. It did not fail on the mission as flown (14 iterations of 15). With the Apollo follow-up already on the list.
- **The re-check's CSV has no column for `dataDiffers`** (reviewer 2): in the file an instructor keeps, a difference that comes from refreshed data looks like any other. An exported format: the owner's.
- **The blue band at the pad's ground patch** (group (j)'s pictures f07 and f08), by reviewer 2's reading: a seam between two materials. The patch is a plain material (`render/pads.ts:390`); the globe (`render/scene.ts:144`) is hazed since group (j) lifted the camera onto its radius. Expected at every pad in that pose; the fix would give the patch the aerial chunk the clouds take. Not seen in a picture by the reviewer; a change to a drawn scene, with pictures: the owner's.
- **The tail-off limit** still peaks at 45.17 against 45 in the point mass (reviewer 2: likely the throttle clamped up to its minimum after the limit; not looked into), and has no six-DOF case, as ruled with the fix.
- **The verdict the page shows before the flight's data have loaded** is flown on the table's data, as the plan has it ("a verdict shown, not a value recorded"); the workers always fly the flight's data. On an edge row the panel's verdict and the worker's can differ until the data are in (reviewer 1).
- **The planned node for a Sun-synchronous orbit** reads the app's Earth-orientation table, not the flight's own (`raanForLtan(..., tableEop(u))` in `mission.ts`); the two are the same data unless a caller gives the flight another (reviewer 1).
- **Raptor 2's catalogue `ispSL` is 327 s; its new sea-level thrust implies 328.1 s** (347 s × 2,364.2 / 2,500 kN, the same mass flow): 0.3 %, feeding the landing reserves. Noticed by reviewer 1 and not followed; checked here by that one division. Answer 11.ก set the thrust; the impulse is a catalogue value and stays.
- **Q's argument** (`apexOf` asks the field only when it can matter) is exact on the recorded flights and not by construction, as its hand-off says: a cut-off can come a step later when the field's apex moves more than twice as fast as the conic's between asks (reviewer 1).
- Already with the owner from earlier sections: the two Sun-synchronous rows about 7° off their planned azimuth at the base and at the head; the planner's no-solution bands beside H-IIA's default.

### What the reviewers found sound, and what they did not get to

Sound, by reading and by their own runs: the flight's Earth and its caches (20,000 interleaved calls against a fresh Earth, none differing); `forces.ts` whole, its 86 km and 1,000 km boundaries among it; the forecast sites all forecasts and the flown coasts never; the guidance but for the kick; the allocation line by line; group (i); group (k)'s three additions; no flight file imports `src/astro/propagate` at run time (an import walk from the simulation and the six flying workers); `LessonRecord.data` everywhere a record is written, stored, validated, exported and re-checked; the six-DOF's contact on the ellipsoid (its break is caught); every caller of group (j) (none on the sphere for heights, none switched twice); one LTAN. Breaks made by the reviewers: the plumb line as the radius (finding 2), the contact on the sphere (caught), `dataDiffers` always false (caught), the rigid debris's hold removed (finding 3).

Not got to, and so first in the re-review: `sim/staging.ts`, `return-guidance.ts`, `apollo-entry.ts` beyond its thresholds, `orbital.ts` outside the frame functions, `integrator.ts`; the cases of `astro-wl-steps`, `-numerics`, `-data-*`, `-contact`, `-ltan`, `-earth`; group (e)'s rulings 9 and 10; group (k)'s ruling 5 in depth; `vacuumEngineInAir` in `design/warnings.ts`; the Monte Carlo and tuning workers; the mirror under rewind and fast-forward. Neither reviewer flew a six-DOF flight, the fleet or the heavy suites, or looked at a picture.

### Ruling

1. **One fix round, as the plan has it:** five cases by a reference author (the section after this one), then four fixes by an implementer: the detached rigid body's hold per tick; one function for a point's latitude and longitude at every site; the readiness review's data; the page's own flight when no worker can be had. Then the re-review, which also takes what the reviewers did not get to and whatever the owner's answers add.
2. **The kick is the owner's** (finding 1), and nothing of it is in this round.
3. **The account corrected** (finding 6) in place.
4. **The notes above go on the owner's list;** none is fixed here.

## Task 3, the review's fix round: its cases (reference author)

*Written by the reference author on 2026-12-11, 13:15 to 13:35 UTC, on `wl-fix` from `claude/s20-wl` at `c73d6e51`. Nothing under `src/` changed; no existing test, fixture, bound or timeout edited; the change map not changed; `npm test`, the heavy and fleet suites, the browser and `tests/validation/*` not run or opened. One command at a time with `--maxWorkers=1`; wall times are not measurements. The breaks and the scratch switch were made in a scratch worktree, removed after. Every bound is the brief's (the orchestrating session's measurements, or an exact round trip or equality of two paths); the figures beside them are this author's, at the base.*

**One stop, ruled.** R5 as first briefed walked the static imports from every file under `src/physics/`. At the base that walk reaches thirteen files no rule with `physics-shared`'s checks selects: the twelve files of `src/astro/propagate/`, through the orbital-lifetime tool (`src/physics/lifetime-job.ts`, `src/physics/lifetime.worker.ts`), and `src/csv-text.ts`, through `src/physics/monte-carlo.ts`. The guard failed where the brief said it passes, so the author stopped with nothing changed. The orchestrating session ruled: the walk starts from the flight, `src/physics/simulation.ts` and `src/physics/flight-data.ts`, and holds the files it reaches under `src/astro/`, `src/orbit/` and `public/data/`.

**The cases.**

- **R1 (a guard: passes), `tests/astro-wl-review.test.ts`.** A flown `Simulation` gives the guidance the plumb line, not the radius. `angaraa5/leo/25` (Plesetsk) and `protonm/leo/50` (Baikonur) by `flyCase`, to the first ten steps whose state before and after is `'ascent'` with the time before at or above 1 s (t0 = 1.1 to 2.0 s in the point mass: the step from t0 = 0.99999… falls under 1 s by the clock's rounding; 1.01 to 1.10 s in the six-DOF). The angle is taken by atan2 of the cross and dot products (acos is not exact near 0).

| | the axis from `earth.vertical(t0, r0)` (rad) | bound | the axis from the radius (rad) | bound |
|---|---|---|---|---|
| point mass, Angara / Proton | 0 to 6e-17 / 0 to 6e-17 | 1e-9 | 2.728e-3 / 3.357e-3 | > 1e-3 |
| six-DOF (`sixDof`, calm, seed 20260919), Angara / Proton | 2.05e-5 to 2.28e-5 / 2.73e-5 to 2.93e-5 | 2e-4 | 2.73e-3 / 3.36e-3 | > 1e-3 |

  *Break:* `const plumb = normalize(known.r)` in `src/physics/simulation.ts`. All four rows fail: the point mass 2.7275e-3 (Angara) and 3.3568e-3 rad (Proton) from the plumb line and 0 to 8e-17 rad from the radius; the six-DOF 1.06e-3 to 1.18e-3 and 2.76e-3 to 2.96e-3 rad from the plumb line, and Proton's axis 4.0e-4 to 6.0e-4 rad from the radius.
- **R2 (fails today), the same file.** A detached rigid body does not fly a whole step on one air density. `vegac/sso/50` in the six-DOF, configured as `flyCase` configures it, with and without `airEachStage`, each to the first step at or after T+500 s. Bounds from the brief: each fairing half within 5 m and 0.5 m/s, the P120C within 30 m, the vehicle within 1 m, the same step count. Today: the halves **131.78 m / 8.73 m/s and 106.00 m / 6.43 m/s**, the P120C 15.09 m, the Zefiro 40 0.10 m, the vehicle 0.5 mm; 36,182 steps both ways, to T+501.65 s. It fails on the halves alone. *On the scratch switch* (`scratchpad/fix/debris-tick.diff.txt` applied, `WL_DEBRIS_HOLD=tick`): it passes, 66.7 s.
- **R3 (a) (fails today), the same file.** `geodeticOfEci(earth, t, r)`, which the fix adds to `src/physics/orbital.ts`. Named imports would not stop the file loading under vitest, and R1 and R2 must run, so it is looked up at run time through a namespace import (`import * as orbital`, then `orbital.geodeticOfEci`). The typecheck stays clean, and the two round-trip cases fail first with "geodeticOfEci is not exported from src/physics/orbital.ts (the review fix adds it)". The cases use `flightEarth(julianDate(LAUNCH_TIME), defaultEarthData())`, t = 0, 400, 600 and 86,400 s, six places (−45° 170°E, 5.2° −52.8°, 28.5° −80.6°, 32° 1 rad, 45° 63.3°, 62.9° 40.6°) and heights 0 and 150 km. Bounds:
  - A point moved off the ground point by (1.2, −2.3, 0.7) km, so that it is not built by `groundPointEci`, comes back within 1e-6 m.
  - `lat`, `lon`, `h` come back within 1e-12 rad and 1e-6 m.
  - *The pole matters* (passes): the old way misses 32° N, 1 rad E at t = 0, h = 0 by **7.70 m** (> 5 m; the brief's 11.43 m was another longitude; 5.5 to 11.0 m over these places).

  *On a scratch implementation* (`geodeticFromEcef(toEarthFixed(earth, t, r))`) all R3 cases pass.
- **R3 (b) (fails today), the same file.** `falcon9/leo/50` and `vegac/sso/50` in the point mass, flown to their ends. For every piece with an impact, the case asserts that `restT` equals `impact.t`: the resting position `d.r` is the position at the impact's time, and nothing moves an impacted piece after it. The reported latitude and longitude are then turned back by `groundPointEci` at `impact.t` and at the geodetic height of `toEarthFixed(d.r)`. The horizontal distance is the component of the difference normal to `earth.vertical(t, d.r)`. Bound 0.5 m. Today **11.49 to 11.54 m** (Falcon 9's first stage and both halves) and **11.71 to 11.76 m** (Vega-C's P120C, both halves, Zefiro 40; the Zefiro 9 reaches orbit). On the scratch implementation, with `latLonAt` in `src/physics/sim/debris.ts` through `geodeticOfEci` at the contact's time, it passes.
- **R4 (fails today), `tests/astro-wl-data-reach-inline.test.ts`**, in the form of `tests/astro-wl-data-reach.test.ts`, as the orchestrating session ruled after the first commit. The two modules with no inline run are named in `NO_INLINE_RUN`, each with its reason:
  - `src/physics/monte-carlo-job.ts`: a worker that cannot be built or sent its first run makes the constructor throw, and `src/ui/monte-carlo.ts` `start` returns the message; a worker lost later ends the set failed (`workerLost`).
  - `src/physics/tune-job.ts`: `runTuneJob` rejects and `src/ui/panel.ts` `autotune` shows `setup.tune.error`.

  In both, nothing flies on the main thread, so an `import()` of the flight's data there would be code with no use. The case holds two things:
  - (b) every listed module is still found as a constructor of a flying worker, so an entry gone stale fails;
  - (a) every other module that constructs a flying worker loads the flight's data by `import()`, itself or through a module its static graph reaches.

  There is no structural rule for "has an inline run": `monte-carlo-job.ts` reaches the simulation through `./monte-carlo`, so the static graph does not separate them. A new constructor of a flying worker therefore fails (a) until it loads the data or is listed with a reason. The modules found, and their result today:

| module | today |
|---|---|
| `src/lessons/recheck-job.ts` | loads the data: the `import()` itself |
| `src/session/session.ts` | loads the data: the `import()` itself (`loadFlightData`) |
| `src/ui/build/ratings-job.ts` | loads the data: the `import()` itself |
| `src/physics/monte-carlo-job.ts` | listed, no inline run; found, so the entry is not stale |
| `src/physics/tune-job.ts` | listed, no inline run; found, so the entry is not stale |
| `src/ui/build/readiness-job.ts` | **does not load it**, as the review found |

  (b) passes. (a) fails naming `src/ui/build/readiness-job.ts` alone. *Break:* a made-up `src/physics/made-up-job.ts` added to the list fails (b), saying the entry is stale (restored after).
- **R5 (a guard: passes), `tests/verification/change-map-flight-base.test.mjs`**, as ruled, in the form of `change-map.test.mjs`'s `astro-propagate` case, parsed by `parseAst` so that type-only imports are left out. From `simulation.ts` and `flight-data.ts` it reaches eighteen files under `src/astro/`, `src/orbit/` and `public/data/`:
  - the fourteen `src/astro/base/` files;
  - `src/orbit/eop-table.ts` and `src/orbit/solar-series.ts`;
  - `public/data/earth-orientation.json` and `public/data/space-weather.json`.

  Each is selected by `physics-shared` or by `toolchain-and-public` (everything), and none falls back. `src/data/solar-daily.json` is reached and is outside the case. *Break:* a scratch copy of the map without `src/astro/base/geodesy.ts` in `physics-shared`, passed as `WL_CHANGE_MAP`: fails naming `src/astro/base/geodesy.ts (rules: always-repo-hygiene, app-build, astro, astro-propagate, privacy-inventory)`. *It does not guard* the lifetime tool's imports of `src/astro/propagate` (`lifetime-job.ts`, `lifetime.worker.ts`: the `astro-propagate` rule and the Orbit checks are theirs) or `src/csv-text.ts` through `src/physics/monte-carlo.ts`.

**The runs at the commit**

| run | result | time |
|---|---|---|
| `tests/astro-wl-review.test.ts` | 10 cases, 5 pass, 5 fail. Pass: R1's four rows and R3 (a)'s "the pole matters". Fail: R2, R3 (a)'s two round trips, R3 (b)'s two rows | 70 s (R2 65.5 s; R1 0.8 s; R3 1.2 s) |
| `tests/astro-wl-data-reach-inline.test.ts` (after the ruling) | 2 cases, 1 pass, 1 fail: (a), naming `readiness-job.ts` alone | 3.1 s |
| `tests/verification/change-map-flight-base.test.mjs` | 1 of 1 pass | 0.6 s |
| `npm run typecheck` | clean | |
| `npx vitest run tests/repo-hygiene.test.ts tests/architecture.test.ts` | 2 files, 16 of 16 | |
| `node --test tests/verification/*.test.mjs` | 128 of 128 (127 before, and R5) | 6.8 s |

**The change map.** `tests/astro-wl-review.test.ts` (and the R4 file) are selected for a change to `src/physics/sim/debris.ts`, `src/physics/rigid/debris-runtime.ts`, `src/physics/orbital.ts` and `src/physics/simulation.ts`: each is under `physics-shared`, every unit file. A change to `src/ui/build/readiness-job.ts`, where R4's fix is, selects neither file (its rules are `design-build` and the common ones), so the implementer runs R4 by name. Nothing changed there.

**What is not held by a case.**
- The drone ship's own station in a flight. `planReturn` forms it from the old latitude and longitude and turns it back with the pole, the 9 to 11 m of the review. R3 (b)'s rows fly no recovery (`flyCase` sets `boosterRecovery: false`), and no case flies a drone-ship return and measures the ship against its intended point.
- The six-DOF's impact points: R3 (b) is the point mass only. The rigid contact's `latLonAt` path is held by no flight here.
- The other sites the review named that form a latitude and longitude the old way (the map, telemetry, the ground track): only the debris record is flown here.
- The page's session when no worker can be had, and a Launch pressed while the data load. No unit case reaches either: R4 holds the import's presence, not its order before the first flight.
- That `monte-carlo-job.ts` and `tune-job.ts` fly nothing inline. `NO_INLINE_RUN` is held by reading the code, not by a case: R4 asserts only that its entries still construct a flying worker.
- R1 holds the first ten steps from T+1 s only, not the kick or the stored programmes' use of the plumb line.
- R2 holds one row to T+500 s, the fairing halves and the P120C; the orbit's 30 s steps are not reached.

### The fix round's cases: hand-off (the orchestrating session, 2026-12-11)

On `wl-fix` the reference author's commits are `2cfd1fc3` and `4a6d4f14` (large tier): three new test files and its section above. Nothing under `src/`, no existing test, fixture, bound or timeout, and the change map are touched. Checked by the orchestrating session:

1. **The cases, read line by line** against the brief and the two rulings below. Every bound is the brief's, set from the orchestrating session's measurements before the cases were written (R2: 5 m and 0.5 m/s against 0.21 m and 0.014 m/s measured with the air held over each tick; R3 (b): 0.5 m against the pole's 11 m) or an exact property (R1's point mass on its own command; R3 (a)'s round trip; R4 and R5, which have no figure). No expected value is read from the code under test.
2. **Run by the orchestrating session** at `2cfd1fc3`: 12 cases in the two vitest files, 6 pass and 6 fail, every figure the author's (R2 in 66.1 s: the halves 131.78 m, 8.73 m/s and 106.00 m, 6.43 m/s; R3 (b) 11.49 to 11.54 m and 11.71 to 11.76 m); R5 1 of 1, and with the author's map without `geodesy.ts` it fails naming that file. At `4a6d4f14`: R4's two cases, one passing, one failing on `src/ui/build/readiness-job.ts` alone; `repo-hygiene` 9 of 9.
3. **Its own breaks and right code, in a scratch tree, each restored** (`tests/fixtures/astro/evidence/wl-review/results.txt`):

| | what was put in | result |
|---|---|---|
| R1 | the radius in place of `earth.vertical` in `simulation.ts` | all four rows fail: the point mass 2.73e-3 and 3.36e-3 rad from the plumb line, the six-DOF 1.06e-3 to 1.18e-3 (Angara) and 2.76e-3 to 2.96e-3 rad (Proton) |
| R2 | the scratch switch, the air held over each tick | passes (62.6 s) |
| R3 (a) | the function as the fix will have it, no site changed | (a) passes, 3 of 3; (b) still fails on the same figures: the function and its use at the sites are held apart |
| R3 (a) | a function of that name without the pole (the old way) | both round trips fail at all 48 points, 7.69 to 11.97 m |

4. **Two rulings made on the way.** *R5:* as first briefed it walked from every file under `src/physics/` and failed at its base on thirteen files that are not the flight's (the lifetime tool's imports of `src/astro/propagate`; `src/csv-text.ts` through the Monte Carlo's CSV). The author stopped with nothing changed, which was right; the brief was too wide. The walk starts from the flight and its data module, and the case's header says what it does not guard. *R4:* as briefed it also failed on `src/physics/monte-carlo-job.ts` and `src/physics/tune-job.ts`. Read by the orchestrating session: neither flies anything on the main thread (a Monte Carlo set whose worker cannot be built fails with its message; a tuning that cannot have its worker rejects and the panel says so), so an `import()` of the flight's data there would be code with no use. The two are named in the case with that reason, the case fails when a named module no longer constructs a flying worker, and a new constructor fails it until it loads the data or is named with a reason. That the two do not fly inline is held by reading, not by a case.
5. **What no case holds,** from the author's list, and how each is checked instead:
   - the drone ship's own station in a flight (the 9 to 11 m of the review; no fleet row flies a recovery): the orchestrating session flies one recovery before and after the fix and measures the station against the predicted point;
   - the six-DOF's impact points: `vegac/sso/50` in the six-DOF, every piece before and after the fix, by the orchestrating session;
   - `src/main.ts` (the page's own flight when no worker can be had; a Launch pressed while the data load): no unit case reaches it and no browser journey either, every journey flying with the worker; the diff is read (*corrected after the re-review: this bullet first named the journeys as its check*).

**Ruling.** The cases are accepted. The implementer (large tier) is seated on `wl-fix` at this commit for the four fixes of the review's ruling; it edits nothing under `tests/`.

### The fix round: the mirror of the impact's longitude (reference author)

The plan's rule (`docs/development/plan/S20-WL.md`, §6, "Mirrors that a frozen copy cannot keep") is that a helper that copies the app's own model is pointed at the interface's function, its bound unchanged, in the check commit of the group that switches the app. This fix round switches the app's impact longitude from the one Earth angle to the flight's whole turn. So `tests/debris-impact-longitude.test.ts`'s `lonAt` is now `geodeticFromEcef(toEarthFixed(sim.earth, c.t, c.r)).lon * RAD`, built from the parts rather than `geodeticOfEci`, which does not exist at the base. Its doc comment and the file header say so. The bound `1e-6` and every other line are as they were, the two latitude lines among them: they are rows of Task 4's table (plan §6, `:108-109`, `:142-143`).

The file alone was run once at the base and once on the implementer's working tree, `--maxWorkers=1`:

| tree | about | six-DOF case (Soyuz to the station, Blok A) | point-mass case |
|---|---|---|---|
| base, `ec943fd9` (scratch worktree) | 91 s, the six-DOF case 86 s | fails at its longitude line: 6.111e-5° against 1e-6 (the base's app takes the one angle) | fails as on the known-failing list: "Blok A (core): expected 0 to be greater than 0.1" |
| implementer's working tree | 92 s, the six-DOF case 88 s | passes its longitude line; fails at its latitude line by the pole: 51.45225151348289 against 51.45216488872898, a difference of 8.66e-5° against `toBeCloseTo(…, 9)` | the same as at the base |

The six-DOF case stays red at its latitude line until Task 4's table, of which it is already a row.

At this commit: `npm run typecheck` is clean on the implementer's tree, and `tests/repo-hygiene.test.ts` passes 9 of 9.

## Task 3, the review's fix round (implementer)

*Written by the implementer on 2026-12-11 on `wl-fix` (from `ec943fd9`, committed on `423a2797`). Nothing under `tests/` edited; `npm test`, the heavy and fleet suites, the browser and `tests/validation/*` not run. One command at a time with `--maxWorkers=1`; wall times are not measurements. Scratch instruments and outputs in the session's scratchpad (`fix/impl/`), not committed.*

**One stop, ruled.** After the fixes, `tests/debris-impact-longitude.test.ts`'s six-DOF case (not on the known-failing list) failed at its longitude line: its mirror `lonAt` turned the contact by `sim.earth.angle` alone, the old way, 6.111e-5° from the reported longitude against 1e-6. The implementer stopped with nothing changed. Ruled: the reference author re-pointed the mirror onto the flight's turn (`423a2797`, by the plan's §6 rule for mirrors); the case then fails at its latitude line, `expected 51.45225151348289 to be close to 51.45216488872898, received difference is 0.00008662475391219004, but expected 5e-10` (`eciToLatLon(c.r, 0).lat`, the impact latitude without the pole), a row of Task 4's table already. **That case is the fix round's one named addition to the known-failing list, by design.**

### The fixes

1. **A detached rigid body's air per tick** (`src/physics/rigid/debris-runtime.ts`, `src/physics/sim/debris.ts`). `RigidDebrisRuntime.step(time, dt, ground, holdAir = false)` sets `runtime.heldDensity = holdAir ? heldDensity(earth, at, state.r) : NaN` before each tick's `runtime.step`, at that tick's start, and NaN once the span is flown (a `finally`); `stepDebris` passes `!airEachStage` and no longer sets the density itself. The scratch switch's arithmetic, with no switch and no counter. The vehicle's own hold and the point-mass debris untouched.
2. **One way from a point to its latitude and longitude.** `geodeticOfEci(earth, t, r)` = `geodeticFromEcef(toEarthFixed(earth, t, r))` in `src/physics/orbital.ts`. Changed at: `sim/debris.ts` `latLonAt(earth, t, r)` and its five callers (the drone ship's station, the catch, the touchdown, the rigid contact at `restT`, the point-mass contact at `restT`); `rigid/debris-runtime.ts` the ship's station after the flip (and the `earth` field's comment); `sim/fall.ts` `placeOf` (degrees, as before); `sim/ship-descent.ts` the splashdown's place (radians, as before); `simulation.ts` `updateDerived`, whose `geo` is now `geodeticOfEci` and from which `s.lon` and the downrange are now taken (the latitude was already the turned position's).
3. **The readiness review's data** (`src/ui/build/readiness-job.ts`): the inline run awaits `import('../../physics/flight-data')`, a failed load ignored, before its 30 ms timer, as `ratings-job.ts` does.
4. **The page's own flight when no worker can be had** (`src/main.ts`). (a) `physicsWorkerOrNone()` makes the worker the first time it is asked for and puts the page in its inline mode when none can be had; `preview` asks it before the data's check, so the first such flight waits for the data as `physicsFallback`'s does (the latest asked for only); `createSession` uses it. (b) **Confirmed by reading:** in the inline mode with the data loading, `launch` calls `preview`, which schedules the build and returns; `launch` then sets `playing = true` on the session already there (the previous mission flies, or there is none), and the deferred `preview` sets `playing = false` on the new one: the press is lost. Now `preview(cfg, launch = false)` returns false only when it waits for the data, the deferred build starts the flight when `launch` is set, and `launch` starts it at once only when `preview` built now. **Not changed:** `startWatch` calls `launch` and then `watch.begin`, which the deferred `preview`'s `watch.reset()` clears (as it did in the inline mode before; now also on a page with no worker). No unit case reaches `main.ts`: the browser journeys after this round are its check.

### Fix 2's sites under `src/physics/`

| site | what it is | done |
|---|---|---|
| `sim/debris.ts` `latLonAt` and 5 callers | impact points, the drone ship's station | `geodeticOfEci` |
| `rigid/debris-runtime.ts` `shipFlip` | the ship's station after the flip | `geodeticOfEci` |
| `sim/fall.ts` `placeOf` | a falling body's impact (degrees) | `geodeticOfEci` |
| `sim/ship-descent.ts` `touchdown` | the splashdown's place | `geodeticOfEci` |
| `simulation.ts` `updateDerived` | the state's latitude, longitude and downrange | `geodeticOfEci` |
| `flight-earth.ts:219` | the kept place, `geodeticFromEcef` of the already-turned position | left: Earth-fixed already |
| `frame.ts:938` | the drawn debris frame's "out of the air at both ends", height only | left: no latitude or longitude |
| `measured-wind.ts:112` | the record's wind along east and north of the inertial position | left: a direction in the inertial frame, not a place |
| `orbital.ts` `eciToLatLon` | the old form, no importer in `src/` | left for its tests, with Task 4's deletions |
| `simulation.ts` `groundElevation` | the pad's fade by `state.theta` (a distance, no latitude or longitude) | left |
| `simulation.ts` `theta0`, `s.theta`, `siderealAngle`; `mission.ts` `earth.angle(0)`, `T_PLANE`, the windows | sidereal angles for the plan and the state | left |
| `sim/apollo-entry.ts` `earthFixed`, `surfaceUnit`, `perigeeOfEntry`; `sim/apollo.ts` `recoveryPoint`, `splashdown` | a geocentric sphere with its own inverse: the entry's aim and the splash point | **left, a note for the owner's list:** geodetic latitude there moves Apollo 11's splash by kilometres, not the pole's metres, and its aim with it |

`DebrisEnvironment.theta` is kept (tests build environments with it); no site in `src/` reads it now.

### Runs

| run | result |
|---|---|
| 1, before any edit | `astro-wl-review`: 10 cases, 5 fail (R2: the halves 131.78 m, 8.73 m/s and 106.00 m, 6.43 m/s; R3 (a)'s two round trips; R3 (b) 11.49 to 11.76 m); R4: 2 cases, 1 fails, naming `readiness-job.ts` alone; R5: 1 of 1 |
| 2, after the fixes | `astro-wl-review` 10 of 10 (68 s); R4 2 of 2; R5 1 of 1; `node --test tests/verification/*.test.mjs` 128 of 128 |
| 4, the touched area's 31 files (before `423a2797`) | 207 cases, 203 pass, 4 fail: three on the list with the same first line (`debris-impact-longitude` point mass, `falling-frames`, `recovery-return` "diverts towards"), and the stop above |
| 4, `debris-impact-longitude` at `423a2797` | 2 of 2 fail: the point mass as on the list (`Blok A (core): expected 0 to be greater than 0.1`); the six-DOF at its latitude line, as ruled |
| 5 | `npm run typecheck` clean; `repo-hygiene` and `architecture` 16 of 16; `npm run build` passes; `bundle-budget` red as the base, the same four groups (other chunks +42.2 kB, precache code +45.1 kB over its ceiling, `ru` +0.7, `th` +1.3): `index-*.js` 2,115.0 → 2,115.4 kB, other chunks 2,410.3 → 2,410.2 kB, precache code 11,356.8 → 11,357.1 kB (+0.3) |

### The predictions

- **Fix 1 alone, the W-L probe** (`WL_ROUNDS=1`, fleet, placement, lessons, Apollo) against the head's `probe-81dc4bc1.json`: 3,476 values, **0 differ**.
- **`vegac/sso/50` six-DOF** (`debris-hold.test.ts.txt`) with fix 1 against the orchestrating session's flight with the scratch switch: **every value the same** (only the file's `debrisHold` label and the switch's tick counter differ). After fix 2: the four impacts (P120C, both halves, Zefiro 40) 11.78 to 11.80 m from it, their times the same to the last digit, the Zefiro 9 in orbit at the same place; nothing else differs.
- **Fix 2, the probe:** 334 values differ, every one a hash (27 rows, `hash` and `hashes[0]`) or a debris impact latitude or longitude (140 points, **8.11 to 11.82 m**). Placement, lessons and Apollo 11: the same. The hashes cover the telemetry's longitude and downrange; a scratch read of the 27 rows with those (and latitude) left out of every telemetry sample, with the events' keys and times and the state each second: **27 of 27 the same**; in the telemetry, the longitude moves at most 11.56 m, the latitude not at all, the downrange at most 11.77 m.
- **A drone-ship return** (Falcon 9's first stage off Demo-2's ascent, as `recovery-return.test.ts` flies it), head against this tree: the ship's station moves **11.26 m** (point mass) and **11.29 m** (six-DOF); both land on the deck; the miss 5.993 → 5.956 m and 2.514 → 2.513 m; the point mass's contact 0.02 s earlier, the six-DOF's landing burn 0.01 s earlier and its landing at the same time; propellant left +2.6 kg and −1.1 kg.

### The breaks (each on the tree, from a scratch copy, restored `cmp`-equal)

| break | caught by |
|---|---|
| (a) the tick's hold taken from the span's start again | R2 alone: the halves 131.78 m, 8.73 m/s and 106.00 m, 6.43 m/s, today's figures |
| (b) `geodeticOfEci` without the turn (`geodeticFromEcef(r)`) | R3 (a)'s two round trips (longitude 3.04 rad off at t = 0) and both R3 (b) rows (3.2 to 5.3 thousand km); "the pole matters" passes, as it should |
| (c) the readiness import removed | R4 (a), naming `src/ui/build/readiness-job.ts` alone |

### Not run

`npm test`, the fleet's acceptance grid (`tests/fleet-defaults.test.ts`, the orchestrating session's), the heavy and fleet suites, the browser journeys (the check of `main.ts`), `tests/validation/*`. The 31 files were not repeated after `423a2797` (it touches only `debris-impact-longitude.test.ts`, run on its own).

### The review's fix round: hand-off (the orchestrating session, 2026-12-11)

On `wl-fix`, after the cases' hand-off (`ec943fd9`): `423a2797` (the reference author: one mirror re-pointed, point 2) and `10edd018` (the implementer, large tier: eight files under `src/`, +110 −64, its section above, the fragment's line). Checked by the orchestrating session:

1. **The diff, read line by line** before it was committed; the commit's `src/` is that diff byte for byte, and nothing under `tests/` is in it.
   - *The hold.* `RigidDebrisRuntime.step` takes `holdAir`; each 0.01 s tick asks `heldDensity` at its own start, and the density goes back to NaN when the span is flown, in a `finally`; `stepDebris` passes `!airEachStage` and sets nothing itself. The arithmetic of the scratch switch the review's measurement was made with, and no switch.
   - *The place.* `geodeticOfEci` is `geodeticFromEcef(toEarthFixed(earth, t, r))`, and the five sites the review named take it (the debris record's `latLonAt` with its five callers, the ship's station after the flip, `placeOf`, the splashdown, and the state's own `lon` and downrange, whose `lat` was the turned position's already). The sites left are listed with their reasons in the implementer's table; each was looked at.
   - *The readiness review* loads the flight's data before its inline run, as the ratings do.
   - *The page.* `preview` now asks for the worker before it looks at the data, so a page that can have no worker waits for the data from its first flight; it returns false while it waits, and `launch` flies the mission when it has been built, where it set the old one playing. The implementer confirmed the lost press by reading before changing anything. No unit case reaches `src/main.ts` and no journey flies without the worker: this part is held by reading alone (*corrected after the re-review, which found that the journeys first named here cannot reach it*).
2. **One stop on the way, ruled by the plan's own rule.** With fix 2 made, the six-DOF case of `tests/debris-impact-longitude.test.ts` failed at its longitude line (6.111e-5° against 1e-6), and the implementer stopped, rightly. The case's helper `lonAt` copies the app's model of an impact's longitude, and the plan names it (§6, "Mirrors that a frozen copy cannot keep"): the reference author points such a helper at the interface's function, its bound unchanged, in the check commit of the group that switches the app. This round switches that model from the one angle to the whole turn, so the reference author re-pointed the helper (`423a2797`; group (a)'s check commit had pointed it at the one angle). **The case then fails at its next line, the impact's latitude** (51.45225151348289 against 51.45216488872898, 8.66e-5°, the pole's motion in latitude), which compares with the old `eciToLatLon` and is a row of Task 4's table already (plan §6, the sweep's "`debris-impact-longitude.test.ts:108-109`, `:142-143`"). That line is the owner's to sign with the table and is not changed here. **The case is this round's one named addition to the list of known failures.**
3. **The cases at the commit,** run by the orchestrating session in a tree of its own: the two new vitest files 12 of 12 (R2 in 60.5 s); `tests/verification` 128 of 128, R5 among them; `debris-impact-longitude` failing in both cases as ruled (the point mass where it fails on the list); `typecheck` clean; `repo-hygiene` and `architecture` 16 of 16.
4. **The probe at the commit** against the head's flights: 3,476 values, 334 differ: the 27 rows' hashes (two values a row) and the latitude and longitude of 140 impact points, **each point moved by 8.11 to 11.82 m**. Every other value of every flight is the same: status, times, apsides, Δv left, events, verdicts; the placement flights, the lessons and Apollo 11 the same in every value. The implementer's read of the telemetry (longitude at most 11.56 m, downrange at most 11.77 m, latitude not at all; all else identical) was not repeated.
5. **The whole of `tests/fleet-defaults.test.ts`:** 164 cases, 161 pass, the same three failing with the same first lines as before the round; **the acceptance grid 131 of 131.**
6. **`vegac/sso/50` in the six-DOF at the commit:** every piece's position, velocity and rest time are those of the scratch-switch flight to the last digit; the reported points of the four pieces that come down move by 11.78 to 11.80 m (fix 2). Against the flight with no hold at the same commit: the fairing halves' impacts 0.2 m and 0.2 m, the Zefiro 40's 2.2 m (105 m, 77 m and 778 m before the round), the P120C's 18.6 m as before, no time moved.
7. **The drone ship,** which no case holds: `falcon9/leo/50` with its first stage recovered on a ship, a scratch hook giving the predicted point at each stationing (`wl-review/ship-station.test.ts.txt`, `ship-hook.py`). Before the round the station lay **11.38 m** from the predicted point in the point mass and **11.43 m and 11.44 m** in the six-DOF (its two stationings, at separation and after the flip); at the commit **0.000 m** in all three. The stage lands on the deck before and after, 1.50 m then 1.45 m from the ship's centre in the point mass, 2.262 m then 2.260 m in the six-DOF.
8. **The six-DOF's time,** because a detached piece above 86 km now asks the air once a tick where it asked once a step: `falcon9/leo/50` in three cycles of the base, the head before the round and the commit (`wl-speed/one-sixdof.test.ts.txt`; the base 71 to 82 s on this machine): the head ×0.741 of its cycle's base (0.721 to 0.778), the commit ×0.783 (0.783 to 0.881); the commit over the head of the same cycle 1.006, 1.058 and 1.222. `vegac/sso/50` in two cycles (the base 62 and 65 s): the head ×0.963 (0.895 and 1.031), the commit ×0.935 (0.873 and 0.996); the commit over the head 0.966 and 0.976. Every run ends in orbit with no acceptance failure, the commit at the head's end time to the last digit. The round's cost is inside this machine's scatter (the base's own three Falcon 9 runs spread by 15 %), and on Vega-C, where the pieces are longest in the band, none is seen. The heavy job `monte-carlo-falcon9-peg` at the commit's median: 41.7 min × 0.783 = 32.6 min, and 36.7 min at the slowest cycle, of the 54-minute mark.
9. **The implementer's other runs, read:** its three breaks, each caught by the case meant for it (the hold from the span's start again: R2 alone; the function without the turn: R3 (a) and (b); the readiness import removed: R4); the build passes and the budget is red as before the round on the same four groups, `precache code` 0.3 kB larger (11,357.1 kB).

**Ruling.**

1. **Accepted.** The four fixes are the review's ruling and nothing more; no flight's orbit, verdict or Δv moves.
2. **For the owner to see: fix 2 moves what the flight reports, not what it flies.** Impact points, the ground track's longitude and the downrange distance move by the pole's motion, 8 to 12 m, and the drone ship stands where its stage is predicted to come down. (The ship's splashdown apart: its old longitude also set the step's start's angle against the step's end's position, and the fix removes that too; the re-review's finding 7.) The plan's group (a) had put these sites on the one angle as a mechanical change of the Earth's rate; group (b) then turned ground points back with the pole, and the two were not inverses, which is what the review found. The fix is one function's use at five sites and can be taken back before the re-record if the owner would rather keep the reported coordinates on the one angle.
3. **The list of known failures grows by one named case** (point 2), to Task 4's table with the rest of its file: there the reference author points the latitude lines at the flight's turn as well and `eciToLatLon` is deleted.
4. **Apollo's entry is left on its geocentric sphere** (`sim/apollo-entry.ts`'s `earthFixed` and `surfaceUnit`, the recovery point and the splashdown in `sim/apollo.ts`): it has its own inverse, and geodetic latitude there would move the splash point by kilometres and the entry's aim with it. A note for the owner's list, with Apollo's other follow-ups.
5. **Pinned figures that move with this round,** all on the list already unless the hand-off run shows otherwise: the fingerprint's 27 hashes (they cover the telemetry's longitude and downrange), the six-DOF hash file's 21 (not run again), and whatever else pins a reported longitude or downrange to the metre.
6. **Not held by a case:** the drone ship's station (point 7 is a measurement, not a case); the six-DOF's impact points (point 6, the same); `src/main.ts` (reading alone: no journey flies without the worker; *corrected after the re-review*). Not run: the heavy and fleet suites (the head run's), the browser.

The hand-off run is CI's on the head this is pushed with. Expected: the 113 cases of the run on `c73d6e51` and the one named in point 2; the three new files' cases passing; the fingerprint's hashes failing on other figures; a failing case outside that is looked into before anything else. Then the re-review.

## Task 3's re-review (the orchestrating session, 2026-12-11)

### The fix round's hand-off run

CI's run [48808585771](https://github.com/ROYIN001/Orbitlab/actions/runs/48808585771) on `a7881e96`. `build` red at the budget step only, the same four groups (`precache code` 11,357.1 kB, 45.1 kB over; 44.8 before the round). All three shards finished (975 s, 887 s and 752 s): 430 files, 44 fail; 11,445 cases, **114 fail** (34, 59 and 21): the 113 of the run on `c73d6e51` and the one the round named, `tests/debris-impact-longitude.test.ts`'s six-DOF case at its latitude line. Two files and twelve cases more than the run before are the round's two new vitest files, all twelve passing. Of the 113, 81 fail on the same first line and 32 on another figure: the fingerprint's 27 hashes and `rigid-flex-golden`'s four (each covers the reported longitude and downrange), and Mercury-Redstone 3's downrange in its twelfth decimal (25.48427003704859 → 25.484270037057456 km against 25: a flight of 1961 has no pole in its turn, so the two ways of its longitude differ by rounding alone). No case left the list and none outside it failed. The list of 114 is what follows is read against.

### The re-review

Two reviewers again, fresh ones, read-only, large tier, each in a tree of its own at `a7881e96`, neither given a conclusion: reviewer 1 the fix round's physics (the held air of a detached rigid body, the latitude and longitude of a point of the flight and every site it serves or was left at, the cases R1 to R3, the re-pointed mirror) and what the first review had not got to in the flight's physics; reviewer 2 the page's side (`src/main.ts`, the readiness review, the cases R4 and R5) and the rest of what the first review had not got to. The orchestrating session read each finding against the code.

| | finding (the reviewer's class) | checked by the orchestrating session | ruled |
|---|---|---|---|
| 1 | **A Launch or an edit made while the fallback's data load runs is lost, and the failed session's older mission is rebuilt and flown** (reviewer 2: should fix; from reading). `physicsFallback` chains its rebuild on the data's load without taking the ticket `preview` takes; a press in that window chains on the same promise after it, the fallback's rebuild runs first and makes the press's ticket stale. | Read (`src/main.ts`, `loadFlightData` in `src/session/session.ts`, one memoised promise): so. It is not the fix round's: the code is group (a)'s, which made the flight's data a lazy chunk; main has no load on that path. | With the owner (question 4 below). |
| 2 | **A viewer launch (`startWatch`) started while the data load loses its viewer identity** (reviewer 2: should fix; from reading): the launch defers, the watch, its soundtrack and its payload name are set, and the deferred build resets them. The mission flies without its end card, "watch again", soundtrack and payload name. It was so in `?physics=inline` since group (a); **fix 4 widens it to a page with no worker**, whose first flight now waits for the data where it flew at once on the table's. | Read: so. The implementer had said it left this as it was; the widening is the fix round's. | With the owner (question 4). |
| 3 | **Nothing checks the page's own flight on the main thread** (reviewer 2: blocking, as a check that cannot catch what it claims). The hand-offs named the browser journeys as the check of fix 4; no journey flies without the worker (`?physics=inline` is used by the picture tool alone, and none makes the worker fail). | Searched `tests/browser`: so. **The orchestrating session's statement was wrong** and is corrected in place in both hand-offs and in the review's table. Fix 4 is held by reading alone. | Corrected; a check is part of question 4's first option. |
| 4 | **R2 cannot tell whether the hold reaches a detached rigid body** (reviewer 1: should fix; by a run). Its reference is the flight under `airEachStage`; with the flag ignored both flights hold and agree, with the hold never made both ask at every stage and agree. The reviewer made the first break and R2 passed. No product effect today. | By the case's construction: so. R2 holds what it was written for (the hold over a whole step: 131 m) and not the wiring. | A case now, by a reference author (the section after this one). |
| 5 | **An existing case's wrapper drops the fix round's new argument** (reviewer 1: a note): `tests/debris-impact-longitude.test.ts`'s six-DOF case wraps `RigidDebrisRuntime.step` and calls it with three arguments, so it flies its detached bodies with no hold while saying "as the app flies it". | Read: so. | The reference author passes every argument through; no assertion changes. |
| 6 | **Four of fix 2's sites are held by no case** (reviewer 1: a note): the state's longitude and downrange, `placeOf`, the ship's splashdown, the station after the flip; a revert would show only in hashes already red. | So; the hand-off listed two things unheld and not these. | Cases for the first two now; the other two need flights no fleet row flies and stay measurements. |
| 7 | **The splashdown's fix moves its point by more than the pole** (reviewer 1: a note): the old line took the step's start's angle with the step's end's position; the fix removes that as well. | Read (`s.theta` is refreshed after `stepFlight`): so. The change is right; the hand-off's "8 to 12 m" did not describe this site. | The sentence corrected in place. |

**Notes, for the owner's list** (none fixed here): a Launch whose session cannot be built resumes the mission before it (it was so before W-L); a press followed by an edit while the data load keeps the edit and loses the press, where with a worker the press wins; the WebMCP tool `launch_mission` answers "playing" while a launch waits for the data; `src/ui/map.ts` still forms a live piece's place from the one angle and takes the recorded impact once it is down, a jump of about 11 m at impact, under a pixel (group (j)'s ruling 5 left the drawn map's own arithmetic); Apollo 11's published recovery points are read as geocentric (about 9.5 km of latitude at 13° N; before Task 3) and two lines of `sim/apollo.ts` set an ellipsoid height against a sphere's (not followed); R4 counts an `import()` anywhere in the module or its static graph, not its place before the inline run; a Monte Carlo set's plan is built on the main thread with the table's data, and its targets are the same on either data (reviewer 2's run of the 74 fleet rows at 50 %: no difference).

**Found sound.** Fix 1 whole: the density never held over more than a tick, back to NaN when the span ends, returns early or throws, never set when the caller asked for none, the vehicle's own hold and the point-mass debris untouched. Fix 2 at every site, time and unit each checked, the longitude's range the old one, the implementer's table of sites left right and complete by the reviewer's own search. R1, R3 (a), R3 (b) and the mirror, each able to fail for the reason it names. Fix 3 (the readiness review). Fix 4 for a press inside `preview`'s own wait. R4's two named modules, by the reviewer's own reading of their callers; R5 and its header. From what the first review had not got to: `sim/staging.ts`, `sim/return-guidance.ts`, `sim/apollo-entry.ts` (its sphere an exact inverse, every caller on it), `orbital.ts`, group (e)'s rulings 9 and 10, group (k)'s ruling 5 in depth, `vacuumEngineInAir`, the Monte Carlo and tuning workers, the session's mirror under rewind and fast-forward, the account of Apollo 11's entry targeting.

**Not got to by either review:** the cases of `astro-wl-steps` and `astro-wl-numerics` were read and not run by the re-review (CI runs them; they pass); no flight was flown for group (k) or Apollo; whether the cause group (e)'s ruling 10 gives (the kick's frame) is the cause was not flown again; the browser.

### Ruling

1. **The fix round's physics stands** (fixes 1 to 3): no finding against the code.
2. **Fix 4 does what it set out to do and leaves two neighbouring paths wrong, with no check on any of them** (findings 1 to 3). The plan gives one fix round and it is spent, so this goes to the owner: (ก) a second, small round on the page's main-thread flight alone: the waiting for the data, the latest request winning, a press kept, the viewer's identity set after the build, in a small module without the DOM with unit cases of its own, `src/main.ts` using it, and one browser journey in `?physics=inline` with the data's chunk delayed; (ข) fix 4 taken back, `src/main.ts` as the first review read it, and the main-thread flight's races recorded together as a package after W-L; (ค) kept as it is and recorded. The orchestrating session recommends (ก): the races came with this pull request's own lazy chunk, and a fix with no check is what finding 3 faults. No flight's answer is in question either way. **The owner's answer, 2026-12-11, to this and to the three questions open before it (the size's ceilings, the kick, the time limits), in one message, verbatim: "เอาตามที่คุณแนะนำทั้งหมด"** (all as recommended): so (ก), a second round on the page's main-thread flight; the kick made about the plumb line as a group of its own; the time limits lengthened by a reference author; and the ceilings moved as proposed in item 4's ruling 1, with one run of the journeys on a refreshed build before the merge (`docs/DECISIONS.md`, "Decided 2026-12-11", the second entry of that date). The groups are made one at a time, the kick first because it moves every flight, each with its own hand-off run.
3. **Three checks strengthened now,** with no change under `src/` (findings 4 to 6): the section after this one.
4. **The orchestrating session's account corrected** (findings 3 and 7) in place.
5. **No further review of the physics** is called for. A second round on the page, if the owner takes it, has its own short review of its own diff.

## Task 3, the re-review: three checks strengthened (reference author)

*Written by the reference author on 2026-12-11, 15:30 to 15:50 UTC, on `wl-fix` at `a7881e96`. Nothing under `src/` changed; only `tests/astro-wl-review.test.ts`, `tests/debris-impact-longitude.test.ts` and this section are in the commit; no existing assertion's bound, value or timeout changed; `npm test`, the heavy and fleet suites, the browser and `tests/validation/*` not run. One command at a time with `--maxWorkers=1`; wall times are not measurements. Probes and breaks in the scratch worktree `fix/ref2-wt` (detached at `a7881e96`), restored after (`git checkout -- .`, the probes removed, `git status` clean). No expected value is read from the code under test: each is a round trip of two exact maps, or the Earth's own value at the stated instant.*

**What each check holds now.**

- **R2b (new, `tests/astro-wl-review.test.ts`, passes).** The hold reaches a detached rigid body, and only when asked; R2 compares two flights and cannot see a hold that is always or never made. `vegac/sso/50` in the six-DOF as R2 builds it (`sixDofRow`), once as flown and once with `airEachStage`, each to the first step at or after T+380 s: 36,170 steps each, to T+381.65 s, three of the vehicle's 10 s coasting steps from T+351 s included (where a detached body's span is a thousand 0.01 s ticks). A spy on `RigidRuntime.prototype.step` keeps, for every runtime that is not `sim.rigidRuntime`, the tick's `time` and `state.r` (its first two arguments: the tick's start) and `heldDensity` as the tick is entered, and calls the original with every argument. Heights and densities are those of a fresh Earth of the flight's date and data (`flightEarth(julianDate(cfg.launchTime), defaultEarthData())`, as R3 (a) builds one), asked after the flight, so the spy asks nothing of the flight. Asserted:
  - as flown, every tick starting at or above 86 km and under 1,000 km holds exactly that Earth's `density` at its start (`toBe`, by `Object.is`); every tick below 86 km holds NaN; more than 20,000 of the first kind. Measured **68,053 of 71,988**: the P120C 20,645 of its 24,580 from T+135.86 s (its other 3,935 below 86 km, all NaN), the fairing halves 16,166 each and the Zefiro 40 15,075 (all in the band, 155 to 194 km), the Zefiro 9 its one tick at T+346.80 s; 8,991 of them are inside a coasting step's span (three steps × three bodies × 999);
  - under `airEachStage`, NaN at every detached tick (more than 20,000; 71,988 measured).

  The case's two flights took 52.9 s in run 1 (R2 64.8 s beside it).
- **R3 (c) (new, the same file, two cases, pass).**
  - *The state.* `falcon9/leo/50` in the point mass by `flyCase`, at every step after the countdown: 3,919 steps over the ascent, the two coasts and burns, and the orbit at T+3,229.85 s. `groundPointEci(sim.earth, s.t, s.lat·DEG, s.lon·DEG, s.altitude)` is `s.r` within 1e-6 m; measured at most **5.15e-9 m** (the degrees' rounding, at T+508.09 s). The longitude by the one Earth angle (`wrapPi(atan2(r.y, r.x) − earth.angle(t))`) misses on that date by more than 1 m, asserted on the largest: **0.007 to 5.01 m** over the steps (largest at T+2,534.64 s; the pole's part along the east depends on the place, so it is not over a metre at every step).
  - *`placeOf`.* At R3 (a)'s six places, four times and two heights, `placeOf(groundPointEci(earth, t, lat, lon, h), t, env)` is `lat`, `lon` within 1e-10 degrees; measured at most **2.1e-14°** in latitude and 0 in longitude. The `DebrisEnvironment` is built as `tests/crew-descent.test.ts` builds one (no `Simulation`), with `theta` the flight's angle as `stepDebris`'s environment has it, so that the old way's break is the pole's and not a zero angle.
- **`tests/debris-impact-longitude.test.ts`, the six-DOF case's spy.** The wrapper of `RigidDebrisRuntime.prototype.step` now passes every argument it is given (`...args`), so `holdAir` reaches the runtime and the detached bodies fly held, as the app flies them. Nothing else in the file changed.

**The breaks** (each in `fix/ref2-wt`, the file copied there, the case alone by `-t`, restored after):

| break | caught by |
|---|---|
| R2b (i): the tick's hold whatever `holdAir` says (`this.runtime.heldDensity = heldDensity(this.options.earth, at, this.state.r);`) | the `airEachStage` assertion: "airEachStage, debris.1 at T+135.86 s: nothing is held (68053 of 71988 ticks hold): expected 0.00000672535188656279 to be NaN" |
| R2b (ii): never holding (`= NaN`) | the as-flown band assertion: "debris.1 at T+135.86 s: the held density is the flight's at the tick's start (68053 of 68053 ticks differ): expected NaN to be 0.000006725351886747526" |
| R2b (iii): the hold taken once before the loop from the span's start, not in the loop | the as-flown band assertion: "debris.2 at T+351.66 s: … (8991 of 68053 ticks differ): expected 4.4166290296828427e-10 to be 4.4169867942599275e-10": exactly the ticks inside the coasting steps' spans |
| R3 (c): the state's longitude the old way (`wrapPi(Math.atan2(s.r.y, s.r.x) - s.theta)` in place of `geo.lon` in `updateDerived`) | the state's round trip: 5.0135 m against 1e-6 (largest at T+2,534.64 s); the `placeOf` case passes |
| R3 (c): `placeOf` as at `c73d6e51` (`git show c73d6e51:src/physics/sim/fall.ts`) | the `placeOf` case, at all 48 points in both latitude and longitude (96 soft failures): latitude 1.9e-5° to 1.06e-4°, longitude 1.2e-6° to 2.0e-4° |

**The runs**

| run | result | time |
|---|---|---|
| 1, `tests/astro-wl-review.test.ts` at the tree | 13 of 13 pass (the ten of before, R2b, R3 (c)'s two) | 122 s (R2 64.8 s, R2b 52.9 s, R3 (c) 0.5 s) |
| 2, `tests/debris-impact-longitude.test.ts` before the spy's change | 2 of 2 fail as known: the point mass at `:113` (`c.to - c.t`), "Blok A (core): expected 0 to be greater than 0.1"; the six-DOF at its latitude line `:150`, "expected 51.45225151348289 to be close to 51.45216488872898, received difference is 0.00008662475391219004, but expected 5e-10" | 85 s |
| 2, the same after it | 2 of 2 fail at the same lines: the point mass unchanged; the six-DOF "expected 51.45344813799379 to be close to 51.453361513560566, received difference is 0.00008662443322293711, but expected 5e-10" | 78 s |
| 3, the five breaks | each caught, as in the table above | |
| 4 | `npm run typecheck` clean; `tests/repo-hygiene.test.ts` 9 of 9 | |

The six-DOF line moved more than in its last digits: Blok A's impact latitude by 1.20e-3° (about 133 m) both in the reported value and in its mirror, the pole's difference between them the same to 3e-10°. Its debris now flies held, as the app's does; the Zefiro 40 of Vega-C moved 778 m between the two holds at the review, so a move of this size for a core coming down from a coast is of that order. The case still fails at its latitude line alone, a row of Task 4's table.

**What is still held by no case.**
- The splashdown's place (`sim/ship-descent.ts`) and the drone ship's station after the flip (`rigid/debris-runtime.ts` `shipFlip`): they need flights no fleet row flies, and stay the orchestrating session's measurements (the hand-off's point 7 for the station).
- The downrange of `updateDerived`, which fix 2 also changed: R3 (c) holds the state's latitude, longitude and height, not the distance formed from them.
- R2b holds `vegac/sso/50` to T+381.65 s: the orbit's 30 s steps are not reached, and no other row; the hold's effect on the pieces' paths is R2's.
- The six-DOF's impact points and `src/main.ts`, as the fix round's hand-off has them.

### The re-review's checks: hand-off (the orchestrating session, 2026-12-11)

On `wl-fix` the reference author's commit is `203769b8` (large tier): two test files and its section above; nothing under `src/`. Checked by the orchestrating session:

1. **The diff, read line by line.** R2b watches each tick of every rigid runtime that is not the vehicle's own and compares the density it holds with a fresh Earth's at that tick's start, exactly; the spy copies and asks nothing of the flight. R3 (c) turns the state's own latitude, longitude and height back into its position at every step of a flight, and `placeOf`'s into the ground point it was given. The wrapper in `tests/debris-impact-longitude.test.ts` passes its arguments through and nothing else in that file changes. No bound, value or timeout of an existing assertion is touched; every expected value is a property (the interface's own density at the stated instant; a round trip) and none is read from the code under test.
2. **Run by the orchestrating session** in a tree of its own at the commit: `tests/astro-wl-review.test.ts` 13 of 13 (R2 60.7 s, R2b 51.6 s, R3 (c) 0.5 s), and `tests/debris-impact-longitude.test.ts` failing in both cases where it failed, the six-DOF on its new figures (point 4).
3. **Its own breaks, each restored:** the hold made whatever `holdAir` says, which is the break the re-review saw R2 pass: R2 passes again and **R2b fails** ("airEachStage, debris.1 at T+135.86 s: nothing is held (68053 of 71988 ticks hold)"); the state's longitude taken from the one angle again: R3 (c)'s state case fails by 5.0135 m and its `placeOf` case passes, as it should. The author's other three breaks (never holding; the hold from the span's start, caught on exactly the 8,991 ticks inside the coasting steps; `placeOf` the old way) were read and not repeated.
4. **What the wrapper's change shows, for the record.** With its detached bodies flown held, as the app flies them, that case's core (Soyuz's Blok A) comes down 1.20e-3° of latitude, about 133 m, from where it came down with no hold; the line that fails, the pole's 8.66e-5° between the reported latitude and the old function's, is the same to 3e-10°. That 133 m is the hold over a tick against no hold on one tumbling core; on Vega-C's pieces the same comparison gave 0.2 m to 18.6 m (the review's table). Both are inside the 0.28 km at the most that the owner took the hold with (`docs/DECISIONS.md`, 2026-12-11), and the 1 km its cases allow an impact point. The first line of this case in the list of known failures changes with it (51.45344813799379 against 51.453361513560566).

**Ruling.** Accepted. With this the re-review is closed for the flight's physics and its checks. What stays open from it is the page's main-thread flight, which the owner has now sent to a second round (the re-review's ruling 2), and the notes on the owner's list. Held by no case, as the author lists: the splashdown's place and the station after the flip (measurements), the downrange formed from the state's place, the six-DOF's impact points, `src/main.ts`.

The hand-off run is CI's on the head this is pushed with. Expected: the 114 cases of the run on `a7881e96`, the six-DOF case of `debris-impact-longitude` on its new figures; the three new cases passing.

## Task 3, the kick about the plumb line: its cases (reference author)

*Written by the reference author on 2026-12-11, 15:55 to 16:30 UTC, on `wl-kick` from `claude/s20-wl` at `21391fda`. Nothing under `src/` changed; no existing test, fixture, bound or timeout edited but the one case the owner's decision re-sets (K5); the change map not changed; `npm test`, the heavy and fleet suites, the browser and `tests/validation/*` not run or opened. One command at a time with `--maxWorkers=1`; wall times are not measurements. Every bound is the brief's, fixed from the orchestrating session's measurements before any run here; the figures beside them are this author's. The experiment was run in a scratch worktree (`kick/plumb-wt`, detached at `21391fda`), removed after.*

**What the cases hold.** The owner's decision (`docs/DECISIONS.md`, "Decided 2026-12-11, later"): the kick is made about the plumb line. It tilts from the plumb line toward the planned heading in the local-level frame and sheds nothing across the plane. The cases are in `tests/astro-wl-kick.test.ts` (new, 29 cases) and one case of `tests/astro-wl-vertical.test.ts` (K5).

- **K1, the heading flown after the kick is the plan's (19 cases, one per row, both models in each).** The row is flown by `flyCase(c)` and by `flyCase(c, 'cubesats', { model: 'sixDof', wind: 'calm', seed: 20260919 })`, to the first step at or after T+90 s (T+90.09 to T+90.10 s in the point mass, T+90.00 to T+90.01 s in the six-DOF). There the Earth-relative velocity v − ω × r is taken, with ω = `OMEGA_EARTH` about +z. Its heading is measured in the local-level frame of the flight's own vertical: up = `sim.earth.vertical(t, r)`, east = normalize(ẑ × up), north = up × east. It must be within **2.5°** of `sim.plan.azimuthRotating`. The bound comes from results.txt §5, measured in the frame of the radius:
  - with the kick about the plumb line, every row is within 1.6°;
  - at the head, the seven 1.5° kicks are 5.0° to 8.6° off.
- **K2, the two models leave together (1 case).** `falcon9/leo/50`, both models, each at the first step at or after T+160 s. The angle between the unit normals r × v is at most **1.0°**. Its sources (results.txt §4): 6.22° at the head, 0.06° with the kick about the plumb line, 0.20° at W-L's base.
- **K3, the kick's command has no part across the local-level heading (6 cases: kicks of 1.5° and 6°, each at three pads).** `AscentGuidance` alone, built as `tests/astro-wl-vertical.test.ts` builds it, with `DEFAULT_GUIDANCE`, a pitch-over height of 100 m and a 10 s kick. Each pad is flown at azimuths of 45°, 90° and 135°; the pads are 5.2° N 52.8° W, 28.5° N 80.6° W and 62.9° N 40.6° E. The guidance is driven in the Earth-fixed frame at zero angle:
  - three states of the vertical rise below the pitch-over height (each returns `vertical`);
  - then ten instants spread evenly over the kick's 10 s, the first entering it, with `plumb` = `ellipsoidNormal` at the pad, r on the pad's vertical, and v, `vAir` and `vGround` along `plumb` at 30 to 100 m/s (`requireDownrangeKick: true`, q from sea-level air). All ten return `kick`: with no speed downrange the kick begins and does not end.

  At every instant |dir · normalize(plumb × downrange)| ≤ **5e-5**, with downrange = cos az·north + sin az·east in the plumb line's own horizon. The bound is the second order of the 0.003 rad lean, since the flight lays its downrange out from the radius's horizon. So the case is not empty, the command at the kick's end must point downrange (a sign, no figure). It was written from the interfaces and from how the existing tests drive `update`; no input was lacking.
- **K4 (i), without `plumb` the command is the base's (1 case).** At 28.5° N, azimuth 90°, the 6° kick, the commands at the 1st, 6th and 10th instants of K3's drive with no `plumb` given are compared with the values recorded at `21391fda`, by `toBe`, component by component.
- **K4 (ii), the stored programme does not move (2 cases).** For `soyuz21a/leo/50` and `soyuz21b/leo/50`, both models, K1's heading error is compared by `toBe` with the value recorded at `21391fda`.
- **K5, the one existing case re-set, on the owner's word** (`tests/astro-wl-vertical.test.ts`, near its line 126). Its start is kept. Its end now holds the kick about the plumb line. The plane is stated in the test's own geometry: ĉ_n = normalize(ĉ − (ĉ·n̂) n̂), the part of the flight plane's normal across the plumb line, normal to the plumb line's vertical plane through the downrange direction. The file's header is brought into line in its two sentences on the kick. The stored programme's case, its fade (answer 25 (ก)) and every other line are as they were.

| | before | now |
|---|---|---|
| title | `the kick starts on the plumb line and ends in the plane, at the kick angle from its vertical` | `the kick starts on the plumb line and ends at the kick angle from it, in the plumb line's vertical plane through the downrange` |
| start | `angle(start.dir, plumb) ≤ 1e-12` | the same |
| across | `\|dot(end.dir, c)\| ≤ 1e-12` (in the flight plane, the radius's) | `\|dot(end.dir, cN)\| ≤ 1e-12`, `cN = normalize(c − (c·plumb) plumb)` |
| angle | `\|angle(end.dir, nP) − kickAngle\| ≤ 1e-12` (from n̂_p, the plumb line's part in the plane) | `\|angle(end.dir, plumb) − kickAngle\| ≤ 1e-12` (from the plumb line) |
| sense | `dot(end.dir, downrange) > 0` | the same |

**The headings at T+90 s, less the plan's azimuth (deg, K1's frame), at `21391fda` and with the experiment** (`kick-plumb.diff.txt` applied, `WL_KICK=plumb`):

| row | kick (point mass / six-DOF) | point mass: today | six-DOF: today | point mass: experiment | six-DOF: experiment | K1 today |
|---|---|---|---|---|---|---|
| `longmarch2d/leo/50` | 1.5 / 1.5 | **+9.02** | **+9.00** | +1.08 | +1.04 | fails |
| `saturnv/leo/50` | 1.5 / 1.5 | **+7.71** | **+7.35** | +0.89 | +0.55 | fails |
| `falconheavy/leo/50` | 1.5 / 1.5 | **+7.05** | **+7.15** | −0.30 | −0.33 | fails |
| `falcon9/leo/50` | 1.5 / 3.5 | **+6.82** | **+3.19** | −0.17 | +0.40 | fails (both) |
| `starship/leo/50` | 1.5 / 1.5 | **+6.59** | **+6.78** | −0.21 | −0.24 | fails |
| `h3/leo/50` | 1.5 / 1.5 | **+6.12** | **+5.96** | +0.93 | +0.93 | fails |
| `longmarch5/leo/50` | 1.5 / 1.5 | **+5.26** | **+5.21** | +0.11 | +0.03 | fails |
| `angaraa5/leo/25` | 3.1 / 8 | **+4.51** | +2.34 | +1.56 | +1.19 | fails (point mass) |
| `longmarch3be/leo/50` | 4 / 4 | **+3.44** | **+3.29** | +1.12 | +0.95 | fails |
| `vulcan/leo/50` | 3 / 3 | **+3.14** | **+3.05** | +0.05 | +0.00 | fails |
| `h2a202/leo/50` | 4 / 4 | +2.09 | +2.21 | +0.60 | +0.60 | passes |
| `protonm/leo/50` | 6 / 6 | +1.23 | +1.12 | −0.26 | −0.36 | passes |
| `atlasv551/leo/50` | 6 / 8 | +0.94 | +0.96 | +0.06 | +0.14 | passes |
| `electron/leo/50` | 6 / 6 | −1.74 | −1.64 | −0.26 | −0.22 | passes |
| `ariane64/leo/50` | 6 / 6 | +0.11 | +0.18 | −0.03 | −0.02 | passes |
| `sputnik8k71ps/leo/50` | 3 / 5 | +1.30 | +1.36 | −1.21 | −0.50 | passes |
| `vostok8k72k/leo/50` | 3 / 4 | +1.86 | +1.83 | −1.15 | −0.67 | passes |
| `soyuz21a/leo/50` | programme | +0.42 | +0.35 | +0.42 | +0.35 | passes; experiment identical by `toBe` |
| `soyuz21b/leo/50` | programme | +0.42 | +0.58 | +0.42 | +0.58 | passes; experiment identical by `toBe` |

Against the brief's columns:

- **The seven 1.5° kicks** fail in both models: 5.21° to 9.02°. Falcon 9's six-DOF, the one that could fall either side, stands at 3.19° and fails.
- **The three middle rows** fail on five of six figures. Angara-A5's point mass is at 4.51°. Of the five that could fall either side, four fail (3.05° to 3.44°) and Angara-A5's six-DOF passes (2.34°).
- **The long kicks and the programme rows** pass.
- **With the experiment** every row is within 2.5°: the seven within 1.08°, the middle three within 1.56°, the long kicks within 1.21°, and the programme rows bit for bit.

**K2:** 6.220° today (fails) and 0.0596° with the experiment.

**K3:** the largest across part over the ten instants, today and with the experiment:

| pad | az 45° | az 90° | az 135° | experiment, largest |
|---|---|---|---|---|
| 5.2° N, 1.5° kick / 6° kick | 4.27e-4 / 4.25e-4 | 6.04e-4 / 6.01e-4 | 4.27e-4 / 4.25e-4 | 2.4e-9 / 9.5e-9 |
| 28.5° N | 1.99e-3 / 1.98e-3 | 2.81e-3 / 2.80e-3 | 1.99e-3 / 1.98e-3 | 5.2e-8 / 2.1e-7 |
| 62.9° N | 1.93e-3 / 1.92e-3 | 2.73e-3 / 2.71e-3 | 1.93e-3 / 1.92e-3 | 4.9e-8 / 1.9e-7 |

All six cases fail today, the 5.2° pad too: its lean, about 6e-4, is twelve times the bound. With the experiment all pass; at azimuth 90° the plane is the same to 2e-16.

**K4 (i)** passes at the base by construction and passes with the experiment: the three commands are the same bits.

**K5** fails today: the end's across part is 2.95e-3 against 1e-12. It passes with the experiment.

**The runs**

| run | result | time |
|---|---|---|
| `npx vitest run tests/astro-wl-kick.test.ts --maxWorkers=1` at the commit | 29 cases, **17 fail, 12 pass**. Fail: K1's first ten rows (the seven 1.5° kicks, Angara-A5, Long March 3B/E, Vulcan), K2, K3's six. Pass: K1's nine others (the seven long kicks, the two programmes), K4 (i), K4 (ii)'s two. Every figure the same bits as the recording run before the commit | 133 s (the recording run 166 s) |
| The experiment, in `kick/plumb-wt`: `git apply` of `kick-plumb.diff.txt`, this file and the re-set `astro-wl-vertical.test.ts` copied in, `WL_KICK=plumb` | 2 files, **34 of 34 pass** (29 here, 5 in `astro-wl-vertical`) | 156 s |
| `tests/astro-wl-vertical.test.ts` at the commit | 5 cases, 4 pass, 1 fails: K5's, as above (it passed at `21391fda` and pins the replaced design) | |
| `npm run typecheck` | clean | |
| `npx vitest run tests/repo-hygiene.test.ts tests/architecture.test.ts` | 2 files, 16 of 16 | |
| `node --test tests/verification/*.test.mjs` | 128 of 128 | 7.0 s |

The file's time is under four minutes. Of it, the six-DOF flights to T+90 s take 2 to 7 s a row, and Falcon 9's to T+160 s is the longest. Its figures are written to a file only when `WL_KICK_OUT` names one; no assertion reads them.

**The change map.** `node scripts/verification/select-checks.mjs --files src/physics/guidance.ts` selects `tests/astro-wl-kick.test.ts`, through `physics-shared` (`src/physics/**`, every unit file), not through `astro`. A change to the test file itself selects it through `astro` and `changed-tests-run-themselves`. Nothing changed there.

**What is not held by a case.**
- **The wind scenarios.** K1 and K2 fly the six-DOF in calm air only. `requireDownrangeKick`'s ground-velocity test in a crosswind or shear is `tests/rigid-wind-guidance.test.ts`'s, and it builds its inputs without `plumb`.
- **A stored programme's own fade.** K4 (ii) holds the programme rows' heading at T+90 s, not the fade over Θ_f; that is `astro-wl-vertical`'s programme case, unchanged.
- **The heading after the closed loop takes over.** K1 measures at T+90 s and K2 at T+160 s. Neither looks at the node flown or at the orbit; the probe, the grid and the fleet are the orchestrating session's.
- **The kick in the gravity turn's hand-over.** K3 holds the command inside the kick, not the moment it ends (no case drives the downrange speed past the kick angle with `plumb` given).
- **The two Sun-synchronous rows**, about 7° off their plan at the base, the head and the experiment alike: not in K1 (results.txt §5; not W-L's).
- **Other launchers and other payload fractions.** K1 has one row per launcher, at 50 % (Angara-A5 at 25 %).
- **The frame.** K1's frame is the flight's own vertical. Its figures stand up to 0.44° from results.txt §5's radius frame (`longmarch2d` point mass 9.02° against 8.58°; `h2a202` six-DOF 2.21° against 1.80°), a little more than the brief's "about 0.3°". No row changes side of the bound by it.

**Noted for the orchestrating session.**
1. With the experiment, Angara-A5's point mass stands at 1.56°, beside the brief's "after" figure of 1.5° (1.40° in the radius frame). It is inside the bound of 2.5°, so the case passes as the column says.
2. K5 changes an existing case's result, from passing to failing at `21391fda`, by design: it now pins the owner's design.
3. While reading `src/physics/guidance.ts`'s constructor, a line range ran into the first nine lines of `update`'s body. They hold the radial ENU frame, the downrange laid out from it, the comment naming ĉ, ε⊥, n̂_p and ĥ_p, and `nHat = plumb ?? up`. The diff's context lines (the kick's two `leaned(…)` sites) were also seen when applying it. Nothing in K3 or K5 rests on them beyond what the brief states. K5's plane is the brief's ("the plumb line's own vertical plane through the downrange direction", in the test's `c` and `plumb`).

### The kick's cases: hand-off (the orchestrating session, 2026-12-11)

The group is the owner's answer of 2026-12-11 (`docs/DECISIONS.md`, "Decided 2026-12-11, later"): the kick made about the plumb line, as a group of its own, before the re-record. On `wl-kick`, from the head `21391fda`, the reference author's commit is `98e3e141` (large tier): `tests/astro-wl-kick.test.ts`, the one case of `tests/astro-wl-vertical.test.ts` the decision re-set, and its section above. Nothing under `src/`. Checked by the orchestrating session:

1. **The cases, read against the brief.** Every bound is the brief's, fixed before the author ran anything, from the orchestrating session's measurements at the head and on the scratch experiment (`wl-cross/kick-plumb.diff.txt`): K1's 2.5° between the seven short kicks' 5° to 9° and the experiment's 1.6° at the most; K2's 1.0° between 6.2° and 0.06°; K3's 5e-5 between today's 4e-4 to 3e-3 and the second order of the lean. K4 pins what must not move at the base's own values.
2. **The one existing case re-set, on the owner's word.** `tests/astro-wl-vertical.test.ts`, part (iii)'s kick case. It held the kick's end in the flight plane at the kick angle from the plumb line's part in that plane (`|dir·ĉ| ≤ 1e-12`, the angle from n̂_p). It now holds the kick's end at the kick angle from the plumb line itself, with no part across the plumb line's own vertical plane through the downrange direction (`|dir·ĉ_n| ≤ 1e-12`, ĉ_n the part of ĉ across the plumb line); its start on the plumb line and both bounds of 1e-12 are as they were. The author's section sets the old and the new assertion side by side. Nothing else in that file changed: the stored programme's fade (answer 25 (ก)) stands.
3. **Run by the orchestrating session** in a tree of its own. At the commit: 34 cases in the two files, 16 pass and **18 fail**, the author's list and figures: K1 on ten rows (9.02° for Long March 2D down to 3.14° for Vulcan, each first in the point mass), K2 at 6.220°, K3 in all six cases (4.2e-4 to 2.0e-3 at the first azimuth), and the re-set case at 2.95e-3. With the experiment applied and switched on: **34 of 34 pass.**
4. **Two things the author says, kept on the record.** Its frame for K1 is the flight's own vertical, where the orchestrating session's table was in the radius's: the figures differ by up to 0.44°, more than the brief's "about 0.3°", and no row changes side of its bound. And it saw the first nine lines of `AscentGuidance.update` by accident (a range of lines that ran past the constructor) and the experiment's context lines when applying it; K3 and the re-set case are written from the brief's statements, and the experiment holds both to the bound.
5. **Not held by these cases,** from the author's list: wind; a stored programme's own fade; the heading or the node after the closed loop takes over; the instant the kick ends; the two Sun-synchronous rows; other payload fractions.

**Predictions for the implementer,** made by the orchestrating session on this base's flights with the experiment: the probe (24 of the 27 fleet flights move, the three of the stored programmes do not; no status and no failure list changes; the Δv left on `angaraa5/leo/25` +34.1 m/s) and the 21 six-DOF flights' first 160 s, which are those measured before the question was put, in every value.

**Ruling.** The cases are accepted. The implementer (large tier) is seated on `wl-kick` at this commit; it edits nothing under `tests/`. These 18 cases are red until its commit and are not pushed before it.

## Task 3, the kick about the plumb line (implementer)

*Written by the implementer on 2026-12-11, 16:10 to 17:15 UTC, on `wl-kick` from `c82282d2`. One file under `src/` changed; nothing under `tests/` edited; `src/data/vehicles.ts` not changed. One command at a time with `--maxWorkers=1`; wall times are not measurements. `npm test`, `tests/heavy/`, the fleet suites and the fleet's acceptance grid, the browser and `tests/validation/*` not run.*

**The change.** In `AscentGuidance.update` (`src/physics/guidance.ts`) the kick's end test and its command both take the plumb line's own frame for the whole kick, `leaned(1)` (v̂ = n̂, ĥ = ĉ × n̂), in place of `leaned(1 − f)`: the command is cos θ·n̂ + sin θ·ĥ and its pitch is read from n̂. It is `wl-cross/kick-plumb.diff.txt`'s arithmetic with no switch; the comments at the two sites and the file's header say so, and the plan's "from the plumb line into the plane" is gone from them.

**The kick's frame elsewhere.** `grep leaned(` and `kickProgress`: the two sites above and `kickProgress`'s definition; the one other `leaned(…)` is the stored programme's own fade over Θ_f (`PROGRAMME_LEAN_FADE_DEG`, answer 25 (ก)), not the kick's frame, and is unchanged.

**The runs**

| run | result | time |
|---|---|---|
| 1. `tests/astro-wl-kick.test.ts tests/astro-wl-vertical.test.ts` before the edit | 34 cases, **18 fail, 16 pass**: K1's ten rows (the seven 1.5° kicks, Angara-A5, Long March 3B/E, Vulcan), K2, K3's six, and the re-set case of the vertical file (2.95e-3); the reference author's list | 110 s |
| 2. the same two files after | **34 of 34 pass** | 114 s |
| 3a. the probe (`wl-time/flights.test.ts.txt`, `WL_ROUNDS=1 WL_PARTS=fleet,placement,lessons,apollo`) against `probe-pred-plumb.json` with `strict-compare.mjs` | fleet rows 27, hashes the same 27; others 14; **3,476 values compared, 0 differ** | 44 s |
| 3b. the six-DOF instrument (`wl-cross/sixdof-160s.test.ts.txt`) against `six160-pred-plumb.json` | the two files byte for byte the same (`cmp`); 21 flights, **1,682 values, 0 differ** | 235 s |
| 5. `explicit-guidance`, `ascent`, `astro-wl-*` (21 files), `rigid-soyuz-programme`, `historical-vehicles`, `panel-verdict`, `mission` | 27 files, 227 cases: **223 pass, 4 fail, each on `ci/full-f1.txt`**; no case fails that is not on it (below) | 20 min 7 s |
| 6. `npm run typecheck` | clean | |
| 6. `tests/repo-hygiene.test.ts tests/architecture.test.ts` | 2 files, 16 of 16 | |
| 6. `node --test tests/verification/*.test.mjs` | 128 of 128 | 6.0 s |
| 6. `npm run build`; `node scripts/bundle-budget.mjs` | build clean; the budget red as at the base: `other chunks` 2,410.2 kB (+42.2 over 2,368.0), `precache code` 11,357.1 kB (+45.1 over 11,312.0); also `th-*.js` 766.3 (+1.3), `ru-*.js` 599.7 (+0.7); every other group within its ceiling | |

The probe and the instrument were copied into `tests/` for their runs and removed after; `git status` showed only the two files of this commit before it. `tests/guidance*.test.ts` of the brief's list matches no file in this tree (the guidance's files are `explicit-guidance`, `ascent` and the two `rigid-*-guidance` files, the latter not in the list and not run).

**Run 5 against the known-failing list.** The four failures are the list's own cases:
- `historical-vehicles`, Mercury-Redstone 3's point mass: **fails on another figure**, 25.738 against the list's 25.484 (bound 25). Listed here as the brief asks; the flight flies a kick, so the move is this change's.
- `mission`, the autotune case: time-out at 300 s, as listed (on the slow list; not worked on).
- `panel-verdict`, the range-safety corridor: the same message.
- `rigid-soyuz-programme`, Progress MS: 141.49804612641688, the same figure (a stored programme; it does not move).

No case of the list in these files now passes.

**The deliberate breaks** (each on a scratch copy of the committed file in `kick/breaks/`, copied in, the two files of run 1 run, the file copied back; `cmp` equal after each):

| break | result | caught by |
|---|---|---|
| (a) the command back on `leaned(1 − f)`, the end test on the plumb line | 18 fail, 16 pass | K1's ten rows, K2, K3's six, K5: the same 18 as before the change |
| (b) the end test back on `leaned(1 − f)`, the command on the plumb line | **34 of 34 pass** | **no case**: the end test's frame is not held (the reference author's "the instant the kick ends" is not held by a case) |
| (c) the fade twice as fast, `leaned(max(0, 1 − 2f))` at both sites | 19 fail, 15 pass | K1's ten rows and Vostok's, K2, K3's six, K5 |

**Sizes.** `src/physics/guidance.ts` +7 −4 lines (comments and the two `leaned(1)`); `changes/claude-s20-wl.md` one line and the PROGRESS cell's clause.

**Not run.** The fleet's acceptance grid (`tests/fleet-defaults.test.ts`, the orchestrating session's), `npm test`, `tests/heavy/`, the fleet suites, the browser, `tests/validation/*`, the wind files (`rigid-wind-guidance`, `rigid-guidance-attitude`).

### The kick about the plumb line: hand-off (the orchestrating session, 2026-12-11)

On `wl-kick` the implementer's commit is `c0d329f0` (large tier): `src/physics/guidance.ts` (+7 −4), its section above, the fragment's line. Checked by the orchestrating session:

1. **The diff, read line by line.** Two sites of `AscentGuidance.update` and nothing else under `src/`: the kick's end test and the kick's command each take the plumb line's own frame for the whole kick (`leaned(1)`), where they took the frame with the across-plane lean faded out by the kick's progress; the kick's angle still grows with that progress. The comments at both sites and the file's header say what the kick does now. The stored programme's fade is untouched (answer 25 (ก)). It is the arithmetic of the scratch experiment the owner's answer was given on, with no switch. Nothing under `tests/` is in the commit.
2. **The cases at the commit,** run by the orchestrating session in a tree of its own: `tests/astro-wl-kick.test.ts` and `tests/astro-wl-vertical.test.ts`, **34 of 34** (18 failed before the change); `typecheck` clean; `repo-hygiene` and `architecture` 16 of 16; `tests/verification` 128 of 128.
3. **The flights are the predicted ones.** The probe at the commit equals the prediction made on the base with the experiment in every value (27 of 27 hashes; 3,476 values). The 21 six-DOF flights' first 160 s equal theirs byte for byte. So what the owner was shown before answering is what is flown: against the head before this group, 24 of the 27 fleet flights move and the three of the stored programmes do not; no status and no failure list changes; every heading after the kick within 1.6° of the plan (9.0° at the most before).
4. **The whole of `tests/fleet-defaults.test.ts`:** 164 cases, 161 pass, the same three failing (Vega-C's AVUM+ case on its event log, which moves with its flight); **the acceptance grid 131 of 131.** Both launchers adjusted on 2026-12-11 keep their rows with their adjusted values.
5. **A break the implementer found no case for, measured.** With the kick's command left about the plumb line and only its end test put back on the faded frame, all 34 cases pass. The orchestrating session flew the probe's fleet with that break: **6 of the 27 flights move** (Falcon 9's perigee by 389 m). So the end test's frame is held today by no case, and from the re-record on by the fingerprint's hashes, which pin every one of those flights. It is recorded here and not given a case of its own: the end test and the command are one line each and are read together.
6. **The implementer's other runs, read:** 27 files of the guidance's own and the `astro-wl` cases, 227 cases with 4 failing, all on the list, one of them on another figure (Mercury-Redstone 3's downrange, 25.738 km against 25; 25.484 before); its breaks (a) and (c) caught by the 18 cases and by 19; the build passes and the budget is red on the same four groups with the same figures.

**Ruling.**

1. **Accepted.** The kick is about the plumb line in both models; the design note in the code and the one existing case re-set on the owner's word say so.
2. **Every pinned figure of a flight with a kick moves again,** once, before the re-record: the fingerprint's hashes (24 of 27 against the head before), the six-DOF hash file's (not run again), and the pinned figures of the cases on the list. The hand-off run shows which first lines change.
3. **Group (e)'s ruling 10 and the two launchers' adjustment** were made with the kick as it was; both rows hold with the kick as it is (point 4), and with the launchers' original values they would still fail (the item 3 section's measurement). Nothing there changes.
4. **Not held by a case:** the end test's frame until the re-record (point 5); wind; the heading after the closed loop takes over; the two Sun-synchronous rows, about 7° off their planned azimuth before and after, which are not the kick's and stay on the owner's list.

**The run on `21391fda`, for the record** (the re-review's checks and the owner's answers; no code). CI's run [48818922958](https://github.com/ROYIN001/Orbitlab/actions/runs/48818922958): 430 files, 47 fail; 11,448 cases, 117 fail (34, 60 and 23): the 114 of the run before, `debris-impact-longitude`'s six-DOF case on its new figures, and three time-outs on runners a fifth to four fifths slower than the run before's (1,180 s, 1,069 s and 1,378 s against 975 s, 887 s and 752 s): `ascent`'s Soyuz crew ship (30 s) and `satellite-diagrams` (5 s), both named in the owner's answer on the limits, and a new name, `tests/rendezvous.test.ts`, "TORU › misses a contact outside the limits, and Kurs backs away to try again", 5.5 s of the default 5 s (3.7 s on the run before). The three new cases of the re-review pass. `build` red at the budget step only.

The hand-off run is CI's on the head this is pushed with. Expected: the 114 cases, many on other figures (every flight with a kick), the 29 new cases and the re-set one passing; a failing case outside the list, other than a time-out of a slow runner, is looked into before anything else.

## The page's main-thread flight, a second round: the gate's cases (reference author)

*Written by the reference author on 2026-12-11, 17:00 to 17:15 UTC, on `wl-gate` from `claude/s20-wl` at `f4e26182`, before the module exists. Nothing under `src/` changed; no existing test, fixture, bound or timeout edited; the change map not changed; `npm test`, the heavy and fleet suites, the browser and `tests/validation/*` not run. One command at a time with `--maxWorkers=1`. The scratch implementation lived in a scratch worktree (`gate/wt`, detached at `f4e26182`), removed after; it is not committed.*

**What the cases hold.** The owner's decision (`docs/DECISIONS.md`, "Decided 2026-12-11, later", the fourth row): the waiting for the flight's data moves out of `src/main.ts` into `src/session/flight-data-gate.ts` (`FlightDataGate`, no DOM), with cases of its own. The cases are `tests/session-flight-data-gate.test.ts` (new, 12 cases). Fakes only: `ready` a flag, `load` one promise resolved by hand and given to every call, `build`, `fly` and each `after` writing to one ordered log; no timers, microtasks awaited (50 turns). The module is looked up through `import.meta.glob('../src/session/flight-data-gate.ts', { eager: true })`, as `tests/astro-wl-review.test.ts` looks up `geodeticOfEci`: the file type-checks and loads without the module, and every case fails on one message until it exists.

- **G1, ready (1 case):** with `ready` true, `ask` returns true and builds at once; `load` is never called; a Launch logs build, fly, after; a request without `launch` logs build, after and no fly; nothing is waiting.
- **G2, the press is kept (1 case; the first review's finding 5 (c)):** not ready, `ask(A, { launch: true })` returns false and builds nothing (also after microtasks, before the load ends); `waiting` and `launchWaiting` true. When the load ends: build A, fly, after A, once each and in that order; then `waiting` and `launchWaiting` false.
- **G3, the latest request wins (3 cases; the re-review's finding 1, the fallback):** two Launches waiting: only NEW is built, flown and followed, once. OLD without `launch` (the fallback of a mission not playing) then NEW a Launch: the same, and `launchWaiting` goes false then true. Three requests (Launch, pad only, Launch): only the third.
- **G4, the viewer's identity is set after the build (2 cases; the re-review's finding 2):** `after` has not run when `ask` returns; it runs once, after W's build and fly. A Launch that supersedes W: W's `after` never runs.
- **G5, a request that only shows the pad displaces a waiting Launch (1 case; a reset or a loaded project while the data load):** `launchWaiting` goes false while `waiting` stays true; when the load ends B is built and nothing flies or is followed.
- **G6, a request made once the data are ready, before the waiting one is served (1 case):** the load ends (`ready` true, the promise resolved) and in the same tick `ask(B)` returns true and logs build B, after B at once; after the microtasks the log is unchanged: A is never built, flown or followed.
- **G7, a load that fails still serves the request, and a joined load builds once (2 cases):** `load` shaped as `loadFlightData` is (an import that rejects, turned into a promise that resolves either way and sets `ready`): the waiting Launch is built, flown and followed as in G2. The same mission asked for twice as a Launch during one load (one shared promise): one build, one fly, only the second request's `after`.
- **G8, nothing is kept across served requests (1 case):** after G2's sequence, `ask(C, { launch: true })` with the data ready returns true and logs build C, fly, after C; A is not built again; nothing waits.

Every rule was told from the interface's comments: the order build, fly, after from `ask`'s ("built now, then set flying when `launch`, then `after`"); a superseded request's `after` from `GateAsk.after`'s ("never for a request that was superseded"); G6 from "if it is still the latest". No stop was needed.

**The runs.**

1. `npx vitest run tests/session-flight-data-gate.test.ts --maxWorkers=1` on this file as committed: 12 of 12 fail, each at the lookup in `harness` (`FlightDataGate is not exported from src/session/flight-data-gate.ts (the second round adds it): expected 'undefined' to be 'function'`). The import itself does not fail: the glob finds no file and gives `{}`, so the file loads and no case gets past the lookup.
2. A scratch implementation of 30 lines (a ticket counted on every `ask`, the waiting request served on the load's `then` only when its ticket is the latest, a request served at once when `ready`): 12 of 12 pass.
3. Three breaks on it, each run once:
   - the waiting request built without checking that it is still the latest: 7 fail (G3's three, G4's superseded case, G5, G6, G7's joined load); 5 pass;
   - `after` called before the build: 10 fail (G1, G2, G3's three, G4's first, G6, G7's two, G8); G4's superseded case and G5, which have no `after` that is called, pass;
   - a superseded request's `after` still called: 7 fail (G3's three, G4's superseded case, G5, G6, G7's joined load).
4. `npm run typecheck`: passes with the module absent.
5. `npx vitest run tests/repo-hygiene.test.ts tests/architecture.test.ts`: 2 files, 16 cases pass (run twice: the first run's summary was cut off by the tail of its output).
6. `node --test tests/verification/*.test.mjs`: 128 of 128 pass.

**The change map** (`scripts/verification/change-map.json`, read with `scripts/verification/select-checks.mjs`; nothing changed there):

- a change to `src/main.ts` selects this file through `composition-root` (`unit: ["*"]`);
- a change to `src/session/flight-data-gate.ts` matches `always-repo-hygiene`, `app-build`, `session-worker` and `privacy-inventory`, and at 68724f3d **did not select this file**: `session-worker` names its unit files one by one and this one was not among them, so a change to the gate alone ran its 12 selected unit files without its own cases. The orchestrating session ruled the gap closed; the second commit below adds the file to `session-worker`'s list;
- a change to this test file selects it through `changed-tests-run-themselves`.

**Not held.**

- The wiring in `src/main.ts`: that `preview`, `launch`, `reset`, the edit handler (`previewsChange`) and `physicsFallback` all ask through one gate (finding 1 is the fallback asking outside it); that `startWatch` sets its watch, soundtrack and payload name in `after` (finding 2); that `ready` is false only on the main thread with the data not loaded. Only the browser journey and reading reach these.
- The module's own shape: no DOM, no import of `src/main.ts`, no import of the flight's data. `tests/architecture.test.ts` checks the DOM tokens only for `session/core.ts`, `protocol.ts` and `mirror.ts`, so the new file is not in it; no case here reads the module's text.
- `waiting` and `launchWaiting` after G6's served request (the interface reads as both false; not asserted), and while the request is being served (inside `build`, `fly` or `after`).
- How many times `load` is called (G7 holds one build, not one load); a `load` that rejects (outside the contract); `ready` still false when the load ends; a `build` or `fly` that throws (the page's `preview` catches its own).
- The re-review's notes: a press followed by an edit while the data load keeps the edit and loses the press (G5 holds this as the rule, as the latest request); the WebMCP tool `launch_mission` answering "playing" while a launch waits (`launchWaiting` could answer it; not held).

**The second commit (the change map, on the orchestrating session's ruling).** `scripts/verification/change-map.json`: the rule `session-worker` gains `tests/session-flight-data-gate.test.ts` in its `unit` list, after `tests/session.test.ts`; nothing else in the map changes. No test under `tests/verification/` pins that list or a count it moves (`change-map-trials.json` names `worker-language-boundary` as an expected check only).

Runs, each once: `node --test tests/verification/*.test.mjs` 128 of 128 pass; `node scripts/verification/select-checks.mjs --files src/session/flight-data-gate.ts --json` now selects 13 unit files, this one among them by `session-worker` (the same four rules, not the full set); `npx vitest run tests/repo-hygiene.test.ts` 9 of 9 pass.

### The gate's cases: hand-off (the orchestrating session, 2026-12-11)

The round is the owner's answer of 2026-12-11 to the re-review's ruling 2 (`docs/DECISIONS.md`, "Decided 2026-12-11, later", the fourth row): a second round, beyond the plan's one, on the page's main-thread flight alone. On `wl-gate`, from the head `f4e26182`, the reference author's commits are `68724f3d` (the cases) and `8fafe707` (the change map), large tier. Nothing under `src/`. Checked by the orchestrating session:

1. **The interface was fixed in the brief before a case was written:** a class `FlightDataGate` in `src/session/flight-data-gate.ts`, without the DOM, given four things by the page (`ready`, `load`, `build`, `fly`); one method, `ask(cfg, { launch, after })`, and two readings, `waiting` and `launchWaiting`. The rules it holds are the findings turned into statements: a request made while the data load waits and is not lost; the latest request only is served; a mission is built, then set flying when it was a Launch, then followed by its own `after`; a request that was superseded is never built and never followed.
2. **The cases, read line by line** (`tests/session-flight-data-gate.test.ts`, 12 cases, G1 to G8). Fakes only and no timers; one ordered log of `build`, `fly` and each `after`, compared whole, so that an order is held and not only a count. G3 is the fallback's race (the re-review's finding 1) in three forms; G4 is the viewer's identity (finding 2), with the superseded launch that must not be followed; G2 is the press kept (the first review's finding 5 (c)); G5 and G6 fix what the page already means by "the latest"; G7 is a load that fails.
3. **Run by the orchestrating session** at `68724f3d`: 12 of 12 fail, each on the one message that the class is not exported yet; the file loads and type-checks without the module. The author's scratch class (not committed, not shown to the implementer) passed 12 of 12, and its three breaks failed 7, 10 and 7 cases; the orchestrating session makes its own breaks on the implementer's module.
4. **The change map,** on the author's finding: a change under `src/session/` selected the rule `session-worker`, whose unit files are listed by name, and the new file was not among them. The author added it (`8fafe707`), nothing else in the map; `tests/verification` 128 of 128; a change to the module alone now selects the gate's cases.
5. **Not held by these cases,** and said here so that it is not taken for held: all of the wiring in `src/main.ts` (that every request goes through the gate, the fallback among them; that `startWatch` gives its identity as `after`; that an edit while a Launch waits does not displace it). That is the journey's, which a separate browser session writes and runs in `?physics=inline` with the data's chunk delayed, on the code before this round and after it, and the reading's.

**Ruling.** The cases are accepted. The implementer (large tier) is seated on `wl-gate` at this commit: the module, and `src/main.ts` using it; it edits nothing under `tests/`.

## The page's main-thread flight, a second round (implementer)

*Written by the implementer on 2026-12-11, on `wl-gate` at `0e4248bd`. Nothing under `tests/` changed; no other file under `src/` than the two below. One command at a time with `--maxWorkers=1`; `npm test`, `tests/heavy/`, the fleet suites, the browser and `tests/validation/*` not run.*

**The change.**

1. `src/session/flight-data-gate.ts` (new): `FlightDataGate<C>` with `GateAsk`, `GateDeps`, `ask`, `waiting` and `launchWaiting`, as the cases' header gives them. No DOM and no import. Every `ask` takes a ticket. With `ready` true, the request is served at once: the waiting request cleared, `build`, `fly` when `launch`, then `after`. Otherwise it is kept as the waiting request and served on `load()`'s `then` only if its ticket is still the latest.
2. `src/main.ts`: one gate, `missionGate`. `ready` asks `physicsWorkerOrNone()` and then "not on the main thread, or `flightDataReady()`"; `load` is `loadFlightData`; `build` is `buildMission` (the body of `preview` after its wait, as it was); `fly` is `startFlying`. `inlineAsked` is gone.
   - `preview(cfg)` keeps `!this.scene` and asks the gate. `launch(cfg, after?)` keeps `!this.started || !this.panel.isValid()`, asks with `launch: true` and no longer calls `startFlying`.
   - `physicsFallback` keeps the warning, the worker ended and the mode set to the main thread, and asks the gate with `launch: this.playing` in place of its own `loadFlightData().then` (finding 1).
   - `startWatch` gives the warp, `watch.begin`, the soundtrack, the payload's name and the mission's name to `launch` as `after` (finding 2).
   - The edit handler: `const held = change === 'edit' && this.missionGate.launchWaiting`, then `previewsChange(stage, this.playing || held, change)`. The brief's first wording (`this.playing || launchWaiting` for every change) would also have held a mission replaced on purpose: every loader (the work dialog's restore, Build's "Fly it", Orbit's hand-over, a lesson, a Monte Carlo run, a template, a file) sets `playing = false` and reaches the gate only through `onChange(cfg, 'replace')`. The implementer stopped on that. The orchestrating session ruled that only an `'edit'` is held while a Launch waits, and a `'replace'` asks and displaces it (G5). `previewsChange` and its file are not changed.

**The other callers of `preview` and `launch`, and what they do now.**

- `preview`:
  - the start's pad (`init`, the workspace's mission) and the link's and stored mission's unusable fallbacks: each asks the gate for the pad, as before;
  - `reset()`: asks, and displaces a waiting Launch;
  - the edit handler: as above;
  - `src/mcp.ts` `configure_mission` (`host.preview(cfg)`): asks for the pad, and displaces a waiting Launch. This matches today's rule, where `preview` took the latest ticket.
- `launch`:
  - the panel's `onLaunch`: asks with `launch: true`;
  - `startWatch`: the same, with its `after`;
  - `src/mcp.ts` `launch_mission` (`host.launch(cfg)`): asks with `launch: true`. `McpAppHost.launch(cfg)` still type-checks against the new optional argument.

**Left as before, as briefed.** A Launch whose session cannot be built (`createSession` throws, `buildMission` returns) is still followed by `fly`, so it resumes the mission before it, as before W-L. `launch_mission` still answers `playing: true` while a launch waits for the data (`src/mcp.ts` not touched). Neither needed touching.

**The fallback always waits, and why.** `physicsMode` is set to `'inline'` in two places only (`physicsWorkerOrNone` when no worker can be had, and `physicsFallback`) and never back to `'worker'`. A page that has flown on the main thread therefore never gets a worker again, and a worker fails at most once per page. `flightDataReady()` is set only by `loadFlightData`, and in `src/main.ts` that is called only as the gate's `load`. The gate calls `load` only when `ready` is false, which needs the main thread. The other modules that import the data's chunk (the lesson re-check, the ratings and readiness jobs) do not set the flag. So when a worker fails, the data have never been loaded through `loadFlightData`, `ready` is false and the fallback's request waits, as it always waited before.

If the data were already loaded, the gate would serve the fallback at once, inside the failing `WorkerSession`'s `fail()`. When that failure is a `postMessage` throwing inside the `WorkerSession` constructor, this runs re-entrantly inside the outer `buildMission`'s `createSession`. The inline session would be built and then overwritten by the outer build's assignment of the disposed worker session. This cannot happen today.

**The walk-through** (by reading `src/main.ts` after the change; in `?physics=inline` with the data's chunk still loading, so nothing has been built yet; the start's own pad request is the first waiting request).

| sequence | what happens now, step by step |
|---|---|
| a Launch | `launch` → `ask(cfg, { launch: true })`: `ready` false, so the Launch is kept (superseding the start's pad request) and `ask` returns false; nothing is built and `launchWaiting` is true. The load ends: the start's `then` sees a stale ticket and returns; the Launch's `then` clears the waiting request, `buildMission(cfg)` (session, pad, `playing = false`), `startFlying` (`playing = true`, the panel running). |
| two Launches | The second `ask` takes the later ticket and replaces the waiting request. At the load's end only the second is built and flown, once; the first's `then` returns on its stale ticket. |
| a Launch, then an edit | The edit comes through `onChange(cfg, 'edit')`: `held` is true (an edit, a Launch waiting), so `previewsChange` is false and nothing is asked. The panel shows the edited mission. At the load's end the Launch builds and flies the configuration it was pressed with. `buildMission` stores `this.panel.missionState()` when `workspace.persists`, which is **the edited mission**, while the pressed one flies. **With a worker** the same sequence stores the pressed mission: the Launch builds at once (storing the panel's state, which is then the pressed one) and the edit made while it flies is held and not stored until the next preview or launch. **The two differ:** inline, the stored mission is the edited one at once; with a worker, it is the pressed one until the next build. Not fixed; for the owner's list. |
| a Launch, then a reset | `reset` → `preview` → `ask(cfg)` without `launch`: the waiting request is replaced and `launchWaiting` becomes false. At the load's end the pad is built and nothing flies (G5). A mission replaced on purpose (`'replace'`) does the same through the edit handler. |
| a viewer launch (`startWatch`) | `goLive`; `loadViewerMission` → `panel.loadMission` → `onChange(cfg, 'replace')`: not held, so `preview` asks for the pad, which waits. `launch(cfg, after)` asks with `launch: true` and supersedes it. Nothing of the viewer is set yet. At the load's end: `buildMission` (which resets the watch, the soundtrack and the payload key), `startFlying`, then `after`: warp 1, `watch.begin(id)`, the soundtrack, the payload's name, the mission's name, in the order `startWatch` had them. A viewer launch superseded while it waits is never followed (G4). Before this round, all of these were set at once and then reset by the deferred build (finding 2). |
| `startWatch` when `launch` returns early | `startWatch` returns before `launch` when the panel is invalid, so that branch is never reached from it. `started` can be false there only in one window: `this.scene` is set and the loading screen hidden in `init`, and the start then awaits `openMissionLink()` (a mission link being decoded) before `started = true`. A viewer launch clicked in that window reaches `launch`, which returns. Before: nothing was built or flown, yet the warp, the watch, the soundtrack, the payload's name and the mission's name were set on a mission that was not launched. Now none of them is set. |
| the worker failing while a mission plays, then a Launch of another mission before the data have loaded | (The default mode: `?physics=inline` has no worker.) `WorkerSession.fail` → `physicsFallback(cfgOld)`: warning, `worker.terminate()`, the worker dropped, `physicsMode = 'inline'`, then `ask(cfgOld, { launch: true })` (`playing` was true). `ready` is false, so it waits and the data start loading. `playing` stays true on the disposed session, whose `advance` does nothing. An edit meanwhile is held (playing); a `'replace'` loader sets `playing = false` and asks. The Launch of the other mission → `ask(cfgNew, { launch: true })` supersedes the fallback's request. At the load's end only `cfgNew` is built and flown; the failed session's older mission is never rebuilt (finding 1). |
| the data's load failing | `loadFlightData`'s import rejects; its own handler sets `flightDataLoaded = true` and the promise resolves. The latest waiting request is served as in the rows above, on the table's data (the flight records it). From then on `ready` is true and every request is served at once (G7). |

**Runs.**

1. Before any edit: `npx vitest run tests/session-flight-data-gate.test.ts --maxWorkers=1`: 12 of 12 fail, each on MISSING at the lookup in `harness`.
2. After: the same file, 12 of 12 pass.
3. `tests/session*.test.ts`, `tests/flight-lifecycle*.test.ts`, `tests/watch*.test.ts`, `tests/mcp*.test.ts` and `tests/astro-wl-data-*.test.ts`, with the first wording of the edit handler: 17 files, 209 of 209 pass (1,200 s). None of these files is on the known-failing list (`full-r1-114.txt`). After the handler's change: `tests/flight-lifecycle*.test.ts` and `tests/session*.test.ts` once more, 3 files, 25 of 25 pass.
4. Checks and size:
   - `npm run typecheck` passes; `tests/repo-hygiene.test.ts` and `tests/architecture.test.ts`: 2 files, 16 of 16 pass; `node --test tests/verification/*.test.mjs`: 128 of 128.
   - `npm run build` passes. `node scripts/bundle-budget.mjs` is red, as at the base (built in a scratch worktree at `0e4248bd`, then removed). The four groups, base → after:
     - `precache code` 11,357.1 → 11,357.5 kB (+0.4);
     - `other chunks` 2,410.2 → 2,410.2 (0.0);
     - `th-*.js` 766.3 → 766.3 (0.0);
     - `ru-*.js` 599.7 → 599.7 (0.0).
   - `index-*.js` (within its ceiling) grows 2,115.4 → 2,115.8 kB: the gate is in the start load, where `main.ts` is.
5. Deliberate breaks on the module, each restored from a scratch copy (`cmp` equal after each):
   - (a) the waiting request built without checking that it is still the latest: 7 fail (G3's three, G4's superseded launch, G5, G6, G7's joined load);
   - (b) `after` called before the build: 10 fail (all but G4's superseded launch and G5);
   - (c) `launchWaiting` left true after a request without `launch` displaced the Launch: 1 fails (G5).

### The page's main-thread flight, a second round: hand-off (the orchestrating session, 2026-12-11)

On `wl-gate` the implementer's commit is `e4969c81` (large tier): `src/session/flight-data-gate.ts` (new, 82 lines), `src/main.ts` (+43 −36), its section above, the fragment's line. Checked by the orchestrating session:

1. **The module, read whole.** Each request takes a ticket; with the data ready it is served at once; otherwise it is kept as the one waiting request and served when the load ends, only if its ticket is still the latest. Serving clears the waiting request, builds, sets flying when the request was a Launch, then calls the request's own `after`. No DOM, no import.
2. **The wiring in `src/main.ts`, read line by line.** One gate for every request: `preview` asks it, `launch` asks it with `launch` (and no longer flies the mission itself), and the wait that `preview` and the fallback each made for themselves is gone with its counter. The body of the old `preview` is `buildMission`, unchanged. **The fallback** asks the same gate, as a Launch when the failed session was playing, so a press or a replacement made while its data load supersedes it (the re-review's finding 1). **The viewer's launch** gives the warp, the watch, the soundtrack, the payload's name and the mission's name to the gate as its `after`, so they are set after the build whether or not it waited, and not at all for a launch that was superseded (finding 2).
3. **One stop on the way, and its ruling.** The brief said that an edit while a Launch waits is held, as it is once a Launch flies with a worker. The implementer stopped: every way of loading a project (the work dialog's restore, Build's "Fly it", Orbit's "to Launch", a lesson, a Monte Carlo run, a template) comes through the same handler as a replacement, after setting the page not playing, and would have been held too, the old mission flying under a panel that shows the new one. The stop was right and the brief's sentence too wide. Ruled, by the page's own rule (`previewsChange`: an edit after a Launch is the next launch's; a mission replaced on purpose is a new mission in any stage): only an `'edit'` is held while a Launch waits; a replacement asks the gate and displaces it.
4. **Run by the orchestrating session** in a tree of its own at the commit: the gate's 12 cases with `flight-lifecycle` and `session`, 25 of 25; `typecheck` clean; `repo-hygiene` and `architecture` 16 of 16; `tests/verification` 128 of 128. Its own breaks on the module, each restored: a superseded request still served (7 cases fail); the mission set flying before it is built (10 fail).
5. **The size,** by the implementer's build: `precache code` 11,357.1 → 11,357.5 kB; `other chunks`, `th-*.js` and `ru-*.js` unchanged. All four stand under the ceilings the owner signed on 2026-12-11 (11,362; 2,415; 767; 600), which the orchestrating session writes into `budgets.json` next.
6. **What the implementer found and left, each read against the code.** *With an edit held while a Launch waits,* the mission flown is the one pressed, and the mission stored for the next visit is the panel's edited one, where the page with a worker stores the pressed one until the next build: a difference on the main thread only, in a window of a few hundred milliseconds, for the owner's list. *A viewer launch clicked while the page is still decoding a mission link at its start* did set the viewer's identity on a mission that was never launched, and now sets nothing. *The fallback always waits today* (the page only ever goes from the worker to the main thread, and only the gate's load makes the data ready); were the data ready when a worker failed, the gate would build inside the failing session's own callback, which cannot happen as the code stands. Not changed, as briefed: a Launch whose session cannot be built resumes the mission before it; the WebMCP tool answers "playing" while a launch waits.

**Ruling.**

1. **Accepted as code and unit cases.** The gate's rules are held by its twelve cases.
2. **The wiring is held by reading until the journey is in.** A separate browser session writes one journey in `?physics=inline` with the data's chunk delayed (a Launch pressed while it loads; a viewer launch started while it loads) and runs it on the head before this round and on this one; its file and both results come back to the orchestrating session, which commits them and says here what they showed. No journey of the existing suite reaches this path, on CI or elsewhere.
3. **For the owner's list:** the stored mission in the held-edit window (point 6); the two things left as briefed.

**The kick's hand-off run, for the record.** CI's run [48832535068](https://github.com/ROYIN001/Orbitlab/actions/runs/48832535068) on `f4e26182`: 432 files, 45 fail; 11,492 cases, 115 fail (34, 59 and 22): the 114 of the list and one time-out on a slow runner (`satellite-diagrams`, 5 s; shards 1 and 3 took 1,298 s and 1,282 s). The 29 cases of `tests/astro-wl-kick.test.ts` pass and the re-set case passes. Of the 114, 31 fail on another figure, as a flight with a kick must: the fingerprint's 24 hashes (the prediction's 24 of 27), `rigid-flex-golden`'s three with a kick (Soyuz's, a stored programme, the same), Mercury-Redstone 3's downrange (25.738 km against 25), `integrator-convergence`'s step schedule, `orbit-handoff`'s lifetime, and `debris-impact-longitude`'s point-mass case at another of its preconditions. No assertion new; none left the list. `build` red at the budget step only, the figures unchanged. **The kick's group is closed.**

The hand-off run of this round is CI's on the head this is pushed with. Expected: the 114 cases, each on the first line it has now; the gate's 12 cases passing.

**The journey in the change map (reference author).** `scripts/verification/change-map.json`: the rule `session-worker` gains the journey `wl-flight-data-gate` at the end of its `browser` list; `@flight-journeys` and the rest of the map are as they were. No test under `tests/verification/` or `tests/browser/` pins that list or a count it moves.

Runs, each once, on `731d1532` with the change: `node --test tests/verification/*.test.mjs` 128 of 128 pass; `node --test tests/browser/shard.test.mjs` 5 of 5 pass; `select-checks.mjs --files src/session/flight-data-gate.ts --json` selects 16 journeys, `wl-flight-data-gate` among them by `session-worker` (not the full set); `npx vitest run tests/repo-hygiene.test.ts --maxWorkers=1` 9 of 9 pass.

### The journey through the wait for the flight's data (the orchestrating session, 2026-12-11)

A separate browser session (`session_01TKnZLJSsqP7bGaF8zJdSYc`, as a reference author with a browser: it changed nothing under `src/` and no existing test) wrote `tests/browser/journeys/wl-flight-data-gate.mjs` and ran it, frozen, once on each of three commits. Its commit is `731d1532` (the journey, and its entry in `tests/browser/shard-seconds.json`: 120 s, an estimate by that table's own rule until CI has timed it); the file is the one it ran, by its sha256.

**What it does.** Each step loads the page anew with the request for the flight-data chunk held back, acts while the page waits, lets the request go and reads what flies from the page itself (the WebMCP tool `read_flight_state`: the mission built, `playing`, the mission clock, the thread the physics runs on; `body[data-flight-stage]`; for the viewer, the mission's name as shown and the launch the viewer's list marks as current). No pixels and no fixed waits.

| step | at `c73d6e51` (before the review's fixes) | at `f4e26182` (after the first fix round) | at `8b41a860` (this round) |
|---|---|---|---|
| 1. a Launch pressed while the data load | **fails:** the mission is built on the pad and stopped, the press lost | passes | passes |
| 2. a viewer launch started while the data load | fails, as step 1 | flies, and **fails on its identity:** shown as "Falcon 9 Block 5/CubeSat rideshare dispenser" where the viewer's payload is "Bandwagon-1 (11 satellites)"; the viewer's list marks no launch as current | passes: "Falcon 9 Block 5/Bandwagon-1 (11 satellites)", the launch marked |
| 3. a Launch, then an edit, while the data load | fails earlier: the panel is already running and takes no edit | **fails:** the edit displaced the press; the edited mission stands on the pad and nothing flies | passes: the mission pressed flies, the edit is held in the setup |
| 4. the worker's script refused while a mission plays, then a Launch of another mission while the fallback's data load | **fails:** the failed session's mission is rebuilt and flown on the main thread, the other mission's Launch lost | fails, the same | passes: the other mission flies on the main thread |
| the run | 4 steps fail, 137.7 s | 3 steps fail, 114.1 s | 4 of 4 pass, 58.9 s; twice more after, 62.9 s and 64.8 s, both passing |

So the journey fails on the code before each fix for the reason that fix names, and passes on the head: the re-review's findings 1 and 2 and the first review's finding 5 (c) each have a step, and finding 3 (nothing reached this path) is answered. Step 3 failing at `f4e26182` was not on the list the orchestrating session gave the browser session, and it is right: the hold of an edit while a Launch waits came with the gate.

**What it does not see,** by its author's list: the soundtrack and the warp of a viewer launch; which mission is stored when an edit is held (the owner's-list note of the hand-off above); two Launches, a Launch then a reset, a replacement while a Launch waits, the data's load failing, a viewer launch superseded while it waits (the gate's unit cases hold these rules; the journey does not fly them); a worker that fails after it has flown frames, or cannot be constructed at all.

**Where it runs.** With the other journeys, which CI flies once the size's ceilings are in `budgets.json`; a change to `src/main.ts` selects every journey, and a change under `src/session/` selects this one by the change map's `session-worker` rule from this commit on.

**Ruling.** The round's wiring now has its check, and the second round on the page's main-thread flight is closed with it.

**The round's hand-off run, for the record.** CI's run [48838644595](https://github.com/ROYIN001/Orbitlab/actions/runs/48838644595) on `8b41a860`: 433 files, 44 fail; 11,504 cases, **114 fail** (34, 59 and 21), the list one for one and every first line the same; no time-out of a slow runner this time (shards 1,318 s, 769 s and 931 s). The gate's 12 cases pass. `build` red at the budget step only: `precache code` 11,357.5 kB, `other chunks` 2,410.2, `th-*.js` 766.3, `ru-*.js` 599.7, each under the ceiling the owner signed.

## The speed stop: nine cases' time limits (reference author)

*Written by the reference author on 2026-12-11, 17:42 to 18:10 UTC (the machine's clock), on `wl-limits` from `claude/s20-wl` at `8b41a860`. Nothing under `src/` changed; no other test, fixture, bound or assertion edited; the recorded ratings in `tests/design-ratings.test.ts`'s header not edited. `npm test`, `tests/heavy/`, the fleet suites, the browser and `tests/validation/*` not run. One command at a time with `--maxWorkers=1`, on an idle machine of four cores (load average 0.1 to 1.1 throughout, the run's own).*

**What changed.** The owner's answer of 2026-12-11 (`docs/DECISIONS.md`, "Decided 2026-12-11, later", the third row, eight of the nine; `tests/rendezvous.test.ts`'s case timed out first after that answer, for the same reason), with the figures the owner confirmed the same day ("เลือก ก. ครับ"). The rule behind them: a limit at about three to five times the slowest time the case has taken on CI since the speed work (the runs on `a7881e96`, `21391fda` and `f4e26182`; CI's runners vary by a factor of 1.8 between runs), so that a slow runner does not fail it and a hang still does. Each case set its own limit or had none (vitest's default 5 s; `vite.config.ts` sets no `testTimeout`), so each change touches its case alone. Each gains a one-line comment: the time measured here, CI's range, and "W-L: the flights cost about seven times what they did (the owner's answer of 2026-12-11)".

| # | File and case | Limit before | Limit after | Here before | Here after | CI |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | `mission.test.ts`, autotune covers all vehicles > every vehicle reaches a parking orbit | 300 s | 1,800 s | 458 s, timed out | 447 s, passes | 554, 660, 701 s |
| 2 | `rendezvous-transfer-fallback.test.ts`, the transfer is solved on every nominal flight | 30 s | 300 s | 61 s, timed out | 58 s, passes | 73 to 100 s |
| 3 | `falling-frames.test.ts`, keeps them through a long flight to the station | 5 s (default) | 60 s | 7.4 s, timed out | 7.3 s, passes | 9 to 12 s |
| 4 | `design-ratings.test.ts`, computes each rating and records it against the published figure | 240 s | 240 s (unchanged: under 60 s here) | 43 s, fails on `converged` (`ariane64 payloadGTO`) | 55 s, passes | 30 to 49 s, fails on `converged` |
| 5 | `ascent.test.ts`, Soyuz-2.1a from Baikonur with a 7.15 t crew ship | 30 s (its own) | 120 s | 20.8 s, passes | 19.3 s, passes | 17 to 40 s |
| 6 | `explore.test.ts`, lightens an overloaded Soyuz | 5 s (default) | 30 s | 3.9 s, passes | 3.7 s, passes | 3.4 to 6.9 s |
| 7 | `astro-wl-ltan.test.ts`, (iii) | 5 s (default) | 30 s | 3.3 s, passes | 3.3 s, passes | 2.9 to 5.5 s |
| 8 | `satellite-diagrams.test.ts`, every template's diagrams carry its figures exactly | 5 s (default) | 30 s | 3.2 s, passes | 3.3 s, passes | 1.8 to 5.6 s |
| 9 | `rendezvous.test.ts`, TORU > misses a contact outside the limits | 5 s (default) | 30 s | 2.7 s, passes | 2.4 s, passes | 2.2 to 5.5 s |

A timed-out synchronous case runs to its end and vitest reports the time it took, so the "before" times of 1 to 3 are whole runs. Every case is under a third of its new limit here (the closest: case 1, 447 s of 1,800 s; case 4, 55 s of 240 s). The comment of case 1 gives the time at the commit (447 s); the others give the time before the edit.

**The ratings case (4).** `computedRatings(v)` becomes `computedRatings(v, BUILD_RATING_OPTIONS)`, imported from `src/ui/build/ratings-budget.ts`: the budget the Build section searches with (40 flights, no wall clock; D-67 (a)) instead of the function's default 8 s of wall clock, which stops a search unconverged on a runner that is slow enough (here Ariane 64 GTO, on CI Ariane 64 LEO). The file's header gains two lines saying so (after a ` *` separator, as the header's paragraphs are). The case's limit stays `240_000`: 54.6 s here, under the 60 s at which the brief raises it. The two budget cases (lines 104 to 111) and the sized launcher keep the function's own budgets. The searches, one by one (`ms` is the call's `elapsedMs`, LEO and GTO together, as the case records it):

| Rating | Computed (header's recorded) | Published | Ratio | Flights | ms | Converged | Bounded by |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Soyuz-2.1a LEO | 7 988 (7 021) | 7 430 | 1.075 | 7 | 5 723 | yes | `noInsertion` |
| Falcon 9 LEO | 20 031 (20 031) | 22 800 | 0.879 | 9 | 4 665 | yes | `noInsertion` |
| Long March 2D LEO | 3 121 (3 165) | 3 500 | 0.892 | 6 | 882 | yes | `noInsertion` |
| Vega-C LEO | 4 371 (4 330) | 3 300 | 1.325 | 9 | 3 991 | yes | `noInsertion` |
| Ariane 64 LEO | 26 274 (26 274) | 21 600 | 1.216 | 9 | 13 953 | yes | `noInsertion` |
| Electron LEO | 311 (315) | 300 | 1.037 | 9 | 6 199 | yes | `noInsertion` |
| Falcon 9 GTO | 6 756 (6 832) | 8 300 | 0.814 | 9 | 4 510 | yes | `burnsAfterInsertion` |
| Ariane 64 GTO | 13 328 (13 328) | 11 500 | 1.159 | 9 | 14 662 | yes | `burnsAfterInsertion` |

Every rating converges; `EXPECTED_WITHIN` holds (seven met, Vega-C the recorded miss, 1.325). Five computed figures differ from the header's recorded ones (Soyuz-2.1a LEO 7 021 → 7 988, the largest, ratio 0.945 → 1.075; Long March 2D 3 165 → 3 121; Vega-C 4 330 → 4 371; Electron 315 → 311; Falcon 9 GTO 6 832 → 6 756); three are the same. The header is not edited: these are rows of the re-record table the owner signs later.

**The runs, each once.**

1. Before any edit, each of the nine files alone (`npx vitest run <file> --maxWorkers=1 --reporter=verbose`): `satellite-diagrams` 2 of 2 pass; `rendezvous` 22 of 22; `astro-wl-ltan` 3 of 3; `explore` 19 of 19; `falling-frames` 3 pass, 1 fails (case 3, timed out in 5000 ms); `rendezvous-transfer-fallback` 4 fail (case 2 timed out in 30000 ms; the other three on assertions, as `ci/full-k1-114.txt` lists them); `ascent` 10 of 10; `design-ratings` 4 pass, 1 fails (case 4, `expected [ 'ariane64', 'payloadGTO', false ]`); `mission` 14 pass, 1 fails (case 1, timed out in 300000 ms).
2. After the edits, the same nine files alone: `satellite-diagrams` 2 of 2; `rendezvous` 22 of 22; `astro-wl-ltan` 3 of 3; `explore` 19 of 19; `falling-frames` 4 of 4; `rendezvous-transfer-fallback` 1 passes, 3 fail (the same three assertions, the same messages: "where the solver gives up", "with the solver left alone, the flight docks" (`dv: 42` against `41.8`), "known defect (PF-04)"); `ascent` 10 of 10; `design-ratings` 5 of 5; `mission` 15 of 15. No other case of the nine files changed its result.
3. `npm run typecheck`: passes (the import of `src/ui/build/ratings-budget.ts` from the test included).
4. `npx vitest run tests/repo-hygiene.test.ts tests/architecture.test.ts --maxWorkers=1`: 2 files, 16 of 16 pass; `tests/repo-hygiene.test.ts` again after this section and the changes line were written: 9 of 9.
5. `node --test tests/verification/*.test.mjs`: 128 of 128 pass.

**Left, not in this step.** `tests/ascent.test.ts`'s "Electron from Mahia with 200 kg to SSO reaches orbit" (30 s; 20 s at the most on CI since the speed work; 12.7 s here) and `tests/d06-satellite-verdict.test.ts`'s "offers the rockets that can fly it" (60 s; 31 to 56 s on CI; not run here): neither has failed since the speed work and neither is in the owner's answer.

**Not run.** `npm test`, `tests/heavy/`, the fleet suites, the browser, `tests/validation/*`, and `tests/d06-satellite-verdict.test.ts`.

### The nine time limits: hand-off (the orchestrating session, 2026-12-11)

The group is the owner's answer on the time limits (`docs/DECISIONS.md`, "Decided 2026-12-11, later", the third row), with the figures confirmed the same day ("Decided 2026-12-11, last": "เลือก ก. ครับ"). The reference author's commit, made on a branch from `8b41a860` and brought onto this one unchanged, is the commit before this hand-off (large tier): nine test files, the fragment's line and its section above. Checked by the orchestrating session:

1. **The diff, read line by line.** Nine limits and their one-line comments, and in `tests/design-ratings.test.ts` the validation's call given the Build section's budget (`BUILD_RATING_OPTIONS`: 40 flights, no wall clock) with two lines in the header saying so. Nothing under `src/`; no assertion, bound of a value or fixture; no other case's limit. The figures are the ones the owner confirmed: 1,800 s, 300 s, 60 s, 120 s and 30 s five times over; the ratings case keeps its own 240 s.
2. **Why two figures are above the ones first proposed,** for the record: 900 s was proposed for the autotune case when CI had taken 359 s for it; on the three runs since, on slower runners, it took 554, 660 and 701 s, so the owner was asked again and took 1,800 s (and 300 s where 240 s had been proposed). That one case is nine to twelve minutes of a shard on CI and seven and a half on an idle machine of this size: a cost of the flights' weight that the limit does not hide.
3. **Run by the orchestrating session** at the commit, six of the nine files together (`explore`, `astro-wl-ltan`, `satellite-diagrams`, `rendezvous`, `falling-frames`, `design-ratings`): 55 of 55, each of the six cases at the author's time (2.6 s to 7.0 s; the ratings 53.2 s). The other three (`mission`, `ascent`, `rendezvous-transfer-fallback`) were not run again here: the author ran them before and after on an idle machine, and CI runs them next.
4. **What the ratings case shows with the Build's budget,** for the re-record table and not changed here: every search converges, and five of the eight computed ratings differ from the figures recorded in the test's header, Soyuz-2.1a's LEO most (7,021 kg recorded, 7,988 kg now; 0.945 and 1.075 of the published 7,430 kg; the bound is ±25 %). The recorded figures date from before W-L's flights and from the shorter budget; the header is a row of Task 4's table.
5. **Left, as the author says:** `ascent`'s Electron to SSO and `d06-satellite-verdict`'s "offers the rockets that can fly it" stand nearest their limits of the cases not touched (20 s of 30 s and 56 s of 60 s at the most on CI); neither has failed since the speed work and neither is in the owner's answer.

**Ruling.** Accepted. With this the three time-outs that came and went on slow runners and the four that failed on every run are no longer failures of the suite: the list of known failures is expected to stand at 110 on the hand-off run (the 114 less `mission`'s autotune case, `rendezvous-transfer-fallback`'s nominal-flights case, `falling-frames`' long flight and `design-ratings`' validation), every one of them a pinned figure or a recorded value for Task 4's table.

The hand-off run is CI's on the head this is pushed with (it carries the journey's commits of the round before as well, which CI's unit shards do not run). Expected: 110 cases failing, each on the first line it has now.

### The nine time limits: the hand-off run (the orchestrating session, 2026-12-11)

CI's run [48844769928](https://github.com/ROYIN001/Orbitlab/actions/runs/48844769928) on `3707a127`, each shard's log read to its end: 433 files, 41 failing; 11,504 cases, **110 failing** (32, 57 and 21 by shard), which are the 114 of the run before less the four named in the hand-off, every one of the 110 on the first line it had. The four pass: the autotune of every vehicle in 388 s (limit 1,800), the station transfer on the nominal flights in 49.5 s (300), the falling frames' long flight in 4.9 s (60), the ratings' validation in 47.4 s. No time-out on any case: Soyuz-2.1a's crew ship 23.8 s (120), the templates' diagrams 4.2 s (30), the overloaded Soyuz 3.4 s (30), TORU's missed contact 1.5 s (30). The shards took 697, 535 and 1,195 s of their 1,800. `typecheck` passes; `build` fails at the budget's step only, on the figures of the section before this one's edit; the browser shards were skipped with it. **Group C is closed.** The list of the 110 is the reference for the runs that follow.

## The size's ceilings, written as the owner signed [D-38] (the orchestrating session, 2026-12-11)

The owner's answer is `docs/DECISIONS.md`, "Decided 2026-12-11, later", the first row: the table of "item 4: the size [D-38]" above as proposed, and one run of the journeys on a build with refreshed data before the merge. It was held until groups A, B and C were in, so that the ceilings are written against the code that merges. Two commits, by the orchestrating session: main `fbdc4d4a` merged into the branch (six commits: five of the Phase 3 track and CI's apt step; no conflict, no file of W-L's touched but `docs/DECISIONS.md`, where both sides added entries), then `budgets.json`.

**Measured again at the merged head** (`npx vite build`, then `node scripts/bundle-budget.mjs` on the build's log; the committed data):

| group | measured | ceiling before | ceiling now | room |
|---|---|---|---|---|
| `precache code` | 11,357.5 | 11,312 | **11,362** | 4.5 |
| `other chunks` | 2,410.2 | 2,368 | **2,415** | 4.8 |
| `precache data/` | 1,118.8 | 1,394 | **1,344** | 225.2 |
| `precache` (code and data) | 12,476.2 | 12,706 | 12,706 | 229.8 |
| `th-*.js` | 766.3 | 765 | **767** | 0.7 |
| `ru-*.js` | 599.7 | 599 | **600** | 0.3 |
| `index-*.js` | 2,115.8 | 2,151.5 | 2,151.5 | 35.7 |

Against the measurement the owner signed on (`fa6caccc`): `precache code` +0.7 kB and `index-*.js` +0.8 kB, group B's gate and its calls in `main.ts`; the kick and the time limits add nothing; main's new modules (`src/astro/tools/odm.ts`, `relative.ts`) are reached by no page and are in no chunk. A Pages build stands 1.5 kB higher on the code side (the refresh, as measured in item 4), which leaves it about 3 kB under `precache code`, some 125 days of the Earth-orientation table's growth at 23.8 B a day, and 3.3 kB under `other chunks`.

**What was written.** In `budgets.json`, five figures and a clause at the end of each of the five groups' notes in `_notes.set` (the measured size, the reason by chunk, the 50 kB moved from the data side as #302 did, no new offset named, and the owner's approval with its place in `DECISIONS.md`). Ten lines of the file differ and no other byte. `tests/bundle-budget.test.ts`, `tests/budget.test.ts` and `tests/repo-hygiene.test.ts`: 33 of 33. The budget script on the merged build: every group within its ceiling, exit 0 (before the edit: four groups over).

**What this opens.** CI's `build` job has failed at its budget step on this branch's runs since the flight's data entered the bundle (on `8b41a860`'s run: `build` failed, `browser-smoke` skipped), and the five browser shards need it, so the journeys have not run on CI with W-L's flights. The run on the head this is pushed with is expected to be the first with them, the `wl-flight-data-gate` journey among them; each journey's result is read there, a failed one diagnosed and not run again for a green, and `recheck` stays held. The journeys' run on a refreshed build (the answer's second half) is a separate session's, after that.

## The third review: the rounds made after the re-review (the orchestrating session, 2026-12-11)

The kick about the plumb line, the page's main-thread flight and the nine time limits were made after Task 3's re-review, each with a reference author's cases, an implementer where there was code, and the orchestrating session's checks; nobody independent had read them, and the plan's seats ask for an independent reader of what merges, before the head run, which is made once. One reviewer (large tier, read-only, a detached tree at `3707a127`, with the brief and the repository and no conclusion of this session's given as true) read the range `21391fda..3707a127`.

**Its result: nothing blocking.** (A) The kick: both changed sites measure from the plumb line for the whole kick, by its own working of the frame (`leaned(1)` is n̂ exactly and its horizontal ĉ × n̂; the heading of ĉ × n̂ is the plan's azimuth within about 1e-4°, whichever way the plumb line leans across the plane); a 0° kick commands the plumb line throughout; a stored programme never enters the kick; nothing else in the file measures the kick the old way. (B) The gate and `src/main.ts`: every caller read (the first preview and the link fallbacks, reset, the edit handler, the three launches, `configure_mission`, the fallback); the re-review's F1 and F2 no longer happen; nothing new is possible beyond the three things the round's hand-off left for the owner's list. The journey, read (it cannot run one): each of the four steps sees what it says, and none passes with its defect present. (C) The limits: nothing but limits and their comments, and the ratings' validation on the Build section's own call (the same 40 flights; the 8 s wall clock dropped). Its runs: `astro-wl-vertical` 5 of 5; the kick's unit cases 7 of 7 and three of its flights; the gate's 12 of 12; three breaks, each restored.

**Its four findings, each checked by the orchestrating session's own reading:**

1. *No case sees the kick's end test* (note). The end test alone put back on the faded frame passes every case it ran (Falcon 9's heading at T+90 s moves by 0.0035°). True, and known: it is the break (b) of the kick's hand-off, which the fingerprint holds from the re-record on. Both sites were also made twice, independently (the experiment before the round and the implementer's code), and the two agree in every value of the probe. **Now held by a case** (K6, below).
2. *The gate's clearing of a waiting request, when a request is served at once, is held by no case* (should be fixed before the head run, in a case). The clearing moved out of `serve` passes 12 of 12; `launchWaiting` left true would make the page hold every later edit. `src/main.ts` cannot reach that window today (the load's end and the waiting request's turn are consecutive microtasks): a guard, not a live defect. True. **Now held** (G6, below).
3. *A worker that fails inside the session's constructor loses the Launch* (note; as before the round). When `postMessage` itself throws (a message that cannot be cloned, for instance), the fallback asks the gate from inside `buildMission`, where `playing` is already false; with the data still loading the Launch is not flown when they arrive, and with the data ready the outer build then puts the failed session over the fallback's (the implementer's own note). True by reading; the path needs a throw no mission of the app's makes today. **On the owner's list.**
4. *A 0° kick in the six-DOF can never end* (note; read only, not flown). The six-DOF's end test is the downrange part of the ground velocity over its part along the vertical, at least the kick angle; on a vertical rise the ground velocity drifts west, so on an eastward azimuth the figure is below zero and a 0° kick does not end, the vehicle keeping the plumb line. The panel allows 0°. True by reading, and **not W-L's**: the same test stands at the base commit (`ef375870`, the radius in the plumb line's place). **On the owner's list.**

It did not get to: K1 over all nineteen rows and K4 (ii) (fleet flights, which CI runs: the kick's 29 cases pass on each of the three runs since it), the nine files' own runs (CI: below), the journey in a browser (the browser session ran it: three recorded runs, above).

**Ruling.** The three rounds are reviewed and stand. Findings 1 and 2 are checks, and a reference author (large tier, fresh) added them, with nothing under `src/` changed: its section follows. Findings 3 and 4 change nothing here.

## After the third review: two checks added (reference author)

The independent review of the three rounds after Task 3's re-review found two behaviours that no case held. Two test files changed, nothing under `src/`; no existing assertion's value or bound changed or was removed. Both checks pass on `8e0285c3`; the orchestrating session shows each can fail by breaking the behaviour on a scratch tree.

**1. After a request is served, nothing waits** (`tests/session-flight-data-gate.test.ts`). The page holds an edit made while `launchWaiting` is true, so a `launchWaiting` left true after a waiting Launch was displaced would hold every later edit. G6 now asserts `waiting` and `launchWaiting` false straight after its at-once request returns and again after `settle()`. The same two lines were added where a Launch waited before a served request: the three cases of G3 and G5 after `settle()`, and G8 after its first served Launch and straight after its ready Launch returns. G4 and G7 (ii), which also serve after a waiting Launch, were not in the brief's list and are unchanged; G2 and G7 (i) already asserted it. The header describes the cases as a group, so it is unchanged.

**2. The kick ends on the angle from the plumb line** (`tests/astro-wl-kick.test.ts`, K6). `AscentGuidance` alone, the point mass's form (`requireDownrangeKick` absent), driven by a sibling of `driveKick` (unchanged): K3's rise and kick along `plumb`, one update past the kick's duration along it (`'kick'`), one with the air velocity (and `vGround`) at θ − δ from `plumb` toward its own horizon's downrange (`'kick'`), one at θ + δ (`'gravityTurn'`); δ = 1e-6 rad. Measured from the flight plane's vertical instead, the velocity at θ − δ stands ε²/2θ past θ and ends the kick an update early. The case computes ε = plumb · ĉ per row and checks the header's split (ε²/2θ ≥ 10 δ):

| pad | azimuths | ε | ε²/2θ, 1.5° kick | ε²/2θ, 6° kick | tells the frames apart |
|---|---|---|---|---|---|
| 5.2° N | 45°, 135° / 90° | 4.27e-4 / 6.04e-4 | 3.5 δ / 7.0 δ | 0.87 δ / 1.7 δ | no (both phases still asserted) |
| 28.5° N | 45°, 135° / 90° | 1.99e-3 / 2.81e-3 | 75 δ / 151 δ | 18.9 δ / 37.7 δ | yes |
| 62.9° N | 45°, 135° / 90° | 1.93e-3 / 2.73e-3 | 71 δ / 142 δ | 17.8 δ / 35.6 δ | yes |

The lean across the plane is largest due east (the plumb line leans in the meridian), not smallest as the brief's estimate put it; the twelve rows of the two higher pads tell the frames apart, the six of 5.2° N do not.

**The runs, each once.**

1. `npx vitest run tests/session-flight-data-gate.test.ts tests/astro-wl-kick.test.ts -t "G|K3|K4 \(i\)|K6" --maxWorkers=1`: 2 files, 25 pass, 22 skipped (the gate's 12, K3's 6, K4 (i) 1, K6's 6). Before it, K6 alone once while writing it (6 of 6), to read ε from its figures.
2. `npm run typecheck`: passes.
3. `npx vitest run tests/repo-hygiene.test.ts tests/architecture.test.ts --maxWorkers=1`: 2 files, 16 of 16 pass.
4. `node --test tests/verification/*.test.mjs`: 128 of 128 pass.

**Still not held.** The six-DOF's form of the end test (`requireDownrangeKick`: the downrange part of the ground velocity over its part along the vertical), which differs between the two frames only at ε²·θ/2, about 1e-7 rad; the kick's end in a flight (K6 is a unit case); the six rows at 5.2° N against the old frame; G4 and G7 (ii)'s wait after their served request.

### The third review's checks: hand-off (the orchestrating session, 2026-12-11)

The reference author's commit is the one before this hand-off: two test files, 108 lines added and none removed or changed (the diff read line by line), nothing under `src/`.

1. **The gate.** Eight places gain the two lines (`waiting` and `launchWaiting` false after a served request). On a scratch tree with the clearing moved out of `serve` into the load's own branch, the reviewer's break: **G6 fails** at its new lines and the other eleven pass (they do not reach the window, as the reviewer said); restored, 12 of 12.
2. **K6.** On a scratch tree with the end test alone put back on the faded frame (`leaned(1 - kickProgress())` at that site): **all six K6 cases fail**, each at "θ − δ from the plumb line: expected 'gravityTurn' to be 'kick'", the rows of 5.2° N among them (their ε²/2θ is 3.5 δ to 7 δ for the 1.5° kick and 1.7 δ due east for the 6° kick: past δ, though short of the tenfold room the header asks before it calls a row telling); K3 and K4 (i) pass, as the reviewer found. Restored: the two files' unit cases 25 of 25.
3. **Two things the author says, kept as said.** A search's output showed it some lines of `AscentGuidance.update` around the end test, which it was not to read; the rule K6 holds was given in its brief in words, and its expected phases follow from that rule, so the case stands. And the brief's estimate had the plumb line's lean across the plane small near due-east azimuths; it is largest there (the lean is in the meridian), as the case's own figures show: the orchestrating session's mistake, of no effect on the case.
4. **Not run here:** the two files' fleet cases (K1, K2, K4 (ii)), unchanged and CI's.

**Ruling.** Accepted. The third review is closed with nothing open against the code; its findings 3 and 4 are on the owner's list. Task 3 is complete and reviewed, which is what the plan asks before the head run.

## Task 4 • 13 December 2026

The [before and after table](W-L-rerecord.md) covers the evidence, proposed replacements, checks kept in place, text in three languages, catalogue and size. See also the [Phase 2 assessment](S20-gate-phase-2.md) and [the owner's choices](../../DECISIONS.md). The reference for the comparison is [8669c5ce](https://github.com/ROYIN001/Orbitlab/tree/8669c5ceb40dcfabdfd217712806e8ca26cb0569) with [main at fbdc4d4a](https://github.com/ROYIN001/Orbitlab/tree/fbdc4d4af39ef75f1b2212b75ffff8467bd8a3c9) already included. The [default checks](https://github.com/ROYIN001/Orbitlab/actions/runs/48849168548) have 110 failures in 41 files, all on the list above. The three jobs report 32/1,620, 57/1,716 and 21/8,174 failures. The [heavy and fleet reading](https://github.com/ROYIN001/Orbitlab/actions/runs/49095161356) uses the branch tip itself. The base is the [PA-P run](https://github.com/ROYIN001/Orbitlab/actions/runs/47344839300).

### Rulings on cases outside the expected list

The instrumented comparisons in the plan remain fixed. The following cases join the list after reading their logs. These are findings about the complete change since the baseline. The endpoints alone do not identify a unique cause in an individual term of the model.

- **Vostok-1 Watch, return.** The sphere lands 15.590 km from the reference, with a −15.6 km along-track residual and a cross-track residual below 0.1 km. The flight reaches the landing. The two measured discrepancies are pinned against the original 15 and 10 km comparisons. The point-mass comparisons still apply unchanged. This Watch mission and lesson 5.4 use different initial states.
- **Vostok-1 Watch, recording.** On the new flight path and duration the 4,848-frame recording exceeds the 101 MB frame budget by 678,540 B. There was no thinning. The owner selected sharing equal lists while keeping all frames. Equality includes every own field, optional keys and the sign of zero. Frozen lists survive locally and are shared again across worker messages. The estimator charges a list once only if stored by identity. The 4,646-frame point-mass experiment kept its replay digest across frames, event data and interpolated positions. Retained heap fell by 2,428,016 B on Node 22.23.3. The independent replay review also checked the writeable copies returned to playback and the mirror. Both original recording tests and their limits stay intact.
- **G05 navigation.** The additional loss is explicitly identified by the seed-1 run log as trial 11 exhausting its propellant. Trial 13 remains off target. Both the loss and target counts miss the original gates. Exact indices, outcomes and reason are now checked, including the loss count and the unchanged dispersion and bias comparisons. The model was left unchanged.

- **G01.** The first set's Falcon Heavy `leo/25` flight on IGM reaches orbit with the final alignment timeout followed by an off-target event. Its only fleet failure is `no evt.targetOrbit`. The corresponding PEG flight passes. The IGM case checks the measured sequence and the original acceptance function's failure.

### Placement test history

The candidate's complete default run caught a second-order change after recording the flights. The head's `assessment-revision` test was green with its old graph. Once the new data were present, revision 1 would have changed scores on two chart questions. The M-LEARNING-027 rule preserves the full original questions, including the two original answers and the unchanged revision-1 digest. Tests with no revision keep revision 1. New attempts use revision 2. Regression cases bracket both unchanged answer bands on both revisions and check storage, project archives and exported results. Three more questions have text-only updates in all languages to match chart readings.

### Validation and previous submissions

The two Progress insertions produce the low-perigee warning and a payload separation without the two insertion figures. The comparison records two gross disagreements per model and checks their precise identity. No extra absent figure is allowed. Further differences after CI's first failed assertion were read by inspecting the affected case on the same source, including Vostok's two definitions of apogee, Electron's fairing, the four step-schedule comparisons, and the 18 direct-insertion cells. None of the observed flights was used to fit a parameter.

The reviewed inventory still covers 34 heavy files and 258 cases. Four names describe three historical misses and the G01 finding. Its assertion digest comes from the ordered list of names. The fleet collection has six files and 164 cases. The change to data shared between frames is included in the verification tree.

The [teaching tools](../../../src/ui/held.ts) stay held. Node's check on the re-recorded class gives 3 matches, 2 borderline and 1 different on the committed snapshots and 2, 1 and 3 on the refreshed data of 13 December. No grade changes. Both `class-leo` records move. The legacy fixture has no optional data stamp. A missing stamp cannot prove that the two sources agree. No reference record is regenerated from the refresh to hide that difference. The cross-engine tolerances stay as before. A held journey supplies no Chromium evidence.

### Owner decisions and stop before confirmation, 13 December 2026

The [owner's answers](../../DECISIONS.md) cover the measurements, replacements, revision 2 for new placement tests and all three languages. The two reviewers checked the signed record in local commit `d7f6feb0` against the proposed tree. They independently matched its 117 changes and the full 227,306-byte table. The SHA-256 of the table at that commit is `570658eaf39b4c33306aa24687908716f836318968341b87e6bd43f895e55efc`. Subsequent status notes describe the hold.

The local default run started while the proposal was still being developed. It passed 11,490 of 11,492 checks in that intermediate state. It caught the revision-1 scoring change and the lesson pack digest mismatch. After those fixes the two affected files passed all 19 checks in a targeted run. The signed tree still needs CI.

The [numerical investigation](W-L-engine-comparison.md) isolates the effect of the engines' mathematical operations on the two largest differences. Both historical limits are exceeded. The owner directed a stop before confirmation. The confirming run, the independent headline count and release checks remain outstanding. No exception to either limit has been granted.

### Correction after the stop

The owner's follow-up requested correction and closure of 2B. Two reviewers checked the change from `a826d21a` through `2382d3b0`, including the [arithmetic](W-L-engine-comparison.md), unchanged signed references, scoped caches and production worker check. The original maximum differences are now zero for both time and Δv in the two measured datasets. The normal simulator uses its host functions. Only the synchronous recheck of a flight selects the portable operations. A separate copy with that selection removed failed the integration check as intended. All three scope checks pass with the selection present.

The TypeScript port follows the V8 implementation used by Node 22.23.3, split into the angle reduction and kernels, inverse and logarithmic functions, and power commits. [NOTICE](../../../NOTICE.md) and the shipped permission notice identify the sources and terms. Frozen outputs from the reference runtime cover signed zeros, small and large arguments and special values. The underlying application still has the same dependencies.

The Vite build stores daily F10.7 observations as four digits of tenths when every value can be recovered exactly, saving 35,018 bytes. Both representations of the solar series give identical binary64 values at 53,132 positions across both arrays. The [Phase 2 report](S20-gate-phase-2.md) gives the measured total sizes and the D-64 identifier. The scope of the comparison remains the six T02 records. The tools held by the owner remain hidden.

### Confirmation findings

The [first confirmation](https://github.com/ROYIN001/Orbitlab/actions/runs/49104736672) on `1fe928eb` covered all 258 heavy and 164 fleet cases exactly once. Fleet passed 164/164. Heavy passed 257/258 including the six-DOF Vostok-1 recording with zero thinning and the existing 101 MB frame estimate ceiling. [S2](W-L-rerecord.md#s2) was the single failure. Changing only the published lesson time reproduced the transition from pass to fail. The supplement retains the old positive control, the new miss and the other four cases with unchanged grading. The original held-out measurements stand.

[CI](https://github.com/ROYIN001/Orbitlab/actions/runs/49104729061) passed typecheck, build, 28/28 browser smoke journeys and 11,496/11,498 unit cases. The step-schedule test took 6.417 s and the delayed grading of four circular orbits took 6.342 s, exceeding the 5 s Vitest default. A reference author set 30 s on just these two cases. The unchanged assertions passed in the reviewed draft, 4/4 and 22/22 in their files. The two cases took 6.648 s and 5.072 s.

The separate 13 December refresh on `2382d3b0` (eight documentation files behind the first confirmation) passed 60/60 snapshot checks and 55/56 active browser journeys. Six teacher journeys remained held. The local test server rejected AF-9's document with HTTP 431 before startup. The 16,014-byte request target and 582 bytes of ordinary Chromium headers exceed Node's default 16 KiB. Only the test server now accepts 32 KiB. The same AF-9 journey passed separately against the identical distribution, with both notices and heaps of 76.6 MB and 68.0 MB under the original 200 MB limit. The app still rejects links over 16,000 characters.

The [owner's decision](../../DECISIONS.md) covers the S2 supplement, both unit timeouts, the local server and one additional confirmation. The reviewed patch is `dceccf50`. See [PR #304](https://github.com/ROYIN001/Orbitlab/pull/304) for the additional run and independent reproduction.
