# PA-P: the re-record table, second edition, measured on `8fbfc50` (the source to sign, 2026-12-04)

**This edition supersedes the figures of [PA-P-rerecord.md](PA-P-rerecord.md)** (measured on `703d745`), whose sections on the misses, the words on the page and the predictions still describe each row; nothing has been re-recorded on either. Between the two the source gained four things, each written checks-first and reviewed independently ([PA-P-propagator.md](PA-P-propagator.md), Tasks 5 to 9): the zonals of degree 3 to 20 averaged, J2 at second order, drag's rates of the orbit plane and of the perigee, and the end of the run at the re-entry line. Section 6 is what goes to the owner.

A draft beside `docs/development/reports/PA-P-rerecord.md` (made on `703d745`), which is not edited. Nothing was re-recorded, committed or changed in the repository to make it. The measurement of `287c81f` (folder `measure-287c81f`) is kept beside it as information.

**Head:** `8fbfc50` (branch `claude/s20-pa-p-s1`; detached worktree). Since `287c81f` one source file changed, `src/astro/propagate/front.ts`: the mean method ends at the re-entry line (the last step is cut so that the perigee lands within 10 m under 120 km).

**The measurement:** the whole default suite once, `npx vitest run --reporter=json --outputFile=…/suite.json`, as both earlier times. The run did not break.

| | tests | passed | failed | to-do | files | files with a failure | failed suites |
|---|---|---|---|---|---|---|---|
| `703d745` | 11,175 | 11,156 | 18 | 1 | 396 | 12 | 24 of 1,429 |
| `287c81f` | 11,201 | 11,182 | 18 | 1 | 398 | 12 | 24 of 1,433 |
| `8fbfc50` | 11,206 | 11,188 | 18 | 0 | 398 | 12 | 24 of 1,433 |

- **The same 18 tests fail, in the same 12 files, as on both earlier heads. No test changes side against `287c81f`, and none against `703d745`.**
- Against `287c81f`: 6 tests more, all in `astro-propagate-nature` and all passing (P8 against PA-R's lifetimes, Z11, Z12 (a) and (b), Z12 (c), Z12 (d), Z12 (e)), and the to-do (P8) is gone, replaced by the P8 that runs. That file is now 21 passed (was 15 and 1 to-do), 394 s.
- Of the 18 failures, **7 have a different received value than at `287c81f`** (activity ×2, astro-propagate-mean ×2, case-worksheets ×2, reentry; each from a lifetime shorter by under a minute, below) and **11 the same message to the last digit** (ballistic ×3, d06-disposal ×2, design-lessons, eo-phy-6, lifetime-job, orbit-handoff, propagator, recheck; the eo-phy-6 message shows only `count` and `steps`, and its lifetime did move, row 19). The messages are in `fails-8fbfc50.txt`, `compare-287c81f.txt`, `compare-703d745.txt`.
- The files of the first table's section 3 ("must not move") all pass again.

**How each value was read.** By the same probes as on `287c81f`, copied unchanged into `probes/` (only the folder's path in `vitest.probe.config.ts` was changed), with the same commands. Each probe's read-out was differenced line by line against the `287c81f` read-out (`out/diff-287c81f.txt`, `out/diff-ballistic.txt`, `out/baldiff.txt`, `out/agencies-diff.txt`). Where the suite's JSON gives the figure, the probe gives the same digits (M01 13.744980011197683 %; M17 0.019287663580706216; ANDE FCal 0.2527513596736485; ANDE-2 Pollux 0.25601325516748275; CZ-5B Y2's window end JD 2459343.5812230846; the sheet's 9.700476324744523; the storm's 0.1471410914408917).

**What moved since `287c81f`, in one paragraph.** Every mean-method lifetime that comes down is shorter, by **7.5 to 58.1 s** on the sixteen cases and by 0.5 to 59.9 s on the 57 stages of the size arm that the mean method brings down; step counts and sample counts are the same on every row; no count pinned by a test changes. **Two things moved that are not a lifetime shorter by under a minute:** (1) the coefficient B fitted from two element sets (`ballisticFromSets`) moves on five of the seven spheres, by up to **3.3e-4 relative** (ANDE MAA; rows 18 and 23), and the Starshine fit takes **11 propagator calls where it took 13**; (2) CZ-5B Y2's window end, being 1.2 times the prediction, moves by 63.0 s, so its miss grows from 16.0 to **17.0 minutes** (row 24).

## 1. The table

Kinds: **re-record**; **reference rewritten** (the test's own reference lacks the new physics); **state corrected**; **miss to pin**; **passes and moves**; **other**. "Change" is `8fbfc50` over main, less 1. In the notes, "s" is the lifetime at `8fbfc50` less that at `287c81f`.

### 1.1 `tests/astro-propagate-mean.test.ts` (rows 1 to 18) and `tests/eo-phy-6/propagator.test.ts` (row 19)

| # | Test | Main | At 703d745 | At 287c81f | At 8fbfc50 (to sign) | Change main → 8fbfc50 | Kind | Note |
|---|---|---|---|---|---|---|---|---|
| 1 | M01, 250 km sun-synchronous | 9.421 d | 10.72 d | 10.7157 d | **10.7154 d** | +13.745 % | re-record | −30.0 s |
| 2 | M02, 400 km sun-synchronous | 265.7 d | 292.6 d | 292.8542 d | **292.8540 d** | +10.213 % | re-record | −15.0 s |
| 3 | M03, 550 km sun-synchronous | 3377 d | 3650 d | 3655.7514 d | **3655.7513 d** | +8.258 % | re-record | −9.4 s |
| 4 | M04, 700 km sun-synchronous, 100 y | 2.874e4 d | 3.047e4 d | 30,534.9065 d | **30,534.9061 d** | +6.255 % | re-record | −41.3 s |
| 5 | M05, 400 km 51.6°, low | 1563 d | 1542 d | 1542.4716 d | **1542.4715 d** | −1.303 % | re-record | −7.5 s |
| 6 | M06, the same, moderate | 271.2 d | 264.0 d | 264.3334 d | **264.3330 d** | −2.540 % | re-record | −37.5 s |
| 7 | M07, the same, high | 86.35 d | 84.48 d | 84.6565 d | **84.6561 d** | −1.961 % | re-record | −30.0 s |
| 8 | M09, THEOS-2 design, field beyond J2 on | 6593 d | 7057 d | 7110.7507 d | **7110.7504 d** | +7.853 % | re-record | −26.3 s |
| 9 | M10, NAPA-2 design, high, field beyond J2 on | 586.2 d | 619.2 d | 619.6905 d | **619.6898 d** | +5.704 % | re-record | −58.1 s, the largest of the sixteen |
| 10 | M11, lifetime dialog, 420 km 51.6°, hand-off | 1272 d | 998.2 d | 996.7101 d | **996.7095 d** | −21.653 % | re-record | −45.0 s |
| 11 | M12, Soyuz-2-1v Blok-I | 51.55 d | 56.67 d | 56.6385 d | **56.6378 d** | +9.878 % | re-record | −56.3 s |
| 12 | M13, CZ-2C Y61 stage 2 | 25.21 d | 21.15 d | 21.1522 d | **21.1518 d** | −16.089 % | re-record | −33.8 s |
| 13 | M14, CZ-5B Y1 | 6.126 d | 5.234 d | 5.24346 d | **5.24285 d** | −14.413 % | re-record | −52.5 s (−0.012 %, the largest share of a lifetime among the sixteen) |
| 14 | M15, NAPA-2 element set | 1951 d | 2146 d | 2138.4377 d | **2138.4372 d** | +9.596 % | re-record | −37.5 s |
| 15 | M16, Starshine, all forces | 238.4 d | 232.1 d | 232.4683 d | **232.4679 d** | −2.472 % | re-record | −33.8 s |
| 16 | M18, V-V2b, 800 km lowered, 55°, osculating | 5361 d | 4722 d | 4715.1407 d | **4715.1404 d** | −12.043 % | re-record | −26.3 s |
| 17 | M08, stays up (800 km, 51.6°, 25 y): end state against main's | bounds 0.05 m and 0.05° | a −12.28 m; node 0.1284°; e 7.096e-6; perigee height 791,949 m | a −12.06 m; node 27.19°; e 5.412e-6; perigee height 791,962 m; argp 1.401 rad; steps 1827; up | **the same to every digit**: a −12.058625 m; node 27.194155°; e 5.412e-6 (main 7.568e-6); perigee height 791,961.54 m (main 791,958.14); steps 1827; still up | n/a | re-record | did not move (it stays up) |
| 18 | M17, the ballistic fit to the Starshine pair: B | 0.009366074979 m²/kg | 0.009185233 (−1.931 %); 11 calls against 62 | 0.009185433165 (1.92868e-2 against 1e-4); 13 calls | **0.009185425276** (1.92877e-2 against 1e-4); **11 calls** of the propagator | −1.929 % | re-record | **not a lifetime: B moves −8.6e-7 relative and the root search takes 11 calls, not 13.** The search stops where the time to fall is within 1e-4 (in the logarithm) of the sets' (`ballistic.ts`, line 106) |
| 19 | EO-PHY-6 (a), `mean-leo300-drag-2y` | lifetime 30.33 d; steps 542; 26 samples; last a 6,499,511 m | 29.41 d; 543; 26; 6,500,065 m | 29.44528 d (2,544,072.27 s); 547; 26; last a 6,499,844 m | **29.44465 d** (2,544,017.90 s); steps **547**; 26; last a **6,500,379 m** (+867 m from main) | −2.911 % | re-record | −54.4 s; the last sample is 535 m higher in a (it is at the line); the other 11 tests of the file pass |

### 1.2 `tests/ballistic.test.ts`

| # | Test | Main | At 703d745 | At 287c81f | At 8fbfc50 (to sign) | Change | Kind | Note |
|---|---|---|---|---|---|---|---|---|
| 20 | size arm inside the ±20 % window | 33 of 66; near-circular 29 of 58; transfer 4 of 8; within 25 % 5 of 8; H3 F4 up | 31 of 66; 27 of 58; 4 of 8; 5 of 8; H3 F4 the only one up | the same as 703d745 | **31 of 66; 27 of 58; 4 of 8; 5 of 8; H3 F4 the only one up**; 66 stages; 4 whose mass differs | −2 of 33 | re-record and miss to pin (a falling count) | **no count changed.** The same 12 stages are on another side than on main, none other. Stage by stage against `287c81f`: 57 predictions shorter by 0.5 to 59.9 s (CZ-2C Y67 stage 2 the most), the 7 transfer-orbit stages that come down the same to the last digit, 2 up within 400 days as on every head (H3 F4 stage 2, and Electron 43 stage 2, near-circular) |
| 21 | the screen | 61; 32 inside; 55 and 28; 4; fitted 12, 12, 6 | 61; 30; 55 and 26; 4; 12, 12, 6 | the same | the same five caught; 61; **30**; 55 and **26**; 4; 12, 12, 6 | −2 of 32 | re-record and miss to pin | no count changed |
| 22 | the estimated-mass split | [43, 26]; [23, 7] | [43, 25]; [23, 6] | the same | **[43, 25]; [23, 6]** | −1, −1 | re-record and miss to pin | no count changed |
| 23 | passes and moves: (a) B of the seven spheres against the known C_D A/m; (b) Starshine 2; (c) NAPA-2 box; (d) NAPA-2 fitted; (e) fit arm | (a) −8.25, +1.63, −15.03, −22.95, −23.52, −26.29, −19.80 %; (b) −0.048 d; (c) +8.05 % (1951 d); (d) −27.85 %; (e) 14, 13, 7 | (a) −10.02, −0.45, −12.21, −24.77, −25.35, −28.43, −21.96 %; (b) −0.049 d; (c) +18.86 %; (d) −28.89 %; (e) 14, 13, 7 | (a) −10.015, −0.412, −12.186, −24.758, −25.328, −28.437, −21.969 %; (b) −0.04978 d; (c) +18.4138 % (2138.4365 d); (d) −28.9876 % (1282.4141 d); (e) 14, 13, 7 | (a) −10.015, **−0.421**, −12.186, **−24.733**, **−25.323**, **−28.446**, −21.969 %; (b) −0.04985 d; (c) **+18.4138 %** (2138.4361 d against 1806 d); (d) **−28.9876 %** (B 0.02142, the same; 1282.4137 d); (e) 14, 13, 7 (the same stages inside; the 14 coefficients from the decay rate the same to the last digit; 11 predictions shorter by 3.8 to 52.5 s, 2 the same, 1 up) | (c) +9.60 % in days | passes and moves | all still pass. **(a) is not a lifetime: the fitted B moves on five spheres**, relative to `287c81f`: Starshine −8.6e-7, Starshine 2 −8.8e-5, ANDE MAA **+3.3e-4**, ANDE FCal +7.3e-5, ANDE-2 Pollux −1.25e-4; Starshine 3 and Castor the same to 1e-15. Pollux's B is 1.55 points under 30 % (was 1.56). (b) −5.6 s; (c) −37.5 s, 6.59 points under 25 %; (d) −33.8 s, 1.01 points inside the −30 % end |

### 1.3 `tests/reentry.test.ts` and `tests/case-worksheets.test.ts`

| # | Test | Main | At 703d745 | At 287c81f | At 8fbfc50 (to sign) | Change | Kind | Note |
|---|---|---|---|---|---|---|---|---|
| 24 | CZ-5B Y2 inside its window | predicted 9.318 d; window 7.454 to 11.18; actual 9.712: inside (−4.06 %) | 8.068 d; 6.454 to 9.681; outside by 0.031 d (44.6 min) | predicted 8.08434 d; window 6.46747 to 9.70121 d; outside by 0.01110 d (16.0 min); actual over predicted 1.20137; error −16.762 % | predicted **8.08373 d**; window **6.46698 to 9.70048 d**; actual 9.71231 d: **outside by 0.01183 d (17.0 minutes)**; actual over predicted **1.20146**; error **−16.768 %** | −13.25 % (prediction) | miss to pin | **still a miss.** The prediction is −52.5 s; **the window's end, 1.2 times the prediction, moves −63.0 s, so the miss is 63 s larger than at `287c81f`** (16.0 → 17.0 min). A prediction 0.12 % longer would keep it inside (was 0.11 %) |
| 25 | the other three stages; measured Sun against moderate (pass) | Y1 6.126 d (+1.1 %); Y3 7.099 d (+16.6 %); Y4 4.138 d (+6.8 %); 7.16 % against 16.64 % | Y1 5.234 d; Y3 6.294 d; Y4 3.673 d; 9.78 % against 25.02 % | Y1 5.24346 d (−13.425 %); Y3 6.30655 d (+3.601 %); Y4 3.67279 d (−5.207 %); 9.749 % against 24.970 % | Y1 **5.24286 d**, window 4.19428 to 6.29143, inside (−13.435 %); Y3 **6.30638 d**, 5.04510 to 7.56766, inside (+3.598 %); Y4 **3.67216 d**, 2.93773 to 4.40659, inside (−5.223 %); mean absolute error **9.756 %** against **24.974 %** | Y1 −14.41 %, Y3 −11.16 %, Y4 −11.26 % | passes and moves | Y1 −52.5 s, Y3 −15.0 s, Y4 −54.4 s; all three stay inside |
| 26 | the storm: `CZ5B_STORM_DAYS` against a new run | quiet 9.273 d; storm 6.986 d (difference 2.288) | quiet 8.049 d; storm 6.133 d (1.916) | quiet 8.065597 d; storm 6.140335 d (1.925262); the stored quiet 14.705 % above | quiet **8.065293 d**; storm **6.140249 d** (difference **1.925045 d**); the stored quiet is **14.714 %** above the new prediction (line 73) | quiet −13.03 %; storm −12.10 % | re-record | quiet −26.3 s, storm −7.5 s. With the two constants re-recorded from the test's own runs: quiet over the new `left` is 0.228 % off (bound 5 %), storm below quiet |
| 27 | the sheet's figures (`cz5bNumbers`) and the first test | left 9.318 d; error −4.06 %; window 7.454 and 11.18; broadside 7.895 d; storm answer 2.288 d | left 8.068; error −16.93 %; 6.454 and 9.681; broadside 6.836; 1.916 | left 8.08434 d; actual 1.20137 of left; error −16.762 %; 6.46747 and 9.70121 d; broadside 6.85017 d; storm answer 1.92526 d | area 134.3 m², B 0.01368 m²/kg (unchanged); left **8.08373 d**; actual 9.71231 d (**1.20146** of left); error **−16.768 %**; window ends **6.46698 and 9.70048 d**; broadside **6.84965 d**; storm answer **1.92504 d** | left −13.25 % | other (computed live; fails only on row 24's miss) | left −52.5 s; line 54 fails (9.71231 against 9.70048), lines 51 to 53 pass. To the digits the first table quotes for the page, one figure differs from `287c81f`: broadside, 6.8502 → 6.8497 d, reads 6.8 at one decimal where it read 6.9 |

### 1.4 `tests/activity.test.ts`: the seven spheres

| # | Test | Main | At 703d745 | At 287c81f | At 8fbfc50 (to sign) | Change | Kind | Note |
|---|---|---|---|---|---|---|---|---|
| 28 | ANDE FCal within 25 % | 399.2 d of 519.5 d, −23.17 % | 388.4 d, −25.24 % | 388.20893 d, −25.27507 % | **388.20858 d, −25.27514 % (0.28 points beyond)** | −2.75 % (days) | miss to pin | −30.0 s; still a miss |
| 29 | ANDE-2 Pollux within 25 % | 186.4 d of 241.4 d, −22.79 % | 179.4 d, −25.66 % | 179.60089 d, −25.60128 % | **179.60079 d, −25.60133 % (0.60 points beyond)** | −3.65 % (days) | miss to pin | −9.4 s; still a miss |
| 30 | the other five (pass) | Starshine 238.4 d −7.67 %; Starshine 2 132.8 d +1.52 %; Starshine 3 385.7 d −19.35 %; ANDE MAA 286.9 d −21.96 %; Castor 300.1 d −21.74 % | 232.1 d −10.08 %; 129.8 d −0.79 %; 399.1 d −16.55 %; 277.9 d −24.39 %; 289.7 d −24.44 % | 232.4683 d −9.951 %; 129.6154 d −0.936 %; 400.4686 d −16.257 %; 277.8109 d −24.422 %; 288.9835 d −24.627 % | Starshine **232.4679 d −9.952 %**; Starshine 2 **129.6152 d −0.936 %**; Starshine 3 **400.4681 d −16.257 %**; ANDE MAA **277.8103 d −24.422 %**; ANDE-2 Castor **288.9831 d −24.627 %** | −2.47, −2.40, +3.83, −3.17, −3.70 % (days) | passes and moves | −33.8, −15.0, −43.1, −45.0, −35.6 s. ANDE MAA 0.58 points inside the bound, Castor 0.37. All seven early, 0.9 to 25.6 % |
| 31 | mean absolute log ratio, measured against fixed moderate | 0.1893; 0.8956 | 0.2061; 0.9067 | 0.205921; 0.907268 | **0.205922; 0.907269** (three times measured is 0.6178) | +8.8 %; +1.3 % | passes and moves | passes (bounds 0.25 and three times) |

### 1.5 `tests/d06-disposal.test.ts`, the callers with the table, the hand-off, the plane

| # | Test | Main | At 703d745 | At 287c81f | At 8fbfc50 (to sign) | Change | Kind | Note |
|---|---|---|---|---|---|---|---|---|
| 32 | drag make-up round an equatorial circle (bound 1e-4) | 13.05 m/s a year; +1.9e-8 | 15.14; +0.1605; against the reference moved by `radiusShortPeriod` −6.7e-8 | the same | **the same to every digit**: 15.14011 against 13.04621, +0.1604990086869016; against the moved reference −6.68e-8 (with the table's orientation +1.87e-8); mean shift −9.605 km | +16.05 % | reference rewritten | did not move |
| 33 | drag make-up on four eccentric orbits (bound 1 %) | −0.438, −0.491, −0.473, −0.540 % | +15.79, +16.02, +12.40, +7.39 %; against the moved reference −0.438, −0.483, −0.461, −0.533 % | the same | **the same to every digit**: 31.94 / 58.91 / 52.96 / 5.869 m/s a year; +15.791, +16.017, +12.401, +7.385 %; against the moved reference −0.438, −0.483, −0.461, −0.533 % | +15.8 to +7.4 % | reference rewritten | did not move |
| 34 | design-lessons, the literal request (line 139) | no `state` | carries `state: 'mean'` | the same | **the same**: `options` keys `method, state, duration, forces, spacecraft, samples, tolerance`; `r0`, `v0`, `jd0` the hand-off's | n/a | reference rewritten | did not move |
| 35 | the same test, line 148: `sat.lifetime` `toBe` a direct call with no table | equal (no figure in the first table) | 7.245443528 yr; without `eop` 7.245452540 (1.24e-6 relative); with `tableEop` equal | 7.285010390 yr; without `eop` 7.285028494 yr (1.81e-5 yr, 2.485e-6 relative); with `tableEop` equal | **7.285009202 yr**; without `eop` 7.285027305 yr: **differ by 1.81e-5 yr (0.0066 d; 2.485e-6 relative)**; with `eop: tableEop` **equal exactly** (`Object.is`); `lifetimeCapped` undefined | +0.546 % from 703d745 | reference rewritten | −37.5 s in both calls |
| 36 | lifetime-job, inline (line 94) | equal | last sample's a by 5.8e-4 m, perigee height by 9.4e-4 m; with `tableEop` equal | a by 5.8e-4 m, perigee height by 5.3e-4 m; with `tableEop` equal | **the same to every digit**: a by 5.77e-4 m, perigee height by 5.33e-4 m (lifetime null, 75 samples, 74 steps in both); with `eop: tableEop` serialised equal; progress 73 calls, rising | n/a | reference rewritten | did not move (the run stays up) |
| 37 | orbit-handoff, the first sample's perigee height (bound 500 m) | within the bound | 594,106 m against 597,264 m: 3,158 m apart | the same | **the same to every digit**: 594,105.52 against 597,263.89 m, 3,158.37 m; `meanFromOsc(h.r, h.v)` perigee 594,105.52 m (difference 0); last sample at 2,592,000 s | n/a | reference rewritten | did not move |
| 38 | propagator.test.ts, "turns the plane at J2's secular rate" (bound 5e-4) | 0.9999993 | `'osculating'` 1.003432 (fails); `'mean'` 0.9999993 (passes) | `'osculating'` 1.0042121; `'mean'` 1.0007745 (fails, 2.7e-4 over) | **the same to every digit**: with `'osculating'` (the file as it is) **1.0042121380836815**; with `'mean'` **1.0007744771181295** (7.745e-4 off: **fails, 2.7e-4 over the bound**) | +0.0775 % (`'mean'`) | **state corrected, and reference rewritten** | did not move since `287c81f`; the kind is as found there: correcting `state` does not make it pass, and the test's first-order node rate lacks J2's second-order node rate (package report, "For the re-record table"). Second assertion: 0.162°, 0.017°, 0.0017° for the three pairings, all under 0.5° |

### 1.6 `tests/recheck.test.ts`, `tests/d06-satellite-area.test.ts`, the heavy file

| # | Test | Main | At 703d745 | At 287c81f | At 8fbfc50 (to sign) | Change | Kind | Note |
|---|---|---|---|---|---|---|---|---|
| 39 | `class-theos`, `life`, `sat.lifetime` (0.1 % relative) | re-checked 18.05 yr; match | 19.32 yr (+7.04 %); differs | 19.46815884 yr (+7.8527 %); differs | **19.46815807 yr** (recorded 18.05071, expected.json 18.05070); tolerance 0.01947; **differs** | +7.853 % | re-record | −24.4 s; misses its 0.1 % by 79 times |
| 40 | `class-theos`, `dv`, `sat.dvMargin` (1e-9 relative) | 31.89 m/s; differs | 33.22 m/s (+4.168 %); differs | 33.22323373469561; differs | **33.22323373469561 m/s**, the same to every digit (expected.json 31.89396664); differs | +4.168 % | re-record | did not move since 703d745 |
| 41 | every other `sat.*` entry and every flight record | as expected.json | identical | identical | **identical**: every other criterion equal to expected.json in recorded and re-checked value and status; statuses `borderline, match, match, borderline, match, differs`; counts `{match 3, borderline 2, differs 1, cannotRefly 0}`; `flownTo` equal | none | other (does not move) | did not move |
| 42 | d06-satellite-area, NAPA-2 as a 6U design within 25 % (passes) | +8.05 % (1951 d against 1806 d) | +18.86 % (2146 d) | +18.41384 % (2138.4365 d) | **+18.41381 %** (2138.4361 d); the same re-entry as the box run (difference 0) | +9.60 % (days) | passes and moves | −37.5 s; 6.59 points inside the bound |
| 43 | `tests/heavy/reentry-agencies.test.ts` | 81 / 85 / 79 of 100; no B 7 / 8 / 8; the 5-day criterion recorded as missed | 81 / 85 / 80; the 5-day criterion met | 80 / 85 / 79; no B 7 / 8 / 8; median error +1.8, −0.5, +0.5 %; median absolute error 7.2, 6.1, 8.1 % | **80 / 85 / 79** of 100; no B **7 / 8 / 8**; 92 predicted at each lead; median error **+1.8 %, −0.5 %, +0.5 %**; interquartile −5.2 to +9.6 %, −5.7 to +7.3 %, −7.1 to +8.4 %; median absolute error **7.3 %, 6.1 %, 8.1 %**; criteria: 30 days met (80.0 % against 70 %), 10 days met (85.0 %), 5 days missed (79.0 %), as recorded. One assertion fails: the 30-day count, 80 against the recorded 81 (line 69). Run once, this file alone, 1,605 s, 103 of 104 passed | 30 d −1; 10 d 0; 5 d 0 | re-record (a count that falls) | **the three counts are those of `287c81f`; no object changes side.** As there: the 30-day count is 80 against the recorded 81 (Kosmos-2106 SS 14, 21306, +25.3 %, outside) and the 5-day count is the recorded 79 (Delta 188 stage 3, 20304, +25.7 %, outside). Printed to 0.1 point, 8 objects' errors differ from `287c81f` by 0.1 point (2 at 30 d, 2 at 10 d, 4 at 5 d), and the 30-day median absolute error reads 7.3 % (was 7.2 %). **This time all three tables and medians are from the run itself** (`--disableConsoleIntercept`; `agencies.out`), no probe |

### 1.7 New rows

**No test fails at `8fbfc50` that is not among the 43** (the suite: the same 18 failing tests as at `287c81f` and at `703d745`). The two rows whose kind changed at `287c81f` stand as found there:

| # | Test | Old value | New value | Kind | What its reference would need |
|---|---|---|---|---|---|
| 38 (again) | `tests/propagator.test.ts`, "turns the plane at J2's secular rate", with its `state` corrected to `'mean'` as row 38 planned | 0.9999993 (main, and `703d745` with `'mean'`) | **1.0007745** (bound 5e-4 about 1: 2.7e-4 over), the same digits as at `287c81f`; with the file's present `'osculating'` 1.0042121 | a test whose own reference lacks the new physics | J2's second-order secular node rate added to the first-order −(3/2) n J2 (R/a)² cos i (Brouwer 1959, the γ2² part of eq. (41), as `j2SecondRates` has it), or the change of a fixed-axis track as Z10 (a) measures it |
| 43 (again) | the heavy file's 30-day count | 81 (main and `703d745`) | **80**, as at `287c81f` | a value to re-record, and a count that falls | n/a |

Not rows of a test, and new in this measurement: the fitted B of five spheres moves by up to 3.3e-4 relative and the Starshine fit takes 11 calls (rows 18 and 23).

## 2. The sixteen mean lifetimes on four heads

| Case | Main | 703d745 | 287c81f | 8fbfc50 | main → 703d745 | 703d745 → 287c81f | 287c81f → 8fbfc50 | main → 8fbfc50 | steps at 8fbfc50 (287c81f; main) |
|---|---|---|---|---|---|---|---|---|---|
| M01 | 9.421 d | 10.72 d | 10.7157 d | **10.7154 d** | +13.74 % | +0.01 % | −30.0 s (−0.0032 %) | **+13.745 %** | 529 (529; 486) |
| M02 | 265.7 d | 292.6 d | 292.8542 d | **292.8540 d** | +10.13 % | +0.08 % | −15.0 s (−0.0001 %) | **+10.213 %** | 734 (734; 656) |
| M03 | 3377 d | 3650 d | 3655.7514 d | **3655.7513 d** | +8.09 % | +0.16 % | −9.4 s | **+8.258 %** | 1351 (1351; 1280) |
| M04 | 28,737 d | 30,470 d | 30,534.9065 d | **30,534.9061 d** | +6.01 % | +0.23 % | −41.3 s | **+6.255 %** | 6739 (6739; 6359) |
| M05 | 1563 d | 1542 d | 1542.4716 d | **1542.4715 d** | −1.32 % | +0.02 % | −7.5 s | **−1.303 %** | 861 (861; 880) |
| M06 | 271.2 d | 264.0 d | 264.3334 d | **264.3330 d** | −2.67 % | +0.13 % | −37.5 s (−0.0002 %) | **−2.540 %** | 655 (655; 648) |
| M07 | 86.35 d | 84.48 d | 84.6565 d | **84.6561 d** | −2.16 % | +0.20 % | −30.0 s (−0.0004 %) | **−1.961 %** | 657 (657; 627) |
| M09 | 6593 d | 7057 d | 7110.7507 d | **7110.7504 d** | +7.04 % | +0.76 % | −26.3 s | **+7.853 %** | 2064 (2064; 1899) |
| M10 | 586.2 d | 619.2 d | 619.6905 d | **619.6898 d** | +5.61 % | +0.09 % | **−58.1 s** (−0.0001 %) | **+5.704 %** | 824 (824; 745) |
| M11 | 1272 d | 998.2 d | 996.7101 d | **996.7095 d** | −21.54 % | −0.14 % | −45.0 s (−0.0001 %) | **−21.653 %** | 833 (833; 855) |
| M12 | 51.55 d | 56.67 d | 56.6385 d | **56.6378 d** | +9.94 % | −0.06 % | −56.3 s (−0.0011 %) | **+9.878 %** | 635 (635; 570) |
| M13 | 25.21 d | 21.15 d | 21.1522 d | **21.1518 d** | −16.08 % | −0.01 % | −33.8 s (−0.0018 %) | **−16.089 %** | 876 (876; 951) |
| M14 | 6.126 d | 5.234 d | 5.24346 d | **5.24285 d** | −14.55 % | +0.17 % | −52.5 s (**−0.0116 %**) | **−14.413 %** | 1000 (1000; 1055) |
| M15 | 1951 d | 2146 d | 2138.4377 d | **2138.4372 d** | +10.01 % | −0.38 % | −37.5 s | **+9.596 %** | 1067 (1067; 973) |
| M16 | 238.4 d | 232.1 d | 232.4683 d | **232.4679 d** | −2.61 % | +0.14 % | −33.8 s (−0.0002 %) | **−2.472 %** | 693 (693; 659) |
| M18 | 5361 d | 4722 d | 4715.1407 d | **4715.1404 d** | −11.91 % | −0.15 % | −26.3 s | **−12.043 %** | 1542 (1542; 1664) |

All sixteen are shorter than at `287c81f`, by 7.5 to 58.1 s, inside the 0.5 to 60 s expected; the step counts are unchanged. The first table's predictions were for the terms up to `703d745` and are not judged again here. "703d745 → 287c81f" is from the first table's per cent, good to about 0.01 point.

## 3. Time and size

**Time** (the first measurement's probe, the scratchpad's `zz-pa-p-time.test.ts`, copied with the same calls and arguments: one warm-up call, then three timed; ms; "middle (least)"). Taken twice on `8fbfc50`, before the suite was started, **on a quiet machine: `nproc` 4; load average (1, 5, 15 min) 0.12, 0.92, 1.17 before the first run, 0.47 between, 0.68 after the second; nothing else running.** The `287c81f` figures were taken with two other processes each holding a core; the `703d745` and main figures are of 2026-12-02 and the container has restarted since.

| Call | Main | 703d745 | 287c81f, first | 287c81f, second | 8fbfc50, first | 8fbfc50, second | 8fbfc50 over main (middle) | least of three, 287c81f → 8fbfc50 |
|---|---|---|---|---|---|---|---|---|
| `lifetimeAt` 400 km | 184 (180) | 434 (402) | 450 (446) | 436 (429) | **469 (459)** | **464 (463)** | 2.5 times | 429 → 459: +7 % |
| `lifetimeAt` 600 km | 558 (505) | 1,022 (1,008) | 1,190 (1,189) | 1,232 (1,227) | **1,322 (1,277)** | **1,402 (1,266)** | 2.4 to 2.5 times | 1,189 → 1,266: +6 % |
| `predictReentry`, CZ-5B Y2 | 245 (241) | 447 (425) | 517 (514) | 519 (513) | **556 (527)** | **615 (613)** | 2.3 to 2.5 times | 513 → 527: +3 % |
| `ballisticFromSets`, Starshine | 11,443 (10,608) | 3,465 (3,243) | 4,668 (4,471) | 4,581 (4,481) | **4,153 (4,083)** | **4,059 (4,015)** | 2.8 times faster | 4,471 → 4,015: −10 % (11 calls, was 13) |

Against `703d745`, least of three: +14 %, +26 %, +24 %, +24 %. The package report's own paired timing of the repair on one 400 km case is 312.6 ms before and 312.0 ms after; no paired timing was made here, so how much of the differences between heads is the machine on the day is not known.

**Size** (`npx vite build` once, then the repository's `node scripts/bundle-budget.mjs`; kB of 1000 bytes; ceilings from `budgets.json`, unchanged):

| Group | 703d745 | 287c81f | 8fbfc50 | Ceiling | Over or under |
|---|---|---|---|---|---|
| `other chunks` | 2,359.4 | 2,361.9 | **2,362.5** | 2,279.0 | **+83.5** |
| `precache code` | 11,303.8 | 11,306.0 | **11,306.6** | 11,223.0 | **+83.6** |
| `precache` | 12,422.6 | 12,424.8 | **12,425.4** | 12,622.0 | −196.6, inside |

`index-*.js` 2,116.5 (ceiling 2,151.5); `precache data/` 1,118.8 (unchanged); 101 files precached. The repair adds 0.6 kB.

## 4. What changed for the owner's nine answers (the first table's section 5)

Facts on `8fbfc50`, each against the first table's item and against `287c81f`.

1. **The rows.** Against `287c81f`: 30 rows have a different value (rows 1 to 16, 18, 19, 23 to 31, 35, 39, 42), every lifetime among them shorter by 7.5 to 58.1 s; 13 are the same in every figure a test pins (17, 20, 21, 22, 32, 33, 34, 36, 37, 38, 40, 41, 43). No count pinned by a test changes and no kind changes. Against the first table, as found at `287c81f`: row 38 is "state corrected" and also a test whose reference lacks the new physics (with `'mean'` it reads 1.0007745 against a bound of 5e-4), so 6 such rows are 7; row 43's 5-day count is the recorded 79 and its 30-day count is 80 against the recorded 81; row 17's end node is 27.19° from main's. No test outside the 43 fails.
2. **Misses pinned by name.** CZ-5B Y2: still outside its window, by **0.01183 d (17.0 minutes)**; 16.0 minutes at `287c81f`, 44.6 at `703d745`; actual over predicted 1.2015. ANDE FCal: **25.28 %** (25.28 at `287c81f`, 25.24 at `703d745`). ANDE-2 Pollux: **25.60 %** (25.60; 25.66). The size arm's counts: **31 of 66; 27 of 58; 30 of 61 and 26 of 55 screened; [43, 25] and [23, 6]**, the same on all three heads, the same 12 stages changing side. Row 43: **80 / 85 / 79**, as at `287c81f` (81 / 85 / 80 at `703d745`; 81 / 85 / 79 recorded). All seven spheres early, 0.9 to 25.6 %; ANDE-2 Castor passes by 0.37 point, ANDE MAA by 0.58.
3. **Size.** `other chunks` 2,362.5 kB and `precache code` 11,306.6 kB: 2.5 kB and 2.6 kB above the ceilings proposed in item 3 (2,360 and 11,304). `precache` 12,425.4 kB, inside its 12,622.
4. **Time.** On a quiet machine the mean method takes 2.3 to 2.5 times as long as the first table's main figures (the lifetime search at 400 km 184 → 464 to 469 ms and at 600 km 558 → 1,322 to 1,402 ms; the re-entry prediction 245 → 556 to 615 ms; the first table said 1.8 to 2.4 times). The ballistic fit is 2.8 times faster than main (11.4 → 4.1 to 4.2 s; the first table said 3.4 times), with 11 propagator calls.
5. **Words on the page.** The figures item 5 and §1.10 quote as "now" read, on `8fbfc50`: the sheet's prediction 8.08 d (8.07 in the first table), quiet 8.07 d (8.05), storm 6.14 d (6.13), window ends 6.47 and 9.70 d (6.45 and 9.68), error −16.8 % (−16.9), broadside 6.8 d (6.8 in the first table; 6.8497, where `287c81f` gave 6.8502 and read 6.9), storm answer 1.93 d (1.92); the stage is outside its window by 17 minutes (45); NAPA-2's box run +18.4 % (+18.9); the spheres 0.9 to 25.6 % early (1 to 26); 31 of 66 stands; the prediction is still about eight days.
6. **The known limit.** As at `287c81f`: the test that pinned it by name is not in `tests/astro-propagate-nature.test.ts`; "Z1 … near the critical inclination with e = 0.05 … within 3 %" and "Z8 … at e = 0.1 and 0.2 … within 3 %" pass. New at `8fbfc50`: Z12 (a) to (e) (the method under very strong drag and the end of the run at the line) and P8 (against PA-R's lifetimes) pass; the package report names a limit for lives under about a day.
7. **The re-check rows.** `sat.lifetime`: **+7.853 %** against the stored value (19.468158 yr against 18.050701; 24.4 s shorter than at `287c81f`), status `differs`, 79 times its 0.1 %. `sat.dvMargin`: **+4.168 %, 33.22323373 m/s, the same digits as at `287c81f` and `703d745`**, status `differs`. The counts `{match 3, borderline 2, differs 1, cannotRefly 0}` and everything else in `expected.json` unchanged. With and without the table the NAPA-2 design's lifetime differs by 2.485e-6 relative.
8. **Runs.** Row 43 was run once here on `8fbfc50`: 80 / 85 / 79 inside, no B 7 / 8 / 8, one failing assertion (the 30-day count against the recorded 81). The rest of the heavy suite and the fleet suite were not run.
9. **Not published.** Not touched by this measurement.

## 5. Not read the same way, and how this was run

- **Row 43** was run with `--disableConsoleIntercept` added, so the three tables and medians are the run's own print-out; at `287c81f` the 10- and 5-day tables came from a probe. The counts agree between the two ways (85 and 79 on both heads).
- Row 18: the call count is read by wrapping `propagate` (`probes/calls.probe.test.ts`), as at `287c81f`; how the first table counted its "11 calls against 62" is not recorded.
- Row 35: the first table gives no figure for main ("equal"), so no change from main is given.
- Rows 2 to 16, "703d745 → 287c81f": from the first table's per cent to 0.01 point, not from stored digits of `703d745`.
- The cause of the fitted B's moves (rows 18 and 23) was not looked for; only the search's stop rule is quoted.
- The browser halves (`tests/browser/journeys/recheck.mjs`, `tests/browser/t1/worker-digests.mjs`) were not measured, as before.
- Each probe figure is one run (the figures do not depend on the machine); the timing probe was run twice, before anything else.
- Commands, from the worktree at `8fbfc50`: the suite as above; row 43 `npx vitest run --config vitest.heavy.config.ts tests/heavy/reentry-agencies.test.ts --disableConsoleIntercept` (log `agencies.out`); the probes `PROBE_OUT=…/out npx vitest run --config …/probes/vitest.probe.config.ts <name>` (they need a `node_modules` link beside `probes/`, removed afterwards); `npx vite build`; `node scripts/bundle-budget.mjs`.
- The build wrote `dist/` (ignored by git) in the worktree for the budget script; it and the `node_modules` link were removed afterwards and `git status` shows no change.
- Machine time (wall clock, 2026-12-04 UTC, `nproc` 4, no other session's work seen on the machine): the timing probe 08:22:10 to 08:23:09; the suite 08:23:13 to 08:49:43 (26 min 30 s; load average 0.7 at its start, 5.2 at its end, its own workers); the heavy file 08:49:56 to 09:16:42 (26 min 46 s; vitest's 1,605 s), with the ballistic probe (286 s), the other probes (45 s) and the build beside it in its first five minutes. About 55 minutes from first command to last.

Files in this folder: `suite.json`, `suite.log`, `fails-8fbfc50.txt`, `compare-287c81f.txt`, `compare-703d745.txt`, `agencies.out`, `out/*.out` (the probes' read-outs), `out/diff-287c81f.txt`, `out/diff-ballistic.txt`, `out/baldiff.txt`, `out/agencies-diff.txt`, `out/life4.txt`, `out/build.out`, `out/budget.out`, `out/time.load`, `probes/`, `timeline.txt`.

## 6. What goes to the owner with this edition (added by the orchestrating session)

Nothing is re-recorded until the owner signs. The answers of 2026-12-03 to the first edition's nine questions stand where the figures have not changed their kind; what is put again is listed here.

1. **The rows (first edition's item 1, answered ก on its figures).** Sign rows 1 to 43 as measured on `8fbfc50`: the same 18 tests fail as on `703d745` and none outside the 43. Three rows changed their kind or size since the first edition and are named: **row 17** (the 25-year end state at 800 km: the node is 27.19° from main's, from J2's second-order node rate, which check Z10 (a) holds against an independent fixed-axis integration); **row 38** ("turns the plane": correcting its `state` no longer makes it pass; its own reference is the first-order node rate and is rewritten to carry the second-order rate, so the tests with a rewritten reference are 7, not 6); **row 43** (the heavy file: 80 / 85 / 79 of 100 inside at 30, 10 and 5 days against the recorded 81 / 85 / 79; the 5-day criterion stays recorded as missed).
2. **The misses pinned by name (item 2, answered ก).** The same misses with these figures: CZ-5B Y2 outside its ±20 % window by 17.0 minutes (44.6 in the first edition); ANDE FCal 25.28 % and ANDE-2 Pollux 25.60 % beyond 25 %; the size arm's counts 31 of 66, 27 of 58, 30 of 61, 26 of 55, [43, 25], [23, 6]. All seven spheres are early (0.9 to 25.6 %): agreement with real objects is not improved by this package; the bias is the open class-C question (the density model at low activity, the drag coefficient, the area), not the propagation.
3. **The size ceilings (item 3, answered ก at 2,360 and 11,304).** The figures are 2.5 and 2.6 kB higher: `other chunks` 2,279 → **2,363** kB and `precache code` 11,223 → **11,307** kB, the same named offset (the single copy of the Earth-orientation table) plus 2.3 kB of new source.
4. **Time (item 4, explained on 2026-12-04, not answered).** The mean method takes 2.3 to 2.5 times main's time on a quiet machine (lifetime search 184 → 464 ms at 400 km, 558 → 1,322 ms at 600 km; re-entry prediction 245 → 556 ms); the ballistic fit is 2.8 times faster (11.4 → 4.1 s).
5. **The three terms built under "6.ข" and the limits now named (item 6).** The owner's answer was to repair the limit near the critical inclination before the merge; the session read that as covering what the repair turned out to need (the zonals to degree 20, J2 at second order, drag's rates of the plane) and says here that it is its reading. Result against the Cowell method on 62 lifetimes: worst miss 54.3 % before, none over 3 % now; against Orekit on the five held-out lifetimes, within 0.25 %; against main on 17 short-lived cases, this branch within 0.80 % where main is 1.6 to 66 % off. Named limits that remain, each with its figure in the package report: multi-year lifetimes at the critical inclination against the whole field (+2.68 % on the one case judged against the zonals alone: tesseral resonance crossings); the step's error (0.16 % on the checks' lifetimes; about 0.7 % on multi-year lifetimes; up to about 2.2 % at extreme area-to-mass, and +1.16 % on the worst ordinary orbit found); lives under about a day (4 to 18 % short of Cowell; main is farther); the pole's motion under the orbit (not modelled; about 0.2 % at most).
6. **The re-check's tolerance for `sat.dvMargin` (item 7, explained on 2026-12-04, not answered).** Unchanged: +4.168 %, status `differs`; proposed 1e-4 relative for that one measure. `sat.lifetime` is +7.853 % against the stored value.
7. **Runs (item 8, answered: not until everything is fixed, then once).** Everything is fixed; after the re-record the session dispatches the heavy and fleet suites once on the final head.
8. **Follow-ups, none done here.** `advance` lays drag's change of the eccentricity along the start direction (first-order in the step on near-circles; the independent review's scratch variant with a vector forcing moves lifetimes by 0.14 % at most; the 0.26 % on 85 orbits first written here is the review's quarter-step sensitivity, a different figure: corrected 2026-12-04); drag taken at the osculating place and velocity of each sample (a scratch estimate: −0.44 % of lifetime at 400 km near the equator, −0.05 % at 51.6°); lives under about a day sent to the Cowell method by the pages; a start with its perigee between 100 and 120 km reaches the lifetime dialog and reads "0.0 days" with a one-point chart; 46 of 1,032 scanned orbits take over 2,000 steps (40 on main); the browser journey for the playground's entry state; the single copy of the table; the class-C investigation of the bias against real objects.
9. **One move that is not "a lifetime shorter by under a minute", explained.** The coefficient fitted from two element sets (rows 18 and 23a) moved between `287c81f` and `8fbfc50` on five of the seven spheres, by up to +3.3e-4 relative (ANDE MAA). The implementer's finding, from a replay of the fit's own search that reproduces both fitted values on all seven spheres to the last digit: the fit's residual is the logarithm of the time at which the run reaches the latest set's semi-major axis, interpolated linearly between two samples; the spheres' latest sets are from their last days, so that interpolation ends on the re-entry sample, the one sample Task 9 changed (it was the overshot end and is now on the line). The search stops at 1e-4 in log time, which is 2e-4 in the coefficient on ANDE MAA, so the move is about 1.5 tolerances there and under one elsewhere. Not a defect of Task 9. Two things in it are older and go to the follow-ups: the fit interpolates linearly in the semi-major axis across the final sample interval (0.86 d on Starshine), where it falls steeply; and on two spheres (Starshine 3, ANDE-2 Castor) the search uses all 60 of its iterations without reaching its tolerance, at both commits.

