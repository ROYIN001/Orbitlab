# AF-5 — buttons with a visible word are named by it / ปุ่มที่มีคำบนปุ่มใช้คำนั้นเป็นชื่อสำหรับโปรแกรมอ่านหน้าจอ

Package AF-5 of the audit fixes ([plan/AF-audit-fixes.md](../plan/AF-audit-fixes.md) §3), outside the waves.

```yaml
package: AF-5
step: 1
branch: claude/i-af5-s1
family: AF
wave: outside waves
lane: I/U
items: [M-LAUNCH-089]
change_kind: bug-fix (changes accessible names: shown to the owner before merging)
execution_authorized: true
owner_authorization: {date: 2026-11-29, quote: "ลงทะเบียนแยกเป็นงานแก้ นอก wave เมื่อทำเสร็จจึงค่อยกลับไปทำงานตาม wave ต่อ", scope: "AF-1 to AF-9 (DECISIONS, Decided 2026-11-29, the audit fixes)"}
base_sha_verified_on: {sha: 0dc3a34, date: 2026-11-29, recheck: "applyLanguage() copies title onto aria-label for every [data-i18n-title] (17 in index.html) — present"}
failing_before_fix: [unit accessible-names "no element that shows a word takes its name from its tooltip", "the icon-only elements, and only they, are named by their tooltip", "a word the layout can hide names its button through aria-labelledby", journey af5-button-names (15 failures)]
reviewers: [owner]
report: docs/development/reports/AF-5-button-names.md
```

## The defect, on `0dc3a34`

`App.applyLanguage()` (`src/main.ts`) copied the tooltip (`title`) onto `aria-label` for every element with `data-i18n-title`. For a button that shows a word, the accessible name became the long tooltip and no longer held the word on the button: WCAG 2.5.3 "Label in name" (level A). A voice-control user cannot say "Cinematic", "Live" or "Abort" to press it. `#btn-jump` already did it right with `aria-labelledby`.

## The 17 elements, sorted (plan step 1)

| Kind | Elements | Name after the fix |
|---|---|---|
| Icon only | `a.brand` (its word "ORBITLAB" is `aria-hidden`), `#btn-frames`, `#btn-glow`, `#btn-fullscreen`, `#btn-prev`, `#btn-play`, `#btn-skip`, `#warp-select` | the tooltip, as before |
| A name of its own | `#btn-work`, `#btn-about`, `#btn-camera-plan`, `#btn-sound` (`data-i18n-aria-label`, the same key as their word where they show one); `#btn-jump` (`aria-labelledby`) | unchanged |
| A visible word | `#btn-cinematic`, `#btn-live`, `#btn-abort`, and `#btn-setup`, which the plan did not list | the word; the tooltip becomes the description |

## Words the layout hides (plan step 2)

- `#btn-setup`: `.setup-toggle span:last-child { display: none }` at 1180 px and narrower (`src/style.css`). With the copy gone it would have had no name there (its ⚙ is `aria-hidden`), so it takes `aria-labelledby="setup-word"` on its word, as `#btn-jump` does; a hidden element referenced by `aria-labelledby` still names.
- `#btn-cinematic`: at the phone width only its ▶ (already `aria-hidden`) is hidden; the word stays.
- `#btn-live`, `#btn-abort`: the word is the button's own text; no rule hides it. The row's fit (`data-fit`, `bindControls`) hides only the warp label and the jump button's word.

## The fix

- `src/ui/accessible-name.ts`: `namedByTitle(el)` — true only for an element with no `data-i18n-aria-label`, no `aria-labelledby` and no dictionary word (`data-i18n` on itself or inside it).
- `src/main.ts` `applyLanguage()`: copies the tooltip onto `aria-label` where `namedByTitle` is true; elsewhere it removes an `aria-label` it would have set (never one from `data-i18n-aria-label`). The `title` stays as the tooltip and becomes the description.
- `index.html`: `#btn-setup` gets `aria-labelledby="setup-word"`, its word `id="setup-word"`.

## Tests

`tests/accessible-names.test.ts` (new), over `index.html` as shipped and the three dictionaries: the 17 titled elements are found; no element that shows a word takes its name from its tooltip, and an own name, where given, is the word shown; the icon-only elements, and only they, are named by their tooltip; no element is left without a name in any language; a word the layout can hide names its button through `aria-labelledby`. With `namedByTitle` returning true for every element (today's rule), 3 of 5 failed; after the fix 5 of 5.

New journey `tests/browser/journeys/af5-button-names.mjs` (the plan named a step in `bench-a11y.mjs`, which is the Build benches' page; these buttons are on Launch): in Engineer, a flight running, in each of en, th and ru, `getByRole('button', { name: <word>, exact: true })` finds Cinematic, Live and Setup, Setup also at 1100 px where its word is hidden, and `#btn-abort` (shown only for a crewed Soyuz) has no `aria-label` and its word as its text; `#btn-cinematic` keeps its tooltip.

- Before the fix: **failed, 15 failures** (each of the five checks in each language).
- With the fix: passed (41.5 s).
- `r2-flight-shell` (the flight controls' layout and states): passed (132.5 s).

## Checks

- `npm run typecheck`: clean. `npm run build`: built. `npm run budget`: ok (precache code 11,176.3 of 11,177.0 kB; `index-*.js` 2,109.4 of 2,151.5 kB); no ceiling changed.
- `tests/i18n.test.ts`, `repo-hygiene`, `privacy-inventory` with the new test: 41 of 41. `shard.test.mjs` 5 of 5 (new entry 150 s).
- No string added or changed; no physics or stored data changed.
