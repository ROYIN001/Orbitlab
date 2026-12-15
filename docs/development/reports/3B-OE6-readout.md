# OE-6 · Wait for the readout before counting rows

The [first Pages run](https://github.com/ROYIN001/Orbitlab/actions/runs/49655718647)
after [#322](https://github.com/ROYIN001/Orbitlab/pull/322) failed the
Russian 320 px check in browser shard 5 at `85fab371`. The message was
“missing cross-track position or rates”. The job had already verified that
the time slider was at the start. The Russian page reported no script or
network errors. Its log did not distinguish a missing row from a wrong value.

The disclosure is a native `details` element. Its [toggle handler](../../../src/ui/orbit/oe6/playback.ts)
fills the table on opening. The event is queued. A click can complete
before the event runs, and Playwright's `locator.count()` reads the rows
at that instant. The check could therefore see an empty table.

## Reproduction

In an isolated page with the actual stylesheet, panel and worker from
the Pages artifact, select Russian at 320 × 640 with touch, choose R–W
and press Home on the time slider. Open the readout. Count immediately,
then wait until the sixth row is visible and inspect both value columns.
The test instrument recorded the count on entry to the toggle handler.
The first series called the original handler in the same event. The
second queued its call for the next animation frame.

| Chromium 153 on the Pages build | Immediate count missed six rows | Correct after waiting |
|---|---:|---:|
| Original event timing | 19 of 20 | 20 of 20 |
| One extra frame | 20 of 20 | 20 of 20 |
| Handler held until after the first count | 1 of 1 | 1 of 1 |

All 41 openings gave the initial R, S, W positions 100, 50 and 55 m
and rates 0.028, −0.2263 and 0.049 m/s in both columns. The check
reproduces a timing bug with the same symptoms. It cannot reconstruct
the precise timing of the original runner.

## Correction and scope

The [journey](../../../tests/browser/journeys/oe6-relative.mjs) waits for
the sixth visible row, then performs the existing exact count and 55 m
check. A missing sixth row still fails. There is no fixed sleep, retry,
assertion change or increase in time limits.

This is a test correction for the authorized OE-6 release under the
[standing bug-fix and S20 rules](../SESSION-PROTOCOL.md#1-merge-desk-the-owner-approves-each-merge)
and the [OE-6 approval](../../DECISIONS.md#s20-phase-3b-oe-6-15-december-2026).
No application, reference data or workflow changes ship. The [combined
Heavy and Fleet run](https://github.com/ROYIN001/Orbitlab/actions/runs/49642831072)
applies under D-64 while the full hash is
`f287053f7064f750b584cac17e5573abe46affbfdda19b230f8d5b27a79d8989`.

## Reproduce the journey

Use Node 22.23.3, `npm ci`, `npm run build` and Playwright Chromium.
Run `node tests/browser/run.mjs oe6-relative` or use `--dist` to name
an extracted Pages build. The corrected journey exercises all three
languages, retry and cancellation, the sliders, both models and a
first offline open on mobile.
