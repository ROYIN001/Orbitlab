## CHANGELOG

- Tests (S20 audit follow-up, PA-T): new checks of the standard atmosphere against the U.S. Standard Atmosphere 1976, of the DOP853 integrator in position and velocity, of the frame-velocity error at geostationary radius and of TAI − UTC under every split of a date; the change map selects seven more unit files for the propagator and holds its base-file list equal to the propagator's import closure. Nothing changes on the site. One finding: the end state of the propagator does not fall 10-fold in position and velocity from tolerance 1e-8 to 1e-10 (pinned as a known miss).

## PROGRESS

| S20 audit follow-up, PA-T (I1, I7, M1, M4, M7; outside waves) | Merged, waiting for publish (PR #N, CI run N on `N`) | `tests/integrator-convergence.test.ts` (DOP853 case through `propagateCowell`, position, velocity, semi-major axis; one known miss), new `tests/atmosphere-standard.test.ts` with `tests/fixtures/atmosphere/make_ussa76.py` and `ussa76.json`, `scripts/verification/change-map.json` (seven unit files in the `orbit` and `astro-propagate` rules) and an import-closure case in `tests/verification/change-map.test.mjs`, `tests/astro-frames.test.ts` (velocity at 42,164 km), `tests/astro-time.test.ts` (five splits of eight instants). No file under `src` changed; D-64 hash equal to main's | [report](reports/PA-T-tests.md) |
