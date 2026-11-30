## CHANGELOG

- Mission links (AF-9, M-PLATFORM-086): a link's mission parameter is refused over 16,000 characters or when it would inflate past 1 MB, so a made-up link cannot stall the tab of whoever opens it; the app opens with the usual "nothing in the link could be used" notice. Every link the app writes is far under both limits (the longest, 2,353 characters).

## PROGRESS

| AF-9 (M-PLATFORM-086, outside waves) | Merged, waiting for publish (PR #288, CI run 46484204914 on `593cbce5`) | `src/config/mission-file.ts` `decodeJsonParam()`: refuses a parameter over `LINK_PARAM_MAX` (16,000 characters) before decoding, and inflates through a reader that cancels past `LINK_JSON_MAX` (1 MB). Measured: the longest mission link the app writes is 2,353 characters (a Soyuz-2.1a as a custom vehicle with a custom satellite); 5 MB of zeros deflate to 6,515. Unit: `tests/mission-file.test.ts` 3 new cases, 2 failing before the fix; 104 of 104 in the related files after. New journey `af9-link-limit` passed (33.2 s). Typecheck, build clean; budget: precache code 11,180 → 11,181 kB and precache 12,579 → 12,580 kB (+396 B over main `9a068b08`, D-38 approved by the owner, offset EQ-8) | [report](reports/AF-9-link-limit.md) |
