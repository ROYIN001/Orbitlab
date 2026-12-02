## CHANGELOG

- Tests (S20 audit follow-up, PA-T): new checks of the standard atmosphere against the U.S. Standard Atmosphere 1976, of the DOP853 integrator in position and velocity, of the frame-velocity error at geostationary radius and of TAI − UTC under every split of a date; the change map selects seven more unit files for the propagator and holds its base-file list equal to the propagator's import closure. Nothing changes on the site.

## PROGRESS

| S20 audit follow-up, PA-T (I1, I7, M1, M4, M7; outside waves) | Merged, waiting for publish (PR #298, CI run 46853732383 on `72b92eb`) | `tests/integrator-convergence.test.ts` (DOP853 case through `propagateCowell`, position, velocity, semi-major axis), new `tests/atmosphere-standard.test.ts` with `tests/fixtures/astro/atmosphere/make_ussa76.py` and `ussa76.json`, `scripts/verification/change-map.json` (seven unit files in the `orbit` and `astro-propagate` rules) and an import-closure case in `tests/verification/change-map.test.mjs`, `tests/astro-frames.test.ts` (velocity at 42,164 km), `tests/astro-time.test.ts` (five splits of eight instants). No file under `src` changed; D-64 hash equal to main's | [report](reports/PA-T-tests.md) |
