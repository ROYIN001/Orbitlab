## CHANGELOG

- Tests (bug fix; `r7-cross-system` after Soyuz-2.1b's lighter stages, Pages run 52875023515 at `cd888b03`): the journey that kept the site from publishing launches a crewed spacecraft of 7,400 kg, for 7,650, which is more than the mended rocket lifts to the station. Its flight is now in the unit tests as well, so that a change of the rocket shows in its own pull request and not only on the way to the site. No app change; no check or time limit changed.

## PROGRESS

| Fix: `r7-cross-system` after PR #380 (journey fix) | Merged, waiting for publish (PR #383) | The journey needs a crewed spacecraft that finishes the climb on its own engine and ends off its plane. With 7,650 kg it did on the old stages; on those of VALIDATION F22 the stack falls back at T+1,034 s. From 7,200 to 7,500 kg it does what the journey needs; 7,400 kg ends at T+3,896.8 s on 416 × 422 km with 644 of 888 kg left, only the node missed. It runs on Pages only (`smoke = false`), so no pull request had shown it. `tests/r7-flight.test.ts` flies the same mission from the same file (`tests/fixtures/r7-flight.json`): it fails with 7,650 kg and passes with 7,400. The journey passes on a local build | [VALIDATION.md](../VALIDATION.md), F22 |
