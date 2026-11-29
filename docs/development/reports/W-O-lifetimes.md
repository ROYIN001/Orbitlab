# W-O: how far the app's lifetimes move, and what the mean-element method can be held to

> **What this is.** A measurement for W-O's draft plan ([S20-WO](../plan/S20-WO.md) §5, items 9 and 3), made on 2026-11-29 on main at `3c408075`. It changes no source file and decides nothing. A large-tier seat made it, read-only on the repository; its run was cut by a usage limit and resumed. The orchestrating session ran parts of it again from the committed folder: the identity of the variant copies on five cases (`M02`, `M09`, `M14`, `C01`, `C02`; bit for bit) and every variant of the eccentric re-entry case `C01` (22 of 22 lifetimes the same to the last digit). It has not had an independent review. The scripts and the tables they print are in `tests/fixtures/astro/evidence/wo-lifetimes/` (`tables.txt` is the full output; this page quotes it).

## The question

[S20-WO §2b](../plan/S20-WO.md) found that almost every caller of the app's propagator uses its **mean-element method**, and that the measurements so far were all of the Cowell method. So nothing could be said about how far a lifetime shown in the app moves when the propagator moves onto the new base, nor what the mean method should be held to afterwards.

## How it was measured

- **Twenty cases, fixed before any variant was run**, each built with the app's own request builders where one exists: circular orbits from the requirements page's ladder (`lifetime-altitude.ts`) and at a fixed plane under the three ECSS activity levels; one at 800 km that stays up; THEOS-2 and NAPA-2 from the design lessons' builder; the lifetime window's form; four real objects of the re-entry fixtures and the CZ-5B case; the NAPA-2 element set; the sphere Starshine; the ballistic-coefficient fit; a disposal case; and the two Cowell paths (`C01`, the eccentric re-entry; `C02`, the lifetime window with Cowell chosen). Table 1 of `tables.txt` names the source of each.
- **The variants** are parametric copies of `propagate.ts`, `forces.ts` and `density.ts`, every caller pointed at them by the bundler. With every switch at today's value the copies give the repository's results bit for bit on all twenty cases. Each switch has one direct proof printed beside it (the constant, the moved position, the height by both routines).
  - **a**: the gravity constants of the field (GM 3.986004415e14, radius 6378136.3 m, J2 of EGM2008) wherever the propagator reads them; with J3 and J4 of EGM2008 for the Cowell cases;
  - **b**: the Earth-fixed position the density is evaluated at, from the base's `framesAt` with UT1 − UTC and the pole of the app's own table (`public/data/earth-orientation.json`), the callers' state taken as TEME (also run as true of date, and with UT1 − UTC forced to ±0.9 s as a bound);
  - **c**: the base's converged geodetic height and latitude;
  - **d**: the base's rotation rate for the co-rotating air;
  - **e** (Cowell only): the Moon's GM of DE441, radiation pressure 1361/c, the base's Sun and Moon placed in TEME of date, the series at TT;
  - **f**: a to d together; **f_cowell**: a with J3 and J4, b, c, d and e together.
- **Not in these numbers:** the field to degree and order 20 and the new integrator of the Cowell method (§2c). The package will carry both; this measurement cannot say what they do to a lifetime.

## The noise floor

A lifetime is found by stepping until a height is crossed, so each case was also run under changes that should do nothing. Doubling the samples or lengthening the horizon changes nothing. Moving the start by one second along the orbit changes the lifetime by about a second, **except where the start is at 00:00 UTC**: there, one second earlier is the previous UTC day, the day's solar indices change, and a lifetime moves by up to 70,813 s (0.064 %, case `M11`). Most of the app's starts are at 00:00 UTC (design dates, the lifetime window). The floor below is the larger of the two shifts, so for those cases it is that day boundary.

## Result

**Under all the mean-method changes together (f), the lifetimes of the 17 mean cases that come down move by −1.8e-4 % to +6.8e-3 %.** The largest are +1,567 s on a 266-day case (`M02`) and −550 s on THEOS-2's 18.05 years (`M09`). Against the floor just described, 15 of the 17 are not distinguishable and two are (`M09`, `M15`, both about 1e-4 %). Against a one-second shift alone, more of them would be; either way the largest change is under seven parts in a hundred thousand, which no lifetime the app shows in days or years would display.

| Change | Largest change of a mean lifetime |
|---|---|
| a, the gravity constants | 1.9e-4 % |
| b, the Earth-fixed position for the density | 6.8e-3 % (UT1 − UTC at ±0.9 s: 1.0e-3 % and 6.4e-3 %) |
| c, the converged geodesy | 5e-11 % (the two routines agree to 3e-6 mm) |
| d, the air's rotation rate | 1.7e-6 % |
| f, all four | 6.8e-3 % |

**The one case that stays up** (800 km, 25 years): the node turns 0.026° and the perigee argument −0.019° more over the 25 years, almost all from the constants (a), against a floor of 5.5e-5°; the semi-major axis moves 6 mm.

**The two Cowell paths.** The lifetime window's Cowell (`C02`) does not move (+1.3 s against a floor of 30 s). **The eccentric re-entry (`C01`) comes down 0.30 % sooner, about 6.9 hours in 96 days,** almost all from the Sun and the Moon: the base's, placed in TEME of date, are 0.47° and 0.36° from today's series. The Moon's GM gives +0.004 %, J3 and J4 −0.0016 %, TT for the series −0.0035 %.

**Mean against Cowell today, on the same request** (Table 7): the mean method lasts 11 % to 21 % longer on the circular cases, 23 % shorter on the Soyuz Blok-I stage and 0.4 % longer on CZ-5B. On the eccentric stage the mean method is still up after 400 days where Cowell brings it down in 96. With every change applied, these gaps are the same to 0.01 %. **The two methods of today's app disagree by far more than the switch moves either of them.**

## The pinned tests (decided from each stored number and tolerance; nothing was run in the repository)

| Test | Under all the changes |
|---|---|
| `tests/recheck.test.ts`, `tests/fixtures/recheck/expected.json` | re-record: THEOS-2's lifetime moves −550 s, inside the 0.1 % value tolerance, but the test also asks for the output bit for bit |
| `tests/eo-phy-6/ref/propagator.json`, `ref/msis.json` | re-record: bitwise |
| `tests/power.test.ts:51-56`, `tests/satellite-attitude.test.ts:253-254` | re-record: radiation pressure 1361/c (D-41) |
| `tests/eclipse.test.ts:230-243` | re-record, inferred and not measured: the base's Sun is of date, so its angle to the Orbit tools' Sun can no longer be above 0.4° |
| `tests/integrator-convergence.test.ts`, "Dormand–Prince answers to its tolerance" | rewrite if it keeps the old GM: the start's semi-major axis moves 5 mm against a recorded error of 1.3e-4 m |
| `tests/activity.test.ts`, "asks the model about the right place and time" | rewrite: it holds longitude and latitude to 1e-9°, and b moves them by about 1e-4° |
| `tests/propagator.test.ts`, `reentry.test.ts`, `ballistic.test.ts`, the spheres of `activity.test.ts`, `d06-disposal.test.ts`, `d07-lifetime-altitude.test.ts`, `design-lessons`, `lifetime-job` | pass: their own cases were run from the bundles today and with every change, and every stored count is reproduced and unchanged (window margins 0.41 to 1.47 days; 33 of 66, 4 of 8; spheres worst 23.17 % of 25 %) |
| `tests/heavy/reentry-agencies.test.ts` (81, 85, 79 of 100) | not decided: it needs 300 fits and was not run |

## The seat's proposal for what the mean method is held to (a judgement, not a finding)

1. Each mean lifetime of the delivered package within 0.02 % of today's, plus the case's noise floor: about three times the largest change measured under f, with the floor added because a start at midnight alone moves a lifetime by up to 0.064 %.
2. The node and perigee rates equal to J2's secular formula with the field's own GM, radius and J2, to 1e-12 relative: the same closed form; the constants move the rate by 6.9e-7.
3. The mean method against the package's own Cowell within today's gap, case by case (about ±25 %), one-sided where today's sign is stable. The new Cowell's field and integrator are not in today's gap.
4. Separately, a Cowell lifetime on the eccentric path may move by up to 0.5 %; the Sun and Moon frame alone moves it 0.30 %.

## Found in today's code, reported and not changed

- The mean method ignores `j3j4`, which `designLifetimeRequest` sets to true.
- The mean method evaluates a whole revolution's density at one Julian date per step; this is why a start that crosses midnight moves a lifetime by hundredths of a per cent.
- Cowell checks the perigee only at sample times unless `untilDown` is set; the 60 km stop limits the effect.

## Not established

- `tests/heavy/reentry-agencies.test.ts`'s three counts.
- What the field to degree and order 20 and the new integrator do to a Cowell lifetime.
- The angle of `tests/eclipse.test.ts` under the base's Sun.
- Which of TEME and true of date each caller holds; both were run, and true of date moves a mean lifetime by at most 8e-4 %.
- Case `M16` starts before the app's Earth-orientation table (2019 to 2027), so its first day's values were held.
