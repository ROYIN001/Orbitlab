## CHANGELOG

- Tests (browser journeys): a failed journey's diagnostics now carry each page's console errors and warnings, its other console messages, its uncaught errors, its failed and error-status requests and a crash, as one line each in the log; nothing new is asserted. On the owner's word of 2026-11-29, after a Pages journey failed with no console output to read.

## PROGRESS

| Browser harness: a failed journey's page console in its diagnostics (2026-11-29) | Merged, waiting for publish (PR #N, CI run N on <sha>) | `tests/browser/harness.mjs` only: `pageTrail` listens to each page's console, uncaught errors, failed requests, responses of status 400 or more and a crash, and `diagnose()` prints them with the readiness state it printed before. Each list keeps its first 20 and newest 20 entries and counts the rest; errors and warnings have a list of their own; texts are cut to one line of 300 characters; URLs lose queries and fragments. Tried on a build: a deliberate failing journey showed its error, warning, uncaught error, refused request and 404 and no query or fragment; `stored-mission-newer`, the journey that failed in Pages run 46194702188, passed (68.5 s); node verification 118 of 118; hygiene 9 of 9. Outside the S20 track (HANDOVER-S20 §5, trap 17; DECISIONS, "Decided 2026-11-29") | [HANDOVER-S20](HANDOVER-S20.md) §5, trap 17 |
