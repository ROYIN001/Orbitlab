# Why the six-DOF kick's angle recovers more slowly since W-L's group (e)

Asked by the owner on 2026-12-16 after the kick's exit merged (#325; [kick-handover.md](kick-handover.md), §10, first item). Nothing in the app is changed by this record. Every flight here is trial 11 of the Falcon 9 navigation Monte Carlo set unless a line says otherwise (seed 1, draw 11, PEG, tactical-grade navigation, six-DOF, crosswind), flown as `tests/heavy/monte-carlo-matrix.ts` builds it, on this session's machine (Node 22.23.5). The switches were scratch edits of a worktree, not committed.

## The answer

**One part of group (e) does it: the vertical rise flown along the plumb line instead of the radius.** At Cape Canaveral the plumb line stands 0.16° north of the radius, which for an eastward launch is 0.16° across the flight plane. In trial 11 the wind blows from the north, so that lean is upwind.

**The lean is small; the flight amplifies it.** In the six-DOF, above a dynamic pressure of 500 Pa the attitude command is held within the angle of attack that 35 % of the gimbal authority can trim (`RigidRuntime.ascentAngleLimit`, `limitAscentCommand`; `src/physics/simulation.ts`, the load relief before `runtime.step`). In trial 11's wind (12.1 m/s along the azimuth, 7.3 m/s from the north) the air-relative velocity is 22° off the vertical at T+8 s, and the limit turns the nose 5.7° into the relative wind before the kick has begun. The thrust then pushes the vehicle upwind, the lean of the air velocity follows, and the limit follows the air velocity: the ground velocity is 8.6° back-range and 7.6° across when the kick's 8 s are up, in a tail wind. The 0.16° of the rise is carried through that loop to about 3° of the velocity's direction at T+46 s, in each of the two axes.

Trial 11 sat at the edge of this before (e). So (e) did not add a mechanism of its own: it moved a flight that already took 85 s over its kick across the line.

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

## 5. What this means for a correction

Nothing is proposed for implementation here; a change to any of these moves flights and is the owner's.

- **The rise on the plumb line is not a defect.** The stack stands on the plumb line and rises along it; that is the owner's decision 2.ก of W-L. Putting the rise back on the radius would bring trial 11's kick back to about T+96 s and would be the wrong physics for every six-DOF flight.
- **The named miss of the navigation set stands** while the amplifier is as it is: run 11 is a draw at the edge, where a quarter of the lean, 0.04°, is enough to take its kick from its own end test to the hand-over (§2).
- **The thing to study, if anything is, is the load relief at low speed in a wind above about 11 m/s.** It starts at 500 Pa, near T+8 s at about 39 m/s on Falcon 9, and turns the nose into the relative wind before the vehicle has the speed to make that angle small. It would touch the four losses and the three off-plane runs as well as run 11. No candidate was designed or flown here.

## Not checked

- Whether the flights with the relief off stay within their structural and control limits to orbit. They were followed to T+130 s at most.
- Why the 0.16° is carried to about 3° (the size of the loop's gain); only that it is, by the sweep of §2.
- Any vehicle but Falcon 9, and any site but Cape Canaveral. The plumb line's lean across the plane depends on the latitude and the azimuth.
- Draws 13 and 21 with navigation, and the other long kicks (3, 27, 39) with the relief off.
