## CHANGELOG

- Docs (S20 3B, OE-8 Task 4, plan only): the brief `docs/development/plan/S20-3B-OE8.md` has its eighth issue, §9: the orbit-from-observations tool in the app (a job in the shared tools worker, `src/orbit/oe-determine.ts`, and a panel at the Engineer level beside OE-7's), written from the prototype the owner approved on 2026-12-18 (`docs/DECISIONS.md`, "Decided 2026-12-18"), with an acceptance set of thirteen rows fixed before any code. The pre-check that set the bounds, with the reference tool's refraction figures, is in `tests/fixtures/astro/evidence/oe8-tool-precheck/`. No code of the app changes.

## PROGRESS

| S20 3B, OE-8 Task 4: the tool in the app, plan and pre-check (the brief's §9; no code yet) | Merged, waiting for publish (PR #342) | The owner approved the prototype's screen and words. The app's refraction is the reference tool's standard model to 6e-16, and removing it from apparent elevations recovers the fit to 5 cm. Positions from an element set are not a numerical orbit to better than about a kilometre, so the text proposes a default 1σ of 1 km and a warning when the residuals are more than twice the given sigmas. The longest span the panel allows took 85 s. | [S20-3B-OE8.md](plan/S20-3B-OE8.md) §9 |
