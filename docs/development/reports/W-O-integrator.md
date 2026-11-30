# W-O: which integrator, and what it costs

> **What this is.** A measurement for W-O's draft plan ([S20-WO](../plan/S20-WO.md) §5, item 10), made on 2026-11-29 on main at `cc32731e`. It delivers no source code and decides nothing: it says which numerical method meets the bounds of [PF-16's budget](PF-16-trajectories.md) on levels A to D of the six reference orbits, and what each costs. A large-tier seat made it, read-only on the repository; the orchestrating session ran four of its rows again (`station` B, `molniya` A, `transfer` D, `geostationary` C: the same figures) and the coefficient checks, and wrote this page from the seat's tables and hand-back. It has not had an independent review. The scripts are in `tests/fixtures/astro/evidence/wo-integrator/`. All times are Node 22 on one machine; a browser worker may differ, and where two costs are within a factor of about two the order between them is not established (a single row's five runs differ by up to 3.5 times between fastest and slowest; the medians are steadier).

## The question

W-O's propagator will be held to Orekit's trajectories inside the budget's bounds. [S20-WO §2a](../plan/S20-WO.md) found that today's integrator, a Dormand-Prince 5(4) pair at a tolerance of 1e-10, is metres from a Kepler orbit after a day. Which method meets rows A to D, and at what cost against today's?

## What was run

- **The force model** is that of the gate's script (`../../../tests/fixtures/astro/evidence/pf16_gate_integration.mjs`), copied and not changed: the base's frames, the field to degree and order 20, the base's Sun and Moon. The copy reproduces the gate's own nine figures.
- **Four methods:** (a) today's 5(4) loop exactly as `src/physics/propagator/propagate.ts` has it, at four tolerances; (b) the Dormand-Prince pair of order 8 with its dense output ("DOP853"), at six tolerances; (c) the gate's Gauss-Legendre collocation of order 10, at six fixed steps; (d) the seat's own addition, an Adams-Störmer predictor-corrector of the Gauss-Jackson family at k = 8, 10 and 12, at six fixed steps. Fixed steps are a fraction of Tp = sqrt(rp³/GM), the time scale at perigee.
- **Each run** is compared with the reference at the end of the span and at every hour, in position and velocity, against the row's bound; "factor" is the largest of those ratios, so 1 or less is inside. Time is the median of five runs after a warm-up.
- **A variant:** the part of the right-hand side that depends on time only (precession, nutation and bias, the pole, the sidereal angle, the Sun, the Moon) computed at hourly nodes and interpolated between them (the matrices and the angle linearly, the Sun and Moon by cubic Hermite), in place of a full evaluation at every stage.

## How the methods were checked before use

- **DOP853's coefficients were typed from memory** of Hairer, Nørsett and Wanner, *Solving Ordinary Differential Equations I* (1993), section II.10, with no network to compare against. Before use: all 200 order conditions to order 8 hold to 1.6e-13 and those of order 9 fail, as they should; the fifth- and third-order error weights vanish where they should; on a Kepler orbit against `keplerUniversal` the step order tends to 8 (7.9 at the smallest step) and the dense output's local error falls at the same rate. **Compared afterwards (2026-11-29):** every coefficient of `C`, `A`, `B`, `E3`, `E5` and `D` (the dense output's) equals SciPy 1.18.1's `scipy/integrate/_ivp/dop853_coefficients.py` (SHA-256 beginning `3ab62f5b41eee97e`) exactly, as doubles. W-O's package still takes them from that file, not from this folder.
- **The collocation** shows order 10 (slope 10.2); **the multistep method** tends to order k + 1 (8.7, 10.9 and 12.3 before round-off).

## Result

**The cheapest setting that meets all 24 rows (end of the span and hourly position; hourly velocity was not counted, see the last section) is DOP853 at a tolerance of 1e-13 with the environment interpolated:** 0.86 s for the 24 rows together, worst factor 0.56 (`station` B). The tolerance was chosen after the results were seen; its neighbours are in the table: at 1e-12 four rows miss (`molniya` A by 5.4 times, B and C by 2.8, `transfer` A by 2.1), at 1e-14 all meet at 1.24 s. With the environment computed at every stage the same method takes 4.1 s.

**Today's 5(4) loop** with the same force model misses 22 of 24 rows at 1e-10 and 12 at 1e-12; it meets all 24 at 1e-13 by a hair (worst factor 0.98) for 946 thousand evaluations against DOP853's 165 thousand, and 22 s.

Worst factor: the largest of |dr| end / bound, |dv| end / bound and the largest hourly |dr| / position bound, over the 24 rows (1 or less is inside). Time: the sum over the 24 rows of the median of five runs. Scatter: the largest (slowest - fastest) / median of any one row.

| Setting | Rows met | Worst factor | Accelerations | Environments | Time, 24 rows (s) | Time, the 6 rows D (s) | Scatter | Rows missed (factor) |
|---|---|---|---|---|---|---|---|---|
| dp54-app tol 1e-10 | 2 / 24 | 1170 | 238,308 | 178,675 | 5.72 | 1.95 | 84 % | station A x690; station B x150; station C x150; station D x25; sun-synchronous A x590; sun-synchronous B x26; and 16 more |
| dp54-app tol 1e-12 | 12 / 24 | 10.4 | 597,156 | 447,762 | 14.34 | 5.35 | 126 % | station A x7.3; station B x2.2; station C x2.1; sun-synchronous A x6.3; gps A x3.8; gps B x2.5; and 6 more |
| dp54-app tol 1e-13 | 24 / 24 | 0.98 | 946,176 | 709,464 | 22.14 | 7.78 | 65 % |  |
| dp54-app tol 1e-14 | 24 / 24 | 0.575 | 1,499,477 | 1,124,347 | 37.39 | 13.71 | 82 % |  |
| dop853 tol 1e-9 | 2 / 24 | 7090 | 61,680 | 46,251 | 1.45 | 0.50 | 234 % | station A x77; station B x17; station C x450; station D x77; sun-synchronous A x59; sun-synchronous B x2.9; and 16 more |
| dop853 tol 1e-10 | 7 / 24 | 592 | 80,268 | 60,180 | 1.94 | 0.64 | 353 % | station A x2.6; station C x16; station D x2.8; sun-synchronous A x2.6; sun-synchronous C x1.2; gps A x14; and 11 more |
| dop853 tol 1e-11 | 14 / 24 | 58.1 | 104,196 | 78,120 | 2.63 | 1.01 | 217 % | gps A x1.6; gps B x1.1; gps C x1.1; geostationary A x1.2; transfer A x21; transfer B x1.2; and 4 more |
| dop853 tol 1e-12 | 20 / 24 | 5.42 | 126,084 | 94,536 | 3.04 | 1.16 | 99 % | transfer A x2.1; molniya A x5.4; molniya B x2.8; molniya C x2.8 |
| dop853 tol 1e-13 | 24 / 24 | 0.558 | 165,048 | 123,768 | 4.07 | 1.48 | 56 % |  |
| dop853 tol 1e-14 | 24 / 24 | 0.557 | 218,772 | 164,064 | 5.41 | 1.85 | 281 % |  |
| dop853 tol 1e-9, env interpolated | 2 / 24 | 7090 | 61,680 | 46,251 | 0.31 | 0.13 | 234 % | station A x77; station B x17; station C x450; station D x77; sun-synchronous A x59; sun-synchronous B x2.9; and 16 more |
| dop853 tol 1e-10, env interpolated | 7 / 24 | 592 | 80,268 | 60,180 | 0.45 | 0.20 | 353 % | station A x2.6; station C x16; station D x2.8; sun-synchronous A x2.6; sun-synchronous C x1.2; gps A x14; and 11 more |
| dop853 tol 1e-11, env interpolated | 14 / 24 | 58.1 | 104,196 | 78,120 | 0.60 | 0.26 | 217 % | gps A x1.6; gps B x1.1; gps C x1.1; geostationary A x1.2; transfer A x21; transfer B x1.2; and 4 more |
| dop853 tol 1e-12, env interpolated | 20 / 24 | 5.42 | 126,084 | 94,536 | 0.74 | 0.32 | 99 % | transfer A x2.1; molniya A x5.4; molniya B x2.8; molniya C x2.8 |
| dop853 tol 1e-13, env interpolated | 24 / 24 | 0.559 | 165,048 | 123,768 | 0.86 | 0.38 | 63 % |  |
| dop853 tol 1e-14, env interpolated | 24 / 24 | 0.558 | 218,772 | 164,064 | 1.24 | 0.51 | 281 % |  |
| gl10 h = Tp/2 | 13 / 24 | 3490 | 345,910 | 25,920 | 2.30 | 0.90 | 70 % | station C x31; station D x5.3; sun-synchronous C x14; sun-synchronous D x9.1; transfer A x370; transfer B x90; and 5 more |
| gl10 h = Tp/3 | 19 / 24 | 21.5 | 463,895 | 38,880 | 3.44 | 1.30 | 115 % | sun-synchronous C x1.4; transfer A x6.4; transfer C x22; molniya A x1.2; molniya C x2.2 |
| gl10 h = Tp/4 | 22 / 24 | 6.01 | 563,850 | 49,680 | 3.98 | 1.44 | 58 % | transfer C x6; molniya C x1 |
| gl10 h = Tp/6 | 24 / 24 | 0.558 | 772,170 | 75,600 | 5.59 | 2.20 | 48 % |  |
| gl10 h = Tp/8 | 24 / 24 | 0.558 | 981,883 | 98,496 | 7.53 | 2.97 | 45 % |  |
| gl10 h = Tp/12 | 24 / 24 | 0.557 | 1,333,599 | 148,608 | 10.75 | 3.95 | 70 % |  |
| gl10 h = Tp/2, env interpolated | 13 / 24 | 3490 | 346,035 | 25,920 | 1.76 | 0.73 | 40 % | station C x31; station D x5.3; sun-synchronous C x14; sun-synchronous D x9.1; transfer A x370; transfer B x90; and 5 more |
| gl10 h = Tp/3, env interpolated | 19 / 24 | 21.5 | 463,930 | 38,880 | 2.38 | 1.02 | 44 % | sun-synchronous C x1.4; transfer A x6.4; transfer C x22; molniya A x1.2; molniya C x2.2 |
| gl10 h = Tp/4, env interpolated | 22 / 24 | 6.01 | 563,780 | 49,680 | 3.08 | 1.31 | 43 % | transfer C x6; molniya C x1 |
| gl10 h = Tp/6, env interpolated | 24 / 24 | 0.559 | 772,440 | 75,600 | 4.12 | 1.73 | 48 % |  |
| gl10 h = Tp/8, env interpolated | 24 / 24 | 0.559 | 982,198 | 98,496 | 5.13 | 2.27 | 53 % |  |
| gl10 h = Tp/12, env interpolated | 24 / 24 | 0.559 | 1,333,604 | 148,608 | 7.08 | 2.91 | 61 % |  |
| ms-k8 h = Tp/8 | 2 / 24 | 1.37e+6 | 52,175 | 17,190 | 0.77 | 0.31 | 208 % | station A x670; station B x120; station C x9300; station D x1600; sun-synchronous A x330; sun-synchronous B x17; and 16 more |
| ms-k8 h = Tp/12 | 4 / 24 | 1.04e+5 | 73,497 | 25,542 | 1.07 | 0.40 | 541 % | station A x40; station B x6.8; station C x2200; station D x370; sun-synchronous A x28; sun-synchronous B x1.4; and 14 more |
| ms-k8 h = Tp/16 | 11 / 24 | 2.39e+4 | 93,564 | 33,174 | 1.29 | 0.46 | 527 % | station A x1.6; station C x66; station D x11; sun-synchronous C x12; sun-synchronous D x7.5; gps A x1.3; and 7 more |
| ms-k8 h = Tp/24 | 16 / 24 | 237 | 139,062 | 50,382 | 2.07 | 0.72 | 216 % | station C x10; station D x1.7; transfer A x240; transfer B x12; transfer C x36; molniya A x11; and 2 more |
| ms-k8 h = Tp/32 | 20 / 24 | 41.4 | 178,693 | 65,358 | 2.48 | 0.91 | 288 % | transfer A x41; transfer B x2; transfer C x13; molniya A x1.2 |
| ms-k8 h = Tp/48 | 24 / 24 | 0.557 | 264,144 | 97,614 | 3.63 | 1.25 | 48 % |  |
| ms-k8 h = Tp/8, env interpolated | 2 / 24 | 1.37e+6 | 52,180 | 17,190 | 0.27 | 0.12 | 208 % | station A x670; station B x120; station C x9300; station D x1600; sun-synchronous A x330; sun-synchronous B x17; and 16 more |
| ms-k8 h = Tp/12, env interpolated | 4 / 24 | 1.04e+5 | 73,497 | 25,542 | 0.39 | 0.15 | 541 % | station A x40; station B x6.8; station C x2200; station D x370; sun-synchronous A x28; sun-synchronous B x1.4; and 14 more |
| ms-k8 h = Tp/16, env interpolated | 11 / 24 | 2.39e+4 | 93,564 | 33,174 | 0.46 | 0.21 | 527 % | station A x1.6; station C x66; station D x11; sun-synchronous C x12; sun-synchronous D x7.5; gps A x1.3; and 7 more |
| ms-k8 h = Tp/24, env interpolated | 16 / 24 | 237 | 139,057 | 50,382 | 0.73 | 0.31 | 216 % | station C x10; station D x1.7; transfer A x240; transfer B x12; transfer C x36; molniya A x11; and 2 more |
| ms-k8 h = Tp/32, env interpolated | 20 / 24 | 41.4 | 178,693 | 65,358 | 0.92 | 0.42 | 288 % | transfer A x41; transfer B x2; transfer C x13; molniya A x1.2 |
| ms-k8 h = Tp/48, env interpolated | 24 / 24 | 0.559 | 264,144 | 97,614 | 1.32 | 0.58 | 71 % |  |
| ms-k10 h = Tp/8 | 7 / 24 | 2.03e+6 | 54,525 | 17,406 | 0.73 | 0.26 | 105 % | station A x5.5; station C x2.6e+4; station D x4400; sun-synchronous A x2.5; sun-synchronous C x2700; sun-synchronous D x1700; and 11 more |
| ms-k10 h = Tp/12 | 12 / 24 | 5620 | 75,617 | 25,758 | 1.06 | 0.35 | 57 % | station C x960; station D x160; sun-synchronous C x450; sun-synchronous D x290; transfer A x5600; transfer B x260; and 6 more |
| ms-k10 h = Tp/16 | 13 / 24 | 2510 | 95,604 | 33,390 | 1.38 | 0.46 | 62 % | station C x74; station D x13; sun-synchronous C x6.6; sun-synchronous D x4.2; transfer A x2500; transfer B x120; and 5 more |
| ms-k10 h = Tp/24 | 20 / 24 | 23.5 | 140,987 | 50,598 | 2.05 | 0.69 | 65 % | station C x2.4; transfer A x21; transfer B x1; transfer C x24 |
| ms-k10 h = Tp/32 | 23 / 24 | 2.85 | 180,533 | 65,574 | 2.60 | 1.00 | 71 % | transfer A x2.8 |
| ms-k10 h = Tp/48 | 24 / 24 | 0.557 | 265,824 | 97,830 | 3.78 | 1.30 | 49 % |  |
| ms-k10 h = Tp/8, env interpolated | 7 / 24 | 2.03e+6 | 54,525 | 17,406 | 0.28 | 0.14 | 165 % | station A x5.5; station C x2.6e+4; station D x4400; sun-synchronous A x2.5; sun-synchronous C x2700; sun-synchronous D x1700; and 11 more |
| ms-k10 h = Tp/12, env interpolated | 12 / 24 | 5620 | 75,617 | 25,758 | 0.40 | 0.17 | 126 % | station C x960; station D x160; sun-synchronous C x450; sun-synchronous D x290; transfer A x5600; transfer B x260; and 6 more |
| ms-k10 h = Tp/16, env interpolated | 13 / 24 | 2510 | 95,604 | 33,390 | 0.50 | 0.20 | 138 % | station C x74; station D x13; sun-synchronous C x6.6; sun-synchronous D x4.2; transfer A x2500; transfer B x120; and 5 more |
| ms-k10 h = Tp/24, env interpolated | 20 / 24 | 23.5 | 140,982 | 50,598 | 0.72 | 0.31 | 85 % | station C x2.4; transfer A x21; transfer B x1; transfer C x24 |
| ms-k10 h = Tp/32, env interpolated | 23 / 24 | 2.85 | 180,533 | 65,574 | 0.99 | 0.45 | 76 % | transfer A x2.8 |
| ms-k10 h = Tp/48, env interpolated | 24 / 24 | 0.559 | 265,824 | 97,830 | 1.47 | 0.65 | 67 % |  |
| ms-k12 h = Tp/8 | 12 / 24 | 9.93e+4 | 56,870 | 17,622 | 0.71 | 0.25 | 41 % | station C x9.9e+4; station D x1.7e+4; sun-synchronous C x3600; sun-synchronous D x2300; transfer A x7.7e+4; transfer B x3000; and 6 more |
| ms-k12 h = Tp/12 | 13 / 24 | 8450 | 77,742 | 25,974 | 1.01 | 0.36 | 137 % | station C x5300; station D x890; sun-synchronous C x73; sun-synchronous D x45; transfer A x5600; transfer B x280; and 5 more |
| ms-k12 h = Tp/16 | 14 / 24 | 795 | 97,644 | 33,606 | 1.26 | 0.46 | 98 % | station C x100; station D x17; sun-synchronous C x1.3; transfer A x340; transfer B x17; transfer C x800; and 4 more |
| ms-k12 h = Tp/24 | 22 / 24 | 20.7 | 142,902 | 50,814 | 1.98 | 0.67 | 49 % | transfer A x1.7; transfer C x21 |
| ms-k12 h = Tp/32 | 23 / 24 | 3.23 | 182,373 | 65,790 | 2.58 | 0.95 | 82 % | transfer C x3.2 |
| ms-k12 h = Tp/48 | 24 / 24 | 0.557 | 267,499 | 98,046 | 3.83 | 1.31 | 56 % |  |
| ms-k12 h = Tp/8, env interpolated | 12 / 24 | 9.93e+4 | 56,880 | 17,622 | 0.33 | 0.14 | 96 % | station C x9.9e+4; station D x1.7e+4; sun-synchronous C x3600; sun-synchronous D x2300; transfer A x7.7e+4; transfer B x3000; and 6 more |
| ms-k12 h = Tp/12, env interpolated | 13 / 24 | 8450 | 77,737 | 25,974 | 0.44 | 0.19 | 137 % | station C x5300; station D x890; sun-synchronous C x73; sun-synchronous D x45; transfer A x5600; transfer B x280; and 5 more |
| ms-k12 h = Tp/16, env interpolated | 14 / 24 | 795 | 97,644 | 33,606 | 0.49 | 0.21 | 98 % | station C x100; station D x17; sun-synchronous C x1.3; transfer A x340; transfer B x17; transfer C x800; and 4 more |
| ms-k12 h = Tp/24, env interpolated | 22 / 24 | 20.7 | 142,902 | 50,814 | 0.75 | 0.34 | 60 % | transfer A x1.7; transfer C x21 |
| ms-k12 h = Tp/32, env interpolated | 23 / 24 | 3.23 | 182,373 | 65,790 | 0.93 | 0.39 | 82 % | transfer C x3.2 |
| ms-k12 h = Tp/48, env interpolated | 24 / 24 | 0.559 | 267,504 | 98,046 | 1.41 | 0.60 | 56 % |  |

## The integrator alone: level A against a Kepler orbit with the same GM

Distance at the end of the span in metres, with the largest hourly distance in brackets.

| Setting | station | sun-synchronous | gps | geostationary | transfer | molniya |
|---|---|---|---|---|---|---|
| dp54-app tol 1e-10 | 1.83 (hr 1.82) | 1.67 (hr 1.66) | 1.05 (hr 0.971) | 0.381 (hr 0.324) | 0.701 (hr 3.52) | 0.289 (hr 1.54) |
| dp54-app tol 1e-12 | 0.0193 (hr 0.0193) | 0.0177 (hr 0.0177) | 0.0113 (hr 0.0111) | 4.33e-3 (hr 4.08e-3) | 6.87e-3 (hr 0.0312) | 4.33e-3 (hr 0.0196) |
| dp54-app tol 1e-13 | 1.95e-3 (hr 1.94e-3) | 1.78e-3 (hr 1.79e-3) | 1.15e-3 (hr 1.13e-3) | 4.53e-4 (hr 4.17e-4) | 6.73e-4 (hr 2.94e-3) | 4.51e-4 (hr 2.03e-3) |
| dp54-app tol 1e-14 | 2.06e-4 (hr 2.07e-4) | 1.83e-4 (hr 1.77e-4) | 1.13e-4 (hr 1.21e-4) | 4.41e-5 (hr 4.69e-5) | 6.59e-5 (hr 2.94e-4) | 4.36e-5 (hr 1.73e-4) |
| dop853 tol 1e-9 | 0.207 (hr 0.207) | 0.168 (hr 0.168) | 0.339 (hr 0.339) | 0.293 (hr 0.304) | 4.99 (hr 17.6) | 5.33 (hr 21.3) |
| dop853 tol 1e-10 | 6.97e-3 (hr 7.77e-3) | 4.18e-3 (hr 7.95e-3) | 0.0425 (hr 0.0425) | 0.0319 (hr 0.033) | 0.339 (hr 1.05) | 0.468 (hr 1.78) |
| dop853 tol 1e-11 | 3.20e-4 (hr 1.00e-3) | 5.12e-4 (hr 1.06e-3) | 4.89e-3 (hr 4.89e-3) | 3.39e-3 (hr 3.46e-3) | 0.0246 (hr 0.0638) | 0.0465 (hr 0.174) |
| dop853 tol 1e-12 | 9.73e-5 (hr 1.29e-4) | 1.14e-4 (hr 1.35e-4) | 5.41e-4 (hr 5.41e-4) | 3.54e-4 (hr 3.58e-4) | 2.64e-3 (hr 6.31e-3) | 4.43e-3 (hr 0.0162) |
| dop853 tol 1e-13 | 1.24e-5 (hr 1.44e-5) | 4.68e-6 (hr 9.42e-6) | 4.70e-5 (hr 4.70e-5) | 3.62e-5 (hr 3.66e-5) | 1.25e-4 (hr 3.26e-4) | 3.23e-4 (hr 1.14e-3) |
| dop853 tol 1e-14 | 1.60e-5 (hr 1.60e-5) | 5.64e-6 (hr 5.64e-6) | 1.32e-5 (hr 1.32e-5) | 3.06e-6 (hr 3.47e-6) | 3.30e-6 (hr 4.23e-5) | 3.33e-5 (hr 1.15e-4) |
| gl10 h = Tp/2 | 8.66e-4 (hr 8.66e-4) | 1.43e-3 (hr 1.43e-3) | 3.58e-6 (hr 1.46e-5) | 8.98e-6 (hr 9.22e-6) | 0.535 (hr 1.12) | 0.0305 (hr 0.935) |
| gl10 h = Tp/3 | 7.76e-6 (hr 7.76e-6) | 2.50e-5 (hr 2.50e-5) | 3.58e-6 (hr 1.46e-5) | 8.98e-6 (hr 9.22e-6) | 6.11e-3 (hr 0.0192) | 3.51e-3 (hr 3.51e-3) |
| gl10 h = Tp/4 | 2.62e-6 (hr 2.62e-6) | 3.52e-6 (hr 3.52e-6) | 3.19e-6 (hr 3.19e-6) | 3.47e-6 (hr 3.64e-6) | 9.47e-4 (hr 2.87e-3) | 3.92e-4 (hr 3.92e-4) |
| gl10 h = Tp/6 | 9.02e-7 (hr 9.02e-7) | 3.65e-6 (hr 3.65e-6) | 1.26e-6 (hr 1.26e-6) | 3.47e-6 (hr 3.64e-6) | 1.69e-6 (hr 2.19e-5) | 6.19e-6 (hr 7.89e-6) |
| gl10 h = Tp/8 | 3.24e-6 (hr 3.24e-6) | 3.32e-6 (hr 3.32e-6) | 2.80e-6 (hr 2.91e-6) | 2.00e-6 (hr 2.12e-6) | 2.83e-6 (hr 6.76e-6) | 2.11e-6 (hr 9.48e-6) |
| gl10 h = Tp/12 | 3.63e-6 (hr 3.63e-6) | 3.92e-6 (hr 3.92e-6) | 1.28e-6 (hr 1.28e-6) | 4.20e-7 (hr 9.00e-7) | 2.57e-6 (hr 1.45e-5) | 2.85e-6 (hr 1.67e-5) |
| ms-k8 h = Tp/8 | 1.78 (hr 1.78) | 0.939 (hr 0.939) | 0.66 (hr 0.66) | 0.0432 (hr 0.0432) | 816 (hr 4110) | 271 (hr 1120) |
| ms-k8 h = Tp/12 | 0.105 (hr 0.105) | 0.0782 (hr 0.0782) | 0.0108 (hr 0.0111) | 3.54e-3 (hr 3.54e-3) | 62.9 (hr 313) | 4.38 (hr 15.8) |
| ms-k8 h = Tp/16 | 4.25e-3 (hr 4.25e-3) | 2.19e-3 (hr 2.19e-3) | 3.81e-3 (hr 3.92e-3) | 4.97e-4 (hr 4.97e-4) | 14.5 (hr 71.7) | 0.0567 (hr 0.0567) |
| ms-k8 h = Tp/24 | 2.20e-4 (hr 2.20e-4) | 1.20e-4 (hr 1.20e-4) | 4.23e-5 (hr 4.43e-5) | 1.30e-5 (hr 1.30e-5) | 0.144 (hr 0.71) | 6.75e-3 (hr 0.033) |
| ms-k8 h = Tp/32 | 6.65e-6 (hr 6.65e-6) | 1.08e-5 (hr 1.08e-5) | 1.42e-5 (hr 1.45e-5) | 3.37e-7 (hr 9.16e-7) | 0.0253 (hr 0.124) | 7.86e-4 (hr 3.59e-3) |
| ms-k8 h = Tp/48 | 1.91e-6 (hr 1.92e-6) | 2.18e-7 (hr 4.39e-7) | 7.13e-6 (hr 7.13e-6) | 2.19e-6 (hr 2.19e-6) | 3.21e-4 (hr 1.56e-3) | 2.57e-5 (hr 1.11e-4) |
| ms-k10 h = Tp/8 | 0.0144 (hr 0.0144) | 6.84e-3 (hr 6.84e-3) | 3.77e-3 (hr 4.67e-3) | 2.26e-4 (hr 2.26e-4) | 1210 (hr 6090) | 18.9 (hr 98.4) |
| ms-k10 h = Tp/12 | 4.99e-4 (hr 4.99e-4) | 3.55e-4 (hr 3.55e-4) | 4.21e-5 (hr 4.57e-5) | 1.34e-5 (hr 1.34e-5) | 3.19 (hr 16.9) | 0.836 (hr 3.44) |
| ms-k10 h = Tp/16 | 2.02e-5 (hr 2.02e-5) | 1.02e-5 (hr 1.02e-5) | 1.40e-5 (hr 1.51e-5) | 3.75e-6 (hr 3.75e-6) | 1.49 (hr 7.53) | 0.0271 (hr 0.103) |
| ms-k10 h = Tp/24 | 1.27e-5 (hr 1.27e-5) | 5.92e-6 (hr 5.92e-6) | 6.11e-7 (hr 8.96e-7) | 6.08e-6 (hr 6.27e-6) | 0.0125 (hr 0.0621) | 3.95e-5 (hr 3.95e-5) |
| ms-k10 h = Tp/32 | 4.11e-6 (hr 4.11e-6) | 2.35e-6 (hr 2.35e-6) | 2.72e-6 (hr 2.72e-6) | 7.48e-7 (hr 1.14e-6) | 1.73e-3 (hr 8.54e-3) | 2.04e-6 (hr 6.78e-6) |
| ms-k10 h = Tp/48 | 5.77e-6 (hr 5.77e-6) | 2.88e-6 (hr 3.07e-6) | 7.32e-6 (hr 7.32e-6) | 2.98e-6 (hr 2.98e-6) | 1.72e-5 (hr 8.55e-5) | 5.14e-6 (hr 2.55e-5) |
| ms-k12 h = Tp/8 | 7.84e-5 (hr 1.15e-4) | 3.12e-5 (hr 4.91e-5) | 4.71e-4 (hr 6.82e-4) | 1.17e-6 (hr 1.17e-6) | 35.3 (hr 230) | 17.3 (hr 68) |
| ms-k12 h = Tp/12 | 1.39e-5 (hr 1.39e-5) | 1.01e-5 (hr 1.01e-5) | 6.00e-6 (hr 6.00e-6) | 1.34e-6 (hr 1.34e-6) | 3.41 (hr 16.9) | 0.0721 (hr 0.333) |
| ms-k12 h = Tp/16 | 7.16e-6 (hr 7.16e-6) | 1.08e-6 (hr 1.70e-6) | 4.39e-6 (hr 4.39e-6) | 3.36e-7 (hr 5.71e-7) | 0.21 (hr 1.01) | 3.38e-3 (hr 0.014) |
| ms-k12 h = Tp/24 | 8.33e-6 (hr 8.33e-6) | 1.68e-6 (hr 1.77e-6) | 1.90e-7 (hr 6.37e-7) | 2.90e-6 (hr 3.09e-6) | 1.03e-3 (hr 5.16e-3) | 1.06e-5 (hr 3.91e-5) |
| ms-k12 h = Tp/32 | 2.83e-6 (hr 2.93e-6) | 7.85e-6 (hr 7.85e-6) | 1.37e-6 (hr 1.37e-6) | 3.80e-7 (hr 1.36e-6) | 1.17e-4 (hr 5.85e-4) | 2.41e-6 (hr 1.11e-5) |
| ms-k12 h = Tp/48 | 1.72e-6 (hr 2.20e-6) | 6.27e-6 (hr 6.27e-6) | 5.08e-7 (hr 1.52e-6) | 1.06e-6 (hr 1.32e-6) | 7.86e-6 (hr 3.96e-5) | 5.89e-7 (hr 7.74e-6) |

Each cell: |dr| at the end of the span against Kepler (m), and in brackets the largest hourly |dr| against Kepler. Level A's bound is 3e-3 m.

## What no integrator removes

A converged run of the same right-hand side (the collocation at Tp/32, checked against Tp/16) against the reference. On `station` B and C it is already 6.7 mm from the reference, 56 % and 54 % of the bound: the 0.52 mas between the two Earth-fixed frames that the gate of PF-16 found (S20 amendment 19 e). Every setting that meets all rows has this as its worst factor.

| Orbit | Level | Step (s) | |dr| end (m) | |dv| end (m/s) | Largest hourly |dr| | Bound | Share of the position bound | Check: step against twice the step (m) |
|---|---|---|---|---|---|---|---|---|
| station | A | 25 | 8.11e-6 | 9.11e-9 | 8.11e-6 | 3.00e-3, 3.00e-6 | 0 % | 3.33e-6 |
| station | B | 25 | 6.69e-3 | 7.54e-6 | 6.69e-3 | 0.012, 2.10e-5 | 56 % | 3.43e-6 |
| station | C | 25 | 6.67e-3 | 7.53e-6 | 6.67e-3 | 0.0123, 2.14e-5 | 54 % | 1.06e-6 |
| station | D | 25 | 6.17e-3 | 7.13e-6 | 6.17e-3 | 0.0724, 8.74e-5 | 9 % | 5.51e-6 |
| sun-synchronous | A | 25 | 1.09e-5 | 1.16e-8 | 1.09e-5 | 3.00e-3, 3.00e-6 | 0 % | 5.28e-6 |
| sun-synchronous | B | 25 | 1.40e-3 | 1.69e-6 | 1.47e-3 | 0.0631, 6.64e-5 | 2 % | 6.03e-7 |
| sun-synchronous | C | 25 | 1.43e-3 | 1.71e-6 | 1.48e-3 | 0.0636, 6.69e-5 | 2 % | 8.59e-6 |
| sun-synchronous | D | 25 | 2.47e-3 | 2.15e-6 | 2.47e-3 | 0.104, 1.06e-4 | 2 % | 2.38e-6 |
| gps | A | 200 | 5.40e-6 | 7.74e-10 | 5.40e-6 | 3.00e-3, 3.00e-6 | 0 % | 9.52e-6 |
| gps | B | 200 | 4.13e-4 | 6.18e-8 | 4.13e-4 | 4.74e-3, 3.24e-6 | 9 % | 2.93e-6 |
| gps | C | 200 | 4.15e-4 | 6.22e-8 | 4.15e-4 | 4.79e-3, 3.24e-6 | 9 % | 1.19e-5 |
| gps | D | 200 | 0.105 | 1.51e-5 | 0.109 | 5.13, 7.95e-4 | 2 % | 1.74e-6 |
| geostationary | A | 400 | 4.58e-6 | 3.47e-10 | 5.21e-6 | 3.00e-3, 3.00e-6 | 0 % | 4.47e-6 |
| geostationary | B | 400 | 6.91e-5 | 6.56e-10 | 6.91e-5 | 4.72e-3, 3.13e-6 | 1 % | 5.12e-6 |
| geostationary | C | 400 | 6.93e-5 | 6.84e-10 | 6.93e-5 | 4.88e-3, 3.14e-6 | 1 % | 5.20e-6 |
| geostationary | D | 400 | 1.17 | 8.54e-5 | 1.2 | 12.5, 9.51e-4 | 9 % | 4.37e-6 |
| transfer | A | 25 | 5.23e-6 | 7.32e-10 | 2.70e-5 | 3.00e-3, 3.00e-6 | 0 % | 2.76e-6 |
| transfer | B | 25 | 1.87e-3 | 8.29e-8 | 1.87e-3 | 0.0634, 9.93e-6 | 3 % | 1.25e-5 |
| transfer | C | 25 | 1.90e-3 | 8.77e-8 | 1.91e-3 | 0.0637, 9.97e-6 | 3 % | 1.57e-5 |
| transfer | D | 25 | 0.175 | 2.16e-5 | 0.657 | 3.83, 5.76e-4 | 5 % | 7.58e-6 |
| molniya | A | 30 | 3.41e-6 | 3.51e-10 | 1.91e-5 | 3.00e-3, 3.00e-6 | 0 % | 9.50e-6 |
| molniya | B | 30 | 9.68e-4 | 3.67e-8 | 9.73e-4 | 5.93e-3, 3.22e-6 | 16 % | 1.51e-5 |
| molniya | C | 30 | 9.86e-4 | 3.81e-8 | 9.91e-4 | 5.97e-3, 3.22e-6 | 17 % | 8.75e-6 |
| molniya | D | 30 | 0.128 | 7.36e-6 | 0.437 | 1.57, 2.04e-4 | 8 % | 5.34e-6 |

## The interpolated environment

|end with the environment interpolated - end with it evaluated at every stage|, same method and setting, largest over the settings that met their row with the full environment; and the largest change of the factor against the bound.

| Orbit | Level | Largest |dr| change (m) | Largest |dv| change (m/s) | Position bound (m) | Change / bound |
|---|---|---|---|---|---|
| station | B | 3.23e-5 | 3.52e-8 | 0.012 | 2.69e-3 |
| station | C | 3.61e-5 | 3.96e-8 | 0.0123 | 2.93e-3 |
| station | D | 3.43e-5 | 3.74e-8 | 0.0724 | 4.73e-4 |
| sun-synchronous | B | 1.95e-5 | 2.28e-8 | 0.0631 | 3.08e-4 |
| sun-synchronous | C | 1.47e-5 | 1.86e-8 | 0.0636 | 2.31e-4 |
| sun-synchronous | D | 1.75e-5 | 2.11e-8 | 0.104 | 1.68e-4 |
| gps | B | 1.29e-5 | 1.90e-9 | 4.74e-3 | 2.72e-3 |
| gps | C | 1.33e-5 | 1.97e-9 | 4.79e-3 | 2.77e-3 |
| gps | D | 1.65e-5 | 2.47e-9 | 5.13 | 3.22e-6 |
| geostationary | B | 1.06e-5 | 7.86e-10 | 4.72e-3 | 2.24e-3 |
| geostationary | C | 8.03e-6 | 5.84e-10 | 4.88e-3 | 1.65e-3 |
| geostationary | D | 2.26e-5 | 1.66e-9 | 12.5 | 1.81e-6 |
| transfer | B | 2.74e-5 | 3.50e-9 | 0.0634 | 4.33e-4 |
| transfer | C | 2.76e-5 | 3.52e-9 | 0.0637 | 4.33e-4 |
| transfer | D | 2.50e-5 | 3.21e-9 | 3.83 | 6.52e-6 |
| molniya | B | 2.40e-5 | 2.88e-9 | 5.93e-3 | 4.05e-3 |
| molniya | C | 2.08e-5 | 2.48e-9 | 5.97e-3 | 3.49e-3 |
| molniya | D | 2.92e-5 | 3.53e-9 | 1.57 | 1.86e-5 |

## What one evaluation costs

Median of nine batches of 4,000 calls, microseconds.

| Part | Median | Fastest | Slowest |
|---|---|---|---|
| The whole environment: frames, time, Sun, Moon | 31.0 | 23.9 | 42.6 |
| - `framesAt` (the IAU 2000B chain) with the Earth orientation | 14.6 | 14.5 | 14.9 |
| - `sunState` (it runs the Moon's series inside) | 7.9 | 7.7 | 8.9 |
| - `moonState` | 6.4 | 6.2 | 7.8 |
| The environment interpolated from hourly nodes | 0.73 | 0.59 | 1.09 |
| The field to degree and order 20 | 10.2 | 5.2 | 11.5 |
| The field's J2 term alone | 0.77 | 0.57 | 3.45 |
| A whole evaluation at level D | 35.7 | 28.7 | 48.3 |
| A whole evaluation at level D, environment interpolated | 9.7 | 7.4 | 13.0 |
| Today's app `acceleration()` with J2, J3, J4, Sun and Moon | 1.08 | 1.03 | 1.21 |

**The evaluation sets the cost, not the integrator.** One evaluation of the new force model costs about thirty times today's; most of that (31 of 36 microseconds) is the part that depends on time only, which the interpolation removes. What is left is mostly the field, and is about nine times today's whole evaluation.

## A long run

`station`, level D, 30 days; the year is 30 days multiplied, not run. The Earth-orientation ties of the fixture cover 72 hours, so these runs are timed only and not checked for accuracy.

| Setting | 30 days (s), median (fastest to slowest) | A year, extrapolated (s) |
|---|---|---|
| today's app as it is: its own force model, tolerance 1e-10 | 0.76 (0.70 to 1.19) | 9 |
| DOP853 1e-13, environment at every stage | 14.6 (14.3 to 15.6) | 178 |
| DOP853 1e-13, environment interpolated | 3.83 (3.59 to 4.10) | 47 |
| multistep k = 8, Tp/48 (18 s), environment at every stage | 7.68 (6.12 to 8.85) | 93 |
| multistep k = 8, Tp/48, environment interpolated | 2.91 (2.83 to 3.53) | 35 |
| collocation, Tp/6 (144 s), environment interpolated | 9.82 (9.45 to 10.5) | 120 |

So a run that meets the bounds costs about five times today's with the interpolated environment and about nineteen times without it.

## The seat's judgement (a judgement, not a finding)

DOP853 at 1e-13 with the interpolated environment; the multistep method kept in reserve for long runs of near-circular orbits, where it is the faster of the two on the one orbit timed (2.9 s against 3.8 s, a gap inside the scatter named above), and where a fixed step wastes nothing. On the eccentric orbits a fixed step spends its evaluations away from perigee, which is why the multistep method loses over the 24 rows.

## Not established

- The speed of any of this in a browser worker.
- A ranking of costs where the gap is under about two times.
- The accuracy of the 30-day runs.
- Levels E, F and G: radiation pressure with a shadow, and drag, where a step that crosses a shadow edge or a dense atmosphere may change which method is cheapest.
- Better forms of the candidates, not tried: a better first guess for the collocation's iteration, a multistep method of variable step, a regularised time variable for the eccentric orbits.
- What the mean-element method, which most of the app's callers use ([S20-WO §2b](../plan/S20-WO.md)), should be held to: this measurement is of the Cowell method only.

## Rows E and G, pre-checked the same day

The measurement above covered levels A to D. A second large-tier seat, read-only, added radiation pressure with the Earth's shadow and drag to the same force model and ran rows E and G with DOP853 at 1e-13 and the interpolated environment (`tests/fixtures/astro/evidence/wo-eg/`, `tables.txt` the full output). The orchestrating session ran `geostationary` E, `molniya` E and `station` G again (the same figures, timings aside).

| Row | Status in PF-16 | Factor (end and hourly position, end velocity) | Factor with hourly velocity too |
|---|---|---|---|
| `sun-synchronous` E | usable | 0.023 | 0.025 |
| `gps` E | usable | 0.023 | 0.023 |
| `geostationary` E | usable | 0.067 | 0.067 |
| `molniya` E | usable | 0.28 | **1.36** |
| `station` G | usable | 0.010 | 0.010 |
| `transfer` G | usable | 0.16 | 0.88 |
| `station` E | not usable as it stands | 0.004 with the shadow's edges located; 0.67 without (1.36 at 1e-12) | as left |
| `transfer` E | not usable as it stands | 0.15 located, 0.09 without (1.2 at 1e-12 and 1e-14) | 0.79 located |

**Level A's velocity against Kepler** (from the same measurement's results, DOP853 at 1e-13): 2.6e-9 to 3.4e-8 m/s at the end of the span, `molniya` the largest.

**Hourly velocity.** PF-16's bounds are set for the end of the span (its rule, `PF-16-trajectories.md`, first lines), and the measurement above held the end and every hour in position, not the hourly velocity. Counted, the hourly velocity misses on `molniya` E (2.80e-4 against 2.05e-4 m/s, factor 1.36, at hour 42 near perigee) and on `molniya` D the same way (1.38): the base's Sun and Moon near perigee, since with Orekit's own Sun and Moon the hourly velocity error is 3.0e-7 m/s. So **the table of rows A to D above holds for the end of the span and hourly position; it does not hold for hourly velocity on `molniya`.** W-O's tests hold what PF-16 bounds: the end of the span, in position and velocity; hourly positions where the plan says so.

**The shadow.** The lighting ratio has to be the ellipsoid of the reference, with the limb point on the Sun's side: against the eclipse times Orekit printed, the seat's shadow agrees within 0.08 s over the span on all three eclipsed orbits; a sphere is 160 s off in umbra time on `station`. Forcing the ratio to 1 puts `station` 6.9 m off.

**The shadow's edges must be located.** A step that crosses an edge carries the discontinuity in the force; the step control barely notices it (10 rejections over a day on `station`) and the results then change erratically with the tolerance. With the edge located on the dense output and the step cut to land on it (about 7 % more steps), every row's integration error is inside its allowance (worst 0.33 of it, `molniya` E) and `station` E comes to 5.5 mm. No usable row's bound needs it; `geostationary` E's allowance for the integration does (8.9 times over without it), and so do stable results on `station` and `transfer` E.

**Not established:** the flat circle-overlap formula and the Sun-side limb point are inferred from the timing match, not read from Orekit's source; the Sun is taken without light time; whether the reference itself located the edges (if Orekit's force adds eclipse detectors, as the seat recalls without a source, the remedy PF-16's report suggests is already in place); the 0.0117 m left in `station` E's radiation part.

**Found in this folder's own scripts, not changed:** `../wo-integrator/lib.mjs` names `verify_dop853.mjs` for the file `verify.mjs`; its `compare()` leaves out hourly velocity (the reason the table above did not show it); its `acceleration()` treats every level other than A to D as G.
