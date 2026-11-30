# AF-7 — a failed chunk load leaves no dead control / โหลดไฟล์ย่อยล้มเหลวครั้งเดียว ปุ่มไม่ค้าง

Package AF-7 of the audit fixes ([plan/AF-audit-fixes.md](../plan/AF-audit-fixes.md) §3), outside the waves.

```yaml
package: AF-7
step: 1
branch: claude/o-af7-s1
family: AF
wave: outside waves
lane: L-UI + O
items: [M-LEARNING-077, M-ORBIT-070]
change_kind: bug-fix
execution_authorized: true
owner_authorization: {date: 2026-11-29, quote: "ลงทะเบียนแยกเป็นงานแก้ นอก wave เมื่อทำเสร็จจึงค่อยกลับไปทำงานตาม wave ต่อ", scope: "AF-1 to AF-9 (DECISIONS, Decided 2026-11-29, the audit fixes)"}
owner_option: {date: 2026-11-29, quote: "งาน 4 3 7 เอาตามที่คุณแนะนำ", reading: "AF-7: run the experiment first; where a second import() does not fetch a failed chunk again, a reload notice is accepted"}
base_sha_verified_on: {sha: 21d5270a, date: 2026-11-30, recheck: "loadAssessment() and loadSolarDaily() keep their import promise with ??=; await this.sun() outside the try in runReentry, runNapaCase and runCaseStudy — present"}
failing_before_fix: [unit chunk-retry (3 of 3), journey af7-chunk-retry (9 failures)]
reviewers: [owner]
report: docs/development/reports/AF-7-chunk-retry.md
```

## The experiment (plan step 1)

Does a second `import()` of a chunk whose first load failed fetch it again? `src/ui/structure/text.ts` says a browser keeps a module's failed fetch for the life of the page; `src/i18n/loader.ts` says a failed load can be tried again. Measured in Playwright against the production build, a blank page of the same origin, the chunk's first request refused (`route.abort('failed')`, then again with a `503` answer), `import()` called three times:

| Engine | Chunk | Refused as | Results | Requests |
|---|---|---|---|---|
| Chromium 158.0.8127.36 | `solar-daily-*.js` | abort | fail, ok, ok | 2 |
| Chromium 158.0.8127.36 | `solar-daily-*.js` | 503 | fail, ok, ok | 2 |
| Chromium 158.0.8127.36 | `assessment-view-*.js` | abort | fail, ok, ok | 2 |
| Chromium 158.0.8127.36 | `assessment-view-*.js` | 503 | fail, ok, ok | 2 |

Chromium (the only engine the browser suite runs, `tests/browser/harness.mjs`) fetches a failed dynamic import again, and the second import succeeds. So the plan's step 2 applies: the kept promise is cleared on failure and the next call loads again. The reload line of step 3 was not needed in place of the control; the test page keeps the reload button it already shows for the teacher pages, beside the line saying it could not load. Not measured: Firefox and Safari (not in the suite); a refused dependency of a chunk, rather than the chunk itself.

## The defects, on `21d5270a`

- `loadAssessment()` (`src/ui/lessons/lesson-mode.ts`) and `loadSolarDaily()` (`src/physics/propagator/activity.ts`) kept their import promise with `??=`: after one failed load every later call got the same rejected promise.
- `loadAssessment()`'s five callers (the catalogue's quiet summary load, the test page, open a lesson file, a scenario link, export the results) were launched with `void` and none caught: a rejection went unhandled, and the test page stayed blank.
- In `src/ui/orbit/sky-panel.ts`, `await this.sun()` stood outside the `try` in `runReentry`, `runNapaCase` and `runCaseStudy`: when the solar history could not load, the slot stayed `running`, and the NAPA-2 and Long March 5B buttons, hidden while running, were gone until the page was loaded again.

## The fix

- `loadSolarDaily()` and `loadAssessment()`: a failed load clears the kept promise and rethrows, so the next call loads again. A successful load is kept as before. (`activity.ts` keeps `loadSolarDaily` outside `src/astro` in W-O's plan; the change is three lines inside it.)
- The test page goes through `loadInstructorPage()`, as the author and check pages do: while loading it says so; on failure it shows "This page could not be loaded. Reload and try again." with a Reload button, and no rejection is left.
- Open a lesson file, a scenario link and export the results go through `assessmentForAction()`: on failure the catalogue shows the same line as an error notice and the action stops. The catalogue's quiet summary load catches and tries again on the next visit (it only adds the last test's line).
- `runReentry`, `runNapaCase` and `runCaseStudy`: `await this.sun()` is inside the `try`. A failed re-entry run clears its slot as any failure did; the two case studies end as `failed` with the reason, shown with the existing "Could not be loaded: {reason}" line (`data.failed`), and their buttons come back.

No string added.

## Tests

`tests/chunk-retry.test.ts` (new), **3 of 3 failed before the fix**:

- the bundled solar history after a failed load: a second call loads it again (the module mocked to fail once);
- NAPA-2: with the space weather failing, the slot fails with the reason and the run does not reject;
- the Long March 5B stages: the same.

After the fix: 3 of 3; with `result-slot`, `activity` and every lesson, assessment, i18n, hygiene and re-entry test file: 32 files, 359 of 359.

New journey `tests/browser/journeys/af7-chunk-retry.mjs` (service worker blocked): the test page with its chunk refused once shows the failure line and Reload, and opens on the next visit; the catalogue's summary load refused once, the test opens afterwards; the solar history refused once, NAPA-2 ends `failed` with the reason and gives its prediction when run again; no page error in any.

- Before the fix: **failed, 9 failures** (no failure line or Reload; the test never opened, the chunk asked for once; two unhandled rejections; NAPA-2's run rejected and stayed `running`, run again it rejected again).
- With the fix: passed (25.8 s), the test page's chunk requested twice.

`tests/browser/shard-seconds.json`: entry 150 (half its `timeoutMs`); `shard.test.mjs` 5 of 5.

## Checks

- `npm run typecheck`: clean. `npm run build`: built.
- `npm run budget`: precache code 11,177.0 kB on main `21d5270a` with this change (main alone about 11,176.3): **over its ceiling of 11,177.0 by under 0.1 kB**. The raise is made in the pull request when it is rebased on the AF packages merged before it, with D-38's four parts, as the owner chose on 2026-11-30 ("1ก").
- No physics result changed: the solar history and the predictions are the same once loaded.
