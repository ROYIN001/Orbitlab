# OE-6 · Relative motion

## Try the same orbit with two linear models

Choose Orbit → Engineer → Maneuvers → **Relative motion → Ellipse**.
Two spacecraft start at perigee. One is 10 m above the other with zero
relative velocity in the rotating frame. The reference perigee is 400 km,
eccentricity is 0.1 and period T is 6,504.482 s. At ¼ T the two-body
separation is 67.400 m. Switch from **YA · elliptic** to **CW · assume
circular** at the same instant. The dashed prediction changes while
the solid path and the physical separation stay fixed.

| Time | YA position difference | CW position difference |
|---|---:|---:|
| ¼ T | < 1 mm | 15.478 m |
| T | 20.3 mm | 163.284 m |
| 5 T | 490.1 mm | 816.419 m |

In the circular **10 m higher** case the two linear models coincide.
After one period their position differs from the two-body prediction by
11.0 mm. Change the initial offset to 1 km. The difference is now
109.669 m. A small initial separation alone cannot tell you how long
the approximation will hold.

## What the tool computes

- A reference state and a second state in Earth-centred inertial space
  define the rotating R/S/W coordinates. R points out, W follows the
  reference angular momentum and S = W × R. The relative velocity is
  the inertial difference minus ω × Δr, resolved along R/S/W. Omitting
  the rotation would give a different starting orbit for the second
  craft. An absolute orientation and calendar epoch are unnecessary
  for this central-force experiment.
- [E-2](P3-E2-relative.md) supplies the two linear transition matrices
  and `relativeKepler`. The latter propagates the two orbits separately
  under point-mass gravity. The linear comparison uses Clohessy–Wiltshire
  for a circle and Yamanaka–Ankersen for an ellipse. For e > 0 the
  optional CW comparison assumes a circle with the **same period**.
  See [the derivation and references](../plan/S20-phase3-3A.md#task-3-relative-motion-p3-e2-for-oe-6).
- Earth's gravitational parameter is 398600441800000 m³/s². Heights
  use a sphere of radius 6,378,137 m. Enter 200–35,786 km at perigee,
  e from 0 to 0.7, starting true anomaly from 0° to 360° and ¼–5 turns
  in quarter turns. Each initial position and rate component is limited
  to ±10 km and ±10 m/s. The complete osculating orbit of the second
  craft must have perigee at or above 120 km, even if the displayed
  interval misses perigee. The threshold is a modelling choice. It
  does not establish operational clearance.
- The worker evaluates each time from the initial state at intervals of
  T/720. The plots connect samples. The cursor selects a computed state.
  The three plane projections use equal scales. Position histories can
  use different scales. The displayed difference is the Euclidean norm
  of all three position residuals. The maximum is over the samples only.
  Differences below 1 mm use a reporting floor because the two Kepler
  positions are subtracted after propagation.
- Both solutions omit oblateness, drag, other bodies, thrust and
  navigation uncertainty. Large offsets and long spans can put the
  linearized solution far outside its useful range. The result measures
  model disagreement. It is not a forecast of real flight accuracy.

## Verification

The [brief](../plan/S20-3B-OE6.md) records the numerical bounds,
[reference generator](../../../tests/fixtures/astro/tools/relative/make_oe6_fixture.py)
and initial probe. The generator propagates the two ellipses using
eccentric anomaly and differentiates the complete relative solution
in the direction of the input vector. None of the application's
transition matrix formulas enter that calculation. The check covers
84 sample times across twelve initial states and all six components
of each of the three results. The 80-digit and 110-digit reference
calculations agreed to within 7.45 × 10⁻³⁵ in all components.

The [tests](../../../tests/oe6.test.ts) failed first on the missing
job. All 19 passed with the job in place. In a separate copy substituting
CW for YA failed nine tests, including all eight non-circular reference
cases (3–6 and 8–11, zero-based). The four circular cases passed. The
original module was restored and compared byte for byte. The existing
E-2 tests also passed all 15 cases.

### Sequence and independent check

The E-2 generator, test bounds, matrix code and Kepler comparison were
already on main in [#311](https://github.com/ROYIN001/Orbitlab/pull/311).
For the additional OE-6 reference the generator wrote its fixture at
19:42 UTC on 15 December. The 19:44 test failed to import the missing job.
The first passing run ended at 19:45. I committed this additional reference
and the wrapper together in `08a93d39`. That differs from S20 §7.1, which
calls for a separate reference commit before implementation. The fixture
and registered limits have stayed fixed. The review regressions in
`1857ca0c` precede their fixes.

The independent physics reviewer reproduced the fixture hash and used an
88-digit calculation based on the eccentricity vector and complex-step
differentiation. The check covered the 84 epochs, 410 further epochs on
50 other accepted orbits, two rejected low orbits and the full grids of
three examples. The largest sampled differences for **Out of plane** are
7.705585 m at sample 1,246 for YA and 7,692.644 m at sample 1,241 for CW.
The same sample must be selected even when the displayed projection omits
one of the three coordinates.

The limits in the brief apply to the **registered fixture**. Results at
other points in the input range can differ more. With perigee 35,786 km,
e = 0.35, true anomaly 15.6°, start [10000, −10000, 10000] m and rates
[10, 10, 10] m/s, the YA numerical difference at 5 T was 3.15 µm and
2.61 × 10⁻¹⁰ m/s or less, above the fixture row's 0.1 µm and 10⁻¹⁰ m/s.
At e = 0.7 and 13.75° the errors reached 0.4143 mm and 3.92 × 10⁻⁸ m/s
or less. The sub-millimetre reporting floor applies throughout.

### Findings on the first revision

The interface reviewer blocked `2c45cae0`. These cases informed the fixes.

- Simulating the missing Chromium 94 AbortSignal methods prevented
  all calculations. Use the aborted flag and supply an AbortError
  when a browser lacks the reason. Test cancellation before and
  after worker creation.
- At 320 px on the extreme five-orbit case, selecting 2.5 T on the
  shared axis returned sample 1,629 on R and S and 1,782 on W. Align
  the time origin and the three label centres. All must select 1,800.
- On a path with an early reversal the first 16-pixel chord pointed
  at 172.43°. Draw the initial tangent from the projected rates.
  Stop at the first turn and omit an unresolved marker.
- Restore keyboard focus inside the modal before removing its retry
  button. Keep retries for the two dialogs separate.

The physics review also led to two regressions bracketing the perigee
limit by 0.1 m and checks on worker replies for a different starting
anomaly or unusably large numbers. The 120 km cutoff and original
fixture bounds are unchanged.

The corrected browser journey passed all three languages in Chromium 153.
It includes a cold offline opening on the 320 px Russian screen, a simulated
missing API, keyboard retry, both projected-time regressions, the 3D maxima,
cancel, reset and restoration of the planner. On the first attempt the local
machine was also running T-1 and other tests. It exceeded 360 seconds during
the third language. Running the corrected journey alone took 204.5 seconds
with the same limit. The two worker-language tests that exceeded their
5-second limits under load passed in isolation, in 3.40 s and 0.11 s.
The existing Lambert journey reached its 240 s limit during the third
language on this software GPU. At `BROWSER_SCALE=0.125` it passed all
three in 177.6 s. The scale changes the pixel density of the rendered
canvas. The CSS viewports, assertions and time limit stayed the same.

In Chromium 153, Firefox 155 and WebKit 26.6 the compiled worker produced
43,212 rows each (12 inputs × 3,601 samples), passed the same 84 reference
epochs in each browser and refused all four invalid or low-orbit requests.
A separate check mounted the compiled panel directly in each engine.
All 64 checks per browser passed, covering Thai at 1,366 px, English
at 1,024 px and Russian at 320 px. These are software browser checks.
Minimum-version phones and tablets were not available.

## Integration and size

[The owner's decisions](../../DECISIONS.md#s20-phase-3b-oe-6-15-december-2026)
followed “เริ่มงาน OE‑6 ตามแผน” on 15 December 2026. After the prototype the
owner answered “อนุมัติร่างและการย่อตารางตามที่เสนอ” and
“เปิด PR ให้เอเจนต์อิสระ 2 คนตรวจ รัน CI และ Heavy + Fleet หนึ่งรอบ รวมเมื่อผ่านครบ แล้วติดตาม Pages”.

The experiment uses the shared Orbit tools worker and opens on demand.
It does not set the planner's mode, inputs or spacecraft. No Launch
source, flight record, snapshot or dependency changes. For D-25, the
change exceeds 400 lines so the worker, acceptance reference, display
and three translations can be checked together. The build change keeps
the whole feature within existing D-38 ceilings.

The build packs the standard magnitude table using the existing signed
difference codec. Source data stay as supplied. The trial build reduced
the generated module from 37,452 to 7,143 bytes. The source credit,
catalogue keys and all 3,166 values matched. Unsupported inputs retain
the ordinary Vite JSON module.

Local production builds with committed data in decimal kB follow.
The initial page still references 41 files. The panel and the new
engine stay outside that set.

| Group | Base 0fedd1bf | Trial | Corrected 7382776e | Ceiling |
|---|---:|---:|---:|---:|
| Initial including HTML | 3,894.3 | 3,894.9 | 3,895.0 | |
| Initial gzip | 1,207.1 | 1,207.4 | 1,207.5 | |
| Initial Brotli | 997.7 | 998.2 | 998.1 | |
| Orbit tools worker entry | 3.568 | 3.660 | 3.660 | 5 |
| Other chunks | 2,398.6 | 2,404.8 | 2,405.4 | 2,410 |
| Precached code | 11,333.8 | 11,340.5 | 11,341.2 | 11,362 |
| Entire precache | 12,452.6 | 12,459.2 | 12,459.9 | 12,706 |

The unconnected calculation in `08a93d39` kept the base D-64 hash
`4fcf1bb3`. The first integrated head changed it to `0ae58c77`. Validation
of the additional fields in the corrected job changes it to `f287053f`,
so the release requires fresh Heavy and Fleet evidence.

### Checks before release

The local build on `7382776e` passed type checking and the budget.
The focused run passed 231 cases in 18 files, plus both worker-language
cases in isolation. All 152 verification and browser sharding checks
passed. The trial and corrected builds passed the checks of 162 file
checksums and 128 precache revisions.

The [T-1 harness](../../../tests/browser/t1/README.md) with the committed
snapshots and Chromium 153 hit its 120 s limit on Monte Carlo on the base.
On the trial it also timed out on flight and tune under concurrent load.
The two complete harness commands therefore returned failure. To check
the outputs, separate diagnostics let the timed-out workers finish with
the same requests, `runInPage` function and canonical encoding. No project
timeout or comparison rule changed.

- Monte Carlo returned both replies in 441.2 s on the base and 407.4 s
  on the trial. Their canonical output was identical.
- The separate candidate checks received all 61 flight messages in
  139.3 s and the tune result after 30 progress messages in 58.3 s.
  Both matched the original complete outputs byte for byte.
- Across all twelve earlier workers the completed canonical byte sequences
  agreed, including both W-L recheck inputs. Cancellation, precaching
  and failed imports passed in both original runs. The static imports
  of the twelve workers in the corrected build were also checked against
  the trial. The recheck build stamp and corresponding chunk name differ.
  The new worker entry belongs to the separate OE checks.

[First CI run](https://github.com/ROYIN001/Orbitlab/actions/runs/49635381152)
on `2c45cae0` failed during setup of browser shard 2. Ubuntu's lists
loaded. The Microsoft package source returned HTTP 403 to
`apt-get update` before Chromium installation. The same source succeeded
on other runners in this run. Twenty-three of 29 smoke journeys ran.

All 11,625 unit cases ran, with one timed out. The existing Electron
ascent in `tests/ascent.test.ts` took 32.364 s against its 30 s limit.
That case took 12.979 s in the previous PR's
[CI](https://github.com/ROYIN001/Orbitlab/actions/runs/49594118131)
and 18.205 s during the previous
[Pages build](https://github.com/ROYIN001/Orbitlab/actions/runs/49607717757).
Locally the isolated case passed in 29.888 s on `7382776e`. None of
the 145 modules reached by bundling the test and its two setup entries
changed. The test and its limit are unchanged. Require a complete fresh
CI run on the revised head. Keep reports from different runs separate.

## Reproduction

Use Node 22.23.3, `npm ci`, `npm run build` and `npm run budget`.
Regenerate the reference outside CI using Python with mpmath 1.4.1.
Run the following checks from the checkout.

```sh
python tests/fixtures/astro/tools/relative/make_oe6_fixture.py
npm test -- tests/oe6.test.ts tests/oe6-panel.test.ts tests/astro-tools-relative.test.ts
node --test tests/verification/*.test.mjs tests/browser/shard.test.mjs
node tests/browser/run.mjs oe6-relative oe5-lambert
node scripts/verification/d64-hash.mjs HEAD
```
