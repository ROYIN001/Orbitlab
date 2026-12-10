# P3-E2: relative motion, held to the exact linearization

The work package is Task 3 of [S20-phase3-3A.md](../plan/S20-phase3-3A.md). The reference author's commit `a55cbc93` holds the reference side (the generator `make_relative_fixture.py`, the fixture `mpmath-relative.json` and the failing test `tests/astro-tools-relative.test.ts`); this report covers the implementation (Steps 3 to 6). The package stopped once as blocked: the task's text and the test counted 20 entries outside the in-plane 4 × 4 and the cross-track 2 × 2, where there are 16 (36 − 16 − 4), so the test's own length assertion could not pass; the orchestrating session ruled that the count is 16, the reference author corrected the test in `243e7348` (the length assertion and the constant's name only), and no bound changed. No test, fixture or generator was edited by the implementer.

## What was built

- `src/astro/tools/relative.ts` (168 lines after the review round; 167 before it): `relativeState`, `absoluteState`, `cwMatrix`, `yaMatrix` and `relativeKepler`, with the type `Rel6`, as the task's interface gives them. It imports `State` and `rswBasis` of `../base/frames`, the type `V3` of `../base/geodesy` and `keplerUniversal` of `../base/kepler`; nothing from `../propagate`. No file of the app imports it (`grep -rn "astro/tools/relative" src/ | grep -v "^src/astro/tools"` prints nothing).
- It was written from the task's text alone: the frame and the state as it defines them, the Clohessy–Wiltshire matrix as printed row by row, and formulas (1) to (10) as printed. The Yamanaka–Ankersen paper was not consulted, no library's source was read, and neither the evidence folders nor the generator were opened.

How it works:

- **The frame.** `rswBasis` of the target gives r^, s^, w^; the rate of turning is |r_t × v_t| / |r_t|² about w^. A target with r = 0 or r × v exactly zero has no frame and gives NaN in every number, decided before `rswBasis` is called (the base would give NaN there too).
- **The change of coordinates.** With d = x r^ + y s^ + z w^, ω × d = ω (x s^ − y r^), so the rate is formed in the frame's own components: vx = r^·Δv + ω y, vy = s^·Δv − ω x, vz = w^·Δv, with Δr and Δv the plain differences of the doubles (exact for close states). `absoluteState` undoes it: the inertial difference along r^ and s^ is (vx − ω y, vy + ω x), and each of r_c and v_c is the target's vector plus the sum along the three axes.
- **`cwMatrix`.** The six printed rows, with 1 − cos(n dt) as 2 sin²(n dt / 2). Guards first (a non-finite n or dt, n ≤ 0: NaN in all 36), then dt = 0 gives the identity. A matrix with a non-finite entry in it (finite inputs whose entries overflow, such as n = 1e-300, dt = 1e308) is returned as NaN in all 36 numbers, as `yaMatrix` does (added in the review round).
- **`yaMatrix`.** Guards first (a non-finite number, mu ≤ 0, |r0| or |r0 × v0| not above 0, 2/|r0| − |v0|²/mu not above 0), then dt = 0 gives the identity; then formulas (1) to (4) once, with r1 the position of `keplerUniversal(target, dt, mu)`, and (5) to (9) applied to each unit state as (10) says: four in-plane columns written into rows and columns 0, 1, 3, 4, two cross-track columns into 2, 5. The array starts as 36 literal zeros, so the 16 entries outside the two blocks are never computed and are exactly 0. A non-finite entry (the base's step failing) makes the whole answer NaN.
- **`relativeKepler`.** The chaser by `absoluteState`, both flown by `keplerUniversal`, then `relativeState` at the end; guarded for a non-finite input, mu ≤ 0 and a target with no frame.

## Authorization

The four packages of the 3A plan were authorized by the owner on 2026-12-10, in answer to the question "2. การอนุญาตตาม D-65" put with lettered options, verbatim "2.ก" (part of the one message "1.ก 2.ก 3.ก") ([DECISIONS.md](../../DECISIONS.md), "Decided 2026-12-10, later (the S20 track: stage 3A's orchestrating session, its merging rule, its authorization and its first task; chat)"). The merging rule of the plan's global constraint 13 (files added only, the D-64 hash equal to main's, W-L's session told at the merge) is the owner's answer to question 2 of S20-phase3 section 6, option ก.

## Worst measured difference per case

Measured by a throwaway script over the cases each test reads, with the test's own measures (form S with the case's stored n; fractions of the separation; steps of a double; metres and m/s); the script was not committed. "Text" is the figure the task's text quotes for the fixture's cases.

| Case | Bound | Measured worst | Text |
|---|---|---|---|
| the fixture is whole | the counts | passes (does not read the module) | |
| Clohessy–Wiltshire equals the exact linearization | S ≤ 1e-13 | 3.82e-15 (cw[22], the Earth at a = 42,164 km, n dt 10π) | 3.8e-15 |
| the printed zeros are zeros | `=== 0` | 0 in all 16 entries of 48 + 368 matrices | |
| the eccentric matrix, e ≤ 0.728312 | S ≤ 1e-11 | 4.91e-13 (ya[147], the Earth at a = 42,164 km, e 0.728312, 60°, 10π) | 4.9e-13 |
| the eccentric matrix, e = 0.9 | S ≤ 5e-10 | 8.27e-12 (ya[75], the Earth at perigee 6,778 km, 60°, 10π) | 8.3e-12 |
| backwards in time | S ≤ 1e-11 | 2.33e-15 (yaBackwards[5], the Moon at perigee 1,838 km, −7.3) | 2.2e-15 |
| a zero span is the identity | `toBe` | identity, both functions, four targets | |
| a circular target gives Clohessy–Wiltshire | S ≤ 2e-12 | 1.15e-13 (ya[259], the Moon at a = 5,000 km, 10π) | 1.15e-13 |
| relativeState, position | 4e-15 of the separation | 2.99e-16 (coordinates[18]) | 3.6e-16 (pre-check) |
| relativeState, rate | 4e-15 of (ω sep + \|Δv\|) | 2.36e-16 (coordinates[37]) | 2.9e-16 (pre-check) |
| absoluteState, position | 16 steps at \|r_t\| | 0.50 steps (coordinates[89]) | 0.50 |
| absoluteState, velocity | 64 steps at \|v_t\| | 2.45 steps (coordinates[117], the Moon at a = 5,000 km, 1,000 km) | 2.23 |
| round trips, chaser → rel → chaser | 16 and 64 steps | 1.50 (position) and 2.31 (velocity) | 1.50 and 3.40 |
| round trips, rel → chaser → rel | 16 and 64 steps | 1.12 (position part) and 2.29 (rate part) | 1.12 and 2.45 |
| the exact two-body answer, e ≤ 0.1 | 2e-5 m, 2e-9 m/s | 8.10e-7 m (kepler[41]), 1.35e-10 m/s (kepler[20]) | 8.1e-7 m, 1.35e-10 m/s |
| the exact two-body answer, e = 0.728312 | 5e-4 m, 2e-7 m/s | 9.50e-7 m, 9.03e-11 m/s (kepler[26], 10 m radial, 5 revolutions) | 9.5e-7 m, 9.0e-11 m/s |
| mu is used | the bounds above | the Moon's 180 + 4 + 24 + 72 cases inside them | |
| not an ellipse, and a bad mean motion; a non-finite input | pass or fail | pass | |

Every figure is within a few per cent of the text's, or below it, but one: the velocity of `absoluteState`, 2.45 steps against the text's 2.23 (bound 64). The text quotes 2.23 from the pre-check's measuring device; the reviewer found the two to be √6 against √5 steps, one component rounded one step differently, against a bound of 64.

## The deliberate breaks

Each made once on the module in the tree, the test file run, a throwaway tally taken with the test's bounds, then restored (the saved copy compared with `diff`: no difference; the file then passes 14 of 14).

1. **The two `2s` entries of `cwMatrix` with their signs flipped** (row 4's `2s` and row 5's `−2s`): 3 of 14 failed, `Clohessy–Wiltshire equals the exact linearization` (first cw[0], S = 4.0e-6), `a circular target built from a state gives Clohessy–Wiltshire` (first ya[0]) and `mu is used` (through the circular row, first ya[168]). Tally: 32 of the 48 `cw` cases fail, every n dt but π, 2π, 4π and 10π, as the text says; 24 of the 48 circular-target cases fail, those of n dt 1e-3 and 0.7 (at 2π and 10π sin(n dt) is nearly 0).
2. **J = n·dt in `yaMatrix`, n the mean motion, in place of k·dt**: 3 of 14 failed, `the eccentric matrix equals the exact linearization`, `backwards in time` and `mu is used`. Tally: 264 of the 360 `ya` cases fail, exactly those with e ≥ 0.01 (e of 0.01, 0.1, 0.3, 0.728312 and 0.9), none with e ≤ 1e-8; all 8 `yaBackwards` fail; the `cw` and circular rows pass. As the text says.
3. **ω × (r_c − r_t) left out of `relativeState`**: 4 of 14 failed, `relativeState equals the many-digit one`, `round trips`, `the exact two-body answer` and `mu is used`. Tally: the rate of all 120 `coordinates` cases fails (the position of none); both round trips fail on all 120; the rate of all 144 `kepler` cases fails and the position of none (the chaser is still formed by the unbroken `absoluteState`). As the text says.

## Runs (once each before hand-off)

- `npx vitest run tests/astro-tools-relative.test.ts`: 1 file, 14 of 14 pass (after the reference author's correction `243e7348`; before it, 13 of 14, the failing one being the test's own count of 20).
- `npm run -s typecheck`: clean.
- `select-checks.mjs` for the six files of this branch (the module, the test, the generator, the fixture, this report and the fragment) lists 25 unit files. Run on exactly those files: 240 of 240 pass (25 files, 281 s). The run was made with the module in the tree and before this report and the fragment were written, so `repo-hygiene.test.ts` did not see those two Markdown files.
- `npx vite build && node scripts/bundle-budget.mjs`, each in its own git worktree with `node_modules` linked (removed afterwards): the head (`243e7348` with this module added) and `origin/main` (`68549b22`). `bundle budget: ok` on both, every group's raw and gzip size equal (for example `index-*.js` 2116.5 kB of 2151.5, `other chunks` 2363.2 of 2368.0, `precache` 12426.6 of 12706.0, `precache code` 11307.8 of 11312.0). The only differences are in the brotli column, by 0.1 kB in four rows (`index-*.js` 509.5 against 509.4, `structure-*.js` 69.7 against 69.6) and 0.2 kB in three (`precache` 6112.4 against 6112.2, `precache code` 5979.5 against 5979.3, `initial load` 987.3 against 987.1), and in the manifest hash and the names of four chunks: the build stamps the commit's short SHA into the bundle.
- `grep -rn "astro/tools/relative" src/ | grep -v "^src/astro/tools"`: prints nothing.
- D-64 hash: `node scripts/verification/d64-hash.mjs HEAD` on `77632c52` (the commit of the module, before this line was added in a second commit that changes only this report, which the script does not reach) f7502372ceca0ca04dbb355d560e808ddb38990ab734d40dbb49edb51027f9d2; `node scripts/verification/d64-hash.mjs origin/main` on `68549b22` f7502372ceca0ca04dbb355d560e808ddb38990ab734d40dbb49edb51027f9d2. Equal (336 files on both).

## Size

`node_modules/.bin/rolldown src/astro/tools/relative.ts --format esm --minify -d <dir>` (rolldown 1.2.8, from the repository root): 9,438 bytes of source, 6,564 bytes minified (2,886 gzip -9), after the review round (before it: 9,288, 6,524 and 2,877). The bundle holds the module with what it takes from the base, `keplerUniversal` and `rswBasis` with their helpers, so it is not comparable with `lambert.ts`'s 4,315 bytes, which import nothing. Nothing in `src` imports it, so the app's bundle cannot change.

## Review round

The reviewer (a seat that wrote none of it) checked all 36 entries of `cwMatrix` and formulas (1) to (10) symbol for symbol, and found no fixture-specific code. It made 25 breaks, of which 23 were caught, every one named in its brief. It re-derived nine stored cases with a 120-digit Kepler step and differences of its own (equal to the storage limit of 17 digits), and probed 55 seeded cases of its own (Mars, Jupiter, the Sun; e to 0.95; to 30 revolutions): worst S 7.7e-12 at e = 0.8 after 30 revolutions, and 1.05e-11 at e = 0.95, beyond where the bounds are stated. It found two gaps in the tests: no `relativeKepler` case with a negative span (a module flying |dt| passed), and no `yaMatrix` span shorter than 1e-3 s; the reference author adds cases for both after this commit. And it found four small items, each ruled on by the orchestrating session: the doc comment of `yaMatrix` still said "the 20 entries" (now 16); `cwMatrix` with finite inputs whose entries overflow returned a mix (n = 1e-300, dt = 1e308 gave −Infinity in one entry and 35 finite ones), now NaN in all 36 by the text's added rule "a matrix with a non-finite entry in it is returned as NaN in all 36 numbers", which changes no number where all 36 entries are finite; the range of |r_t| over which ω is formed (no code change; see Limits); and two corrections to this report (the source of the text's 2.23 steps, and the span of the base's Kepler step in Limits, now what was run).

After the fix: `npx vitest run tests/astro-tools-relative.test.ts`, 14 of 14 pass; `npm run -s typecheck`, clean; `cwMatrix(1e-300, 1e308)` is NaN in all 36; every figure of the worst-per-row table was measured again with the throwaway script and is unchanged.

## Limits

- **The eccentricity.** The bounds are stated, and the matrices measured, for e ≤ 0.9. η² = 1 − q1² − q2² is formed as printed and loses digits as e approaches 1, and the coefficients carry 1/η²; the accuracy falls towards e = 1 (at e = 0.9 the worst S is already 17 times that of e ≤ 0.728312). A parabola or a hyperbola is refused (NaN).
- **`relativeKepler` inherits `keplerUniversal`'s contract**: a chaser with r parallel to v is outside it; its noise is that of two independent Kepler steps whose difference is taken, about 1e-6 m for these spans and up to 5e-5 m at e = 0.728312 on the pre-check's wider grid; a span beyond what the base carries is not defined: of the spans run, dt = 1e15 s gives finite numbers and dt = 1e300 s gives NaN in every number; nothing between was tried.
- **The range of |r_t|.** ω is formed as |r_t × v_t| / (r_t · r_t), which overflows above |r_t| ≈ 1.3e154 and underflows below ≈ 1.5e-154: at |r_t| = 1e160 `relativeState` returns with ω = 0, and at 1e-170 a valid target is refused (NaN). No physical case comes near either; changing the expression would move the last bits of every answer, so it stays (the orchestrating session's ruling in the review round).
- **The change of coordinates** is accurate relative to the separation; `absoluteState` and a round trip are limited by one step of a double at |r_t| and |v_t|, so a separation below a few steps at |r_t| (about 1e-8 m at the Earth's radius) is not carried.

## Not checked

- Yamanaka and Ankersen's paper: not consulted; the module follows the formulas as the task prints them.
- Spans beyond the fixture's (more than five revolutions; n dt beyond 10π or below 1e-6) and targets beyond e = 0.9.
- Any engine but this Node's V8 (Node 22.23).
- The telling of W-L's session, which is made at the merge. (Added by the orchestrating session: the pull request is #311; CI run 48654670732 on `c193646a`, attempt 1, every job green; the D-64 hash of that head is `f7502372ceca0ca04dbb355d560e808ddb38990ab734d40dbb49edb51027f9d2`, main's. An earlier run, 48651861182 on `82e355a8`, lost one browser job to a runner whose apt read no Ubuntu list, before any journey ran, and was cancelled when main was merged in; it was not re-run.)
- The default, heavy, fleet and browser suites (not selected).

## Added at the gate (the orchestrating session)

- After the review round the reference author added two blocks to the fixture and one case to the test (commit `43fac350`): 16 backward two-body answers (`keplerBackwards`) and 8 matrices over a very short span (`yaShort`), each measured first with the pre-check's device (9.9e-8 m and 2.3e-11 m/s; S 1.55e-15) and held to the bounds the plan already had. The task's test file is then 15 of 15, where the sections above say 14 of 14.
- A second look at the fix round found all six findings addressed and made five more breaks. One passed every test: a check in `cwMatrix` that returned NaN whenever |n dt| is above 1e3. No case holds a span of a circular target beyond 10 pi (the gate's own set goes to 60), so a finite answer for a very long span is read from the code, not held by a test.
- The gate's held-out set (seeded; the Earth, the Moon, Mars and Jupiter): 140 eccentric matrices to e = 0.9, S 7.0e-14 for e up to 0.728312 and 2.5e-13 above; 40 Clohessy–Wiltshire matrices, 4.1e-15; 60 coordinate cases, 3.5e-16 of the separation, 0.40 and 1.12 steps; 48 two-body answers, 8.7e-5 m at worst, about Jupiter at a radius of 1.8e9 m, which is 4.8e-14 of that radius (the plan's bounds in metres are stated for the fixture's Earth and Moon orbits). Across the fix round the module's 348 outputs on that set were compared before and after: bit for bit the same.
