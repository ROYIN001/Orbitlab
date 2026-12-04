## CHANGELOG

- Plans (S20, W-L): the measurement of the owner's answer 26.ก (`docs/development/reports/W-L-measure-steps.md`): the point-mass integrator is fourth order and millimetre-accurate at today's step; the flight's first-order dependence on its step comes from decisions held per step (the guidance direction, the throttle, nine kinds of switch), which no local fix removes; four small local defects found on the way (separation timed from the burnout step's start, depletion not landed, the hold-down release a step late, the fairing judged on step-start values). No code changes.

## PROGRESS

| S20 W-L: the step-schedule measurement (answer 26.ก) | Merged, waiting for publish (PR #303, CI run N on `<sha>`) | The report and its probes, scripts and outputs under `tests/fixtures/astro/evidence/wl-steps/`; reviewed independently | [W-L-measure-steps.md](reports/W-L-measure-steps.md) |
