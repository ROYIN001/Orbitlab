# OE-8 Task 4 gate (2026-12-18)

This session's gate for [S20-3B-OE8](../../../../../docs/development/plan/S20-3B-OE8.md) §9, step 6, on the module as built (branch `oe8-tool`, after the review round). `gate.test.ts.txt` is the vitest file it ran (from `tests/`, then removed); `gate.txt` what it wrote, in the order of the runs.

A truth is the element set's state at the whole second after its epoch + 0.3 d, moved by (1500, −1200, 900) m and (1.0, −0.8, 0.6) m/s, flown by `propagateCowell` with the job's own forces, and tables are written from it here (not by `exampleObservations`) with rules no fixture uses: comma-separated lower-case lines for one site, ordinal dates (`YYYY-DDDT…`) and upper-case kinds for the other, `SITE` in capitals, positions under a site word `-`. Noise 0.006° and 10 m (positions 10 m), Gaussian. The fit starts from the element set itself, 2 km off.

- **G1/G3, objects and sites in no fixture, J2, angles and range from Fairbanks and Cape Town (two hemispheres):** the sun-synchronous and navigation histories' newest sets, MOLNIYA 2-14; ITALSAT 2 from two sites 30° north and south of its sub-satellite point (151.5° E). Every fit 'converged' in 4 steps. The error over the formal sigma, mean of its square over the three axes: 0.80 (12 draws), 1.09 (48), 1.21 (12), 1.10 (48); worst single axis 3.3; RMS of the residuals 0.92 to 1.12. (The first G1 run drew one sample each: its seed was the noise generator's state; ITALSAT 2 was not over 10° from those sites. Both are in `gate.txt` above the rerun.)
- **G2:** a table of positions every 10 minutes over 6 h: 2.8 m off, 0.08 to 0.70 sigma. Cape Town alone, angles written apparent and read apparent: 55 m off at 0.04 to 0.92 sigma; the same read as geometric: 982 m off, 23 sigma radially, RMS 3.47 (the misfit box would show). The full model, two sites, angles and range over a day: 4.7 m off, at most 1.8 sigma, 11.3 s in Node.

Nothing failed.
