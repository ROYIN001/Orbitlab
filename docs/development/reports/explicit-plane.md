# PEG and IGM: the target plane where the plane through the vehicle is ill-defined

> **Taken up again on 24 December 2026** on main `ad3bfaa1`, in a pull request that replaces #327. §1 to §10 are the record of 16 December and are not rewritten. Two things changed in between: #326 let the flight this package began with reach its target by itself, and since #356 and #360 the app flies PEG by default on seven launchers. §11 has the new figures and the rule as it is now: the plane is no longer held, it turns at a limited rate. Where §11 and an earlier section disagree, §11 is right.

The six-DOF Falcon Heavy `leo/25` flight on IGM, pinned as a known miss since W-L (`tests/heavy/explicit-matrix.ts`), missed its target because PEG and IGM aim at a plane that is ill-defined at one point of every minimum-inclination ascent. The laws now hold the plane from the first guidance cycle at which the two planes through the vehicle are within 4° of each other. The rule is the owner's choice of 2026-12-16 among the forms measured here ([DECISIONS](../../DECISIONS.md), "Decided 2026-12-16 (the explicit laws' target plane…)"). The work was run as one package under [HANDOVER-S20](../HANDOVER-S20.md) §4 and §7: the cases by a separate author before the code, an implementer, an independent reviewer, the orchestrating session's own gate.

Every figure below was measured on this session's machine (Node 22, four cores). "Before" is W-L's commit `a7881e96`, the last before the kick was measured about the plumb line (`c0d329f0`); "main" is `1b24507` for §1 to §4 and `f72179e` from §5 on (the flight of §1 was flown again on `f72179e` and ends the same: 0.658 kg, the alignment timeout at T+8,245 s). Candidate rules were flown on scratch trees: main with a switch at the call of `explicit.update` in `src/physics/simulation.ts`.

## 1. What was wrong

The flight: `fleetCaseConfig(referenceCase('falconheavy'))` (Falcon Heavy, `leo`, 15,950 kg, Cape Canaveral) with `dynamics: { model: 'sixDof', wind: 'crosswind', seed: 20260919, explicitGuidance: { law: 'igm' } }`, as `tests/heavy/explicit-matrix.ts` flies it.

PEG and IGM were given, at every update, the plane of the ascent inclination through the vehicle's present position, the nearer of the two such planes to the present orbit's plane (`planeNormalThrough`). Where the latitude equals the inclination the two planes merge: the plane's heading there goes as the square root of the small latitude difference, and the choice between the two flips as the vehicle passes.

`leo` asks for the site's minimum inclination: 28.612° from a pad at 28.40° geocentric, so the plane's northernmost point is 0.21° north of the pad, about 745 km downrange. The flight reaches it at T+316 s, 190 m (0.0017°) south of the plane. The two planes through the vehicle are then 0.65° apart.

| T+, s | Geocentric latitude, ° | The two planes apart, ° | Plane chosen | IGM's out-of-plane command, ° | Body rate out of plane, °/s | Jet duty |
|---|---|---|---|---|---|---|
| 180 | 28.4697 | 5.95 | northbound | +0.56 | 0.00 | 0 |
| 260 | 28.5831 | 2.69 | northbound | +0.66 | −0.01 | 0.08 |
| 300 | 28.6083 | 0.96 | northbound | +1.33 | −0.06 | 0.16 |
| 312 | 28.6102 | 0.67 | northbound | +2.33 | −0.17 | 0.45 |
| 316 | 28.6103 | 0.65 | southbound | +3.69 | +0.49 | 1.00 |
| 318 | 28.6102 | 0.67 | southbound | +0.01 | +1.01 | 1.00 |
| 322 | 28.6099 | 0.73 | southbound | −2.41 | +0.46 | 1.00 |
| 340 | 28.6027 | 1.52 | southbound | −0.68 | −0.05 | 0.07 |
| 380 | 28.5554 | 3.76 | southbound | −0.05 | 0.00 | 0.05 |

The nozzle uses under 8 % of its travel in the swing; the attitude jets take what its lag leaves and are at full duty for six of the eight seconds from T+316 s. Roll plays no part: the roll jets' impulse over the whole second-stage burn is under 500 N·m·s on both commits, against 5,300 N·m·s out of plane between T+300 and T+340 s.

Attitude gas spent from T+240 to T+360 s, of the upper stage's 30 kg:

| Law | Before, kg | Main, kg |
|---|---|---|
| IGM | 1.02 | 4.69 |
| PEG | 0.35 | 5.70 |
| Standard | 0.02 | 2.71 |

The standard law steers into the same plane and swings too; this package does not change it (§8). Falcon 9 on IGM loses 3.1 kg at its own crossing (T+360 to T+420 s) and ends with 9.8 kg.

**Why it did not show before W-L.** Before `c0d329f0` the kick left the vehicle south of east; the guidance then took the mirror plane (inertial heading 93.7° at T+160 s; the plan's is 86.4°), the latitude fell from the pad on, and the flight never met the point. It reached the inclination with RAAN 356.8° where the planned heading gives about 12°.

**The point-mass flights swing as well** (calm air, the readout `record.yawDeg`, largest change between readings 1 s apart; main at `f72179e`): Falcon Heavy 2.08 °/s on IGM and 1.79 °/s on PEG, Falcon 9 1.80 °/s and 1.60 °/s. Of 102 point-mass ascents (§5), 35 have a change above 1 °/s.

## 2. Why the stage then could not point its burns

With 2.84 kg left the stage does fly the slew to its shaping burn, but too slowly. There is no deadband or reserve in `alignmentAllowance`; the limit is `fuelAwareCoastRates` (`src/physics/rigid/pointing.ts`): 80 % of the gas, less what stops the present rotation, must cover the commanded rate twice. A stage already turning at its commanded rate settles where stopping costs 26.7 % of the gas (measured: 0.758 of 2.842 kg; 0.967 of 3.628 kg).

The stage is heavy (2.0 × 10⁶ kg·m² about its transverse axes, with 3,160 m/s of propellant left): stopping 1 °/s costs 13.3 kg by the rule's reckoning. So it may turn at 0.073 °/s with 3.63 kg and at 0.057 °/s with 2.84 kg, and the prograde direction turns at 0.064 °/s: below about 3.2 kg the stage cannot keep up with it.

| | Before | Main |
|---|---|---|
| Gas when the pre-orientation begins (240 s before the burn), kg | 3.63 | 2.84 |
| Angle to turn, ° | 15.9 | 23.1 (7.8 behind prograde already) |
| Rate allowed, °/s | 0.073 | 0.057 |
| Time needed, s | 218 | 405 |
| The burn | on time, 4.6 s, 510 × 500 km | 154 s late, 516 × 489 km |
| The trim burn after it | none | at T+7,644 s, 0.66 kg allows 0.013 °/s: `evt.burnAlignmentTimeout` after 601 s |

A rule that credits the rotation the stage already has (the gas to go from the present rate to the commanded one, and then to stop) was flown: the gas ran out before the shaping burn (500 × 200 km). The jets' real cost is 1.35 times the rule's estimate (1,970 against 2,648 N·m·s/kg in a sustained turn), which is what its caution covers. The rule is not changed.

## 3. Where the 30 kg goes

IGM, kg:

| Phase | Before | Main | With the plane held (§5, "from the takeover") |
|---|---|---|---|
| Separation and ignition, T+217 to T+240 s | 2.2 | 1.7 | 1.6 |
| Second-stage burn to cut-off | 2.5 | 6.1 | 2.7 |
| Turning 8.7° to the attitude of the 3 m/s apoapsis trim | 7.4 | 7.5 | 8.4 |
| Stopping the rate that trim leaves, and back to prograde | 13.4 | 11.5 | 12.8 |
| Coast and shaping burn | 2.6 | 2.5 | 2.5 |
| Left at the end | 1.9 | 0.7 | 2.1 |

About 20 of the 30 kg go on a trim burn of under half a second: the jets give this stage 0.0045 °/s², so the 8.7° turn costs 7.5 kg, and the burn leaves the stage turning at 0.67 °/s (0.10 °/s before it), which the jets need over a minute to stop. More gas is partly spent by the same rule: the standard-law flight arrives at T+3,000 s with 12.4 kg and spends 7.0 kg on the slew that IGM flies for 2.4 kg. The 30 kg is not changed, and the trim burn's cost is not addressed here (§8).

## 4. What was put to the owner first

Five options with these figures ([DECISIONS](../../DECISIONS.md)): hold PEG's and IGM's plane once the law takes over (measured on a scratch tree: the row reaches 501 × 500 km with 2.05 kg left, PEG ends with 3.28 kg against 2.26 kg, all 32 rows of `explicit-fleet-1` and `-2` reach their targets); the same for the standard law as well; make the short trim burn cheaper; raise the 30 kg; leave the known miss. The owner chose the first ("ก").

## 5. The held-out set, and the form of the rule

The orchestrating session's own set, flown before the review: every fleet vehicle's first, middle and last accepted case (`fleetCases()`), point mass, calm air, both laws: 102 ascents, 17 vehicles. For each: the inclination, perigee and apogee at the end of the ascent, the Δv left, the largest |`yawDeg`| and its largest change between readings 1 s apart while t_go is above 20 s.

| | Main `f72179e` | Held from the takeover | Held from 4° | Held from 2° | Held inside 4°, released outside |
|---|---|---|---|---|---|
| Rows with a change above 1 °/s | 35 | 0 | 0 | 1 | 0 |
| Of those 35, rows still above 0.2 °/s (largest) | 35 | 0 (0.15) | 0 (0.08) | 2 (2.36) | 32 (0.91: a step at the release) |
| Rows identical to main in every figure | — | 12 | 56 | 61 | 56 |
| Rows ending more than 0.002° further from the inclination | — | 19, up to 0.022° | 7, up to 0.012° | 8, up to 0.017° | 1 |
| Rows with more than 3 m/s less Δv | — | 19, up to 14.0 m/s | 1, 10.5 m/s | 1, 10.5 m/s | 1, 3.3 m/s |

"Held from the takeover" holds a flight that changes its plane under the law (to the station's orbit or a sun-synchronous one from a low latitude) to a plane fixed at the takeover: on main such a flight ends within 0.0002° of its inclination, held it ends up to 0.022° off (Vega-C `sso/90`) and loses up to 14 m/s (Long March 5 `iss/50` on PEG). All of it is inside the fleet's 0.3° band; none of it is wanted.

"Held from 4°": the plane is the one through the present position until the two planes through it are within 4° of each other, and held from then on. A flight that never comes that near is the flight it was. The seven rows that end further from the inclination are minimum-inclination or station flights that are held near their cut-off: Soyuz-2.1b `iss/50` on IGM 0.0035°, Vulcan `gto/90` 0.0070° (IGM) and 0.0026° (PEG), Ariane 64 `gto/90` on PEG 0.0059°, Long March 5 `leo/25` and `gto/90` on PEG 0.0035° and 0.0045°, and Soyuz-2.1b `gto/90` on PEG 0.0167° (0.0043° on main; that row is short of its orbit on both). The one row that loses Δv, Soyuz-2.1b `iss/50` on PEG (1,628.7 to 1,618.2 m/s), is one whose swing on main is 3.2 °/s at T+668 s.

"Released outside" gives the inclination back but steps the command when it lets go (0.2 to 0.9 °/s on 32 of the 35 rows). "From 2°" leaves Saturn V `leo/90` on PEG swinging (2.36 °/s).

Six-DOF, the row itself (IGM):

| | Main `f72179e` | Held from the takeover | Held from 4° |
|---|---|---|---|
| Gas at cut-off, kg | 22.29 | 25.90 | 25.73 |
| End | `evt.burnAlignmentTimeout`, `evt.offTargetOrbit` 512 × 485 km, 0.66 kg | `evt.targetOrbit` 501 × 500 km, 2.05 kg | `evt.targetOrbit` 501 × 500 km, 2.06 kg |

The owner chose "held from 4°" ("ก2").

## 6. The rule, and the package

**The rule** (`src/physics/explicit-guidance.ts`, class `ExplicitGuidance`):

- `planesApart(r, i) = 2·acos(min(1, |cos i| / cos φ))`, φ the geocentric latitude: the angle between the two planes of inclination `i` through `r`; 0 where the latitude reaches the inclination. `PLANE_HOLD_ANGLE` = 4°.
- `Simulation` gives the law the plane through the present position at every update, as before.
- At a guidance cycle: a held plane is the one the cycle solves in; otherwise the cycle solves in the plane it is given, and if that solution leaves the law engaged (or terminal) and `planesApart` at that position is under 4°, that plane is held from then on. A solution that is not ok releases it. It is not released when the planes part again.
- The readout `yawDeg` is measured from the held plane while one is held.
- A flight that never has a guidance cycle, with the law engaged, at a position where the planes are within 4° returns what main returns, bit for bit.

**The seats** (HANDOVER-S20 §4), one after another on one checkout:

| Seat | Commits | What |
|---|---|---|
| Reference author | `b830cc5`, `63c944b`, `1bda63a` | `tests/explicit-plane.test.ts`; the known-miss branch out of `tests/heavy/explicit-matrix.ts`. Each written before the code of its round, without reading it |
| Implementer | `ad79a50` (round 1, the plane held from the takeover; superseded), `c505435` (the rule above), `c03cd72` (wording) | `src/physics/explicit-guidance.ts`, one paragraph of `docs/PHYSICS.md`. No test touched |
| Reviewer | — | the whole package against the task's text, fifteen breaks of its own on a scratch copy |

**The cases** (`tests/explicit-plane.test.ts`, 43):

- A1 to A3: the angle against hand values, against the two planes `planeNormalThrough` returns at 200 seeded positions (1e-9 rad), and the constant.
- L1 to L9, each on PEG and on IGM, the law alone on vacuum ascents: held inside the angle against changing normals (equal directions at every update); the property; nothing held on a short takeover; released on `short` and on `diverged` and taken again; a takeover straight to `terminal`; the readout from the held plane, and from the present one outside the angle; **nothing held and nothing moved outside the angle** (six directions recorded on `f72179e`); held from the first cycle inside the angle and not before, also between cycles; not released when the planes part again.
- F1 to F4 on Falcon Heavy and Falcon 9 to `leo`, point mass, both laws: the flight does pass the point (largest latitude within 0.02° of the inclination, more than 20 s inside the law's flight); the readout changes by less than 0.2 °/s between readings 1 s apart (main: 1.60 to 2.08 °/s; now 0.011 to 0.046 °/s); it stays under 1.5° (main: 2.40° to 3.24°; now 0.42° to 0.94°); the orbit is reached (inclination within 0.005°, perigee within 3 km, no more than 5 m/s under the standard law's Δv).
- F5: Falcon 9 `iss/50`, both laws, never within 30° of the angle: position, velocity and time at the end of the ascent equal those recorded on `f72179e`.

On main `f72179e` the cases of the swing and of the rule fail; on round 1's code 11 of the 39 then written failed (the angle's three, and L5, L7, L8, F5 on both laws).

**The implementer's deliberate breaks.** Round 1, the solve given the present plane while the property and readout stayed held: 10 of 28 failed. Round 2, the 4° condition dropped: L5, L7, L8, F5 on both laws failed.

**The review** (large tier, read-only on the checkout, breaks on a scratch copy): requirements met; no critical finding. Of its fifteen breaks eleven failed cases; two are not observable (deciding the hold before the same cycle's solve gives the same plane; `<=` for `<` never meets equality); three passed every case and became findings: a release only on `short`, a getter that returns the internal object, a hold only on `engaged`. Findings and what was done:

| | Finding | Done |
|---|---|---|
| Important | the release on `diverged` untested | case L4b (`1bda63a`): reached on both laws with a non-finite acceleration; IGM is released and taken again; PEG is released, and stays `diverged` afterwards (§8) |
| Important | "the hold decided at every update" caught by L8 only by where its trajectory happens to cross 4° | L8 now asserts an update between two cycles inside the angle with nothing held |
| Important | the six-DOF row not confirmed under the rule | flown by the gate (§7) |
| Minor | the property's copy untested; a takeover straight to `terminal` untested | L2 mutates what `plane` returns; case L4c |
| Minor | the comment and the paragraph said "a flight that never comes that near"; the rule's condition is a guidance cycle with the law engaged; retrograde inclinations in `planesApart`'s comment; a long line | `c03cd72`, comments and prose only |

## 7. The orchestrating session's gate

- **The module read line by line** at `c505435`; `git diff c505435 c03cd72 -- src` is comment lines only, so every flight of this section, flown on `c505435`, is the flight of the head.
- **The held-out set on the result** (§5's 102 ascents): no row changes by more than 0.2 °/s where 35 changed by more than 1 °/s (largest now 0.084 °/s); 56 rows identical to main in every figure; the same seven rows end further from the inclination and the same one loses Δv as on the scratch tree. Against the scratch switch of §5 (which decided the hold at every step, not at a cycle) 66 rows are identical in every figure and the rest differ in the last digits shown.
- **Six-DOF, Falcon Heavy `leo/25` in the crosswind, to the end of the mission:**

| | Main `f72179e` | Result |
|---|---|---|
| IGM: gas at cut-off, kg | 22.29 | 25.73 |
| IGM: end | `evt.burnAlignmentTimeout` at T+8,245 s, `evt.offTargetOrbit` 512 × 485 km, 0.66 kg | `evt.targetOrbit` at T+3,252 s, 501 × 500 km, 2.06 kg |
| PEG: gas at cut-off, kg | 16.98 | 22.49 |
| PEG: end | `evt.targetOrbit`, 2.26 kg | `evt.targetOrbit` at T+3,406 s, 501 × 499 km, 3.27 kg |

PEG's two figures on main were flown at `1b24507` (the IGM flight is the same on both commits to the last digit shown).

- **Unit files** that fly or check the explicit laws (11 files, 298 cases) and `npm run typecheck`, the build and the bundle budget: pass (`precache code` 11,297.9 kB under its ceiling of 11,362.0 kB).
- **Not yet at this commit:** the re-review of the fix round; the default suite on CI's result; the heavy and fleet suites (one dispatch, by the owner's word, after the review has passed). They are added here when they are done.

## 8. What this does not change, and what it leaves

- **The standard law** steers into the plane through the present position at every step and swings at the same point (2.7 kg of the Falcon Heavy upper stage's gas; §1). The owner chose the explicit laws only.
- **The trim burn's cost** (§3): about 20 of the 30 kg on a burn of under half a second. With the plane held the Falcon Heavy row ends with 2.06 kg, as thin as before W-L (1.89 kg). Only that changes the margin; it is a package of its own.
- **The budget rule of the coast pointing** (§2) and **the 30 kg**: not changed.
- **Seven of the 102 held-out rows end 0.003° to 0.012° further from their inclination** (§5), inside the fleet's 0.3° band: a plane held near the cut-off leaves the cross-track position where it is. One row loses 10.5 m/s.
- **4°** is the smaller of the two angles flown that removes every swing of the set (2° does not); no angle between or above was flown.
- **PEG after a non-finite solve.** In case L4b a guidance cycle given an infinite acceleration leaves PEG `diverged` at every later cycle, where IGM recovers. Read from main's code and not shown by a run: `Peg.solve` clears `vGo` and `rdHat` on a non-finite solution but not its gravity displacement. It is main's behaviour, on an input no flight gives; not changed here.
- **`flightMath`.** `src/physics/explicit-guidance.ts` uses the host's `Math`, as on main; `guidance.ts` and `simulation.ts` take theirs from `src/astro/base/flight-math.ts`, which a lesson's recheck can rebind. A lesson flown on PEG or IGM is therefore rechecked with the host's functions inside the law. `planesApart` follows its file. A gap that predates this package, for a package of its own.

## 9. The pins that moved

One test's expectation changed: `tests/heavy/explicit-matrix.ts`. No fingerprint, golden or expectation of any other file was edited.

| Pin | Before (main, as W-L recorded it) | After |
|---|---|---|
| `falconheavy/leo/25` on IGM, title | `falconheavy/leo/25 misses its target on IGM after the alignment timeout` | `falconheavy/leo/25 reaches its target on IGM` |
| Its acceptance | `acceptanceFailures` equal to `['no evt.targetOrbit']`, status `orbit`, the last six events ending `evt.burnAlignmentTimeout`, `evt.offTargetOrbit` | `acceptanceFailures` empty, as every other row |
| The flight (this machine) | 512 × 485 km, 0.66 kg of attitude gas | `evt.targetOrbit`, 501 × 500 km, 2.06 kg |

The table is for the owner's signature once the heavy and fleet run is in.

## 10. Not checked

- The dispersed Falcon 9 sets on PEG and IGM (`tests/heavy/monte-carlo-falcon9-{peg,igm}.test.ts`, 40 six-DOF runs each, an inclination band of 0.01°): every run passes the point of §1 and so moves. They are flown in the heavy run.
- The six-DOF flights of the held-out set: it is point mass. The six-DOF evidence is the Falcon Heavy row and the heavy suite's 32 rows.
- Angles other than 2° and 4°; a release rule other than the one measured.
- The local runs used Node 22.23.5; CI's 22.23.3 is the evidence.

## 11. On main of 24 December, and the rule as it is now

**The first reason is gone; the fault is not.** Falcon Heavy `leo/25` on IGM has reached its target since #326, which took its named miss out. So no expectation of `tests/heavy/explicit-matrix.ts` moves here, and §9's table asks for no signature. The swing itself is as it was: 39 of the 102 flights of §5's set turn their command out of the plane by more than 1 °/s.

**It matters more than it did.** On 16 December nobody flew PEG or IGM unless they chose it by hand at the Engineer level. Since then Launch designs an ascent for H-IIA, H3, PSLV-XL, Vega-C, Ariane 64, Electron and Falcon 9, and a designed ascent flies PEG.

**Holding is given up.** Two reviews on this main found what it costs when the user has set the orbit's node, which the measurement of §5 had not looked at (it read the inclination and the Δv).

- *Held and released on a failed cycle* (§6's rule). Ariane 64 leaves Kourou at 5.3°, where the two planes are close for most of the ascent and a small change of the plane is a large change of its node. PEG fails single cycles there, on main as well. The plane was dropped and taken anew up to seventeen times in a flight, and the node ended 1.9° to 2.1° from the one set; 1.5° is on target.
- *Held to the end.* Angara-A5's latitude from Plesetsk stops just short of the inclination, so the planes never come closer than about 3.6°. The one taken just before is the wrong one of the two: five flights on PEG and IGM by hand end 1.6° to 2.1° from the node, on target on main.

Asked which form to use after the first, the owner answered "ทำให้ไม่พลาดเป้าเลยได้มั้ย" (can it be made never to miss).

**The rule now: the target plane turns no faster than 0.025 °/s.** The law is given a plane that turns toward the plane through the vehicle's position at `PLANE_TURN_RATE` at most, whether or not it finds a solution. Where that plane turns more slowly it is the plane, to the bit. Where it jumps the command follows over minutes instead of a second. There is no angle to choose, nothing to take or drop.

| On target, or as said | Main | Held to the end | At most 0.025 °/s |
|---|---|---|---|
| 217 flights with the node set | 186 | 181 | 186, none lost |
| of them, the 31 the app designs | 31 | 31 | 31, the node within 1.02° |
| 210 more, at 1.4, 2.4 and 3 times the lightest payload | 164 | not flown | 165, none lost |
| 65 designed missions | 65 | 65 | 65 |
| 102 flights on PEG and IGM by hand (§5's set) | 99 | 99 | 99 |
| 280 flights with an engine out or a loss of thrust: in orbit, on target | 42, 29 | 42, 29 | 42, 29, the same flights |
| 22 flights whose law is made to fail for 115 to 200 s near the point | 22 | Angara-A5 misses | 22 |
| 824 flights of the review, chosen to break the rule | 674 | not flown | 675: six lost, seven gained |
| of them, 342 on a pitch-over the app designed | 320 | not flown | 320, none lost |
| A change above 1 °/s, in the 217, the 102 and the 65 | 88, 39, 2 | 0, 0, 0 | 5, 3, 0 |

- **It is not "never".** The six lost are one vehicle from one site on a law chosen by hand: Soyuz-2.1b from Plesetsk to `leo` at 65° to 67°, a few degrees above the site's lowest inclination (five flights, one of them at two nodes). The node ends 1.6° to 2.0° from the one set, where main ends 0.1° to 1.35° from it. At 63.5° and 64° the same vehicle misses on main, by 1.8° to 3.7°, and meets its target now. No flight on an ascent the app designed was lost in any set.
- **The rate.** 0.1, 0.05, 0.03, 0.025, 0.02 and 0.01 °/s were flown over the 217; none loses a flight, and a lower rate leaves less swing (above 0.3 °/s: 104, 77, 41, 27, 19 and 6 flights, 106 on main). The floor is set by ascents that turn into their plane late. H3 to `sso` leaves due east, and the plane through its position turns at 0.021 to 0.022 °/s with the two planes over 160° apart. At 0.02, first chosen here, the limit acted there, and one ascent designed on main missed its target (the third look of the review; F7 flies it). At 0.025 the H3 flights are main's to the last figure.
- **The node moves** against main. In the 217 by up to 0.86° (Angara-A5 `gto/90` on IGM, −0.37° to +0.49°), and by up to 0.33° on the designed ascents; in the review's flights by up to 0.97° on a designed ascent (Electron `leo/25` at 1.25 times its payload, −0.84° to +0.13°) and by 2.91° on Soyuz-2.1b from Plesetsk at 63.5°, one of the flights gained. The flight does not end in the plane main would have ended in. On every designed ascent that reached its target on main it is still within the 1.5°.
- **What it does less well than holding.** A few flights on PEG or IGM by hand still swing by more than 1 °/s: Soyuz-2.1b (up to 4.2 °/s in the 217, 8.0 on main) and Vostok. In the 210, seven do, 96 on main, the largest 6.1 °/s for 10.6. In the flights of F3 the out-of-plane angle reaches 2.0° to 2.8° where the held plane kept it under 1.5°.
- **The other flights that miss, miss on main too.** Of the 31 in the 217, 22 are Soyuz-2.1a, Long March 2D, Sputnik and Vostok to `leo`, which reach an orbit with the right node but not the mission's; nine are laws chosen by hand on the vehicle's own pitch-over (Ariane 64, Electron, Soyuz-2.1b, Vulcan). With the node free, three of the 102: Ariane 64 `gto/90`, and Soyuz-2.1b `iss/50` and `gto/90`, on PEG. The app's own design brings those of Ariane 64 and Electron to their targets.
- **The search** chooses the same pitch-over in 64 of the 65 missions; Electron `leo/50` gets 30° for 33°. 53 of the 65 flights and 59 of the 102 are the same to the last figure.
- **Δv left.** Of the 65 the worst is −0.1 m/s, of the 102 −0.2 m/s, of the 217 −3.8 m/s.
- **Inclination.** Further from the target by more than 0.002°: Electron `leo/50` as designed (0.023° for 0.008°, with its new pitch-over), the same flight with an engine out (0.038° for 0.019°), and Atlas V `leo/50` on PEG by hand (0.007° for 0.002°). The review's flights have three more, the largest Electron `leo/50` at 1.1 times its payload (0.039° for 0.014°).
- **Six-DOF.** Twelve designed ascents in the crosswind: ten on target on both codes. Falcon 9 and Electron to `leo` go from 0.42 to 0.67 °/s down to 0.15 to 0.27. H3 `sso/50` and `sso/90` miss on both. That was put down to main here, and wrongly: these flights took an ascent designed in the point mass (§13).

**The cases** (`tests/explicit-plane.test.ts`, 37). T1 and L1 to L6 are the turning, the readout, the copies, a law that fails and comes back, and the directions recorded on `f72179e`. L1 updates at uneven steps, because the review showed that a turn which ignored the time elapsed passed the even ones. F6 is Ariane 64 to a set node on two pitch-overs and Angara-A5 on three, each on target and under 1 °/s. F7 is the H3 flight above. The cases of the held plane went with the rule they described. Two bounds of the flights F2 and F3 are wider than §7's, because the rule is another one: 0.5 °/s for 0.2, and 3° for 1.5°. The second was set after seeing the first run and is a sanity check, no evidence for the rule: three of its four flights pass without it. F5's flight was recorded again on main, before the change, because #356 moved Falcon 9's vehicle data.

**What the heavy and fleet suites do not cover.** Neither flies a designed ascent or a set node. For those the evidence is this section and the default suite.

The rows are in `tests/fixtures/astro/evidence/explicit-plane/`.

## 12. The heavy run, and main after #367

**The one heavy and fleet run failed on one flight** ([51694913264](https://github.com/ROYIN001/Orbitlab/actions/runs/51694913264), on `6ebf91fd`): Falcon Heavy `leo/25` on IGM in six-DOF, the flight this package began with. The other 42 files passed. It should have been flown before the run was spent, and was not. The plane was not the cause: the nose swung less (0.3 °/s for 2.5) and more attitude gas was left after the ascent (22.1 kg for 21.7). The coasts then used nearly all of it, on both codes, and the last burn could not be pointed. At seven payloads from 96 to 104 % main reached its target at two and this branch at four.

**#367 mended that**, with the work of #364 on the burns after the ascent. It also wrote PEG and the ascents anew, so the sets of §11 were flown again: main `84db95c0` against the same with this rule. The rates of §11 were not.

**What the rule is worth is less than §11 says.** The swings of this report are of the law's command. Before #367 the nose was sent after it; since then the ascent turns the nose by 1 °/s at most (`ASCENT_COMMAND_RATE`), whatever the law asks. In the 102 flights the nose's own fastest turn is lower with the rule in 17 and higher in none, and the time it spends at the limit falls from 904 s to 789 s in all. Falcon Heavy `leo/25` on PEG goes from 1.0 to 0.37 °/s, Angara-A5 `gto/50` on PEG from 1.0 to 0.23, Electron `leo/25` as designed from 0.75 to 0.37 (the look at this merge measured them).

| On target, or as said | Main after #367 | With the rule |
|---|---|---|
| Falcon Heavy `leo/25`, six-DOF, IGM and PEG | both, 18.2 and 8.7 kg of gas left | both, 18.5 and 9.1 kg |
| 233 flights with the node set (35 designed by the app) | 210 (35) | 210 (35), none lost |
| 210 more at other payloads | 176 | 176, the same flights |
| 22 flights whose law is made to fail | 22 | 22 |
| 71 designed missions | 71 | 71 |
| 102 flights on PEG and IGM by hand | 102 | 102 |
| 280 flights with a failure: in orbit, on target | 50, 38 | 50, 38, the same flights |
| 824 flights of the review | 705 | 708: four lost, seven gained |
| of them, 342 on a pitch-over the app designed | 342 | 342 |
| 12 designed ascents in six-DOF, in the crosswind | 9 | 9 |
| The law's command changes by more than 1 °/s, in the 233, the 210, the 824, the 102 and the 71 | 107, 102, 127, 41, 6 | 9, 10, 26, 6, 0 |
| The nose reaches its 1 °/s, in the 102 | 89 | 72 |

- **Lost:** Soyuz-2.1b from Plesetsk again, on a law chosen by hand, at 65° (three flights) and 67.1° (one): the node ends 1.5° to 2.1° from the one set. The seven gained are the same vehicle, at 63.5° and 64°, and from Vostochny at 45° and 52°.
- **The swings left** are Soyuz-2.1b, Proton-M, Vostok, Atlas V and Long March 5 on a law chosen by hand. In a few the rule makes the command's swing worse: Soyuz-2.1b `gto/90` on PEG to a set node, 12.8 °/s for 6.3, and four of the review's, the largest from Vostochny at 55°, 4.9 for 1.1. PEG hunts there on both codes: with the first flight's payload, node or cycle changed, the rule's swing is the smaller in all five flights the look at this merge made. Proton-M is left with less Δv on PEG: 33.5 m/s at `gto/50` and 27.7 at `gto/25` with 2.4 times the payload.
- **The search** chooses the same pitch-over in 70 of the 71 missions. Electron `iss/90` gets 16.2° for 33°, is on target, and has 967 m/s left for 1,112. On either pitch-over the two codes agree in point mass. One trial of the search, at 24°, does not settle on either code and ends at another reserve on each, which sends the search to the other side; with the node set to 60° it is main that picks 16.2° and the rule 33°. In six-DOF the law's command swings on the 16.2° ascent by 6.0 °/s on main and 4.6 with the rule, and on the 33° one by 0.03 on both. It is the search that is fragile there, and that is left for later work.
- **H3 to `sso`** in six-DOF ends off target here on both codes, at all three payloads, by its node. The app does not fly these: §13.
- **Pins.** PEG's directions in L5 and L6 and both states of F5 are recorded again on `84db95c0` without the rule. With it they are the same to the last bit.

The rows are in `tests/fixtures/astro/evidence/explicit-plane/after-367/`.

## 13. H3 to `sso` in six-DOF: the check was wrong, not the app

§11 and §12 say that H3's designed ascents to `sso` miss in six-DOF. The height and the inclination were right and the node was 2.1° to 2.8° off, where 1.5° is on target. H3 leaves on 90.8° and turns into its plane late, and later in six-DOF than in the point mass. The flights of those sections took the ascent that the search finds for a **point-mass** mission and flew it in six-DOF.

The app never does that. The search is given the mission's own model and sets the pitch-over for it (`asRigid`, `src/physics/ascent-design.ts`), and a change of the model clears a design that is there (`SetupPanel.changed`). Searched for a six-DOF mission and flown as one, on main `8a544110`, all fourteen flights are on target:

| Mission | Payload | Wind | Orbit, km | Node | Δv left, m/s |
|---|---|---|---|---|---|
| H-IIA `sso/25` | 1 | crosswind | 600 × 608.6 | 0.21° | 3208 |
| H-IIA `sso/50` | 1 | crosswind | 600 × 608.9 | 0.21° | 2398 |
| H-IIA `sso/90` | 1 | crosswind | 600 × 609 | 0.18° | 1386 |
| H3 `sso/25` | 0.5 | crosswind | 600 × 609.3 | 1.23° | 3647 |
| H3 `sso/25` | 1 | calm | 600 × 609.4 | 1.09° | 3196 |
| H3 `sso/25` | 1 | crosswind | 600 × 609.2 | 1.12° | 3179 |
| H3 `sso/50` | 0.8 | crosswind | 600 × 609.3 | 1.15° | 2697 |
| H3 `sso/50` | 1 | calm | 600 × 609.5 | 1.13° | 2402 |
| H3 `sso/50` | 1 | crosswind | 600 × 609.4 | 1.14° | 2398 |
| H3 `sso/50` | 1.3 | crosswind | 600 × 609.1 | 1.06° | 1976 |
| H3 `sso/90` | 0.9 | crosswind | 600 × 609.6 | 1.11° | 1557 |
| H3 `sso/90` | 1 | calm | 600 × 609.3 | 1.11° | 1338 |
| H3 `sso/90` | 1 | crosswind | 600 × 609.5 | 1.10° | 1349 |
| H3 `sso/90` | 1.03 | crosswind | 600 × 609.3 | 1.02° | 1297 |

The number after `sso` is the fleet's payload case, in per cent, and the payload column multiplies it. What is left is margin: H3's node is 1.0° to 1.2° off in every one, and H-IIA's 0.2°, because the angle the launch time allows for (`nodeShiftDeg`) is measured in the point mass and kept for the six-DOF flight. Measured on the six-DOF ascent it would be near none. That is not done: no mission flown needs it.

The other rows of "designed ascents in six-DOF" in §11 and §12 were made the same way. They compare two codes on one ascent, which they still do; they do not say what the app reaches.

## Appendix: the scratch switches the forms were flown with

Not committed. Applied at the call of `explicit.update` in `src/physics/simulation.ts` on `f72179e`, with a field `protoPlane: Vec3 | null`.

Held from the takeover:

```ts
const iy = this.protoPlane ?? planeNormalThrough(normalize(known.r), this.plan.ascentInclination, normalize(cross(known.r, known.v)));
const steer = explicit.update({ /* as on main */ iy });
this.protoPlane = explicit.engaged ? iy : null;
```

Held from an angle (4° or 2°), and, with the second line's `|| apart >= 4 * DEG`, released outside it:

```ts
const through = planeNormalThrough(normalize(known.r), this.plan.ascentInclination, normalize(cross(known.r, known.v)));
const sCond = Math.min(1, Math.abs(Math.cos(this.plan.ascentInclination) / Math.max(1e-9, Math.hypot(known.r.x, known.r.y) / norm(known.r))));
const apart = 2 * Math.acos(sCond);
if (explicit.engaged && !this.protoPlane && apart < 4 * DEG) this.protoPlane = through;
if (!explicit.engaged /* || apart >= 4 * DEG */) this.protoPlane = null;
const iy = this.protoPlane ?? through;
```

The budget rule of §2's last paragraph, in `fuelAwareCoastRates`: the largest factor `k` in [0, 1] with `Σ|(I(k·ω_cmd − ω))ᵢ|/ηᵢ + Σ|(I·k·ω_cmd)ᵢ|/ηᵢ ≤ (1 − reserve)·gas`.
