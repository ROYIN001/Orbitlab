## CHANGELOG

- Orbit, Build and Launch (S20 3B, OE-9 step 2): the sun-synchronous inclination, the repeating orbit and the motion Orbit draws now come from one closed model, J2 to the second order and the Earth's other even zonal terms to degree 20 (`src/astro/tools/drift.ts`). Sun-synchronous inclinations rise by 0.023° to 0.024° from 400 to 2,000 km (600 km: 97.788° to 97.811°). Landsat's repeating track flown in the zonal field misses by 0.20 km a cycle, where it missed by 4.15; other cycles tried by 0.5 km at most, or 0.7 km on 26 and 30 days. An orbit made from a state in the equator's plane, as after a burn at geostationary height, is now drawn where the state is; it could be up to 128 m off. A satellite design handed in before this change shows "differs" when an instructor checks it again; the verdicts of the example class are the same.

## PROGRESS

| S20 3B, OE-9 step 2: every caller and the drawn motion on the second-order model | In review (PR #348) | One closed model answers and draws. The 21 vehicles' sun-synchronous flights end as before; the 11 presets' J2-on rendezvous grids lose 23 of 23,705 cells and gain 70. Open: the place of a nearly circular, inclined orbit (e about 1e-9) can be off by metres, as before. | [3B-OE9-callers.md](reports/3B-OE9-callers.md) |
