## CHANGELOG

- Docs (S20 3B, OE-7 to OE-9): a reference pre-check report with its scripts and raw output. The pinned Orekit environment was rebuilt and reproduces the Phase 3 pre-check; the report measures the transition matrix and covariance checks, a reference for the TLE-history covariance, Orekit's range and range-rate measurements with its batch estimator, and an independent reference for the node's rate and the nodal period. New files only; nothing the app or a test reads changed, and no bound is set.

## PROGRESS

| S20 3B, reference pre-checks for OE-7 to OE-9 | Merged, waiting for publish (PR #329, CI 49915073775 on 6bb98710) | Report and evidence only. The existing Phase 3 pre-check figures reproduce from the pinned environment; the new measurements are in the report, for the OE-7, OE-8 and OE-9 briefs to take. Application, tests and physical reference values unchanged. | [3B reference pre-check](reports/3B-reference-precheck.md) |
