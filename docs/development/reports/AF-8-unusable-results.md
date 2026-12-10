# AF-8 — results that cannot be used are not shown as results / ผลที่ใช้ไม่ได้จะไม่แสดงเป็นผล

Package AF-8 of the audit fixes ([plan/AF-audit-fixes.md](../plan/AF-audit-fixes.md) §3), outside the waves. Two parts in one pull request. The Monte Carlo part is physics-job work: a second agent reviews it (D-25).

```yaml
package: AF-8
step: 1
branch: claude/p-af8-s1
family: AF
wave: outside waves
lane: P + O
items: [M-PHYSICS-086, M-ORBIT-071]
change_kind: bug-fix
execution_authorized: true
owner_authorization: {date: 2026-11-29, quote: "ลงทะเบียนแยกเป็นงานแก้ นอก wave เมื่อทำเสร็จจึงค่อยกลับไปทำงานตาม wave ต่อ", scope: "AF-1 to AF-9 (DECISIONS, Decided 2026-11-29, the audit fixes)"}
base_sha_verified_on: {sha: 21d5270a, date: 2026-11-30, recheck: "MonteCarloJob onerror replaces a dead worker with no cap; parseCdm takes COMMENT HBR as any number and checks covariances only for finite numbers; collisionProbability gives NaN for zero relative velocity or det <= 0 — present"}
failing_before_fix: [unit monte-carlo-job-failures (3 of the AF-8 block), unit cdm (3), unit conjunction (2)]
reviewers: [second-agent (Monte Carlo), owner]
report: docs/development/reports/AF-8-unusable-results.md
```

## Monte Carlo (M-PHYSICS-086)

**The defect.** `MonteCarloJob` (`src/physics/monte-carlo-job.ts`): a worker's `onerror` recorded its run as lost and made a fresh worker, with no cap. With a worker chunk that cannot load (a stale deploy, a content policy) every worker dies before it answers: a set of 50 runs made 50 workers and ended `done`, 50 runs lost, no `job.error`.

**The fix.** The job counts workers that die in a row before they have ever answered (`answered`, a `WeakSet`; any message from any worker sets the count to zero). At the third such death the set ends `failed`, its `error` saying "3 workers in a row stopped before answering (<the worker's message>); reload the page". The count and the error are set before the dead worker's run is recorded, so a set whose last run that was ends `failed`, not `done`. A worker that answered before and dies later neither counts nor resets. One death, or deaths between answers, fly on as before. `src/ui/monte-carlo.ts` already shows the state and `job.error`: "failed: 3 workers in a row stopped before answering (…); reload the page" with "ended: no worker could be started to fly the rest". The error is in English in all three languages, as the job's other errors are: the Thai dictionary chunk is at its ceiling (764.0 of 764 kB), and the existing words say the set ended.

## Conjunction data messages (M-ORBIT-071)

**The defect.** `parseCdm` (`src/orbit/cdm.ts`) took `COMMENT HBR` as any number and checked the covariances for finite numbers only; `collisionProbability` (`src/orbit/conjunction.ts`) gave `pc = NaN` when the relative velocity was zero or the projected covariance had `det <= 0`. Screening's own sigma tables are positive; a message the user loads was not held to that, and NaN could reach the screen.

**The fix.**
- `parseCdm`: a `COMMENT HBR` that is not a positive finite number is ignored (the user gives the radius, as for a message without one); a covariance that is not positive definite (Sylvester's criterion on each object's RTN matrix) is refused with a `CdmError` naming the object ("the covariance of OBJECT2 is not positive definite"); two objects with no relative motion are refused ("the two objects do not move relative to each other"). These show through the existing "… could not be read as a conjunction data message: {reason}".
- `collisionProbability` returns `null` where the two-dimensional model does not apply: no relative velocity, or no area of the combined uncertainty in the encounter plane. Its type is `Probability | null`. Its four call sites: `cdmProbability` passes the `null` on and the CDM panel writes "—" and draws no plane; screening's `Conjunction.probability` is `Probability | null` and the list writes "probability ≈ —"; the Iridium worksheet's frozen data always give a number (asserted with `!`). After the parse checks, a loaded message can no longer produce a `null`, and screening's positive sigmas do not; the guard is there so that NaN cannot reach the screen whatever the input.
- No string added: the plan proposed a new "cannot be computed" line in three languages, but the Thai dictionary chunk has no room (764.0 of 764 kB, D-38). The CdmError reasons are English, as the parser's other reasons are.

Every value computed today is the same to the last digit: the guards only turn what was NaN into `null`; the existing expectations of `tests/conjunction.test.ts` and `tests/cdm.test.ts` are unchanged (their calls gain a `!` for the new type, no assertion changed).

## Tests

Failing before the fix (the new cases run against the old source):

```
× fails the set, with the reason, after three in a row, instead of making a worker for every run
× a pool of several stops as soon: no more workers made than the pool and two more
× a set so small that the third silent death is its last run still ends failed, not done (review)
× ignores a COMMENT HBR that is not a positive number
× refuses a covariance that is not positive definite, naming the object
× refuses two objects that do not move relative to each other: no encounter plane, no probability
× two objects with no relative velocity give no number, not NaN
× a combined uncertainty with no area in the encounter plane gives no number, not NaN
```

Passing before and after: "a worker that has answered resets the count: deaths between answers fly on"; the existing "one worker dies and the set flies on" cases. After the fix: `monte-carlo-job-failures` 9 of 9, `monte-carlo` 23 of 23; with `cdm`, `conjunction`, `i18n` and every worksheet, case, screening, sky and hygiene file: 20 files, 240 of 240.

## Second agent (D-25), the Monte Carlo part

A second agent that did not write the change reviewed `865cce5c` in its own worktree: the two test files 31 of 31, the type check, and probes (a pool of 16 all dying: 18 workers made, each terminated once, `failed`; interaction with `received()`, the dispatch-failure path, `stop()`, a worker that answered and dies later, deaths interleaved with answers: all correct; results of a set that does not fail unchanged). **Verdict: pass with notes; 4 findings, 0 blocking.**

1. A set so small that the third silent death was its last run still ended `done` (only by direct construction: the UI and WebMCP take 20 runs or more). **Fixed:** the count and the error are set before the run is recorded, and the set ends `failed`; the test above.
2. The shown text was only roughly right (a module worker whose chunk fails fires an `Event` with no message, so the error read "worker error"). **Fixed in part:** the error now says "3 workers in a row stopped before answering (…); reload the page". The `mc.progress.failed` words are kept: the Thai dictionary has no room for a new string.
3. A trade-off: three workers killed by the browser (memory) before any has answered now fail the set where it flew on. Kept: a worker's physics errors are caught inside it and do not count; only a worker's own death does, and three in a row before any answer is the stale-chunk case the plan names.
4. `job.error` does not reach the WebMCP status (`src/mcp.ts`), already so before this change. Not in this package's scope; noted.

Confirmed 4 of 4; 2 fixed, 2 kept with the reason above.

## Checks

- `npm run typecheck`: clean. `npm run build`: built.
- `npm run budget`: on main with AF-1 to AF-7 (main `30e3735e` and AF-7, #290) the precache code is 11,178,902 B; with AF-8 **11,179,659 B (+757 B)**, over the 11,179 kB ceiling set by AF-6. Raised in `budgets.json` with D-38's four parts in `_notes`: precache code 11,179 → 11,180 kB and the precache total 12,578 → 12,579 kB; named offset EQ-8; the owner's approval in chat on 2026-11-30, "อนุมัติทั้งสาม" (AF-6, AF-8 and AF-9's raises). `th-*.js` 764.0 of 764 (no Thai string added). `tests/bundle-budget.test.ts` 8 of 8.
- No physics result changed: no fingerprint, golden or baseline moved.
