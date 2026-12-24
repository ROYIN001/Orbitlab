# PEG and IGM's held plane, measured on main of 24 December 2026

Evidence for `docs/development/reports/explicit-plane.md` §11. `[before, after]` in every row: main `ad3bfaa1`, and the same with the plane held to the end of the ascent.

| File | What |
|---|---|
| `laws-102.json` | the first, middle and last accepted case of every fleet vehicle on PEG and on IGM, point mass, calm air, flown to the mission's end |
| `designed-65.json` | the missions of the seven vehicles whose ascents the app designs: the search run on each code, and the flight it chose. `kick` is the pitch-over, deg |
| `designed-sixdof-8.json` | eight of those flights in six-DOF, in the crosswind |
| `node-set-51.json` | flights to low and transfer orbits whose node is set to 100 deg: `[before, with the plane released on a failed cycle, held to the end]`. `designed` or `peg` (the vehicle's own pitch-over, PEG by hand) |
| `failures-280.json` | fourteen flights with an engine out or a loss of thrust at five times, with the node free and set |
| `*.ts.txt`, `build.mjs.txt` | the programs, kept as they ran, with the paths of the machine they ran on |

`swing`: the largest change of `yawDeg` between readings 1 s apart with t_go above 20 s, deg/s, and `at` its time. `dv`: left at the end, m/s. `dInc`, `node`: from the target, deg. `ok`: the fleet's acceptance; `on`: `evt.targetOrbit`.
