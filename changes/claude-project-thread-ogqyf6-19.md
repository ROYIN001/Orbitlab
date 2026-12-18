## CHANGELOG

- Added (S20 3B, OE-9 step 1, engine only): `src/astro/tools/sunsync.ts`, the sun-synchronous and repeat-track solver of `docs/development/plan/S20-3B-OE9.md` §8, which nothing calls yet: the node's rate with J2 to the second order and the zonals to J20, the frozen eccentricity, the sun-synchronous inclination, and the repeat orbit finished on two short Cowell runs by the crossings of the equator. Tests: `tests/astro-tools-sunsync.test.ts` (73 cases against Orekit 13.1.9, fixture in `tests/fixtures/astro/tools/sunsync/`) and `tests/astro-tools-sunsync-review.test.ts` (16 cases). Gate in `tests/fixtures/astro/evidence/oe9-solver-gate/`, report `docs/development/reports/3B-OE9-solver.md`. The build and the D-64 hash are main's.

## PROGRESS

| S20 3B, OE-9 step 1: the solver as an engine (the brief's §8) | In review (PR #PRNUM) | The new solver's repeat orbits close their track within 0.012 km a cycle of up to 16 days (today's miss by 2.4 to 4.9 km), the Landsat cycle's inclination is 98.2096°, and its answers lie within 0.05 m and 0.00003° of Orekit's own; 0.07 to 0.23 s an answer. Nothing in the app calls it until step 2, with Phase 4's run and a table for the owner. | [3B-OE9-solver.md](reports/3B-OE9-solver.md) |
