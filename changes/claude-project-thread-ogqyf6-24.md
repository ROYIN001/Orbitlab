## CHANGELOG

- Tests: the browser journey `fx8-context-loss` takes its two pictures of the Orbit view at one instant of the orbit, paused. It took them with the clock running at 300 times real time, about 35 minutes of orbit apart, so whether they agreed depended on the hour of the day, and Pages run 51326393306 (`5d7bd454`) failed on it at 12:06 UTC (75th percentile pixel change 13, limit 12). The limits are unchanged. No code of the app changes.

## PROGRESS

| Pages: `fx8-context-loss` on the Orbit view | In review (PR #350) | The build before #348 gives 11.6 of 255 at the same hour, so #348 is not the cause. With both pictures at one instant the change is 0 or 1 at 00:00, 07:00, 12:06 and 18:00 UTC; with the Earth left out after the restore it is 38 and the journey fails, as it should. | [fx8-context-loss.mjs](../../tests/browser/journeys/fx8-context-loss.mjs) |
