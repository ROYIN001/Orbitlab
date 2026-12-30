# Electron against its webcasts

Evidence for `docs/VALIDATION.md` §3, "Electron against its webcasts" and F7 (2026-12-28 to 30). The figures were read from what Rocket Lab's webcasts show on the screen; no picture is kept here.

| File | What |
|---|---|
| `RULE.md` | Which flights, which rows, how they are compared and the bounds: written before the first figure was read, amended twice before the opening, then the result of the one opening. |
| `split.json` | The 34 flights found: 33 with a recording that plays without an account (`dm:` a video on Dailymotion, `ia:` an item on archive.org) and F20, known from a public spreadsheet (`sheet:`), the sha256 of each name, and the half it fell in. |
| `flights.json` | Every reading. `rows`: time after lift-off in s, speed over the ground in km/h, height in km, and the kerosene and the oxygen left in the second stage in per cent, where shown. A name with a `b` is a second recording of that flight. `mission`: the mass and the orbit the app was given. `press_kit_s`: planned times. |
| `rows.csv` | The rows that count, each beside the app's own speed and height at that time: `before` (main `1fdf802`), `now` (the frozen method, point mass) and `now6` (six-DOF), and the branch as it was mended after the opening, never merged: `ship` and `ship6`. |
| `score.py` | `python3 score.py` prints every flight's score and the means from `rows.csv`; `python3 score.py rows-2.csv` those of the second set. |

The second set (2026-12-29 and 30), after the first exam was missed by 0.9 of a point in speed:

| File | What |
|---|---|
| `RULE-2.md` | Which flights, the split, the bounds and every amendment, with the sha256 of all that was fixed before the one opening, then its result: height and speed inside their bounds, one of 38 cut-off times outside its own. |
| `split-2.json` | The 48 flights found, and the half each fell in: open, exam or a reserve that was not read. |
| `flights-2.json` | Every reading of the 10 open flights and the 20 of the exam, in the form of `flights.json`, without the readers' notes; the sealed file of the exam had them, and its sha256 is in `RULE-2.md`. |
| `missions-2.json` | The mass and the orbit the app was given for each, with the source of the mass. |
| `rows-2.csv` | The rows that count of 50 flights: `first set` (the 20 graded flights above), `open` and `exam`. `before`, `now` and `now6` as above, `now` being the method frozen for the second exam (c881b6cc). The first set's flights are here on that method: they helped to shape it. |
| `score2.py`, `score2-first.py` | The scorer of the exam, and the version frozen before the opening. That one stopped on the name of a field before it printed a figure; the only difference is that the other knows the name (`RULE-2.md`, point 28). They read the model's whole flights, which are too large to keep here. |

The closed half was read into a file of its own before the opening, sha256 `802e962a4bfa3d8e32422f7087f5d614213019c18288938359a432acc46d0389`; `flights.json` holds the same readings without the notes. The half is spent: a further change of Electron's ascent needs new flights to be tried on.
`now6` is the frozen method as well. Its F34 did not reach the orbit; `RULE.md` says what was mended afterwards. The score of the method is `now`; `ship` only says what the branch flew when the owner sent it back.
