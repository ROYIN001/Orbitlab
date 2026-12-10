# Phase 3 pre-check: the reference tools tried once, and the transition matrix two ways

> **What this is.** Two of the checks that the draft of Phase 3's work plan lists before it can be a plan ([S20-phase3](../plan/S20-phase3.md) §5, items 2 and 4): each candidate reference tried once in a pinned environment outside the repository, and the state transition matrix of a propagated arc computed two ways and measured against the reference. Made on 2026-12-09 at main `ef375870` by the session that wrote the draft, on the owner's answer of that day, "ก." ([DECISIONS](../../DECISIONS.md), "Decided 2026-12-09"). Nothing of the app changed: no file under `src`, no test, no fixture. This report sets no bound and decides nothing; §10 says what it would change in the draft.
>
> **Tools.** Python 3.13.18 with the packages of `tests/fixtures/astro/trajectories/requirements-orekit.txt` (Orekit 13.1.9 through orekit_jpype 13.1.9.0 and jpype1 1.7.1; pyerfa 2.0.1.5, numpy 2.5.5, mpmath 1.4.1), Java 21.0.13.1, the `orekit-data` archive at commit `2d6edc91…` fetched on the day. Node v22.23.5 and the repository's rolldown for the web side. For Lambert, a second environment: lamberthub 1.0.0 (numpy 2.5.5, scipy 1.18.1, numba 0.68.1) and pykep 3.1.0. Four cores. Every script and its output is in [`tests/fixtures/astro/evidence/p3-precheck/`](../../../tests/fixtures/astro/evidence/p3-precheck/), whose `README.md` gives the commands. The scripts were run a second time from that folder before this report was written; the figures below are that run's.
>
> **Who made what.** The author wrote and ran §1 to §8. §9 (Lambert) was made by a helper with no part in the plan, given the question and the environment only; the author read its summary and its raw rows, checked its count of the audit's rows against the audit's own file, and ran its scripts again from the evidence folder.

## Summary

| Question | Answer |
|---|---|
| Does the reference propagator run in a new environment as it did on 2026-11-28? | Yes. Every number of PF-16's seven fixtures comes out equal. One recorded field does not: `data.contentSha256` (§1) |
| How good is the reference's own transition matrix? | On the gravity-only levels (A to D) it agrees with itself at a finer tolerance to 2e-10 or better and meets the symplectic condition to 2e-10 or better. With drag it is off by 1.4e-7 on the eccentric orbit. With radiation pressure on an orbit that crosses the Earth's shadow, its two tolerances differ by 5e-5 to 1e-4 (§2) |
| The matrix by differences of `propagateCowell` (no hashed file changes) | 3e-9 to 1e-7 of the block's largest entry with the displacement that suits the orbit, 4e-6 with one that does not; 7e-10 to 8e-8 with two displacements extrapolated. Twelve or twenty-four runs for one matrix (§3) |
| The matrix by variational equations (a scratch prototype) | 1e-12 to 3e-8 against the reference on levels A to D, and nearer the reference's own differences than the reference's matrix is where drag is on. About twice the time of one run, a fifth of the time of twelve (§3) |
| The reference's covariance | It is Φ P Φᵀ with its own matrix, to rounding. It adds nothing to the matrix as a reference. A seeded Monte Carlo is the independent check, and it shows what the linear model leaves out (§5) |
| The reference's batch estimator | Runs. From position fixes it recovers the truth to 1e-6 m without noise. From one pass of angles it recovers it to 1.5 mm, with a formal sigma of 380 km (§6) |
| The reference's constant-thrust maneuver | Runs. Its mass follows the flow law to 5e-10 kg; its noise is 1e-5 m or less (§7) |
| The reference's OPM and OEM | Reads and writes version 3.0 in KVN and XML. A state written by hand comes back bit for bit (§8) |
| A second source for Lambert with several revolutions | None of the four tried can carry the bounds: each misses cases, and all four are 0.02 to 26 m off near a transfer angle of 180°. A solution in many-digit arithmetic judged by an exact Kepler step can (§9) |
| The 48 boundary cases today's solver returns null for | All 48 are classified (§9) |

## 1. The reference runs here as it did

`make_trajectories.py` was run on a copy of `tests/fixtures/astro` in the scratch folder (32 s). In each of the seven JSON files every state, tie and constant is equal to the committed one; so are the versions (Java included). Two fields differ:

- `data.archive` (the archive's bytes and hash), as the fixtures' README says it may.
- **`data.contentSha256`**, which the README says does not depend on the packing. It is `cef4a23d…` today against the recorded `4c509a3c…`. One file of the 352 differs: `._version.py`, which the data set marks `export-subst`. The host fills it in when it builds the archive, with the names of the refs that point at the commit; today that line is `git_refnames = ""`. A fresh clone of the commit holds the unfilled template, a third content. No file Orekit reads differs. The hash of the other 351 files is `1ab4a0b7…` and does not depend on the host's refs.

So a run of the generator today rewrites that one line in all seven fixtures and nothing else. A note is added to the fixtures' README. Changing how the hash is formed would rewrite the fixtures, which tests import; that is not done here.

## 2. The reference's transition matrix, and its own accuracy

Orekit's `setupMatricesComputation` on PF-16's six orbits at every level (A two-body; B with J2; C the field to 20 × 20; D with the Sun and the Moon; E with radiation pressure; F with drag as well; G is D with drag), in Cartesian coordinates in GCRF, at the end of each span (1 to 3 days) and every 6 h. Its accuracy was measured three ways that do not use the matrix's own equations at the same settings. Each figure is the largest difference in a 3 × 3 block over the largest entry of that block, the worst of the four blocks (position or velocity with respect to position or velocity).

| Levels | The same matrix at position tolerance 1e-7 m against 1e-9 m | Against differences of its own trajectories, extrapolated | Symplectic condition, Φᵀ J Φ = J |
|---|---|---|---|
| A to D, the six orbits | 2e-14 to 2e-10 | 6e-10 to 7e-8 (the differences' own limit) | 2e-14 to 2e-10 |
| G (drag), `station` and `transfer` | 3e-12, 1e-9 | 1e-8, 1.4e-7 | does not apply |
| E, no shadow crossed (`sun-synchronous`, `gps`, `molniya`) | 5e-13 to 2e-11 | 2e-9 to 3e-8 | 8e-15 to 1e-10 |
| E and F, shadow crossed (`station`, `transfer`); E on `geostationary` | 5e-5 to 1e-4; 1e-8 | 2e-6 to 2e-5; 1e-8 | E: 5e-7 and 2e-6 (F has drag); 3e-5 |

- **Gravity only: the reference is good to about 1e-10.** The symplectic condition is exact for the true matrix of any motion under a potential, and needs no second tool.
- **With drag on the eccentric orbit the reference's matrix is the one that is off.** On `transfer` G the prototype of §3 is 1.4e-8 from the reference's extrapolated differences, and the reference's matrix is 1.4e-7 from both. On `station` G the three agree to 1e-8 to 2e-8 and none can be singled out.
- **With radiation pressure through the shadow the reference does not agree with itself beyond 1e-4.** PF-16 found the same in position (0.14 m of noise on `station` E). The part of the matrix that radiation pressure adds is smaller than that, so this reference cannot hold it.

**The sensitivities to the coefficients** (`getParametersJacobian`, the drag and the reflection coefficient selected), against differences of the reference's own runs: drag 1e-8 (`station`) and 1e-7 (`transfer`); radiation 5e-9 on `gps` (no shadow), 6e-5 on `transfer` and 9e-4 on `station` (shadow crossed), with a half-width of 0.5 in the coefficient. At a half-width of 0.01 the `station` radiation figure is 9e-2: the position moves 0.03 m there, under the level's own noise.

## 3. The transition matrix two ways

Both against the reference's matrix of §2, with the reference's constants and Earth orientation passed in as `tests/fixtures/astro/propagate/pf16-cases.ts` does, at the default tolerance of 1e-13.

**(a) Differences of `propagateCowell`.** Twelve runs displaced by ±d in each position component and ±d·n in each velocity component (n the mean motion), read at the end of the span and every 6 h; the worst of those instants.

| Levels | d = 1 m | d = 10 m | d = 100 m | 100 m and 10 m extrapolated (24 runs) |
|---|---|---|---|---|
| A to D, `station`, `sun-synchronous` | 7e-9 to 2e-8 | 2e-8 to 3e-8 | 3e-6 | 7e-10 to 2e-9 |
| A to D, `gps`, `geostationary` | 3e-8 to 6e-8 | 4e-9 to 3e-8 | 3e-9 to 3e-8 | 4e-9 to 3e-8 |
| A to D, `transfer` | 4e-8 to 1e-7 | 4e-6 | 4e-4 | 3e-9 to 8e-8 |
| A to D, `molniya` | 1e-7 to 4e-7 | 2e-8 to 6e-8 | 2e-7 | 3e-8 to 6e-8 |
| G | 2e-8, 2e-7 | 4e-8, 4e-6 | 3e-6, 4e-4 | 1e-8, 2e-7 |
| E, F where the shadow is crossed | 8e-6 to 2e-5 | the same | 1e-5 to 5e-4 | 8e-6 to 2e-5 (the reference's own limit, §2) |

- No one displacement serves every orbit: 1 m is best where the orbit starts low (`station`, `transfer` at perigee), 10 to 100 m where it starts high. A fixed 10 m is 4e-6 on `transfer`. The extrapolation of two displacements removes most of the dependence at twice the cost.
- The floor of about 1e-8 is probably the propagator's own step control (a displaced run takes different steps); that was not isolated.

**(b) Variational equations, a scratch prototype** (`node/var-lib.mjs`). The matrix is integrated beside the state, 42 numbers a step, with the core's own DOP853 step and the core's step control on the state alone, so the trajectory is the one `propagateCowell` flies (equal bit for bit at levels B and C, within 6e-6 m at A, D and G, where the prototype's arithmetic is written differently). The field's second derivatives come from a routine written for the measurement (`node/gradient.mjs`): Cunningham's functions to degree 22, checked against the base's `fieldAcceleration` (its own first derivative equals the base's to 2e-15; its second derivative equals central differences of the base's to 2e-10, which is the differences' limit; its trace is zero to 3e-15). The Sun, the Moon and the exponential atmosphere have closed forms. Radiation pressure is not in the prototype: the core locates the shadow's edges and the prototype does not.

| Levels | Against the reference's matrix, at the end | Symplectic condition |
|---|---|---|
| A, the six orbits | 1e-12 to 5e-10 | 4e-13 to 7e-9 |
| B, C | 2e-12 to 1e-9 | 4e-13 to 8e-9 |
| D | 3e-10 to 3e-8 | 4e-13 to 7e-9 |
| G, `station`, `transfer` | 1e-8, 1e-7 (the reference's own limit, §2) | does not apply |

- At levels B to D the difference is the two models', not the method's: the Earth-fixed frames differ by 0.52 mas and the Sun and the Moon are the base's series against DE-440 (PF-16's budget). The end states differ by 7 mm (`station` B) to 1.2 m (`geostationary` D) for the same reasons.
- Putting the matrix into the step control changes the figures by less than a factor of ten on the eccentric orbits and not at all elsewhere, for up to 30 % more steps.

**Time, in Node, one run each (not repeated, so good to perhaps 30 %).**

| Arc | One `propagateCowell` | Differences, 12 runs | Variational prototype |
|---|---|---|---|
| `station` D, 1 day | 0.12 to 0.13 s | 1.3 s | 0.27 s |
| `sun-synchronous` D, 1 day | 0.12 to 0.13 s | 1.2 s | 0.29 s |
| `gps` D, 3 days | 0.06 s | 0.55 s | 0.11 s |
| `transfer` D, 2 days | 0.07 s | 0.73 s | 0.14 s |

The first run of the day gave 1.8, 1.5, 0.57 and 0.96 s for the differences and 0.28, 0.24, 0.09 and 0.17 s for the prototype.

**What follows for E-3, as the author sees it.** Both ways are accurate enough for a targeter, a covariance and a fit: the worst figure by differences with a displacement that suits the orbit, 1e-7, moves a 39 km along-track sigma by 4 mm. The variational equations are about five times faster than twelve runs and smooth, and they are the only way that reaches the reference's own accuracy. They need the force model's partial derivatives, and the force model is a function inside `src/astro/propagate/core.ts`, a hashed file; a second copy of the forces in a new file would be two sources for one model. Differences need nothing but the exported function. A staged order fits §3 of the draft: E-3 by extrapolated differences in 3A (new file, no hash moves), behind an interface that does not name the method; variational equations when hashed files may change (after W-L), with the differences kept in the tests as a second way that shares no derivative code. NRLMSISE-00 has no closed derivative: its density gradient would be taken by differences of the model either way. Not measured in a browser.

## 4. What the prototype's gravity gradient is not

It is scratch code that proves a measurement. It carries unnormalized functions, which is safe to degree 22 and not much beyond; the base's routine carries normalized ones. A package that needs the gradient writes it in the base's form, against a reference of its own (PF-13's 40-digit route gives one).

## 5. The reference's covariance

`StateCovarianceMatrixProvider` on `station`, an initial covariance of (100 m)² and (0.1 m/s)² in each component, at 1.5 h, 6 h and 24 h, levels A, D and G.

- The provider's matrix equals Φ P₀ Φᵀ formed from the same run's matrix to 2e-16. As a reference for E-5 it is E-3's reference again.
- In radial, along-track and cross-track axes (`LOFType.QSW`) at 24 h, level D: 488 m, 39.3 km, 98 m.
- **A seeded Monte Carlo** (4,000 samples, each flown by the reference's exact Kepler propagator, level A; the sampling error of a sigma is 1.1 %): the ratio of the samples' sigma to the linear one is 0.999, 1.013, 1.001 at 1.5 h and 1.070, 1.011, 0.996 at 24 h. At 24 h the samples' mean sits 118 m inside the nominal orbit and 73 m behind it. That is the curvature the linear model leaves out, at this size of initial error; it is the figure a tool can show beside its answer (the draft's §5, item 3).

## 6. The reference's batch estimator

`BatchLSEstimator` with a `NumericalPropagatorBuilder` at level D, on observations made with the reference propagator itself: `station`, 6 h, one a minute.

| Observations | Start | Result |
|---|---|---|
| 361 position fixes, no noise | 1 km and 1 m/s off | Gauss–Newton, 4 iterations: 1.1e-6 m and 1.7e-9 m/s from the truth. Levenberg–Marquardt, 12 iterations: 7e-7 m |
| The same with seeded noise of 10 m in each component | the same | 1.27 m and 8e-4 m/s from the truth; formal sigma 1.49 m and 1.5e-3 m/s; the error over the formal sigma, by component: −0.30, 1.72, −0.87, −0.34, 0.10, −0.77; residual RMS 10.0, 9.9, 9.5 m |
| Azimuth and elevation from one site (13.7° N, 100.5° E), above 5°: 7 observations, one pass | 100 m off | 11 iterations: 1.5 mm from the truth; formal sigma 380 km and 450 m/s at a measurement sigma of 1e-4 rad |

- It can serve as E-6's reference for both kinds of observation. The ground station's drivers need a reference date set before `AngularAzEl` is used, or the call fails.
- One pass of angles in 6 h at this site fixes an orbit only weakly. The tool's cases, and what it tells a user who offers one pass, have to allow for that.
- Not tried: the drag and reflection coefficients as estimated parameters; range and range rate; noise on the angles.

## 7. The reference's constant-thrust maneuver

`ConstantThrustManeuver` along the velocity (`LofOffset`, TNW), `station`, 1,000 kg, specific impulse 300 s, levels A and D, flown for 3 h.

- The mass after the burn equals m₀ − F·t / (Isp·g₀) to 5e-10 kg or better, with g₀ = 9.80665.
- A burn of the same propellant centred on the instant of a 10 m/s impulse ends, against `ImpulseManeuver`, 524 m away at 600 s of burn, 5.7 m at 60 s, 0.10 m at 6 s and 6 mm at 0.6 s (level A; level D within 1 %).
- Two tolerances differ by 3e-7 to 2e-5 m.
- Not tried: a thrust direction that turns during the burn; S14's two published cases (Robbins 1966; Curtis §6.10), which are the acceptance of M-ORBIT-021 and need the targeter.

## 8. The reference's OPM and OEM

- An OPM written by hand in KVN (version 3.0, GCRF, UTC, the state in km with 16 digits) is read by the reference with every number equal. Written back by the reference as KVN and as XML and read again, the state is still equal bit for bit.
- An OEM of a 6 h ephemeris at level D, one state a minute, written by the reference (`StreamingOemWriter`) as KVN (378 lines) and XML (4,357 lines) and read again: its states at the stored instants and its own interpolation at degree 7 half way between them are 1.6e-7 m from a second run of the propagator, which is that run's noise.
- The reference writes position, velocity and acceleration on each OEM line, in km, with up to 17 digits, and pads KVN keys to a fixed width. A reader here has to take both forms.
- Not tried: a covariance block; several segments; frames and time systems other than GCRF and UTC; version 2 files; the standard's own example files.

## 9. Lambert

**The cases.** 188 problems asked in 596 ways: the audit's 120 (one revolution; rebuilt from `solver-boundary-check.mjs`, equal bit for bit to the audit's own rows) and 68 more for one to three revolutions on both branches and both directions, times of flight just above and below each branch's minimum, transfer angles near 0°, 180° and 360°, planes out of the equator, and hyperbolic transfers.

**The many-digit solution.** Izzo's parametrisation solved by bisection in mpmath, 50 digits kept and 150 carried, judged by a Kepler step written separately (universal variables): over 848 answers the worst miss at the second point is 3.7e-37 m. A second Kepler step by classical elements agrees with the first to 5e-44 m on the 776 elliptic answers. Below a branch's minimum time it returns the reason and the minimum time. Against it, the 72 answers the app's solver gave the audit agree to 5.7e-11 in relative velocity.

**The candidates**, each against the many-digit solution in the first velocity, and by the miss of its own answer flown by the exact Kepler step:

| Candidate | One revolution: answered of 176 | Worst, m/s and m | Several revolutions: answered of 254 | Worst, m/s and m | 154 ways with no solution |
|---|---|---|---|---|---|
| Orekit 13.1.9 `IodLambert` (and `LambertSolver`, equal bit for bit) | 172 | 1.0e-3; 26 | 119 | 4.0e-7; 5.3e-3 | null for 76, NaN for 1; 77 cannot be asked |
| lamberthub 1.0.0 `izzo2015` | 174 | 1.0e-3; 0.12 | 232 | 1.6e-7; 9.6e-4 | an exception for each |
| lamberthub 1.0.0 `gooding1990` | 174 | 6.4e-4; 0.019 | 240 | 5.1e-7; 1.3e-3 | an exception for each |
| pykep 3.1.0, its compiled routine loaded directly | 173 | 1.0e-3; 0.12 | 242 | 6.4e-7; 3.2e-3 | absent, by its own count of branches |

- **Orekit** gives one branch for each revolution count (the short way gives one, the long way the other), so 121 of the 254 answers that exist cannot be asked of it. Its `posigrade` argument selects the short way, not the direction of travel. It returns NaN, not null, for collinear points and an exact 180°.
- **lamberthub** raises "no feasible solution" for 10 (`izzo2015`) and 2 (`gooding1990`; none at tighter tolerances) answers that exist, within 1e-9 of the minimum time. Its other five solvers are wrong by metres to thousands of kilometres or do not take several revolutions.
- **pykep** does not install as published (its pinned dependency is not on PyPI) and its package does not import; only its compiled Lambert routine was used.
- **All four** give NaN at an exact 180°, and all four are at their worst on the audit's rows within 0.001° of 180°. Three of them (Orekit, `izzo2015`, pykep) have the same worst difference in the first velocity, 1.0e-3 m/s, on the same row (179.999999°, 60 s). The medians are 1e-11 to 1e-10 m/s and micrometres.

So the bounds of E-1 rest on the many-digit solution and the Kepler step, and a second tool is a comparison beside them: `gooding1990` and `izzo2015` for the count of branches and for agreement away from 180°.

**The 48 nulls of today's solver**, from the audit's own result rows:

| Rows | What the many-digit solution says |
|---|---|
| 24 with an ordinary geometry (a long way round at 1e-6° to 1°; both ways in 60 s at 179° and beyond) | A two-body transfer exists, and every one passes below the Earth's surface. Today's solver does not find them; a whole solver would, and would say why they cannot be flown |
| 12 written as 180° | As doubles the second point is 8.7e-10 m off the line, so one transfer exists for each; 8 stay above the surface and 4 do not. Today's solver calls them collinear |
| 6 at 0°, the short way | Only a straight radial path; no plane |
| 6 at 0°, the long way | Only a straight path through the centre |

S14's acceptance for M-ORBIT-020 names two reasons for a case without an answer (below the minimum-energy time; the singular plane). These rows need a third: an answer that exists and meets the Earth.

**Not checked:** more than three revolutions; a polar transfer plane; an exact 180° out of the equator; speed. The app's solver was not run.

## 10. What this would change in the draft

1. §3A, E-1: the reference is the many-digit solution judged by an exact Kepler step; the tools of §9 are comparisons. A third class of unanswerable case.
2. §3A, E-3: the staged order of §3 above; the symplectic condition as an invariant on the gravity-only levels; no bound on the radiation term through the shadow can rest on this reference; with drag the reference is good to 1e-7 only.
3. §3A, E-5: the independent check is the Monte Carlo; the tool shows what the linear model leaves out.
4. §3A, E-6: the reference serves; a case with one pass of angles is a case about weak observability.
5. §5, items 2 and 4 are done, except E-2 and E-8, whose references are closed forms and S14's published checks and have no tool to try.
6. §9: two entries are settled (the 48 nulls; the reference in a new environment).

## 11. What could make this wrong

- **One machine, one day.** Times are single runs in Node.
- **The prototype is scratch code.** Its agreement with the reference on levels A to D, with the reference's own differences where drag is on, and its symplectic residual are what stand for it; it was read by no one else.
- **The helper's Lambert solver is new code too.** It is judged by the miss of each answer under a Kepler step that shares none of its code, and by a second Kepler step; the author did not re-derive it.
- **Each tool was tried once,** on one orbit except in §2 and §3. A reference that runs is not yet a reference whose accuracy is known for the case a bound needs: that is the pre-check of each bound (the draft's §5, item 3), still to do.
- **No reader with no context has read this report.**
