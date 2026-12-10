# P3-E0: the calendar, held to ERFA bit for bit, and one state in every frame

The work package is Task 1 of [S20-phase3-3A.md](../plan/S20-phase3-3A.md). The reference author's commit `849496c` holds the reference side (the two generators, the two fixtures and the two test files); this report covers the implementation. The implementer was not blocked.

## What was built

- `src/astro/tools/calendar.ts` (132 lines): `calendarOf`, `jd2OfCalendar`, `isoOf` and `parseIso`, written from steps 1 to 17 of the plan in their printed order of operations (compensated split of the two parts, rounding of the time of day with halves away from zero, the carry across midnight, the day algorithm, the field checks of `jd2OfCalendar`, the two text forms). It imports only the type `Jd2` of `../base/time`. `NOTICE.md` names it in the ERFA row and in the list under the licence text, as following `jd2cal.c`, `cal2jd.c`, `d2tf.c`, `d2dtf.c` and `dtf2d.c` operation for operation.
- `src/astro/tools/views.ts` (72 lines): `timeViews`, `fromGcrf`, `toGcrf`, `stateViews` and `rswComponents`. Each view is the base's function or one of its matrices applied (TEME as inertial, ITRF by `gcrfToItrfState` and `itrfToGcrfState`, the geodetic point by `geodeticFromEcef`, the axes by `rswBasis`). The one thing it adds is the bad-input rule: a non-finite number in the state, the vector, the instant, `dut1` or any of the 56 numbers of the frames, or a frame name that is none of the four, gives NaN in every number returned. Nothing throws.
- Together 204 lines, under the 400 the plan names. No file of the app imports either module (`grep -rn "astro/tools" src/ | grep -v "^src/astro/tools"` prints nothing).

## Authorization

The plan's global constraint 13 rests on the owner's answer to question 2 of [S20-phase3.md](../plan/S20-phase3.md) section 6, option ก. ("a 3A package that adds files only, with its D-64 hash shown equal to main's, may merge while W-L is open, and W-L's session is told"). DECISIONS.md, "Decided 2026-12-10 (the S20 track: two answers for Phase 3's stage 3A; chat)", records the answer verbatim as "ข้อ 2 ให้ merge ได้" (question 2: may merge). The implementer's brief quoted it as "2.ก" under the heading "Decided 2026-12-10, later"; no such heading or wording is in `docs/DECISIONS.md` at `origin/main` (`b168cee`), so the quotation here is the file's. The authorization of the four packages under D-65 is the owner's answer to question 13, "ข้อ 13 เอา ก." (a new session holds the orchestrating role for stage 3A), in the same section of DECISIONS.md. The conditions are the question's own: files added only, the D-64 hash equal to main's, W-L's session told at the merge.

## Worst measured difference per case

Measured by a throwaway script over the rows the tests read (bundled with the repository's rolldown and run with Node; not committed).

| Case | Bound | Measured worst |
|---|---|---|
| fields equal ERFA's | `toBe`, 67,200 comparisons (700 instants x 4 splits x n of 0, 3, 6, 9 x 6 fields) | 0 differing (the test passes) |
| the hand cases | `toBe`, 23,400 comparisons (390 instants x 10 decimals x 6 fields) | 0 differing |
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
- `npx vite build && node scripts/bundle-budget.mjs`: `bundle budget: ok`. Groups: `index-*.js` 2116.5 kB of 2151.5, `index-*.css` 182.0 of 182.5, `flight.worker-*.js` 4.5 of 5.0, initial load 34 files 3909.5 kB. The sizes were not compared with a build of `origin/main` in a second worktree: the only files that changed under `src` are not imported by anything, and the budget script is the check.
- D-64 hash: `node scripts/verification/d64-hash.mjs HEAD` (taken on `849496c`, before this package's commit, with the modules in the tree) f7502372ceca0ca04dbb355d560e808ddb38990ab734d40dbb49edb51027f9d2; `node scripts/verification/d64-hash.mjs origin/main` (`b168cee`) f7502372ceca0ca04dbb355d560e808ddb38990ab734d40dbb49edb51027f9d2. Equal.

## Not checked

- Any engine but this Node's V8 (Node 22.23): the bit-for-bit cases depend on IEEE doubles and on `Math.floor`, which every engine does the same way, but no other engine ran.
- ERFA beyond the fixture: the 700 instants, 390 hand instants, 700 parts and 8 refused dates are all that was compared; the ERFA sources were not read.
- The handling of text the tests do not name (for example a text with a very long fraction) follows the printed steps only.
- The pull request number, its CI run and the telling of W-L's session at the merge, which the orchestrating session adds.
- The default, heavy, fleet and browser suites (not selected).
