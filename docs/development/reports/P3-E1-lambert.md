# P3-E1: Lambert for every revolution count and branch, held to a many-digit solution

The work package is Task 2 of [S20-phase3-3A.md](../plan/S20-phase3-3A.md). The reference author's commit `5d4e8a2` holds the reference side (the generator, the fixture `mpmath-lambert.json` and the failing test `tests/astro-tools-lambert.test.ts`); this report covers the implementation (Steps 3 to 6). The implementer was not blocked. No test, fixture or generator was edited, and no bound was touched.

## What was built

- `src/astro/tools/lambert.ts` (290 lines after the review round; 279 before it): `lambert`, `lambertMaxRevolutions`, `wayFor` and `arcMinimumRadius`, with the types `LambertStatus` and `LambertAnswer` as the task's interface gives them. It imports only the type `V3` of `../base/geodesy`, nothing from `../propagate`. No file of the app imports it (`grep -rn "astro/tools/lambert" src/ | grep -v "^src/astro/tools"` prints nothing).
- It was written from the task's text and from Izzo's formulation (D. Izzo, "Revisiting Lambert's problem", Celest. Mech. Dyn. Astron. 121, 2015; arXiv 1403.2705) as the implementer knew it: the paper was not fetched during the work. The formulas used are the ones the task defines (x, lambda, rho, sigma, gamma, y and the four velocity components), Lancaster's time equation with the M pi term, Battin's series for the parabola's neighbourhood, and Izzo's recurrences for dT/dx and d2T/dx2. Each formula was checked numerically before use: T(0) = acos(lambda) + lambda sqrt(1 - lambda^2) and T(1) = 2/3 (1 - lambda^3) to the last bits, and the two derivatives against central differences over lambda from -0.999999 to 0.999999999 and M of 0, 1 and 3. No library's source was read, nor the evidence folders, nor the generator, nor the app's `lambert`.

How it works:

- **The statuses**, in the order the text gives: `'invalid'` (a non-finite number anywhere, mu <= 0, dt <= 0, |r1| or |r2| of 0, `revolutions` not an integer of 0 or more, a `way` or a `branch` that is not one of its two values), then `'no-unique-plane'` (r1 x r2 exactly zero, each component as written), then `'below-minimum-time'` (dt below the `minimumTime` the same call returns, so the edge rule "below exactly when dt < minimumTime" holds by construction), then `'ok'`. Nothing throws. |r| is `Math.hypot`.
- **The root finder.** One routine for every root: Newton's method kept inside a bracket, with a bisection whenever a step would leave the bracket or is not a number. Robustness before speed, so not Householder: Newton needs only dT/dx, whose formula is exact enough wherever the step is taken, and the bracket makes the answer depend only on the sign of T(x) - T*, never on the derivative. For zero revolutions the bracket starts as (-1, infinity) and is widened by doubling 1 + x; a bisection is geometric in 1 + x where the bracket spans more than a factor of 4 in it. It ends when the step is within the last bits of x or would change T only in its last bits (|step| <= 2 eps (|x| + T / |T'|)), or when the bracket cannot be split. The second half of that test matters at the two ends: near lambda = 1, T is small and steep and x must be known better than eps absolute; near a revolution count's minimum, T is flat and x cannot be known better than the time allows. Izzo's starting guesses are used where they fall inside the bracket. Over the fixture's 868 slots, 1,200 searches took 8,940 passes, 7.45 on average, 28 at most.
- **The minimum time and the branches.** For M >= 1 the x of the least time is the root of dT/dx in (-1, 1), found by the same routine with d2T/dx2 as the slope; `minimumTime` is T there, in seconds. `'left'` is the root of T(x) = T* in (-1, x_min), `'right'` the root in (x_min, 1). Where dt is at least `minimumTime` but T(x_min) is not below T* (dt in the last bits of the edge), the answer is the orbit at x_min. `lambertMaxRevolutions` is the largest N with dt >= that same `minimumTime` of N, found by a halving search between 0 and floor(T*/pi) + 2 (the least time of N revolutions exceeds N pi in Izzo's units and rises with N), so "count >= N exactly when N answers" holds by construction.
- **The series near x = 1.** T is taken in Battin's form (eta^3 Q + 4 lambda eta) / 2 with Q = 4/3 2F1(3, 1; 5/2; S1) summed as a power series wherever |S1| < 0.5, S1 = (1 - lambda)(y - x) / (2 (y + lambda x)); elsewhere in Lancaster's form, with psi from atan2 on the ellipse and asinh on the hyperbola. Since S1 carries the factor 1 - lambda, the series also serves nearly every x when lambda is near 1, where Lancaster's form subtracts nearly equal numbers. The M revolutions add M pi / (1 - x^2)^(3/2); 1 - x^2 is always (1 - x)(1 + x).
- **The near-singular forms.** lambda^2 = 1 - c/s is formed as r1 r2 (1 + cos theta) / (2 s^2) and sigma^2 = 1 - rho^2 as 2 r1 r2 (1 - cos theta) / c^2, each with |r1 x r2|^2 / (r1 r2 -+ r1.r2) on the side where cos theta would cancel (near 180 degrees for lambda, near 0 for sigma), and 1 - lambda^2 is c/s itself. Of the pairs y -+ lambda x and lambda y -+ x, the sum of like signs is formed and the other is the known product divided by it ((1 - lambda^2), and (1 - lambda^2)(lambda^2 - x^2 (1 + lambda^2))). rho's numerator |r1| - |r2| is (r1 - r2).(r1 + r2) / (|r1| + |r2|): the plain difference of the two rounded lengths, divided by a small c, put 17.7 sd into the arrival of the audit's long-way rows at 0.001 degrees (still inside 64, but four times the pre-check's 4.82); with the vector form the worst is 3.42 sd.
- **`arcMinimumRadius`**: the periapsis distance as p / (1 + e) with p = |r1 x v1|^2 / mu and e the length of the eccentricity vector (which keeps its digits on a nearly circular orbit, where e from the energy would lose half of them); for zero revolutions, the rule of the text (a radial velocity of exactly 0 counts as negative at r1 and as positive at r2), else the smaller of |r1| and |r2|.

## Authorization

The four packages of the 3A plan were authorized by the owner on 2026-12-10, in answer to the question "2. การอนุญาตตาม D-65" put with lettered options, verbatim "2.ก" (part of the one message "1.ก 2.ก 3.ก") ([DECISIONS.md](../../DECISIONS.md), "Decided 2026-12-10, later (the S20 track: stage 3A's orchestrating session, its merging rule, its authorization and its first task; chat)"). The merging rule of the plan's global constraint 13 (files added only, the D-64 hash equal to main's, W-L's session told at the merge) is the owner's answer to question 2 of S20-phase3 section 6, option ก.

## Worst measured difference per case, in each case's own scale

Measured by a throwaway script over the slots each test reads (the module and the base's `keplerUniversal` run under this Node; not committed). u = 2^-52.

| Case | Bound | Measured worst |
|---|---|---|
| the fixture is whole | the counts | passes (does not read the module) |
| every answer arrives | 64 sd | 3.42 sd (B066, zero revolutions); inside the band 1.65 sd (E206, N = 3 left) |
| velocities equal the many-digit answer | 32 u (\|v_i\| + cond_i) | v1 1.23 (B060, N = 0), v2 1.56 (B026, N = 0) |
| the least time of a revolution count | 64 u | 2.0 u (B000 N = 3 left; H004 N = 1 left) |
| status and count, away from an edge | equal | equal on all 718 slots and 234 problems |
| status and count, at an edge | the three rules; 1e-4 m without a stored scale | the three rules hold (150 slots, 135 count checks); the status differs from the fixture's on 6 of the 150 (E205 N = 3 both branches 'ok' where the fixture says below; E306 N = 1 and E405 N = 2 both branches below where it says 'ok'); the two 'ok' answers without a stored scale arrive within 4.85e-7 m |
| left has the smaller x | x left < x right | smallest gap 1.61e-3 over 116 pairs |
| the least radius on the arc | 1e-12 relative | 5.6e-16 relative (A061) |
| the audit's 120 rows | the counts | 12 / 108; 64 above and 44 below; closest above 6,707,681 m; at 180 degrees 8 and 4 |
| the audit's acceptance | 1 m, 1 mm/s | 1.89e-3 m and 1.42e-6 m/s (A083) |
| another centre | the bounds above | arrival 0.756 sd, v1 0.457, v2 0.457, least time 2.0 u |
| `wayFor`, defaults and empty answers, invalid and no plane, a non-finite input | pass or fail | pass |

Over all 295 problems that have a count (inside the band too), `lambertMaxRevolutions` differs from the fixture's on 3, each inside the band, where either is accepted.

## The deliberate breaks

Each made once on the module in the tree, the test file run, then restored (the saved copy compared with `diff`: no difference); the test output stops each case at its first failing slot, so the slot counts are from a throwaway tally with the test's bounds.

1. The two branches swapped (`'left'` solved on (x_min, 1), `'right'` on (-1, x_min)): 3 of 15 failed, `velocities equal the many-digit answer` (first B002 N = 1 left), `left has the smaller x` (first B002 N = 1) and `another centre` (first H003 N = 1 left). Tally: 294 of the 474 slots of the velocity case fail on v1 and on v2, 12 of them heliocentric. Every answer still arrives.
2. v2 returned with its radial component's sign flipped: 3 of 15 failed, `velocities equal the many-digit answer` (first A012), `the audit's acceptance, where an arc can be flown` (first A012, 9,509 m/s off) and `another centre` (first H000). Tally: 462 of the 474 slots fail on v2, all 64 rows of the audit's acceptance fail 1 mm/s, all 18 heliocentric answers fail.

After the restore the file passes again, 15 of 15.

## Runs (once each before hand-off)

- `npx vitest run tests/astro-tools-lambert.test.ts`: 1 file, 15 of 15 pass.
- `npm run -s typecheck`: clean.
- `select-checks.mjs` for the six files of this branch (the module, the test, the generator, the fixture, this report and the fragment) lists 24 unit files. Run on exactly those files: 224 of 224 pass (24 files).
- `npx vite build && node scripts/bundle-budget.mjs`, each in its own git worktree with `node_modules` linked (removed afterwards): the head (the reference commit `5d4e8a2` with this module added, the tree this commit holds but for the two Markdown files) and `origin/main` (`dc44311`). `bundle budget: ok` on both, 28 budget rows each, every group's size equal (for example `index-*.js` 2116.5 kB of 2151.5, `other chunks` 2363.2 of 2368.0, `precache` 12426.6 of 12706.0, `precache code` 11307.8 of 11312.0). The only differences are in the report-only columns, by 0.1 kB in three rows (`index-*.js` brotli 509.3 against 509.2, `precache` gzip 6520.0 against 6519.9, `precache code` gzip 6342.5 against 6342.4), and in the manifest hash and the chunk names: the build stamps the commit's short SHA into the bundle (`__ORBITLAB_BUILD__`).
- `grep -rn "astro/tools/lambert" src/ | grep -v "^src/astro/tools"`: prints nothing.
- D-64 hash: `node scripts/verification/d64-hash.mjs HEAD` on this commit (taken on `be3faff`, before this line was added by amending it; the script reads only the files the app reaches, which this amend does not touch) f7502372ceca0ca04dbb355d560e808ddb38990ab734d40dbb49edb51027f9d2; `node scripts/verification/d64-hash.mjs origin/main` on `dc44311` f7502372ceca0ca04dbb355d560e808ddb38990ab734d40dbb49edb51027f9d2. Equal (336 files on both).

## Size

`node_modules/.bin/rolldown src/astro/tools/lambert.ts --format esm --minify -d <dir>` (rolldown 1.2.8, from the repository root): 15,621 bytes of source, 4,315 bytes minified (2,152 gzip -9), after the review round (before it: 14,845, 4,107 and 2,062). Nothing in `src` imports it, so the app's bundle cannot change.

## Limits

- **A very long time of flight.** When dt sqrt(2 mu / s^3) is so large that x is within a step of a double of -1 (about 1e23 and above for zero revolutions), the answer has no digits: it is returned as 'ok' but need not arrive (the reviewer saw r = 1, mu = 1, dt = 1e308 return 'ok' with an answer that does not arrive). The bounds were measured up to 1e5 periods: the reviewer's probe at 1e3 to 2e5 revolutions gave arrivals of 1e-12 to 5e-10 relative, which is what |v2| dt u allows.
- **`lambertMaxRevolutions` above 2^53.** The search between 0 and floor(T*/pi) + 2 keeps as its lower end only counts it has found to answer (0 always does), and ends when no double lies strictly between its two ends. Above 2^53, where not every integer is a double, it returns the largest double it has verified (dt at least that count's `minimumTime`), a finite integer on which `lambert` says 'ok' on both branches; the true largest count may lie above it. (Corrected at the gate from the re-review: the count returned is not shown to be the largest. At dt = 1e22 and 1e300 the next double above it, the search's upper end, which is never tried because its + 2 was lost in rounding, also answers on both branches. Above 2^53 the result is a count that answers, within rounding of T*/pi, and no test asks for more: the added test holds it to 1e-9 relative, which catches a stalled or gross result and not a count that is one double short.) Checked after the fix: r1 = (1, 0, 0), r2 = (0, 1, 0), mu = 1, 'short' gives 20182459696037308 for dt = 1e17 (1.8 ms) and 2.0182459696037304e299 for dt = 1e300 (1.0 ms); r = 7e6 m about the Earth, dt = 1e22 s, gives 2175684519882073300 (0.6 ms); 'ok' on both branches at each.
- **An overflowing problem.** A problem whose own quantities overflow a double (a squared length, the cross product, or dt sqrt(2 mu / s^3) not finite) is 'invalid', with NaN in v1, v2 and `minimumTime`, and `lambertMaxRevolutions` gives NaN; this is decided with the other 'invalid' conditions, before the plane. As a last line of defence an answer whose v1, v2 or `minimumTime` holds a non-finite number is returned as 'invalid', never 'ok'. Nothing is scaled. Checked: r1 = (1e160, 0, 0), r2 = (0, 1e160, 0), dt = 1e240, mu = 1e14 gives 'invalid' and NaN, and the count NaN.

## Review round

The reviewer (a seat that wrote none of it) read the module line by line, confirmed by algebra the identities behind rho, lambda^2, sigma^2 and the like-sign pairs, and found no fixture-specific code. It made 23 breaks, and the tests caught all 16 of the breaks named for it. It re-derived nine slots with a many-digit solver of its own (velocities within 0.02 to 0.44 ulp of the fixture's) and probed 100 seeded problems of its own (worst arrival 3.25 sd). It found the endless loop of `lambertMaxRevolutions` above 2^53 and the 'ok' answer with NaN velocities on an overflowing problem (both fixed, see Limits), and two gaps in the tests: the order of the statuses is pinned only by r1 = 0, and an exactly zero cross product is told apart from a tolerance only at 1.2e-16 relative. The reference author adds cases for both after this fix.

After the fix: `npx vitest run tests/astro-tools-lambert.test.ts`, 15 of 15 pass; `npm run -s typecheck`, clean. Every worst-per-row figure above was measured again with the throwaway script and is unchanged. The module's line count and size moved (above).

## Not checked

- Izzo's paper itself: it was not consulted during the work; the module follows the task's definitions and the formulation as the implementer knew it, with each formula checked numerically as above.
- More than three revolutions: the fixture stops at three; larger counts follow the same code but no many-digit answer judged them.
- Any engine but this Node's V8 (Node 22.23).
- Inputs beyond the fixture's scales and the reviewer's probes (see Limits).
- The telling of W-L's session, which is made at the merge. (Added by the orchestrating session: the pull request is #309; CI run 48608797091 on `3e9ee92c`, attempt 1, every job green; the D-64 hash of that head is `f7502372ceca0ca04dbb355d560e808ddb38990ab734d40dbb49edb51027f9d2`, main's. Its gate, with a held-out set of its own, is in the pull request's text.)
- The default, heavy, fleet and browser suites (not selected).
