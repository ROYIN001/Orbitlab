## CHANGELOG

- Records (S20, W-O): the first measurement of today's numerical propagator at state level, against the reference trajectories of PF-16, written into W-O's draft plan with its script. Nothing a reader of the site will notice.

## PROGRESS

| S20 records: W-O's "before" measurement (2026-11-29) | Merged, waiting for publish (PR #274, CI run 46244898242 on `32c4180a`) | Today's propagator (`src/physics/propagator/`, unchanged, Cowell method) started from the reference's epoch states and compared at the end of each span, levels A to E of the six orbits: 0.15 to 1.5 m at level A (the step error at the default tolerance and the GM, about equal), 26 m to 2.5 km at level B when handed GCRF states (0.30 to 4.5 m with the axis on the pole), 0.32 to 11 km at levels C to E (no field beyond J4). Also as the osculating elements `propagate()` reports. Each of the script's 2,958 runs is proved bit-identical to the public `propagate()`; a large-tier seat made the measurement read-only and the orchestrating session ran it again (the same bytes). Not measured: the mean-element method, which most callers use; drag; the frames the callers really pass. The draft gains two checks (the mean-element method, the integrator). No source file changed | [S20-WO.md](plan/S20-WO.md) §2a; `tests/fixtures/astro/evidence/wo_before_measure.mjs` |
