# The six-DOF kick's exit: the kick ends, at the latest, where the gravity turn hands over

A six-DOF flight whose ground velocity never turned the kick angle downrange stayed in its pitch-over kick until its propellant was gone. The kick now also ends, at the latest, at the first guidance update at which the gravity turn's own hand-over to the closed loop is due. The rule is the owner's choice of 2026-12-16 among six candidates measured here ([DECISIONS](../../DECISIONS.md), "Decided 2026-12-16"). The work was run as one package under the rules of [HANDOVER-S20](../HANDOVER-S20.md) §4 and §7: the cases by a separate author before the code, an implementer, an independent reviewer, the orchestrating session's own gate.

Every figure below was measured on this session's machine (Node 22, four cores) on main at `1b24507` unless a line says otherwise. The flights of the candidates were flown on a scratch tree: main with the switch of the appendix in `src/physics/guidance.ts`.

## 1. What was wrong

The six-DOF end test of the kick (`AscentGuidance.update`, the `'kick'` phase, `requireDownrangeKick`): the kick ends when `t − kickStart ≥ kickDuration` and `atan2(v·ĥ, v·n̂) ≥ kickAngle`, v the Earth-relative velocity, n̂ the plumb line, ĥ the downrange horizontal. It had no other exit.

**Trial 11 of the Falcon 9 navigation set** (`tests/heavy/monte-carlo-falcon9-navigation.test.ts`: Falcon 9 to `leo` from Cape Canaveral with 5,700 kg, PEG, tactical-grade navigation, six-DOF, crosswind, `drawDispersion(spec, DEFAULT_DISPERSIONS, 1, 11)`), flown alone as `tests/heavy/monte-carlo-matrix.ts` builds it. Its draws include wind north −1.46 σ, wind east +0.82 σ, second-stage propellant −1.61 σ. The guidance's phase is `'kick'` from T+9.0 s to the end; there is no `evt.guidanceEngaged`; `evt.outOfPropellant` at T+561.3 s, on an orbit of apogee 12,804 km and perigee −6,314 km.

| T+, s | Height, km | Downrange angle, ° | Angle across the plane, ° |
|---|---|---|---|
| 16 | 0.59 | −8.47 | 7.20 |
| 48 | 5.97 | −4.10 | 9.33 |
| 64 | 10.52 | −4.75 | 11.77 |
| 96 | 26.73 | −2.78 | 10.90 |
| 112 | 40.75 | −0.32 | 7.51 |
| 160 | 122.22 | 2.31 | 3.21 |
| 320 | 513.30 | 3.08 | 2.88 |
| 432 | 855.73 | 3.26 | 2.02 |
| 561 | 1,548.36 | 2.94 | 0.96 |

The angle peaks at 3.26° and the kick needs 3.5°.

The task that opened this work was written from a flight on the commits of pull request #304 before it merged (2026-12-13): the same loss, with an apogee of about 12,885 km and the phase read from T+16 s, its first sample. The figures here are those of main at `1b24507`, where the kick begins at T+9.0 s.

**The 0° kick.** The same mission with no dispersion, `kickAngle` 0, six-DOF, calm air: `'kick'` from T+8.9 s, `evt.outOfPropellant` at T+558.4 s, under the standard law and under PEG. On an eastward azimuth the ground velocity of a vertical rise drifts back-range, so the angle is negative and the test `angle ≥ 0` is never met. In the 8 m/s crosswind of the reference scenario the wind carries the vehicle downrange, the same kick ends when its 8 s are up (T+16.9 s) and the flight reaches its target.

**The same draw without navigation** (the standard, PEG and IGM sets fly it as run 11) ends its kick by itself only at T+115.4 s, at 45.35 km, and reaches its target.

## 2. How long the kick lasts today

**The nominal six-DOF fleet**: the 131 accepted fleet cases in calm air and each vehicle's reference case in the crosswind and in the shear (165 flights, as `tests/sixdof-fleet` flies them), each flown until its guidance leaves the kick. 156 fly a kick (Soyuz-2.1b's nine fly the stored programme). The kick lasts 1.00 to 2.36 times `kickDuration` and ends below 3.8 km in every one.

| Vehicle | Kick, ° | Duration, s | Calm: flights | Calm: kick lasts, s | Crosswind, s | Shear, s | Longest, × duration | Highest end, km |
|---|---|---|---|---|---|---|---|---|
| angaraa5 | 8 | 8 | 5 | 11.47 to 11.64 | 10.73 | 10.67 | 1.46 | 0.95 |
| ariane64 | 6 | 8 | 12 | 15.44 to 15.83 | 12.23 | 11.90 | 1.98 | 2.76 |
| atlasv551 | 8 | 8 | 9 | 15.50 to 15.77 | 13.82 | 13.58 | 1.97 | 2.52 |
| electron | 6 | 8 | 9 | 12.75 to 13.00 | 10.50 | 10.36 | 1.62 | 1.55 |
| falcon9 | 3.5 | 8 | 6 | 11.14 to 11.45 | 9.95 | 9.88 | 1.43 | 1.00 |
| falconheavy | 1.5 | 8 | 6 | 13.49 to 14.05 | 12.29 | 12.20 | 1.76 | 1.63 |
| h2a202 | 4 | 8 | 12 | 13.83 to 14.27 | 10.90 | 10.70 | 1.78 | 1.89 |
| h3 | 1.5 | 8 | 12 | 12.35 to 13.19 | 8.01 | 8.01 | 1.65 | 1.41 |
| longmarch3be | 4 | 8 | 6 | 11.09 to 11.36 | 9.53 | 9.03 | 1.42 | 2.79 |
| longmarch5 | 1.5 | 8 | 9 | 9.98 to 10.47 | 8.00 | 8.00 | 1.31 | 0.77 |
| protonm | 6 | 8 | 5 | 12.32 to 12.41 | 11.58 | 11.52 | 1.55 | 1.34 |
| pslvxl | 1.5 | 8 | 5 | 18.00 to 18.88 | 11.59 | 11.14 | 2.36 | 3.79 |
| saturnv | 1.5 | 8 | 5 | 9.04 to 9.38 | 8.79 | 10.45 | 1.31 | 0.66 |
| starship | 1.5 | 8 | 5 | 12.25 to 12.50 | 11.12 | 11.11 | 1.56 | 1.16 |
| vegac | 6 | 8 | 9 | 15.13 to 15.56 | 13.26 | 13.00 | 1.95 | 2.45 |
| vulcan | 3 | 8 | 9 | 12.42 to 12.81 | 10.60 | 10.49 | 1.60 | 1.34 |

**The dispersed Falcon 9 draws** of seed 1: draws 0 to 39 without navigation (the standard, PEG and IGM sets share them up to the kick's end) and 0 to 19 with tactical-grade navigation, each flown to its kick's end or T+330 s. Of the 60 ascents, 50 end their kick within 1.00 to 1.90 times `kickDuration`. The other ten:

| Draw | Navigation | Kick lasts, s | × duration | Downrange angle when the 8 s are up, ° | Across, ° | Kick ends at, km |
|---|---|---|---|---|---|---|
| 3 | no | 25.24 | 3.15 | -5.64 | -2.77 | 2.87 |
| 11 | no | 106.44 | 13.30 | -8.23 | 7.03 | 45.35 |
| 21 | no | does not end |  | -20.41 | 8.91 |  |
| 23 | no | does not end |  | -20.44 | 6.36 |  |
| 25 | no | does not end |  | -16.56 | 10.11 |  |
| 27 | no | 24.54 | 3.07 | -5.72 | 2.27 | 2.85 |
| 34 | no | does not end |  | -21.19 | 0.37 |  |
| 39 | no | 30.36 | 3.79 | -6.75 | 5.20 | 3.91 |
| 3 | yes | 24.13 | 3.02 | -5.21 | -2.48 | 2.68 |
| 11 | yes | does not end |  | -8.63 | 7.57 |  |

Draws 3, 27 and 39 end their kick by themselves after 3.0 to 3.8 times `kickDuration` and reach their target today, so a time limit below four durations would cut kicks that work. Draws 21, 23, 25 and 34 are the four `evt.structuralFailure` losses the standard, PEG and IGM sets record (G05, known issue 1): the vehicle tips over inside the kick, and draw 21 breaks up at T+57.4 s under every candidate below.

## 3. The candidates

"The hand-over is due" is the test the gravity turn already uses to become the closed loop: `(q < 4000 Pa and height > 25 km and t > 30 s) or height ≥ gravityTurnEnd`.

- **C**: the kick ends at the latest when the hand-over is due.
- **D**: C, and after five kick durations the kick ends once the ground velocity has no back-range part.
- **A5, A10**: the kick ends after five, or ten, kick durations whatever the angle.
- **E**: A5, and the gravity turn that follows holds the launch azimuth.
- **B**: the kick ends on the velocity's total angle from the vertical (the point mass's test).

Each cell: when the kick ends, then the orbit reached (the target is 500 × 500 km at 28.612°). The apsides in this table are the osculating elements at the mission's end; the set's own figures further down are the apsides of the next revolution in the flight's field, as `flyRun` reads them (run 11: 499.20 × 501.06 km).

| Rule | Trial 11 with navigation, PEG | Draw 11 without navigation: standard, PEG, IGM | 0° kick, calm: standard, PEG | Nominal fleet kick ends moved |
|---|---|---|---|---|
| main | never; lost, `evt.outOfPropellant` | T+115.4 s; on target, 28.6138°, 28.6148°, 28.6136° | never; lost | |
| **C** | T+105.2 s; on target, 500.75 × 507.99 km, 28.6558° | T+104.3 s; on target, 28.6139°, 28.6150°, 28.6136° | T+103.0 s; on target, 28.6137°, 28.6146° | 0 of 165, measured |
| D | as C | T+68.1 s; on target, 28.6150°, 28.6158°, 28.6131° | as C | none: the longest nominal kick is 2.36 durations |
| A10 | T+89.0 s; on target, 28.7152° | T+89.0 s; on target, 28.6139°, 28.6149°, 28.6136° | T+88.9 s; on target | none, likewise |
| A5 | T+49.0 s; in orbit off target, 495.2 × 514.6 km, 28.9702° | T+49.0 s; on target, 28.7146°, 28.7940°, 28.7053° | T+48.9 s; on target | none, likewise |
| E | T+49.0 s; on target, 28.7547° | T+49.0 s; on target, 28.6140°, 28.6149°, 28.6136° | T+48.9 s; on target | none, likewise |
| B | T+17.0 s; in orbit off target, 209.1 × 501.0 km, 29.6279° | T+17.0 s; in orbit off target, 29.12° to 29.55° | T+16.9 s; on target | 26 of 165, by 0.01 to 0.04 s |

An exit while the ground velocity still points back-range and across the plane hands the gravity turn, which follows the velocity, a heading off the plan; that is where the plane errors of A5 and B come from. C waits until the closed loop, which steers from wherever the vehicle is, takes over anyway. C can only act on a kick that is still on when the hand-over is due, which no nominal flight's is (the highest nominal kick ends at 3.79 km).

**The navigation set under C**, all 20 runs flown on the scratch tree: 20 of 20 in orbit, 19 on target, none lost, none short. Run 13 is in orbit off target, as it was before W-L. Over the 19 on-target runs: perigee 499.73 km, 3σ 1.148 km (bias −0.273); apogee 501.40 km, 3σ 0.676 km (bias +1.397); inclination 28.6173°, 3σ **0.0280°** (bias +0.0053°). The set's band on the inclination's 3σ is 0.01°. Run 11 alone misses it: its 28.6558° against 28.6146° to 28.6161° for the other 18, whose 3σ is 0.0017°.

| Run | Outcome | On target | Perigee, km | Apogee, km | Inclination, ° | Δv left, m/s |
|---|---|---|---|---|---|---|
| 0 | inserted | yes | 499.50 | 501.24 | 28.6147 | 3062 |
| 1 | inserted | yes | 500.25 | 501.50 | 28.6146 | 3069 |
| 2 | inserted | yes | 500.31 | 501.61 | 28.6148 | 3068 |
| 3 | inserted | yes | 499.25 | 501.16 | 28.6156 | 3000 |
| 4 | inserted | yes | 499.18 | 501.37 | 28.6160 | 3083 |
| 5 | inserted | yes | 499.82 | 501.71 | 28.6160 | 3124 |
| 6 | inserted | yes | 499.59 | 501.28 | 28.6148 | 3094 |
| 7 | inserted | yes | 499.89 | 501.50 | 28.6146 | 3060 |
| 8 | inserted | yes | 499.79 | 501.24 | 28.6146 | 3129 |
| 9 | inserted | yes | 499.47 | 501.03 | 28.6149 | 3035 |
| 10 | inserted | yes | 499.89 | 501.80 | 28.6161 | 3133 |
| 11 | inserted | yes | 499.20 | 501.06 | 28.6558 | 2147 |
| 12 | inserted | yes | 499.95 | 501.48 | 28.6150 | 3111 |
| 13 | inserted | no | 199.98 | 500.55 | 29.7193 | 2228 |
| 14 | inserted | yes | 499.09 | 501.19 | 28.6160 | 3124 |
| 15 | inserted | yes | 499.55 | 501.15 | 28.6149 | 3009 |
| 16 | inserted | yes | 500.11 | 501.48 | 28.6151 | 3121 |
| 17 | inserted | yes | 500.24 | 501.65 | 28.6150 | 3115 |
| 18 | inserted | yes | 500.08 | 501.54 | 28.6148 | 3103 |
| 19 | inserted | yes | 499.67 | 501.53 | 28.6159 | 3099 |

## 4. The owner's choice

Put to the owner on 2026-12-16 with the figures above; the answers are in [DECISIONS](../../DECISIONS.md), "Decided 2026-12-16": rule C; the 0.01° band kept and run 11 recorded as a named miss of it; one heavy and fleet run; this session orchestrates the package and merges when the conditions hold.

## 5. What was built

**The rule** (`src/physics/guidance.ts`, `AscentGuidance.update`). The gravity turn's hand-over test is now one constant, `handoverDue`, formed before the kick: with no fixed hand-over `(q < 4000 && height > 25e3 && t > 30) || height >= gravityTurnEnd`, `height = inp.height ?? inp.altitude`; with one, `t >= closedLoopStart`. The gravity turn reads it where it read the same expression before. The kick has a second exit after its unchanged end test: in the six-DOF's form (`requireDownrangeKick`), when `handoverDue` is true, the kick ends and the hand-over passes in the same update, so the command's phase is `'closedLoop'`. The point mass's form has no such exit. `docs/PHYSICS.md` §5, item 2 says how the six-DOF kick ends.

**The cases** (`tests/kick-backstop.test.ts`, 22):

| Case | What it holds |
|---|---|
| KB1 | On the guidance alone, a six-DOF kick whose end test is never met (the velocity 4.6° back-range): still a kick in thick air at t = 12, 40, 100 s; the closed loop at q 3,999 Pa, 25,001 m, t 31 s; each of the three parts at its edge still a kick; the closed loop at `gravityTurnEnd` and a kick 1 m below; the height read is `height ?? altitude` in both parts; the exit does not wait for the kick's duration; a kick entered where the hand-over is already due ends in that update |
| KB2 | A fixed hand-over: thin air does not end the kick, `closedLoopStart` does, at 140 s and at 5 s inside the kick's duration |
| KB3 | The 0° kick: with a back-range part it stays a kick in thick air and ends at the hand-over; with none it ends on its duration as before |
| KB4 | What must not move: the end test met first; the point mass's form (no exit at thin air or at the ceiling); the stuck kick's commands, six of them recorded on the base `1b24507`, bit for bit (three at 30 kPa, where the q·α limit holds the command, three at 5 kPa, where it does not and the kick's progress shows) |
| KB5 | Two six-DOF flights, every guidance update recorded: trial 11 of the navigation set and the 0° kick in calm air. Each is still in its kick at T+60 s, leaves it for the closed loop between T+90 and T+120 s at the first update at which the hand-over is due, with the downrange angle below the kick angle; trial 11 then has `evt.guidanceEngaged` by T+150 s |

**The navigation set's pin** (`tests/heavy/monte-carlo-falcon9-navigation.test.ts`, `tests/heavy/monte-carlo-matrix.ts`). Run 11's `knownCountMiss` entry is gone and the set is held to its original count gates again (none lost, none short, at least 19 on target). `knownBandMiss: [{ index: 11, quantity: 'inclinationDeg' }]` is new: the named run must be on target; the 3σ over all on-target runs must not be inside the band (so the entry has to go when the miss does); the 3σ and the bias without the named run must be inside it. Every other gate is as it was.

## 6. The seats and the review

| Seat | What it did |
|---|---|
| Reference author | The cases and the pin, before any code, from the task's text (`3b7221f`). On the unchanged code 7 of 18 cases failed (the rows that expect the closed loop, and both flights, still in their kick at T+200 s) and 11 passed |
| Implementer | `src/physics/guidance.ts` and `docs/PHYSICS.md` (`bd8386b`): 18 of 18; a targeted run of 17 unit files, 185 of 185; typecheck clean; the bundle budget ok. Its deliberate break, the exit in the point mass's form too, failed KB4 (ii) alone |
| Reviewer | Requirements met: the rule exactly, six-DOF only, the hand-over test once, no arithmetic reordered. One Important finding, in the cases: an implementation that takes the exit only after the kick's duration passed all 18 (its own break showed it). Four Minor: KB4 (iii) held the q·α limit's output and not the kick's command; the `height ?? altitude` row covered the thin-air part only; the records said five candidates where six are listed; the report did not say how its figures stand beside the task's |
| Fix round | The author, without opening the implementation, added four cases (`2e2f750`): the exit inside the kick's duration at the ceiling and at a fixed hand-over, a kick entered where the hand-over is already due, the second `height ?? altitude` row, and three commands at 5 kPa recorded on a worktree of the base. The records were corrected (`d1e6bcb`) |
| Re-reviewer | All five findings addressed; no breakage in the fix |

## 7. The orchestrating session's gate

- **The first reviewer's break against the new rows.** With the exit made to wait for the kick's duration, in an isolated copy at `2e2f750`: 3 of 22 cases fail (the three rows added for it). Undone.
- **The must-not-move commands are the base's.** The test file run on a worktree of `1b24507`, the four KB4 cases alone: 4 of 4.
- **The navigation set flown again on the real code** (`bd8386b`), all 20 runs: every run's outcome, on-target flag, final orbit, cut-off orbit and peak loads equal the scratch tree's of §3, number for number. Run 11: 499.20 × 501.06 km in the flight's field, 28.6558°, on target.
- **The nominal fleet on the real code**: the 165 flights of §2 flown again to their kick's end. No kick end moved, in time or in state.
- **The size.** `precache code` 11,341.2 kB before and after, under its ceiling of 11,362.0 kB; no ceiling touched.
- **The files.** `src/physics/guidance.ts`, `docs/PHYSICS.md`, `tests/kick-backstop.test.ts`, the two files of the pin, this report, DECISIONS and the change fragment: all inside the task's list.
- **The four Falcon 9 Monte Carlo sets flown here first**, on `20af56e` (the head before main was merged in), with a detector on every guidance update: all four pass, and in each set exactly one flight takes the new exit, run 11 (T+104.25 s at 34.05 km without navigation, T+105.21 s at 34.17 km with it). `tests/heavy/lessons-sixdof.test.ts` and `tests/heavy/sixdof-fingerprint.test.ts` flown the same way on `103eec4`: no flight takes it.

## 8. The runs

Main moved while the package was in review (#324, OE-4, which changes files the D-64 hash covers). Main was merged into the branch (`103eec4`; one conflict, in DECISIONS, both sections kept) and both runs below are on that head.

| Run | Head | Result |
|---|---|---|
| CI [49820735166](https://github.com/ROYIN001/Orbitlab/actions/runs/49820735166) | `103eec4` | green: plan, typecheck, build and budget, three unit shards, five browser shards, verify |
| Heavy and fleet [49830334513](https://github.com/ROYIN001/Orbitlab/actions/runs/49830334513), the one run the owner authorized | `103eec4` | green on its first attempt: 34 heavy files, 6 fleet files, plan, coverage |

The four Falcon 9 sets as that run printed them (on-target runs; 3σ after ±):

| Set | In orbit | On target | Lost | Perigee, km | Apogee, km | Inclination, ° |
|---|---|---|---|---|---|---|
| PEG with navigation, 20 runs | 20 | 19 | 0 | 499.73 ± 1.15 | 501.40 ± 0.68 | 28.6173 ± 0.0280 |
| standard, 40 runs | 36 | 33 | 4 (`evt.structuralFailure`) | 499.77 ± 1.04 | 501.33 ± 0.74 | 28.6135 ± 0.0005 |
| PEG, 40 runs | 36 | 33 | 4 | 499.77 ± 0.97 | 501.46 ± 0.88 | 28.6152 ± 0.0015 |
| IGM, 40 runs | 36 | 33 | 4 | 499.74 ± 1.13 | 501.32 ± 0.72 | 28.6135 ± 0.0004 |

The navigation set's line is, figure for figure, the one measured on the scratch tree in §3.

## 9. The pins that moved

One test file's expectations changed: `tests/heavy/monte-carlo-falcon9-navigation.test.ts` (with the support for a named band miss in `tests/heavy/monte-carlo-matrix.ts`). No fingerprint, golden or expectation of any other file was edited, and every other file of the default, heavy and fleet suites passes as it stood.

| Pin of the navigation set | Before (main, as W-L recorded it) | After (run 49830334513) |
|---|---|---|
| `knownCountMiss` | run 11 lost, `evt.outOfPropellant`; run 13 in orbit off target | removed |
| Lost, gate `maxLost: 0` | 1, the gate missed by name | 0, the gate held |
| On target, gate `minOnTarget: 19` | 18, the gate missed by name | 19, the gate held |
| Not on target | runs 11 and 13 | run 13 (200.0 × 500.5 km, 29.719°) |
| Inclination 3σ, band 0.01° | 0.0017° over 18 runs | 0.0280° over 19 runs: `knownBandMiss`, run 11 (28.6558°); 0.0017° without it |
| Inclination bias, band 0.01° | +0.0032° | +0.0053° |
| Perigee 3σ, band 2 km | 1.11 km | 1.15 km |
| Apogee 3σ, band 2.5 km | 0.65 km | 0.68 km |

The "before" figures of the last four rows are those of the 18 runs on target on main, which are the same 18 flights after (none of them takes the exit).

The owner signed this table on 2026-12-16 ([DECISIONS](../../DECISIONS.md), "The kick's exit: the table of moved pins, signed").

A flight that moved with no pin moving: run 11 of the standard, PEG and IGM sets, whose kick now ends at T+104.25 s where it ended at T+115.44 s. On the scratch tree its inclination went from 28.6138°, 28.6148°, 28.6136° to 28.6139°, 28.6150°, 28.6136°, and its Δv left rose by 132 to 171 m/s. The three sets hold their gates and bands as written.

## 10. Not checked

- Which part of W-L's group (e) slows the angle's recovery in trial 11 (at group (d) the kick ended near T+90 s). The backstop ends the kick; it does not make the kick end sooner. Run 11's inclination, 0.041° above the other runs, is what that leaves, and it is the named miss of §9.
- The four `evt.structuralFailure` losses of the standard, PEG and IGM sets (draws 21, 23, 25, 34): the vehicle tips over inside the kick, before the hand-over is due. This rule does not reach them.
- The point mass's kick has no such exit. No point-mass flight was found whose kick does not end, and none was searched for beyond the default suite.
- Which flights of the heavy and fleet suites take the new exit, beyond the six files of §7's last item: the detector run of the rest was cut short on this machine. Every such flight passes its test as written in run 49830334513.
- A fixed hand-over with a kick (an operator's own pitch-over on Soyuz-2.1a in six-DOF) is held on the guidance alone (KB2), not by a flight.
- The local runs used Node 22.23.5; CI's 22.23.3 is the evidence.

## Appendix: the scratch switch the candidates were flown with

Not committed. Applied to `src/physics/guidance.ts` at `1b24507`; a scratch test set `globalThis.__KICK_RULE__ = { kind, n }` before flying.

```diff
diff --git a/src/physics/guidance.ts b/src/physics/guidance.ts
index 19414fa..2aa904b 100644
--- a/src/physics/guidance.ts
+++ b/src/physics/guidance.ts
@@ -305,7 +305,22 @@ export class AscentGuidance {
       const angFromVertical = inp.requireDownrangeKick
         ? kickSpeed > 1 && upwardSpeed > 0 ? Math.atan2(dot(kickVelocity, frame.h), upwardSpeed) : 0
         : kickSpeed > 1 ? Math.acos(Math.max(-1, Math.min(1, upwardSpeed / kickSpeed))) : 0;
-      if (inp.t - this.kickStart >= p.kickDuration && angFromVertical >= p.kickAngle * DEG) {
+      // SCRATCH candidates (not committed)
+      const rule = (globalThis as unknown as { __KICK_RULE__?: { kind: string; n: number } }).__KICK_RULE__;
+      let forced = false;
+      if (rule && inp.requireDownrangeKick) {
+        const el = inp.t - this.kickStart, hh = inp.height ?? inp.altitude;
+        const total = kickSpeed > 1 ? Math.acos(Math.max(-1, Math.min(1, upwardSpeed / kickSpeed))) : 0;
+        const thin = (inp.q < 4000 && hh > 25e3 && inp.t > 30) || hh >= p.gravityTurnEnd;
+        if (rule.kind === 'A') forced = el >= rule.n * p.kickDuration;
+        if (rule.kind === 'B') forced = el >= rule.n * p.kickDuration && total >= p.kickAngle * DEG;
+        if (rule.kind === 'C') forced = thin;
+        if (rule.kind === 'D') forced = (el >= rule.n * p.kickDuration && upwardSpeed > 0 && dot(kickVelocity, frame.h) >= 0) || thin;
+        if (rule.kind === 'E') forced = el >= rule.n * p.kickDuration;
+        if (forced && !(inp.t - this.kickStart >= p.kickDuration && angFromVertical >= p.kickAngle * DEG)) (this as unknown as { kickForced?: string }).kickForced = rule.kind;
+        if (rule.kind === 'Z') forced = (p.kickAngle === 0 && el >= p.kickDuration) || thin;
+      }
+      if (forced || (inp.t - this.kickStart >= p.kickDuration && angFromVertical >= p.kickAngle * DEG)) {
         this.phase = 'gravityTurn';
         this.kickEnd = inp.t;
       }
@@ -572,7 +587,7 @@ export class AscentGuidance {
         // by 0.8° calm and up to 2.1° in the reference winds (0.1° held). A closed loop that will fly into the target
         // plane (`this.plane`) steers it out itself; the point mass has neither wind
         // nor an attitude loop (six-DOF only, `requireDownrangeKick`).
-        if (fixedHandover && !this.plane && inp.requireDownrangeKick) {
+        if ((fixedHandover && !this.plane && inp.requireDownrangeKick) || (this as unknown as { kickForced?: string }).kickForced === 'E') {
           const climb = Math.max(-1, Math.min(1, dot(vDir, nP)));
           vDir = normalize(add(scale(nP, climb), scale(hP, Math.sqrt(1 - climb * climb))));
         }
```
