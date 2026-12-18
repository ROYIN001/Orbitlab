# OE-8 Task 3's gate: an orbit fitted to observations, on cases in no fixture

The orchestrating session's gate for `src/astro/tools/determine.ts` (report: [3B-E8-determine.md](../../../../../docs/development/reports/3B-E8-determine.md), "The gate"). Not read by the implementer or the reviewer.

| File | What it is |
|---|---|
| `gate.test.ts.txt` | The gate, a vitest file (renamed: a `.ts` file under `tests/` is type-checked). Three orbits (the station's, sun-synchronous at 700 km, Molniya), from Fairbanks and Cape Town, two days, the guess 30 km and 30 m/s off; five data sets each with J2 and 20 draws of noise, and one at the full model. Run it by copying it to `tests/zzgate-determine.test.ts`; it writes `GATE_OUT` (default `/tmp/e8gate.txt`). About 16 minutes here |
| `gate.txt` | Its output on this head: 16 cases, 0 failures |
