## CHANGELOG

- Docs (S20 3B, OE-8 Task 2, plan only): the brief `docs/development/plan/S20-3B-OE8.md` has its fifth issue, §7: the observation models of OE-8 (azimuth and elevation, range and range rate, one-way and two-way) with the signal's time of flight in each and their partial derivatives to the satellite's state, as one more engine (`src/astro/tools/observe.ts`), with an acceptance set of eight rows fixed before any code. The pre-check that set the bounds is in `tests/fixtures/astro/evidence/oe8-observe-precheck/`. No code of the app changes.
- CI (Pages): the unit job of `.github/workflows/deploy.yml` gets the 45-minute limit the owner allowed for CI's on 2026-12-17; the Pages run on `b958fc2` published nothing because its third shard was cut at 30 minutes after all its tests had passed.

## PROGRESS

| S20 3B, OE-8 Task 2: the observation models, plan and pre-check (the brief's §7; no code yet) | Merged, waiting for publish (PR #337) | The models hold to rounding in doubles on 120 cases against 40 digits. The range rate's position partials need the gradient of the satellite's acceleration over the time of flight: without it they are 3.4e-5 of their size off, with the central term's 1.6e-8. A fresh reader coded the text and met every bound it could run; its eleven findings are settled in the text. The reference tool's values come next from the reference session. | [S20-3B-OE8.md](plan/S20-3B-OE8.md) §7 |
