# S20 Phase 4 — four launcher families, and flights nobody has flown

**Phase 4 assessment, 28 December 2026. Draft: two parts are still open.** [S20 §6](../plan/S20-physics-foundation.md) asks each gate for what changed on the site, each model's class with its evidence, what was not reached and why, and the decisions waiting. This follows the [Phase 3 report](S20-gate-phase-3.md). It is written on main `1fdf8023`, by a session that built none of the phase, from the code, the plan, VALIDATION and GitHub. What that session checked for itself is in §4. Brought up to date later the same day, after LV-1's rest was finished in [#375](https://github.com/ROYIN001/Orbitlab/pull/375), a draft that is not merged.

> **Open.** Falcon 9's climb ([#376](https://github.com/ROYIN001/Orbitlab/pull/376)) and Electron's ([#377](https://github.com/ROYIN001/Orbitlab/pull/377)) are drafts, not merged, and still being mended after their reviews. Each has had its one closed exam, and those results are below. Their places stay marked **OPEN** until the last commits are in and the owner has taken or refused them. §6 also asks for the next phase to be planned at this gate. A thread of its own drafts that plan, and it isn't here.

## สรุปสำหรับเจ้าของ

- **สิ่งที่ได้:** ภารกิจสมมุติของจรวด 7 รุ่นมีเส้นทางบินที่ออกแบบให้เอง หัวจรวดไม่เหวี่ยงแรงตอนแยกท่อนแล้วในเกือบทุกเที่ยวบิน สามท่อนล่างของ Angara-A5 ใช้เลขจากเอกสารทางการ และมีจรวดใหม่หนึ่งรุ่นคือ Angara-A5 แบบไม่มีท่อนบน ทุกอย่างอยู่บนเว็บแล้ว (§1)
- **ความใกล้เที่ยวบินจริง:** ในข้อสอบปิดสี่ชุด ความสูงไม่ผ่านเกณฑ์ 10 % สามชุด และผ่านชุดที่สี่ (Starlink) วันนี้บินซ้ำเที่ยวบินเดิม H-IIA, H3 และ PSLV คลาดเฉลี่ย 8 % ในความสูงและ 4 % ในความเร็ว จาก 22 เที่ยว Falcon 9 คลาด 8.5 และ 4 % จาก Starlink 21 เที่ยว ผลบินซ้ำมาจากเที่ยวบินที่เปิดดูแล้ว จึงไม่ใช่ข้อพิสูจน์ใหม่ (§2)
- **ระดับความแม่น:** แผนตั้งเป้าระดับ B (คลาดราว 1 ถึง 5 %) ให้จรวดสี่ตระกูล ยังไม่มีตระกูลใดถึง ส่วนใหญ่อยู่ระดับ C และมีสองรุ่นที่คลาดเกินระดับ C บางช่วง คือ Soyuz-2.1b (ความสูงตอนแยกท่อนกลาง เวลาดับเครื่อง Fregat ครั้งแรก และเวลาทิ้งฝาครอบเมื่อปล่อยจาก Baikonur) กับ Electron (ทั้งช่วงไต่ เทียบกับเที่ยวบินจริง 20 เที่ยวแล้วเร็วเกินไปราว 70 ถึง 83 %) ความสูงของ Soyuz-2.1b และเวลาดับท่อนสองของ Electron ห่างจากเอกสารมากกว่าก่อนเฟสนี้ Falcon 9 เองก็ยังเร็วเกินไปบางช่วงถึง 27 % เมื่อเทียบกับเที่ยวบินปี 2018 ถึง 2019 (§2 และ §3)
- **สองเรื่องใหญ่ที่เคยค้าง ขยับแล้วทั้งคู่ในวันเดียวกัน แต่ยังไม่ขึ้นเว็บ:**
  1. LV-1 แหล่งอ้างอิงของจรวดห้ารุ่นทำเสร็จแล้วในฉบับร่าง #375 เลขของชิ้นส่วน 139 ตัว มีเอกสาร 98 ตัว ติดป้ายว่าเป็นค่าประมาณ 25 ตัว และ 16 ตัวเป็นค่าที่แบบจำลองไม่เคยใช้ มีการทดสอบคุมไว้ ไม่มีเลขใดเปลี่ยน รอคุณอนุญาตรันชุดทดสอบหนักก่อนรวม
  2. LV-2 Soyuz-2.1b ได้เทียบกับกำหนดเวลาและวงโคจรตามแผนของเที่ยวบินจริงเป็นครั้งแรก ท่อนสามแยกช้าไป 5 % และช้ากว่าแผนราว 0.4 ถึง 0.5 กม./วินาที ส่วน Fregat เผาครั้งแรกนานราวสองเท่าของแผน สาเหตุหลักน่าจะเป็นเพราะแอปเติมเชื้อเพลิง Fregat เต็มถังเสมอ เอกสารไม่บอกความสูงตอนแยกท่อนกลาง จึงยังตรวจความสูงที่เกินมา 22 % ไม่ได้
- **ยังเปิดอยู่:** ฉบับร่างสองฉบับที่ยังไม่ขึ้นเว็บ ช่วงไต่ของ Falcon 9 (#376) ผ่านข้อสอบปิดชุดที่ห้า คลาด 2.0 % ทั้งความสูงและความเร็ว จาก Starlink 21 เที่ยว ส่วน Electron (#377) คลาด 8.4 % ในความสูงซึ่งผ่านเกณฑ์ 10 % และ 10.9 % ในความเร็วซึ่งไม่ผ่าน จาก 8 เที่ยว (เดิม 44 และ 83 %)
- **รอคุณตัดสิน อยู่ใน §5:** อนุญาตให้รันชุดทดสอบหนักหนึ่งรอบแล้วรวม #375 หรือไม่ และจะแก้ Briz-M ของ Proton-M ให้เสร็จก่อนเพื่อใช้รอบเดียวกันหรือไม่ ไม่ว่าเลือกทางไหน การปิดเฟสแปลว่ารับระดับ C แทน B ที่แผนตั้งไว้ และรับจุดที่ยังแย่กว่าระดับ C ด้วย

The English text below says everything this summary says.

## 1. What changed on the site

| What a user sees now | Merged | First published by |
|---|---|---|
| **An ascent designed for the mission.** Launch flies a new mission of H-IIA, H3, PSLV-XL, Vega-C, Ariane 64 or Electron many times. It takes the pitch-over that follows the path the vehicle's published flights share. Where that misses the orbit, and always on Electron, it takes the flight that leaves the most propellant. It searches by itself on a computer or a tablet, and at the press of a button on a phone. Crewed and station flights, lessons, saved missions and guidance set by hand keep what they had. With it came new stage, engine and fairing figures for these six, Falcon 9 and Soyuz-2.1b, except PSLV-XL (24 by the change fragment's count). Most are from makers' guides and launch plans; Falcon 9's second stage is from a magazine cited by Wikipedia, and a few engine figures are derived or estimated | [#354](https://github.com/ROYIN001/Orbitlab/pull/354), 23 Dec (off by default), [#356](https://github.com/ROYIN001/Orbitlab/pull/356), 24 Dec | [51607193376](https://github.com/ROYIN001/Orbitlab/actions/runs/51607193376) |
| **Falcon 9 too** | [#360](https://github.com/ROYIN001/Orbitlab/pull/360), 24 Dec | [51644666647](https://github.com/ROYIN001/Orbitlab/actions/runs/51644666647) |
| **The nose hardly swings when a stage lets go.** Over 180 flights of the fleet on the vehicles' own guidance, as a point mass, it dips by at most 5°, where 162 of them dipped by more than 7°. Also, the burns after a designed ascent reach high orbits in six-DOF, and the setting "Loft above insertion" is gone because the plan finds the loft | [#367](https://github.com/ROYIN001/Orbitlab/pull/367), with all of #364, 25 Dec | [51744144866](https://github.com/ROYIN001/Orbitlab/actions/runs/51744144866) |
| **Vandenberg's headings from checked sources.** Starlink's 53° orbits can be flown from there | [#369](https://github.com/ROYIN001/Orbitlab/pull/369), 25 Dec | [51803438939](https://github.com/ROYIN001/Orbitlab/actions/runs/51803438939) |
| **Calmer steering to the lowest inclination a site can reach** (PEG and IGM) | [#365](https://github.com/ROYIN001/Orbitlab/pull/365), 27 Dec | [52054375562](https://github.com/ROYIN001/Orbitlab/actions/runs/52054375562) |
| **Soyuz-2.1b without its last swing, Vega-C without it but for a few payloads (§3), and a search that takes half the time** | [#370](https://github.com/ROYIN001/Orbitlab/pull/370), 27 Dec | [52167727899](https://github.com/ROYIN001/Orbitlab/actions/runs/52167727899) |
| **Angara-A5's three stages on their published figures**, turning by its payload. Transfers that turn the plane wait for the node, on every launcher | [#368](https://github.com/ROYIN001/Orbitlab/pull/368), 27 Dec | [52187131460](https://github.com/ROYIN001/Orbitlab/actions/runs/52187131460) |
| **Angara-A5 without its upper stage, a new vehicle.** The Δv left counts a throttled core. The setup panel always flies a check flight for Falcon Heavy and Angara-A5, and where one is flown its result goes before the margin on paper | [#372](https://github.com/ROYIN001/Orbitlab/pull/372), [#373](https://github.com/ROYIN001/Orbitlab/pull/373), 28 Dec | [52306421377](https://github.com/ROYIN001/Orbitlab/actions/runs/52306421377) |

Also published in these days, and in no gate report before: for a Sun-synchronous orbit the launch windows listed come one a day, each on the orbit's plane, and such a target above about 5,980 km is refused with the reason ([#361](https://github.com/ROYIN001/Orbitlab/pull/361), 24 Dec).

**The phase became wider than its plan.** §5.5 meant profiles fitted to flown missions of four families. On 23 December the owner asked for realistic flights that were never flown, and the brief [S20-LV](../plan/S20-LV.md) widened LV-3 to that. H-IIA, H3, PSLV-XL, Vega-C and Ariane 64, on which §6 plans no realism work in this track, came in with it.

**Figures that existed before and moved.** Nearly every vehicle flies differently since #367, on a new pitch-over or on the plan of the whole burn. The largest moves:

- **Computed payloads**, in Build: Falcon 9 to low orbit 20,031 to 24,862 kg (22,800 published) and to a transfer orbit 6,756 to 9,306 (8,300); Electron 311 to 346 (300); Vega-C 4,371 to 4,095 (3,300), after 5,188 for two days between #367 and #370.
- **Angara-A5 with its Briz-M** carries less to low orbits: 6.4 t to 500 km (6.2 in six-DOF) where it was 10.0, and 3.5 t (3.4) to a Sun-synchronous orbit where it was 7.0. Nothing is published for either. Its stages are 1.2 to 3.1 t heavier at burn-out than the round figures the app had.
- **The Δv left**, until the strap-ons cut off: 440 to 630 m/s more on Angara-A5 with its Briz-M, 250 to 410 on Falcon Heavy, 410 to 610 with its boosters flown home.

The owner approved the table of LV-2 and LV-3 on 23 December ([DECISIONS](../../DECISIONS.md)), and the merges after it in chat.

## 2. What the evidence supports

The classes are the plan's ([S20 §2](../plan/S20-physics-foundation.md)): A, agreement with an independent reference to about 1 %; B, about 1 to 5 %; C, about 5 to 20 %; D, illustrative. The brief gives class B to a vehicle only where every graded row of its held-out flights lies within 5 %, in height and in speed. §4 of the plan aimed at B for the ascent guidance and for the stage data of four families. **Neither reached it. No family is above C, and two vehicles are outside it in places:** Soyuz-2.1b, in its height at the core's separation and in two times beside its OneWeb launches, and Electron, in the whole of its climb. That height, and the cut-off of Electron's second stage, are farther from their documents than before the phase. Single points of Falcon 9 are outside it as well: on the webcasts of 2018 and 2019 the designed ascent is up to 27 % too fast between T+100 s and the first cut-off, and one height at the second stage's cut-off is 24 % over. The column "Before" is the [audit of 26 November](physics-audit-2026-11-26.md), which classed each launcher as the app flew it then; for the last two rows it is the plan's §4. The last column is this session's reading. No audit has classed these models since.

| Model | Before | Evidence from this phase | Reading |
|---|---|---|---|
| Soyuz-2.1a, crew and Progress | B (low) | One fitted scalar for each flight, to its height at the core's separation. All 23 rows of the two published timelines are inside the tolerances in both models, but nine of the thirteen times are inputs and five rows are the orbit the model aims at. Seven rows check it: three heights within 6 % and four times within 1 % | C, close to B. One step under the audit: the heights are nominal and not measured, and two that check are 4 to 6 % off in six-DOF (3 to 6 % as a point mass). A Progress still lifts its nose by 13° (17° as a point mass) |
| Soyuz-2.1b | not determined, C at most | Heights, beside the typical flight in Arianespace's manual, in six-DOF: 177 km at the core's separation where the figure has 144.7 (+22 %; +17 % as a point mass), a climb rate 59 % over in both, speed 5 % under. Times, beside the plans of its OneWeb launches: the third stage's separation 5 % late, the Fregat's ignition 4 % early, its first cut-off 29 to 36 % late, the fairing 28 % early from Baikonur. Speed when the third stage lets go, beside the orbits in the same plans: 6 to 7 % low | C elsewhere; **outside C at the core's separation, at the Fregat's first cut-off and, from Baikonur, at the fairing**. See §3, item 3 |
| Angara-A5 with Briz-M | C, clock only | The three cut-offs are within 1 % of flight 2's plan. Flight 1's heights are within 6 % and speeds within 3 %, in six-DOF, read from a broadcast's animation; none of them set a figure. 5.1 t (5.0 in six-DOF) to the orbit published for 5.2, which is no independent check, since missing it led to the turn by payload. 2.7 t (2.6) to geostationary orbit for 2.8 | C, close to B. Flight 2's separation and fairing times are inputs, so only the burn-outs count |
| Angara-A5 without upper stage | none | 23.7 t (23.5) to 200 km from Plesetsk, where 24.5 and 24 t are published. 24.55 t (24.5) from Vostochny, for 24.5 published. The maker's head gave 22.3 t, without an orbit or a site | C. It has never flown, so no ascent can check it |
| Falcon 9, designed ascent | C | **OPEN.** On the site: the third closed set, 23 flights of many kinds, was failed at 14.6 % in height and 6.1 % in speed, and then shaped the method. The fourth, 21 Starlink flights, was passed at 8.8 and 4.1 %. In #376: a fifth closed set, 21 more Starlink flights, was passed on all six of its terms at 2.0 % in height and 2.0 % in speed, where the site's design has 3.4 and 3.9 on the same flights. These four figures read the broadcast's speed 3 s late and its height 5.4 s late. On its clock as it stands #376 has 7.2 and 3.0 %, the site 7.6 and 4.0. Both sets speak for heavy payloads to low circles only | C. In #376 near B for heavy payloads to low circles: 18 of the 21 flights have every graded row within 5 %, and B asks for all |
| Electron | C | **OPEN.** On the site: beside 20 real flights read from their webcasts today, the designed ascent is 32 and 44 % off in height and 70 and 83 % in speed (12 flights and 8). It flies both stages at full thrust and the real rocket doesn't. The second stage cuts off at T+395 s where a press kit has 538 (−27 %); before the phase it was T+439 s (−18 %), and the guide's 2,000 kg and the published thrust, put in by #356, shortened the burn. In #377: on the 8 flights kept closed, 8.4 % in height and 10.9 % in speed. The bound of 10 %, set beforehand, holds in height and **fails in speed**. One flight of 64 kg is 31.9 % off in speed; the other seven average 7.9 % | Outside C on the site (finding F7). C in #377, at its edge in speed |
| H-IIA, H3, PSLV-XL, designed ascent | C for H-IIA; D for the profiles of H3 and PSLV-XL | 22 closed flights of the second exam: 8.5 % in height and 4.5 % in speed. The exam failed as a whole, and this split without Falcon 9 was made after the opening. 17 of the 22 are PSLV-XL, 4 H-IIA and 1 H3 | C, on flights no one had tuned to; thin for H3 |
| Vega-C, Ariane 64, designed ascent | C (Vega-C low, D above its first stage) | One closed flight each, in the first exam and on the first method: 16.1 and 9.5 % in height, no speeds. Both flights then helped to set today's path | C, not tested by a closed flight |
| PEG and IGM | B | PEG's solution rewritten in #367; IGM's own law is unchanged. Both got a new account of the burns ahead and a wider bound on the turn in #367, and a rate limit on the target plane in #365 ([explicit-plane](explicit-plane.md)). Compared with no independent solution in this phase | Not classed again. The B stood on the code before |
| Stage and engine data, four families | C | On main 21 of the 33 parts have a source in the code, 9 before. In #375, not merged, all of the 139 numbers have a document or are marked: 62 are published first-hand, 25 are estimates | C. See §3, item 2 |

**How the exams went.** Five bounds were fixed before each opening: a mean of at most 10 % in height (L1) and in speed (L2), nearer in height than the vehicle's own guidance on 7 of 10 flights (L3), no flight more than 5 points farther than it (L4), and no orbit lost (L5). No bound was moved. The figures are the point mass's.

| Closed set, opened once | Height | Speed | Result |
|---|---:|---:|---|
| First, 11 flights of six vehicles | 18.6 % | 8.6 % | fails L1 and L4. L3 holds on this scorer (8 of 10) and fails on the brief's second reading (6 of 10) |
| Second, 32 flights of four vehicles | 12.9 % | 8.4 % | fails L1, L4 and L5. The 22 without Falcon 9 are at 8.5 and 4.5 %, a split made after the opening |
| Third, 23 flights of Falcon 9 Block 5 | 14.6 % | 6.1 % | fails L1 and L4 |
| Fourth, 21 Starlink flights, masses estimated | 8.8 % | 4.1 % | every bound holds. Four of the 21 missed their orbit (one does today); L5 says nothing here, since the own guidance reached none |

In six-DOF the heights were 18.7, 11.8, 14.8 and 9.3 %, and the speeds of the last three 8.3, 6.2 and 4.4 %. One flight of the first set, Ariane 64's VA268, had been printed by accident before the opening. No figure of it was used, and without it the height is 19.5 %. The first, second and fourth results were put to the owner with the decision each asked for (DECISIONS). The third, a fail, has no row there: it stands in the summary for the owner in S20-LV and in #360.

**The same flights on today's main.** This session flew all 87 again on `1fdf8023`, as a point mass. The sets are open, so this proves nothing new. It shows that the mean of every set is under the exams' 10 % today, in height and in speed. Some parts of a set are not: the ten older Falcon 9 flights of the second, and in the first H-IIA's three flights in height (11.6 %) and Falcon 9's two in speed (13.1 %).

| Set | Designed ascent, height and speed | The vehicle's own guidance |
|---|---:|---:|
| First, 11 | 8.6, 6.7 % | 21.9, 11.2 % |
| Second, 32 | 9.7, 9.8 % | 24.0, 11.0 % |
| of it H-IIA, H3 and PSLV-XL, 22 | 8.1, 4.0 % | 26.0, 7.6 % |
| of it Falcon 9 of 2017 and 2018, 10 | 13.4, 22.4 % | 19.7, 18.6 % |
| Third, 23 | 9.3, 5.9 % | 16.8, 6.0 % |
| Fourth, 21 | 8.5, 4.0 % | 7.5, 5.2 % |

What follows from it:

- On the 22 flights the page's words, "9 % in height and 4 % in speed", hold. The same note says that the app kept the flight that leaves the most propellant. That is true of Electron, and of the others only where the published path misses the orbit. The note is still to be mended.
- **On Starlink flights Falcon 9's own guidance is now nearer in height than the designed ascent**, on 18 of the 21, since #370 gave it the low first orbit those flights use. The designed ascent is nearer on two. For the last, Starlink 17-12, no design is found at the set's 17.5 t, an estimate known to be too high. In speed the designed ascent is still nearer.
- **The exams' rules against today's own guidance.** L3 holds on the first three sets (8 of the 10 it counts, 28 of 32, 20 of 23) and no longer on the fourth (2 of 21). L4 breaks on two Falcon 9 flights of 2017, CRS-12 and OTV-5.
- **The ten Falcon 9 flights of 2017 and 2018** are 22 % off in speed, all of them too fast in the app. They were Block 4, which climbed more slowly, and the app has Block 5 only. The path taken from the flights of 2025 and 2026 (#360) added to it: at the opening they were 17 % off. The speed of the whole second set went from 8.4 to 9.8 % by it.

**The published timelines, on today's main.** Twelve flights of eleven vehicles, on the vehicles' own guidance: 79 of 108 rows agree as a point mass, 77 in six-DOF. On designed ascents 49 of 58 do, and 48 in six-DOF. Of the five Falcon 9 webcasts, on its own guidance, 52 of 66 rows agree, and 50 in six-DOF. On the designed ascent, which Launch flies, four of the webcasts can be flown: 38 of their 52 rows agree in either model, against 41 on the own guidance as a point mass and 38 in six-DOF. VALIDATION doesn't have the counts on the designed ascent yet.

## 3. What was not reached, and why

**Parts of the plan that are missing.**

1. **Class B, for any of the four families.** Of Soyuz-2.1b's climb no flight's heights were found, only planned times and orbits (item 3). Electron's were found today, and the first closed exam on them leaves it at the edge of C (item 5). Angara-A5 has one, from a television animation. Soyuz-2.1a has two flights, and each set one figure of its own. Falcon 9 has enough flights, and the model isn't near enough. All the closed sets are spent, the fifth of Falcon 9 and Electron's as well, so a later claim needs new flights.
2. **LV-1: finished in a draft, not on main.** The plan asks for "every number with its source or an estimate flag". On main 12 of the 33 parts of the five vehicles still say "not cited in the data", where 24 did, and no test holds a ledger (M-PHYSICS-040, M-ORBIT-043). [#375](https://github.com/ROYIN001/Orbitlab/pull/375) does the rest. It has one row for each of the 139 numbers of those parts:

   | Mark in the ledger of #375 | Numbers |
   |---|---:|
   | published by the maker, the operator, an agency or in an official document | 62 |
   | printed only by others (Wikipedia, GCAT, RussianSpaceWeb) | 20 |
   | worked out from printed numbers, with the arithmetic | 16 |
   | an estimate, and the part's own text says so | 25 |
   | never used: the sea-level pair of engines that light only in vacuum | 16 |

   A new test keeps numbers, ledger and the cards in Build together. No number changes, so no flight moves. Two files it edits, `src/data/parts.ts` and a comment in `src/physics/rigid/escape.ts`, are inside the heavy suite's hash, so it still asks for a heavy and fleet run, on the owner's word (§5, item 1).

   **The sources disagree with the app in places.** #375 lists the twelve main cases in its VALIDATION §8 and changes none, since that would change flights. Among them: the lowest throttle of the two Merlins, 57 and 64 % from SpaceX's printed thrusts where the app has 40; both masses of Electron's first stage and the empty mass of its second, estimates that a thesis and GCAT put elsewhere; the 311 s of its Rutherford engine, which the maker prints without a pressure and the app takes for sea level, with 343 in vacuum; the Briz-M's propellant, 18.8 t at most by the tank loads of Angara's environmental statement where the app has ILS's 19.8; and Angara's fairing, 17.7 m and 2,280 kg in one section of that statement where the app has 15 m and the 2,000 kg of its mass table.

   **The ledger holds parts only.** What is set on the vehicle is outside it, for all five: how many engines, separation times, throttle programmes, acceleration limits, landing reserves, what is dropped in flight. Of these, Falcon 9's throttle rule (22 kPa, 75 %), its acceleration limit and its landing reserves have no published source. Comments in the code say how the rule and one reserve were chosen.

   The brief also took five more vehicles into LV-1. There 10 of 12 parts of PSLV-XL, 3 of 7 of H3, 3 of 7 of Ariane 64 and 1 of 7 of H-IIA still say "not cited", whole or in part. Vega-C has none left.
3. **Soyuz-2.1b beside its flights: compared for the first time, and its upper half is off** (LV-2, M-PHYSICS-049). VALIDATION §4 leaves it out with five other vehicles, because no flight's own timeline with its payload was reachable or the only source was third-hand. For Soyuz-2.1b that no longer holds. Starsem's launch kits for its OneWeb launches print the payload, the times and, in a picture on page 11, the orbits. All of these are plans and not measurements. This session flew two of the missions in both models: [ST27](https://www.starsem.com/news/images/ST27-launch-kit_EN.pdf) from Baikonur with 5,689 kg and [ST29](https://www.starsem.com/news/images/ST29-launchkit-EN.pdf) from Vostochny with 5,810 kg, each to a circle of 450 km at 87.4°. ST28 has ST27's times; ST30 to ST33 have ST29's within 2 s.

   | Seconds after lift-off | ST27 | App | ST29 | App |
   |---|---:|---:|---:|---:|
   | strap-ons off (an input of the app) | 118 | 118 | 118 | 118 |
   | fairing off (an input) | 290 | **208** | 215 | 208 |
   | core off (an input) | 288 | 288 | 288 | 288 |
   | third stage off | 563 | 592 | 562 | 592 |
   | Fregat lights | 623 | 595 | 622 | 595 |
   | Fregat's first cut-off | 874 | **1,182 / 1,191** | 929 | **1,201 / 1,211** |

   Two figures in a cell are the point mass and six-DOF; bold is outside the tolerance the repository's timelines use (3 s or 10 %, whichever is more).

   - **The three inputs** come from Arianespace's manual. The core's and the strap-ons' times fit both sites. The fairing's fits Vostochny only, and the app has one time for every site.
   - **The third stage** lets go 5 % late. The app burns it dry, to T+590 s, where Arianespace's figure cuts it off at 558.6 s. Even so it is 0.42 to 0.51 km/s too slow: it leaves the Fregat on a path of about -2,490 to -2,560 by 221 to 230 km, where the plans have -1,390 × 191 km (ST27) and -1,709 × 249 km (ST29).
   - **The Fregat** lights 3 s later, a fixed delay in the data, where the plans wait 60 s. The two errors partly cancel, so its ignition is only 4 % early. Its first burn lasts 587 to 615 s where the plans have 251 and 307 s, and ends in a circle of 200 km where theirs ends in a transfer orbit of 140 to 150 by about 425 km. The app is in a transfer orbit at T+1,244 to 1,280 s, 36 to 44 % late.
   - **The likely main cause is the Fregat's load.** The app always fills it, with 5,250 kg. The kits print no load, but with the app's engine figures their orbits and burn lengths leave room for at most about 2.4 t (ST27) and 2.6 t (ST29). A trial flight with 2.4 t, as a point mass, cuts off at T+713 and 725 s, in the transfer orbit at once and now too early. So the load and the third stage's cut-off want mending together. That is a change of the model, and it isn't made here.
   - **No kit prints the height at the core's separation, so that is still unchecked by a flight.** Beside Arianespace's figure it got worse with #370 (worked out on 25 December, on the site since the 27th), when the core left a programme made for a crew: from 1 % over to 22 % over, while the nose, which had risen by 24°, stopped rising. A lower target orbit explains part of it (13 % over at 180 km).

   No test holds any of this yet, and VALIDATION doesn't have it. Writing both is part of §5, item 1.
4. **OPEN: Falcon 9, #376.** Its thread read 44 open flights second by second. The broadcast's clock runs ahead of the motion it shows, by 3 s in speed and 5.4 s in height, which explains most of what looked like a fast early climb. The rest was the model's. The draft gives the throttle through the speed of sound by payload, a limit of 3.8 g, 7.6 % of the load kept for a drone ship where it had 12, lower first cut-offs, and Starlink's fairing nearly 30 s earlier, as SpaceX prints it. No mass, thrust or specific impulse is changed. The exam was of `4ffb14d2`. A later change, which brings the nose back to the airflow before the first stage cuts off, is no part of that proof. It answers a fault that is on the site now: in six-DOF some designed Falcon 9 flights turn over after the first stage cuts off, and in strong wind they break up. With the change the nose turns 7° in calm air where it turned 290, and still 85° in the reference crosswind and 367° in shear. Left open there: the second stage stays 100 to 170 m/s slow until its cut-off, no closed flight with a light payload has been tried, and Starlink 17-10, listed at an estimated 17.5 t, reaches no orbit before or after.
5. **OPEN: Electron, #377.** No flight with heights or speeds had been found by 24 December. Today its thread found recordings of 34 flights that show both. 25 have a known payload on today's version of the rocket, and a rule written first kept 12 of them closed; 8 of those had enough readings to grade. They answer finding F7: the second stage carries the guide's 2,000 kg and is throttled, to 72 % and then to 59 %, and the first stage flies at 69 to 84 %. No document says either. The draft also takes the kick stage's propellant from 150 to 20 kg, an estimate. What gets worse: the payload that Build computes for a low orbit goes from 346 to 439 kg, where 300 are published, since that figure is still flown at full thrust. In six-DOF the examined version lost the orbit of one of its 12 closed flights; that was mended after the exam and is no proof. An independent review then found more to mend, an engine lost early in the flight among it, so the version that ships will be flown on the same flights again.
6. **Parts of the brief S20-LV.** A vehicle built in the app can't ask for a designed ascent. The computed payload ratings and Build's review fly the standard ascent and not the designed one. So does the check before launch until the mission's own ascent has been found, and on a computer that search starts only when Launch is pressed. The bounds on angle, q·α and turn rate in six-DOF were measured and reject no candidate. For the start of the solid motors' taper on PSLV no thrust curve was found, so it stays an estimate chosen because flights fit it. H3's core doesn't fly JAXA's throttling to 66 %.

**LV-4 is complete**, and with it M-PHYSICS-048 for Angara-A5. **The other corrections the plan names for LV-2** are in the code: Falcon 9's second stage at 4,000 and 107,500 kg, lit 11 s after the first cuts off; Electron's engine at 24.91 kN, its kick stage at 40 kg, its fairing at 44 kg and off at T+184 s, and its separation times. So are most of those the brief added: Soyuz-2.1b's third stage at 25,400 kg, the Fregat at 920 kg empty, the ST fairing, Angara-A5's core and URM-2, and H3's masses. Not in are H3's throttling and the solids' taper (item 6), and Angara's fairing, which keeps its old length. Of what the audit of 1 October accepted for Falcon 9, five things are not in either: the Merlins' lowest throttle (57 and 64 %, the app has 40), the only one of the five that a flight uses; the two engines' source texts (written in #375); rows for Falcon 9 in VALIDATION's register; the published ignition of the second stage, which PHYSICS and `tests/fleet-defaults.test.ts` still give as MECO + 7 s where the guide has 11; and the text on a 33 kPa peak.

**Limits of what was built.**

- **The three-stage Angara-A5** reaches circles of 200 to 300 km only. Its third stage burns once.
- **Falcon Heavy** has no flight of its present block with published heights (the broadcast of its 2018 demonstration has them, on older hardware), so it keeps its own guidance. One of the eight rows of its timeline agrees. Its centre core lands 1,159 km out where 967 were flown.
- **Some flights still end off their plane** with propellant left: Soyuz-2.1b from Plesetsk to the station's plane or to 53°, at some payloads, and Falcon Heavy from the Cape with 6.3 t to one inclined transfer orbit (VALIDATION, F18). Soyuz-2.1a isn't check-flown under 90 % of its rating, so one Sun-synchronous mission is called ready and misses.
- **H3 F3**, on its designed ascent, is still 19 % low at stage separation and 23 % at the second stage's ignition, against JAXA's plan. **PSLV's** coast before its last stage is shorter than published. **Vega-C** with 1,375 to 1,425 kg to a Sun-synchronous orbit still swings by 8 to 19° on five designed ascents.
- **Rows that agreed before the phase and no longer do**, on the vehicles' own guidance and all pinned by name, as §6 asks: four rows of PSLV-C52; H3 F3's fairing time as a point mass; and six rows of the Falcon 9 webcasts at the thrust the app flies, where eight others came in (four in six-DOF, where one came in). Vega-C misses six times of Avio's manual, a reference that this phase brought in, since the model drops its first stage as it burns out. Angara-A5 no longer takes 6.1 t to a Sun-synchronous orbit.
- **Proton-M's Briz-M** keeps a tank that the real one drops (§5, item 1).
- **P120C's thrust curve** (Vega-C, Ariane 64) is drawn in a paper, EUCASS2023-096, that this environment can't open. The owner was asked for it on 23 December, in the thread of the LV work.

**The records are behind.** On main 92 change fragments wait to be folded, where 79 did at the last gate, and this pull request and #375 add one each. The register still shows M-PHYSICS-040, the ledger for all 25 vehicles, as `open`, where it is partly done. DECISIONS has no row for the owner's answers on #367, #369, #370, #372 and #373; they stand in the commit messages. This pull request adds the state to HANDOVER-S20 and folds nothing.

## 4. Checks

**At this gate, by this session.** On main `1fdf8023`, with Node 22.24.0 where the reference is 22.23.3:

- the source of every part of the five vehicles, listed by a script on main and on `084b0843`, the main before the phase;
- the twelve timelines and the five webcasts, in the point mass and in six-DOF;
- the 87 flights of the four sets on the designed ascent and on the vehicle's own guidance, with the exams' own scorers. The Falcon 9 thread had flown the 44 designed ones of the last two sets the same day; the two readings are the same to the bit;
- Soyuz-2.1b beside Arianespace's figure, and the three-stage Angara-A5 with its heaviest payloads (23.7 t reach 200 km from Plesetsk, 23.8 don't);
- the published site: its build is `1fdf802`, and the journey `lv-designed-ascent` passes on it;
- #375 at `9d2ebef9`: its test `tests/sources.test.ts` passes (4 of 4), `src/data/parts.ts` differs from main's in the source text of 27 parts and in nothing else, and none of the 33 parts says "not cited". Its heavy and fleet suites have not run;
- Soyuz-2.1b on the missions of ST27 and ST29, in both models, beside Starsem's kits. The kits of ST28 and ST30 to ST33 were read for the same times. A trial with less propellant in the Fregat was flown in a scratch copy;
- the fifth Falcon 9 exam, scored again from its opened file (sha256 `6b638bee…`, as posted before the opening) with the thread's scorer and with one written here from the terms: the same means. Electron's table, printed again from the rows in #377; its closed file has the sha256 its rule names. Neither exam's flights were flown again here.

The closed sets were not flown again in six-DOF. No held-out set of this session's own was made. Independent checkers then tried to refute this report's figures against the code, the records and GitHub, in three rounds, the last on what was added after #375 and Starsem's kits; what they found is mended here.

**CI and the long suites.** The heavy and fleet run [52282853164](https://github.com/ROYIN001/Orbitlab/actions/runs/52282853164) passed, all 45 jobs, on the very tree that was merged as `65de6ba2`. #373 after it changes two test files and a fragment. So the long suites cover all of the phase as it stands.

**Runs.** The plan allowed heavy and fleet four times in the whole track, once for this phase. Phase 4 started fourteen: eleven passed, one stopped at its plan before any suite ran, and two failed on real misses, Falcon Heavy to 500 km on both and one of 40 dispersed Falcon 9 flights. Both were mended by the work of #364, merged with #367. The weekly run on main of 27 December, before #372, passed as well; it holds the heavy suite only.

**Publishing.** Three of this phase's merges did not publish on their own first run: #356 (two unit tests over their time limits, and a browser journey whose payload Soyuz-2.1b no longer carries on its published masses), #360 and #372 (one unit test each, over its time limit on a slow runner, and over it again when the run was repeated). Each was published by a later run within a day.

**How the packages were held.** The exams' flights were gathered by a separate seat, and a second scorer written from the terms alone gave the same verdict on each set. #365, #367, #368, #370 and #372 each had independent reviews.

## 5. Decisions waiting

1. **One heavy and fleet run, and #375 merged after it** (§3, items 2 and 3). ก. first mend Proton-M's Briz-M and write Soyuz-2.1b's planned times into the tests and VALIDATION, then run once on the three together and merge them if it passes (recommended). If one of them fails, #375 needs a run of its own. / ข. run #375 now, by itself, and merge it if it passes. It is ready. The other two stay named work and ask for a run later. The Briz-M: the real stage drops its ring tank and the app's keeps it aboard, as Angara-A5's did until #368, which left Proton-M's for the owner. Proton-M's figures before and after go to the owner in a table first. #368 left the stage's propellant for the owner too (19.8 t in the app, 18.8 at most in the statement); this item doesn't touch it, because it would move Angara-A5 as well.

Not in item 1, and named work: the five vehicles that the brief added to LV-1; the twelve main cases that #375 lists, where a document disagrees with the app or leaves it in doubt; and Soyuz-2.1b's Fregat load, third-stage cut-off and fairing time by site.

Closing the phase means accepting class C where the plan aimed at B for the four families, and less than C in the places §2 names for Soyuz-2.1b and Electron, and at single points of Falcon 9 unless its thread mends them, whichever is chosen. This report recommends that. For Angara-A5 what is missing is flight data. For Soyuz-2.1b it is the model of its upper half, and a flight's height at the core's separation. For Falcon 9 and Electron it is the model, and #376 and #377 mend most of it.

#376 and #377 change what the heavy and fleet suites cover, so they need a run as well. Whether to take each change is asked with its own table of figures; the run is then asked once for everything taken.

The report is final only when the two open parts are closed.
