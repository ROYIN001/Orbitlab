# Why the six-DOF kick's angle recovers more slowly since W-L's group (e)

Asked by the owner on 2026-12-16 after the kick's exit merged (#325; [kick-handover.md](kick-handover.md), §10, first item), and then, the same day, to study the load relief further (§5). Nothing in the app is changed by this record. Every flight here is trial 11 of the Falcon 9 navigation Monte Carlo set unless a line says otherwise (seed 1, draw 11, PEG, tactical-grade navigation, six-DOF, crosswind), flown as `tests/heavy/monte-carlo-matrix.ts` builds it, on this session's machine (Node 22.23.5). The switches were scratch edits of a worktree, not committed.

## The answer

**One part of group (e) does it: the vertical rise flown along the plumb line instead of the radius.** At Cape Canaveral the plumb line stands 0.16° north of the radius, which for an eastward launch is 0.16° across the flight plane. In trial 11 the wind blows from the north, so that lean is upwind.

**The lean is small; the flight amplifies it.** In the six-DOF, above a dynamic pressure of 500 Pa the attitude command is held within the angle of attack that 35 % of the gimbal authority can trim (`RigidRuntime.ascentAngleLimit`, `limitAscentCommand`; `src/physics/simulation.ts`, the load relief before `runtime.step`). In trial 11's wind (12.1 m/s along the azimuth, 7.3 m/s from the north) the air-relative velocity is 22° off the vertical at T+8 s, and the limit turns the nose 5.7° into the relative wind before the kick has begun. The thrust then pushes the vehicle upwind, the lean of the air velocity follows, and the limit follows the air velocity: the ground velocity is 8.6° back-range and 7.6° across when the kick's 8 s are up, in a tail wind. The 0.16° of the rise is carried through that loop to about 3° of the velocity's direction at T+46 s, in each of the two axes.

Trial 11 sat at the edge of this before (e). So (e) did not add a mechanism of its own: it moved a flight that already took 85 s over its kick across the line.

**The limit that turns the nose is not a load limit.** In those seconds it is exactly 15°, the angle the aerodynamic coefficients are trusted to, at a dynamic pressure where the gimbals could hold any angle. Lifting that ceiling below Mach 0.3 (a candidate, flown on a scratch tree, not implemented) ends trial 11's kick in 8.9 s and takes the 40 dispersed Falcon 9 draws from 33 on target and 4 lost to 40 on target and none lost (§5).

## 1. Which part of (e)

On W-L's own commits: `ec3c0fc`, the commit before (e), and `7cfa3cb`, (e) itself. Each row is (e) with one part put back as it was.

| Tree | The kick ends | Downrange angle at T+94 s, ° | Across, ° |
|---|---|---|---|
| Before (e), `ec3c0fc` | T+94.52 s | 3.483 | 2.344 |
| (e), `7cfa3cb` | not by T+130 s | −2.883 | 10.422 |
| (e), the pad's attitude on the radius | not by T+130 s | −2.883 | 10.422 |
| (e), the roll reference on the radius | not by T+130 s | −2.879 | 10.417 |
| (e), the kick's command in the radius's frame | not by T+130 s | −2.893 | 10.269 |
| (e), the kick's end test in the radius's frame | not by T+130 s | −2.883 | 10.422 |
| (e), **the vertical rise along the radius** | **T+94.68 s** | 3.487 | 2.405 |
| (e), no plumb line given to the guidance | T+94.56 s | 3.481 | 2.346 |
| (e), all three back (pad, roll, guidance) | T+94.52 s | 3.483 | 2.344 |

The last row is the commit before (e) again, to every figure printed, so the three parts are all of (e)'s effect on this flight.

## 2. The same on main, and how steep it is

Main at `f72179e` (the kick's exit merged). The rise flown along `radius + λ × (plumb line − radius)`.

| λ (lean of the rise) | The kick ends | By | Downrange at T+46 s, ° | Across at T+46 s, ° |
|---|---|---|---|---|
| −1 (0.16° the other way) | T+51.97 s | its end test | 2.47 | 2.89 |
| 0 (the radius) | T+96.33 s | its end test | −0.90 | 6.07 |
| 0.25 | T+104.28 s | the hand-over | −1.59 | 6.73 |
| 0.5 | T+104.56 s | the hand-over | −2.63 | 7.68 |
| 1 (main) | T+105.21 s | the hand-over | −4.01 | 9.03 |

Without navigation, the same draw: T+104.25 s by the hand-over on main, T+55.80 s by its end test with the rise on the radius.

## 3. The amplifier is the six-DOF load relief

The same flights on main with the load relief switched off (a diagnostic, not a proposal: the relief keeps the angle of attack within what the gimbals can trim, and these flights were followed only to T+130 s or T+90 s).

| Flight | With the relief | Relief off |
|---|---|---|
| Trial 11 | nose 4.0° back-range and 4.1° across at T+8 s; velocity 8.6° back-range when the kick's 8 s are up; the kick ends at T+105.2 s by the hand-over | nose on the command at T+8 s; the kick ends at T+17.9 s, 8.9 s long |
| Draw 21, no navigation (wind 14.9 m/s along the azimuth) | nose 8.0° back-range at T+8 s; the vehicle tips over, its velocity 58° back-range at T+46 s; `evt.structuralFailure` at T+57.4 s | the kick ends at T+17.2 s; still flying at T+90 s |
| Draw 13, no navigation (wind 14.5 m/s from the north) | velocity 12.3° across at T+16 s and 23.5° at T+62 s | velocity 0.9° across at T+16 s |

## 4. The 40 draws of seed 1 by their wind

The mission's own 8 m/s along the azimuth plus the draw's (5 m/s per axis, 1σ); the kick's length without navigation on main at `1b24507` ([kick-handover.md](kick-handover.md), §2).

| Wind along the launch azimuth, m/s | Draws | Kick lasts, s | Downrange angle when the 8 s are up, ° |
|---|---|---|---|
| below 9 | 25 (35, 22, 12, 5, 36, 8, 13, 31, 4, 33, 0, 26, 30, 37, 29, 18, 24, 16, 15, 19, 6, 1, 10, 14, 28) | 8.0 to 11.8 | 2.0 to 5.8 |
| 9 to 11 | 6 (2, 38, 9, 32, 20, 7) | 9.6 to 15.2 | -0.3 to 2.7 |
| 11 to 14 | 5 (39, 27, 11, 3, 17) | 14.2 to 106.4 | -8.2 to 0.3 |
| 14.7 and above | 4 (25, 21, 34, 23) | does not end: 4 | -21.2 to -16.6 |

- Draw 11 is the 106.4 s of the third row; draws 3, 27 and 39 are the 24.5 to 30.4 s.
- The fourth row is the four `evt.structuralFailure` losses the standard, PEG and IGM sets record (G05, known issue 1).
- Draws 13, 35 and 36, in the first row, have 14 m/s from the north and almost none along the azimuth. Their kick ends on time, 9° to 13° across the plane, and they are the three runs each set records in orbit off target (G05, known issue 4).

So the long kicks, the stuck one, the four losses and the three off-plane runs all follow the wind at the moment the relief first acts. The sorting by the wind along the azimuth is broad, not exact: the part across the plane adds to it (draw 17, 13.0 m/s along and 0.5 across, 14.2 s; draw 11, 12.1 m/s along and 7.3 across, 106.4 s).

## 5. The load relief at low speed, studied (the owner's "ศึกษา load relief ต่อ", 2026-12-16)

Nothing is implemented. The candidates were flown with scratch switches in a worktree of main at `f72179e`.

### 5.1 What the limit is in those seconds

`ascentAngleLimit` answers with the largest angle of attack whose static aerodynamic moment 35 % of the gimbal authority can hold, but never more than `validAngleRad`, 15°: the angle the vehicle's aerodynamic coefficients are trusted to (`aeroEstimate`, `src/physics/rigid/mass.ts`). The relief's limit through trial 11:

| T+, s | q, kPa | Airspeed, m/s | The limit, ° | The command asks, ° from the air velocity |
|---|---|---|---|---|
| 6.0 | 0.50 | 28.6 | not evaluated (below 500 Pa) | |
| 7.1 | 0.64 | 32.5 | 15.00 | 22.05 |
| 12.1 | 1.99 | 57.9 | 15.00 | 23.74 |
| 17.1 | 4.05 | 84.0 | 15.00 | 23.23 |
| 23.1 | 7.47 | 117.4 | 15.00 | 15.98 |
| 24.1 | 8.14 | 123.2 | 15.00 | 14.67 |
| 45.2 | 22.06 | 248.2 | 10.37 | 5.41 |
| 60.2 | 21.82 | 311.6 | 10.36 | 5.47 |
| 80.2 | 18.70 | 515.5 | 15.00 | 6.38 |

From T+7 s to T+24 s the limit is exactly 15.00°: the confidence ceiling, not the torque. The torque sets the limit only near the greatest dynamic pressure (10.2° to 13.5° between T+40 s and T+75 s). So in the first seconds the nose is turned into the wind to keep the flight inside the angle its coefficients were built for, at 0.6 to 8 kPa, where the gimbals could hold any angle. The table those coefficients come from is defined for every angle, nose first to base first (`tabulatedLoads`); the 15° is where its small-angle confidence ends, and a flight beyond it is already marked (`evt.aeroEnvelopeExceeded`, which every flight in a wind logs on the pad).

The nominal flights meet the same ceiling, briefly. Of the 165 nominal six-DOF fleet flights, none of the 131 in calm air reaches it in its first 45 s, and 28 of the 34 in the 8 m/s crosswind and in the shear do, for up to 1.1 s just above 500 Pa (3.3 to 3.8 s on Saturn V), asking 15.1° to 20.3°:

| Vehicle | Crosswind: the ceiling binds | Asks up to, ° | Shear: the ceiling binds | Asks up to, ° |
|---|---|---|---|---|
| ariane64 | T+2.5 to T+3.3 | 19.4 | T+2.5 to T+3.4 | 19.6 |
| atlasv551 | T+2.9 to T+3.8 | 19.8 | T+2.9 to T+3.8 | 19.9 |
| electron | T+4.0 to T+5.0 | 19.5 | T+4.0 to T+5.0 | 19.7 |
| falcon9 | T+6.4 to T+6.6 | 16.1 | T+6.4 to T+6.7 | 16.4 |
| falconheavy | T+4.2 to T+5.2 | 20.1 | T+4.2 to T+5.3 | 20.3 |
| h2a202 | T+3.5 to T+4.5 | 19.9 | T+3.5 to T+4.5 | 20.1 |
| h3 | T+4.6 to T+5.5 | 19.2 | T+4.6 to T+5.5 | 19.4 |
| longmarch3be | never | | T+7.5 to T+7.7 | 15.8 |
| protonm | T+5.1 to T+5.9 | 18.7 | T+5.1 to T+6.0 | 19.2 |
| pslvxl | T+2.3 to T+3.0 | 19.4 | T+2.3 to T+3.1 | 19.5 |
| saturnv | T+12.4 to T+15.7 | 15.9 | T+12.3 to T+16.0 | 16.4 |
| soyuz21b | never | | T+6.9 to T+7.0 | 15.1 |
| starship | T+5.4 to T+6.1 | 18.4 | T+5.4 to T+6.2 | 18.7 |
| vegac | T+2.8 to T+3.7 | 19.8 | T+2.8 to T+3.8 | 20.0 |
| vulcan | T+4.6 to T+5.5 | 19.5 | T+4.6 to T+5.6 | 19.7 |

Angara-A5 and Long March 5 never reach it.

### 5.2 The candidates

- **M, by Mach number**: below Mach m on the ascent the limit is the torque's alone and the confidence ceiling does not bind. Flown at m = 0.1, 0.2, 0.3 and 0.5.
- **P, by phase**: the ceiling does not bind in the vertical rise and the kick.
- **A, everywhere**: the ceiling never binds. Every nominal flight's relief is on the ceiling again from about T+100 s until it leaves the air (the hand-over to the closed loop asks 16° to 34°), so A moves every flight there. Flown on trial 11 only.
- Not flown: raising the 500 Pa at which the relief starts. The same figure ends the relief on the way out of the air, so it would move every flight too.

### 5.3 What each does

**Trial 11** (PEG, navigation):

| Rule | The kick | Final orbit in the flight's field, km | Inclination, ° | Δv left, m/s | Peak q·α, kPa·° |
|---|---|---|---|---|---|
| main | T+9.0 to T+105.2 s, by the hand-over | 499.20 × 501.06 | 28.6558 | 2,147 | 123.7 |
| M at 0.3 | T+9.0 to T+17.9 s, by its end test | 499.49 × 501.52 | 28.6162 | 3,112 | 105.2 |
| P | the same as M at 0.3, to every figure printed | | | | |
| A | T+9.0 to T+17.9 s | 500.03 × 501.99 | 28.6160 | 2,978 | 109.3 |

**The 40 draws of seed 1, standard law, M at 0.3.** The ceiling is lifted on 21 of them; the other 19 fly as on main.

| | main (run 49830334513) | M at 0.3 |
|---|---|---|
| In orbit | 36 | 40 |
| On target | 33 | 40 |
| Lost | 4, `evt.structuralFailure` (21, 23, 25, 34) | 0 |
| In orbit off target | 3 (13, 35, 36) | 0 |
| The kick lasts | 8.0 to 104.3 s (draw 11, by the hand-over), and never ends in four | 8.0 to 12.4 s |
| Perigee of the on-target runs, km (3σ) | 499.77 ± 1.04 | 499.71 ± 0.86 |
| Apogee, km | 501.33 ± 0.74 | 501.37 ± 0.81 |
| Inclination, ° | 28.6135 ± 0.0005 | 28.6135 ± 0.0006 |
| Largest q·α of the set, kPa·° | 261 | 120 |

**The navigation set, 20 draws, PEG, M at 0.3**: 20 of 20 in orbit and 20 on target (run 13, off target since the set was first recorded, reaches its target at 28.6161°). Inclination 28.6153°, 3σ 0.0018°, inside its 0.01° band: the named miss of run 11 is gone. Perigee 3σ 1.02 km, apogee 3σ 0.60 km.

**The Mach number itself**, on the six hardest draws (11, 13, 21, 23, 25, 34), standard law:

| m | Result |
|---|---|
| 0.1 | too low: kicks of 10.6 to 110.6 s; draw 23 in orbit off target with no Δv left, draw 34 lost (`evt.outOfPropellant`), draw 13 at 28.663° |
| 0.2 | six of six on target, kicks 8.0 to 11.2 s |
| 0.3 | six of six on target, kicks 8.0 to 11.2 s; within 0.1 km of 0.2 |
| 0.5 | the same as 0.3, to the figures printed |
| P | the same as 0.3, to the figures printed |

On Falcon 9 the lifted ceiling acts between T+5.5 s and T+15.6 s at the latest, which is why 0.3 and 0.5 give one answer; 0.2 ends it about a second early on draws 23 and 34 and moves their apsides by 0.1 km.

**Soyuz-2.1b's set** (a stored programme, so P does not reach it): its four recorded losses, flown alone.

| Draw | main | M at 0.3 |
|---|---|---|
| 1 | lost, `evt.aeroBreakup`, q·α 304 kPa·° | on target, 493.8 × 506.2 km |
| 16 | lost, `evt.insertionAbandoned` | on target, 493.6 × 506.3 km |
| 20 | lost, `evt.aeroBreakup`, q·α 307 kPa·° | lost, `evt.aeroBreakup`, q·α 307 kPa·° |
| 23 | lost, `evt.aeroBreakup`, q·α 308 kPa·° | on target, 497.3 × 502.8 km |

On Soyuz the torque does set a limit inside the lifted window (5.5° at the least), so its relief is narrowed, not removed.

### 5.4 What M at 0.3 would move in the pinned tests

The whole default unit suite run once on this machine with M at 0.3 switched on: 446 of 449 files and 11,699 of 11,704 cases pass. The five that fail are pins of flights in a wind:

| File | Case | Why it moves |
|---|---|---|
| `tests/rigid-flex-golden.test.ts` | "falcon9 flies its first 160 s exactly as recorded", "soyuz21a flies its first 160 s exactly as recorded", "Falcon 9 flies the same with every option given and off" | goldens recorded in the crosswind; to be re-recorded |
| `tests/monte-carlo.test.ts` | "flies the dispersed vehicle, its chambers 3 % up, through the dispersed air" | a pinned dispersed flight |
| `tests/kick-backstop.test.ts` | KB5 (a), trial 11 leaving its kick on the hand-over | trial 11's kick would end on its own test at T+17.9 s; the hand-over's exit would be held by the 0° kick's flight alone, or by another flight |

Not flown under any candidate: the heavy and fleet suites. From what was flown: the 131 calm fleet flights would not move; 28 of the 34 fleet flights in wind would, in their first seconds; the four Falcon 9 sets' count gates (`maxLost: 4`, `minOnTarget: 33`; the navigation set's 19) would hold with room, and the navigation set's `knownBandMiss` entry would have to go, since its test fails once the miss is gone.

### 5.5 Reading

- **The rise on the plumb line is not a defect.** The stack stands on the plumb line and rises along it; that is the owner's decision 2.ก of W-L. Putting the rise back on the radius would bring trial 11's kick back to about T+96 s and be the wrong physics for every six-DOF flight.
- **The confidence ceiling is doing a load relief's work where there is no load to relieve.** At low speed a wind makes a large angle of attack at a small dynamic pressure. Holding the nose within 15° of the air velocity there turns the vehicle into the wind, and in a wind above about 11 m/s that feeds itself. M removes that and leaves the relief as it is from Mach m up, where the torque limit and the ceiling stand as today.
- **M is preferred to P** on these figures: one rule for every vehicle, the stored programmes included, and no dependence on the guidance's phase. Between 0.2 and 0.5 the Mach number does not matter on Falcon 9; 0.3 is the middle.
- **It is a change that moves flights**: every six-DOF flight in a wind, a little, and the dispersed sets a great deal. It would be a package of its own under HANDOVER-S20 §7: cases before the code, an independent review, the goldens re-recorded on a signed table, a heavy and fleet run.

## 6. The package: below Mach 0.3 the limit is the trim torque's alone

Authorized by the owner on 2026-12-16 ("เริ่มแพ็กเกจ Mach 0.3"; [DECISIONS](../../DECISIONS.md), "After the kick's exit …") and run under [HANDOVER-S20](../HANDOVER-S20.md) §4 and §7 on this branch.

### 6.1 The pre-check, and what it changed in the rule

Before anyone was dispatched the torque-only limit was looked at on all 21 vehicles of the catalogue at lift-off: the static aerodynamic moment is not monotone in the angle on any of them. On twenty it peaks between 43° (Vostok's 8K72K) and 82° (Atlas V 551, PSLV-XL, Long March 3B/E) and falls toward 90°; on the Sputnik launcher its largest value is at 90° but it dips on the way. A bisection on [0°, 90°], which is what §5's scratch switch did, is therefore ill-posed. The rule was written as the first crossing going up: from 0° in steps of 1°, the first step whose moment the trim share cannot hold, then 30 bisections inside that step; none, no limit. The flights of §5 were flown again with it: Falcon 9's are the same to every figure printed, Soyuz-2.1b's four draws have the same outcomes.

### 6.2 What was built

- `src/physics/sim/constants.ts`: `RIGID_CEILING_FREE_MACH = 0.3` and `ascentCeilingBinds(mach)`, which is `mach >= RIGID_CEILING_FREE_MACH`.
- `src/physics/rigid/runtime.ts`: `ascentAngleLimit(snapshot, dynamicPressure, mach, ceiling = true)`. With `ceiling` true it is the function as it was. With `ceiling` false it is the first crossing above (with a table), or `asin(margin / perSinAngle)` and no limit when the margin covers it (without one).
- `src/physics/simulation.ts`: the ascent's load relief forms the Mach number once and passes `ascentCeilingBinds(mach)`.
- `docs/PHYSICS.md` §2 says what the limit is and where the 15° binds.

The cases, `tests/relief-ceiling.test.ts`, 16: `ceiling` true is the base's function at five points, bit for bit (RC1); `ceiling` false at q = 0, where the torque binds below 15°, between 15° and 90°, at the trap where the moment at 90° is within the margin and the peak is not, at a narrow peak that a coarser grid steps over, where the torque holds every angle, and with no table (RC2); the simulation passes the flag by the Mach number on every call of a flight, and the flag's edge at 0.3 (RC3); trial 11 and draw 21 end their kick on its end test, and trial 11's PEG engages (RC4); the nominal flight in calm air is the base's at T+60 s, bit for bit (RC5). `tests/kick-backstop.test.ts` loses KB5 (a): trial 11 no longer reaches the hand-over; the 0° kick's flight still holds it.

### 6.3 The seats and the review

| Seat | What it did |
|---|---|
| Reference author | The cases before any code (`07a2ade`): on the unchanged code 8 of the 35 cases of the two files failed by assertion. It patched a correct rule and three wrong ones onto the class in a scratch run: each wrong one failed where it should |
| Implementer | The three source files and `docs/PHYSICS.md` (`30d2832`): 14 of 14, a targeted run of 15 unit files 197 of 197, typecheck clean, the bundle budget ok (`precache code` 11,297.8 kB under 11,362.0). Its two breaks: `>` for `>=` in `ascentCeilingBinds` passed every case (a gap); the ceiling lifted at every Mach number failed RC3 alone |
| Reviewer | Requirements met: `ceiling` true textually the code before, the rule exactly, one call site, on the ascent only. Critical: none. Important, one: below Mach 0.3 the commanded angle is now bounded by the torque alone and nothing but Falcon 9 and four Soyuz-2.1b draws had been measured against the 300 kPa·° break-up rule. Minor, eight, among them: its own break, 10° steps for 1°, passed every case; the constant's comment overstated the Mach sweep; the check that a dispersed PEG flight goes on to engage had been dropped with KB5 (a) |
| Fix round | The measurement of §6.4 (the orchestrating session). The implementer: the comment and a paragraph's wrapping (`36c03a4`). The author, without opening the implementation: the casts written before the code dropped, the edge of `ascentCeilingBinds`, the narrow peak, trial 11 flown on to its engagement, an unused parameter removed (`9c65f42`) |

Against the fix round's head, in an isolated copy: `>` for `>=` fails the edge case alone, and 10° steps fail the narrow-peak case alone.

### 6.4 The headroom below Mach 0.3 (the review's Important finding)

Flown on the package's code (`30d2832`), each flight to Mach 0.3, reading the total angle of attack and q·α at every step above 500 Pa. The break-up rule is 300 kPa·° (`BREAKUP_Q_ALPHA_KPA_DEG`).

| Flights | Count | Largest angle of attack below Mach 0.3 | Largest q·α below Mach 0.3, kPa·° | Failures before Mach 0.3 |
|---|---|---|---|---|
| The fleet's reference cases in the crosswind and in the shear | 34 | 20.3° (falconheavy/leo/25, shear, T+4.1 s, at 0.5 kPa) | 42.1 (protonm/leo/25, shear, T+16.6 s) | none |
| Falcon 9, the 40 draws of seed 1, standard law | 40 | 35.9° (falcon9 draw 25, T+5.6 s, at 0.5 kPa) | 50.6 (falcon9 draw 21, T+20.9 s) | none |
| Soyuz-2.1b, the 30 draws of seed 1 | 30 | 42.0° (soyuz21b draw 20, T+5.4 s, at 0.5 kPa) | 39.2 (soyuz21b draw 20, T+20.9 s) | none |

The largest angles all come at 0.5 kPa, in the first step the relief is evaluated, and fall as the speed builds; the largest q·α comes at the other end, at Mach 0.3, where the angle is a few degrees. Nothing below Mach 0.3 comes within a factor of five of the break-up rule. Soyuz-2.1b's draw 20, which still breaks up (307 kPa·°), does so after Mach 0.3 and did so before the package.

### 6.5 The dispersed sets with the rule (scratch tree, the rule as written in §6.1)

| Set | main (run 49830334513) | With the rule |
|---|---|---|
| Falcon 9, standard, 40 | 36 in orbit, 33 on target, 4 lost | 40, 40, 0 |
| Falcon 9, PEG, 40 | 36, 33, 4 lost | 40, 40, 0; inclination 3σ 0.0017° |
| Falcon 9, PEG with navigation, 20 | 20, 19, 0 lost; inclination 3σ 0.0280° | 20, 20, 0; inclination 3σ 0.0018° |
| Soyuz-2.1b, standard, 30 | 26, 26, 4 lost | 29, 29, 1 lost (draw 20, `evt.aeroBreakup`) |

Falcon 9's IGM set of 40 was not flown.

### 6.6 The orchestrating session's gate

- **The two breaks that had passed, against the fix round's head**, in an isolated copy: `>` for `>=` in `ascentCeilingBinds` fails the edge case alone; 10° steps for 1° fail the narrow-peak case alone. Undone.
- **The 40 Falcon 9 draws, standard law, flown again on the package's code** (`9c65f42`): every run's outcome, on-target flag, final orbit, kick end and peak loads equal the scratch tree's of §5.3, number for number; 40 of 40 on target.
- **The headroom below Mach 0.3**: §6.4.
- **The pinned heavy files flown here on the package's code** (`9e5c04f`): the five Monte Carlo sets, the crosswind fingerprints and the flex goldens; their results are the "with the rule" column of §6.7.
- **The size.** `precache code` 11,297.8 kB under its ceiling of 11,362.0 kB; no ceiling touched.
- **CI on `9e5c04f`** ([49901886533](https://github.com/ROYIN001/Orbitlab/actions/runs/49901886533)): red in the four cases named beforehand as red by design (three goldens of `tests/rigid-flex-golden.test.ts`, one case of `tests/monte-carlo.test.ts`) and in one more, `tests/ascent.test.ts`, "Electron from Mahia with 200 kg to SSO reaches orbit". That one is a time limit, not an assertion: a point-mass search of 96 flights, which the package's code cannot reach, took 30.7 s against its 30 s on a unit shard that ran in 1,764 s where the other two shards ran in 912 s and 914 s and the shards of the run before took 912 s to 1,031 s; the same case took 11.3 s, 16.2 s and 16.2 s on those runs. It is watched on the next run.

### 6.7 The pins that move, signed by the owner

The owner signed this table on 2026-12-16 ([DECISIONS](../../DECISIONS.md), "The relief ceiling: the table of moved pins, signed"), and the values below are recorded as proposed. After the re-record the fingerprint and golden files and the affected unit files were run here on the package's code: all pass.

**(a) Recorded fingerprints of flights in the crosswind.** A fingerprint is a hash of the whole state every second; the last column says how far the flight itself moves by T+160 s (scratch tree, the rule on and off).

`tests/heavy/sixdof-fingerprint.test.ts`, 16 of 21 rows:

| Vehicle (`leo`, 50 %, crosswind) | Recorded | With the rule | Moved by T+160 s |
|---|---|---|---|
| falconheavy | `d9624564fcc7aa42` | `400f0849034e0d32` | 3,006.8 m, 39.979 m/s |
| saturnv | `33fe244660b3e5d9` | `b8bc7a60cf795d8f` | 2,317.1 m, 33.359 m/s |
| starship | `9d4ccfd91f957bb9` | `546836a7b9fc6814` | 1,143.1 m, 15.362 m/s |
| sputnik8k71ps | `3635ec3a5f721d5f` | `aadc7b02052f0f83` | 1,089.6 m, 8.456 m/s |
| vegac | `1a4a4a6c5442a319` | `79874cff8f75faef` | 518.4 m, 4.484 m/s |
| vostok8k72k | `bdbe7070fb81055c` | `6ddbe09c129fe381` | 419.2 m, 3.767 m/s |
| h2a202 | `ecd12f542b739e70` | `afd6df56a14317b5` | 416.7 m, 3.872 m/s |
| h3 | `1d2baf0b61ad16f3` | `1f9e4fc962e450ec` | 407.8 m, 3.652 m/s |
| pslvxl | `6310b10f6e33291e` | `9d76ae10c4411db3` | 402.3 m, 3.893 m/s |
| electron | `4a6a5a7654a6511d` | `7ed05446755a150b` | 395.6 m, 3.660 m/s |
| protonm | `2bbf5f398281ecec` | `9f3ac746ab622482` | 354.1 m, 2.821 m/s |
| vulcan | `516ca4265ae0f672` | `4e9b47dd13f78d6c` | 235.7 m, 1.996 m/s |
| ariane64 | `06ea56554d98dae9` | `58d2f76de9c32909` | 214.2 m, 2.161 m/s |
| atlasv551 | `07721e4799f901a0` | `c53fdcaa270117d8` | 188.5 m, 1.843 m/s |
| falcon9 | `9004c0003db903f6` | `ebc5e557468c1fc9` | 18.0 m, 0.193 m/s |
| soyuz21a | `d82c61926d57bd3e` | `2a0db5905416474f` | 0.6 m, 0.004 m/s |

Unchanged, the same to the last bit: longmarch2d, soyuz21b, angaraa5, longmarch3be, longmarch5.

`tests/flex-golden-harness.ts` (`tests/rigid-flex-golden.test.ts` and `tests/heavy/flex-golden.test.ts`), 2 of 3 flights, each in both columns:

| Flight | First 160 s: recorded | With the rule | Whole mission: recorded | With the rule |
|---|---|---|---|---|
| falcon9 | `5c3b2e23a7d00d4b` | `e08ff09503426e21` | `dfc51740215cffba` | `d29edde0fd30e32d` |
| soyuz21a | `895af14454c78410` | `81e3e57a4b5fe1fb` | `d5af5a2c917ce308` | `ff5e18a5b5c77360` |

angaraa5 is unchanged in both.

**(b) The Monte Carlo sets' gates** (`tests/heavy/monte-carlo-*.test.ts`; what a set holds its flights to is what they did when it was recorded). The bands stay as they are.

| Set | Recorded gates | The set on main (run 49830334513) | With the rule (flown here, `9e5c04f`) | Proposed gates |
|---|---|---|---|---|
| Falcon 9, PEG with navigation, 20 | `maxLost: 0`, `minOnTarget: 19`, `knownBandMiss` run 11 (inclination) | 20 in orbit, 19 on target, 0 lost; inclination 3σ 0.0280° | 20, 20, 0; inclination 28.6153° ± 0.0018° | `maxLost: 0`, `minOnTarget: 20`, no `knownBandMiss` |
| Falcon 9, standard, 40 | `maxLost: 4`, `minOnTarget: 33` | 36, 33, 4 lost | 40, 40, 0; 28.6135° ± 0.0006° | `maxLost: 0`, `minOnTarget: 40` |
| Falcon 9, PEG, 40 | `maxLost: 4`, `minOnTarget: 33` | 36, 33, 4 lost | 40, 40, 0; 28.6154° ± 0.0017° | `maxLost: 0`, `minOnTarget: 40` |
| Falcon 9, IGM, 40 | `maxLost: 4`, `minOnTarget: 33` | 36, 33, 4 lost | 40, 40, 0; 28.6134° ± 0.0005° | `maxLost: 0`, `minOnTarget: 40` |
| Soyuz-2.1b, standard, 30 | `maxLost: 6`, `minOnTarget: 24` | 26, 26, 4 lost | 29, 29, 1 lost (draw 20, `evt.aeroBreakup`); perigee 3σ 7.07 km, apogee 3σ 7.13 km, inclination 3σ 0.0170° | `maxLost: 1`, `minOnTarget: 29` |

The navigation set's test fails today on the package's code, as it was written to: its named miss is gone.

**(c) One assertion about physics**, `tests/monte-carlo.test.ts`, "flies the dispersed vehicle, its chambers 3 % up, through the dispersed air": a Falcon 9 with 3 % more thrust, air 20 % denser and 10 m/s more wind along the azimuth (18 m/s in all), compared with the nominal flight at T+40 s, `q` ratio above 1.1.

| | Nominal | Dispersed, main | Dispersed, with the rule |
|---|---|---|---|
| Height at T+40 s, m | 4,265 | 3,267 | 4,555 |
| Speed at T+40 s, m/s (inertial) | 511 | 184 | 512 |
| Guidance at T+40 s | gravity turn | still in its kick | gravity turn |
| `q` ratio at T+40 s | | 1.64 | 0.887 |
| `q` ratio at T+20 s | | 1.68 | 1.201 |

On main the dispersed flight is one of those the relief tips over: at T+40 s it is low, slow and still in its kick, and its dynamic pressure is high for that reason. With the rule it flies as the nominal one does, a little higher, where the air is thinner, and the ratio at T+40 s is below 1. Proposed: the case reads the ratio at T+20 s, where the two flights are within 100 m of each other in height and the ratio is the density's 1.2; the bound, above 1.1, stays.

**(d) Already in the package's test commits:** KB5 (a) of `tests/kick-backstop.test.ts` is removed (trial 11 no longer reaches the hand-over); trial 11 is held by RC4 (a) of `tests/relief-ceiling.test.ts`.

**Not known when this table was signed:** whether any other heavy or fleet file's expectation moves. The heavy and fleet run found one, in the explicit-guidance fleet: §6.9.

### 6.8 The runs on the re-recorded head

| Run | Head | Result |
|---|---|---|
| CI [49916651988](https://github.com/ROYIN001/Orbitlab/actions/runs/49916651988) | `08f6733` | typecheck, build and budget, five browser shards and two of the three unit shards green; the four cases that were red by design are green. One case red in the third unit shard: `tests/rendezvous.test.ts`, the TORU hand-docking case, out of time (5.6 s against vitest's 5 s; 3.8 s on the run before the package's code) on a shard that ran in 1,297 s. The ascent's load relief cannot reach a docking flown by hand. The case of `tests/ascent.test.ts` that ran out of time on the run before passed |
| Heavy and fleet [49916659794](https://github.com/ROYIN001/Orbitlab/actions/runs/49916659794) | `08f6733` | the six fleet files green (the 131 cases in calm air, the 42 reference flights in the crosswind and the shear, the dedicated missions); 33 of the 34 heavy files green; one case red, §6.9 |

The five Monte Carlo sets as that run printed them are the "with the rule" column of §6.7 (b), figure for figure.

Measured here, the rule adds 70 ms to 330 ms to a six-DOF ascent, once, in its first 20 s of flight (Falcon 9 70 ms, Soyuz-2.1b 270 to 310 ms, Saturn V 100 to 330 ms): the scan of up to 90 angles a step while the relief is evaluated below Mach 0.3. It does not account for a unit shard running 30 % or 90 % longer.

### 6.9 One more pin, found by the heavy run and signed

`tests/heavy/explicit-fleet-1.test.ts`, "falconheavy/leo/25 misses its target on IGM after the alignment timeout". W-L had recorded that flight as a named miss (`tests/heavy/explicit-matrix.ts`, `knownMiss`): in orbit, no `evt.targetOrbit`, its last events a burn alignment timeout and `evt.offTargetOrbit`. With the rule the acceptance check reports nothing: in orbit on its target, guidance engaged at T+163 s, 3,102 m/s left. The pin of the miss therefore failed, as it was written to.

The owner signed it on 2026-12-17 ([DECISIONS](../../DECISIONS.md), "The relief ceiling: one more moved pin …"): the named miss is taken out and the case is held to the acceptance check like the file's other 13. Flown here after the change: the PEG and IGM cases of Falcon Heavy both pass. The same answer authorized one more run of the heavy suite, and a second answer extended two time limits (`tests/rendezvous.test.ts`, the TORU case, to 30 s; `tests/ascent.test.ts`, the Electron case, to 60 s).

Main was merged in before that run (#328 to #331: records, plans, a pre-check and one tool of the Orbit side); the D-64 hash did not change with it.

### 6.10 The confirming runs

| Run | Head | Result |
|---|---|---|
| Heavy 49973998309 | `7c36c5c` | stopped at its `plan` job, before any heavy file ran: "Reviewed heavy assertion inventory differs from the verification plan". The re-record of §6.9 had renamed the Falcon Heavy case and left the reviewed inventory of case names, `scripts/audit-heavy/heavy-expected.json`, on its W-L title. The orchestrating session's omission; corrected in `1accfe0` (the one name and the inventory's checksum; 258 cases, no file added or removed), and `node scripts/verification/create-plan.mjs heavy` run here before the push |
| Heavy [49974280237](https://github.com/ROYIN001/Orbitlab/actions/runs/49974280237) | `1accfe0` | green on its first attempt: 34 heavy files, plan, coverage. Dispatched once more under the owner's authorization of one heavy run, no file of the stopped run having started |
| CI [49974284814](https://github.com/ROYIN001/Orbitlab/actions/runs/49974284814) | `1accfe0` | green: plan, typecheck, build and budget, three unit shards, five browser shards, verify |

The fleet files were not flown again: run 49916659794 has them green on `08f6733`, and nothing they reach has changed since (the changes after it are the named miss taken out of `tests/heavy/explicit-matrix.ts`, two unit time limits, the inventory of heavy case names, and records).

What the next change of a heavy case's title should do, learned here: run `node scripts/verification/create-plan.mjs heavy` before the push; the change map's `node-verification` step does not reach it.

## Not checked

- The candidates of §5 on any vehicle but Falcon 9 and the four Soyuz-2.1b draws; the PEG and IGM sets of 40; Soyuz-2.1b's whole set of 30; the heavy and fleet suites.
- Whether flying beyond 15° at low speed is within what the table's coefficients can be trusted for. The forces there are small beside the thrust (0.6 to 8 kPa), and the largest q·α of the 40 draws falls from 261 to 120 kPa·°, but no reference was consulted for the coefficients at 20° to 36°.
- Whether the flights with the relief off stay within their structural and control limits to orbit. They were followed to T+130 s at most.
- Why the 0.16° is carried to about 3° (the size of the loop's gain); only that it is, by the sweep of §2.
- Any vehicle but Falcon 9, and any site but Cape Canaveral. The plumb line's lean across the plane depends on the latitude and the azimuth.
- Draws 13 and 21 with navigation, and the other long kicks (3, 27, 39) with the relief off.
