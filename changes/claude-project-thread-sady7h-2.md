## CHANGELOG

- Tests: 28 unit tests that fly missions or read many files have a time limit of their own (30 s) in place of Vitest's default 5 s, which they had come within two seconds of on slow runners. Two of them passed it by 26 and 59 ms and stopped two publishing runs in a row (Pages 51553379747, attempts 1 and 3). No assertion, case or product code changed.

## PROGRESS

| Unit tests near the default time limit | In review (PR #359) | Measured on 26 CI and Pages runs of 2026-12-18 to 2026-12-24: the same test takes about three times as long on its slowest run as on its fastest (falling-frames 1.6 to 5.03 s). Every test under the default limit whose slowest run passed 3 s now states its own, with what was measured beside it, as its neighbours that fly missions do. | none |
