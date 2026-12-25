# PEG and IGM's target plane, measured on main of 24 December 2026

Evidence for `docs/development/reports/explicit-plane.md` §11. `[before, after]` in every row unless said: main `ad3bfaa1`, and the same with the plane turning by at most 0.025 deg/s, on the committed code.

| File | What |
|---|---|
| `node-set-217.json` | every accepted `leo` and `gto` case of the fleet on PEG and on IGM, and the designed ascents, with the node set to 100 deg: `[before, with the plane held to the end, after]`. `half`: half the payload |
| `node-set-payloads-210.json` | the 25 % cases of the same at 1.4, 2.4 and 3 times the payload |
| `rates-217.json` | the 217 at six rates, deg/s, against main (all but 0.025 on a copy of main with a switch) |
| `laws-102.json` | the first, middle and last accepted case of every fleet vehicle on PEG and on IGM, point mass, calm air, flown to the mission's end |
| `designed-65.json` | the missions of the seven vehicles whose ascents the app designs: the search run on each code, and the flight it chose. `kick` is the pitch-over, deg |
| `designed-sixdof-12.json` | twelve of those flights in six-DOF, in the crosswind |
| `failures-280.json` | fourteen flights with an engine out or a loss of thrust at five times, with the node free and set |
| `law-lost-22.json` | the node set, and the law given stages too short to reach the target from the first time of `lost` to the second, s |
| `review-824.json` | the flights the review chose, `set` by its own letters: other nodes, inclinations, payloads, sites and dates (`mf` the payload's factor, `design` a pitch-over of `designed-65`). Its other eight name a case the fleet does not have, and are not flights |
| `*.ts.txt`, `build.mjs.txt` | the programs, kept as they ran, with the paths of the machine they ran on |

`swing`: the largest change of `yawDeg` between readings 1 s apart with t_go above 20 s, deg/s, and `at` its time. `dv`: left at the end, m/s. `dInc`, `node`: from the target, deg. `ok`: the fleet's acceptance; `on`: `evt.targetOrbit`.

`after-367/` holds the same sets flown again for §12: main `84db95c0`, and the same with the rule. `designed-71` and `node-set-233` have grown with the cases main now accepts; `falconheavy-sixdof-2` is the flight the heavy run failed on, with the attitude gas left, kg. `nose-102` is `laws-102` measured by the look at the merge: `nose` is the fastest turn of the commanded nose, deg/s, and `sat` the seconds it spends at its limit of 1 deg/s. The rates were not flown again.
