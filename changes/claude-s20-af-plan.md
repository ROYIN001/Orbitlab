## CHANGELOG

- Plans (S20 audit follow-up): the work plan of the audit's fixes (`docs/development/plan/S20-audit-followup.md`), with the pre-check of the lifetime defect: the mean-element method needs four corrections (the state's nature, J2's short-period radius in the drag, a second-order step, J3's long-period term), the first three of which bring it to 0.3 to 1.3 % from direct integration on a 400 km circle at four inclinations, where it is 12 to 25 % today; an inventory of the propagator's callers (`docs/development/reports/PA-callers.md`). No code changes.

## PROGRESS

| S20 audit follow-up: the work plan (PA-T, PA-R, PA-P, PA-D) | Merged, waiting for publish (PR #297, CI run 46854440530 on `63d045b`) | The plan, its pre-check script and output under `tests/fixtures/astro/evidence/af-c1/`, the callers' inventory | [S20-audit-followup.md](plan/S20-audit-followup.md) |
