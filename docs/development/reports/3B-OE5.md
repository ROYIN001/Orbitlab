# OE-5 V2 • Lambert transfers

## Try the same trip three ways

Choose Orbit → Engineer → Maneuvers → **Lambert transfers**. The first
example is **One turn, two solutions**. A and B have radial heights of
1,200 and 4,500 km. B is at 145° in a plane inclined by 22°. Travel time
is 12,900 SI seconds from 2025-03-20 00:00:00 UTC. Keep the short final
arc and compare the two cards. Left and right refer to the roots of the
time-of-flight equation. Both make the specified number of full turns.

| Model | Branch | Total Δv in m/s | Lowest radial height in km | Propellant in kg |
|---|---|---:|---:|---:|
| Two bodies | Left | 4,330.12 | 378.49 | — |
| Two bodies | Right | 4,454.17 | 1,112.87 | — |
| Perturbations | Left | 4,375.63 | 359.60 | 629.0 |
| Perturbations | Right | 4,479.19 | 1,115.57 | 637.6 |
| Finite burns | Left | Unverified | Trial below the height limit | — |
| Finite burns | Right | 3,899.96 | 1,196.44 | 586.8 |

A 1,000 kg spacecraft carries 750 kg of propellant. At 5,000 N and a
specific impulse of 450 s the right branch burns for 383.2 s from A
and 134.7 s up to B. Both burns are inside the travel time. A 600 kg
propellant load suffices at the same initial mass. Try 580 kg to see
the shortfall. No result is handed back to the existing planner.

On the left branch, replaying the two-body departure with perturbations
misses B by 161.26 km. After correction the in-model miss is 0.23 mm.
Keep the commands fixed and add 0.1 m/s in GCRF +Y at A. The miss grows
to 3.28 km. A small numerical residual cannot predict real flight accuracy.

## Model and checks on an answer

- A lies on +X in GCRF. B is prescribed at arrival. Both endpoints use
  instantaneous circular reference velocities. The plot projects the
  path onto B's plane. Displayed height uses a sphere of radius
  6,378,137 m. Density uses geodetic height above the ellipsoid.
- The Lambert solver checks both directions, revolution counts and the
  minimum time. Exactly opposite rays need an explicit plane. A solution
  at the minimum time is counted once. A Kepler replay and the minimum
  radius on the flown arc check the seed. For endpoint radial velocities
  of the same sign, the oriented sweep distinguishes a long arc through
  both apsides from a short arc in a single monotone half of the orbit.
- Perturbed paths use the existing Cowell integrator with DOP853. Choose
  central gravity with J₂ or EGM2008 through degree and order 20. The
  optional forces are Sun and Moon gravity, solar radiation pressure
  with Earth shadow and drag in a corotating NRLMSISE-00 atmosphere.
  The panel reports forecast or held data and the activity assumption.
- OE-5 adds compact corrections to the analytic Sun and Moon positions.
  The [generator](../../../tests/fixtures/astro/sun-moon/make_oe5_offsets.py)
  reads the pinned [JPL DE421](https://ssd.jpl.nasa.gov/planets/eph_export.html)
  kernel. It evaluates TDB at the TT grid points. The corrections cover
  starts in 2019–2040 and the final two days of flight. See
  [data credits](../../../NOTICE.md). No other tool opts into these corrections.
- Newton iteration adjusts three velocity components for an instantaneous
  departure, or six for the two thrust intervals. The finite model uses
  constant inertial direction during each burn and mass flow F/(g₀ Isp).
  The projected area and coefficients stay fixed. Steering, engine ramp-up,
  winds, tracking errors and feedback are outside the model.
- A tighter replay evaluates the environment at each integrator stage.
  Check the arrival position to 1 m and agreement between integrations to
  1 m and 1 mm/s. Finite burns must also meet the terminal velocity within
  1 mm/s. In impulse mode the last cost matches the circular velocity at B.
  Check turn count, direction, propellant and minimum height. The perturbed
  modes stop at 48 hours and require 120 km radial clearance. Failure to
  converge within a branch's search region leaves that path unverified.
- Playback connects successive integrated positions and velocities by
  cubic Hermite interpolation. The grid includes each engine switch and
  each burn midpoint. Intervals are at most 12 s and use at most 0.5%
  of the mass at the start of the interval. These are output times.
  The integrator chooses its own steps. Projected angular momentum at
  each sample and signed angular steps check the direction of motion.
  Subdividing the degree-six polynomial for squared radius in the
  Bernstein basis bounds clearance between samples on each cubic.
  That bound applies to the interpolated track within numerical precision.

## Evidence from the prototype and the release candidate

The audit on the OE-3 base covered 120 Cartesian inputs. The 72 existing
velocity pairs matched bit for bit. An intentional one-bit error failed
the comparison. A further 10,480 cases included ambiguous planes, Earth
crossings and times below the minimum. The existing high-precision
Lambert suite covers 309 problems and 868 answer slots.

Separate Python integrations used ERFA, SciPy, the C NRLMSISE-00 model and
a separate gravity calculation with the same coefficients. Across 30
corrected impulse replays of 29 paths and eight finite-burn replays, the
largest distances to B were 6.90 and 7.55 mm or less, respectively.
In the 24 and 48 hour set, direct interpolation in the DE421 kernel
gave a maximum miss of 0.755 m over 16 paths. Switching to EPV00 and
Moon98 with the same commands moved two right branches at 48 hours
outside 1 m, to 2.515 and 1.557 m. The two DE421 calculations share
their astronomical source. These comparisons test consistency with
particular assumptions. The exploratory Python replays are separate
from the repository tests.

## What changed after independent review

The two initial reviews of `d9656217` blocked release. The following
cases are covered by the [physics tests](../../../tests/oe5-physics.test.ts)
and [browser journey](../../../tests/browser/journeys/oe5-lambert.mjs).

- At 400 km on each end, a 0.000001° separation and 4,998 s on the long
  arc, equal rounded radii hid periapsis. The corrected test finds an
  Earth crossing with a minimum height of −519.97 km. A separate
  18,000-input comparison with a true-anomaly calculation found 17
  height discrepancies over 1 m before the fix and none after it.
- For a 10 kg craft with 9 kg of propellant and 5,000 N thrust, an
  11.415 s departure burn from 120.002 km reached 119,997.045 m in
  a separate J₂ replay. It now fails the 120 km check. Two branches
  with initial backwards motion at 105° inclination are also rejected.
  At 89° and 580 s specific impulse, the left departure midpoint now
  agrees with the independent 1,200.986 km and 5.660 km/s values.
  The old interpolation error in position was 1.54 km.
- Reconstruct the sampling schedule from mass flow and commanded Δv
  on receipt from the worker. Check the starting and arrival velocities,
  actual clearance and signed sweep before showing the trajectory.
  The tests inject contradictory replies and require rejection.
- Tab reaches both disclosures. Switching to a blocked branch clears the
  previous accessible success message. Dismissing settings, applying a
  change and cancelling a job retain visible focus even at 320 × 550 px.

On `5d265cc9` a separate check solved for all real stationary points
of squared radius on 6,000 synthetic cubics. Of these, 2,094 had
multiple stationary points in the interval. The largest absolute
minimum-height difference was under 0.5 µm. This measures the numerical
search on a cubic. Physical model errors can be much larger.
The Python checks above were repeated with the corrected application.
The largest miss on the 16 DE421 paths was 0.754842 m. All six
step-size checks passed. The two alternate-ephemeris exceptions remain.

Both independent reviewers passed the changes in `5d265cc9`. A separate
reviewer sweep of 10,080 equal-height arcs agreed with the classification
from midpoint and endpoint radii. Across 21 independently integrated J₂
paths the largest miss was 8.84 mm. The independent browser review also
verified visible focus, recovery from worker errors and rejection of six
corrupted finite-burn replies. The client checks the displayed trajectory
and costs. It does not repeat the force integration to authenticate every
component of the worker's internal command vectors.

## Integration, scope and size

D-25 calls for a size justification. This change exceeds 400 lines to
keep the numerical acceptance rules, the worker's result types, all
three translations and the controls that hide unverified trajectories
in one testable feature. The packing changes keep the offline feature
inside the existing ceilings. There is one shared Orbit tools worker.
The default playground, rendezvous planner, flight data and all test
and size limits stay in place.

Integration uses `2c5d24a7` with the CubeSat build transform preserved.
These are local production builds using the bundled data, in decimal kB.
The worker entry excludes imported chunks. The precache includes them.

| Group | Base | OE-5 | Ceiling |
|---|---:|---:|---:|
| Initial including HTML | 3,895.2 | 3,894.3 | |
| Initial gzip | 1,207.0 | 1,207.1 | |
| Initial Brotli | 997.5 | 997.7 | |
| Orbit tools worker entry | 3.401 | 3.568 | 5 |
| Other chunks | 2,398.0 | 2,398.6 | 2,410 |
| Precached code | 11,332.0 | 11,333.8 | 11,362 |
| Entire precache | 12,450.8 | 12,452.6 | 12,706 |

## Reproducing the checks

Use Node 22.23.3, `npm ci`, `npm run build` and `npm run budget`.
Run `npm test -- tests/oe5.test.ts tests/oe5-physics.test.ts tests/astro-tools-lambert.test.ts`
and `node --test tests/verification/*.test.mjs tests/browser/shard.test.mjs`.
With Playwright Chromium run
`node tests/browser/run.mjs oe5-lambert structure-cubesat`. The Lambert
journey checks both branches, all three models, fuel limits, time controls,
exact antipodes, stale results and keyboard focus. Its 320 px Russian
case opens the tool offline under service worker control.

The [worker checks](../../../tests/browser/t1/README.md) compare the
twelve earlier workers, cancellation, precache membership and load
failures. D-64 moves from `9365853f` to `4fcf1bb3`.
The gate requires CI, Heavy, Fleet and independent review before merge.

Local checks passed on the corrected source. They covered 240 cases
in 23 unit files, 150 verification and sharding tests, the production
build, all 159 checksums and 125 precache revisions. The raw and resolved
dictionaries matched the base for all 5,205 keys in each language.
Regenerating the OE-5 table from the pinned DE421 kernel produced the
same bytes. Production decoding preserved all 9,591 Earth orientation
and 53,132 solar values exactly.

## Initial CI findings

[Run 49587010952](https://github.com/ROYIN001/Orbitlab/actions/runs/49587010952)
tested `d9656217`. The desktop CubeSat journey failed two comparisons
of the same Launch mission across reloads. The featured launch is computed
from the current UTC minute. On the unchanged `2c5d24a7` build, opening
at 16:32:57 UTC on 15 December 2026 and reloading at 16:33:08 changed
the computed launch from 11:45:17.775 to 11:45:17.774 UTC the next day.
The EduSat handoff was still present. The same two checks failed.

The desktop test now sets Playwright's wall clock once before navigation.
Timers and animation frames advance. All six fields, including launch
time to the millisecond, must still match. The EduSat handoff has a
separate assertion. The corrected test passed on the base build and
alongside the OE-5 journey on the candidate. No CubeSat or Launch
application code changed.

The second unit shard timed out on the Launch verdict in
`tests/d06-satellite-verdict.test.ts` (63,087 ms against 60,000)
and manual docking in `tests/rendezvous.test.ts` (5,052 ms against
5,000). With `npm test -- --maxWorkers=1 --reporter=verbose tests/d06-satellite-verdict.test.ts tests/rendezvous.test.ts`,
all 25 cases passed. Those two took 34,719 and 2,347 ms respectively.
The tests and timeouts are unchanged. The final head requires a full
green CI run.
