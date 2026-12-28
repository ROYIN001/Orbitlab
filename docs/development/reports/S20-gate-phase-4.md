# S20 Phase 4 — four launcher families, and flights nobody has flown

**Phase 4 assessment, 28 December 2026. Draft: two parts are still open.** [S20 §6](../plan/S20-physics-foundation.md) asks each gate for what changed on the site, each model's class with its evidence, what was not reached and why, and the decisions waiting. This follows the [Phase 3 report](S20-gate-phase-3.md). It is written on main `1fdf8023`, by a session that built none of the phase, from the code, the plan, VALIDATION and GitHub. What that session checked for itself is in §4.

> **Open.** Falcon 9's climb and Electron's flight data are being worked on now, each in a thread of its own. Their places are marked **OPEN** below and are filled when those threads report. §6 also asks for the next phase to be planned at this gate. A thread of its own drafts that plan, and it isn't here.

## สรุปสำหรับเจ้าของ

- **สิ่งที่ได้:** ภารกิจสมมุติของจรวด 7 รุ่นมีเส้นทางบินที่ออกแบบให้เอง หัวจรวดไม่เหวี่ยงแรงตอนแยกท่อนแล้วในเกือบทุกเที่ยวบิน สามท่อนล่างของ Angara-A5 ใช้เลขจากเอกสารทางการ และมีจรวดใหม่หนึ่งรุ่นคือ Angara-A5 แบบไม่มีท่อนบน ทุกอย่างอยู่บนเว็บแล้ว (§1)
- **ความใกล้เที่ยวบินจริง:** ในข้อสอบปิดสี่ชุด ความสูงไม่ผ่านเกณฑ์ 10 % สามชุด และผ่านชุดที่สี่ (Starlink) วันนี้บินซ้ำเที่ยวบินเดิม H-IIA, H3 และ PSLV คลาดเฉลี่ย 8 % ในความสูงและ 4 % ในความเร็ว จาก 22 เที่ยว Falcon 9 คลาด 8.5 และ 4 % จาก Starlink 21 เที่ยว ผลบินซ้ำมาจากเที่ยวบินที่เปิดดูแล้ว จึงไม่ใช่ข้อพิสูจน์ใหม่ (§2)
- **ระดับความแม่น:** แผนตั้งเป้าระดับ B (คลาดราว 1 ถึง 5 %) ให้จรวดสี่ตระกูล ยังไม่มีตระกูลใดถึง ส่วนใหญ่อยู่ระดับ C และมีสองจุดที่คลาดเกินระดับ C คือความสูงตอนแยกท่อนกลางของ Soyuz-2.1b กับเวลาดับเครื่องท่อนสองของ Electron ทั้งสองจุดห่างจากเอกสารมากกว่าก่อนเฟสนี้ Falcon 9 เองก็ยังเร็วเกินไปบางช่วงถึง 27 % เมื่อเทียบกับเที่ยวบินปี 2018 ถึง 2019 (§2 และ §3)
- **ยังไม่ครบตามแผนสองเรื่องใหญ่:**
  1. LV-1 ค่าของจรวดห้ารุ่น 12 จาก 33 ชิ้นยังไม่มีแหล่งอ้างอิงในโค้ด (เดิม 24) ในนั้น 10 ชิ้นหาแหล่งพบแล้วแต่ยังไม่ได้ใส่
  2. LV-2 Soyuz-2.1b ยังไม่เคยเทียบกับเที่ยวบินจริงเลย และเมื่อเทียบกับกราฟในคู่มือของ Arianespace ความสูงตอนแยกท่อนกลางสูงเกินไป 22 %
- **ยังเปิดอยู่:** ช่วงไต่ของ Falcon 9 และข้อมูลเที่ยวบินของ Electron
- **รอคุณตัดสินสองเรื่อง อยู่ใน §5:** ทำสองเรื่องที่ค้างให้ครบก่อนปิดเฟสหรือเก็บเป็นงานค้าง และจะแก้ Briz-M ของ Proton-M ไปพร้อมกันหรือไม่ ไม่ว่าเลือกทางไหน การปิดเฟสแปลว่ารับระดับ C แทน B ที่แผนตั้งไว้ และรับจุดที่ยังแย่กว่าระดับ C ด้วย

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

The classes are the plan's ([S20 §2](../plan/S20-physics-foundation.md)): A, agreement with an independent reference to about 1 %; B, about 1 to 5 %; C, about 5 to 20 %; D, illustrative. The brief gives class B to a vehicle only where every graded row of its held-out flights lies within 5 %, in height and in speed. §4 of the plan aimed at B for the ascent guidance and for the stage data of four families. **Neither reached it. No family is above C, and two parts are outside it:** Soyuz-2.1b at its core's separation, and Electron's second stage. Both are farther from their documents than before the phase. Single points of Falcon 9 are outside it as well: on the webcasts of 2018 and 2019 the designed ascent is up to 27 % too fast between T+100 s and the first cut-off, and one height at the second stage's cut-off is 24 % over. The column "Before" is the [audit of 26 November](physics-audit-2026-11-26.md), which classed each launcher as the app flew it then; for the last two rows it is the plan's §4. The last column is this session's reading. No audit has classed these models since.

| Model | Before | Evidence from this phase | Reading |
|---|---|---|---|
| Soyuz-2.1a, crew and Progress | B (low) | One fitted scalar for each flight, to its height at the core's separation. All 23 rows of the two published timelines are inside the tolerances in both models, but nine of the thirteen times are inputs and five rows are the orbit the model aims at. Seven rows check it: three heights within 6 % and four times within 1 % | C, close to B. One step under the audit: the heights are nominal and not measured, and two that check are 4 to 6 % off in six-DOF (3 to 6 % as a point mass). A Progress still lifts its nose by 13° (17° as a point mass) |
| Soyuz-2.1b | not determined, C at most | No flight. Beside the typical flight in Arianespace's manual, in six-DOF: 177 km at the core's separation where the figure has 144.7 (+22 %; +17 % as a point mass), a climb rate 59 % over in both, speed 5 % under | C elsewhere; **outside C at the core's separation**. See §3, item 3 |
| Angara-A5 with Briz-M | C, clock only | The three cut-offs are within 1 % of flight 2's plan. Flight 1's heights are within 6 % and speeds within 3 %, in six-DOF, read from a broadcast's animation; none of them set a figure. 5.1 t (5.0 in six-DOF) to the orbit published for 5.2, which is no independent check, since missing it led to the turn by payload. 2.7 t (2.6) to geostationary orbit for 2.8 | C, close to B. Flight 2's separation and fairing times are inputs, so only the burn-outs count |
| Angara-A5 without upper stage | none | 23.7 t (23.5) to 200 km from Plesetsk, where 24.5 and 24 t are published. 24.55 t (24.5) from Vostochny, for 24.5 published. The maker's head gave 22.3 t, without an orbit or a site | C. It has never flown, so no ascent can check it |
| Falcon 9, designed ascent | C | **OPEN.** As of today: the third closed set, 23 flights of many kinds, was failed at 14.6 % in height and 6.1 % in speed, and then shaped the method. The fourth, 21 Starlink flights, was passed at 8.8 and 4.1 %. It speaks for heavy payloads to low circles only | C until the thread reports |
| Electron | C | **OPEN.** As of today: four of the six rows of one press kit agree. One of them, the fairing's time, is an input, and the first stage's three are 9 % early. The second stage cuts off at T+395 s where the kit has 538 (−27 %). Before the phase it was T+439 s (−18 %), and the first stage 4 % early: the guide's 2,000 kg and the published thrust, put in by #356, shortened both burns | C for the first stage; the second stage is outside C (finding F7) |
| H-IIA, H3, PSLV-XL, designed ascent | C for H-IIA; D for the profiles of H3 and PSLV-XL | 22 closed flights of the second exam: 8.5 % in height and 4.5 % in speed. The exam failed as a whole, and this split without Falcon 9 was made after the opening. 17 of the 22 are PSLV-XL, 4 H-IIA and 1 H3 | C, on flights no one had tuned to; thin for H3 |
| Vega-C, Ariane 64, designed ascent | C (Vega-C low, D above its first stage) | One closed flight each, in the first exam and on the first method: 16.1 and 9.5 % in height, no speeds. Both flights then helped to set today's path | C, not tested by a closed flight |
| PEG and IGM | B | PEG's solution rewritten in #367; IGM's own law is unchanged. Both got a new account of the burns ahead and a wider bound on the turn in #367, and a rate limit on the target plane in #365 ([explicit-plane](explicit-plane.md)). Compared with no independent solution in this phase | Not classed again. The B stood on the code before |
| Stage and engine data, four families | C | 21 of 33 parts have a source in the code, 9 before | C. See §3, item 2 |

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

1. **Class B, for any of the four families.** No flight of Soyuz-2.1b with heights was found. Electron's were found today, and one flight has been compared so far (item 5). Angara-A5 has one, from a television animation. Soyuz-2.1a has two flights, and each set one figure of its own. Falcon 9 has enough flights, and the model isn't near enough. All four closed sets are spent, so a later claim needs new flights.
2. **LV-1, in part.** The plan asks for "every number with its source or an estimate flag". There is no ledger in the repository, and no test that would hold one (M-PHYSICS-040, M-ORBIT-043). In the code 12 of the 33 parts of the five vehicles still say "not cited in the data", where 24 did:

   | Vehicle | Parts without a source | Before |
   |---|---|---:|
   | Soyuz-2.1a | the third stage and its RD-0110 | 2 of 8 |
   | Soyuz-2.1b | RD-0124 and the Fregat's S5.92 | 5 of 9 |
   | Angara-A5 | Briz-M, its S5.98M, the fairing | 8 of 8 |
   | Falcon 9 | Merlin 1D, Merlin Vacuum, the fairing | 4 of 5 |
   | Electron | the first stage and the Curie engine | 5 of 7 |

   The rows add to 37 because the two Soyuz share four parts. For ten of the twelve a source was found in this phase or before it and never written into the part's own source text: in a working ledger of 23 December, in the [audit of 1 October](../../history/audit-2026-10-01-flight-profile.md) and in VALIDATION's F17. The Falcon 9 fairing has a published size and no published mass. Electron's first-stage propellant is reckoned from its lift-off mass, and its empty mass is an estimate.

   Some of the sources disagree with the app:

   - the third stage of Soyuz-2.1a: 2,490 to 2,710 kg empty; the app has Starsem's 2,410;
   - the RD-0124: 297.9 kN in Arianespace's manual; the app has 294.3, RussianSpaceWeb's figure;
   - the lowest throttle of the two Merlins: 57 and 64 % in SpaceX's guide; the app has 40;
   - Angara's fairing: 17.7 m and 2,280 kg in one section of the statement; the app has 15 m and the 2,000 kg of its mass table;
   - the Briz-M: at most 18.8 t of propellant in the statement, the app has 19.8; 2,500 kg empty in ILS's guide, 2,370 on ILS's page and in the app.

   Falcon 9's throttle rule (22 kPa, 75 %), its acceleration limit and its landing reserves have no published source either. Comments in the code say how the rule and one reserve were chosen.

   The brief also took five more vehicles into LV-1. There 10 of 12 parts of PSLV-XL, 3 of 7 of H3, 3 of 7 of Ariane 64 and 1 of 7 of H-IIA still say "not cited", whole or in part. Vega-C has none left.
3. **Soyuz-2.1b's first comparison with a flight** (LV-2, M-PHYSICS-049). It was not made. `tests/validation/reference-data.ts` has no Soyuz-2.1b, and VALIDATION §4 says why: no flight's own timeline with its payload could be reached, or only third-hand. The one check, against a figure in Arianespace's manual, is held by no test. It got worse with #370 (worked out on 25 December, on the site since the 27th), when the core left a programme made for a crew: the height at the core's separation went from 1 % over to 22 % over, while the nose, which had risen by 24°, stopped rising. A lower target orbit explains part of it (13 % over at 180 km). Spaceflight Now printed launch timelines for the Galileo launches on this rocket, by a search made here. The site refuses automated reading, so no figure of them was used. Those launches flew from Kourou with a larger Fregat than the app's.
4. **OPEN: Falcon 9.** The thread at work has found so far, on Starlink flights: the fairing leaves nearly 30 s late against SpaceX's press kits, and the second stage flies about 7 km too high and 4 % too slow against the broadcasts. With 4 to 7 t and the booster landing on a ship the first stage cuts off about 4 to 6 s early; on light flights whose booster returns to land it is within 2 s. Most of what looked like a fast early climb is the broadcast's clock, which runs some 3 s ahead of the motion it shows. Read so, today's designed ascents are 4.8 % off in height and 3.7 % in speed on the fourth set, 5.4 and 4.1 % on the third; of the fast climb 4 to 7 % of the height is left at T+90 s, 1 to 2 % at T+120 s and nothing at T+150 s.
5. **OPEN: Electron.** No flight with heights or speeds had been found by 24 December. Today its thread found recordings of more than 30 flights that show both, and split 25 of them, 13 to work on and 12 kept closed. The first one read says that the app's Electron accelerates too hard and that its second stage stops more than two minutes early. At its published thrust the second stage's published 2,000 kg last 261 s, where the press kit gives it 387, and no source says how it throttles (F7).
6. **Parts of the brief S20-LV.** A vehicle built in the app can't ask for a designed ascent. The computed payload ratings and Build's review fly the standard ascent and not the designed one. So does the check before launch until the mission's own ascent has been found, and on a computer that search starts only when Launch is pressed. The bounds on angle, q·α and turn rate in six-DOF were measured and reject no candidate. For the start of the solid motors' taper on PSLV no thrust curve was found, so it stays an estimate chosen because flights fit it. H3's core doesn't fly JAXA's throttling to 66 %.

**LV-4 is complete**, and with it M-PHYSICS-048 for Angara-A5. **The other corrections the plan names for LV-2** are in the code: Falcon 9's second stage at 4,000 and 107,500 kg, lit 11 s after the first cuts off; Electron's engine at 24.91 kN, its kick stage at 40 kg, its fairing at 44 kg and off at T+184 s, and its separation times. So are most of those the brief added: Soyuz-2.1b's third stage at 25,400 kg, the Fregat at 920 kg empty, the ST fairing, Angara-A5's core and URM-2, and H3's masses. Not in are H3's throttling and the solids' taper (item 6), and Angara's fairing, which keeps its old length. Of what the audit of 1 October accepted for Falcon 9, five things are not in either: the Merlins' lowest throttle (57 and 64 %, the app has 40), the only one of the five that a flight uses; the two engines' source texts; rows for Falcon 9 in VALIDATION's register; the published ignition of the second stage, which PHYSICS and `tests/fleet-defaults.test.ts` still give as MECO + 7 s where the guide has 11; and the text on a 33 kPa peak.

**Limits of what was built.**

- **The three-stage Angara-A5** reaches circles of 200 to 300 km only. Its third stage burns once.
- **Falcon Heavy** has no flight of its present block with published heights (the broadcast of its 2018 demonstration has them, on older hardware), so it keeps its own guidance. One of the eight rows of its timeline agrees. Its centre core lands 1,159 km out where 967 were flown.
- **Some flights still end off their plane** with propellant left: Soyuz-2.1b from Plesetsk to the station's plane or to 53°, at some payloads, and Falcon Heavy from the Cape with 6.3 t to one inclined transfer orbit (VALIDATION, F18). Soyuz-2.1a isn't check-flown under 90 % of its rating, so one Sun-synchronous mission is called ready and misses.
- **H3 F3**, on its designed ascent, is still 19 % low at stage separation and 23 % at the second stage's ignition, against JAXA's plan. **PSLV's** coast before its last stage is shorter than published. **Vega-C** with 1,375 to 1,425 kg to a Sun-synchronous orbit still swings by 8 to 19° on five designed ascents.
- **Rows that agreed before the phase and no longer do**, on the vehicles' own guidance and all pinned by name, as §6 asks: four rows of PSLV-C52; H3 F3's fairing time as a point mass; and six rows of the Falcon 9 webcasts at the thrust the app flies, where eight others came in (four in six-DOF, where one came in). Vega-C misses six times of Avio's manual, a reference that this phase brought in, since the model drops its first stage as it burns out. Angara-A5 no longer takes 6.1 t to a Sun-synchronous orbit.
- **Proton-M's Briz-M** keeps a tank that the real one drops (§5, item 2).
- **P120C's thrust curve** (Vega-C, Ariane 64) is drawn in a paper, EUCASS2023-096, that this environment can't open. The owner was asked for it on 23 December, in the thread of the LV work.

**The records are behind.** On main 92 change fragments wait to be folded, where 79 did at the last gate, and this pull request adds one. The register still shows M-PHYSICS-040, the ledger for all 25 vehicles, as `open`, where it is partly done. DECISIONS has no row for the owner's answers on #367, #369, #370, #372 and #373; they stand in the commit messages. This pull request adds the state to HANDOVER-S20 and folds nothing.

## 4. Checks

**At this gate, by this session.** On main `1fdf8023`, with Node 22.24.0 where the reference is 22.23.3:

- the source of every part of the five vehicles, listed by a script on main and on `084b0843`, the main before the phase;
- the twelve timelines and the five webcasts, in the point mass and in six-DOF;
- the 87 flights of the four sets on the designed ascent and on the vehicle's own guidance, with the exams' own scorers. The Falcon 9 thread had flown the 44 designed ones of the last two sets the same day; the two readings are the same to the bit;
- Soyuz-2.1b beside Arianespace's figure, and the three-stage Angara-A5 with its heaviest payloads (23.7 t reach 200 km from Plesetsk, 23.8 don't);
- the published site: its build is `1fdf802`, and the journey `lv-designed-ascent` passes on it.

The closed sets were not flown again in six-DOF. No held-out set of this session's own was made. Independent checkers then tried to refute this report's figures against the code, the records and GitHub, in two rounds; what they found is mended here.

**CI and the long suites.** The heavy and fleet run [52282853164](https://github.com/ROYIN001/Orbitlab/actions/runs/52282853164) passed, all 45 jobs, on the very tree that was merged as `65de6ba2`. #373 after it changes two test files and a fragment. So the long suites cover all of the phase as it stands.

**Runs.** The plan allowed heavy and fleet four times in the whole track, once for this phase. Phase 4 started fourteen: eleven passed, one stopped at its plan before any suite ran, and two failed on real misses, Falcon Heavy to 500 km on both and one of 40 dispersed Falcon 9 flights. Both were mended by the work of #364, merged with #367. The weekly run on main of 27 December, before #372, passed as well; it holds the heavy suite only.

**Publishing.** Three of this phase's merges did not publish on their own first run: #356 (two unit tests over their time limits, and a browser journey whose payload Soyuz-2.1b no longer carries on its published masses), #360 and #372 (one unit test each, over its time limit on a slow runner, and over it again when the run was repeated). Each was published by a later run within a day.

**How the packages were held.** The exams' flights were gathered by a separate seat, and a second scorer written from the terms alone gave the same verdict on each set. #365, #367, #368, #370 and #372 each had independent reviews.

## 5. Decisions waiting

1. **What is left of LV-1 and LV-2** (§3, items 2 and 3). ก. finish both before the phase closes, beside the two open parts: the found sources written into the code, the rest marked as estimates, a test that holds it, and Soyuz-2.1b flown against a real flight's times, if a timeline can be read (§3, item 3). Any figure that moves goes to the owner in a table first (recommended) / ข. close the phase without them, as named work.
2. **Proton-M's Briz-M**, left for the owner by #368. The real stage drops its ring tank and the app's keeps it aboard, as Angara-A5's did until #368. ก. mend it together with item 1, with a table before and after, so that both share one heavy run (recommended) / ข. leave it as named work.

The five vehicles that the brief added to LV-1 are not in item 1. They are named work.

Closing the phase means accepting class C where the plan aimed at B for the four families, and less than C for two parts, Soyuz-2.1b at its core's separation and Electron's second stage, whichever is chosen. This report recommends that. For Angara-A5 what is missing is flight data. For Soyuz-2.1b it is that and the model. For Falcon 9 and Electron it is the model: Falcon 9's thread is mending it, and Electron's is reading the flights and will propose a change.

The answers can wait for the two open parts, which this report has to hold before it is final.
