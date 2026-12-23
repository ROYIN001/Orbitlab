# Drag fitted to an object's own element sets: the pre-check of 2026-12-22

For §11 of `docs/development/plan/S20-3B-OE9.md`. Scratch code of the OE-9 session, kept as it ran (`.ts.txt`: TypeScript bundled with rolldown against the app's own modules at PR 348's head; paths are that session's). It is evidence, not code to build from: the brief's text decides.

The element sets are not here. They come from J. McDowell's archive through the reference author's `make_drag_history.py` (40 development objects, sha256 `a7716f41…c35a`); the other 40 have not been opened by this session.

| File | What it does | Output |
|---|---|---|
| `fit.ts.txt` | the integral along the sets and Huber's fit | used by the others |
| `b.ts.txt` | ten of the agencies' objects against `ballisticFromSets`; histories made at a known B | `raw/b.txt` |
| `dev.ts.txt` | the development half: B by one set, by 30 to 365 days, the B that lands on the day (bisection), the days predicted; the Sun as measured | `raw/dev.jsonl`, `stat.py` to `raw/stat.txt` |
| `var.ts.txt`, `var.py` | Huber, Theil and the ratio of the ends, over 180, 270 and 365 days | `raw/var.txt` |
| `ref.py` | the fall, the scatter, the two halves of the window and the error, object by object | `raw/ref.txt` |
| `thin.ts.txt`, `thin.py` | the same history with a set every 30, 60, 120 and 360 days | `raw/thin.txt` |
| `bad.py` | one set in eight moved by 1 km | `raw/bad.txt` |
| `sun.ts.txt`, `sunstat.py` | the days predicted with the Sun as it could be forecast on that day, and the windows tried | `raw/sun.jsonl`, `raw/sunstat.txt` |
| `v2.ts.txt`, `dev2.ts.txt`, `dev2.py` | the fit and the refusals as the brief has them after the fresh reader, steps of 0.7 day: histories with moved sets and with burns | `raw/dev2.txt` |
| `cmp21.py` | `dev.ts.txt` run again with NRLMSIS 2.1 (a trial translation that is not in the repository) beside NRLMSISE-00 | `raw/dev21.jsonl`, `raw/cmp21.txt` |
| `chk.ts.txt` | the built engine after the reviewer's finding (2026-12-23), the refusals by parts: burns and moved sets in the development histories; made histories with scatter, a set every 10 days, daily and three a day, with burns and wrong sets. It replaces what `raw/dev2.txt` says of the refusals | `raw/burn.txt`, `raw/dense.txt` |

In `raw/dev.jsonl`: `B.h365` is Huber's over 365 days, `B.e365` the ratio of the ends, `B.decay` one set's; `T.full` the B that lands on the day with the Sun, the Moon and J3 and J4, `T.drag` with J2 and drag alone; `P` is predicted / true − 1.
