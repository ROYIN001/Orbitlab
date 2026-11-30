# W-O Task 1: the checks, written first

**Base commit: `6121b044ad5ec2aa7e072ccf292d7829d53e03d0`** (main, "Plans (S20, W-O): four more readers' points answered (#285)"). The branch `claude/s20-wo` starts there.

The reference author's report for Task 1 of [S20-WO](../plan/S20-WO.md) (§7). The tests, the lifetime fixture and the re-entry pre-check were written against the plan's interface before any implementation of `src/astro/propagate/` existed. The owner's answers of 2026-11-30, "1.ก 2.ก 3.ก", settle the start: W-O starts with the plan as written; "4.ก" is read as heights and latitudes of a position; the held-out set is the twenty lifetime cases as the plan records them.

## What was committed

| Commit | What |
|---|---|
| `33ca4359` | `tests/fixtures/astro/evidence/wo-eg/reentry.mjs`: the re-entry stop's pre-check |
| `20a909f6` | `tests/fixtures/astro/propagate/lifetimes.json` and its driver `make_lifetimes.mjs` |
| `532ac748` | `tests/astro-propagate-cowell.test.ts`, `tests/astro-propagate-mean.test.ts`, `tests/astro-propagate-units.test.ts`, and their shared helper `tests/fixtures/astro/propagate/pf16-cases.ts` |
| this commit | this report |

## The pre-registration (spec Appendix A)

Written before any run of the implementation. No implementation exists at the time of writing.

### The base commit's heavy and fleet evidence

- **Heavy:** the scheduled "Heavy suites" run 46337464421 ran on the base commit itself (2026-11-30, 01:52 to 02:34 UTC), conclusion success. This fact comes from the orchestrating session. I did not read it from GitHub (no network fetch was made).
- **Fleet:** no fleet run on the base commit is recorded. Under D-64 (`docs/DECISIONS.md:60`) the last green heavy and fleet run on main stands: T-1's `heavy.yml` run **46161223893** on **`589b3c5a`**, both suites, green, 34 heavy files and 6 fleet files (`docs/development/reports/EQ-8-module-workers.md:464-465`; `HANDOVER-S20.md:258`). `589b3c5a` is the head of PR #268; its squash merge on main is `69186a79`, which differs from it only in `docs/development/reports/EQ-8-module-workers.md`.
- **The hash check.** `docs/development/VERIFICATION.md` gives no rule for D-64's content hash (see "Statements found untrue"). I used the command of `docs/development/HANDOVER-K2.md` §13: the git object ids of the CO-6 list (`src/physics`, `src/data`, `tests/heavy`, `tests/sixdof-fleet`, `package-lock.json` and the twelve worker files) and the line `node 22.23.3`, piped through `sha256sum`. The command reproduces the recorded hashes at `5f9aa2e` (`69bff283…ab9e`, CO-6) and `7263004` (`60cd7caa…6310`, HANDOVER-K2 §9). Results:

| Commit | D-64 list hash |
|---|---|
| `589b3c5a` (T-1's run) | `a27c950c7e777d0df4f5bf70aa7310aa97569343cd896cff0f1e53afa825c627` |
| `69186a79` (#268 on main) | `a27c950c7e777d0df4f5bf70aa7310aa97569343cd896cff0f1e53afa825c627` |
| `6121b044` (the base commit) | `a27c950c7e777d0df4f5bf70aa7310aa97569343cd896cff0f1e53afa825c627` |

  The hash is the same. `git diff 69186a79 6121b044` on the listed paths and on `.github/workflows/heavy.yml` is empty. Node is pinned to 22.23.3 at lines 42, 86, 115 and 145 of `heavy.yml` at both commits. **The check holds**: T-1's green fleet run stands for the base commit, and so does its heavy part, beside run 46337464421. I ran neither suite.

### The references and their SHA-256

| File | SHA-256 |
|---|---|
| `tests/fixtures/astro/trajectories/orekit-station.json` | `c57e6dd15b6c49568effdabe700f40e79565e86ffec32af954958a75e27629e7` |
| `tests/fixtures/astro/trajectories/orekit-sun-synchronous.json` | `b98feb41129965202107249783527c9adf930c1a752813dc8c5ddcb5f8acd6de` |
| `tests/fixtures/astro/trajectories/orekit-gps.json` | `6fe995a236fd33851e0da37a4b086600cc5a67a8ae27f88aef3879fa5e620fdf` |
| `tests/fixtures/astro/trajectories/orekit-geostationary.json` | `af70f1cf5a91e846d1b2d7d443671a467092e57be64870759b6ed293e2e3b2c0` |
| `tests/fixtures/astro/trajectories/orekit-transfer.json` | `9e4729da93d3e954e33a5e03c8bf66932d9c873f926aa14e93a61d3fba8fd246` |
| `tests/fixtures/astro/trajectories/orekit-molniya.json` | `b2a2baaec60b40ee195f8ccb2a932a366b53917ec3cd273fc325b4d8db858a1b` |
| `tests/fixtures/astro/trajectories/orekit-ties.json` | `cff8980e9397227561d7bef058a3061aa989b555180b3706fefaf8d523c79349` |
| `tests/fixtures/astro/propagate/lifetimes.json` | `5cfb1652e729b5cab590aa5447233110e36d08b4e2937a151f1a625c8b801ea8` |
| `tests/fixtures/astro/propagate/make_lifetimes.mjs` | `9d9988adfac6e03e0b3cea9213df162cbe2b1e8715928c10f028930f88e3aea8` |
| `tests/fixtures/astro/propagate/pf16-cases.ts` | `ee4090af33a336a7fb4bf2fcb61850481c60ee71bd4332c7384bc11c4ba2d46c` |
| `tests/astro-propagate-cowell.test.ts` | `c300c81b2e4e633b364df06982e3793d19012da1d9a7bb1832c51648dc9b6788` |
| `tests/astro-propagate-mean.test.ts` | `915e80adbbd8ae10aa2602f851658f284487ef9c8c193113f29097d7abc8c889` |
| `tests/astro-propagate-units.test.ts` | `1b0874c82920f1d18d617e42303a6188bc50cb7fa7f355c5920b596fd31a8c09` |
| `tests/fixtures/astro/evidence/wo-lifetimes/tables.txt` (Tables 1, 2, 9) | `a30bc32ff58953071dfb9291872d3c9cf673e0f0c57135c2cb11a2d8cef6f355` |
| `tests/fixtures/astro/evidence/wo-lifetimes/cases.mjs` | `36643691aa36b604879a101be59ee95059a0e0591bc8438cb95e26a4ede72da9` |
| `tests/fixtures/astro/evidence/wo-lifetimes/build.mjs` | `ff547855a86f70f748934fdf44f03883d374314ef76efac24bf3a60f124bdf5e` |
| `tests/fixtures/astro/evidence/wo-lifetimes/entry.ts.txt` | `b932904f63fdf32b69f9405b532c6e7ea46866135473267395bf1674a93ebbf7` |
| `tests/fixtures/astro/evidence/wo-eg/tables.txt` | `77db59b8aec4efa63902d8bc98fbd67e6e0171136b3248057ef2f50a1d649f7d` |
| `tests/fixtures/astro/evidence/wo-eg/lib.mjs` | `9d94424fb84e13e40308f2bf11f31b9ad38640c09a42a15d10aa54d34be48ea8` |
| `tests/fixtures/astro/evidence/wo-eg/reentry.mjs` | `aebbd53c660d10e0f1345f8942c146a1ba27b4c50a988234ec2f49791a07e3af` |
| `tests/fixtures/astro/evidence/wo-integrator/base-entry.ts.txt` | `e171d7486739fe10fe0c42558184a362e4a3cd8f22c7b1282b44885cad41d657` |
| `docs/development/reports/PF-16-trajectories.md` (the bounds) | `e4a9b23af8fdec92354667d6fe65a8c7c857da9194cc52d7b709b86382f8412c` |
| `tests/fixtures/space-weather/spheres.json` (M17's sets) | `5ebf220e76253e845ace2942d5fbb8fe81366caaa0b2c630550a661aa7dfdde6` |
| `src/data/solar-daily.json` (M17's activity) | `57038105c38e3d064305f09db2f710c742508cd043db62e4151dc563604222b7` |
| `docs/development/plan/S20-WO.md` (the plan, as at the base commit) | `f2b5dfcab9f2d7bc035aff39d5f9b82e48d378d45389fbf1a45c0831a0fda66c` |

### Every bound of the cases

**PF-16 rows** (`cowell: PF-16 levels A to D`, `cowell: PF-16 levels E and G`). From the reference's epoch state, with the reference's constants (`gmSun` 1.3271244004127946e20, `gmMoon` 4902800118457.551, `radiationPressure` 4.56e-6 N/m², `referenceDistance` 149,597,870,000 m, `sunRadius` 695,700,000 m) and its 73 hourly Earth-orientation values. The end of the span within the position bound (m) and the velocity bound (m/s); every stored hour, the epoch included, within the position bound. Hourly velocity is not asserted.

| Orbit | A | B | C | D | E | G |
|---|---|---|---|---|---|---|
| `station` | 3.00e-3, 3.00e-6 | 0.0120, 2.10e-5 | 0.0123, 2.14e-5 | 0.0724, 8.74e-5 | printed (1.38, 1.57e-3) | 0.594, 6.75e-4 |
| `sun-synchronous` | 3.00e-3, 3.00e-6 | 0.0631, 6.64e-5 | 0.0636, 6.69e-5 | 0.104, 1.06e-4 | 0.104, 1.07e-4 | — |
| `gps` | 3.00e-3, 3.00e-6 | 4.74e-3, 3.24e-6 | 4.79e-3, 3.24e-6 | 5.13, 7.95e-4 | 5.16, 7.98e-4 | — |
| `geostationary` | 3.00e-3, 3.00e-6 | 4.72e-3, 3.13e-6 | 4.88e-3, 3.14e-6 | 12.5, 9.51e-4 | 18.8, 1.30e-3 | — |
| `transfer` | 3.00e-3, 3.00e-6 | 0.0634, 9.93e-6 | 0.0637, 9.97e-6 | 3.83, 5.76e-4 | printed (4.37, 6.46e-4) | 4.23, 6.26e-4 |
| `molniya` | 3.00e-3, 3.00e-6 | 5.93e-3, 3.22e-6 | 5.97e-3, 3.22e-6 | 1.57, 2.04e-4 | 1.57, 2.05e-4 | — |

Rows F of `station` (1.04, 1.18e-3) and `transfer` (4.89, 7.11e-4) are run and printed, not asserted. That makes 30 asserted rows and 4 printed ones.

**The other Cowell cases:**

| Case | Bound |
|---|---|
| `cowell: the shadow is the reference's` | on the level E run. Penumbra crossings exactly: `station` 32, `geostationary` 6, `transfer` 9. Penumbra time and umbra time each within 1 s of: `station` 273.5 s and 34,099.5 s; `geostationary` 774.1 s and 12,086.5 s; `transfer` 51.3 s and 6,072.2 s. `initialLighting`: `'sun'`, `'sun'`, `'umbra'` |
| `cowell: the shadow's edges are stepped on` | `geostationary` E at 1e-13 and 1e-14: end positions within 1e-3 m |
| `cowell: the interpolated environment` | `station` D and `geostationary` D, `'interpolated'` against `'exact'`: end positions within 1e-4 m |
| `cowell: the re-entry stop` | `lifetime` not null within 30 days; the state at `lifetime` from a second run with `stop: 'none'` is 60,000 m ± 1 m above 6,378,137 m |
| `cowell: two-body is Kepler` | level A on all six orbits against `keplerUniversal` with GM 3.986004415e14: at the end within 1e-3 m and 1e-6 m/s; at every hour within 3e-3 m |

**The units cases:**

| Case | Bound |
|---|---|
| `units: the constants of the app` | `DEFAULT_CONSTANTS.radiationPressure` is exactly 1361 / 299,792,458; `gmMoon` and `gmSun` are exactly `MU_MOON` and `MU_SUN` of `src/physics/lunar/ephemeris.ts`; `referenceDistance` is 149,597,870,700 and `sunRadius` 695,700,000. On `geostationary`, every other constant the reference's: the distance between the level E end positions at 1361/c and at 4.56e-6 is within 1 % of (1 − (1361/c) / 4.56e-6) × the distance between level E and level D end positions at 4.56e-6 |
| `units: the secular rates` | `secularRates` against the plan's formula at the epoch a, e, i of M01 to M16 and M18 (17 cases): node and perigee rates within 1e-12 relative |
| `units: the TEME round trip` | 24 states (below): `gcrfToTemeState(temeToGcrfState(s))` within 1e-6 m and 1e-9 m/s of `s`; and `temeToGcrfState(s)` within 1e-6 m and 1e-9 m/s of the state turned by the transpose of `framesAt(utc, eop(utc)).gcrfToTeme` |

**The mean cases** (`mean: today's lifetimes`). The stored request through the front, the epoch as `jd2(jd0)`, no `eop`, no `tolerance`. The lifetime's change, per cent of today's, within 0.02 % plus the floor:

| Case | Floor (%) | Allowed (%) | Case | Floor (%) | Allowed (%) |
|---|---|---|---|---|---|
| M01 | 7.41e-3 | 2.741e-2 | M10 | 2.92e-3 | 2.292e-2 |
| M02 | 5.19e-2 | 7.190e-2 | M11 | 6.44e-2 | 8.440e-2 |
| M03 | 7.65e-3 | 2.765e-2 | M12 | 2.68e-5 | 2.003e-2 |
| M04 | 6.17e-4 | 2.062e-2 | M13 | 4.60e-5 | 2.005e-2 |
| M05 | 1.14e-2 | 3.140e-2 | M14 | 1.91e-4 | 2.019e-2 |
| M06 | 4.18e-2 | 6.180e-2 | M15 | 3.46e-5 | 2.003e-2 |
| M07 | 7.04e-3 | 2.704e-2 | M16 | 9.76e-6 | 2.001e-2 |
| M09 | 2.61e-5 | 2.003e-2 | M18 | 3.99e-4 | 2.040e-2 |

M08 stays up: it must stay up; the end semi-major axis within 0.05 m and the node within 0.05° of today's. M17 (`mean: the ballistic fit (M17) is today's`): B within 1e-4 relative of 0.009366074979 m²/kg. C01 and C02 are run and printed, not asserted.

### The lists of S20-WO §4, copied

Expected to move (re-record or rewrite, for the owner's table):
- the bitwise references of the propagator and of the density: `tests/eo-phy-6/ref/propagator.json`, `ref/msis.json`;
- the re-check's design entries, held bit for bit: `tests/recheck.test.ts` with `tests/fixtures/recheck/expected.json`, its `sat.*` entries only;
- the radiation pressure and its ties (D-41): `tests/power.test.ts:51-56`, `tests/satellite-attitude.test.ts:253-254`;
- an integrator case that keeps today's GM: `tests/integrator-convergence.test.ts`, "Dormand–Prince answers to its tolerance" (`:83`; the name has an en dash);
- the density's position to 1e-9°: `tests/activity.test.ts`, "asks the model about the right place and time";
- the two Cowell lifetimes of §2d: the cases C01 and C02 of `wo-lifetimes/tables.txt`, Table 1;
- heights and latitudes shown in Orbit: the sites of Task 3, item 4.

Expected to stay inside their tolerances:
- lifetimes, decay rates and re-entry windows: `tests/propagator.test.ts`, `tests/reentry.test.ts`, `tests/ballistic.test.ts`, the spheres of `tests/activity.test.ts`, `tests/d06-disposal.test.ts`, `tests/d07-lifetime-altitude.test.ts`, `tests/design-lessons.test.ts`, `tests/lifetime-job.test.ts`;
- not decided (300 fits, not run): `tests/heavy/reentry-agencies.test.ts` (81, 85, 79 of 100), run in Task 4.

Must not move:
- every flight fingerprint: `tests/d01-fleet-fingerprint.test.ts`, `tests/heavy/sixdof-fingerprint.test.ts`, the flexible goldens;
- the Apollo run: `tests/eo-phy-6/apollo11.test.ts` and the other files of inv. §9.1;
- passes: `tests/passes.test.ts`;
- eclipses of the Orbit tools: `tests/eclipse.test.ts`, every case but the half of `:180-228` that Task 3, group (c) retires; `:230-243` included;
- recorded flights of the lessons: `src/lessons/assessment/flights.json`, the flight entries of `tests/fixtures/recheck/expected.json`, the five lesson packs.

Added by this task: none. The new test files themselves are new checks, not entries of these lists.

### The held-out set, as the owner accepted it ("3.ก", 2026-11-30)

The twenty lifetime cases of `wo-lifetimes/cases.mjs`: the nineteen stored in `lifetimes.json` (M01 to M16, M18, C01, C02) and M17. They were measured in §2d's draft work, so they are held out from the choice of method (made on the PF-16 rows), not unseen. The PF-16 rows are not held out. The implementation's held-out run is Task 4's, made once. In this task they were run only through today's propagator: to make the fixture, and once in the harness check below.

## What was run

### The test files, with no module

`npx vitest run tests/astro-propagate-cowell.test.ts tests/astro-propagate-mean.test.ts tests/astro-propagate-units.test.ts`: **3 test files failed, no test collected.** Each file fails to load with `Error: Cannot find module '../src/astro/propagate'` at its import line (cowell `:23`, mean `:20`, units `:15`). Every case therefore fails for the module's absence. The files hold 14 cases: 7 in cowell, 4 in mean, 3 in units.

### The re-entry pre-check

`node reentry.mjs` in `tests/fixtures/astro/evidence/wo-eg/`, with `base-bundle.mjs` built from `wo-integrator/base-entry.ts.txt` by rolldown 1.2.8, Node v22.23.5. The bundle and the entry were deleted afterwards.

| | environment at every stage | interpolated (hourly nodes) |
|---|---|---|
| time the distance less 6,378,137 m falls below 60 km | **66,964.2975218 s (0.775050 d)** | 66,964.2975220 s |
| descent rate there | **−109.0703 m/s** | −109.0703 m/s |
| speed there | 7,821.555 m/s | 7,821.555 m/s |
| height of the located state | 60,000.000003 m | 60,000.000004 m |
| steps before the crossing step; rejected; force evaluations | 762; 0; 9,172 | 762; 0; 9,172 |
| crossing step | 77.987 s, from 65,951.0 m to 57,596.1 m | the same |
| bisection bracket | 7.26e-8 s | 7.26e-8 s |
| a step cut to end there, against the dense output | 5.2e-7 m | 5.2e-7 m |

The 1e-7 s of the location times the descent rate is 1.1e-5 m, far inside the case's ±1 m. The geodetic height at that instant is 64,986.5 m. The run ends inside the 72 hours of the ties, so the lib's carrying of the Earth orientation past its last hour plays no part.

### The lifetime fixture

A worktree of the base commit (detached, in the scratch folder), `node_modules` linked in, `build.mjs` run there, then `node make_lifetimes.mjs <worktree>` from `tests/fixtures/astro/propagate/`. The worktree was removed with `git worktree remove --force` (the force was needed for the untracked link and bundles).

- **Table 1 reproduced** to its printed digits on all twenty, each with its own options: M01 9.421 d … M18 5360.735 d; M08 "up; hp 791.958 km"; M09, M10, M11 at 1e-9 (6593.020, 586.249, 1272.180 d); C01 96.257 d and C02 33.283 d at 1e-9; M17 B 0.009366074979 m²/kg (checked, not stored).
- **Activities**: five, each stored once: `moderate`, `low`, `high`, `measuredSnap` (M11, C02; 50,039 days cut to 9,128 from JD 2461303.5) and `measuredNull` (M12 to M16, C01; 48,486 days cut to 11,089 from JD 2451333.5).
- **The re-run check**: every one of the nineteen answers is the same bit for bit (lifetime, steps, last sample) on the cut series.
- **Size**: 839,912 B, under 2 MB and under the 1 MB of `tests/repo-hygiene.test.ts`.
- **Stored**: nineteen cases, each with its request without `tolerance` and `forces.activity` as a name, and the answer `lifetime`, `steps` and the last sample (every field of `OrbitSample`). The driver ran in about 25 s.

### A check of the harness (uncommitted)

To find mistakes in the tests' own arithmetic before the implementer meets them, I ran the three files once against a throwaway adapter. It was not an implementation of the plan and was never committed. `src/astro/propagate/index.ts` mapped `propagateCowell` onto `runDop853X` and the force model of `wo-eg/lib.mjs`, with the shadow's edges located. That is the pre-check's own model, which always reads the reference's GMs and the ties' orientation. `propagate` mapped onto today's `src/physics/propagator/propagate.ts`. `src/orbit/solar-activity.ts` re-exported today's `measuredActivity`. Both shims and the bundle were deleted afterwards (`git status` clean but for the `node_modules` link).

Result: 13 of 14 cases passed; the re-entry stop failed by design (the adapter had no stop; that case rests on `reentry.mjs`). Figures: worst factor against a bound on rows A to D 0.559 (`station` B, the frame's 6.7 mm); rows E and G 0.010 to 0.275 (hourly); the shadow 32, 6 and 9 crossings, penumbra and umbra totals within 0.08 s of Orekit's, the lighting `'sun'`, `'sun'`, `'umbra'`; the edge case 2.0e-4 m; the interpolated environment 2.0e-5 m and 1.1e-5 m; Kepler at most 3.2e-4 m at the end and 1.14e-3 m hourly (`molniya`); the linearity 6.1207 m against a product of 6.1207 m (−1.0e-5 relative); the mean cases 0 s change and M08 0 m (today's code against today's answers, the fixture round trip); M17 −1.1e-11 relative. These figures are the pre-check model's and today's code's, not the module's. They show that the cases can be met and that the harness counts what it says it counts.

### The repository checks

- `npx vitest run tests/repo-hygiene.test.ts`: 9 of 9 passed (see the last section).
- `npx tsc --noEmit -p .`: four errors, all TS2307, all in my files, and nothing else:

```
tests/astro-propagate-cowell.test.ts(23,33): error TS2307: Cannot find module '../src/astro/propagate' or its corresponding type declarations.
tests/astro-propagate-mean.test.ts(20,27): error TS2307: Cannot find module '../src/astro/propagate' or its corresponding type declarations.
tests/astro-propagate-mean.test.ts(110,47): error TS2307: Cannot find module '../src/orbit/solar-activity' or its corresponding type declarations.
tests/astro-propagate-units.test.ts(15,100): error TS2307: Cannot find module '../src/astro/propagate' or its corresponding type declarations.
```

The third is M17's import of the loaders' home after Task 3 (choice 7 below). It goes when Task 3 creates `src/orbit/solar-activity.ts`; the other three go when Task 2 creates the module.

## Where the plan left a choice, and what I chose

1. **Earth orientation outside the 73 hourly values.** The plan says "linear between them". I hold the first and the last value outside them (`pf16-cases.ts`, `referenceEop`). No PF-16 run leaves the 72 hours; the re-entry case would, but it comes down at 18.6 h.
2. **The re-entry case's other options.** The plan names the state, the atmosphere, `stop` and "times up to 30 days". I pass the reference's constants and Earth orientation (as the pre-check did), the module's default tolerance and environment, hourly `times` from 0 to 30 days, and `[0, lifetime]` as the second run's `times`.
3. **The TEME round trip's states.** "7,000 km and 42,000 km along x, along z and along (1, 1, 1)/√3, each with a velocity of 7.5 km/s and 3.1 km/s at right angles to it" has two readings (paired or crossed). I run every combination: 2 radii × 2 speeds × 3 directions × 2 epochs = 24 states. The velocity directions are y for x, x for z, and (1, −1, 0)/√2 for the diagonal. The 2026-01-01 epoch is `{ a: 2461041.5, b: 0 }`.
4. **One assertion added to the round trip:** `temeToGcrfState` equals the transpose of `gcrfToTeme` applied, as the interface defines it. Without it, two identity functions would pass the case.
5. **The constants case** also asserts the two other defaults the interface writes out (`referenceDistance` 149,597,870,700 m, `sunRadius` 695,700,000 m), and that the reference's pressure is 4.56e-6. "Differ by" and "the distance" are read as distances between end positions.
6. **The secular rates' epoch elements** are a, e and i computed in the test from the stored r0 and v0 with the field's GM. They are inputs to a formula, so the frame of the stored state does not matter.
7. **M17's activity** is imported dynamically from `src/orbit/solar-activity.ts`, the loaders' home after Task 3 (Task 3, item 2). Today's `ballisticFromSets` already gives today's B to 1.1e-11 relative, so the plan's "the case fails until Task 3 switches `ballistic.ts`" can only hold through the import. A static import would stop the whole mean file loading at Task 2, so only M17 is dynamic. A literal path was kept, so the typecheck names the missing file (the fourth TS2307).
8. **M08's node** is compared after wrapping the difference to ±180°; the semi-major axis and node are those of the last sample.
9. **One structural case added:** "the fixture holds the nineteen cases" (the ids in order, and sixteen floors).
10. **Timeouts** (none existed before): 600 s for each Cowell, units and mean case, 1,200 s for the printed C01 and C02, 120 s for M17. No timeout was lengthened.
11. **The fixture's layout.** One line for each top-level entry, each activity and each case. Indented throughout, the file was 1,149,468 B, over the 1 MB that `tests/repo-hygiene.test.ts` allows a tracked file outside `public/`. The file also records `base` (the commit) and `cut` (each series' cases, whole length, kept length and new `from`).
12. **Naming the activities.** A level is matched to `ECSS_LEVELS` by value. A daily series is matched by value to `measuredActivity(SOLAR, null).series` (`measuredNull`) or to `measuredActivity(SOLAR, SW.data, 'expected').series` (`measuredSnap`), built as `cases.mjs` builds them.
13. **The driver** takes the worktree's root as its argument and imports that worktree's `bundle-today.mjs` and `cases.mjs`. It writes only beside itself. It stops on any mismatch with Table 1, on any change on the cut series, or at 2 MB.
14. **A shared helper**, `tests/fixtures/astro/propagate/pf16-cases.ts`. It holds the levels as forces, the reference's constants and orientation, the times and the bounds, with local copies of the interface's types so the cases type-check against the module once it exists. It is under `tests/fixtures/astro/**`, which the change map's `astro` rule already selects.
15. **The shadow totals** are read from `shadowEvents` sorted by time, starting from `initialLighting`. A penumbra crossing is one `penumbra-in` or `penumbra-out` event. The span's end closes an open interval.
16. **The pre-check's environment.** I ran it both with the environment at every stage and interpolated; the two differ by 2.2e-7 s. It checks the height at the end of each accepted step, as `runDop853X` checks its shadow functions.
17. **The harness check above** was made with my own throwaway adapter, deleted afterwards. It is not the implementation and does not stand for one.

## Plan and brief statements found untrue or inexact

1. **The brief's pointer for D-64's hash.** `docs/development/VERIFICATION.md` gives no rule for D-64's content hash; "D-64" does not occur in it. The rule is `DECISIONS.md:60`. The list is `reports/CO-6-physics-baseline.md:42-66`. The command is `HANDOVER-K2.md` §13. I used those. No result depends on the difference.
2. **"Under 2 MB" (Task 1, "The lifetime fixture")** is weaker than the repository's rule: `tests/repo-hygiene.test.ts` refuses a tracked file over 1 MB outside `public/`. The fixture meets both (839,912 B). The fifth reader's "the cut daily series total about 330 kB" (§8) does not match this file: here the two cut series are 9,128 and 11,089 days, and the file is 840 kB. `measuredNull` runs from M16's 1999 epoch to M15's end in 2034.
3. **"the run comes down in a few days" (the re-entry case's estimate)**: the pre-check finds 0.775 d. The case's bound does not depend on it.
4. **"The case fails until Task 3 switches `ballistic.ts`" (M17)**: true only through the import of choice 7. Through today's `ballistic.ts` the fit gives today's B to 1.1e-11 relative.
5. **The brief's "the typecheck will report the missing module and nothing else"**: it reports `src/astro/propagate` three times and `src/orbit/solar-activity` once (choice 7).

Nothing found changes a result, a bound or a case, so nothing stopped the task.

## The checks before hand-off

Run once each after this report was written, on the branch head with the report committed:

- `npx vitest run tests/repo-hygiene.test.ts`: 1 file, 9 of 9 passed.
- `npx tsc --noEmit -p .`: the four TS2307 errors quoted above, and no other error in the project.
- The three test files again: 3 files failed, no test collected, each on `Cannot find module '../src/astro/propagate'`.

These ran on `59a0d03b`, which held this report without this last list; the commit that adds the list changes nothing else.
