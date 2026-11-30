# AF-4 — an imported profile always starts offline / โปรไฟล์ที่นำเข้าเริ่มแบบออฟไลน์เสมอ

Package AF-4 of the audit fixes ([plan/AF-audit-fixes.md](../plan/AF-audit-fixes.md) §3), outside the waves. Storage work: a second agent reviews it (D-25).

```yaml
package: AF-4
step: 1
branch: claude/l-af4-s1
family: AF
wave: outside waves
lane: L (L-UI strings)
items: [M-PLATFORM-085]
change_kind: bug-fix (changes what an import does: shown to the owner before merging)
execution_authorized: true
owner_authorization: {date: 2026-11-29, quote: "ลงทะเบียนแยกเป็นงานแก้ นอก wave เมื่อทำเสร็จจึงค่อยกลับไปทำงานตาม wave ต่อ", scope: "AF-1 to AF-9 (DECISIONS, Decided 2026-11-29, the audit fixes)"}
owner_option: {date: 2026-11-29, quote: "งาน 4 3 7 เอาตามที่คุณแนะนำ", reading: "AF-4: an imported profile always starts offline, and the import preview says when the file asked for online"}
base_sha_verified_on: {sha: 0dc3a34, date: 2026-11-29, recheck: "checkedImportValues() checks four keys and passes orbitlab.dataMode through unread; the import form shows names, counts and quarantine warnings only — present"}
failing_before_fix: [unit "a value \"online\" comes out offline, with a flag saying it was reset", unit "a value the app does not know is dropped, not quarantined", unit "an archive without the key comes out byte for byte as before", unit "the preview says so, and importing as a new profile or over one (replace or keep) never stores \"online\"", journey af4-import-offline (4 failures)]
reviewers: [second-agent, owner]
report: docs/development/reports/AF-4-import-offline.md
```

## The defect, on `0dc3a34`

`checkedImportValues()` (`src/workspace/archive.ts`) validates four keys of an imported profile (mission, designs, lessons, experiments) against their schemas and passes the others through unread; `orbitlab.dataMode` is one of them. A backup from someone else can carry `online`. The import form (`src/ui/profiles/profile-dialog.ts`) showed the names, counts and quarantine warnings only, and after an import as a new learner the app selects that profile and reloads the workspace (`profile-menu.ts`): the app came back online, and requests to the outside hosts (the data sources and Google Fonts) began without the user having chosen them. The default is offline (owner, 2026-09-26; `src/provider/data-mode.ts`).

## The fix

- `checkedImportValues()` reads the key: `online` is stored as `offline` and the result's new `dataModeReset` is true; `offline` is kept as it is; any other value is dropped, so the default (offline) applies. A dropped value is not quarantine data and is not counted in the preview's quarantine count. A profile without the key comes out exactly as before.
- Its three callers are covered through it: the preview (`workspaceImportWarnings`, which now also returns `dataModeReset`), `importProfiles` (every profile of an all-work backup, and a single profile imported as a new learner) and `importArchive` into an existing learner. With **replace**, the learner becomes offline; with **keep**, a learner that already has a data mode of the user's own choosing keeps it, and one without gets offline.
- The preview shows one line when any profile of the file asked for online and the import creates a learner or replaces one: "This file asked for online data; it is imported offline." / "ไฟล์นี้ขอใช้ข้อมูลออนไลน์ แต่จะนำเข้าแบบออฟไลน์" / "В файле выбран режим онлайн; импорт пройдёт в режиме офлайн." (`importOffline` in `src/ui/profiles/text.ts`). Into an existing learner with **keep**, the learner's own data mode stays as it is, so the line is not shown there. Going online stays the user's own press of the data-sources button.

The strings were first written longer, with a pointer to the button; that build was 0.2 kB over the precache-code ceiling (11,177.2 of 11,177.0 kB), so they were shortened (see "Size"), and reworded after the review (finding 1).

## Tests

`tests/workspace-backup-safety.test.ts`, new block "AF-4: an imported profile always starts offline (M-PLATFORM-085)", 4 cases, **all 4 failed before the fix**:

```
× a value "online" comes out offline, with a flag saying it was reset          expected 'online' to be 'offline'
× a value the app does not know is dropped, not quarantined; "offline" is kept  expected { 'orbitlab.dataMode': 'satellite' } to deeply equal {}
× an archive without the key comes out byte for byte as before                  expected undefined to be false (no flag yet; the values were already equal)
× the preview says so, and importing as a new profile or over one never stores "online"   expected { quarantinedValues: +0, … } to match { dataModeReset: true, … }
```

After the fix: the file 10 of 10; with `workspace-profiles`, `workspace-eo-sto-1`, `profiles-i18n` and `i18n`, 55 of 55; every test file matching profile, workspace, data-mode, provider, project, privacy or hygiene: 22 files, 205 of 205.

The plan named a step in `project-backups.mjs`; that journey imports the My Work project file (`orbitlab.project`), which cannot carry a data mode. The profile backup is imported through the profile dialog, so the step is a journey of its own, `tests/browser/journeys/af4-import-offline.mjs`: a backup whose profile asks for online is imported as a new learner through the dialog's visible controls; the preview shows the line; after the import and its reload the stored profile holds `offline`, `#btn-data-mode` reads offline, and with the Orbit page opened (it asks for the satellite catalogue) no request leaves the page's own origin for 6 s.

- Before the fix: failed, 4 failures — no preview line; the profile stored `online`; the button did not read offline; requests left the page (`fonts.googleapis.com`, `fonts.gstatic.com`).
- With the fix: passed (20.6 s; 21.3 s after the review's changes), "stored offline; outside requests 0".
- `learner-profiles` (the profile backups journey) with the fix: passed (101.0 s).

`tests/browser/shard-seconds.json`: entry 90 for the new journey (half its `timeoutMs`); `shard.test.mjs` 5 of 5.

## Size

Measured on each audit-fix branch alone, against main `0dc3a34` (11,176.1 kB): AF-1 11,176.1, AF-2 11,176.3, AF-3 11,176.6, AF-4 11,176.7 kB of precache code. Each fitted under 11,177 alone; together they did not. The owner chose on 2026-11-30 ("1ก 2ก"): the pull request that crosses raises the ceiling to its measured size rounded up to the next kB, with D-38's four parts, and the owner is asked again before it merges.

After AF-1 to AF-3 merged (main `849b066d`, 11,176,884 B), this branch merged with main measures **11,177,565 B (+681 B)**: over 11,177. So this pull request raises, in `budgets.json` with the reason written in `_notes`:

| Group | Ceiling before | Ceiling after | Measured |
|---|---|---|---|
| precache code | 11,177 kB | 11,178 kB | 11,177.6 kB |
| precache (total) | 12,576 kB | 12,577 kB | 12,296.3 kB |

The total rises with it because the two split ceilings must add up to no more than it (`tests/bundle-budget.test.ts`); the data side is unchanged. D-38's four parts: the measured size (above); the feature and package (AF-4, M-PLATFORM-085: the import's data-mode check, the preview line and its strings); the named offset (EQ-8, M-PLATFORM-033, whose T-1 freed 4,022.4 kB of this group on 2026-11-28); the owner's approval (chat, 2026-11-30, "1ก", and asked again before this pull request merges). `npm run budget`: ok after the raise; `tests/bundle-budget.test.ts` 8 of 8.

## Second agent (D-25)

A second agent that did not write the change read the commit `69dbaba`, ran the four workspace and profile test files (36 of 36), the type check, `shard.test.mjs`, and the journeys `af4-import-offline` and `project-backups` on its own build (both passed), and probed edge cases in a scratch test outside `tests/`. **Verdict: pass with notes; 2 findings, 0 blocking.** It found no import path that can leave a profile online when the file asked for online (new profile, `importArchive` without a target, replace, keep, legacy `orbitlab.project` files, the EO-STO reference copy, other writers of the key; unknown values such as `ONLINE` or `" online"` are dropped and not counted).

1. *The preview line could be wrong*: with **keep** into a learner the user had set online, the line said the profile starts offline while the learner stays online (its own earlier choice), and "the imported profile" was singular for an all-profiles import. **Fixed:** the line shows only for a new learner or **replace**, and reads "This file asked for online data; it is imported offline." in all three languages.
2. *The flag was missing from a return type*: `workspaceImportWarnings` in `repository.ts` was typed without `dataModeReset`, which reached the preview only through a spread. **Fixed:** the type carries it.

Confirmed 2 of 2; both fixed in the second commit.

## Checks

- `npm run typecheck`: clean. `npm run build`: built.
- No physics or mission data changed; no stored format changed (the key and its values are the existing ones).
