# P3-E0: the calendar, held to ERFA bit for bit, and one state in every frame

The work package is Task 1 of [S20-phase3-3A.md](../plan/S20-phase3-3A.md). The reference author's commit `849496c` holds the reference side (the two generators, the two fixtures and the two test files); this report covers the implementation. The implementer was not blocked. A review round followed (below).

## What was built

- `src/astro/tools/calendar.ts` (132 lines): `calendarOf`, `jd2OfCalendar`, `isoOf` and `parseIso`, written from steps 1 to 17 of the plan in their printed order of operations (compensated split of the two parts, rounding of the time of day with halves away from zero, the carry across midnight, the day algorithm, the field checks of `jd2OfCalendar`, the two text forms). It imports only the type `Jd2` of `../base/time`. `NOTICE.md` names it in the ERFA row and in the list under the licence text, as following `jd2cal.c`, `cal2jd.c`, `d2tf.c`, `d2dtf.c` and `dtf2d.c` operation for operation.
- `src/astro/tools/views.ts` (72 lines): `timeViews`, `fromGcrf`, `toGcrf`, `stateViews` and `rswComponents`. Each view is the base's function or one of its matrices applied (TEME as inertial, ITRF by `gcrfToItrfState` and `itrfToGcrfState`, the geodetic point by `geodeticFromEcef`, the axes by `rswBasis`). The one thing it adds is the bad-input rule: a non-finite number in the state, the vector, the instant, `dut1` or any of the 56 numbers of the frames, or a frame name that is none of the four, gives NaN in every number returned. Nothing throws.
- Together 204 lines, under the 400 the plan names. No file of the app imports either module (`grep -rn "astro/tools" src/ | grep -v "^src/astro/tools"` prints nothing).

## Authorization

The four packages of the 3A plan were authorized by the owner on 2026-12-10, in answer to the question "2. การอนุญาตตาม D-65" put with lettered options, verbatim "2.ก" (part of the one message "1.ก 2.ก 3.ก"): all four tasks, one at a time, the next opened when the one before has merged ([DECISIONS.md](../../DECISIONS.md), "Decided 2026-12-10, later (the S20 track: stage 3A's orchestrating session, its merging rule, its authorization and its first task; chat)"; that section reaches main with pull request #306). The merging rule of the plan's global constraint 13 (files added only, the D-64 hash equal to main's, W-L's session told at the merge) is the owner's answer to question 2 of S20-phase3 section 6, option ก.

## Worst measured difference per case

Measured by a throwaway script over the rows the tests read (bundled with the repository's rolldown and run with Node; not committed).

| Case | Bound | Measured worst |
|---|---|---|
| fields equal ERFA's | `toBe`, 67,200 comparisons (700 instants x 4 splits x n of 0, 3, 6, 9 x 6 fields) | 0 differing (the test passes) |
| the hand cases | `toBe`, 29,580 comparisons (390 hand instants and 103 edge instants, each x 10 decimals x 6 fields: 23,400 and 6,180) | 0 differing |
| the parts equal ERFA's | `toBe`, 1,400 comparisons (700 x a, b) | 0 differing |
| the instant and back | 7e-10 s | 4.99e-10 s |
| each view is the base's own function, one instant in every scale | `toBe` | passes (294 states, 50 instants) |
| there and back | 1.5e-14 relative | position 5.3e-16 (EME2000), 8.6e-16 (TEME), 8.3e-16 (ITRF); velocity 3.8e-16, 1.19e-15, 8.6e-16 |
| EME2000 against a second tool | 5e-7 m, 1e-10 m/s | 3.0e-8 m, 5.5e-12 m/s |
| ITRF against a second tool | 9.7e-9 relative, 1.5e-3 m/s | 2.54e-9 relative, 1.51e-4 m/s |
| the geodetic point against a second tool | 9.7e-9 rad, 5e-4 m | 2.54e-9 rad (latitude), 2.11e-9 rad (longitude x cos lat), 5.2e-5 m |
| TEME against Skyfield | 0.2 m | 2.14e-2 m, both directions |
| components along the orbit's axes | 1e-14 relative to \|d\| | 6.3e-16 |
| along-track is not along the velocity | 1e-11 m | passes (not measured to a figure) |

The bad-input cases pass as pass-or-fail cases.

## The deliberate breaks

Each made once on a copy of the module in the tree, the two test files run, then restored (`cmp` against the saved copy shows no difference).

1. Calendar, truncating at step 6 (`Math.floor` for `nint`): 5 of 10 calendar cases failed, 15 of 20 passed in all. Failed: `fields equal ERFA's`, `the hand cases`, `the text and back`, `the instant and back`, `outside the range`.
2. Views, the frame bias left out of `'eme2000'` (the identity in its place, so the GCRF numbers come back): 2 failed, 18 passed. Failed: `each view is the base's own function`, `EME2000 against a second tool`.
3. Views, `f.gcrfToItrf` applied to the velocity instead of `gcrfToItrfState` (on the way out only; `toGcrf` unchanged): 3 failed, 17 passed. Failed: `each view is the base's own function`, `there and back`, `ITRF against a second tool`.

After the restore both files pass again (20 of 20).

## Size

Each module bundled alone and minified by the repository's rolldown (ES module), from the repository root:

`node_modules/.bin/rolldown src/astro/tools/calendar.ts --format esm --minify -d <dir>` and the same for `views.ts`.

`calendar.ts`: 6,087 bytes of source, 2,434 bytes minified (1,273 gzip -9). `views.ts` with the base functions it uses (the frame matrices, the time scales, the geodesy): 4,346 bytes of source, 5,577 bytes minified (2,300 gzip -9). Nothing in `src` imports them, so the app's bundle cannot change.

## Runs (once each before hand-off)

- `npx vitest run tests/astro-tools-calendar.test.ts tests/astro-tools-views.test.ts`: 2 files, 20 of 20 pass (10 and 10).
- `npm run -s typecheck`: clean.
- `select-checks.mjs` for the eleven files of this branch (the two modules, the two tests, the three fixture files, `NOTICE.md`, this report and the fragment) lists 23 unit files. Run on exactly those files: 209 of 209 pass (23 files).
- `npx vite build && node scripts/bundle-budget.mjs`: `bundle budget: ok`, on the head and on `origin/main` built in a git worktree (removed afterwards), 28 budget rows each. Every group's raw size and every budget column are equal: for example `index-*.js` 2116.5 kB of 2151.5 on both, `index-*.css` 182.0 of 182.5, `flight.worker-*.js` 4.5 of 5.0, `other chunks` 2363.2 of 2368.0, `precache` 12426.6 of 12706.0, `precache code` 11307.8 of 11312.0, `initial load` 34 files 3909.5 kB, `textures` 3789.4 kB. The list of one: index-*.js, index-*.css, 12 worker groups (flight, tune, monte-carlo, ratings, readiness, reentry, lifetime, screening, attitude-tune, recheck, lifetime-altitude, requirement-trades), other chunks, precache, precache code, precache data/, author-view, check-view, workspace-content (js, css), structure (js, css), structure-en, structure-ru, ru, th, initial load, textures. The only differences between the two outputs are in the report-only gzip and brotli columns, by 0.1 kB in six rows (`index-*.js` gzip 630.7 on main, 630.6 on the head; `other chunks` brotli, `precache` brotli, `precache code` brotli, `check-view-*.js` gzip and `initial load` brotli likewise), and the manifest hash: the build stamps the commit's short SHA into the bundle (`vite.config.ts`, `__ORBITLAB_BUILD__`), so every chunk's file name hash changes with the commit. The multiset of file sizes in `dist` (without `SHA256SUMS`, `build-info.json` and `sw.js`) is the same on both (md5 of the sorted list equal), and the total, 33,111,807 bytes, is the same.
- D-64 hash, taken again after the review round (the script reads a commit's git objects, never the working tree, so the first figure of this report, taken on `849496c`, which held no module, is replaced): `node scripts/verification/d64-hash.mjs HEAD` on `0871a2c` (the reference author's review commit, which contains both modules) f7502372ceca0ca04dbb355d560e808ddb38990ab734d40dbb49edb51027f9d2; `node scripts/verification/d64-hash.mjs origin/main` on `b168cee` the same. Equal. The orchestrating session re-takes it on the final head.

## Review round

A reviewer (a seat that wrote none of it) found the code as the 17 steps and the views text have it and asked for no code change. It broke the module about thirty ways, one input or one constant at a time, and three breaks passed every test: step 5's inner condition `f > -2^-53` written as `f > 0` (a date a whole day early for a split with a part just under zero), step 12's integer rule removed, and `toGcrf('gcrf')` returning its input object. The reference author added cases for the three (commit `0871a2c`: an `edge` key of 103 instants in the calendar fixture, the integer rule and a negative second, and the new-object check for `toGcrf('gcrf')`). No source file changed in the round.

After it, `npx vitest run tests/astro-tools-calendar.test.ts tests/astro-tools-views.test.ts`: 2 files, 20 of 20 pass. Then the three breaks, each made once and restored (`git checkout` of the file; the tree is clean and the two files pass again, 20 of 20):

1. `f > -(2 ** -53)` written as `f > 0` in step 5: 1 failed, 19 passed: `the hand cases`.
2. The integer rule of step 12 removed (`every(Number.isInteger)` out): 1 failed, 19 passed: `refused texts and dates`.
3. `toGcrf('gcrf', ...)` returns its input object: 1 failed, 19 passed: `each view is the base's own function`.

The typecheck and the hand-off unit run of 23 files (209 of 209) were made before the review round; after it only the two test files were run again, since the round changed tests and a fixture and no source. The build, the budget and the hashes above were made after it.

## Not checked

- Any engine but this Node's V8 (Node 22.23): the bit-for-bit cases depend on IEEE doubles and on `Math.floor`, which every engine does the same way, but no other engine ran.
- ERFA beyond the fixture: the 700 instants, 390 hand instants, 700 parts and 8 refused dates are all that was compared; the ERFA sources were not read.
- The handling of text the tests do not name (for example a text with a very long fraction) follows the printed steps only.
- The telling of W-L's session, which is made at the merge. (Added by the orchestrating session: the pull request is #307; CI run 48587181150 on `c998303e`, attempt 1, every job green. Its gate, with a held-out set of its own, is in the pull request's text.)
- The default, heavy, fleet and browser suites (not selected).
