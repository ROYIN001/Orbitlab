# AF-6 — keys ask what is open: dialogs, TORU, Escape / ปุ่มคีย์บอร์ดดูก่อนว่าอะไรเปิดอยู่

Package AF-6 of the audit fixes ([plan/AF-audit-fixes.md](../plan/AF-audit-fixes.md) §3), outside the waves. It edits `src/main.ts` after AF-5, as the plan asks (one after the other).

```yaml
package: AF-6
step: 1
branch: claude/i-af6-s1
family: AF
wave: outside waves
lane: I/U
items: [M-LAUNCH-090]
change_kind: bug-fix
execution_authorized: true
owner_authorization: {date: 2026-11-29, quote: "ลงทะเบียนแยกเป็นงานแก้ นอก wave เมื่อทำเสร็จจึงค่อยกลับไปทำงานตาม wave ต่อ", scope: "AF-1 to AF-9 (DECISIONS, Decided 2026-11-29, the audit fixes)"}
base_sha_verified_on: {sha: 79b489c7 (AF-5's head on main 85985697), date: 2026-11-30, recheck: "App.onKey returns for aboutDialog and cameraDialog only; ToruControls' capture listener is guarded by host.hidden, manual and live; SectionNav closes on Escape without preventDefault — present"}
failing_before_fix: [journey keys-behind-dialogs (6 failures)]
reviewers: [owner]
report: docs/development/reports/AF-6-key-context.md
```

## The defects

- `App.onKey()` (`src/main.ts`) returned for two dialogs only (About, the camera plan). In the launch section, with the Work, Profile, Data sources or Lifetime dialog open, `1` to `4`, `H`, `D`, `,`, `.` and the arrows drove the camera, the instrument card and the timeline behind it.
- `ToruControls` (`src/ui/toru-controls.ts`) listens in the capture phase, guarded only by its panel being shown, manual and live. `update()` does not run outside Launch, so a TORU left in manual kept swallowing `w`, `s`, `x` and the arrows on the Orbit, Build and Structure pages, and under a dialog or the lessons page over an Engineer flight.
- `SectionNav` closed its menu on Escape without `preventDefault()` (`src/ui/section-nav.ts`), and `LessonMode` closes the lessons page on an Escape that is not prevented: one Escape closed both.

## The fix

- `src/ui/key-context.ts` (new): `modalOpen()` — an open `dialog.dialog`, the app's modal dialogs (`Modal`: Work, Profile, Data sources, Lifetime, About, the camera plan, Help); the non-modal loop inspector and Monte Carlo window are not. The plan named `dialog:modal`; Chrome 94 (D-40) does not know `:modal`, so the class the app already uses for the same question (`unseen()` in `src/render/webgl-renderer.ts`) is used. And `toruKeysActive({ mode, section, lessonsPage, modalOpen })`: true only in Engineer, in the launch section, with no lessons page and no modal open.
- `App.onKey()` returns while `modalOpen()`.
- `ToruControls` takes the predicate through its constructor and asks it first in `key()`; `isContentEditable` joins the exemption for INPUT, SELECT and TEXTAREA.
- `SectionNav`: `e.preventDefault()` on the Escape that closes the menu (`stopPropagation()` would not help: both listen on `document`). `SectionNav` is made before `LessonMode`, so its listener runs first.

## Tests

New journey `tests/browser/journeys/keys-behind-dialogs.mjs`:

1. Explore, a flight paused; each of Work, Profile, Data sources and Lifetime opened, `2`, `.`, ArrowRight, `h` pressed: the camera, the warp, the time, the play state and the instrument card unchanged.
2. TORU set to manual on a flight, then the Orbit page: an ArrowRight reaches the page; back in Engineer on the launch, TORU in manual still takes `W`.
3. Lessons page and section menu open: one Escape closes the menu and the lessons page stays.

- Before the fix (a build of AF-5's head): **failed, 6 failures** — each of the four dialogs let the keys through (the warp stepped 1 → 2 → 5 → 10 → 25, the camera moved to on-board, the card cycled); TORU swallowed the Orbit page's ArrowRight; Escape closed the lessons page with the menu.
- With the fix: passed (53.5 s).

`tests/key-context.test.ts` (new): `toruKeysActive` true only in Engineer, in the launch section, with no lessons page and no modal (1 case, 7 contexts). With the help, section-nav, accessible-names and hygiene tests: 30 of 30. Journeys `stage2-preflight` (the help dialog) and `watch-controls` (the flight's keys): passed. `HelpDialog` behaves as before: it stops its own keys, and `onKey` now returns while it is open as well.

`tests/browser/shard-seconds.json`: entry 150; `shard.test.mjs` 5 of 5.

## Checks

- `npm run typecheck`: clean. `npm run build`: built.
- `npm run budget`: synced with main `b74799e3` (AF-1 to AF-5 merged; 11,177,852 B), this branch measures **11,178,218 B (+366 B)**, over the 11,178 kB ceiling set by AF-4. Raised in `budgets.json` with D-38's four parts in `_notes`: precache code 11,178 → 11,179 kB and the precache total 12,577 → 12,578 kB; named offset EQ-8; the owner's approval in chat on 2026-11-30, "อนุมัติทั้งสาม" (approve all three: AF-6, AF-8 and AF-9's raises, each as measured), after "1ก". `tests/bundle-budget.test.ts` 8 of 8.
- No string added; no physics or stored data changed.
