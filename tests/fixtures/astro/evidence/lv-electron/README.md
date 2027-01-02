# Electron against its webcasts

Evidence for `docs/VALIDATION.md` §3, "Electron against its webcasts" and F7 (2026-12-28 to 2027-01-01). The figures were read from what Rocket Lab's webcasts show on the screen; no picture is kept here.

| File | What |
|---|---|
| `RULE.md` | Which flights, which rows, how they are compared and the bounds: written before the first figure was read, amended twice before the opening, then the result of the one opening. |
| `split.json` | The 34 flights found: 33 with a recording that plays without an account (`dm:` a video on Dailymotion, `ia:` an item on archive.org) and F20, known from a public spreadsheet (`sheet:`), the sha256 of each name, and the half it fell in. |
| `flights.json` | Every reading. `rows`: time after lift-off in s, speed over the ground in km/h, height in km, and the kerosene and the oxygen left in the second stage in per cent, where shown. A name with a `b` is a second recording of that flight. `mission`: the mass and the orbit the app was given. `press_kit_s`: planned times. |
| `rows.csv` | The rows that count, each beside the app's own speed and height at that time: `before` (main `1fdf802`), `now` (the frozen method, point mass) and `now6` (six-DOF), and the branch as it was mended after the opening, never merged: `ship` and `ship6`. |
| `score.py` | `python3 score.py` prints every flight's score and the means from `rows.csv`; `python3 score.py rows-2.csv` those of the second set, `python3 score.py rows-3.csv` those of the third. |

The second set (2026-12-29 and 30), after the first exam was missed by 0.9 of a point in speed:

| File | What |
|---|---|
| `RULE-2.md` | Which flights, the split, the bounds and every amendment, with the sha256 of all that was fixed before the one opening, then its result: height and speed inside their bounds, one of 38 cut-off times outside its own; and what readers of the branch found afterwards. |
| `split-2.json` | The 40 flights of the main list and the half each fell in: open, exam or a reserve that was not read (the other eight of the 48 found: `RULE-2.md`, point 3; the reserve's own exam: `RULE-3.md`). `recording` is the first copy found; the one that was read is in `flights-2.json`. |
| `flights-2.json` | Every reading of the 10 open flights and the 20 of the exam. `rows`: time in s, speed in km/h, height in km, the number of the still, then the kerosene and the oxygen left in per cent where shown. The time is the still's number less 1 and less `offset_s`, to 0.3 s (F22's stills start at second 1720.5 of its recording). `still_shift_s` is still to be added to the times. `still_lag_s` is in them already on the open flights, and still to be added on F31, F66, F79, F98 and F101 (`RULE-2.md`, point 34). Left out: the readers' notes, and the fields that only describe the picture; the sha256 of the sealed file, which has them, is in `RULE-2.md`. |
| `missions-2.json` | The mass and the orbit the app was given for each, with the source of the mass. "Local copy r2/…" in it is a path on the machine that made it; the file is kept as its sha256 was posted. |
| `rows-2.csv` | The rows that count of 50 flights: `first set` (the 20 graded flights above), `open` and `exam`. `before`, `now` and `now6` as above, `now` being the method frozen for the second exam (c881b6cc). The first set's flights are here on that method: they helped to shape it. The times are those that were scored, 0.47 s early on the five flights named above. |
| `score2.py`, `score2-first.py` | The scorer of the exam, and the version frozen before the opening. That one stopped on the name of a field before it printed a figure; the only difference is that the other knows the name (`RULE-2.md`, point 28). They read the model's whole flights, which are too large to keep here. |

The third exam (written 2026-12-31, before a flight of the reserve was read; opened once on 2027-01-01):

| File | What |
|---|---|
| `RULE-3.md` | Which flights, what they can show and what they cannot, the bounds, the sha256 of all that was fixed before the opening, how the recordings were read, then the result: every bound holds. |
| `missions-3.json` | The mass and the orbit the app is given for each of the ten, with the source of each. |
| `score3.py` | The scorer. It reads files and measures rows with `score2.py`'s own functions, checks everything first and prints last. It reads the model's whole flights, which are too large to keep here. |
| `flights-3.json` | Every reading of the ten: `rows` with time in s on the overlay's own clock, speed in km/h, height in km and the second the clock shows; the two cut-offs; the recording that was read and its `offsets` (the player's time less the clock's). The sealed file, whose sha256 is in `RULE-3.md`, holds the same rows and cut-offs. |
| `rows-3.csv` | The rows that count, as in `rows-2.csv`: `before` main `1fdf802`, `now` the frozen method in point mass, `now6` in six-DOF. `graded`: F16 is reported apart and F50 has two rows only. |

The closed half was read into a file of its own before the opening, sha256 `802e962a4bfa3d8e32422f7087f5d614213019c18288938359a432acc46d0389`; `flights.json` holds the same readings without the notes. The half is spent: a further change of Electron's ascent needs new flights to be tried on.
`now6` is the frozen method as well. Its F34 did not reach the orbit; `RULE.md` says what was mended afterwards. The score of the method is `now`; `ship` only says what the branch flew when the owner sent it back.
