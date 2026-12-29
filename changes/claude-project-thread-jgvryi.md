## CHANGELOG

- Build (LV-1, M-ORBIT-043): the parts of Soyuz-2.1a, Soyuz-2.1b, Angara-A5, Falcon 9 and Electron name their sources on their cards now (the crewed Soyuz fairing has no card), and say which of their figures are estimates; twelve of the 33 still said "not cited". Behind them `src/design/part-sources.json` has a row for each of the 139 numbers: 98 with the document, its page and words, 25 marked as estimates, 16 as placeholders the model never uses. No figure changed.

## PROGRESS

| LV-1, the rest: the source ledger of five vehicles (S20 Phase 4; the first half of M-ORBIT-043a) | Merged, waiting for publish (PR #N, CI run N on `sha`) | 139 numbers of 33 parts: 62 published, 20 secondary, 16 derived, each checked against its document twice by separate readers; 25 estimates, 16 placeholders. `tests/sources.test.ts` holds the catalogue, the ledger and the cards together, and the list of parts of the whole catalogue that cite nothing (17 engines and 5 more in part, 11 stage bodies, 3 strap-ons, 7 fairings), which may only shrink. Source texts and comments only in `src/data/parts.ts`: no flight moves | [VALIDATION.md](../VALIDATION.md) §8 |
