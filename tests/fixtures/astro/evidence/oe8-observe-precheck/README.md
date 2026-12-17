# OE-8 Task 2 (the observation models): the pre-check

This session's measurements, 2026-12-17, before the text of [S20-3B-OE8.md](../../../../../docs/development/plan/S20-3B-OE8.md) §7 was fixed. Nothing here is a module of the app.

| File | What it does | Output |
|---|---|---|
| `make_cases.mjs` | 120 cases: four sites, six orbits, the satellite placed at drawn azimuths and elevations (2° to 82°, and one between 85° and 89.5° a site and orbit), its radius between perigee and apogee, its speed and flight-path angle by its orbit. The sites' position, velocity, acceleration and axes in GCRF come from the app's `framesAt`, `itrfToGcrfState`, `ecefFromGeodetic` and `enuBasis`, bundled from main into `base.mjs` with the entry `entry.ts.txt` (renamed: a `.ts` file under `tests/` is type-checked) | `cases.json` |
| `obs.mjs` | The models of §7 coded once in doubles, with a switch for g's gradient (`GRADIENT` 1: the central term's; 0: held) | |
| `exact_obs.py` | The same lines in mpmath at 40 digits on the doubles of `cases.json`: the values, the fixed points, central differences (step 1e-12 of the length of r or v) of three functions (g held at r; the central term moving and J2 held, which is the text's; the whole field moving), and the Taylor shift against a 40-digit RK4 flight of the central term and J2 over τ and 2τ | `exact.json` (343 kB, not kept: the script writes it again in 20 s) |
| `compare.mjs` | The doubles against the 40 digits; `GRAD=0` for the gradient held | `raw/compare.txt`, `raw/compare-g-held.txt` |
| `iters.mjs` | Iterations of the fixed point in doubles until an iterate equals the one before | `raw/iterations.txt` |

```
node make_cases.mjs            # needs base.mjs (rolldown of entry.ts.txt renamed .ts, from the repository)
python exact_obs.py            # mpmath
GRAD=1 node compare.mjs; GRAD=0 node compare.mjs; node iters.mjs
```

## What it found

- **Doubles hold the models to rounding:** ranges 1.3e-15 of themselves, range rates 1.2e-11 m/s, elevations 1.0e-15 rad, azimuths 1.4e-15 rad on the sky, partials 2.7e-14 of their block at 87° and 6.3e-15 elsewhere. The fixed point is reached in 3 to 5 iterations from 0.
- **g's gradient matters to the range rate's position partials:** held, they are 3.4e-5 of their size off the derivatives of the whole function (a transfer orbit seen at 3.5°); with the central term's gradient, 1.6e-8; the angles' and ranges' partials move by 1.1e-10 and 1.7e-10 either way.
- **The Taylor shift** is 1.5e-8 m and 8.9e-7 m/s from the flight over the down leg (worst: Molniya at 4° for the position, the transfer orbit for the velocity), and 1.2e-7 m and 3.5e-6 m/s over twice the leg.
- **Not reached here:** the reference tool. Rows O4 and O5 are measured first by the reference author.
