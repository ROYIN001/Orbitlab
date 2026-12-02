# PA-P: the re-record table, for the owner's signature (draft of 2026-12-02)

Task 4 of [S20-audit-followup](../plan/S20-audit-followup.md) §3.5, in the manner of [W-O-rerecord.md](W-O-rerecord.md). Each row gives:
- a pinned figure that PA-P moves;
- its old value and its new value;
- the reason, and whether it was predicted;
- what would be done on the owner's signature.

**Nothing in this table has been re-recorded yet.** The tests below fail on the frozen implementation, and they stay failing until the owner signs. No test, fixture, source file or pinned value was changed to make this table.

**Head:** `703d745` (branch `claude/s20-pa-p-s1`, the frozen implementation of package PA-P; base `ea340e26`).

**The measurement:** the whole default unit suite, run once on `703d745`: 11,175 tests, 11,156 passed, 18 failed, 1 to-do (P8). The 18 failures are in **12 files** (the report's `testResults` lists 12 files with a failed test; its 24 failed suites count `describe` blocks). A test stops at its first failed assertion, so the report shows one figure per test. This table is the full read-out: every pinned figure of each failing test, read from the test or its fixture and measured by a throw-away probe that copies the test's own set-up (deleted afterwards).

**Where "Old" comes from.** Where the old value is pinned in a test, a fixture or a stored constant, that is the old value. Where the test pins only a bound (the spheres' per cent, the ballistic counts' members, the worksheet's numbers), the old value is the same probe run on a scratch worktree of the base `ea340e26` (outside the repository, removed afterwards); for the stored constant `CZ5B_STORM_DAYS` this run reproduces the stored digits exactly (9.273179165553302 and 6.985587735660374), which is the check that the probe and the base agree.

**Figures** are given to four significant figures, or to the digits the test pins, whichever is fewer. Days are days after the first element set where the row says so.

## สรุปสำหรับเจ้าของ

1. ตารางนี้มี 43 แถว วัดบนหัว 703d745: ชุดทดสอบหลัก 11,175 ข้อ ตก 18 ข้อใน 12 ไฟล์ (ไม่ใช่ 13 ไฟล์) ยังไม่ได้บันทึกค่าใหม่ใดๆ
2. บันทึกค่าใหม่ตามปกติ 25 แถว: อายุวงโคจรเฉลี่ย 16 กรณี, M08, M17, เคส eo-phy-6, จำนวนในไฟล์ ballistic 3 แถว, `CZ5B_STORM_DAYS`, และ 2 รายการใน `expected.json` ของ re-check
3. เขียนข้อทดสอบใหม่เพราะตัวอ้างอิงของมันขาดฟิสิกส์ใหม่ 6 แถว: d06-disposal 2, design-lessons 2, lifetime-job 1, orbit-handoff 1
4. แก้ `state` ในข้อทดสอบ 1 แถว: propagator.test.ts ("turns the plane") ใช้ 'mean' แล้วได้ค่าเดิมเป๊ะ ไม่ใช่การบันทึกค่าใหม่
5. ความพลาดที่ต้องตรึงด้วยชื่อ 3 แถว: CZ-5B Y2 หลุดช่วง ±20 % (จริง 9.712 วัน ขอบบน 9.681), ทรงกลม ANDE FCal (−25.24 %) และ ANDE-2 Pollux (−25.66 %) เกิน 25 % และจำนวนใน ballistic ที่ลดลง (33→31, 32→30, [43,26]→[43,25]) รอการอนุมัติของท่านตามขั้นที่ 5
6. ผ่านอยู่แต่ค่าเลื่อน ไม่ต้องแก้ 7 แถว; รอบ heavy วัดแล้ว 1 แถว (แถว 43: 81 / 85 / 80 จาก 100 เกณฑ์ 5 วันผ่านแล้ว). ค่าทำนาย: 12 จาก 15 กรณีอยู่ในความไม่แน่นอนที่ต้นแบบระบุ, ทั้ง 15 อยู่ในกฎ 1.5 % ของแผน
7. ขอให้ตัดสิน: (ก) ตรึงความพลาดทั้งสามและจำนวนที่ลดลงตามชื่อหรือไม่ (ข) ถ้อยคำของใบงาน CZ-5B และหน้าเว็บที่พูดถึง "ในช่วง", "33 จาก 66", "หกจากเจ็ด" (ค) ค่าความคลาดเคลื่อนของ re-check สำหรับ `sat.lifetime` (ขยับ +7.04 %) และ `sat.dvMargin` (+4.17 %) (ง) ให้ propagator.test.ts ใช้ 'mean' กับทั้งสองวิธีหรือเฉพาะวิธีเฉลี่ย

## 1. The table

The columns are: the test; the old value; the new value; why it moves; whether it was predicted (§3.4 and §7 of the package report: "yes" with the figure, "direction not predicted", or "no"); and what is done on signature.

"Change" is new over old, less 1. "Pred." is the prototype's predicted change with its stated uncertainty in percentage points.

### 1.1 `tests/astro-propagate-mean.test.ts`, "mean: today's lifetimes" and "the ballistic fit (M17)"

The fixture is `tests/fixtures/astro/propagate/lifetimes.json`; the test holds each lifetime to 0.02 % plus the case's noise floor (0.00003 to 0.065 %), so all sixteen fail. Lifetimes below are read out on `703d745` (not run again here).

| # | Test | Old | New | Why it moves | Predicted? | On signature |
|---|---|---|---|---|---|---|
| 1 | M01, `lifetimeAt` 250 km sun-synchronous, mean | 9.421 d | 10.72 d (+13.74 %) | the drag is now sampled where the orbit is (+4.6 km at 98°: higher, thinner air); the midpoint step | yes: +13.8 ± 0.3 (inside) | re-record the value |
| 2 | M02, 400 km sun-synchronous, mean | 265.7 d | 292.6 d (+10.13 %) | same | yes: +10.5 ± 0.5 (inside) | re-record the value |
| 3 | M03, 550 km sun-synchronous, mean | 3377 d | 3650 d (+8.09 %) | same | yes: +8.5 ± 0.3; **outside** by 0.41 points (0.38 % of the lifetime) | re-record the value |
| 4 | M04, 700 km sun-synchronous, 100 y, mean | 2.874e4 d | 3.047e4 d (+6.01 %) | same | yes: +6.2 ± 0.3 (inside) | re-record the value |
| 5 | M05, 400 km 51.6°, low activity, mean | 1563 d | 1542 d (−1.32 %) | radius term −0.8 km at 51.6°; the midpoint step (−0.9 %) | yes: −1.3 ± 0.6 (inside) | re-record the value |
| 6 | M06, the same, moderate | 271.2 d | 264.0 d (−2.67 %) | same | yes: −2.7 ± 0.3 (inside) | re-record the value |
| 7 | M07, the same, high | 86.35 d | 84.48 d (−2.16 %) | same | yes: −2.2 ± 0.4 (inside) | re-record the value |
| 8 | M09, `designLifetimeRequest`, THEOS-2, mean, J3 on | 6593 d | 7057 d (+7.04 %) | radius term at 97.9°; the step; J3 (not in the prototype) | yes: +7.9 ± 0.3; **outside** by 0.86 points (0.80 %) | re-record the value |
| 9 | M10, NAPA-2 design request, high activity, mean, J3 on | 586.2 d | 619.2 d (+5.61 %) | same, e 1.4e-3 | yes: +6.7 ± 0.5; **outside** by 1.09 points (1.03 %, the largest) | re-record the value |
| 10 | M11, lifetime dialog, 420 km 51.6°, a hand-off | 1272 d | 998.2 d (−21.54 %) | the state is now read as osculating and converted to mean elements first (6.0 km in a at 51.6°) | yes, as osculating: −20.9 ± 1.1 (inside); as mean it would have been −2.7 | re-record the value |
| 11 | M12, `reentryRun`, Soyuz-2-1v Blok-I from `meanStart` | 51.55 d | 56.67 d (+9.94 %) | radius term at 96.5°; the step | yes: +10.0 ± 0.4 (inside) | re-record the value |
| 12 | M13, CZ-2C Y61 stage 2, e 0.021, J3 off | 25.21 d | 21.15 d (−16.08 %) | radius term at 28.5°, the step | yes: −16.0 ± 0.8 (inside) | re-record the value |
| 13 | M14, CZ-5B Y1, e 0.016, J3 off | 6.126 d | 5.234 d (−14.55 %) | radius term at 41°, the step | yes: −14.5 ± 0.8 (inside) | re-record the value |
| 14 | M15, `reentryRun`, NAPA-2 set | 1951 d | 2146 d (+10.01 %) | radius term at 97.5°; the step | yes: +9.6 ± 1.2 (inside) | re-record the value |
| 15 | M16, Starshine from `meanStart`, all forces | 238.4 d | 232.1 d (−2.61 %) | radius term at 51.6°; the step; J3 | yes: −2.1 ± 0.7 (inside, 0.51 points) | re-record the value |
| 16 | M18, V-V2b, 800 km lowered by 80 m/s, 55°, osculating, J3 on, e 0.021 | 5361 d | 4722 d (−11.91 %) | the osculating state is converted; the radius term; J3 | not predicted (e above 0.005 with J3 on); the prototype's indicative figure was −11.7 | re-record the value |
| 17 | M08, stays up: end semi-major axis; end node | bound 0.05 m; 0.05° from the stored end state | a −12.28 m; node 0.1284° (also e 7.568e-6 → 7.096e-6; perigee height 791,958 → 791,949 m; steps 1827 both; still up) | the radius term moves the drag on a long run to the end | not predicted in §7 (stays up; the end state moves) | re-record the end state (a, node, e, argp) in `lifetimes.json` |
| 18 | M17, the ballistic fit to the Starshine pair: B | 0.009366074979 m²/kg (bound 1e-4 relative) | 0.009185233 m²/kg (−1.93 %; 1.931e-2 against 1e-4) | the fit absorbs the radius term; with the midpoint step the root search now converges (11 calls against 62) | listed as moving in §3.4, no figure | re-record the value (also the one in `tests/ballistic.test.ts` and every fitted B downstream, rows 20 to 23) |

**Count of the fifteen predicted cases** (rows 1 to 15; M08, M17 and M18 are not among them): **12 are inside the prototype's own stated uncertainty** (rows 3, 8 and 9, that is M03, M09 and M10, are outside, by 0.41, 0.86 and 1.09 points against 0.3, 0.3 and 0.5). **All 15 are inside the plan's rule** (§3.4: a prediction more than 1.5 % of the lifetime from the measurement stops the batch): the largest are M10 1.03 %, M09 0.80 % and M11 0.81 %. The three outside the prototype's uncertainty all miss in the same direction (the lifetime rose less than predicted), and M09 and M10 are cases with J3 on, which the prototype does not have (§7 said so). The sixteenth predicted case, EO-PHY-6's (row 19), is also outside (0.73 points against 0.3) and inside 1.5 % (0.75 %).

### 1.2 `tests/eo-phy-6/propagator.test.ts`

| # | Test | Old | New | Why it moves | Predicted? | On signature |
|---|---|---|---|---|---|---|
| 19 | (a) bit for bit, `mean-leo300-drag-2y` (300 × 320 km, 51.6°, all forces, 730 d; mean method from a mean state): the lifetime, `steps`, and the hex of every sample and the digest (26 samples; `tests/eo-phy-6/ref/propagator.json`) | lifetime 30.33 d (hex `4143fdc469970354` s); steps 542; 26 samples; last a 6,499,511 m | lifetime 29.41 d (−3.027 %); steps 543; 26 samples; last a 6,500,065 m (+553.7 m) | the radius term, the midpoint step, J3 | yes: −2.3 ± 0.3; **outside** by 0.73 points (0.75 % of the lifetime) | regenerate this case of `ref/propagator.json` with the file's own recording mode; the other cases do not move (they passed) |

### 1.3 `tests/ballistic.test.ts` (three tests fail on counts; the figures below are all that the file pins, old and new)

The stages and spheres are the fixtures `stages.json` and `spheres.json`. The fit arm (B from the first set's decay rate) is unchanged in its counts.

| # | Test | Old | New | Why it moves | Predicted? | On signature |
|---|---|---|---|---|---|---|
| 20 | "predicts them as tumbling cylinders of GCAT's size and mass…" (line 112 to 128): the size arm inside the ±20 % window | 33 of 66 (line 119); near-circular 29 of 58 (in the comment); transfer orbits 4 of 8 (line 122); within 25 % of the day 5 of 8 (line 127); H3 F4 stage 2 stays up (line 128); 66 stages; 4 stages whose mass differs | **31 of 66**; near-circular **27 of 58**; transfer orbits 4 of 8 (unchanged); within 25 % 5 of 8 (unchanged); H3 F4 the only one up (unchanged); 66; 4 | the same prediction on 12 stages changes side: 7 inside to outside, 5 outside to inside (named in section 2.3) | direction not predicted (§3.4: counted once, a finding either way) | re-record the value: 33 to 31 and the comment's 29 to 27 (and the file header's 33 and 29) |
| 21 | "screens out, by rules made after the results…" (line 177 to 201) | screen catches five (unchanged); screened size arm 61 stages; **32** inside (line 193); near-circular 55 (line 194) and **28** inside (line 195); transfer 4 inside (line 196); fitted arm screened 12, 12 predicted, 6 inside (lines 199 to 201) | the same five; 61; **30** inside; 55 and **26** inside; 4; 12, 12, 6 | the same flips (row 20) among the 61 that the screen keeps | direction not predicted | re-record the value: 32 to 30 (line 193) and 28 to 26 (line 195), which a first failure hides; the rest is unchanged |
| 22 | "splits the size arm by whether GCAT's mass is its own estimate: the finding" (line 204 to 213) | estimated masses [43, **26**] inside (line 211); the others [23, **7**] (line 212) | [43, **25**]; [23, **6**] | the same flips: one estimate and one unflagged stage move out | direction not predicted | re-record the value: [43, 26] to [43, 25] and [23, 7] to [23, 6] (line 212 is hidden behind line 211) |
| 23 | the same file, tests that **pass** but move: (a) B from two sets within 30 % of the known C_D A/m (seven spheres); (b) Starshine 2 down within a day of 2002-04-26; (c) NAPA-2 as a tumbling box within 25 %; (d) NAPA-2 with B fitted: −25 % to −30 %; (e) the fit arm 14 fitted, 13 predicted, 7 inside | (a) Starshine −8.25 %, Starshine 2 +1.63 %, Starshine 3 −15.03 %, ANDE MAA −22.95 %, ANDE FCal −23.52 %, ANDE-2 Pollux −26.29 %, ANDE-2 Castor −19.80 %; (b) −0.048 d; (c) +8.05 % (1951 d against 1806 d); (d) −27.85 % (B 0.01972 m²/kg); (e) 14, 13, 7 | (a) −10.02 %, −0.45 %, −12.21 %, −24.77 %, −25.35 %, −28.43 %, −21.96 %; (b) −0.049 d; (c) +18.86 % (2146 d); (d) −28.89 % (B 0.02142); (e) 14, 13, 7 (the same stages inside) | the radius term and the fit's new B | (c), (d): NAPA-2's lifetime is M15 (row 14), predicted; the others not predicted | none needed: each still passes (the Pollux B is 1.6 points under 30 %; the box run 6.1 points under 25 %; the fitted run 1.1 points inside its band). The file header's "+8 %" and "−28 %" would be stale words (section 1.10) |

### 1.4 `tests/reentry.test.ts` and `tests/case-worksheets.test.ts`

Predictions are days after each stage's first element set, for the four Long March 5B core stages (a tumbling cylinder of 31.7 × 5.0 m, 21,600 kg, C_D 2.2, the Sun as measured); the window is ±20 % of the prediction; "actual" is GCAT's re-entry.

| # | Test | Old | New | Why it moves | Predicted? | On signature |
|---|---|---|---|---|---|---|
| 24 | `reentry.test.ts`, "CZ-5B Y2 came down inside the window predicted from its first element set" | predicted 9.318 d; window 7.454 to 11.18 d; actual 9.712 d: **inside** (error −4.06 %: actual against prediction 1.042) | predicted 8.068 d (−13.4 %); window 6.454 to 9.681 d; actual 9.712 d: **outside, by 0.031 d (44.6 minutes)**; actual over predicted 1.204; error −16.93 % | the mean method now starts from mean elements and the drag is sampled where the orbit is (rows 12 and 13 move the same way) | the stage is not on the list of §7 (M14 is Y1); `CZ5B_STORM_DAYS` was listed as moving | **pin as a known miss by name** (section 2.1) |
| 25 | `reentry.test.ts`, the other three stages, the window test and the "nearer the mark with the Sun as measured" test (all pass) | Y1: 6.126 d, window 4.901 to 7.351, actual 6.057, inside (+1.1 %). Y3: 7.099 d, 5.679 to 8.519, actual 6.087, inside (+16.6 %). Y4: 4.138 d, 3.310 to 4.965, actual 3.875, inside (+6.8 %). Mean absolute error 7.16 % (measured Sun) against 16.64 % (moderate) | Y1: 5.234 d, 4.187 to 6.281, inside (−13.6 %). Y3: 6.294 d, 5.036 to 7.553, inside (+3.4 %). Y4: 3.673 d, 2.938 to 4.408, inside (−5.2 %). Mean absolute error 9.78 % against 25.02 % | as row 24 | Y1 is M14 (row 13), predicted | none needed: all three stay inside, and the measured Sun stays nearer than the moderate one. The test's comment "measured: 7.6 % on average; moderate: 23 %" is stale |
| 26 | `case-worksheets.test.ts`, "the Long March 5B stage through a storm…": the stored constants `CZ5B_STORM_DAYS` in `src/worksheets/cases.ts` against a new prediction | quiet 9.273 d; storm 6.986 d (quiet less storm 2.288 d); the quiet constant is 0.48 % under the old prediction | quiet **8.049 d**; storm **6.133 d** (difference 1.916 d); the old quiet constant is 14.94 % above the new prediction (line 73, the first failure) | the same cause; the 5 % check compares a stored old figure with a new run | `CZ5B_STORM_DAYS` was listed as moving, no figure | re-record the value: the two constants, from the runs the test itself makes. Then every assertion of this test passes: the days' own flux (75) and the Ap bound are data; quiet over the new `left` is 0.2285 % off (bound 5 %); storm less than quiet; the recorded days equal the runs to 1e-6 d |
| 27 | `case-worksheets.test.ts`, "…and the prediction inside its window" (the first test) and the figures the sheet shows (`cz5bNumbers`) | area 134.3 m², B 0.01368 m²/kg (asserted, unchanged); left 9.318 d; actual 9.712 d (actual is 1.042 of left); error −4.06 %; window ends 7.454 and 11.18 d; broadside 7.895 d; storm answer 2.288 d; quiet and storm rows 9.273 and 6.986 d | area and B unchanged; left **8.068 d**; actual 9.712 d (1.204 of left); error **−16.93 %**; window ends **6.454 and 9.681 d**; broadside **6.836 d**; storm answer **1.916 d**; quiet and storm rows **8.049 and 6.133 d** | the prediction (row 24) | no | the first test fails at line 54 only (`actual < left × 1.2`: 9.712 against 9.681), which is row 24's miss; lines 51 to 53 pass. The sheet's figures are computed live from the prediction, so nothing else is stored to re-record (the lesson and pack tests that grade them passed) |

### 1.5 `tests/activity.test.ts`: the seven reference spheres

"decay against re-entries on record": each sphere from its first element set to its re-entry, mean method from `meanStart`, all forces, the Sun as measured; the bound is 25 % either way.

| # | Test | Old | New | Why it moves | Predicted? | On signature |
|---|---|---|---|---|---|---|
| 28 | ANDE FCal | 399.2 d predicted, 519.5 d in orbit, −23.17 % | 388.4 d, −25.24 % (**0.24 points beyond 25 %**; the test's message: "388.4 days against 519.5") | the radius term and the step move its lifetime down 2.70 % | the spheres' bias was listed as moving (§3.4: held out, opened once); no figure | **pin as a known miss by name** (section 2.2) |
| 29 | ANDE-2 Pollux | 186.4 d predicted, 241.4 d in orbit, −22.79 % | 179.4 d, −25.66 % (**0.66 points beyond**; "179.4 days against 241.4") | same, down 3.73 % | same | **pin as a known miss by name** (section 2.2) |
| 30 | the other five spheres (pass) | Starshine 238.4 d of 258.2 d, −7.67 %; Starshine 2 132.8 d of 130.8 d, +1.52 %; Starshine 3 385.7 d of 478.2 d, −19.35 %; ANDE MAA 286.9 d of 367.6 d, −21.96 %; ANDE-2 Castor 300.1 d of 383.4 d, −21.74 % | Starshine 232.1 d, −10.08 %; Starshine 2 129.8 d, −0.79 %; Starshine 3 399.1 d, −16.55 %; ANDE MAA 277.9 d, **−24.39 %**; ANDE-2 Castor 289.7 d, **−24.44 %** | same; Starshine 1 is M16 (row 15) | the bias, no figure | none needed: they pass, ANDE MAA 0.61 points and Castor 0.56 points inside. All seven now come down early (before: six early, one 1.5 % late) |
| 31 | the same file: "far better with the measured Sun than a fixed moderate one": the mean absolute log ratio | measured 0.1893; fixed moderate 0.8956 (bounds: measured below 0.25; fixed above three times measured) | measured **0.2061**; fixed **0.9067** (three times measured is 0.618) | the same | no | none needed: passes. The comment "measured about 0.18, fixed about 0.9" is stale (0.19 before, 0.21 now) |

### 1.6 `tests/d06-disposal.test.ts`: `dragMakeupPerYear` against a simple reference

`dragMakeupPerYear` is in m/s a year. The test's reference samples the density on the mean ellipse (no J2 short-period radius); the function now takes each point where the orbit is (`radiusShortPeriod`). The "test's reference moved" columns give the same simple sum with the radius of each sampled point moved along itself by `radiusShortPeriod` (J2 of the field; velocity and weights unchanged, as in `dragRates`), computed in the probe.

| # | Test | Old (function against the reference) | New (function against the unchanged reference) | New (function against the shifted reference) | Why it moves | Predicted? | On signature |
|---|---|---|---|---|---|---|---|
| 32 | "is the mean drag deceleration round an equatorial circle, times a year": 500 km circle at 0°, 720 points; bound 1e-4 | 13.05 m/s a year, ratio less 1 = +1.9e-8 | 15.14 m/s a year; reference 13.05; ratio less 1 = **+0.1605** (the line-255 failure) | reference 15.14; **−6.7e-8** (bound 1e-4: met); the mean shift of the sampled radius is −9.60 km | the orbit is lower than its mean ellipse by 9.6 km at the equator, where the air is denser | `dragMakeupPerYear` was listed as moving; no figure | rewrite the test's reference as stated: the same sum at the radius moved by `radiusShortPeriod` (the bound 1e-4 then holds, with the table or without it: 1.9e-8 with the table's orientation in the reference) |
| 33 | "on an eccentric orbit is the drag's own impulse: the burn at perigee": four orbits, 20,000 points; bound 1 % | 400 × 600 km: 27.46 against reference 27.58 (−0.438 %); 300 × 2000: 50.52 against 50.77 (−0.491 %); 250 × 10,000: 46.90 against 47.12 (−0.473 %); 300 × 35,786: 5.436 against 5.466 (−0.540 %) | 400 × 600: 31.94 against 27.58 (**+15.79 %**, line 282); 300 × 2000: 58.91 against 50.77 (**+16.02 %**); 250 × 10,000: 52.96 against 47.12 (**+12.40 %**); 300 × 35,786: 5.869 against 5.466 (**+7.39 %**) | against the shifted reference: 32.08 (−0.438 %); 59.19 (−0.483 %); 53.21 (−0.461 %); 5.901 (−0.533 %): all inside the bound 1 %, and the same size as before | the same | same | rewrite the test's reference as stated; the bound 1 % stays (the new figures are 0.44 to 0.53 %, the old 0.44 to 0.54 %). The first failure hides the three other orbits: all four fail on the old reference |

### 1.7 Callers that now pass the Earth-orientation table, and the hand-off's nature

| # | Test | Old | New | Why it moves | Predicted? | On signature |
|---|---|---|---|---|---|---|
| 34 | `design-lessons.test.ts`, "fly the satellite bench's lifetime run, field by field" (line 139): the literal request in `toEqual` | `options` has `method, duration, forces, spacecraft, samples, tolerance` | the request now also carries `state: 'mean'` (`options` keys: `method, state, duration, forces, spacecraft, samples, tolerance`; `r0` and `v0` equal the hand-off's) | every caller now says what it hands over (§3.2) | no (the report says the test "already misses `state` since Task 2") | rewrite the test's reference as stated: add `state: 'mean'` to the literal |
| 35 | the same test, line 148: `sat.lifetime` `toBe` a direct `propagate` call with no table | equal | the answer 7.245 yr (7.245443528 yr); the direct call without `eop` gives 7.245452540 yr: **differ by 9.01e-6 yr (0.0033 d; 1.24e-6 relative)**; with `eop: tableEop` (`src/orbit/eop-table.ts`) in the direct call they are **equal exactly** (`toBe` holds); `lifetimeCapped` stays undefined | the lesson key's `lifetimeNow` now passes the table, as §3.2 decides | predicted as a consequence ("depends on the table's content", Task 3's list) | rewrite the test's reference as stated: pass `eop: tableEop` in the direct call |
| 36 | `lifetime-job.test.ts`, "inline: the propagator's own answer, its progress rising" (line 94, `toEqual` a direct call with no table; a 600 km circle for a year, mean) | equal | the job's result differs from the direct call without `eop` in its numbers: the last sample's a by 5.8e-4 m, its perigee height by 9.4e-4 m (lifetime null in both; 75 samples, 74 steps in both); with `eop: tableEop` in the direct call the two are equal in every field (serialised equal) | the inline job passes the table (`src/physics/lifetime-job.ts`) | as row 35 | rewrite the test's reference as stated: pass `eop: tableEop` in the direct call. The largest difference over all samples and fields was not read out (only the last sample's); the progress assertions after line 94 were not reached and were not probed |
| 37 | `orbit-handoff.test.ts`, "is what the lifetime analysis starts from" (line 114): the first sample's perigee height against the hand-off's elements, bound 500 m (Electron into a sun-synchronous orbit, 30 d, mean method, `state: 'osculating'`) | the two agreed within the bound | the first sample's perigee height 594,106 m against `handoffElements(h).periapsisAlt` 597,264 m: **3,158 m apart**. The first sample is the mean elements of the flight's osculating state: `meanFromOsc(h.r, h.v)` gives a 6,983,201 m, e 1.569e-3, perigee height 594,106 m (**equal to the sample's, difference 0**) and apogee height 616,022 m; the hand-off's osculating apogee height is 597,420 m (e about 1.1e-5) | the mean method now starts from mean elements (§3.2); the first-order short-period shift in a, e is 3 km at the perigee | no (Task 2 changed it; the report leaves it) | rewrite the test's reference as stated: compare the first sample's perigee height with that of `meanFromOsc` of the hand-off's state (the bound 500 m then holds with room: the difference is 0). The last assertion (the last sample at 30 d, 2,592,000 s) passes |
| 38 | `propagator.test.ts`, "turns the plane at J2's secular rate" (line 73), mean method on a Kepler state of chosen elements (500 km circle, 51.6°, 10 d, J2 only), the node against the formula's | ratio of the node to the formula's turn 0.9999993 with the old code (the base) | with `state: 'osculating'` (the earlier ruling's value): 1.003432 (**0.003432 off, bound 5e-4**); with `state: 'mean'`: **0.9999993**, the old figure (identical to the digits shown); the Kepler state of chosen elements is the mean state | not a re-record: the test states mean elements, and the earlier ruling set it to `'osculating'` by mistake | no | **correct the test's `state`**: line 68 back to `'mean'`. The second assertion (Cowell against the mean run, a few hundredths of a degree a day, bound 0.5° in 10 d) with the Cowell run's state `'osculating'`: 0.199° (as before, the base gives the same); with both `'mean'`: 0.054°; with the mean run `'osculating'` and Cowell `'osculating'`: 0.035°. All pass; which pair to keep is the owner's choice (the earlier ruling asks that compared methods take the same nature, which says `'mean'` for both) |

### 1.8 `tests/recheck.test.ts` with `tests/fixtures/recheck/expected.json`

One test fails: "checks the same in Node through the check_results lesson tool, within the table and bit for bit" (line 234: three misses). The record counts stay `{match 3, borderline 2, differs 1, cannotRefly 0}` and the six records keep their statuses (`borderline, match, match, borderline, match, differs`; the first assertion on the counts passes, and so does the sibling test). The three misses are in the imager's design record `class-theos` (`passed+last`), two criteria:

| # | Test | Old | New | Why it moves | Predicted? | On signature |
|---|---|---|---|---|---|---|
| 39 | `class-theos`, criterion `life`, measure `sat.lifetime` (kind lifetime, 0.1 % relative): the miss on the criterion's status and the miss on its value | recorded (2026-10) 18.05 yr; expected.json's re-checked 18.05 yr; tolerance 0.01805; status **match** | re-checked **19.32 yr (+7.04 %)**; tolerance 0.01932; status **differs** | the lifetime is of the mean method (the radius term, the step, the table) | yes: §3.4 predicts "`sat.lifetime` of the stored design…, which then re-checks as differs" (no figure) | re-record the value: this criterion's re-checked value, its tolerance and its status in `expected.json` |
| 40 | `class-theos`, criterion `dv`, measure `sat.dvMargin` (kind closed, 1e-9 relative): the miss on the value | recorded 31.89 m/s; expected.json's re-checked 31.89 m/s (W-O: 1.65e-9 relative from the recorded); tolerance 3.189e-8; status **differs** | re-checked **33.22 m/s (+4.168 %)**; tolerance 3.322e-8; status **differs** (unchanged, but the value is out of the file's by 1.33 m/s) | the Δv kept for drag (`dragMakeupPerYear`) takes the radius term, 15.14 against 13.05 m/s a year at the circle (row 32) | yes: `dragMakeupPerYear` and what is built from it were listed as moving; no figure | re-record the value: this criterion's re-checked value and tolerance in `expected.json` |
| 41 | every other `sat.*` entry of the design records, and every flight record | `class-power` (margin, battery, eclipse) and `class-theos`'s `down` (`sat.disposal25y` 1), `data` (`sat.dataPerDay` 160.7), `gsd` (0.5014), `swath` (10.43 km, expected 10.33) | all identical to `expected.json`, bit for bit, in value, tolerance and status; the six flight and design records' statuses and verdicts are as recorded; `flownTo` equal | not affected | not affected (the §3.4 "must not move" list holds) | none needed; the header comment of the test (W-O's miss, "moves by 2.7e-7 relative") needs the new figures |

The tolerance that holds for the stored answers (`sat.dvMargin` at 1e-9 relative cannot hold across a table refresh, and `sat.lifetime` at 1e-3 now misses by 70 times): §3.2 and §3.4 put this to the owner with this table (a tolerance of their own, and the stored designs' "differs").

### 1.9 What passes and moves (not a re-record), and the pending

| # | Test | Old | New | Why it moves | Predicted? | On signature |
|---|---|---|---|---|---|---|
| 42 | `tests/d06-satellite-area.test.ts`, "lasts within 25 % from its first element set" (NAPA-2 as a 6U design, the box run; passes) | +8.05 % (1951 d against 1806 d in orbit) | +18.86 % (2146 d) | M15's re-entry (row 14) | yes, as M15: +9.6 ± 1.2 | none needed: 6.1 points inside the bound; the test's title "(+8.0 %)" and VALIDATION's "+8.0 %" are old words |
| 43 | `tests/heavy/reentry-agencies.test.ts` (100 objects of 1985–2004, the coefficient fitted from each object's own decay): inside the ±20 % window at 30, 10 and 5 days; objects with no B; the criterion at 5 days | 81 / 85 / 79 of 100; no B 7 / 8 / 8; the 5-day criterion (80 %) recorded as **missed** | **81 / 85 / 80** of 100 (median error +1.9 %, −0.5 %, +0.4 %; median absolute error 7.3 %, 6.1 %, 8.2 %; 92 predicted at each lead); no B 7 and 8 at 30 and 10 days (asserted, unchanged), not reached at 5 days; the 5-day criterion is now **met** (80.0 %), which is the one assertion that fails. Run once on `703d745` on the session's machine, this file alone, 1,441 s (103 of 104 passed) | the fitted coefficient takes up the radius term, so the counts hold; one object more is inside at 5 days | direction not predicted (§3.4: counted once, a finding either way) | re-record the 5-day count (79 → 80) and the recorded "missed" as "met"; read out the 5-day no-B count when the assertion is reached; the dispatched heavy run on the final head is the evidence |

### 1.10 Words on the page that state these figures (the owner's decision, not made here)

These are strings, not tests; they say a number that changes or "inside the window".

- `src/worksheets/cases.ts`'s CZ-5B sheet (`cz5bSheet`), English text of the i18n keys in `src/i18n/en.ts` (the Russian and Thai keys parallel them):
  - the data table: `wsc.cz5b.predicted` ("Predicted by this app from the first set") with `wsc.cz5b.predictedValue` ("{days} days after the set's epoch"): 9.32 becomes 8.07; `wsc.cz5b.quiet` ("Predicted the same way, the Sun's flux held at F10.7 = {f107} and the magnetic field quiet, Kp {kp} (Ap {ap})"): 9.27 becomes 8.05; `wsc.cz5b.storm` ("Predicted the same way through a strong geomagnetic storm, Kp {kp} (Ap {ap}, NOAA G3) …"): 6.99 becomes 6.13;
  - the key (answers): `wsc.cz5b.q.early` and `wsc.cz5b.q.late` ("The window's earliest end: the agencies' ±20 % of the time left (days after the epoch)?", "The window's latest end…") 7.45 and 11.18 become 6.45 and 9.68; `wsc.cz5b.q.error` ("What is the signed percentage error, (predicted − actual) / actual × 100 (%)?") −4.1 becomes −16.9; `wsc.cz5b.q.broadside` 7.9 becomes 6.8; `wsc.cz5b.q.storm` ("How many days sooner would the storm have brought the stage down (days)?") 2.29 becomes 1.92 (tolerance 0.05);
  - no sentence of the sheet or its key says that the stage came down "inside the window": `wsc.cz5b.w.error` says "negative means the prediction is early. To check the window, compare the actual time left with 0.8–1.2 times the predicted time left. Its ±20 % uses the prediction as the reference, unlike this percentage error", which now leads the student to find it outside (9.71 against 9.68).
- the case lesson `case-cz5b` (`src/lessons/builtin/track6.ts`, and the same text in `src/lessons/pack-sources/` where copied): the debrief "Check whether the actual re-entry falls inside the ±20 % window calculated from your frozen prediction. Even ±20 % of a nine-day prediction is nearly two days, some thirty orbits…": the prediction is now eight days, and the answer is no.
- the re-entry tool: `reentry.note` ("… This model brought six of seven spheres of known size down 8 to 23 % early and one 2 % late, and 33 of 66 rocket stages of 2023–2025 inside the window from their first element set."): now all seven early, 1 to 26 %, and 31 of 66; `reentry.decayNote` ("… 7 of 13 rocket stages … came down inside the window") is unchanged; the four stages' rows and the NAPA-2 rows (`reentry.case.inside`, `reentry.case.outside`, `reentry.napa.in`, `reentry.napa.out`) are written at run time: Y2 now reads "Outside the window", NAPA-2's box run "+18.9 %".

## 2. Misses that would be pinned by name (S20 Appendix A, step 5)

The list grows only with the owner's approval. Nothing below is pinned yet.

### 2.1 CZ-5B Y2 outside its ±20 % window (row 24)

The Long March 5B stage that launched Tianhe: predicted 8.068 d after its first element set (was 9.318 d), actual 9.712 d. The window is 6.454 to 9.681 d. The actual re-entry is 0.031 d (44.6 minutes) after the window's end; the actual is 1.204 times the prediction (the ±20 % window ends at 1.200). A prediction 0.32 % longer would have kept it inside. What it means: the tool's own validation case, the one on the worksheet and the case lesson, no longer says "inside"; three of the four core stages stay inside (Y1 −13.6 %, Y3 +3.4 %, Y4 −5.2 %, where before all four were inside and the errors ran +1.1, −4.1, +16.6, +6.8 %). The mean absolute error with the measured Sun rises from 7.16 % to 9.78 %; with the moderate Sun from 16.6 % to 25.0 %.

### 2.2 The two spheres beyond 25 % (rows 28 and 29)

| Sphere | Days predicted | Days in orbit | Before | Now |
|---|---|---|---|---|
| ANDE FCal | 388.4 | 519.5 | −23.17 % (399.2 d) | −25.24 % |
| ANDE-2 Pollux | 179.4 | 241.4 | −22.79 % (186.4 d) | −25.66 % |

What it means: the spheres' known bias (the model brings them down early) grows by 2 to 4 per cent of the lifetime and two of the seven now pass the file's 25 % bound by a whisker on the wrong side; ANDE MAA (−24.39 %) and ANDE-2 Castor (−24.44 %) pass by 0.6 points. All seven are early. VALIDATION's "six of seven … 8 to 23 % early and one 2 % late" (and the same in `reentry.note`) no longer holds. The pre-registration held these spheres out and opened them once after the freeze: this is that opening.

### 2.3 Counts that fall (rows 20 to 22)

The size arm of `tests/ballistic.test.ts`, 66 stages: **33 to 31 inside**; near-circular 29 to 27 of 58; screened 32 to 30 of 61 (near-circular 28 to 26 of 55); the estimated-mass split [43, 26] to [43, 25] and the others [23, 7] to [23, 6]. Unchanged: transfer orbits 4 of 8, within 25 % of the day 5 of 8, H3 F4 stage 2 stays up, the fit arm 14, 13, 7 (and 12, 12, 6 screened).

The same prediction changes side on 12 stages. Seven go from inside to outside: Electron 31 stage 2 (old 169.4 d, now 184.5 d, actual 142.8 d), CZ-2C Y61 stage 2 (25.21 to 21.15 d, actual 25.83 d: this is M13), CZ-2F Y17 stage 2 (6.680 to 6.040 d, actual 7.425 d), CZ-2C Y67 stage 2 (15.29 to 10.49 d, actual 14.20 d), CZ-2F Y20 stage 2 (6.951 to 6.299 d, actual 8.243 d), Electron 68 stage 2 (16.79 to 19.89 d, actual 15.07 d), Lijian-1 Y10 stage 4 (110.3 to 122.2 d, actual 88.35 d). Five go from outside to inside: Electron 33 stage 2 (164.8 to 151.3 d, actual 121.95 d), KZ-1A Y27 stage 4 (5.775 to 6.968 d, actual 7.745 d), Soyuz-2-1b No. 067 Blok-I (twice: 74.30 to 82.15 d, actual 94.13 d; 69.25 to 76.30 d, actual 84.12 d), Electron 61 stage 2 (34.61 to 32.12 d, actual 25.76 d). Net −2. What it means: the file's counts are findings, not criteria (the file's header says so); the direction was not predicted. A count that falls is listed here for the owner's approval.

### 2.4 Predictions outside the prototype's own uncertainty (rows 3, 8, 9, 19)

M03, M09, M10 and the EO-PHY-6 case miss the prototype's stated uncertainty (by 0.41, 0.86, 1.09 and 0.73 points) and are inside the plan's 1.5 % rule. They are re-records, not misses to pin. Three of the four have J3 on (M09, M10 and EO-PHY-6), which the prototype does not model, and §7 said J3 was not in the uncertainty.

## 3. What must not move, and did not

From the JSON report of the same run (a file's tests all with status "passed"; no probe was needed):

| File | Tests | Result |
|---|---|---|
| `tests/astro-propagate-cowell.test.ts` | 7 | all passed |
| `tests/astro-propagate-nature.test.ts` (P7's bit-for-bit half: C01 and C02 and the PF-16 rows without the table) | 10 and 1 to-do (P8) | all passed |
| `tests/astro-propagate-short-period.test.ts` | 9 | all passed |
| `tests/d01-fleet-fingerprint.test.ts` (the point-mass fleet fingerprints) | 28 | all passed |
| `tests/d01-vehicles-identity.test.ts`, `tests/rigid-fleet.test.ts`, `tests/fleet-defaults.test.ts` | 3, 101, 164 | all passed |
| `tests/passes.test.ts` | 12 | all passed |
| `tests/eclipse.test.ts` | 20 | all passed |
| `tests/sgp4.test.ts` | 16 | all passed |
| `tests/d06-satellite-area.test.ts` | 12 | all passed; NAPA-2 within 25 % of 1806 d: **moves**, +8.05 % before and +18.86 % now (row 42) |
| `tests/d07-coverage.test.ts`, `d07-inverses`, `d07-lifetime-altitude`, `d07-requirements-page`, `d07-trades` | 7, 7, 7, 16, 12 | all passed |
| `tests/recheck-design.test.ts`, `tests/d06-satellite-model.test.ts`, `tests/case-lessons.test.ts`, `tests/lesson-packs.test.ts`, `tests/worksheets.test.ts` | 8, 24, 24, 21, 6 | all passed |
| `tests/eop-table.test.ts`, `tests/eop-callers.test.ts`, `tests/architecture.test.ts` | 17, 11, 7 | all passed |

In `tests/eo-phy-6/propagator.test.ts` the other cases of the file (every Cowell case, bit for bit) passed, 11 of its 12 tests: nothing without the table moved, as §3.4 requires.

## 4. Not measured here

- `tests/heavy/reentry-agencies.test.ts`: the counts inside the window `{30: 81, 10: 85, 5: 79}` of 100 and no B `{7, 8, 8}` (`FOUND`, line 34), plus the fraction criteria (at least 80 % at 5 and 10 days, 70 % at 30 days; the 5-day one is recorded as missed). **Pending**: a run is in progress elsewhere; row 43 stays open. Direction not predicted.
- `tests/browser/journeys/recheck.mjs`: the Chromium half of row 39 to 41. It holds the same `expected.json` and the counts `{match 3, borderline 2, differs 1, cannotRefly 0}` (unchanged here). It reads the same two new values (`sat.lifetime` 19.32 yr, `sat.dvMargin` 33.22 m/s) and compares Chromium with Node with the table, so it follows `expected.json`. To be measured, not measured here.
- `tests/browser/t1/worker-digests.mjs`: the lifetime, re-entry, lifetime-altitude and re-check workers' replies differ between two builds now (the table, the radius term, the step). To be measured when the two builds are compared, not measured here.
- Not read out: the largest difference over all samples and fields in row 36 (only the last sample's); the progress assertions of `lifetime-job.test.ts` after line 94; the sphere probe and the ballistic probe's figures for the seven spheres are one run each, with no repeat.

## 5. What goes to the owner with this table (added by the orchestrating session)

Each is the owner's under HANDOVER-S20 §7; nothing below is done until answered.

1. **The rows.** Sign rows 1 to 43: 25 values re-recorded, 6 tests whose own reference lacked the new physics rewritten as each row says, the `state` of one test corrected (row 38), row 43 re-recorded from the dispatched run.
2. **Misses pinned by name** (S20 Appendix A, step 5; the list grows only with the owner's approval): CZ-5B Y2 outside its ±20 % window by 0.031 d; ANDE FCal and ANDE-2 Pollux beyond 25 % (25.24 and 25.66 %); the size arm's counts (33 to 31 of 66, and the splits of rows 20 to 22). What they mean together: the method is now right against direct integration (within about 1 %) and against Orekit (PA-R), and an early bias against real objects that the old method's own error partly hid is now seen whole: every one of the seven spheres comes down early (1 to 26 %). The cause is not established; the candidates are the density model at low solar activity and the drag coefficient and area assumed. Where the coefficient is fitted from the object's own decay the result holds (row 43).
3. **Size (D-38).** Measured on the head: `other chunks` 2,359.4 kB against a ceiling of 2,279; `precache code` 11,303.8 kB against 11,223; `precache` 12,422.6 kB against 12,622 (inside). Of the 80.4 kB over, 76 kB is the Earth-orientation table imported in code (the owner's "ใช่ตารางหมดทุกที่เลยครับ") and 4.4 kB the new theory. Proposed: `other chunks` 2,360 and `precache code` 11,304. Named offset: the sky panel and the data dialog reading the imported table instead of fetching `public/data/earth-orientation.json`, which takes about 75 kB off the precache's data; a package of its own after this one.
4. **Time.** The mean method takes 1.8 to 2.4 times as long (the lifetime search at 400 km 184 → 434 ms and at 600 km 558 → 1,022 ms; the re-entry prediction 245 → 447 ms), the cost of the second-order step at an unchanged step size. The ballistic fit is 3.4 times faster (11.4 → 3.5 s), because its root search now converges in 11 calls where it ran to its limit of 62.
5. **Words on the page** (§1.10). Figures the pages compute change by themselves. Four fixed texts state figures that are no longer true and need the owner's word to change, in three languages: `reentry.note` ("six of seven spheres … 8 to 23 % early and one 2 % late, and 33 of 66 rocket stages": now all seven early, 1 to 26 %, and 31 of 66); the case lesson's debrief ("a nine-day prediction": now eight days, and the stage is outside the window by 45 minutes, which the sheet's own arithmetic now leads the student to find); `life.methodNote` ("J2 and drag only": J3's long-period term is now in the method); the label `life.f.j3j4` ("to degree and order 20": for the mean method it is J3 only; M2). Proposed: change the figures and the two method texts in this package, wording put to the owner before the merge.
6. **A known limit, stated and not repaired here.** For an eccentric orbit between 60° and 67° the mean method is off by up to +34 / −30 % (perigee 300 km, e = 0.05; above 10 % from 62° to 65°), because the perigee stands still there and the odd zonals beyond J3 act secularly; near-circular orbits there are within 1.2 %. Pinned by name in `tests/astro-propagate-nature.test.ts`, stated in `docs/PHYSICS.md` with this package. Proposed follow-up, named: a note in the lifetime dialog for such an orbit (text for the owner), and the repair itself (the zonals averaged numerically) with OE-9.
7. **The re-check's tolerance for `sat.dvMargin`.** It is held to 1e-9 relative. With the table used everywhere and refreshed at each deploy, a design stored in one build and re-checked in a later one differs by up to about 1e-5 in a figure that depends on the drag. Proposed: 1e-4 relative for this one measure, its own kind. (Its present status is "differs" already, since W-O.)
8. **Runs.** One dispatch of the heavy and fleet suites on the final head, after the re-record: needed because the change map selects all of both for the two files changed under `src/physics`, and because main's D-64 hash changes with this merge, so the evidence for main, and for W-L's base, has to be made on the new hash; one run serves both.
9. **Not published.** PA-R's merge (`85211073`) is not published: Pages run 46885788790 failed in the journey `stage2-preflight` ("Target crashed" in the runner's browser), the recorded K1-83 / M-PLATFORM-061; PA-R changed no file of the app. Nothing was run again.
