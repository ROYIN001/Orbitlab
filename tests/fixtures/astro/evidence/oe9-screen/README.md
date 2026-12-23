# The re-entry panel's fit to a history against §11's (2026-12-23)

For §12 of `docs/development/plan/S20-3B-OE9.md`. Scratch code of the OE-9 session, kept as it ran (`.ts.txt`: TypeScript bundled with rolldown against the app's own modules; the paths are the container's).

| File | What it does |
|---|---|
| `agencies.ts.txt`, `agencies.jsonl` | VALIDATION M03's objects of near-circular orbits (91 of 100), 30, 10 and 5 days before the re-entry, two sets each. `a`: B by `ballisticFromSets`; `b`: B by `dragOfHistory`, or null with `why`; `ea`, `eb`: the error of the time left, predicted over true less 1 |
| `history.ts.txt`, `history.jsonl` | the development half of §11, a year and 180 days before; `ta`, `tb` the time of each fit, ms |

Inside the panel's ±20 % means that the true time left lies within 0.8 to 1.2 of the predicted one, as M03 counts: an error from -17 % to +25 %.
