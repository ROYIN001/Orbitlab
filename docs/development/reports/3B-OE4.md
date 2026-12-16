# OE-4 · Finite burns and rendezvous

The owner authorized OE-4 on 16 December 2026 in chat.

- “ปิดงาน OE-4 ต่อให้เรียบร้อย”
- “ใช้ฐานร่วมกับ OE‑5 ให้ R5.2 นำไปใช้ต่อ แล้วทำ finite burn และเป้านอกระนาบให้ครบ”
- “ใช้วิถีที่แก้แล้วเมื่อเปิด J2 และคงผลเดิมเมื่อปิด J2 โดยตรวจตารางก่อน–หลัง”
- “เปิด PR ให้เอเจนต์อิสระ 2 คนตรวจ รัน CI และ Heavy + Fleet รวมกัน 1 รอบ รวมเมื่อผ่านครบ และตาม Pages จนเว็บจริงพร้อม”

After review, on the same day, the owner answered “อนุมัติร่างและผลก่อน–หลัง J2”,
“อนุมัติให้แยกตรวจทั้งสองกรณีและระบุแหล่งที่มาตามจริง” and
“อนุมัติการย่อตอน build โดยคงเพดานและข้อมูลเดิม”. This covers the screen
and copy, [the J2 table](#before-and-after-measured-on-the-frozen-inputs),
the two distinct checks for Curtis and GTO to GEO, and lossless packing
of the Thai question text. See [the decision](../../DECISIONS.md#s20-phase-3b-and-the-j2-comparison-oe-4-16-december-2026).

**D-25.** This exceeds the usual 400 changed source lines. A new
propagator result, its transfer checks, worker boundary, controls and
O03 adoption have to agree on the same commands and the same cutoff.
Shipping an intermediate state would expose an unchecked result or a
different budget, and a second change to the worker would move D-64
again. The reference, computation and interface are separate commits
for review within one PR. Both reviewers should check this reason.

## Before implementation · 16 December 2026

[Brief and frozen bounds](../plan/S20-3B-OE4.md).
Base `1b24507f8fd48cb8a6b76309217c651829345686`, Node 22.23.3,
[Heavy and Fleet](https://github.com/ROYIN001/Orbitlab/actions/runs/49642831072)
under D-64 `f287053f7064f750b584cac17e5573abe46affbfdda19b230f8d5b27a79d8989`.
Two independent reviewers will check the release, one focusing on
physics and reference reproduction, one on the interface, workflow and
regressions. There is no fit to flight data or change of flight model.

[Reference recipe](../../../tests/fixtures/astro/tools/finite/README.md)
and [source identification](../plan/S20-3B-OE4.md#scope-and-tests-set-before-implementation).
The references were generated independently of the application.
SHA-256 digests

| Input | SHA-256 |
| --- | --- |
| make_oe4.py | `9ab094ba7dbb48c0397b8473dc2b4c84c4b19faed51d337edbc779cc9932a0ab` |
| oe4.json | `357e5b3795f2b0d08bf1dcd2bd8abc3af51224d2921c32f4b64d13fb1d45bb03` |
| Orekit archive | `37ffc05d7693ec45b4ebb19c8fe54c547501e871abac9a64a6ee3dcd49ab3ad6` |

### Predicted changes, J2 on only

PF-04 asks for a flight from 400 to 800 km at JD 2461309.5, phase
−6°, departure 600 s, flight 2800 s. The position at 1 µs past arrival
should differ from the target at arrival by about 7 mm, under 0.1 m.
The after-burn velocity must stay within 0.1 mm/s. The independent
secular solution predicts these costs. For the minima use the same
independent solver on columns 58–63, rows 14–25 of the original search,
starting at the chaser's velocity. Cells numbered from zero.

| i | Old miss, m | Old → predicted cost, m/s | Old → predicted best, m/s | Old → predicted cell |
| --- | ---: | ---: | ---: | --- |
| 0° | 59500.572 | 1298.525 → 1274.950 | 237.667 → 229.465 | 60,22 → 60,22 |
| 51.6° | 15329.325 | 1275.285 → 1271.529 | 264.302 → 270.188 | 61,18 → 61,19 |
| 98° | 28365.762 | 1258.623 → 1269.444 | 231.125 → 229.891 | 61,18 → 61,18 |

Expect J2-on Δv, burn vectors, arrival orbit, O03 costs and the resulting
time selection to change. Expect some old grid holes to change as the
corrected path clears or touches the entry line. Cells that cannot be
verified in the secular model (including open transfer orbits) must
be blank. Test every surviving cell against the actual flown plan.

### Must stay fixed

The 99 default J2-off plans and budgets, all 33,792 off cells and minima,
and the 120 boundary calls have their byte digests in
[oe4-defaults.test.ts](../../../tests/oe4-defaults.test.ts).
No change to the default lessons, launch grades, flight models, Apollo,
published golden outputs or any of the twelve original worker streams.
No re-record beyond PF-04's explicit known-defect assertion. The base
run passed both digest tests. It failed the new PF-04 assertion with
59500.57161749341 m at 0°. The burn acceptance suite could not load
the new engine entry points on the base, as expected.

## What the two models compute

The playground still uses its own secular J2 rates, with μ =
398600441800000 m³/s². A Lambert solution seeds the departure
velocity. Recompute the orbit and its rates for every trial. Correct
three components with the same central-difference sensitivities,
pivoted solve and damped Newton steps as OE-5. Reject an open transfer,
a change of sense, a sweep of a full revolution or more, a passage
below 100 km, an incomplete correction or a failed state round trip.
Matching velocity alone was the source of the PF-04 error. A verified
grid cell now uses the cost of the same two burns flown by the plan.

New targets are circular. Inclination and ascending node refer to the
target's epoch. Phase is the difference of the arguments of latitude
in the two planes. A different target epoch in the numerical API is
accounted for before propagating it. A blank cell means that this
method did not verify a usable trajectory. It cannot rule out other
branches, more revolutions or a different force model.

The optional finite calculation takes the playground state at ignition
and uses the shared Cowell integrator between there and cutoff. Use
EGM2008's μ = 398600441500000 m³/s² with the central term or with
degree 2, order 0. Supply the common Earth-orientation table. There is
no drag, third body or radiation pressure. These are numerical model
checks, not real-world guidance accuracy.

For exhaust speed c, thrust F and commanded increment d, start with m,
use m(1 − exp(−|d|/c)) kg and divide by F/c for engine time. The
direction d/|d| is fixed in GCRF per burn. Recompute every mass, duration
and end time when varying the two outer commands. Centre each arc at its
scheduled time and split the integration at every switch. With J2, an
osculating apogee may recur a few seconds after the previous burn. Only
the optional finite schedule waits through perigee to use successive
passes. The original impulse schedule stays unchanged. First ignition
can precede the orbit epoch. The limit from ignition to cutoff is seven
days, less than 50,401 output intervals at a uniform 12 s before extra
subdivision for engine timing and mass. Reject overlapping commands,
empty burns, inadequate propellant and paths below 100 km. Check the
minimum between samples on the same Hermite cubics as playback.

- For rendezvous fit the target's position and velocity at **cutoff**.
- For a split circularization fit the radius and plane of the impulsive
  result, radial and normal speed zero and circular speed. Longitude is
  free. The first and last increments keep equal magnitudes. Verify
  direction in the plane separately.
- For other discrete burns, including a single apogee burn, fly the
  commands unchanged. The plot and orbit readout show what was achieved.
  The continuous Edelbaum spiral has its own existing model.

A separate integration evaluates the field with fresh orientation at
every stage. Acceptance requires the original bounds, a usable final
orbit and enough propellant for the **fitted** increments in O03. Loss
is the signed velocity component of the generalized impulse comparison
in the brief. The positions of the two gravity-only midpoint states
can differ. This measure can be negative. The total cost change also
reflects targeting. The two quantities need not agree.

The shared base for R5.2 is `src/astro/tools/burn.ts` (segment and
equivalent impulse), `correct.ts` (local transfer sensitivities and
Newton iteration) and the existing Cowell thrust and mass model.
OE-5 keeps its fixed endpoints and original engine timing. OE-4 uses
centred arcs and a moving target. No general orbit-determination or
covariance model is implied by these transfer derivatives.

## Before and after measured on the frozen inputs

| i | Miss before → after | Cost before → after, m/s | Best before → after, m/s | Verified cells after |
| --- | ---: | ---: | ---: | ---: |
| 0° | 59500.572 m → 3.485 mm | 1298.525 → 1274.950 | 237.667 → 229.465 | 1354 |
| 51.6° | 15329.325 m → 7.455 mm | 1275.285 → 1271.529 | 264.302 → 270.188 | 1585 |
| 98° | 28365.762 m → 3.836 mm | 1258.623 → 1269.444 | 231.125 → 229.891 | 1633 |

The three minimum cells match the prediction. The largest velocity
difference including the 1 µs time offset was 0.00776 mm/s. At the same
400 → 800 km and −6°, change the plane from 51.6° to 52.6° and the
node from 0° to 2°. The secular solution costs 1365.670 m/s at 600 s
and 2800 s. The grid's cheapest departure and duration are 65249.512 s
and 2309.740 s. At that cell the weather craft needs 426.789 m/s as
impulses and 444.329 m/s with finite burns. The latter uses 241.150 kg
of its 756 kg. All 8015 selected cells across the five grids cost exactly
the displayed amount when replanned. The largest miss was 5.115 cm.

For completeness, here are the **default** rendezvous searches for
all Orbit presets at the same epoch with J2 enabled. Each column pair
compares its own cheapest cell at the exact arrival time. Rounding
below 0.001 mm is shown explicitly. These are additional checks,
independent of the three PF-04 departures above.

| Preset | Filled cells | Best column,row | Δv, m/s | Arrival miss |
| --- | ---: | --- | ---: | ---: |
| leo | 2086 → 1508 | 4,25 → 4,24 | 213.400 → 201.942 | 48.304 km → <0.001 mm |
| iss | 2016 → 1587 | 4,24 → 4,23 | 199.743 → 193.769 | 16.593 km → <0.001 mm |
| starlink | 2121 → 1690 | 5,17 → 5,17 | 205.938 → 206.564 | 9.075 km → 2.101 mm |
| sso | 2156 → 1783 | 5,18 → 5,18 | 188.060 → 180.972 | 25.227 km → 4.595 mm |
| polar | 2284 → 1991 | 5,21 → 5,21 | 151.600 → 152.380 | 29.152 km → 0.561 mm |
| gps | 3055 → 2633 | 0,37 → 0,37 | 321.592 → 321.583 | 6.190 km → 0.065 mm |
| glonass | 3051 → 2638 | 0,37 → 0,37 | 331.514 → 331.653 | 8.891 km → 0.051 mm |
| gto | 2827 → 2296 | 55,19 → 55,19 | 2572.960 → 2576.300 | 61.974 km → 10.936 mm |
| geo | 3058 → 2541 | 0,38 → 0,38 | 230.991 → 230.808 | 19.217 km → 0.018 mm |
| molniya | 2824 → 2344 | 63,18 → 63,18 | 2506.715 → 2519.586 | 19.193 km → 0.006 mm |
| tundra | 3008 → 2694 | 63,15 → 63,15 | 438.445 → 438.443 | 2.318 km → 0.002 mm |

All 23,705 surviving cells have matching plan costs and close within
4.32 cm and 0.00635 mm/s. The J2-on non-rendezvous plans, including
splits of 1–6 apogee burns, give identical bytes on all 143 checks.

## Independent measurements

The references, generator, red tests and bounds are in `5ec119c8`.
No application arithmetic had been written for this package at that
point. The same session did the pre-registration and implementation
in that order. The two independent reviews are separate from both.

| Witness | Largest error measured |
| --- | ---: |
| 10 Orekit endpoints including two 1300 s coasts | 0.0000142 m, 0.0000000179 m/s |
| Orekit mass | 3.42 × 10⁻¹³ kg |
| Orekit equivalent-impulse loss | 2.22 × 10⁻¹² m/s |
| Robbins short-burn approximation, 6 / 60 / 120 s | 0.00032% / 0.0403% / 0.1614% |
| Curtis companion, 128 fixed-direction pieces | 0.911 m, 0.00261 m/s in the velocity vector, < 10⁻⁹ m/s in integrated Δv |
| SciPy comsat, one burn | 0.00000225 m, 1.41 × 10⁻¹⁰ m/s |
| SciPy comsat, 2 / 3 burns | < 0.00000143 m/s per command, < 0.00000002 m/s total cost |

The [companion example identified as 6.15, part one](https://github.com/jorgepiloto/astrodynamics/blob/4a7e988b83b89cb4f4fab43f2531fc8bc9127d6b/integrate_thrust.m)
has 2000 kg, 10 kN, Isp 300 s and 261.1127 s firing from 480 km.
Its Δv follows directly from prescribed duration and flow. The cutoff
velocity comparison tests dynamics in addition. The example uses μ =
398600 km³/s² and g₀ = 9.807 m/s². The test approximates steering with
128 midpoint-pointed commands, uses that exhaust speed and retains
the app's EGM2008 field. It does not claim that this is a published
GTO example.

The independent comsat integrations give 1860.770282 and 1844.938963 m/s.
One uncorrected 1833.344097 m/s burn reaches a 31026 × 35891 km
orbit at 1.1303°. The distinction is observable even when perfectly
following the planned command. For three apogees the model gives
11.441 m/s of gravity loss and an 11.595 m/s increase in total Δv.
Remaining fuel is 35.777 kg, as against 47.072 kg for impulses.

## Negative controls and local execution

Use `npx vitest run tests/oe4*.test.ts tests/lambert-j2.test.ts` for the
numerical checks. A temporary pre-transform in a separate Vite config
changed one expression per run, without editing the fixture or source.

| Injected error | Failed checks |
| --- | ---: |
| Ignore J2 correction | 5 of 16, PF-04 and all four independent geometries |
| Thrust acceleration multiplied by 1.01 | 10 of 14 numerical witnesses |
| Reverse the sign of loss | 6 of 14 numerical witnesses |
| Multiply off-grid costs by 1 + Number.EPSILON | 1 of 2 byte-identity checks |

The four test files at the first review passed 32 numerical and identity tests.
Three further tests exercise incomplete replies, late results after Stop
and timeout. A production worker probe ran the three corrected searches
and ten finite cases on Chromium
153, Firefox 155 and WebKit 26.6. Each sent increasing progress through
1. The 39 costs agreed with their comparison values within 0.1 mm/s.

An additional check varied inclination from 0° through 180°, including a
polar target, and node from 0° through 360°. Going back to the original
plane with J2 off exposed a 6.53 × 10⁻⁹ m/s difference between the
original grid's Lambert arrival and the original plan's osculating
arrival. The receiver had compared those two values exactly. It now
checks the selected price against the original grid calculation in this
case and keeps the exact plan price check on the verified grids. All
32 combinations passed. A regression test compares every cell at nodes
0° and 360° when returning to the chaser's plane.

### Independent replay of complete commands

At `f5ebdfbb`, export the commanded GCRF vectors and centre times at JD
2460390.0. Reconstruct ignition from elements, repeat the mass and timing
calculation independently, then fly each complete sequence using the
Orekit setup from the reference generator. Check the three PF-04 cases
and the 52.6° target at 2° node with 800 kg, 500 kg propellant, 350 s
and 5000 N. Include the latter target at the cheapest grid time with
the weather satellite. Add 1, 2, 3 and 6 apogee burns with the comsat.
Run all nine with J2 off and on. Across the 18 cases, the largest
differences at cutoff were 0.907 mm, 0.000283 mm/s and 2.73 × 10⁻¹¹ kg.
The largest independent target residuals were 0.0198 m and 0.00268 mm/s.
An independent repeat reproduced the command file and replay log.

## Interface and release checks

Open **Orbit → Engineer → Maneuvers → Finite burns**. With no plan
selected, the three-apogee example opens. The single-apogee option
shows why reaching the planned Δv need not yield the planned orbit.
**Out-of-plane rendezvous** starts on a 400 km circle at 51.6°, changes
to a target at 800 km and 52.6° with 2° node and −6° phase, and searches
for the cheapest impulsive timing before correcting both engine runs.
The plot compares the full burn sequence with the impulses. The
readout uses radial height over a sphere of radius 6,378,137 m.
The slider starts at sample 333 of 500 intervals since ignition.
The residual checks the actual cutoff, independent of slider position.

In the planner, **Set target plane** exposes the target's inclination
and node. The same worker serves the timing grid and the selected
transfer. A change drops the pending job and clears its plan. Stop and
failure have different messages, both with a way to try again. Only
**Adopt orbit and debit propellant** in the dialog applies the result.
Applying a sample replaces the custom craft. The selected plan retains
the original engine and remaining propellant of a craft from Launch or
Build. Closing the preview without adoption leaves the plan alone.

### Size with the checked-in snapshots

Node 22.23.3, decimal kB. No budget or source assessment data changed.
The build swaps U+0E01–U+0E4E with U+0031–U+007E in shorter generated
third-argument string literals in six bank files. The same operation
restores the original strings before the question constructors run.
The application build reduced the bank from 414,745 to 313,741 bytes.
The 157 parsed questions including answers serialize to 433,469 bytes
in both builds, SHA-256
`61fe03d686b0ff72823cb6861bdb04351f9dfb0c2f46809b6d4985b62258b20f`.
The other exports including revision history compared equal as well.

| Group | Base | 404fd764 | D-38 ceiling |
| --- | ---: | ---: | ---: |
| Shared Orbit worker entry | 3.7 | 3.8 | 5 |
| Other chunks | 2405.4 | 2354.8 | 2410 |
| Precache code | 11341.2 | 11294.9 | 11362 |
| Cold page, report only | 3895.0 | 3907.3 | — |

The cold page adds 12.3 kB and references 47 files in place of 41.
The planner itself changed. The finite engine, dialog and job runner
are loaded on demand. The worker, code and data remain precached.

### Local tests

The production build, type check and size check passed. The focused run
passed 226 tests in 19 files, the worker graph 17 in one file and Node
verification and sharding 154. The panel ran in Thai, English and Russian
on Chromium 153, Firefox 155 and WebKit 26.6. Checks covered 320 px,
a single replay, a split injection, a target in another plane under J2,
cancellation, exhausted fuel and explicit adoption. These are software
browsers. Minimum-version hardware was unavailable.

The first whole-page run exposed a test epoch mismatch. At JD 2461391.02
the remaining fuel was 514.850135 kg, against 514.850359 kg on the
reference date, because Earth's orientation in GCRF changes. The test
now sets the browser clock to 2026-09-26T00:00:00Z (JD 2461309.5).
No tolerance changed. The full three-language journey passed in 42.3 s
locally at BROWSER_SCALE=0.125. It checks a cold offline opening on the
Russian phone, chunk retry, keyboard focus, a stopped grid, the SSO
arrival and the unrounded fuel in the next plan.

D-64 at 404fd764 is
`0717f3bb3053506c54fa349222716f0755d18754554114e555a69fc8e8d55fcb`.
The previous release's Heavy and Fleet evidence cannot cover this change.

## Independent review of PR #324

The physics and interface reviewers both requested changes on
`78093f33` and accepted the D-25 size rationale. The physics reviewer
regenerated the full Orekit and SciPy fixture byte for byte and passed
35 tests. The interface reviewer reproduced the bank digest and the
three-language journey. The following independent probes found issues
that these successes alone did not catch.

1. A waiting chaser could pass through perigee at the Earth's surface
   and still start an apparently safe transfer. Check the preceding
   coast from the actual planning time. The 5552.992 s example now
   fails for a start at zero and passes from 30 s before departure.
   The same guard covers a late first ignition in the finite calculation.
2. The receiver trusted the scalar residual of a claimed circularization.
   It now reconstructs the target tangent, direction, radius, plane and
   equality of the two outer command magnitudes. The test substitutes
   a replay and also changes a consistent orbit and final sample together.
3. Keep the plot of a 4000 m/s prograde escape available. Block adoption
   both in the panel and in its callback. The planner requires a period
   for subsequent work. An unverified impulsive solution now reports
   that directly, without suggesting a change in thrust.
4. A 10 kg spacecraft with 8 kg propellant can return with 9.322593 kg
   and 7.322593 kg. Allow the exact carried mass when it is below the
   minimum for a new craft. The next 100 m/s burn ran successfully.
5. A numerical cutoff is osculating. Save the Cartesian state for
   Lifetime's existing conversion. In the J2 out-of-plane example, the
   semimajor axis sent to Lifetime is 7,183,953.051 m. Taking the
   osculating elements as mean would give 7,178,137.000 m. Check the
   state and mass in the handoff while leaving impulsive adoption alone.
6. With the shared runner request aborted once, the old retry fetched
   a wrapper around a failed import. The planner and OE-4 panel now
   share one lazy loader for the runner itself. The first retry fetched
   its body at a fresh URL and both the timing search and dialog recovered.

### Results after the corrections

The first Lifetime change passed the physical state as a fourth argument
to `setOrbit`. The existing Thai satellite guard caught a second call
using the position reserved for the satellite identity. The physical
source now replaces the preset in the second argument. The Thai ID
remains exclusive to the one Thai satellite call. No guard was changed.

On `93f5a7bd`, 270 tests in 22 focused files and the three-language
journey passed. The panel checks passed in all nine language and engine
combinations. A separate Chromium probe confirmed 7,183,953.051 m in
the actual Lifetime request and a disabled adoption button on an escape.
A live failure injection rejected the mislabeled worker replay, continued
the 9.323 kg craft with its exact carried mass and loaded the failed
runner body on the first retry. The T-1 check on the initial application
build matched all twelve original workers. An additional diagnostic
compared 660 messages for 18 requests to the existing five Orbit tools
in each browser. All canonical bytes agreed within each engine.

The reviewed build passed all size checks with the original ceilings.
Precache code was 11,297.5 kB, other chunks 2,357.7 kB and the shared
worker entry 3.8 kB. The initial page referenced 48 files and 3,908.4 kB
(+13.4 kB vs base). All 172 file checksums and 138 precache revisions
verified. In a local service worker upgrade from the checked Pages
artifact of `1b24507`, the old cache was replaced, the test storage key
survived and a cold offline reload ran the three-apogee plan and the
out-of-plane J2 search and debited the fuel. D-64 changed on the new
coast checks to
`942f40c5c5ee683e470f46cf959927ad25cb49675f69283f6351ab17b0f02524`.

The reviewed build repeated the full T-1 run with the same mode,
Chrome 153, the original inputs and the original 120 s limit. Both
builds passed alone, both re-check streams and every other worker digest
matched, and cancellation, failure to import and precache checks passed.
All 213 files reached at startup by the original workers in this build
were in the manifest.

### HANDOVER-K2 rule 2

The [first CI](https://github.com/ROYIN001/Orbitlab/actions/runs/49797668133)
tested `78093f33` with four extra runs of the new journey on each
browser job before its usual smoke shard. All 20 passed on the first
attempt. The journey is unchanged since then. Commit `965fb232`
restores the runner to the exact bytes on main.

| Browser shard | Passed | Seconds per OE-4 run |
| --- | ---: | --- |
| [1](https://github.com/ROYIN001/Orbitlab/actions/runs/49797668133/job/153423653589) | 4 / 4 | 44.321, 41.345, 40.396, 41.288 |
| [2](https://github.com/ROYIN001/Orbitlab/actions/runs/49797668133/job/153423653765) | 4 / 4 | 45.358, 45.002, 44.251, 44.191 |
| [3](https://github.com/ROYIN001/Orbitlab/actions/runs/49797668133/job/153423653632) | 4 / 4 | 54.040, 50.692, 51.662, 51.913 |
| [4](https://github.com/ROYIN001/Orbitlab/actions/runs/49797668133/job/153423653648) | 4 / 4 | 32.823, 32.496, 32.169, 32.338 |
| [5](https://github.com/ROYIN001/Orbitlab/actions/runs/49797668133/job/153423653737) | 4 / 4 | 58.490, 57.957, 58.070, 56.531 |

That run's source tree matched the PR head, with 11,661 / 11,661
unit assertions in 447 files and 29 / 29 browser smoke journeys.
The 20 additional runs are separate from that union. The final
release needs its own CI evidence, independent re-review and the
owner-authorized combined Heavy and Fleet run on the reviewed code.

## Release-gate timing correction

Both independent reviewers passed `09a59c6b`, including the corrected
handoff, orbit checks, recovery and D-25 rationale. Its
[combined Heavy and Fleet run](https://github.com/ROYIN001/Orbitlab/actions/runs/49803420903)
uses the hash recorded above. The subsequent release-gate correction
changes only the organization of one test file, this record and the
earlier field comment about which states Lifetime converts.

[CI attempt 1](https://github.com/ROYIN001/Orbitlab/actions/runs/49802575970/attempts/1)
and [the full fresh attempt](https://github.com/ROYIN001/Orbitlab/actions/runs/49802575970/attempts/2)
each collected 11,668 unit cases and passed all 29 smoke journeys.
The first attempt recorded one failure. The seven-template D06 setup
verdict took 5,094 ms against its 5,000 ms limit. GitHub also marked
the third unit job cancelled at the 30-minute boundary, after its report
contained all 8,219 passing cases. In the second attempt the same setup
verdict took 6,339 ms and its fleet comparison took 66,227 ms against
60,000 ms. No answer differed. Neither attempt counts as a pass.

In the earlier green CI those cases took 3,524 and 35,753 ms. In the
slow shard 264 of 266 other matched cases taking over 500 ms on the
earlier run slowed down too. All three D06 cases passed in isolation
with one worker. The setup and fleet comparisons took 3,482 and 38,862 ms.
The setup comparison also passed with a diagnostic configured to throw
on entry to the three changed functions in its transitive module graph.
The same timing problem is recorded in [OE-3](3B-OE3.md#ci-timing)
and [OE-5](3B-OE5.md).

`tests/d06-satellite-verdict.test.ts` now times each template separately
for both loops. It retains the full catalogue, order, design inputs,
round trips, fleet and each original expectation. The original 5 s
and 60 s limits still apply to the individual cases. All 17 passed
locally, with the largest of the seven setup checks at 1.80 s and the
largest of the seven fleet comparisons at 17.77 s. The inventory and
both NAPA-2 checks are separate. No runtime, reference answer, workflow,
browser journey or numerical bound changed in this correction.
