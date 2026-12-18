# OE-9 step 1: this session's gate on `src/astro/tools/sunsync.ts`

Made on 2026-12-18 by the session on `claude/project-thread-ogqyf6`, on the implementer's module after the review round, with cases no test holds: other cycles (175 in 12 as Sentinel-1 flies, 431 in 30, 59 in 4, sun-synchronous; 14 in 1 at 98.7°, 44 in 3 at 45°, 127 in 9 at 70°, 31 in 2 at 97°, at a set inclination), two more epochs (2027-06-15 and 2030-03-20 12:00 UTC) each with an Earth orientation that is not zero, and both shapes (circular only up to 16 days at the later epochs, to keep the run short). No test reads this folder.

| File | What it is |
|---|---|
| `judge.ts.txt` | the judge of §8 (the pre-check's coding, `../oe9-solver-precheck/judge.ts.txt`), importing the module, with a second reading of the node added: on the equator of the epoch held still, plus `PRECESSION_RATE`, over the same cycle |
| `gate.mjs` | the 46 cases and the bounds of S4, S5 and S7 (runs) |
| `one.mjs` | the 47th case: the circular shape on 431 in 30 at 2030-03-20 (2.7 s), appended to `gate.txt` |
| `gate.txt` | the output |
| `module-run.txt` | the pre-check's battery (`../oe9-solver-precheck/run.mjs`) on the module, with the same bundle: the figures of S2 to S5, S7 to S9 in the report |

To run: copy `judge.ts.txt` to `judge.ts` in a folder beside the worktree (its imports read `../wt-oe9-code/src/...`), bundle it with the repository's rolldown to `out.mjs`, then `GATE=/path/to/out.mjs node gate.mjs > gate.txt`. About 60 s on this machine.

**Result: 46 of 47 within every bound** (45 of `gate.mjs`'s 46, and `one.mjs`'s case). The miss is 0.012 km at most on cycles up to 16 days and 0.055 km on 30 days; every answer took 2 runs; a frozen answer took 72 to 232 ms. **One case is over S5's figure:** 431 in 30, frozen, at 2030-03-20, where the node of date read over the 30 days is 10.56 millionths of the Sun's rate against S5's 10. It is the nutation, not the solver: the node of date is read on the true equator of each instant, whose equinox moves by the nutation in longitude as well as the precession, and the nutation's semiannual term alone moves that equinox at up to about 13 millionths of the Sun's rate; a one-day finish cannot see what the nutation does over 30 days. The circular shape, whose finish reads the whole cycle, gives on the same case and epoch −2.25 millionths of date (`one.mjs`, the last line of `gate.txt`, 2.7 s), and its answers read 0.08 to 1.83 millionths of date at every epoch. The second reading (the equator held still, plus the mean precession) is not free of it either (−7.36 millionths on that case), because the field turns about the true pole of date, which nods. S5 holds on its own row (2025-01-01, eop zero: 0.08 to 3.9 millionths). 10 millionths of the node's rate is 0.0036° a year of the orbit's local time, a second of time a year.
