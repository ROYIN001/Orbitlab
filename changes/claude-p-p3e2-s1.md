## CHANGELOG

- Astro (P3-E2): `src/astro/tools/relative.ts` gives the motion of a chaser relative to a target in the target's turning frame: the exact change of coordinates both ways, the Clohessy–Wiltshire transition matrix for a circular target, Yamanaka and Ankersen's transition matrix for an elliptic target, and the exact two-body answer to set beside them. Both matrices are held to the exact linearization of two-body motion in many digits, on the Earth and the Moon. Files added only; nothing calls it.

## PROGRESS

| P3-E2 (Phase 3 stage 3A, task 3, D-65) | Merged, waiting for publish (PR #311, CI run 48654670732 on `c193646a`) | `relative.ts` added under `src/astro/tools/`: the frame of `rswBasis` turning at (r × v) / r², the rate as seen in that frame; Clohessy–Wiltshire within 3.8e-15 and the elliptic matrix within 4.9e-13 (8.3e-12 at e = 0.9) of the exact linearization in form S (bounds 1e-13, 1e-11 and 5e-10); the two-body answer within 9.5e-7 m; no file of the app imports it, the D-64 hash equals main's | [P3-E2-relative.md](reports/P3-E2-relative.md) |
