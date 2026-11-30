# AF-9 — a mission link has a size limit / ลิงก์ภารกิจมีขีดจำกัดขนาด

Package AF-9 of the audit fixes ([plan/AF-audit-fixes.md](../plan/AF-audit-fixes.md) §3), outside the waves.

```yaml
package: AF-9
step: 1
branch: claude/s-af9-s1
family: AF
wave: outside waves
lane: S (+I)
items: [M-PLATFORM-086]
change_kind: bug-fix
execution_authorized: true
owner_authorization: {date: 2026-11-29, quote: "ลงทะเบียนแยกเป็นงานแก้ นอก wave เมื่อทำเสร็จจึงค่อยกลับไปทำงานตาม wave ต่อ", scope: "AF-1 to AF-9 (DECISIONS, Decided 2026-11-29, the audit fixes)"}
base_sha_verified_on: {sha: 21d5270a, date: 2026-11-30, recheck: "decodeJsonParam() inflates ?m=z… with no limit on the parameter or the output — present"}
failing_before_fix: [unit "refuses a parameter over 16 000 characters before inflating anything", unit "refuses a short parameter that inflates past 1 MB (5 MB of zeros)"]
reviewers: [owner]
report: docs/development/reports/AF-9-link-limit.md
```

## The defect, on `21d5270a`

`decodeJsonParam()` (`src/config/mission-file.ts`) inflated a `?m=z…` parameter with `DecompressionStream('deflate-raw')` into one buffer, with no limit on the parameter's length or on what it inflated to. Raw deflate grows about a thousandfold: a made-up link of a few kB could make the tab of whoever opens it build a buffer of hundreds of megabytes, then a string of it, and stall or run out of memory. `?scenario=` uses the same function but is not decoded today (`TEACHER_TOOLS` is false).

## Measured first (plan step 1)

The longest mission link the app writes: each of the catalogue's 21 vehicles taken as a custom vehicle (the document carries the whole vehicle inline) with a custom satellite. The longest is the Soyuz-2.1a, **2,353 characters** (its JSON 3,836 bytes); most are 1,450 to 1,700. A scenario link is offered up to 8,000 characters (`SCENARIO_LINK_MAX`). 5 MB of zeros deflate to a parameter of 6,515 characters. So the plan's limits hold with room: **16,000 characters in, 1 MB out** (`LINK_PARAM_MAX`, `LINK_JSON_MAX`).

## The fix

- `decodeJsonParam()` refuses a parameter over 16,000 characters before decoding anything ("the link is too long").
- A `z` parameter is inflated by reading the `DecompressionStream` through a reader, adding up the bytes; past 1 MB it cancels the stream and throws ("the link inflates past its limit"). `pipe()` stays for compression.
- The caller (`App.openMissionLink`, `src/main.ts`) already catches and shows the existing notice "Nothing in the link could be used as a mission…", with the page mission unchanged. No string added.

## Tests

`tests/mission-file.test.ts`, block "a link parameter has a size limit (AF-9, M-PLATFORM-086)":

- refuses a parameter over 16,000 characters (`z` and `j`) before inflating anything (no `DecompressionStream` made) — **failed before the fix**;
- refuses a short parameter (6,500 characters) that inflates past 1 MB (5 MB of zeros) — **failed before the fix** (it inflated and failed at `JSON.parse` instead);
- still reads the largest mission the app writes and a parameter of about 8,000 characters that does not compress — passes before and after.

After the fix: with `scenario-link`, `workspace-mission`, `repo-hygiene`: 104 of 104.

New journey `tests/browser/journeys/af9-link-limit.mjs`: a 5 MB bomb (6,500 characters) and a parameter of 16,001 characters each open the app with the notice, the JS heap under 200 MB; passed (33.2 s). It confirms the caller's message; it does not tell the fix apart from the old code (which also ended at the notice, after inflating), so the unit tests carry the regression.

`tests/browser/shard-seconds.json`: entry 90 (half its `timeoutMs`); `shard.test.mjs` 5 of 5.

## Checks

- `npm run typecheck`: clean. `npm run build`: built. `npm run budget`: ok. Precache code measured 11,180,055 B on the branch merged with main `9a068b08` (after AF-7 and AF-8), against 11,179,659 B on that main (+396 B), over the 11,180 kB ceiling; raised to 11,181 kB, and the precache total 12,579 → 12,580 kB, under D-38 with the owner's approval "อนุมัติทั้งสาม" (2026-11-30), named offset EQ-8. Written in `budgets.json` `_notes`.
- No physics, stored data or string changed; every link the app writes today is far under both limits.
