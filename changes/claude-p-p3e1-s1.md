## CHANGELOG

- Astro (P3-E1): `src/astro/tools/lambert.ts` solves Lambert's problem whole in Izzo's formulation: every count of complete revolutions, both branches, both ways round, every conic for zero revolutions, the least time of each count, the reason where there is no answer, and the least radius on the arc for the caller to compare with a planet. Held to a many-digit solution over 868 slots and three centres. Files added only; nothing calls it.

## PROGRESS

| P3-E1 (Phase 3 stage 3A, task 2, D-65) | Merged, waiting for publish (PR #309, CI run 48608797091 on `3e9ee92c`) | `lambert.ts` added under `src/astro/tools/`: Newton kept inside a bracket on Izzo's x, a series near the parabola, the near-singular forms rewritten; every answer arrives within 3.42 sd and both velocities within 1.56 of the many-digit scale (bounds 64 and 32); no file of the app imports it, the D-64 hash equals main's | [P3-E1-lambert.md](reports/P3-E1-lambert.md) |
