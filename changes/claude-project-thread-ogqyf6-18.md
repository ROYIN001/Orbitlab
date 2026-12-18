## CHANGELOG

- Docs (S20 3B, OE-9 step 1, plan only): the brief `docs/development/plan/S20-3B-OE9.md` has its third issue, §8: the sun-synchronous and repeat-track solver as an engine that nothing calls yet (`src/astro/tools/sunsync.ts`): the node's rate with J2 to the second order and the zonals to J20, the sun-synchronous inclination in closed form, and the repeat orbit finished on two short Cowell runs by the crossings of the equator, with an acceptance set of nine rows fixed before any code. The pre-check is in `tests/fixtures/astro/evidence/oe9-solver-precheck/`. No code of the app changes.
- Tests: the first case of `tests/navigation.test.ts` gets a 30 s limit of time: it takes 3.6 s on a CI shard and took 5.08 s on a loaded one, which failed the Pages run after #343 (run 50338049257); no bound changes.

## PROGRESS

| S20 3B, OE-9 step 1: the solver as an engine, plan and pre-check (the brief's §8; no code yet) | Merged, waiting for publish (PR #344) | Coded from the text, the solver's repeat orbits close their track within 0.012 km a cycle of up to 16 days and 0.16 km in 91 days, against 2.4 to 4.9 km for today's on the Landsat and Sentinel-2 cycles; the Landsat cycle's inclination is 98.2096°, the orbit's design figure; one answer takes 0.07 to 0.2 s. Nothing in the app calls it until step 2, which goes with Phase 4's run and a table for the owner. | [S20-3B-OE9.md](plan/S20-3B-OE9.md) §8 |
