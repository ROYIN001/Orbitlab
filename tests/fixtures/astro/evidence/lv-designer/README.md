# S20-LV: how the designed ascent was tried

Evidence for `docs/development/plan/S20-LV.md` §3 and LV-3a. Scripts are kept as they ran, with the paths of the machine they ran on. An error is the mean relative difference from the published points up to the cut-off.

| File | What |
|---|---|
| `development.json` | The 13 published ascents used for development, with a source per flight. The 11 closed flights are not here and their figures were not seen. |
| `app-patch.diff.txt`, `ext.ts.txt`, `auto.ts.txt` | The first prototype: a patched copy of the app. |
| `first-look-13.txt` | The first prototype on the 13 flights, unseen until then, the method as it stood. |
| `new3.ts.txt`, `second-run.txt` | The second version, tuned on these 13, with sourced data for H3 and the solids' taper at 1.2 (`DATA=1 PF=1.2`). |
| `module.ts.txt`, `module-run.txt` | LV-3a's own code (`src/physics/ascent-design.ts`) on the same flights and data. |

In a run's lines: `app` is today's guidance, `direct` or `low` the insertion chosen, `k` the pitch-over in degrees, `c` the coast before the last stage, `n` the ascents flown, `h` and `v` the errors in height and speed, then each published height and the flight's own, km.
