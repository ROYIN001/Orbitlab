## CHANGELOG

- Records: why the six-DOF kick's angle recovers more slowly since W-L's group (e), `docs/development/reports/kick-recovery-cause.md`: the vertical rise on the plumb line, 0.16° upwind in trial 11, carried by the six-DOF load relief; the same relief accounts for the Falcon 9 sets' long kicks, losses and off-plane runs by their wind. Its limit in those seconds is the aerodynamic table's 15° confidence ceiling, not a load; a candidate that lifts the ceiling below Mach 0.3 was flown on a scratch tree (40 of 40 dispersed draws on target) and is not implemented. Nothing in the app changes.

## PROGRESS

| The cause of the kick's slower recovery since W-L's group (e) | Merged, waiting for publish (records only; no file under `src`) | Trial 11 flown on W-L's commits before and at (e) with each part of (e) put back in turn, then on main with the rise's lean swept and the load relief switched off as a diagnostic; the 40 draws of seed 1 set against their wind. Candidates for the load relief's ceiling at low speed flown on a scratch tree: trial 11, the 40 draws under the standard law, the navigation set's 20, four draws of Soyuz-2.1b, the nominal fleet's first 45 s and the default unit suite once. Nothing implemented | [kick-recovery-cause.md](reports/kick-recovery-cause.md) |
