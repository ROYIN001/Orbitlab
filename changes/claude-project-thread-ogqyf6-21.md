## CHANGELOG

- Docs (S20 3B, OE-9): the brief `docs/development/plan/S20-3B-OE9.md` in its fifth issue. §9 is step 2 written to be dispatched: one closed module of averaged rates (J2 to the second order, the even zonals to J20) for the sun-synchronous inclination, the repeat orbit and Orbit's drawn motion, with its acceptance set, a fresh reader's ten findings settled, the figures that move and the 16 test cases to re-record; it replaces the fourth issue's design and says what was wrong there. §10 has the first pre-check of NRLMSIS 2.1. Evidence in `tests/fixtures/astro/evidence/oe9-step2-precheck/round3/` and `oe9-msis21-precheck/`. `docs/DECISIONS.md` corrects the entry of 2026-12-21: W-L was merged on 2026-12-13 (#304), not idle. No code of the app changes.

## PROGRESS

| S20 3B, OE-9 step 2: the plan to build from, and the first pre-check of NRLMSIS 2.1 | In review (PR #347) | One closed second-order model answers and draws. Repeat orbits flown in the zonal field miss by 0.01 to 0.20 km a cycle up to 16 days (today up to 6.9 km) and about 0.7 km at 26 and 30 days; 15 in 1 at 51.6° gets slightly worse (0.05 to 0.12 km). With NRLMSIS 2.1 the seven reference spheres come down 7 % early on average in place of 18 %, all inside 25 %; the 66 catalogued stages do not improve (29 inside, 31 today). | [S20-3B-OE9.md](plan/S20-3B-OE9.md) §9, §10 |
