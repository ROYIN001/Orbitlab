# OE-4 · Finite burns and rendezvous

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
