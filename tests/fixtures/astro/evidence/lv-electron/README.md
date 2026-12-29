# Electron against its webcasts

Evidence for `docs/VALIDATION.md` §3, "Electron against its webcasts" and F7 (2026-12-28). The figures were read from what Rocket Lab's webcasts show on the screen; no picture is kept here.

| File | What |
|---|---|
| `RULE.md` | Which flights, which rows, how they are compared and the bounds: written before the first figure was read, amended twice before the opening, then the result of the one opening. |
| `split.json` | The 34 flights found: 33 with a recording that plays without an account (`dm:` a video on Dailymotion, `ia:` an item on archive.org) and F20, known from a public spreadsheet (`sheet:`), the sha256 of each name, and the half it fell in. |
| `flights.json` | Every reading. `rows`: time after lift-off in s, speed over the ground in km/h, height in km, and the kerosene and the oxygen left in the second stage in per cent, where shown. A name with a `b` is a second recording of that flight. `mission`: the mass and the orbit the app was given. `press_kit_s`: planned times. |
| `rows.csv` | The rows that count, each beside the app's own speed and height at that time: `before` (main `1fdf802`), `now` (the frozen method, point mass) and `now6` (six-DOF), and what ships, mended after the opening: `ship` and `ship6`. |
| `score.py` | `python3 score.py` prints every flight's score and the four means from `rows.csv`. |

The closed half was read into a file of its own before the opening, sha256 `802e962a4bfa3d8e32422f7087f5d614213019c18288938359a432acc46d0389`; `flights.json` holds the same readings without the notes. The half is spent: a further change of Electron's ascent needs new flights to be tried on.
`now6` is the frozen method as well. Its F34 did not reach the orbit; `RULE.md` says what was mended afterwards. The score of the method is `now`; `ship` only says what the app flies today.
