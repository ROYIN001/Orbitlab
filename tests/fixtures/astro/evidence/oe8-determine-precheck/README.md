# OE-8 Task 3's pre-check: an orbit fitted to observations

This session's coding of the brief's §8 ([S20-3B-OE8.md](../../../../../docs/development/plan/S20-3B-OE8.md)) on main's engines (`transitionMatrices`, `observe`, `fit`), and the runs that set §8's bounds. Not the module: the implementer does not see it.

| File | What it is |
|---|---|
| `det.ts.txt` | The coding (`determine`, the sites by `framesAt`, the flight's options at level D, J2 or two-body). Renamed: a `.ts` file under `tests/` is type-checked |
| `e1.ts.txt` | One fit: the station's orbit (6,778,137 m circular, 51.6°) from 2026-12-19 00:00 UTC, a day of data every 60 s over 5° from Bangkok (13.7° N 100.5° E 10 m) and Quito (0.2° S 78.5° W 2,850 m), positions every 600 s; sigmas 1e-4 rad, 10 m, 0.01 m/s, 10 m; the guess the truth moved by 1 km and 1 m/s. Environment: `LEVEL`, `KINDS`, `SITES`, `NOISE`, `OFF`, `HOURS` |
| `e2.ts.txt` | `DRAWS` fits with seeded noise: the mean of e^T P^-1 e / 6 and of the RMS of the residuals over sigma |
| `e3.ts.txt` | As e2, fitted at the first observation, with `PASS1` (the first pass only), `MINEL`, and `TROPO` (Bennett's refraction added to the elevations and 2.3 m / sin(elevation) to the ranges, left out of the model) |
| `e4.ts.txt` | As e2, for D1 as (a) now defines it: the truth flown again from the first observation's instant, the fit made there, the guess moved by (600, −480, 640) m and (0.36, 0.8, −0.48) m/s; reports the worst error, and each component's error over its formal sigma |
| `run.sh` | Bundles a script with rolldown and runs it in Node, from a work tree that holds `scratch/` |

Outputs in `raw/`:

- `zero-noise-from-first.txt` (D1 as written, from `e4`): the full model, no noise, every data set from one site and two: 'converged' in 4 or 5 steps, 10 to 11 s a fit; the state to 4.9e-6 m and 1.1e-8 m/s at worst (range from one site), each component's error under 1.6e-6 of its formal sigma.
- `zero-noise-J2.txt` (D1 with J2, from `e4`, for the unit file's share): 'converged' every data set, 0.6 to 0.7 s a fit; 1.5e-6 m and 2.1e-9 m/s at worst, 8.1e-7 of the formal sigma.
- `zero-noise.txt` (the first coding of D1, kept for the record; fitted at 00:00 with the truth flown from there, so a restart of the flight is in it): level D, every data set, 4 or 5 steps, 9 to 12 s; the state to 2.8e-5 m and 2.6e-8 m/s at worst.
- `statistics.txt` (D2): level J2, 200 draws a data set: e^T P^-1 e / 6 from 0.969 to 1.048 in the mean; the RMS 0.931 to 0.999 (against sqrt(1 − 6/m), 0.947 to 0.993); level D, all three kinds from two sites, 20 draws: 1.094 and 0.991, 11.7 s a fit.
- `one-pass.txt` (D5): fitted at the pass's first observation. Range and range rate: 'steps' 18 of 20, formal position sigma 9.1e5 m. Angles: converged, 1.00, 1.6 km off against a sigma of 1.7 km. All three: 0.94, 72 m. The same pass fitted at 00:00 UTC, hours before it (a run of `e2` with `PASS1`, not kept): angles 21 in the mean, the covariance not to be trusted.
- `first-guess.txt`: from 10 and 30 km (and m/s) off, every data set converges to the same answer; from 100 km and 100 m/s, angles alone end 'steps' 90 km off, the others converge.
- `atmosphere.txt`: refraction and troposphere in the data and not in the model, no noise: angles 1.1 to 1.7 km off against a formal 92 to 344 m from 5°, 10° or 15°; range 21 to 25 m against 11 to 17 m; all three 1.5 to 85 m.

A fresh reader (an agent with the text and main's code, without these files) coded §8 again and ran D1, D2 (50 draws), D5 and D6; its figures and eleven findings are in §8's paragraph "Read by a fresh reader". Its coding stays in the session's scratch.
