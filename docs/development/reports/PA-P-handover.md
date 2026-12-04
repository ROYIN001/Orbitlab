# PA-P: hand-over to the session that finishes it (2026-12-04)

> **Updated 2026-12-04, after the owner's correction** ([DECISIONS](../../DECISIONS.md), "Decided 2026-12-02", the last rows): steps 1 and 2 below were done by the session that wrote this (`02b4eb6`, and the commit that applies the texts and re-records `tests/fixtures/i18n/eo-i18n-1.json` by its own procedure); the new session resumes at step 3. The D-64 hash given below is out of date: `b134ab9` corrected comments in two hashed files (`src/design/satellite-spec.ts`, `src/orbit/reentry.ts`); recompute it on the final head.

Written by the S20 audit follow-up session (`session_01JPSDq8ApGACz8QhZyrvusX`) at the owner's instruction: that session had grown long, and the owner asked for the single heavy and fleet run to be made in a new session. **You answer the owner in Thai; repository files are in English; no AI model name in any committed file, commit message, PR title or body.** The owner's standing preferences: slowly and correctly; the fewest runs; few questions; a failure is diagnosed, never run again to get a green; never merge during a Pages run; never loosen a bound after a result; a re-record table, a size ceiling, wording and scope are the owner's.

## Read first
1. `docs/development/HANDOVER-S20.md` (section 5, the traps) and `docs/development/VERIFICATION.md` (the change map, the fragment, how the heavy and fleet suites are dispatched and their evidence recorded for the D-64 hash).
2. `docs/development/plan/S20-audit-followup.md` (the plan of this track: PA-T, PA-R merged; PA-P this branch; PA-D the documents owed after it).
3. `docs/DECISIONS.md`, "Decided 2026-12-02": every answer of the owner on this track, the last rows above all.
4. `docs/development/reports/PA-P-rerecord-2.md` (the signed table) and `PA-P-propagator.md` (the package report; long: read the Task 9 sections and the freeze), `docs/VALIDATION.md` §6a (the register of limits R-01 to R-23, which the owner asked for by name), `docs/development/reports/PA-P-texts.md` (the six texts), `docs/development/reports/stage2-preflight-crash-2026-12.md`.

## State of the branch `claude/s20-pa-p-s1`
- The source under `src/astro/propagate/` is frozen (arithmetic of `4f0f5fc`; comments `4af0c5f`). Five independent reviews passed it; the re-record was reviewed value for value. Main (`8521107`) is contained in the branch. No pull request exists yet.
- The whole default suite was run once after the re-record: 11,207 tests, one failing: `tests/bundle-budget.test.ts` (the precache sum). The owner has decided it (below).
- D-64 hash at `6692270`: `7f29903ab97001252ff50eccd91a485dcfa2fdd2667c6703ffd40317b5e145af` (it will be the same unless a hashed file changes; check with `node scripts/verification/d64-hash.mjs`).
- Not run by anyone on this source: `tests/heavy/reentry-agencies.test.ts` after its edit (30-day count 81 → 80; it was measured on the frozen source before the edit: 80 / 85 / 79), the rest of the heavy suite, the fleet suite, the browser journeys (`tests/browser/journeys/recheck.mjs` was edited for the new tolerance and not run).

## What is left, in order
1. `budgets.json`: `precache` 12,622 → 12,706 kB, as the owner decided (option ข), with the named reason where the file and its test record reasons. Then `tests/bundle-budget.test.ts` passes.
2. The six texts of `PA-P-texts.md`, applied exactly as drafted in en, ru and th, with the owner's three choices: `life.f.j3j4` is NOT changed (form B); the plain phrase for the zonal part, not the textbook term; the CZ-5B debrief gains the added sentence about 17 minutes. Then any test that reads those strings. Also `docs/VALIDATION.md` §9 still says "+8.0 %" / "+8.046 %" for NAPA-2 (now +18.41 %): correct it.
3. The change fragment `changes/claude-s20-pa-p-s1.md` in this repository's form (it needs the PR number and the CI run: see how #298 and #299 did it), then open the pull request (the owner agreed to pull requests for this work), body from the repository's template, and let CI run. CI must be green.
4. **The heavy and fleet suites, once, on the final head**, dispatched the way VERIFICATION.md says, after CI is green and nothing more will change. The change map selects all 34 heavy and 6 fleet files for this package. This is the one run the owner allowed ("run once when everything is fixed"). A failure is diagnosed and reported to the owner; it is not run again to get a green.
5. Merge (rule "2.ก": the session merges its own PR when CI is green, the independent reviewer has passed and its own gate is done; squash, by `gh api -X PUT repos/royin001/orbitlab/pulls/N/merge`), never during a Pages run. The merge starts a Pages run, which also publishes PA-R (`8521107` is "merged, not published": its Pages run failed in `stage2-preflight`, "Target crashed", K1-83; the owner chose to record it and change nothing; at the recent rate a Pages run fails that way about one time in fourteen; if it does, record it and report, do not re-run).
6. Tell the owner plainly that PA-P is merged and that W-L can be released, and tell W-L's session (draft PR #292, another session's work: do not touch it) which files changed and the new D-64 hash, and the two things its plan does not know: the step schedule's first-order element (register R-06) and the 82 to 86 km temperature miss of PA-T.
7. PA-D, after the merge, documents only: I5, I6 (a one-page summary of W-O's re-record for the owner; an unreviewed draft exists only in the old session's scratch space and may be lost), I8, the PHYSICS statements for M4 to M6 (register R-23).

## Not to do
No change under `src/astro/propagate/`; no re-record beyond the signed table; no new term; nothing from the register is built without the owner asking; W-L's files and PR #292 are not touched.
