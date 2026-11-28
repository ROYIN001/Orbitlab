# PF-13: the EGM2008 field to degree and order 20, held to a 40-digit evaluation

Package PF-13 of plan S20, wave 2, Task 1 (the physics-foundation track). Nothing in the app imports the new modules yet, so the app does not change. The reference author's commit (b05e951) holds the excerpt `tests/fixtures/astro/gravity/EGM2008-to-20.gfc`, the generator `make_gravity_fixture.py`, the fixture `mpmath-gravity.json`, the test `tests/astro-gravity.test.ts` and the NOTICE entry; this commit holds the implementation and edits none of those, apart from naming the two source modules in the NOTICE row.

## What was built

- `src/astro/base/egm2008-20.ts`: `EGM2008_20`, the model's own GM (3.986004415e14 m³/s²) and reference radius (6,378,136.3 m), degree 20, and the fully normalized C̄ and S̄ at index n(n+1)/2 + m, 231 entries each. The numbers are the excerpt's digits with `d` exponents written as `e` (only the degree-0 line has them), written by a script that read the excerpt and was not committed. Degree 1, which the file does not have, is 0. C̄(2,1) and S̄(2,1) are the source's. Tide free, as the source; no permanent tide added. It imports the type only.
- `src/astro/base/gravity.ts`: the `GravityField` type, `zonalField`, `fieldAcceleration` and `fieldPotential`. It imports the type `V3` from `./geodesy` and nothing else.
- The sum is Cunningham's V and W recursion in Cartesian coordinates (Montenbruck and Gill, section 3.2.4), carried in fully normalized quantities V̄(n,m) = N(n,m)·V(n,m): every recursion factor and every factor of the acceleration's terms is rewritten as a square root of a ratio of small integers, so no factorial of degree 21 appears and the spin axis is an ordinary point. The central term −GM·r/r³ (GM/r for the potential) is added on its own; the harmonic sum runs over n from `degree` down to 2 and m from min(n, `order`) down to 0.
- `degree` defaults to the field's, `order` to `degree`. A degree above the field's, an order above the degree, a negative or a fractional value of either, a non-finite component of `r`, `degree` or `order`, or r = 0 gives NaN in every number returned. Nothing checks the height. The field object is not inspected. `zonalField` builds C̄(n,0) = −Jn/√(2n + 1) and checks nothing.
- No module-level mutable state; each call allocates its own two arrays.

## Worst measured difference per case

Measured with a scratch copy of the test's own computations (not committed), on the code as committed.

| Case | Bound | Measured worst |
|---|---|---|
| the table is the source's | exact (`toBe`) | equal: both checksums, the counts, the zeros |
| every entry is the source's (229 gfc lines, C̄ and S̄) | exact (`toBe`) | equal: 229 lines, largest difference 0 |
| acceleration, 16 points | 1e-10 relative | 4.8e-16 |
| potential, 16 points | 1e-12 relative | 2.0e-16 |
| on the spin axis, 2 points | 1e-10 relative, finite | 1.0e-12 (the reference is taken 1e-12 rad off the axis), all finite |
| below the reference sphere, 2 points (6,000 km and 3,000 km from the centre) | finite; 1e-10 relative (acceleration), 1e-12 (potential) | all finite; acceleration 2.2e-15 (at 3,000 km; 2.0e-16 at 6,000 km), potential 6.5e-16 (at 3,000 km; 2.2e-16 at 6,000 km) |
| each degree, and a cut in order (88 rows) | 1e-10 relative | 1.5e-16 |
| gradient of the potential | 1e-9 relative | 8.1e-12 |
| divergence | 1e-9·GM/r³ | 6.4e-12·GM/r³ |
| J2 alone against `gravityJ2`, 2,000 points | 1e-13 relative | 4.5e-16 |
| J2 to J4 against `gravityAcceleration`, 2,000 points | 1e-13 relative | 2.1e-16 |
| `zonalField`: C̄(2,0), C̄(3,0), C̄(4,0) | 1e-15 relative | 0 |
| truncation: degree 0 and 1 against the central term | 1e-15 relative | 5.7e-16 |
| truncation: degree 21, order above degree, −1, 2.5 | NaN everywhere | pass |
| a non-finite input, and r = 0 | NaN everywhere | pass |

## The two deliberate breaks

Each made once, the test file run once, then undone; after each restore 11 of 11 pass. They were made on the 11 cases of b05e951, before the review round added two; they were not made again.

1. `radius` of `EGM2008_20` set to 6,378,137. Five cases failed: `the table is the source's` (expected 6378137 to be 6378136.3), `acceleration equals the 40-digit evaluation` (2.2e-10 at the first point), `potential equals the 40-digit evaluation` (7.3e-11), `on the spin axis` (6.0e-10), `each degree, and a cut in order` (3.0e-10 at degree 2). Six passed: the gradient and divergence case, the two zonal cases and `zonalField` (they use their own fields or compare the module with itself), truncation (central term only, with the field's own GM) and the non-finite case.
2. The sign of every S̄ term in the two sums flipped (`s = -f.s[...]` in the acceleration, `- f.s * w` in the potential). Four cases failed: `acceleration equals the 40-digit evaluation` (1.9e-5), `potential equals the 40-digit evaluation` (4.2e-6), `on the spin axis` (5.6e-6), `each degree, and a cut in order` (1.3e-5 at degree 2). Seven passed: the table case (the table is untouched), the gradient and divergence case (the module agrees with itself), the zonal cases (S̄ is 0 there), truncation and the non-finite case.

## Runs (Node v22.23.5)

- `npx vitest run tests/astro-gravity.test.ts`: 11 of 11 pass at b013c8d; 13 of 13 at 1098d2b, after the review round's two cases.
- `npm run typecheck`: clean.
- `select-checks.mjs --files src/astro/base/gravity.ts src/astro/base/egm2008-20.ts tests/astro-gravity.test.ts`: `unit (8/373)`, `browser (0/54)`, `heavy (0/34)`, `sixdof-fleet (0/6)`. Its eight unit files, `npx vitest run tests/architecture.test.ts tests/astro-frames.test.ts tests/astro-geodesy.test.ts tests/astro-gravity.test.ts tests/astro-time.test.ts tests/bundle-budget.test.ts tests/privacy-inventory.test.ts tests/repo-hygiene.test.ts`: 83 of 83 pass at b013c8d (not run again in the review round; there only the gravity test, 13 of 13, and `tests/repo-hygiene.test.ts` were run).
- `npx vite build && node scripts/bundle-budget.mjs`: `bundle budget: ok`, initial load 8 files, 3766.2 KB, 1144.3 gzip, 932.6 brotli. Nothing outside `src/astro` imports the two modules (checked by search), so the bundle cannot have changed.

## Size

Minified alone with esbuild 0.28.2 (`--minify --format=esm`): `gravity.ts` 2,148 bytes (1,066 gzip -9), `egm2008-20.ts` 9,071 bytes (4,306 gzip -9). The table is under the 30 kB at which it would become a data file.

## Diff size

The pull request passes 400 lines. `git diff --stat origin/main..HEAD` at 1098d2b, before this round's edit of the documents: 9 files, 2,120 insertions, no deletions. It splits as:

| Part | Lines |
|---|---|
| source modules (`gravity.ts` 130, `egm2008-20.ts` 101) | 231 |
| test (`tests/astro-gravity.test.ts`) | 196 |
| generator (`make_gravity_fixture.py`) | 168 |
| source excerpt (`EGM2008-to-20.gfc`) | 250 |
| generated fixture (`mpmath-gravity.json`) | 1,176 |
| documents (NOTICE.md 31, this report 61, the fragment 7) | 99 |

The review round's commit adds 24 lines and removes 6, in this report and the fragment. The reason for passing 400: the coefficient table (101 of the source lines, data copied from the source), the source excerpt, committed unchanged so that its hash can be checked, and the fixture, written by its generator. The code proper, `gravity.ts`, is 130 lines.

## Review round

The independent review found no defect in the code. It found two cases missing (a point below the reference sphere, and the table entry by entry against the excerpt), questioned the NOTICE entry's account of ICGEM's imprint, and found this report's line count counting only the implementer's commit. Commits: b05e951 (reference: excerpt, generator, fixture, failing test, NOTICE entry), b013c8d (implementation, report, fragment), 1098d2b (reference: the `below` block of the fixture and its generator lines, the two cases `below the reference sphere the series is still summed` and `every entry is the source's`, and NOTICE's imprint paragraph with the open question put to the owner). This round's commit changes only this report and the fragment: the two new cases' measurements, the run counts, the pull request's line count and its reason, and the extreme-distance line below. The code is unchanged; the two new cases pass on it as committed in b013c8d.

## Not checked

- The agency's own terms for EGM2008: its page (earth-info.nima.mil, earth-info.nga.mil) could not be reached on 2026-11-27, as NOTICE.md says. The package was held unpublished for them. On 2026-11-28 the agency's main site was read (NOTICE.md quotes it), the model's own page was still unreachable, and the owner ruled that the package be published on what NOTICE.md states (DECISIONS, "Decided 2026-11-28"). The model's own page remains unread.
- The full default, heavy and fleet suites (not selected for this change). No browser run: the app does not call the modules.
- Points other than the fixture's, the 2,000 points of the zonal cases and the finite-difference stencils around the 16 points; in particular nothing between the reference sphere and 300 km, and nothing beyond 35,786 km, is compared with a reference; below the sphere only the two points at 6,000 km and 3,000 km are.
- At a finite but extreme distance the result has no meaning and nothing tests it: the reviewer measured NaN at |r| = 1e-100 m, where (R/r)^21 overflows (about 1e144 at 1 m), and 0 at 1e160 m. The task's "still summed and finite" is pinned at 6,000 km and 3,000 km only.
- The zero-tide C̄(2,0) and any time-variable term: not part of this model choice.
- Speed: not measured.
