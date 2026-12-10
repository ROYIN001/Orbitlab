# PA-T: tests and rules (S20 audit follow-up)

Branch `claude/s20-pa-t-s1`, written 2026-12-02 by the reference author of package PA-T. Task: section 2 of `docs/development/plan/S20-audit-followup.md` (that file is on branch `claude/s20-af-plan`; it was read from there, not from this branch's base). No file under `src` changed.

## What was added, item by item

### I1: DOP853 in `tests/integrator-convergence.test.ts`

The case "the eighth-order pair (DOP853) answers to its tolerance" now runs `propagateCowell` (field of degree 0, no other force) from a = 7,000 km, i = 0.9 rad, circular speed with `EGM2008_20.gm`, over 43,200 s, at tolerances 1e-8, 1e-10, 1e-12 and the default (1e-13), and compares the end state in position and velocity with `keplerUniversal` at the same GM. The semi-major axis is asserted too.

Measured once (2026-12-02):

| tolerance | position m | velocity m/s | semi-major axis m |
|---|---|---|---|
| 1e-8 | 2.04e-2 | 7.84e-6 | 5.02e-2 |
| 1e-10 | 7.11e-3 | 7.76e-6 | 2.81e-4 |
| 1e-12 | 1.10e-4 | 1.20e-7 | 1.66e-6 |
| default | 1.12e-5 | 1.22e-8 | 1.56e-7 |

The audit's semi-major-axis figures (5.02e-2, 2.81e-4, 1.61e-6 m) are reproduced (1.66e-6 against 1.61e-6 at 1e-12: same size). Bounds, three times the measured value rounded up to one digit: position 7e-2, 3e-2, 4e-4, 4e-5 m; velocity 3e-5, 3e-5, 4e-7, 4e-8 m/s; semi-major axis 0.2, 9e-4, 5e-6, 5e-7 m. Position and velocity errors must fall strictly from 1e-10 to 1e-12 to the default, and error(1e-10) / error(1e-12) must be at least 10 (position and velocity; measured about 65).

**The ratio (fix round, after the amendment of the plan).** The first version asked error(1e-8) / error(1e-10) at least 10, as the plan first said, and measured 2.87 in position and 1.01 in velocity; it was pinned as a "known miss". The orchestrating session then measured the same case at eight tolerances, position error at the end (steps in brackets): 1e-6 127 m (62), 1e-7 5.45 m (83), 1e-8 2.04e-2 m (110), 1e-9 4.01e-2 m (147), 1e-10 7.11e-3 m (195), 1e-11 9.43e-4 m (260), 1e-12 1.10e-4 m (346), 1e-13 1.12e-5 m (462); no step rejected. The along-track part changes sign between 1e-7 and 1e-9, so the run at 1e-8 sits beside a zero of it by chance; the earlier "miss" was a coincidence, not a defect of the core. The known-miss case is removed; the assertion that 1e-8 is above 1e-10 is dropped; the ratio is asked over 1e-10 to 1e-12. There is no finding for I1 left.

### I7: `tests/atmosphere-standard.test.ts`, `tests/fixtures/astro/atmosphere/make_ussa76.py`, `ussa76.json`

The generator uses the standard library only, evaluates the defining equations (geopotential r0 = 6,356,766 m, g0 = 9.80665, R* = 8314.32, M0 = 28.9644, seven layers, hydrostatic pressure, rho = p M0 / (R* T_M)) and asserts, before writing, the printed layer-base temperatures (288.15, 216.65, 216.65, 228.65, 270.65, 270.65, 214.65 K), the printed base pressures (101325, 22632.1, 5474.89, 868.019, 110.906, 66.9389, 3.95642 Pa, to half a unit of the last printed digit), that 86 km geometric is 84.852 km geopotential and 186.946 K there. The fixture has 94 rows (87 whole kilometres 0 to 86 km geometric, 7 layer bases at their geometric heights), numbers with 17 significant digits, names its generator. The generator was written without reading `src/physics/atmosphere.ts` beyond the `AtmoState` interface and the signature of `atmosphere(h)`. (Two lines of that file around the signature and the end of the data table above the interface, which are in the same view of the file, were seen; neither was used.)

**Two temperatures (review fix).** The fixture has both `TM_K`, the molecular-scale temperature, and `Tkin_K`, the kinetic temperature T_M M / M0 of the standard's Table 8 (M / M0 is 1 up to 80 km and 0.999579 at 86 km; whole-kilometre entries; the generator asserts both ends and that the kinetic temperature at 86 km prints as 186.87). The app's `T` is held (a) to `TM_K` within 0.01 K at every row (measured worst 2.8e-14 K), (b) to `Tkin_K` within 0.01 K from 0 to 81 km (81 km: 2.2e-3 K), and (c) pinned as `known miss (PA-T): the temperature returned from 82 to 86 km is the molecular-scale one`: the app's T exceeds the kinetic temperature by 0.0115, 0.0251, 0.0408, 0.0578 and 0.0787 K at 82, 83, 84, 85 and 86 km, asserted in bands 0.010 to 0.013, 0.023 to 0.027, 0.038 to 0.044, 0.055 to 0.061, 0.076 to 0.082 K. This is a finding, not a defect of the test: above 80 km the app returns the molecular-scale temperature where the standard's temperature is the kinetic one; the hydrostatic and sound-speed formulas use the molecular-scale one, so the effect depends on the quantity `T` is meant to be. Not changed (no file under `src`).

Pressure and density bounds as in the plan: 1e-4 relative. Measured worst differences (script outside the repository): kilometres: p 1.95e-6 and rho 1.25e-6, both at 71 km; layer bases: p 1.43e-6, rho 7.3e-7. All pass. The change map's `astro` rule now lists `tests/atmosphere-standard.test.ts`, so a change to the fixture selects it (checked: unit 16 of 390, heavy 0, sixdof-fleet 0).

### M1: `scripts/verification/change-map.json`, `tests/verification/change-map.test.mjs`

The seven unit files (`case-worksheets`, `case-lessons`, `design-lesson-example`, `design-authoring`, `instructor-mode`, `structure-handoff`, `workspace-legacy-readers`) are appended to the `unit` list of both the `orbit` and the `astro-propagate` rules; the existing case holds the two lists equal. The new case `the astro-propagate rule lists exactly the base files the propagator reaches through imports` takes every tracked `.ts` under `src/astro/propagate`, follows relative `import ... from`, `export ... from`, side-effect `import` and `import()` with a regular expression (comments removed), and requires the closure outside `propagate` to lie in `src/astro/base` and to equal the rule's hand-listed `src/astro/base/*` paths. It holds on today's code (8 base files; `kepler.ts` is not reached and is not listed).

### M4: `tests/astro-frames.test.ts`

A case for the velocity of `gcrfToItrfState` at 7,000 km (7,500 m/s) and 42,164 km (3,075 m/s), at rest and moving, 3 directions, 25 instants, against the centred difference over 1 s of the module's own position transform `framesAt(...).gcrfToItrf` at +-0.5 s, as the existing velocity case does. The fixture holds matrices at its instants, not a chain that can be differenced, so the reference tests the velocity formula against the position formula, not against ERFA. Bound 1.5e-11 s^-1 times the radius (1.05e-4 m/s at 7,000 km, 6.3e-4 m/s at 42,164 km). Measured worst: 8.2e-5 m/s at 7,000 km (1.17e-11 s^-1), 4.7e-4 m/s at 42,164 km (1.11e-11 s^-1); the audit's 4.4e-4 at 42,164 km is the same size.

### M7: `tests/astro-time.test.ts`

One case: `taiMinusUtc` at eight instants, each in five splits (`{jd, 0}`, `{0, jd}`, `{2400000.5, mjd}`, `{floor + 0.5, rest}`, `{jd - 1234.56789, 1234.56789}`), within 1e-9 s of the fixture's value. Instants: two drift years (JD 2437300.5 = 1961-01-01 and 2439126.5 = 1966-01-01, noon), 1 s before and 1 s after each of the leap seconds of 2015-07-01 (35 s, 36 s) and 2017-01-01 (36 s, 37 s), and the first two entries of the fixture's `scales` list (their TAI − UTC read from TAI and UTC). The fixture's instant exactly at the step is not used: with the odd split it fell on the other side of the step (value off by 1 s), which is the "closer to a step than a split can resolve" case of the plan; one second after the step is used instead, with the same value (a public fact, as is 35, 36, 37 s). All pass. Added in the review fix: for each of the two leap seconds one instant 1e-6 s before the step, as the split {the step's JD at 0 h, -1e-6/86400}, expecting the earlier value (35 s, 36 s); only this split can carry a microsecond at the step, and a function that adds the two parts before subtracting 2400000.5 would return the later value.

## Selection of checks

`node scripts/verification/select-checks.mjs --files <the 11 files of the branch>` (fixtures now under `tests/fixtures/astro/atmosphere/`, because a folder directly under `tests/fixtures/` selects every suite through the rule `test-harnesses`): unit 17 of 390, browser 0 of 61, heavy 0 of 34, sixdof-fleet 0 of 6; commands 4 of 4.

## Runs

| Run | Result |
|---|---|
| `npx vitest run tests/integrator-convergence.test.ts` | 4 passed of 4 after the fix round (5 of 5 in the first commit, with the known-miss case) |
| `npx vitest run tests/atmosphere-standard.test.ts` | 6 passed of 6 after the review fixes (4 before: the two temperature cases added) |
| `npx vitest run tests/astro-frames.test.ts` | 18 passed of 18 |
| `npx vitest run tests/astro-time.test.ts` | 15 passed of 15 (one earlier run failed on the exact-step instant, see M7; again after the review fixes) |
| `node --test tests/verification/change-map.test.mjs` | 16 passed of 16 |
| `npm run -s typecheck` | clean (after a first run that rejected `node:fs` in the atmosphere test, replaced by a JSON import) |
| `node scripts/verification/d64-hash.mjs` | `3b97a396e0956082d5898aa002198b6ffd9d5153dd8ef3fdae5d6d989015b7d2`, equal to main's |

## Observations, not acted on

With one error-estimator weight of the DOP853 pair broken, the reviewer found that the I1 case does not fail but never ends, because the core has no lower limit on its step: a hang where a named failure is wanted. A change of `src/astro/propagate/core.ts`, so not PA-T's.

## The reviewer's breaks

- DOP853 b weight changed in its 8th digit: I1 fails (18.3 m against the bound 0.07 at 1e-8).
- A 1 % change of one lapse rate: I7's kilometre rows fail (0.019 K at 22 km).
- Sea-level pressure changed by 1e-3: I7 fails.
- A leap-second row moved a day or a second: M7 and three or four other cases fail.
- The rotation rate changed by 1e-6: M4 fails (smallest seen +8e-8, at 7,000 km).
- A base file removed from the rule: M1's closure case fails.

## Not checked

The default, heavy and fleet suites; the build and budget; the reviewer's breaks (one DOP853 coefficient, one layer's lapse rate, one leap-second row). The atmosphere above 86 km. The comparison of the velocity formula with ERFA (see M4). Measurements of I7 and M4 were made with throwaway scripts outside the repository (run with `npx tsx`, which npm fetched into its cache; no project dependency changed, no Python package installed).
