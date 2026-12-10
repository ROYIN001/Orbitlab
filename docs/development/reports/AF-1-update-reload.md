# AF-1 — the update toast's Reload works in a first-visit tab / ปุ่มโหลดใหม่ของ toast อัปเดตทำงานในแท็บที่เปิดครั้งแรก

Package AF-1 of the audit fixes ([plan/AF-audit-fixes.md](../plan/AF-audit-fixes.md) §3), outside the waves.

```yaml
package: AF-1
step: 1
branch: claude/t-af1-s1
family: AF
wave: outside waves
lane: T
items: [M-PLATFORM-083]
change_kind: bug-fix
execution_authorized: true
owner_authorization: {date: 2026-11-29, quote: "ลงทะเบียนแยกเป็นงานแก้ นอก wave เมื่อทำเสร็จจึงค่อยกลับไปทำงานตาม wave ต่อ", scope: "AF-1 to AF-9 (DECISIONS, Decided 2026-11-29, the audit fixes)"}
base_sha_verified_on: {sha: 0dc3a34, date: 2026-11-29, recheck: "src/pwa/register.ts: const firstInstall = !sw.controller, set once; the controllerchange listener returns while it is true — present"}
failing_before_fix: [unit "a tab opened with no worker: the install claim does not reload, the update that follows does, once", unit "a further change while the reload is under way does not reload again", journey pwa-offline "a tab opened on a first visit did not reload when its Reload was pressed"]
reviewers: [owner]
report: docs/development/reports/AF-1-update-reload.md
```

## The defect, on `0dc3a34`

`registerServiceWorker()` (`src/pwa/register.ts`) set `const firstInstall = !sw.controller` once, when the page started, and its `controllerchange` listener returned while that was true. The first change in a tab opened with no worker is the install's own `clients.claim()` (`src/pwa/sw-core.ts`, `activate`) and rightly does not reload. But the flag never cleared: in that tab every later change was ignored too. When a new deploy was found in the same tab (the hourly `registration.update()`) and the toast's Reload was pressed, the new worker took control and pruned the old precache (`prune`), and the page went on running the old scripts, whose lazy chunks were no longer in any cache. The site deploys daily, so a tab left open from a first visit meets this the next day.

The finding of the plan holds on main as of `0dc3a34` (the code was unchanged since `4a0ddcc`).

## The fix

The listener is now `updateReloader(hadController, reload)`, exported so a Node test can call it. It keeps `controlled`: a page that started with no controller ignores the first change (the install's claim) and is controlled from then on; a controlled page reloads once on a change, and a further change while that reload is under way does nothing. `registerServiceWorker()` passes `!!sw.controller` and `location.reload`. Nothing else in the page or the worker changes.

## Tests

`tests/pwa.test.ts`, new block "the update toast reloads the page (AF-1, M-PLATFORM-083)":

- a tab opened with no worker: the install claim does not reload, the update that follows does, once;
- a tab opened under a worker: the first change is an update and reloads once;
- a further change while the reload is under way does not reload again.

Failing before the fix (the function taken out with today's logic, the tests added):

```
× a tab opened with no worker: the install claim does not reload, the update that follows does, once
× a further change while the reload is under way does not reload again
Tests  2 failed | 1 passed | 24 skipped (27)
```

After the fix: `tests/pwa.test.ts` 27 of 27.

`tests/browser/journeys/pwa-offline.mjs`, a new last part: a fresh context (no worker) opens `#/explore` and waits for the worker to take it; the runner's server then answers a `sw.js` whose precache manifest has another version (the same files; the version string changed), so the new worker installs a new precache and prunes the old one, as a real deploy does. `registration.update()`, the toast's Reload is pressed, and the journey checks that the page loads again, that only the new precache is left, that the Orbit page's lazy chunks load afterwards with no failed request, and that the page shows no error.

- With the fix: `pwa-offline` passed (81.4 s), log "first-visit tab reloaded onto [orbitlab-precache-…0]".
- Without the fix (the same journey on a build of the old logic): failed, "a tab opened on a first visit did not reload when its Reload was pressed".

## Checks

- `npm run typecheck`: clean.
- `npm run build`: built.
- `npm run budget`: ok, every group under its ceiling; no ceiling changed.
- No physics, stored data, cache name or manifest format changed.

## Not done here

The daily update toast itself (M-PLATFORM-022, FX-7) is a package of its own.
