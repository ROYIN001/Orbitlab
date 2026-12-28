## CHANGELOG

- Tests: the flights of the three-stage Angara-A5 stop once they have named their orbit and fly the stack alone, so a slow runner no longer runs into the 5 s limit that stopped the first publish of #372. No change on the site.

## PROGRESS

| S20-LV, LV-4, follow-up: the new vehicle's tests in half the time | Merged, waiting for publish (PR #373 and its CI run, which the pull request names) | The Pages run of #372 (52292682283, first attempt) stopped on one new test at 6.6 s against Vitest's 5 s, on a runner 2.5 times slower than the two before it; the same assertions now take half the time or stand in two tests, and the case that flies a satellite's engine for hours states its own limit, as #359 has it for every test that passed 3 s on its slowest run | [VALIDATION.md](../VALIDATION.md) §4 (F20) |
