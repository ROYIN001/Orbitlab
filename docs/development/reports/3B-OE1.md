# OE-1 • numerical orbit comparison in Sky

[Owner decision](../../DECISIONS.md#s20-phase-3b-oe-1-14-december-2026), 14 December 2026.
Base `5e3d84b5` (OE-2), implementation `307e8775`, rendering changes `abc21023`.

## How to read the comparison

At Engineer level, pick a satellite in Sky and open **Compare orbit predictions**.
The dialog captures the Sky time, elements, source, age and Earth orientation
table. The Sky clock continues to run behind it. Recomputing with other forces
keeps the same start. **Use current Sky time** reads a new start.
Changing settings hides the previous result. Stop,
close and any change of source cancel the job. The default playground and Sky
calculations, saved work and lesson grading are unchanged.

The worker starts from the catalogue prediction at that exact Sky Julian date.
It converts TEME to GCRF using the instant's Earth orientation. Cowell and
universal-variable Kepler start from that position and velocity with the same
EGM2008 GM. The catalogue curve continues from the original elements, using
SGP4 or its deep-space branch. At each sample all three vectors share a time
and frame. Elapsed time is SI seconds, with UTC recovered through TAI. The graph
shows the Euclidean separation of the two predicted positions before display
rounding. Distance between models cannot establish accuracy against the real orbit.

The choices are central gravity, J₂, zonals through J₄, and EGM2008 to degree and
order 20. Solar and lunar gravity, radiation pressure and NRLMSISE-00 drag are
independent switches. The assumed area/mass ratio applies to drag and radiation,
with Cd 2.2, Cr 1.3, both solar indices 140 and Ap 15. The tolerance controls
DOP853's local step test. The output interval is independent of its adaptive step.
The 1.5, 6, 24, 72 and 168 hour options have 91, 361, 721, 865 and 1,009 samples.
When Earth orientation is held at the edge or missing, the dialog reports the
approximation. Missing initial states disable calculation. A failed or incomplete
trajectory clears the display and permits a shorter retry.

## Size and changes

The shared worker imports the existing solvers. Each dialog has its own entry,
loaded only on request, and the runner is shared. As in OE-2, the build packs
the Earth orientation table in the compiled JS. It now stores second differences
of the scaled integers, falling back on unsafe integers or unsupported precision.
The public JSON stays intact. The test checks every reconstructed value with
`Object.is` and the identity of the two module exports.

| Decimal kB, committed snapshots | Base | OE-1 | Approved ceiling |
|---|---:|---:|---:|
| Initial incl. HTML | 3,912.3 | 3,907.1 | |
| Initial gzip | 1,209.4 | 1,206.7 | |
| Initial Brotli | 998.8 | 997.1 | |
| Orbit tools worker | 2.690 | 4.431 | 5 |
| Other chunks | 2,359.2 | 2,371.0 | 2,410 |
| Precached code | 11,312.5 | 11,326.9 | 11,362 |
| Entire precache | 12,431.3 | 12,445.7 | 12,706 |

The prototype trial measured 4,156 worker bytes. D-38 moves 2 kB from other
chunks to this worker. D-25 scope exceeds the usual 400 lines to keep the shared
job, settings, chart and offline journey together. CSS and the three-language
panel text account for 179 lines. No change to a solver, model constant,
scientific reference or test timeout is included.

## Reproduction and evidence

Use Node 22.23.3, `npm ci`, `npm run build` and `npm run budget`. Run
`node tests/browser/run.mjs oe1-propagation oe2-frames` with Playwright's
Chromium 153. The tests cover the frozen epoch, the six components at time zero,
the point-mass comparison, model switching, refresh, stopping, delivery failure,
retry and closing. The Russian 320 px run opens the panel offline under service
worker control. The Thai and English widths are 1,280 and 1,024 px.

The translation check ran with `VITE_ORBITLAB_I18N_DUMP=1` on both revisions.
Removing exactly the following new key in each raw and resolved dump restored
all 5,204 existing entries byte for byte and in order. Only the Sky segment
changed. The panel dictionaries ship with the lazy panel.

| sky.numerical.title | Value |
|---|---|
| th | เปรียบเทียบการคำนวณวงโคจร |
| en | Compare orbit predictions |
| ru | Сравнение прогнозов орбиты |

## Local checks and limits

The local default suite passed all 11,527 cases across 437 files with
`npm test -- --maxWorkers=2`. This run spanned the rendering change. A fresh
run of 216 cases in 20 files on the final code covered both tools, Sky, the
playground, translations, privacy, architecture and repository hygiene. The
verification and browser sharding scripts passed 141 Node checks. TypeScript,
the production build and the bundle budget passed. These checks cover two of
the 64 browser journeys selected for CI.

Both browser journeys passed on `abc21023`. A separate Sky check used THEOS-2
(58016) and THAICOM 8 (41552), checked SDP4 for the latter and checked that
the control is absent at Explore level. The bundled satellite snapshot is dated
26 September 2026. These exercises check the software with that snapshot.
They do not measure error against observations.

### Browser timing for M-ORBIT-022

The first implementation continued to draw the covered scene and drew the plot
twice. The revised version advances the clock, skips the covered scene and draws
the plot after layout. With the panel already open on THEOS-2, the test selected
each span, clicked Run and counted animation frames until the result became
visible. It recorded main-thread long tasks with PerformanceObserver. Settings
were 20 × 20 with all four forces enabled, 0.010 m²/kg and tolerance 10⁻¹³.

| Span in hours | Samples | Time to result in ms |
|---:|---:|---:|
| 1.5 | 91 | 119 |
| 6 | 361 | 182 |
| 24 | 721 | 333 |
| 72 | 865 | 917 |
| 168 | 1,009 | 1,551 / 1,333 / 1,367 |

Chromium 153 with SwiftShader reported no main-thread task of 50 ms or more
during those seven calculations. The longest interval between frames was
65.7 ms. The three-second idle sample had two long tasks (95 and 78 ms).
These are measurements from a shared machine and exclude opening the panel.
A separate 168-hour run just after a screenshot, with concurrent browser and
unit tests, took 2.14 s and recorded one 70 ms main-thread task. The monitor
does not identify its cause.

After the other tests finished, a second series at 1,366 × 1,100 and device
scale 1 waited until the new SVG existed. For the same five spans, it measured
152, 311, 357, 1,131 and 1,510 ms. Two further seven-day runs took 1,349
and 1,400 ms. No long task or long animation frame was recorded. The longest
interval between frames during calculation was 46.6 ms.

### Worker comparison

The [standard T-1 comparison with W-L data](../../../tests/browser/t1/README.md#after-w-l-with-committed-data-oe-2)
**passed** on `5e3d84b5` and `abc21023` in Chromium 153.0.8010.12. All 12 worker
digests matched across the two builds. The two recheck inputs reproduced
`cc2b9830f247` and `4d626af5eff2`. Cancellation, precache and all failed-load
checks passed. Monte Carlo completed both samples in 107.9 and 102.5 seconds,
respectively, below the unchanged 120 s limit. The digest was `5931bf5ac50d`.

An earlier standard attempt with the base and the first implementation timed
out on Monte Carlo after one sample on each. A local diagnostic allowed 600 s
to observe that worker and completed in about 146 and 149 s, returning the same
digest. The final comparison above used the unmodified harness for both builds.

### D-64

D-64 changes from `a5e12ba2e69b90238375e1943e6ab2a9fec6b1f08b5a7addd70e36118df8e9c0`
to `3d2854898f2394669e60bd40e8d63f539b837782869b109e4a808d0c74290071`.
The worker now reaches the new propagation adapter. The prior heavy and fleet
results do not cover this implementation.

## PR #318

Two independent reviewers passed `9cc3f2f9` and accepted the D-25 scope. Their
checks included the seven-day histories of THEOS-2 and THAICOM 8, the packed
Earth orientation data (9,591 numbers), T-1 response bytes, browser journeys and
the worker size. OE-2 screenshot capture timed out under concurrent browser
load and passed in isolation with screenshots enabled. Three fresh first loads
per build passed with no console errors.

[Initial CI](https://github.com/ROYIN001/Orbitlab/actions/runs/49223345811)
passed the build, typecheck and all five browser shards. One unit case in
`tests/explicit-guidance.test.ts`, “PEG puts a stage into its orbit and plane
from far off it”, reached 5,618 ms against a 5,000 ms timeout. Repeating the
file locally yielded 2,453 ms for this case. The test and timeout are unchanged.
The fragment records that first run. See [PR #318](https://github.com/ROYIN001/Orbitlab/pull/318)
for the subsequent CI result on the final revision.
