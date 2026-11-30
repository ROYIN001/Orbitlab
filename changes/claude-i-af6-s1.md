## CHANGELOG

- Keys (AF-6, M-LAUNCH-090): the launch's keys no longer act behind an open dialog (Work, Profile, Data sources, Lifetime); TORU, left in manual, no longer takes the arrow keys on the Orbit, Build and Structure pages or under a dialog or the lessons page; and one Escape closes the section menu without closing the lessons page under it.

## PROGRESS

| AF-6 (M-LAUNCH-090, outside waves) | Merged, waiting for publish (PR #289, CI run N on `<sha>`) | `src/ui/key-context.ts` (new): `modalOpen()` (an open `dialog.dialog`; not `:modal`, which Chrome 94 lacks) and `toruKeysActive()` (Engineer, launch, no lessons page, no modal); `App.onKey` returns while a modal is open; `ToruControls` asks the predicate and exempts contenteditable; the section menu's Escape is prevented. New journey `keys-behind-dialogs`: 6 failures before the fix, passed with it (53.5 s); `stage2-preflight` and `watch-controls` passed; `tests/key-context.test.ts` new. Budget: precache code 11,178 → 11,179 kB and the total 12,577 → 12,578 kB (measured 11,178,218 B, +366 B on main `b74799e3`; D-38, owner in chat 2026-11-30 "อนุมัติทั้งสาม", named offset EQ-8) | [report](reports/AF-6-key-context.md) |
