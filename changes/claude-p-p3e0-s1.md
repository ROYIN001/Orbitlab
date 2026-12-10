## CHANGELOG

- Astro (P3-E0): `src/astro/tools/` begins with a calendar that follows ERFA's `d2dtf` and `dtf2d` bit for bit (two-part Julian date to date and time of day, to text and back) and views that give one state in GCRF, EME2000, TEME, ITRF and as a geodetic point, one instant in UTC, UT1, TAI and TT, and a vector along the radial, along-track and cross-track axes. Files added only; nothing calls them.

## PROGRESS

| P3-E0 (Phase 3 stage 3A, task 1, D-65) | Merged, waiting for publish (PR #N, CI run N on <sha>) | `calendar.ts` and `views.ts` added under `src/astro/tools/`, held bit for bit to 700 ERFA instants in four splits (and 103 edge instants) and to Orekit and Skyfield for the views; no file of the app imports them, the D-64 hash equals main's | [P3-E0-views.md](../docs/development/reports/P3-E0-views.md) |
