# PEG and IGM's target plane, measured on main of 24 December 2026

Evidence for `docs/development/reports/explicit-plane.md` §11. `[before, after]` in every row unless said: main `ad3bfaa1`, and the same with the plane turning by at most 0.02 deg/s.

| File | What |
|---|---|
| `node-set-217.json` | every accepted `leo` and `gto` case of the fleet on PEG and on IGM, and the designed ascents, with the node set to 100 deg: `[before, with the plane held to the end, after]`. `half`: half the payload |
| `node-set-payloads-210.json` | the 25 % cases of the same at 1.4, 2.4 and 3 times the payload |
| `rates-217.json` | the 217 at five rates, deg/s, against main |
| `laws-102.json` | the first, middle and last accepted case of every fleet vehicle on PEG and on IGM, point mass, calm air, flown to the mission's end |
| `designed-65.json` | the missions of the seven vehicles whose ascents the app designs: the search run on each code, and the flight it chose. `kick` is the pitch-over, deg |
| `designed-sixdof-12.json` | twelve of those flights in six-DOF, in the crosswind |
| `failures-280.json` | fourteen flights with an engine out or a loss of thrust at five times, with the node free and set |
| `law-lost-22.json` | the node set, and the law given stages too short to reach the target from the first time of `lost` to the second, s |
| `*.ts.txt`, `build.mjs.txt` | the programs, kept as they ran, with the paths of the machine they ran on. The rate was flown first as a switch on a copy of main; `angaraa5` was flown again on the committed code, with the same figures |

`swing`: the largest change of `yawDeg` between readings 1 s apart with t_go above 20 s, deg/s, and `at` its time. `dv`: left at the end, m/s. `dInc`, `node`: from the target, deg. `ok`: the fleet's acceptance; `on`: `evt.targetOrbit`.
