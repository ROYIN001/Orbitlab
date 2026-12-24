## CHANGELOG

- Tests: thirteen unit tests that fly whole missions have a time limit of their own (30 s) in place of Vitest's default 5 s, which they had come within a second and a half of on slow runners. One of them passed it by 26 ms and stopped a publishing run (Pages 51553379747). No assertion, case or product code changed.

## PROGRESS

| Unit tests near the default time limit | In review (PR #359) | Measured on 13 CI and Pages runs of 2026-12-23 and 24: the same test takes three times as long on the slowest runner as on the fastest (falling-frames 1.7 to 5.03 s). Every test under the default limit whose slowest run passed 3.5 s now states its own, with what was measured, as its neighbours that fly missions do. Left for PR #356, which edits their files: explicit-guidance (4.9 s), physics-core (4.8 s), lessons (3.7 and 3.6 s). | none |
