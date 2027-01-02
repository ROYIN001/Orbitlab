# S20 Phase 4 · Realistic ascents for flights that were never flown (LV-1 to LV-4). Draft brief

> **Third issue, 2026-12-23; the second followed a fresh reader.** The first issue proposed a new designer module and quoted PSLV and H3 results the app had not flown as designed (the heading was never set). Both are replaced: the app's own explicit guidance (PEG) already flies the upper part, so what is new is a search and three small rules (§2). §3 is measured again, with 13 flights the method had not seen, and once more after the faults they showed were mended.
>
> **Status: a draft with its pre-check; not to be dispatched.** Written by the session on `claude/project-thread-ogqyf6` on main `084b0843`, after the owner's answer of 2026-12-23, 17:04Z ([DECISIONS](../../DECISIONS.md), "Decided 2026-12-23"). It widens LV-3 of [S20-physics-foundation](S20-physics-foundation.md) §5.5 from "fitted on some flights" to a method that designs a flight nobody has flown. No code, no figure and no flight of the app changes with this PR.

## สรุปสำหรับเจ้าของ

- **สิ่งที่คุณขอ (23 ธ.ค.):** หาข้อมูลจากแหล่งอ้างอิงให้เรียบร้อย แล้วหาวิธีคำนวณการบินที่สมจริงสำหรับเที่ยวบินทดลองหรือสมมุติ ให้ค่าการบินใกล้ความจริงที่สุด
- **สาเหตุที่แอปวันนี้ยังไม่ใกล้:** จรวดหนึ่งลำใช้ท่าเอียงชุดเดียวกับทุกน้ำหนักบรรทุกและทุกวงโคจร แต่เที่ยวบินจริงออกแบบใหม่ทุกเที่ยว
- **วิธีที่เสนอ:** ให้แอปลองบินภารกิจนั้นหลายมุมเอียงแล้วเลือกมุมที่เหลือเชื้อเพลิงมากที่สุด ช่วงบนใช้ระบบนำทาง PEG ที่แอปมีอยู่แล้ว ออกตัวตามมุมที่ฐานปล่อยใช้จริง และเข้าวงโคจรเป้าหมายโดยตรงเมื่อทำได้
- **ผลกับเที่ยวบินจริง 13 เที่ยวที่วิธีนี้ไม่เคยเห็นมาก่อน:** ค่าคลาดเฉลี่ยของความสูงลดจาก 20.5 % เหลือ 16.8 % และของความเร็วจาก 14.3 % เหลือ 9.8 % ความสูงดีขึ้น 10 เที่ยว แย่ลง 3 เที่ยว
- **หลังแก้จุดอ่อนที่พบ:** ค่าคลาดของ 13 เที่ยวเดิมเหลือ 8.8 % ในความสูงและ 6.7 % ในความเร็ว (แอปวันนี้ 25.4 และ 14.3 % เมื่อคิดคะแนนตามเกณฑ์ส่วนที่ 6 อย่างเคร่งครัด) แต่ตัวเลขนี้ปรับจากเที่ยวบินชุดเดียวกัน จึงยังไม่ใช่ข้อพิสูจน์
- **ต้นเหตุใหญ่ที่พบ:** แอปให้มอเตอร์เชื้อเพลิงแข็งมีแรงขับสูงสุดตั้งแต่วินาทีแรก ทำให้ PSLV และ Vega-C สูงเกินจริงตั้งแต่ต้น เอกสารบอกเพียงค่าสูงสุด ไม่ได้บอกว่าเกิดเมื่อใด
- **การตัดสิน:** เที่ยวบินอีก 11 เที่ยวปิดไว้ เปิดดูได้ครั้งเดียว และเกณฑ์เขียนไว้ในส่วนที่ 6 ก่อนเห็นผล
- **ผลสอบสองครั้ง (24 ธ.ค.):** ครั้งแรก 11 เที่ยวบิน ความสูงคลาด 18.6 % คุณเลือกให้แก้ก่อนรวม ครั้งที่สอง 32 เที่ยวบิน คลาด 12.9 % ในความสูงและ 8.4 % ในความเร็ว (แอปเดิม 31.6 และ 12.0 %) ความสูงยังไม่ผ่านเกณฑ์ 10 % ทั้งสองครั้ง หลังแก้สาเหตุที่พบ ชุดเดิมเหลือ 10.2 % แต่ตัวเลขนี้ไม่ใช่ผลสอบ (ส่วนที่ 9 ถึง 11)
- **คำตัดสินของคุณ (24 ธ.ค.):** "รวมอันที่ผลดีกว่าเลย อันที่ยังไม่ผ่าน แก้ต่อ" แอปจึงเปิดวิธีใหม่ให้ H-IIA, H3, PSLV, Vega-C, Ariane 64 และ Electron (ลำหลังเพราะเส้นทางเดิมไปไม่ถึงวงโคจรเมื่อบรรทุกเกือบเต็ม) ส่วน Falcon 9 กับ Falcon Heavy ใช้แบบเดิมจนกว่าจะแก้และสอบผ่าน
- **Falcon 9 สอบรอบที่สาม (24 ธ.ค.):** เที่ยวบินจริง 23 เที่ยวของปี 2025 ถึง 2026 ความสูงคลาด 14.6 % ความเร็ว 6.1 % (แบบเดิม 20.5 และ 9.2 %) ความสูงยังไม่ผ่านเกณฑ์ 10 % แต่ไปถึงวงโคจรครบ 23 เที่ยว ขณะที่แบบเดิมถึงเพียง 9 เที่ยว หลังแก้สาเหตุที่พบ ชุดเดิมเหลือ 9.1 และ 5.9 % ซึ่งยังไม่นับเป็นผลสอบ แอปจึงยังไม่เปิดวิธีใหม่ให้ Falcon 9 ในรอบนั้น (ส่วนที่ 13)
- **Falcon 9 สอบรอบที่สี่ (24 ธ.ค.):** ผ่านทุกเกณฑ์กับเที่ยวบิน Starlink 21 เที่ยวที่ไม่เคยเห็น ความสูงคลาด 8.8 % ความเร็ว 4.1 % (แบบเดิม 16.9 และ 11.6 %) ถึงวงโคจร 17 จาก 21 เที่ยว แบบเดิมไม่ถึงเลย หลักฐานนี้ครอบคลุมเฉพาะงานบรรทุกหนักไปวงโคจรต่ำ คุณตัดสินให้ "เปิดใช้เลย" (ส่วนที่ 14)
- **Falcon 9 สอบรอบที่ห้า (28 ธ.ค.):** ผ่านทุกเกณฑ์กับเที่ยวบิน Starlink อีก 21 เที่ยวที่ไม่เคยเห็น ความสูงคลาด 2.0 % ความเร็ว 2.0 % (แบบเดิม 3.4 และ 3.9 %) เมื่อหักเวลาที่ตัวเลขบนจอถ่ายทอดสดช้ากว่าจริงออกแล้ว ซึ่งการสอบรอบก่อน ๆ ไม่ได้หัก หลังสอบมีการแก้เพิ่มอีกสองจุด หัวจรวดจึงไม่พลิกหลังดับเครื่องท่อนแรก และไม่เสียเที่ยวใดใน 12 เที่ยวที่จำลองแบบสุ่ม แต่สองจุดนี้ไม่ได้ผ่านการสอบ คุณตัดสินให้รับ (29 ธ.ค. ส่วนที่ 18 และ 19)
- **Falcon 9 ท่อนสอง (30 ธ.ค.):** ท่อนสองในแอปหนักเกินจริง 1.8 ตัน แก้ด้วยมวลจากเอกสาร FAA แล้วสอบกับเที่ยวบิน Starlink ที่ไม่เคยเปิดอีกสามชุด รวม 73 เที่ยว ความเร็วคลาดลดลงราว 0.5 จุดทุกชุด (ชุดสุดท้ายเหลือ 1.2 %) ความสูงคลาดราว 1.9 % เท่าเดิม ทั้งสามชุดมีเกณฑ์ที่ไม่ผ่านอย่างน้อยหนึ่งข้อ ชุดสุดท้ายพลาดข้อเดียว คือท่อนสองดับเร็วกว่าช่วงที่ SpaceX พิมพ์ไว้ครึ่งวินาที (§20 ถึง §22)
- **Electron ยังแก้ต่อ (29 ธ.ค.):** เทียบกับเที่ยวบินของตัวเองแล้ว ช่วงไต่บนเว็บเร็วเกินไปมาก ฉบับที่แก้แล้ว ([#377](https://github.com/ROYIN001/Orbitlab/pull/377)) ความเร็วยังเกินเกณฑ์ 10 % เล็กน้อย คุณตัดสินว่างานที่ยังมีปัญหาให้แก้ต่อ จึงยังไม่ขึ้นเว็บ ([ผลตรวจเฟส 4](../reports/S20-gate-phase-4.md) ส่วนที่ 3)
- **Electron แก้แล้วและสอบรอบที่สอง (30 ธ.ค.):** กับเที่ยวบินจริง 19 เที่ยวที่ไม่เคยเห็น ความสูงคลาด 6.7 % ความเร็ว 4.5 % (แบบบนเว็บตอนนั้น 35.1 และ 71.2 %) ผ่านเกณฑ์ 10 % ทั้งคู่ และถึงวงโคจรเป้าหมายครบ โดยท่อนสองพาเข้าวงโคจรแรกได้เองทุกเที่ยว หน้า Build คำนวณได้ 306 กก. ใกล้ 300 กก. ที่ประกาศ **ไม่ผ่านหนึ่งเกณฑ์** คือเวลาดับเครื่อง ตรง 37 จาก 38 จุด ท่อนสองของ F22 เผาจนถึงวินาทีที่ 614 แต่แอปดับที่ 539 เร็วไป 12 % (เกณฑ์ 10 %) ชั้นยังเป็น C เพราะชั้น B ต้องให้ค่าที่อ่านจากจอทุกจุดคลาดไม่เกิน 5 % แต่จุดที่แย่ที่สุดคลาด 39.5 % **สิ่งที่เสียไป:** ท่อนบนสุดมีเชื้อเพลิง 20 กก. จากเดิม 150 กก. บางวงโคจรที่เว็บเคยไปถึงจึงไปไม่ถึงแล้ว เช่น 300 กก. ไป 500 กม., 180 กก. ไป 1,500 กม. และ GPS แม้บรรทุก 10 กก. (ส่วนที่ 20)
- **Electron สอบรอบที่สาม (1 ม.ค. 2027):** ผ่านทุกเกณฑ์กับเที่ยวบินจริง 8 เที่ยวที่เก็บปิดไว้ ความสูงคลาด 3.6 % ความเร็ว 5.4 % (แบบบนเว็บตอนนั้น 35.5 และ 70.0 %) เวลาดับเครื่องทั้ง 16 จุดคลาดไม่เกิน 8 % และความสูงตอนท่อนสองดับที่แก้ใหม่คลาดจาก F64 และ F99 ราว 3 และ 2 % ชั้นยังเป็น C เพราะจุดที่แย่ที่สุดคลาด 22.8 % ที่ยังต่างจากของจริงมากที่สุดคือแรงขับท่อนแรก ซึ่งแต่ละเที่ยวไม่เท่ากันแม้ภารกิจเดียวกัน เที่ยวบินสำรองใช้หมดแล้ว (ส่วนที่ 25)
- **สิ่งที่จะถามคุณภายหลัง:** ตารางค่าก่อนและหลังของทุกเที่ยวบินที่ขยับ ข้อความบนหน้าจอ และการรันทดสอบชุดใหญ่หนึ่งรอบ ไม่มีเที่ยวบินใดในแอปเปลี่ยนก่อนคุณเห็นตาราง

The English text below says everything this summary says.

## 1. What is wrong today

`guidanceDefaults` (`src/data/vehicles.ts`) gives each vehicle one kick angle and one turn rate, whatever the payload and the orbit, and `planMission` inserts at a perigee of about 200 km, with the apogee at the target up to 2,000 km. `autotune.ts` can search a mission's kick, turn rate and loft, but only when asked and only with the standard closed loop. A real ascent is designed for its mission; [VALIDATION](../../VALIDATION.md) already says that one pitch programme per vehicle cannot follow it.

Also found:

1. **Launch heading.** H3 F3 left Tanegashima on 90.5° for a 97.9° orbit ([JAXA's launch plan](https://www.jaxa.jp/press/2024/04/files/20240426-1_01.pdf)); H-IIA left on 106° and 110° for others; PSLV-C54 and C61 left Sriharikota on 140° (ISRO's brochures). All turn south later. The app flies the plane's own heading, about 190°, and so keeps speed the real vehicles spend on the turn. The site's window does not cure this: 90.5° is inside Tanegashima's already. The heading belongs to a site and an orbit.
2. **Vehicle data.** PSLV-XL is at 3.9 km at T+25 s against 2.7 km published for C54 and C61. The published height and speed together ask for about 250 m/s over the ground there, and the app has 312, so its early thrust is too high; the real vehicle also tilts earlier. The cause is common to the solids: `solidProfile` is a line that starts at the published maximum (`peakFactor` 1.43 for S139, 1.53 for PSOM-XL, 1.52 for P120C), and no source says that the maximum is at ignition. Falcon 9 gains speed after max q as if its first stage gave about 0.9 of its rated thrust. H3's core does not throttle down; JAXA gives [66 % for the last 20 s](https://www.jaxa.jp/projects/files/youtube/h3f9/jaxa_doc01_20260805-a.pdf) on the 22 form.
3. **A frame.** JAXA's table gives H3 F3's speeds as inertial; `tests/validation/reference-data.ts` says "frame not stated" and the comparison takes them as air-relative.

## 2. The method

The order of phases is the usual one, for example [arXiv 1910.03268](https://arxiv.org/pdf/1910.03268): a vertical rise, a short pitch-over, a gravity turn, a linear-tangent law in the vacuum. The app has every part.

1. **Heading:** the published one for the site and orbit (`OrbitSpec.flightAzimuth`), a table with a source per row. Without a row, today's rule.
2. **Kick:** the app's own, at up to 1 °/s, by the angle under search.
3. **Gravity turn** until q falls below 500 Pa, after T+60 s and above 25 km. Today's hand-over is at 4 kPa. This is rule A.
4. **Closed loop:** the standard loop, then PEG (`src/physics/explicit-guidance.ts`) once q is below 100 Pa above 70 km, its own rule. PEG turns into the plane and aims at the insertion orbit.
5. **Insertion** at the target orbit's own perigee, for a transfer orbit as for a circular one up to 2,000 km. A transfer whose perigee is not given takes 185 km. When no kick reaches a circular target directly, today's perigee of 200 km with the apogee at the target. A flight to a station keeps its published insertion orbit. **The vehicles whose operators give two burns as the way into a low circular orbit go that way first** (`src/data/insertion-practice.ts`: Falcon 9 and Heavy, Ariane 64, Vega-C, Electron), and straight only where that does not end on the target. **Falcon 9 is the exception** (added after the third run): a payload light enough goes straight up in one long burn, throttled, and only a heavier one takes two. The search holds the last stage at 0.85 of its thrust while it looks for the kick, then tries 1, 0.92, 0.78 and 0.7 on the best kick, and the most mass left picks; PEG may turn by 1.2 rad there and not 0.8. Two burns are tried as well where the one leaves less than 1 % of the stage's propellant. A transfer orbit on Falcon 9 and Heavy, H-IIA and H3 passes through the parking orbit of its published first cut-off. The low orbit itself is `planMission`'s: for Electron and Vega-C, whose last stage must do more of the climb, it is a circle near 200 km and not the ellipse their guides draw.
6. **Cut-off** on such an insertion: when the orbit's semi-major axis reaches the target's. This is rule B. Today's rules in `src/physics/sim/ascent.ts` read an apoapsis past the target as a stall or a runaway and stop the engine early. The depletion and range-safety rules still hold. A candidate whose apsides end more than 60 km from a circular target is rejected: PEG may turn its thrust by at most 0.8 rad from its mean direction (1.2 on Falcon 9's one long burn), so from a flat climb it meets the speed and misses the height.
7. **Search:** kicks of 1.5, 2.5, 4, 6.5, 9, 11, 14, 18 and 24°, ending after two failures in a row, and 32 and 42° only where none of those can be kept (Electron at the 198 kg its guide rates to 500 km), then 0.8 and 1.25 times the best, then 0.9 and 1.1 times the best. For a weak last stage after a solid one (PSLV) also the coast before it: 3, 60 or 110 s. A candidate is rejected when it does not reach orbit or passes the vehicle's max q or, in six-DOF, any bound of [FLIGHT-PROFILE-METHOD](../../FLIGHT-PROFILE-METHOD.md) (angle in dense air, q·α, turn rate, the aerodynamic table). Most placards in the catalogue are estimates: where even the gentlest flight that meets its insertion passes the placard, the flights within 2 % of that one's max q stay instead (H-IIA, whose published SRB-A3 thrust takes a near-vertical climb to 42 kPa against a placard of 40). The straight and the low way are each measured by their own gentlest flight, over all the flights of that way, whatever the order they were flown in. The 2 % is the margin the load relief itself is given; on the three H-IIA development flights 0.5 to 5 % give errors within 4 points of each other, and 10 % lets the flattest climb in and takes two of them past 20 %. The best leaves the most mass after the burns still owed to the target.
   In LV-3a's code, after its review:
   - The search flies the point mass and the nominal flight, without the mission's faults, dispersions or navigation errors. A six-DOF mission's choice must then reach orbit in six-DOF, at its kick or at 1.25 or 0.8 times it.
   - The four best are flown to the mission's end, and the first that ends on its target is taken. When none does, they are flown again with PEG's cycle at 1 s, then the low insertion is tried. A transfer is not flown to its end.
   - An elliptical target below 2,000 km is held to its own two apsides, and burns are owed to it, as for a circle.
   - A stage so weak that the plan treats it as a kick stage (Vega-C's AVUM) has no coast searched.
   - A burn with the energy but a perigee under 140 km is not cut off by rule B.
   - A six-DOF flight straight to the target may end up to 150 km from it at an apsis: PSLV's ends 100 km off at the energy asked for, and its burns after bring it to the target.
   - Measured in six-DOF on eight vehicles to three orbits each, at half their payload: at most 4.1° off the airflow above 1 kPa (14.8° with today's guidance), 1.1 °/s (5.1) and a q·α of 102 kPa·deg (111), reached at T+15 to 33 s in the pitch-over of the vehicles whose best kick is wide; the aerodynamic table is left under 300 Pa (480). No bound rejects a candidate; the figures stand here for whoever sets one.
8. **No candidate left:** the vehicle's own defaults fly, and the page says the profile is the generic one.

The search is a module of its own, `src/physics/ascent-design.ts`, because it changes what the flight does and not only its three figures. It takes about 12 point-mass ascents for each kind of insertion and each coast, 0.5 to 2 s each on this machine with PEG's cycle at 4 s: too slow to run unasked on every change of a slider, see §8.

## 3. What the pre-check gives

A copy of the app with rules A and B flew each mission in the point mass. An error is the mean, over the published points up to the cut-off, of the relative difference.

**Ten flights the method was shaped on** (they prove nothing):

| Flight | height: app, new | speed: app, new |
|---|---|---|
| CRS-16 | 5, 5 % | 6, 11 % |
| SSO-A (direct) | 8, 7 | 15, 20 |
| Iridium-8 | 5, 5 | 8, 14 |
| Bangabandhu-1 | 14, 11 | 6, 4 |
| GPS III SV01 | 7, 4 | 5, 9 |
| Soyuz MS-25 | 3, 3 | 7, 6 |
| Progress MS-19 | 6, 2 | none published |
| Ariane 64 VA267 (direct) | 7, 6 | none published |
| PSLV C52 (direct) | 28, 15 | 16, 6 |
| H3 F3 (direct) | 33, 17 | 43, 29 |

**Thirteen flights seen for the first time.** The reference author collected them; the method was run on them once as it stood:

| Flight | height: app, new | speed: app, new |
|---|---|---|
| Falcon 9 SAOCOM 1A (direct) | 8, 6 % | 8, 17 % |
| Falcon 9 Iridium NEXT 7 | 11, 5 | 4, 9 |
| Falcon 9 Es'hail 2 | 12, 26 | 14, 9 |
| H-IIA F31 | 8, 6 | 3, 3 |
| H-IIA F37 (direct) | 27, 15 | 31, 12 |
| H-IIA F34 | 10, 8 | 4, 5 |
| H3 F9 | 21, 27 | 9, 8 |
| H3 TF2 (direct) | 32, 14 | 39, 24 |
| PSLV C54 (direct) | 31, 26 | 16, 8 |
| PSLV C61 (direct) | 30, 22 | 14, 7 |
| PSLV C40 (direct) | 29, 20 | 15, 6 |
| Vega-C VV26 (direct) | 16, 4 | none published |
| Vega-C VV28 (direct) | 32, 40 | none published |
| **mean** | **20.5, 16.8** | **14.3, 9.8** |

These rows are the first version of the method (kicks up to 28°, direct insertion only for a circular target, no rejection of a wrong orbit), and the only honest test so far. What they showed led to the rules of §2 as they stand now and to three data findings (§1, item 2). **The same thirteen flights again**, with those rules, H3's masses and throttling from JAXA, and every `peakFactor` above 1.2 brought to 1.2, the fleet's default. "Today's guidance" flies the same data:

| Flight | height: today's guidance, new | speed: today's guidance, new |
|---|---|---|
| Falcon 9 SAOCOM 1A | 8, 11 % | 8, 12 % |
| Falcon 9 Iridium NEXT 7 | 11, 5 | 4, 9 |
| Falcon 9 Es'hail 2 | 8, 10 | 14, 7 |
| H-IIA F31 | 8, 5 | 3, 4 |
| H-IIA F37 | 27, 14 | 31, 11 |
| H-IIA F34 | 10, 9 | 4, 5 |
| H3 F9 | 20, 18 | 6, 7 |
| H3 TF2 | 31, 13 | 43, 26 |
| PSLV C54 | 19, 7 | 17, 4 |
| PSLV C61 | 18, 5 | 16, 4 |
| PSLV C40 | 18, 6 | 17, 5 |
| Vega-C VV26 | 6, 2 | none published |
| Vega-C VV28 | 22, 19 | none published |
| **mean** | **15.8, 9.5** | **14.8, 8.5** |

LV-3a's module, flown on the same 13 with the same data (`tests/fixtures/astro/evidence/lv-designer/module-run.txt`), gives 9.8 % in height and 9.1 % in speed against 15.8 and 15.2 for today's guidance. PSLV C40 went from 6 to 9 %: its pitch-over now keeps to 1 °/s, and the best one moved from 12.6 to 14°.

This second run is tuned on the flights it is measured on, so it proves nothing; the closed flights will. What both runs say:

- **The solids' taper matters as much as the steering.** On PSLV each alone leaves about 18 to 26 %, both together 5 to 7 %. The gain holds for factors from 1.1 to 1.3, so it does not hang on one value.
- **Es'hail 2** flew level near 165 km, and an insertion at 185 km instead of 250 takes its error from 26 to 10 %.
- **H3 TF2** gains speed far faster than JAXA's plan: the real flight spends much of its first stage turning from 90.8° to the plane.
- **The best kick is flat.** On Bangabandhu-1, 3.1° and 3.5° leave the same mass and differ by 10 km at stage separation; on H3 F9 5° and 5.5° give 13 and 18 %. A designed profile cannot be nearer than that to one real flight.
- **Falcon 9's speeds** get worse because the shallower climb shows the thrust that is too high.
- H3's published propellant (224.5 t), thrust and specific impulse last 319 s, and its plan cuts off at 299 s. Open. The 206 t that would last to 299 s were tried: F9 stays at 17 % and TF2 goes from 15 to 29.

**A third run**, with LV-2's data, the operators' own number of burns and the rule for a placard no flight can keep, after an independent review of the code, gave 9.86 % in height and 8.42 % in speed. As a rigid body the same flights first gave 10.5 % in height: the vehicle lags its command and climbs above the path the point mass was designed on, by 7 km at Falcon 9's staging. The pitch-over is now set so that it flies that path (§5).

**That score was too kind:** the script behind it was laxer than §6. Scored as §6 is written, the third run stood at 11.3 % in height: over the bound, so the closed flights stayed closed (the owner's choice, [DECISIONS](../../DECISIONS.md), 23:01Z). Two causes were mended:

- **Transfer orbits.** Falcon 9, Falcon Heavy, H-IIA and H3 end their first upper-stage burn on a near-circular parking orbit, as their webcasts and launch plans show; the search now does too.
- **SAOCOM 1A** (36.9 %) went to 620 km in one burn of 461 s, and the model in two. Real Falcon 9 flights to low circular orbits show both ways, by payload and height, and the model's burn now lasts about as long as the real one:

| Flight | payload, height | real first burn | model |
|---|---|---|---|
| [SAOCOM 1B](https://sky-brokers.com/wp-content/uploads/2025/04/SpaceX-SAOCOM-1B-Mission-Press-Kit.pdf) | 3.1 t, 620 km | one, 461 s | one, 450 s |
| [PACE](https://science.nasa.gov/blogs/pace/2024/02/08/key-milestones-for-launch-of-tonights-pace-mission-from-florida) | 1.7 t, 677 km | one, 470 s | one, 453 s |
| [PAZ](https://sky-brokers.com/wp-content/uploads/2025/06/SpaceX-HisdeSat-PAZ-Press-kit.pdf) | 514 km | one, 378 s | one, 426 s |
| [Formosat-5](https://spaceflight101.com/?p=40133) | 0.5 t, 720 km | one, 398 s | one, 467 s |
| [EarthCARE](https://www.nasaspaceflight.com/2024/05/earthcare-launch/) | about 2.2 t, 393 km | one, "a little over six minutes" | one, 359 s |
| [RADARSAT Constellation](https://sky-brokers.com/wp-content/uploads/2025/06/SpaceX-Radarsat-Constellation-Press-Kit.pdf) | 4.3 t, 600 km | two | two |
| Iridium NEXT | 9.6 t, 625 km | two | two |
| [COSMO-SkyMed CSG-2](https://spaceflightnow.com/2022/02/01/italian-radar-satellite-rides-spacex-rocket-into-polar-orbit/) | 2.2 t, 620 km | two | one: wrong |

The payload, the 1 % reserve and the throttles are the model's own reading of these flights, not SpaceX's rule; CSG-2 shows it. No Falcon Heavy flight went so, and it keeps two burns.

**The fourth run**, by §6 as written:

| Flight | height: app of today, today's guidance on LV-2's data, new | new, six-DOF |
|---|---|---|
| Falcon 9 SAOCOM 1A | 35.0, 35.0, 5.3 % | 6.1 % |
| Falcon 9 Iridium NEXT 7 | 11.3, 12.0, 8.4 % | 7.5 % |
| Falcon 9 Es'hail 2 | 7.9, 8.1, 9.7 % | 10.1 % |
| H-IIA F31 Himawari-9 | 8.4, 10.6, 7.1 % | 8.3 % |
| H-IIA F37 GCOM-C SLATS | 37.1, 38.5, 9.1 % | 9.2 % |
| H-IIA F34 QZS-2 | 11.8, 14.0, 7.2 % | 6.6 % |
| H3 F9 QZS-7 | 26.4, 26.1, 10.8 % | 11.0 % |
| H3 TF2 VEP-4 | 38.0, 37.7, 12.1 % | 12.1 % |
| PSLV-C54 EOS-06 | 36.4, 25.9, 3.8 % | 4.3 % |
| PSLV-C61 EOS-09 | 34.1, 23.5, 5.2 % | 5.5 % |
| PSLV-C40 Cartosat-2 Series | 34.6, 24.6, 4.5 % | 4.6 % |
| Vega-C VV26 Biomass | 24.8, 19.8, 15.6 % | 16.4 % |
| Vega-C VV28 KOMPSAT-7 | 24.0, 18.9, 15.8 % | 16.4 % |
| **mean** | **25.4, 22.7, 8.8** | **9.1** |

Speed: 14.3, 15.2 and 6.7 % (six-DOF 6.7). Height is nearer than the baseline on 12 of 13, and Es'hail 2 is 1.6 points farther, so L1 to L4 are met in both models. These flights shaped the method at every step, so the figures prove nothing. This is the version put to the closed flights.

The scripts, the patch, the flights and the outputs are in `tests/fixtures/astro/evidence/lv-designer/`.

## 4. The work, in order

The order of the vehicles is Falcon 9, Soyuz-2.1b, Angara-A5, Electron, as proposed to the owner. PSLV-XL, H3, H-IIA, Vega-C and Ariane 64 have the flights that can judge the method, so their thrust and mass data join LV-1 after those four.

| Step | What | Changes flights |
|---|---|---|
| LV-1 | The source ledger as a report, each number with its source or marked as an estimate. A draft for the first four exists | no |
| LV-2 | The sourced corrections: the audit's for Falcon 9 and Electron; Blok I's propellant (23,000 to 25,400 kg), Fregat-M's dry mass, the ST fairing; Angara's core, URM-2 and fairing; H3's masses and throttling; the start of the solids' taper, for which a published curve is looked for first | yes, after the owner's table |
| LV-3a | Rules A and B, the heading table and the search, off by default: built, `src/physics/ascent-design.ts`, called by nothing yet | no |
| LV-3b | The search used for the missions of §5, with its text on the page | yes, after the owner's table |
| LV-4 | Angara-A5 without its upper stage, on the published masses that the three stages fly since 2026-12-24 (VALIDATION.md, F17): built 2026-12-28, `angaraa5leo` (F20, with what it reaches and what is not published) | new configuration; and, for Angara-A5 / Briz-M and Falcon Heavy, the Δv left and some first orbits (F20 and §10) |

Falcon 9's 0.9 thrust level is a fit to telemetry, and FLIGHT-PROFILE-METHOD forbids adjusting a thrust to a flight. It is not applied. Either a source for the flown throttle is found, or the disagreement stays pinned by name. (29 December 2026: still so for the vehicle's own guidance. The ascent searched for a mission does fly a throttle read from flights since §13. It is fitted on flights named beforehand and judged on closed ones, which FLIGHT-PROFILE-METHOD now allows and names.)

## 5. Where it applies

| Case | What flies |
|---|---|
| A stored programme from documents (Soyuz-2.1a with a crew ship or Progress, Saturn V) | the programme, as today |
| Historical missions, suborbital flights, Vostok, Mercury | as today |
| An operator's own pitch-over, or a mission file that holds one | the operator's |
| A mission file or lesson saved before this change | what it was saved with. The search's result is stored in the file as plain guidance figures with a mark that says "designed"; no mark means the old guidance |
| A lesson that pins a flight or grades "standard guidance" (track 2's engine-out) | as today until its author's package moves it |
| Custom vehicles | the search, on request |
| Computed ratings and the pre-flight check | the same guidance the flight would fly, or the verdict and the flight differ |
| Failure cases and dispersions | the nominal design; PEG steers from the state it finds |
| Booster return | the reserve as today; landings of every changed flight are checked again |
| Six-DOF | the kick is searched in the point mass, then set so that the six-DOF flies the path found (the same height at the end of the gravity turn), because the six-DOF needs its own kick on some vehicles (Falcon 9: 3.5°), and confirmed by one six-DOF ascent |

FLIGHT-PROFILE-METHOD's tiers keep the generic kick for a vehicle without a source. LV-3b's PR amends that text: a designed profile is labelled "designed", never "flown" or "fitted".

## 6. Acceptance, fixed before the closed flights are opened

**The flights.** 24 published ascents not in `reference-data.ts`, split per vehicle by the sha256 of the flight's name: 13 for development (§3), 11 closed (sha256 of the closed file `d9a5c9db…03f694`): PSLV-XL 3, H-IIA 3, Falcon 9 2, H3 1, Vega-C 1, Ariane 64 1. Their missions are known, their figures are not. H-IIA F36 repeats a development flight's mission and is reported apart. The half is opened once, after the code's blobs are frozen and named and after the development flights meet the bounds below. If they do not, it stays shut.

**The measure.** Per flight, the mean relative difference in height (and, apart, in speed) over the graded points: published points with a height above 1 km, from liftoff to the first cut-off of the stage that inserts. Of points within 3 s of each other one counts. A point whose time is an input to that flight (a timed fairing) is not graded. A speed counts only in the frame its source states. A flight cut off early keeps its last value for the points after. Each flight has one vote.

| | Bound |
|---|---|
| L1 | height: the mean over the flights is at most 10 % |
| L2 | speed: the mean is at most 10 % |
| L3 | height: nearer than the baseline on at least 7 of the 10 flights without F36 |
| L4 | no flight more than 5 percentage points farther than the baseline in height |
| L5 | every flight that reaches its orbit today still does (`evt.targetOrbit`), on the closed flights and on the fleet's own list |
| L6 | class B for a vehicle only where every graded row of its closed flights is within 5 % in height and speed; otherwise it stays C and the page says so |

The baseline is LV-2's data with today's guidance, so that better data do not hide a poor design; the app of main `084b0843` is reported beside it. All bounds are on the point mass; six-DOF is reported beside it and must meet L1 and L5.

If a bound fails, the result goes to the owner as it is. No bound is moved, and the half is spent.

## 7. What goes to the owner

1. Before LV-2 merges: the table of every flight that moves, before and after.
2. Before LV-3b merges: the same, with the words that say a profile was designed and how near such profiles came on the closed flights.
3. One heavy and one fleet run, asked for once, at the end.

## 8. Not settled

- **The solids' taper.** 1.2 is the fleet's default and not a figure of these motors. It stands on development flights of two vehicles; the three closed PSLV and one closed Vega-C judge it.
- **One burn or two on Falcon 9** has no published rule (§3, CSG-2).
- **CRS-16's climb** is steeper than the best payload asks for, as a return to the pad wants. The reserve does not yet depend on the state at cut-off.
- The closed half has no flight of Soyuz-2.1b, Angara-A5 or Electron: no published heights were found. Those stay class C whatever the bounds say. (Found since, on 2026-12-24: [RussianSpaceWeb](http://www.russianspaceweb.com/angara5_flight1.html) has heights and speeds of Angara-A5's first flight, read from the broadcast's animation; VALIDATION.md, F17. And on 2026-12-28 of twenty Electron flights, on Rocket Lab's webcasts, in [PR #377](https://github.com/ROYIN001/Orbitlab/pull/377): on the eight kept closed its climb is 8.4 % off in height and 10.9 % in speed, against bounds of 10 % set beforehand, so it is held back and not merged. Mended since, and tried on 19 more on 2026-12-30: §25.)
- A light payload will be less well predicted than a heavy one: planners spend the spare capacity in ways this method cannot know.

## 9. The closed flights, opened once (24 December 2026)

Opened at 01:34Z with the method frozen (commit `0732fc3e`; `src/physics` tree `10c66e44`, `src/data` tree `3c053d16`) and all 11 flights flown beforehand. **The height bound fails.**

| Flight | height: app of today, today's guidance on LV-2's data, new | new, six-DOF | speed, new |
|---|---|---|---|
| Ariane 64 VA268 | 9.5, 28.9, 9.5 % | 7.7 % | |
| Falcon 9 Telstar 19 VANTAGE | 13.1, 12.9, 25.8 % | 24.4 % | 5.1 % |
| Falcon 9 Crew Dragon Demo-1 | 20.8, 21.6, 9.3 % | 9.9 % | 16.3 % |
| H-IIA F36 QZS-4 | 11.5, 14.0, 6.8 % | 6.1 % | 2.8 % |
| H-IIA F40 GOSAT-2 | 38.0, 39.5, 34.7 % | 34.8 % | 17.0 % |
| H-IIA F30 ASTRO-H | 30.3, 31.9, 7.2 % | 7.3 % | 3.2 % |
| H3 F8 QZS-5 | 26.1, 25.6, 10.1 % | 10.3 % | 7.4 % |
| PSLV-C39 IRNSS-1H | 46.1, 34.2, 31.1 % | 31.6 % | 5.9 % |
| PSLV-C59 Proba-3 | 45.6, 33.8, 34.4 % | 35.6 % | 10.7 % |
| PSLV-C57 Aditya-L1 | 44.3, 32.4, 19.9 % | 21.0 % | 9.2 % |
| Vega-C VV27 CO3D MicroCarb | 23.6, 18.5, 16.1 % | 16.5 % | |
| **mean** | **28.1, 26.7, 18.6** | **18.7** | **8.6** (today 13.3, baseline 14.1) |

| | Result |
|---|---|
| L1 | **fails**: 18.6 % (19.5 without VA268) |
| L2 | met: 8.6 % |
| L3 | met on this reading, 8 of 10; **fails** on the second reading, 6 of 10 |
| L4 | **fails**: Telstar 19 VANTAGE is 12.9 points farther (C57 too on the second reading, 9.6) |
| L5 | met: every closed flight that reaches its orbit today still does |
| L6 | no vehicle has every row within 5 %: all stay class C |

The reference seat scored the same traces with its own coding, from §6's text alone: 22.1 % and 8.5 % (the app of today 29.1 and 13.3). The two part on PSLV-C39 and C57, where the model's inserting burn ends before the published one: here the flight keeps its last value from there, as §6 says; there it coasts on. Both fail the same bounds, L1 and L4.

VA268's milestones stand in a proposal row of [the audit](../../history/audit-2026-10-01-flight-profile.md) that was printed once by accident before the opening; no figure of it was used.

**What it teaches.** Where the target is a low circle or the operator's own parking orbit, the method holds (6.8 to 10.1 % on five flights). It fails in three places. Falcon 9's parking orbit was put at the target's perigee (245 km), where the real one is level near 165 km; Es'hail 2, a development flight, had hinted at it. PSLV to a high ellipse climbs too fast from the first stage on (71 to 80 km at its separation against 55 to 58), which the three sun-synchronous development flights did not show. F40 flew a heavier dual fairing than the app's.

The half is spent: these 24 flights may now all shape the method, and a new proof needs flights collected after it.

## 10. The mending (24 December 2026)

The owner answered "แก้ก่อนรวม" (mend before merging) at 08:36Z. All 24 flights of §6 now shape the method.

**The cause.** A launch vehicle leaves the atmosphere on one path whatever it carries: H-IIA 202 at 53 to 56 km at T+108 s, H3 at 43 to 44 km at T+116 s, Vega-C at 63 km at T+143 to 149 s, Ariane 64 at 86 to 87 km at T+143 to 145 s, PSLV-XL at 68 to 69 km at T+108 to 111 s for a low circle and 56 to 58 km for a high ellipse. The search chose by the mass left, and so lofted light payloads. Falcon 9 is the exception (64 to 85 km), since its booster comes back in different ways: it keeps the search.

**What changed** (`src/data/insertion-practice.ts` holds each figure with its source):

1. For those five vehicles the pitch-over is the one that takes the payload along the published path (`BOOST_PATH`), found by false position to 100 m. The search of §2 runs only where that path does not end on the target.
2. PSLV turns at 2 °/s, and enters a high ellipse in one burn that ends 5 to 25° past its perigee (`ELLIPSE_IN_ONE_BURN`).
3. A parking orbit is cut off where the operator cuts it off (`parkingCutoff`): Falcon 9 at 165 km, H-IIA 30 km and H3 79 km above the target's perigee. Falcon 9 to a high apogee is designed again.
4. H3's core leaves 5.1 % of its load at the cut-off (`CORE_LEFT`), which puts it at the published T+298 to 303 s.
5. Vega-C's low insertion is the highest of the two published heights it reaches (`LOW_INSERTION`).
6. A flight that leaves on a published azimuth turns into its plane late and comes out up to 4° east of it. The design now carries that angle (`AscentDesign.nodeShiftDeg`): the launch windows open that much earlier, and Launch moves the launch time by it.

A longer coast before PSLV's fourth stage, as published (105 to 230 s against 3 to 110 here), was tried and dropped: it took C39 and C59 farther from their heights.

**The open flights** (point mass, six-DOF):

| Flight | height | speed |
|---|---|---|
| Falcon 9 SAOCOM 1A | 5.3, 6.1 % | 6.1, 6.3 % |
| Falcon 9 Iridium NEXT 7 | 8.4, 7.5 % | 7.2, 6.7 % |
| Falcon 9 Es'hail 2 | 6.1, 6.4 % | 5.8, 5.7 % |
| H-IIA F31 Himawari-9 | 4.4, 3.8 % | 5.1, 4.8 % |
| H-IIA F37 GCOM-C SLATS | 4.4, 3.9 % | 3.1, 3.3 % |
| H-IIA F34 QZS-2 | 7.2, 6.4 % | 5.2, 4.9 % |
| H3 F9 QZS-7 | 10.6, 8.8 % | 6.8, 4.5 % |
| H3 TF2 VEP-4 | 11.5, 10.7 % | 6.6, 9.7 % |
| PSLV-C54 EOS-06 | 2.8, 2.7 % | 2.9, 2.5 % |
| PSLV-C61 EOS-09 | 4.0, 3.8 % | 4.1, 3.8 % |
| PSLV-C40 Cartosat-2 Series | 3.6, 3.5 % | 4.4, 4.1 % |
| Vega-C VV26 Biomass | 6.7, 9.0 % |  |
| Vega-C VV28 KOMPSAT-7 | 9.6, 11.0 % |  |
| Ariane 64 VA268 LE-02 | 3.8, 2.4 % |  |
| Falcon 9 Telstar 19 VANTAGE | 4.2, 4.8 % | 2.7, 2.6 % |
| Falcon 9 Crew Dragon Demo-1 | 9.3, 9.9 % | 16.3, 15.9 % |
| H-IIA F36 QZS-4 | 7.4, 6.6 % | 5.0, 4.8 % |
| H-IIA F40 GOSAT-2 | 16.9, 17.7 % | 6.8, 7.0 % |
| H-IIA F30 ASTRO-H | 3.1, 2.3 % | 7.8, 7.5 % |
| H3 F8 QZS-5 | 10.1, 9.2 % | 4.4, 2.1 % |
| PSLV-C39 IRNSS-1H | 11.5, 7.9 % | 4.1, 4.0 % |
| PSLV-C59 Proba-3 | 8.1, 8.4 % | 3.0, 3.1 % |
| PSLV-C57 Aditya-L1 | 10.8, 11.9 % | 7.6, 7.6 % |
| Vega-C VV27 CO3D MicroCarb | 10.5, 12.3 % |  |
| **mean** | **7.5, 7.4 %** | **5.7, 5.6 %** |

By §9's scorer; the method of §9 gives 13.3 and 7.6 % on the same 24. These flights shaped the method and prove nothing. Six-DOF was flown with H3's share at 6.8 % and not 5.1. F40 (16.9 %) flew a motor the app does not have.

**The fleet's own list.** Of the 84 rows of the eight vehicles, every one that reaches its orbit with the vehicle's own guidance also does with the design. Fifteen more reach it only with the design. Falcon Heavy at its full rating to the three low orbits reaches it with neither.

## 11. The second closed set

37 flights collected after the method of §10 was asked for, by the reference seat, under a rule written before the figures were read. 33 are graded: PSLV-XL 17, Falcon 9 Block 4 11, H-IIA 202 4, H3 1. Vega-C and Ariane 64 have no flight in it. The bounds are §6's. Two things are added, both before the opening:

- **Two readings, and both must hold.** A: one vote per flight. B: missions that repeat each other (the same vehicle, mass and apogee within 2 %, inclination within 2°) share a vote, then each vehicle's mean counts once.
- **Zuma is reported apart**: neither its mass nor its orbit was published. So 32 flights are graded.

L3 asks for the same share as before, 7 of 10.

**The result.** The method was frozen at commit `8ed704ba`, every mission flown with it, and the set opened once, on 24 December at 10:17Z. **The height bound fails again.**

| | A, per flight | B, repeats and vehicles | bound |
|---|---|---|---|
| L1 height | **12.9 %** (six-DOF 11.8) | **11.3 %** (10.8) | 10 %, **fails** |
| L2 speed | 8.4 % (8.3) | 8.1 % (8.1) | 10 %, holds |
| App of then: height, speed | 31.6, 12.0 % | 24.2, 10.6 % | |
| L3 nearer than the baseline | 29 of 32 | | 7 of 10, holds |
| L4 more than 5 points farther | Iridium NEXT 5 (+83), TESS (+5.0) | | none, **fails** |
| L5 orbits kept | TESS and H-IIA F26 end off their high ellipses, where the app of then ends on them; of all 35 flown, 32 end on their target against 19 | | none lost, **fails** |
| L6 | every vehicle stays class C | | |

By vehicle, height and speed, designed against the app of then: Falcon 9 (10 flights) 22.8 and 16.9 % against 20.4 and 14.4; H-IIA (4) 5.0 and 5.1 against 10.2 and 4.1; H3 (1) 9.8 and 6.5 against 25.8 and 10.6; PSLV-XL (17) 9.2 and 4.2 against 43.6 and 12.5. This split was made after the opening. Vega-C, Ariane 64, Falcon Heavy and Electron have no flight in the set, and the last two none in the first either.

One technical change was made to the scorer after the opening: the published feed of OTV-5 ends at staging, and the scorer looked for a second stage's cut-off in it. All its rows are graded.

**A second scorer**, the reference seat, coded §6 from its text alone: 21.2 % in height (B 17.9), 8.4 % in speed (B 8.2), 28 of 32 nearer. The verdict is the same on both. The gap is one reading: it lets the model coast on past its own cut-off, where ours holds the last height, and PSLV-C25 waits 18 minutes there. With the height held its figure is 13.3 %.

| Flight | designed | six-DOF | app of then |
|---|---|---|---|
| Falcon 9 CRS-12 | 16.4, 18.9 % | 16.8, 19.0 % | 18.2, 17.6 % |
| Falcon 9 X-37B OTV-5 | 24.0, 22.0 % | 24.5, 22.2 % | 21.9, 21.0 % |
| Falcon 9 Iridium NEXT 3 | 10.0, 10.4 % | 10.1, 10.2 % | 10.4, 5.9 % |
| Falcon 9 KoreaSat 5A | 16.3, 8.2 % | 16.8, 8.2 % | 31.7, 9.6 % |
| Falcon 9 Hispasat 30W-6 | 9.2, 17.7 % | 8.5, 17.7 % | 14.7, 11.7 % |
| Falcon 9 Iridium NEXT 5 | 97.4, 19.2 % | 84.9, 19.2 % | 13.7, 17.4 % |
| Falcon 9 CRS-14 | 6.6, 28.4 % | 6.8, 28.3 % | 13.9, 21.4 % |
| Falcon 9 TESS | 24.4, 21.6 % | 24.2, 21.6 % | 18.6, 12.2 % |
| Falcon 9 Iridium NEXT 6 GRACE-FO | 13.0, 9.8 % | 9.5, 9.3 % | 41.3, 22.8 % |
| Falcon 9 SES-12 | 10.3, 12.5 % | 9.5, 12.6 % | 19.6, 4.9 % |
| H-IIA F18 QZS-1 | 6.1, 4.9 % | 4.9, 4.6 % | 10.3, 3.6 % |
| H-IIA F23 GPM | 4.3, 6.4 % | 4.4, 6.0 % | 17.5, 6.2 % |
| H-IIA F25 Himawari-8 | 4.4, 5.1 % | 3.8, 4.8 % | 8.4, 2.8 % |
| H-IIA F26 Hayabusa2 | 5.1, 4.1 % | 5.6, 4.0 % | 4.7, 3.9 % |
| H3 F5 QZS-6 | 9.8, 6.5 % | 9.7, 6.6 % | 25.8, 10.6 % |
| PSLV-C11 Chandrayaan-1 | 10.5, 2.7 % | 11.1, 2.8 % | 44.1, 13.1 % |
| PSLV-C17 GSAT-12 | 8.6, 4.6 % | 7.2, 4.6 % | 48.9, 11.4 % |
| PSLV-C22 IRNSS-1A | 10.9, 5.8 % | 8.4, 5.7 % | 51.9, 10.4 % |
| PSLV-C24 IRNSS-1B | 16.2, 3.3 % | 17.5, 3.3 % | 49.2, 10.9 % |
| PSLV-C25 Mars Orbiter Mission | 8.7, 6.7 % | 8.6, 6.6 % | 43.9, 13.8 % |
| PSLV-C26 IRNSS-1C | 9.5, 4.6 % | 6.1, 4.5 % | 46.2, 12.0 % |
| PSLV-C27 IRNSS-1D | 11.6, 4.1 % | 8.0, 4.0 % | 47.3, 11.7 % |
| PSLV-C28 DMC3 | 2.8, 2.8 % | 2.8, 2.7 % | 38.8, 13.5 % |
| PSLV-C30 AstroSat | 24.7, 3.9 % | 25.8, 3.4 % | 45.5, 11.1 % |
| PSLV-C31 IRNSS-1E | 11.4, 4.2 % | 7.8, 4.1 % | 46.8, 11.7 % |
| PSLV-C33 IRNSS-1G | 9.7, 4.8 % | 6.4, 4.7 % | 47.1, 11.6 % |
| PSLV-C34 Cartosat-2C | 3.8, 4.1 % | 3.7, 3.8 % | 35.8, 14.0 % |
| PSLV-C36 Resourcesat-2A | 3.5, 3.0 % | 2.9, 3.2 % | 39.5, 14.3 % |
| PSLV-C37 Cartosat-2D and 103 satellites | 4.7, 4.5 % | 4.6, 4.3 % | 36.4, 14.1 % |
| PSLV-C38 Cartosat-2E | 3.2, 4.3 % | 3.1, 4.1 % | 36.3, 14.5 % |
| PSLV-C41 IRNSS-1I | 11.7, 3.9 % | 8.2, 3.8 % | 47.8, 11.9 % |
| PSLV-C47 Cartosat-3 | 4.7, 4.4 % | 4.6, 4.3 % | 36.1, 13.0 % |

(Height, speed. H-IIA F15, F21 and F24, whose points the set's own rule leaves ungraded, are apart.)

**What the set showed.**

1. Iridium NEXT 5 (97 %) is one rule: with the first stage expended, the search found reserve enough for one long burn straight to 625 km, where the flight parked near 183 km and burned twice.
2. Falcon 9 of this set is Block 4, which climbs slower early on (1.5 to 1.8 km at T+30 s; Block 5, the app's, 1.8 to 2.9).
3. TESS, 362 kg, was lofted to 255 km; the design stays at 170.
4. PSLV-C30 left at an inclination of 6°, and no height of its boost path was published for that heading.

**Mended after the opening, so not proven by this set:** a payload above 6.5 t takes one burn only to the low orbit itself (`ONE_BURN_HEAVIEST`), and a design that does not end on its target gives way to the vehicle's own guidance where that does (`ownReaches`; TESS and H-IIA F26), so no mission loses an orbit it had. With both, the same 32 flights give 10.2 and 8.2 % (B 9.2 and 8.0), Falcon 9 alone 13.7 and 16.2 %, no flight is more than 5 points farther than the baseline, and the 24 of §10 do not move. Both sets are spent: a third exam needs flights nobody here has read.

**The owner's decision** (2026-12-24, 11:03Z): "รวมอันที่ผลดีกว่าเลย อันที่ยังไม่ผ่าน แก้ต่อ" (merge the ones with the better result now, go on mending the ones that have not passed). So Launch searches for H-IIA, H3, PSLV-XL, Vega-C and Ariane 64, and Falcon 9 keeps its own guidance until it is mended and passes a third set. The 22 flights of H-IIA, H3 and PSLV-XL in this set were off by 8.5 % in height and 4.5 % in speed (36.7 and 10.9 % in the app of then), all nearer than the baseline. Both exams were flown without the daily space weather the app loads; with it, and with the mending, the 22 are off by 8.7 and 4.5 %, which is what the page says (9 and 4 %). Vega-C and Ariane 64 were nearer on the first set. Two vehicles had no flight to judge them: Electron is searched for, since on the sourced data its own guidance falls short of orbit at 90 % of its rated load; Falcon Heavy waits with Falcon 9.

## 12. Falcon 9 mended, and the terms of its third exam (24 December 2026)

All fifteen Falcon 9 flights of §6 and §11 are open now, and so shape the method.

**What they say.** Ten are Block 4 or older; the app's Falcon 9 is a Block 5. The older ones climb more slowly from the pad (1.5 km at T+30 s against 1.8 to 2.9), cut their first stage off at 2.1 to 2.3 km/s even where it was expended, and burn the second stage some 25 s longer. No setting of a Block 5's ascent gives that. The five Block 5 flights are the measure of the app's rocket.

**What changed.** The first of two burns to a low circle ends at 183 km (`LOW_INSERTION`), as on Iridium NEXT 3, 5 and 7, and not at the plan's 200. A design's own insertion height is now flown as given, also below 200 km.

| Mean over the open flights | height | speed |
|---|---|---|
| Block 5 (SAOCOM 1A, Iridium NEXT 7, Es'hail 2, Telstar 19 VANTAGE, Crew Dragon Demo-1) | 5.6 % | 7.9 % |
| Block 4 (ten) | 12.9 % | 16.4 % |

These flights shaped the method and prove nothing. Demo-1 is flown here as cargo; the app does not design a crewed flight.

**The terms, written before the third set was collected.**

- The set is Falcon 9 Block 5 flights that no file of this work or of `tests/validation` has used, gathered by the reference seat under the rule of the second set. Older blocks and Falcon Heavy are reported apart.
- The bounds are §6's, for this vehicle alone: L1 and L2 at 10 % for the mean height and speed error, one vote per flight; L3 nearer than the vehicle's own guidance on 7 of 10; L4 none more than 5 points farther; L5 no orbit lost.
- Flights that repeat each other (mass and apogee within 2 %, inclination within 2°) share a vote in a second reading, and both must hold.
- The flights are flown with the app's daily space weather (`src/physics/flight-data.ts`), which the first two exams left out.
- Fewer than eight graded flights decide nothing: the result is then told as a comparison.
- Launch searches for Falcon 9's ascents only if every bound holds. Otherwise it keeps its own guidance and the owner is told.

## 13. The third exam, a second mending, and the terms of a fourth (24 December 2026)

**The result.** The reference seat gathered 53 Falcon 9 Block 5 flights of 2025 and 2026 from webcast overlays (flightreplay), 23 of them graded: the others carried classified or shared payloads of unknown mass. The method was frozen at `f1737759` and the set opened once.

| Mean over 23 flights | height | speed | orbits reached |
|---|---|---|---|
| The search, point mass | 14.6 % | 6.1 % | 23 |
| The search, six-DOF | 14.8 % | 6.2 % | 21 |
| Falcon 9's own guidance | 20.5 % | 9.2 % | 9 |
| The app before S20-LV | 19.9 % | 8.8 % | 9 |

With repeats sharing a vote (20 votes) the search is at 15.3 and 6.5 %. A second scorer, written from §6 and §12 alone, found 14.5 and 6.1 %.

- **L1 fails** (10 % asked). L2 holds.
- L3 holds: nearer on 17 of 23.
- **L4 fails** on one flight, CHORUS (+58.5 points): flown in one long burn to 600 km, where the flight took two.
- L5 holds.

So Launch still does not search for Falcon 9.

**What the 53 flights show.** They are open now, and so shape the method.

- They leave the atmosphere on nearly one path whatever they carry, as the other launchers do: 36.3 km (± 1.35) at T+120 s of the overlay's clock to a drone ship, 41.9 km (± 1.7) with the booster on its way back to the launch site. §11's reading, that Falcon 9 has no such path, came from flights of older blocks.
- The first motion shows 3 s after the overlay's zero, on every flight. From there the gain in speed asks for the full published thrust to about T+46 s, 78 % of it through the speed of sound, and 94 % afterwards. The app held full thrust until 22 kPa, and 75 % above it.
- From about T+90 s the nose is held above the airflow.
- The first of two burns ends at 154 to 170 km, at 138 to 143 km for Starlink, and at 183 km on OneWeb 21 and Iridium NEXT. The ships to the station go straight to 200 and 252 km.
- One burn to a circle is flown only by light payloads to polar and sun-synchronous orbits.

**What changed.** `BOOST_PATH`, `BOOST_THROTTLE`, `NOSE_UP`, `LOW_INSERTION` and `ONE_BURN_INCLINATION` in `src/data/insertion-practice.ts` carry these for Falcon 9. The other launchers fly as before. A flight carries the throttle and the nose in its own design (`boostThrottle`, `noseUp`), so the vehicle's guidance is untouched.

| The same 23 flights, now open | height | speed |
|---|---|---|
| All 23 | 9.1 % | 5.9 % |
| The 8 the nose angle was set on | 9.3 % | 4.9 % |
| The 15 others | 9.0 % | 6.5 % |

It is nearer than the own guidance on all 23, and all 23 reach their orbits. The path and the throttle were read from all 53, so **none of this is proof**. Read with the overlay's clock 3 s late, the errors are 5.3 and 4.1 %; that reading was found after the opening and decides nothing. On the five older Block 5 flights the errors grew to 7.9 and 9.7 % (5.6 and 7.9 before), most of it on Crew Dragon Demo-1 (15.1 and 21.2), which climbs more gently than any cargo flight.

Over the fleet's twelve Falcon 9 cases (four orbits at 25, 50 and 90 % load) the search reaches all twelve; the own guidance reaches nine.

**In six-DOF** MTG-S1 and O3b mPower 11-13 end with a low perigee: before the last burn the upper stage does not come round within the time its attitude gas allows (`evt.burnAlignmentTimeout`). Both end the same way on the vehicle's own guidance, so the fault is the coast's and not the ascent's. It is left for work of its own.

**The terms of a fourth exam, written before its set is drawn.**

- All that is left unseen is Starlink: 126 flights of flightreplay in groups 6, 10, 11, 12, 13, 15 and 17. Their masses are estimates. A pass speaks for heavy payloads to low circles and for nothing else.
- The reference seat draws up to three flights from each pair of group and launch site, in the order of the sha256 of their names, and gives missions only.
- The bounds are §12's: L1 and L2 at 10 %, L3 on 7 of 10, L4 none more than 5 points farther, L5 no orbit lost. In the second reading each pair of group and site has one vote, and both readings must hold.
- The overlay's clock is taken as it stands. The reading 3 s late is told beside it.
- The set is opened once, with the method frozen and its commit named.
- Whether Falcon 9 is then turned on, on that much evidence, is the owner's to say.

## 14. The fourth exam (24 December 2026)

The reference seat drew 21 Starlink flights from eight pairs of group and site; the index holds none of group 12. The method was frozen at `c554f43b` (the same tree as `d10f267b` on main), all 63 traces were flown and hashed, and the set was opened once.

| | One vote per flight (21) | One vote per pair (8) |
|---|---|---|
| The search, point mass: height, speed | 8.8 %, 4.1 % | 8.6 %, 4.1 % |
| The search, six-DOF | 9.3 %, 4.4 % | 9.1 %, 4.4 % |
| Falcon 9's own guidance | 16.9 %, 11.6 % | 17.0 %, 11.6 % |

- **L1 and L2 hold**, in the point mass and in six-DOF, in both readings.
- L3 holds: nearer on 20 of 21. L4 holds: none farther.
- L5 holds as it is written, and says nothing here: the own guidance brings none of the 21 to orbit, so none could be lost. The search brings 17. It misses on four:
  - Starlink 17-12, with an estimated 17.5 t to a sun-synchronous orbit, is more than the model's rocket carries there with its booster on a drone ship. No design is found, so the own guidance flies. (The estimate was wrong: 24 satellites are 13.8 t, §16.)
  - Starlink 11-12, 11-15 and 11-23 go to 53° from Vandenberg. The app's corridor there ends at 61.6° (`src/data/sites.ts`), so the second burn has to turn the plane as well, runs dry, and leaves them at 180 × 288 km. The ascent itself is 5.9 to 7.4 % off in height. (The corridor is 140–210° since 25 December and they arrive, §17.)
- A second scorer, written from the terms alone, found the same figures.
- Beside it: with the overlay's clock read 3 s late the search is 5.0 and 3.9 % off. The first motion shows 2.5 to 3.2 s after zero on these 21 flights too.

**What it is worth.** Every bound holds, on heavy payloads to low circles, with masses that are estimates. For light payloads, transfer orbits and flights back to the launch site the evidence is the third set, which shaped the method: 9.1 and 5.9 %. The profiles stay class C. Falcon Heavy has no published flight to check it on and keeps its own guidance.

**The owner's decision** (24 December, on these figures): "เปิดใช้เลย". Launch searches for Falcon 9's ascents from #360 on.

## 15. The burns after the ascent (24 December 2026)

§13 left MTG-S1 and O3b mPower 11-13 with a low perigee in six-DOF, and said that the search reaches 23 of 23 orbits. That count looked at the heights of the orbits only. On those two flights the plane was missed in the point mass as well: MTG-S1 ended at 28.4° (21.2° asked), O3b mPower 11-13 at 28.2° (16.9° asked). Neither fault is the ascent's. Three things after it were wrong.

1. **Where the transfer starts.** An apoapsis burn turns the plane only where the apoapsis lies near the equator, so a transfer that needs it starts at the node. The planner kept that rule for round parking orbits (the flight did not, below an eccentricity of 0.001: mended on 25 December, [VALIDATION.md](../../VALIDATION.md) F18) and started from the perigee above an eccentricity of 0.01. The designed ascents of Falcon 9 park at 165 km by the perigee asked for, 0.010 and 0.013 on these two flights, and their perigee is 28° north. Up to 0.02 the transfer now starts at the node; that costs the raise at most 3 % more.
2. **The plane the stage turns to.** Before a plane change the six-DOF stage turned to a plane through its own position, and the burn then flew one that keeps the line of nodes, 7 to 12° away. The engine waited minutes for the second turn. Both now use the burn's plane.
3. **How fast it turns.** The gas a turn costs grows with its rate, and each turn could spend four fifths of what was left, with hours in hand. A stage short of gas now goes at the rate its time asks for (`planTurn` in `src/physics/sim/burns.ts`). To a burn along its path it follows the path until 20 s before the ignition, because the path itself brings the nose there. To any other burn it starts the turn early enough to use a quarter of its gas, or at once and a little faster. When four fifths of the gas would not be enough, and when there is gas to spare, it turns as before.

The first form of the third change failed three files of its heavy run (51649293085, 24 December): Falcon Heavy to 500 km in crosswind (PEG, IGM and the flexible vehicle) and run 15 of the 40 dispersed Falcon 9 flights on PEG. It gave every slow turn a share of the gas and started it as early as that share asked for. On a low orbit the path turns 0.07° a second. The gas of these stages was good for 0.02 to 0.05°, so the start went back to the end of the burn before, half an orbit ahead, where the nose is 180° off; it was still 95° off at the ignition. These flights reach their orbits with the change above. With a MEMS navigation the jets leave a rate error of up to 0.2° a second alone, as gyro noise, so there the slow rate is asked for with that margin added.

The slow rate is counted from the turning of the path, not from standing still. The ascent plan showed why: after it, Falcon Heavy to 500 km cuts off with a burn of 3 m/s left, and that short burn leaves the stage turning at 0.34° a second, 8° ahead of its path. Held to the slow rate from standing still, it turned back to meet the path and then round again, on 12 of its last 14 kg of gas. It fell behind, met its last burn 80° off and stayed at 200 × 500 km. Counted from the path it lets the path catch up with it, lights the burn and reaches 500 × 501 km.

| Six-DOF, with the designed ascent | before | now | asked for |
|---|---|---|---|
| MTG-S1 | 169 × 65,131 km, 28.7° | 335 × 65,126 km, 21.2° | 334 × 65,206 km, 21.2° |
| O3b mPower 11-13 | 171 × 6,650 km, 28.6° | 301 × 6,651 km, 16.9° | 300 × 6,662 km, 16.9° |
| EchoStar 25 | 208 × 21,979 km, 28.6° | 265 × 21,972 km, 26.9° | 264 × 22,015 km, 26.9° |
| Sirius SXM-11 | 181 × 19,599 km, 28.6° | 200 × 19,600 km, 27.0° | 200 × 19,628 km, 27.0° |
| Dror-1 | 175 × 201 km, 28.6° | 203 × 61,861 km, 24.2° | 202 × 61,959 km, 24.2° |

All five missed on `evt.burnAlignmentTimeout` before. In the point mass the first two now reach their orbits too (338 × 65,099 km at 21.2° and 301 × 6,651 km at 16.9°), and the five others of the third set's seven flights to high orbits fly as before. The two GPS flights reached theirs in six-DOF before too. The column "now" is flown on the ascent plan of §16; every one of the seven ends with 2 to 8 kg more attitude gas than on the ascents before it. With the first change alone EchoStar 25 and Sirius SXM-11 still miss, so the slow turn is needed as well.

The comparisons of this paragraph were flown before the ascent plan of §16, with nothing else changed. The 122 cases of the fleet matrix end exactly as before in the point mass, on the vehicles' own guidance. In six-DOF 51 of them were flown on both trees with the first form, one payload for each vehicle and orbit: 43 ended exactly as before, the other 8 are flights of Falcon 9, Falcon Heavy, Ariane 64, Electron and Starship. Flown again with the change above, those 8 and four more of the same vehicles end within 0.1 km of the orbit they had before, and none with less attitude gas left (Falcon 9 to 500 km: 14.6 kg, 7.0 before). All 40 dispersed Falcon 9 flights on PEG are on target. These are the third set's flights, which are open: they show the faults mended, and prove nothing new about the ascents. The gas the stage starts with (30 kg) is an estimate.

## 16. The ascent plan under a designed flight (24 December 2026)

The nose of nearly every vehicle fell and rose by 15 to 40° around its stagings. The cause and the plan that cures it are in [PHYSICS §5.1](../../PHYSICS.md); on designed ascents it changes three things of §2.

1. **Rule A.** The gravity turn still ends at 500 Pa, and the plan is blended in before that, as the dynamic pressure falls from 12 to 4 kPa and within the q·α budget. The seam at 500 Pa was the largest swing of a designed flight: the nose had followed the airflow down to a flat climb, and PEG raised it at once. Falcon 9 keeps the old rule, because its nose-up angle is fitted to its flights. A flight that burns straight to its orbit may be held at up to 60°, as PEG may, and no longer at the vehicle's own 35 or 36°: H-IIA to 420 km waited at that limit and was then lifted by 10°.
2. **PEG** corrects its five unknowns with measured sensitivities. On a weak last stage the old correction grew instead of dying out. It may turn by 1.2 rad on every vehicle, not only on Falcon 9's one long burn.
3. **Rule B** reads the orbit the mission is judged on. To a circle the engine now stops when the middle of the next revolution's lowest and highest points is at the target, not when the conic of that instant is. H-IIA with 10 t came to a conic of 250 × 250 km, which J2 made a flight of 238 × 250 km, off target; it now flies 250 × 251 km.

Straight insertions, the same pitch-over on both, point mass, the orbit as judged:

| Flight | before | now |
|---|---|---|
| H-IIA 202, 10 t to 250 km | 137 × 536 km | 250 × 251 km |
| PSLV-XL, 1.7 t to 520 km | 502 × 533 km | 517 × 524 km |
| Ariane 64, 10 t to 500 km | 389 × 622 km | 497 × 504 km |
| Vulcan, 5 t to 500 km | 488 × 523 km | 499 × 502 km |

Two rules of the search are said more closely. The published path counts among the flights that set the gentlest load. Vega-C ends its third stage at 276 km with up to 1.8 t and at 231 km with more, as its launch kits show (1.2 and 1.7 t, 1.9 t): the plan reaches 276 km with 2.1 t too, so "the highest it reaches" no longer told them apart, and before it 1.7 t had gone to 231.

The search finds a flight sooner for it: H-IIA's 10 t to 250 km took 14 ascents and now takes one. Electron's rated 198 kg to 500 km flies from a pitch-over of 14°, where it took 26°.

**The four sets of real flights, flown again.** None of them chose anything here; all four were open before. Mean error in height and in speed, point mass, one vote per flight:

| Set | the search, before | now | the vehicle's own guidance, before | now |
|---|---|---|---|---|
| First (§9), 11 flights | 9.3, 7.2 % | 8.7, 6.7 % | 26.7, 14.1 % | 22.1, 11.2 % |
| Second (§11), 32 | 10.4, 9.9 % | 9.7, 9.8 % | 25.8, 13.1 % | 24.0, 11.0 % |
| Third (§13), 23 | 9.1, 5.9 % | 9.3, 5.9 % | 20.5, 9.2 % | 21.4, 6.6 % |
| Fourth (§14), 21 | 8.8, 4.1 % | 8.9, 4.0 % | 16.9, 11.6 % | 27.2, 8.3 % |

The searched ascents stay where they were, and the 9 and 4 % the page states for H-IIA, H3 and PSLV-XL are 8.1 and 4.0 % on the same 22 flights. The same flights as before miss their orbits: Starlink 11-12, 11-15, 11-23 and 17-12. The vehicles' own guidance is nearer in speed on every set and farther in height on the last two, which are Falcon 9's: with a heavy payload it climbs straight to the height of the orbit, and near the cut-off it is up to twice as high as the flights, which go into a low orbit first. On the third set it loses 4 of the 23 orbits, where it lost 14; on the fourth it still reaches none. Launch flies the searched ascent, so this is what a flight shows only where the search is turned off or finds nothing.

**The vehicle's own guidance goes low too (2026-12-25).** Falcon 9's own guidance now ends its first burn at the 140 km of `LOW_INSERTION` with 12 t or more for a circle of 260 to 300 km, and at the 165 km of `PARKING_CUTOFF` on the way to an orbit with both ends high (`OWN_LOW_INSERTION`). In the table above its last column becomes 16.8 and 6.0 % on the third set and 7.5 and 5.2 % on the fourth; the third set's four lost orbits are reached, and on the fourth 20 of 21 with the corridor of §17 (17 before it). The one left is 17-12, whose mass was entered wrong, 17.5 t for 13.8 t ([VALIDATION §10](../../VALIDATION.md)). With 13.8 t it reaches its orbit. The 12 t come from no flight of the sets: they are the last whole tonne that the straight climb takes to every circle of 260 to 300 km that Falcon 9's own pads reach on a heading inside their corridor, with the booster kept for a drone ship, and 12.2 t to the hardest of them, 300 km at 112.4°, run the stage dry. The figures of the two sets were first flown with a floor of 14 t and are the same with 12 t: with the masses the sets give, no flight in them to such a circle carries less than 14.06 t. The first two sets were not flown again. 165 km for every higher circle would bring the third set to 15.8 and 5.8 %, but it moves the lessons' and the placement test's Falcon 9: with an engine out it lifts lesson 3.1's 23 t, which have to be too much. It is not done.

## 17. Vandenberg's launch headings (25 December 2026)

Three of the four Starlink flights §14 misses go to 53° from Vandenberg, below the 61.6° at which the app's window ended. The owner asked for the window to be set from the checked sources ("ทำเลย", 25 December).

The window is now 140–210°, where it was 147–201° with no source. What the figures rest on, and what they do not say, is in [PHYSICS](../../PHYSICS.md), "Range safety". 140° reaches 56.4° directly, so the site's own preset aims at 56.5°. 53° needs a heading of 135°, and is flown from the edge with a dogleg of up to 4.9°, within the 5° every site is allowed.

Falcon 9 on searched ascents, its booster on a drone ship, point mass unless said:

| Mission from Vandenberg | before | now |
|---|---|---|
| Starlink 11-12, 11-15, 11-23: 16.1 t to 285 × 293 km, 53.16° | 167 × 285 km, 60.0° | 284 × 287 km, 53.16° |
| the same, six-DOF | not flown again (§14: 146 × 287 km) | 284 × 286 km, 53.16° |
| 12 t to 550 km, 53° | 531 × 537 km, 56.5° | 550 × 558 km, 53.0° |
| `leo` preset, 10 t to 500 km | on target at 61.6° | on target at 56.5° |
| 15.5 t to 285 × 293 km, 70° | on target | the same flight |
| 5 t to 500 km, 110° | on target, refused by the verdict | the same flight, allowed |

Against the heights and speeds read from the webcasts of the three Starlink flights the ascent is 7.0 and 3.3 % off, where it was 6.8 and 3.1 % off on the wrong plane. A flight with a node to meet comes out 0.6° west of it with the 4.7° dogleg, and 0.2 to 0.3° without one.

Not covered: 43° from this site, which needs a dogleg of 21°; the ISS plane, 51.6°; and headings north-west of 210°, which the range's manual allows up to 301°.

## 18. Why Falcon 9 still differed from its flights, and the terms of a fifth exam (28 December 2026)

**What was asked.** The owner asked for the reason why Falcon 9 in the app still differed from real flights, and for its mending. The 44 graded flights of the third and fourth exams are open, with a reading of the overlay every second, and served for it.

**The overlay's clock.** Its speed is 3 s late (§13). Its height is later still: energy is kept on the first stage's coast above the air, and on 52 flights to a drone ship it is kept only if the height is read 2.4 s later than the speed (standard deviation 0.14 s). So the speed is read 3 s late and the height 5.4 s late. The overlay counts height from the ground below, the app from the equatorial radius; at these latitudes the overlay shows 3 to 8 km more.

**What the flights show, read so.**

| | was in the app | is now | read on |
|---|---|---|---|
| Height at T+117 s, booster to a drone ship | 36.3 km | 37.7 km | 33 flights |
| The same, booster back to land | 41.9 km | 43.4 km | 18 flights |
| Throttle through the speed of sound | 78 % from T+50 to 55 s | 74 to 75 %, from T+47.5 to 59 s with 5 t to T+53.5 to 55.7 s with 16.5 t | 42 flights |
| Throttle after it | 94 % | 94.5 %, then 96.5 % from T+110 s | 42 flights |
| Most thrust per mass of the first stage | the vehicle's | 37.2 m/s² (3.8 g) | 42 flights |
| Load left at the cut-off, to a drone ship | 12 % | 7.6 % | 33 flights |
| Nose above the airflow | 8° | 4° | 44 flights |
| First cut-off of two, higher circles and transfers | 165 km | 160 km | 13 flights |
| The same, circles of 260 to 300 km | 140 km | 135 km | 21 flights |
| Starlink's fairing | by the heating limit, about T+200 s | 21 s after the second stage lights, T+177 s | 4 press kits, T+174 to 179 s |

A plan that means to cut off at 135 km is judged on that height and not on the 140 km floor of the other vehicles (`insertionFloor`, src/physics/mission.ts). The vehicle's published masses, thrusts and specific impulses are untouched.

**The 44 open flights.** Their means, with each clock. They shaped the figures above, so this is no proof.

| | height | speed |
|---|---|---|
| 23 of the third exam, before | 3.6 % (9.3 on the clock as it stands) | 4.1 % (5.9) |
| the same, now | 3.1 % (9.9) | 3.1 % (4.9) |
| 21 of the fourth exam, Starlink, before | 3.4 % (8.5) | 3.7 % (4.0) |
| the same, now | 1.9 % (7.9) | 1.9 % (3.1) |

On the clock as it stands nothing can be seen of the mending in height: most of what is left there is the clock.

**The terms of the fifth exam, written before its set is opened.**

- The set is 21 Starlink flights of 2023 to 2026, drawn from what no exam had used, by the rule of §13 (`exam5/set5/RULE.md`, sha256 `a54db578…`). The closed file has sha256 `6b638bee…`. Their masses are estimates and no flight with a light payload is among them, so a pass speaks for heavy payloads to low circles alone.
- Seen before: the printed timeline of group 17-31 (first cut-off, fairing, second cut-off), read before the draw. No height or speed of it was seen.
- The method is frozen at `4ffb14d2` (D-64 hash `c7561c99…`). Its 21 flights, those of main `1fdf8023` and those of Falcon 9's own guidance there were flown before the opening; their files together have sha256 `cac1386b…`.
- Main reading: speed 3 s late, height 5.4 s late. Second reading: each pair of group and site has one vote. Both must hold in each term.
- T1: height and speed at most 3 % off on the mean. The bound of the earlier exams was 10 %; the app before the mending stands at 3.4 and 3.7 % on the like flights that are open.
- T2: nearer than the app before the mending on 7 flights of 10, in height and in speed.
- T3: nearer than Falcon 9's own guidance on 7 flights of 10, in height and in speed.
- T4: no orbit lost that the app before the mending reached.
- T5: at most 10 % on the clock as it stands, as in the earlier exams.
- T6: the first stage's cut-off (the row marked `meco`, which the source infers from the overlay's speed) within 3 s on the mean, read 3 s late. The cut-off of the second stage is not judged: ten of the 21 flights have no reading of it.
- The heights are compared as they stand, with no conversion from the ground to the equatorial radius: the 3 to 8 km between the two are part of the error.
- The overlay shows height in steps of 0.1 km below 100 km. At T+30 s one step is 5 to 7 % of the height, up to 0.4 points on a flight's mean. The rows stay as §6 has them.
- The four press kits behind the fairing's time are those of groups 6-95, 10-41, 15-13 and 17-31. Only the last is in this set.
- The last four points were made clearer at the reference seat's asking, before the opening. No bound changed.
- The set is opened once. A mending after it is not proven by it.

**The result.** The set was opened once, at 22:30 UTC on 28 December, after the terms and the 63 flights. The reference seat scored it from the text of these terms with a scorer of its own; the two agree within 0.02 points.

| Mean over 21 flights | height | speed | the same on the clock as it stands |
|---|---|---|---|
| The mended design | 1.97 % | 2.02 % | 7.2, 3.0 % |
| The design before | 3.37 % | 3.87 % | 7.6, 4.0 % |
| Falcon 9's own guidance | 3.69 % | 6.19 % | 6.8, 5.3 % |

**T1 to T6 hold**, in both readings. The first stage's cut-off is 1.1 s off on the mean (20 flights; 2.8 s at most). Beside the pass:

- Group 17-10, listed at 17.5 t to a sun-synchronous orbit, reaches no orbit, before or after. T4 cannot see that. Group 17-12 of the fourth set is the same case.
- Group 6-13, of 2023, is the one flight farther off in height than before (5.3 against 4.8 %).
- On the clock as it stands the own guidance is nearer in height than the mended design on 13 of the 21. No term asked for it.
- Without group 17-31, whose timeline had been seen, the means are 1.98 and 1.99 %.

**After the exam: the nose at staging.** On main Falcon 9's designed ascents turned over in six-DOF between the first stage's cut-off and the second stage's ignition, when no engine steers: the nose was let go 8° above the airflow. The mending above made it rarer. One more change cures it: the nose starts back to the airflow 6 s before the cut-off (`NOSE_DOWN_TIME`, src/physics/guidance.ts).

| How far the nose turns in the 40 s after the cut-off, six-DOF | main `1fdf8023` | examined, `4ffb14d2` | now |
|---|---|---|---|
| 5 t to 500 km, drone ship, calm | 290° | 28° | 7° |
| 16.5 t, the same | 60° | 20° | 10° |
| 1 t, recovery without a named landing place, calm | 109° | 222° | 15° |
| 5 t, drone ship, crosswind | 255° | not flown | 4° |
| 5 t, drone ship, shear | 278° | not flown | 6° |
| 16.5 t, drone ship, crosswind / shear | 61° / 57° | not flown | 10° / 10° |
| 1 t, no named landing place, crosswind / shear | 673° / 731° | not flown | 21° / 14° |
| 3 t, back to land, shear | 94° | not flown | 23° |

Each row is searched in the wind it is flown in, as Launch did then: a change of wind clears the design. (Since 29 December the search is made in still air; [VALIDATION](../../VALIDATION.md) §10.) All of them reach orbit, before and after.

It moves the ascents by 0.6 km at most. The 21 flights come out at 1.94 and 2.02 %, the 23 and 21 open ones at 3.0 and 3.1 % and at 1.8 and 1.9 %. These figures come after the opening and are not proof; the exam is that of `4ffb14d2`.

**What stays open.**

- A design meets air it was not searched in only in dispersed flights (Monte Carlo). Of 12 draws (seed 7, runs 1 to 12, 5 t to a drone ship, calm, flown to T+230 s) main lost 3 and this version 1; on 5 more of main's and 2 more of this version's the nose turned by more than 60°. The own guidance lost none and turned on 1. The path of the design's gravity turn is not steered back when the air differs. §19 mends it.
- In the second stage's burn the model stays 100 to 170 m/s short of the flights until the cut-off. The published thrust and specific impulse are kept.
- Light payloads are read from 23 open flights and proven by no closed one.

## 19. A designed turn in air it was not searched in (29 December 2026)

The Monte Carlo set flies one design through many draws of wind, density, thrust and mass. §18 left 1 of 12 such flights of Falcon 9 lost and the nose turning over on 2 more. The cause is the gravity turn itself. The nose follows the velocity, so a flight pushed a little low by the first wind turns faster from then on, stages in thicker air, and is turned over there with no engine to steer it. Real launchers fly a stored pitch programme through this part. The own guidance is spared by closing its loop as the air thins, which `noseUp` had put aside for the design.

The design now stores the turn of its own nominal flight: the pitch above the horizon against the speed over the ground, a point every 80 m/s (`AscentDesign.turnPitch`). The first stage flies the pitch of its present speed, within the same limit on q·α. The heading is still the velocity's. Speed, not time, is the measure: on time the hardest draw still turned by 32°, on speed by 7°. Only vehicles in `STORED_TURN` (`src/data/insertion-practice.ts`), which is Falcon 9, get it. It is kept only where the nominal flight with it ends where it did without. Since the same day the ascent is searched in still air and its stored turn flown in the mission's wind, as a real programme is made, and the pitch-over ends at the turn's first speed at the latest; [VALIDATION](../../VALIDATION.md) §10 has the figures ("Falcon 9's search in still air, and an engine lost"). The figures of this section were searched in the wind they were flown in.

| 12 draws (seed 7, runs 1 to 12), 5 t to a drone ship | main `1fdf8023` | §18 | now |
|---|---|---|---|
| lost by T+230 s | 3 | 1 | 0 |
| nose turned by more than 60°, not lost | 5 | 2 | 0 |
| the most the nose turned | 652° | 102° | 7° |

All 12 go on to their parking orbit. With 16.5 t (5 draws), 1 t (3) and 3 t back to land (3) none is lost, and the nose turns by 11, 15 and 23° at most. The columns of main and §18 were searched in six-DOF, that of now in the point mass; nine of the 12 draws were also flown on a six-DOF search with a point every 40 m/s, at most 10°.

Against the real flights nothing moves: the 21 flights of the fifth exam stay at 1.9 and 2.0 %, the open ones at 3.0 and 3.1 % and at 1.8 and 1.9 %. Paths differ by 0.6 km at most and every flight ends on the orbit it ended on, within 3 km.

A pitch-over set by hand, by the auto-tuner or through WebMCP drops the stored turn (`designSetByHand`, `autotune`), or it would do nothing after the first 20 s. A mission saved with a design before this flies as it was saved.

**The owner's answer.** On 29 December the owner took this climb, with the sources of #375 and Soyuz-2.1b's plans, for one heavy and fleet run and one merge: "รับแค่ส่วนที่แก้ได้แล้ว ที่ยังมีปัญหา แก้ต่อ" ([DECISIONS](../../DECISIONS.md), "Decided 2026-12-29"). Electron's climb (#377) goes on being mended.

## 20. The second stage gained speed too slowly, and the terms of a sixth exam (29 December 2026)

**What was asked.** The owner took what was mended and asked for the rest to be mended further ("รับแค่ส่วนที่แก้ได้แล้ว ที่ยังมีปัญหา แก้ต่อ", 29 December). The largest error left on Falcon 9 was in the second stage's burn: in its middle the model was 100 to 170 m/s slower than the flights, and level with them again at the cut-off.

**The cause.** The second stage was too heavy. Its 107 500 kg of propellant came from a magazine's data sheet, by way of Wikipedia. The FAA's environmental assessment of June 2020 (PDF p. 31), prints 1 135 925 lb of propellant in both stages of Falcon 9 Block 5, and 168 000 lb of oxygen with 64 950 lb of kerosene in the second stage of Falcon Heavy, the same stage. That is 105 664 kg, 1.8 t less. The flights say the same: worked out from the speed on 37 open flights, the thrust the second stage needs is flat at 970 to 988 kN through the burn with the FAA's mass, where SpaceX prints 981 kN.

| propellant | was | is now | from |
|---|---|---|---|
| Falcon 9, first stage | 410 900 kg | 409 583 kg | both stages less the second |
| Falcon 9 and Falcon Heavy, second stage | 107 500 kg | 105 664 kg | 168 000 + 64 950 lb |
| Falcon Heavy, each core | 410 900 kg | 408 989 kg | a third of 1 898 000 + 807 000 lb |

The FAA adds that the load varies with the mission, and it names no loading temperature. The empty masses stay as they were.

**The first stage's throttle, read again.** `BOOST_THROTTLE` is worked out from the flights with the vehicle's own masses. The lighter vehicle needs a point less after the speed of sound: 93.5 % and, from T+110 s, 95.5 % (94.5 and 96.5 % before). The bucket stays. This was read on the 42 open flights of §18.

**The open flights.** 65 flights, read by the clocks of §18. They shaped the throttle, so this is no proof.

| | height, before | now | speed, before | now |
|---|---|---|---|---|
| 23 of the third exam | 2.97 % | 2.87 % | 3.11 % | 3.24 % |
| 21 of the fourth, Starlink | 1.78 % | 1.65 % | 1.93 % | 1.40 % |
| 21 of the fifth, Starlink | 1.94 % | 1.94 % | 2.02 % | 1.32 % |

On the fifth set the second stage is now 19, 28, 39 and 42 m/s slow at T+300, 360, 420 and 450 s, against 66, 93, 134 and 160 m/s before. What gets worse: the heights of the flights of groups 11 and 15 from Vandenberg, by 0.1 to 1.0 points on seven of eight (from 1.5 to 2.1 % on their mean), and the speeds of the third exam's customers' flights, by 0.1 point, where the model is now 20 to 50 m/s fast.

**What a flight can carry.** The largest payload that reaches its orbit, to 0.1 t:

| | before | now | published |
|---|---|---|---|
| Falcon 9 to 200 km, expended, designed | 25.4 t | 25.4 t | 22.8 t |
| Falcon 9 to 285 km at 53°, drone ship, designed | 18.6 t | 18.4 t | about 17.5 t (Starlink) |
| Falcon 9 to a transfer orbit, expended, own guidance | 9.3 t | 9.2 t | 8.3 t |
| Falcon 9 to a transfer orbit, drone ship, designed | 7.3 t | 7.2 t | |
| Falcon Heavy to 200 km, expended | 61.0 t | 60.3 t | 63.8 t |
| Falcon Heavy to a transfer orbit, expended | 24.9 t | 24.5 t | 26.7 t |

So Falcon 9 comes nearer to its published loads and Falcon Heavy goes 1 to 2 % further below them.

**What the open light flights show.** They are not mended by this. The two GPS flights leave the first stage 100 m/s slower than the model, and CSG-3, which goes to 620 km in one burn, flies its second stage at full thrust to T+340 s and then at about 45 %, where the app's design flies 85 % throughout. One flight is too little to set a rule by.

**Left out.** Over the last 60 to 70 s of its first burn the real second stage throttles down to about 90 %. A ramp like that put the cut-off right but hardly moved the errors, and was wrong for light payloads, so it was not in what this exam judged (§21 has it since). No source prints it.

**The terms of the sixth exam, written before its set is opened.**

- The set is drawn by the reference seat (`exam6/set6/RULE.md`): 26 Starlink flights that no exam has used, at most four from a pair of group and pad, eight pairs. The missions file has sha256 `73706f65…`, the sha256 of the closed file is in the exam's folder. Their masses are estimates and none is light, so a pass speaks for heavy payloads to low circles alone.
- The draw also found six new flights of other kinds, light ones among them (TRACERS, O3b mPOWER 9-10, GPS III SV08, CRS-32, two of Amazon). They stay closed: this change is not about light payloads, and the next mending, which is, will need them.
- The method is frozen at `de611073` (D-64 hash `ab0b1029…`). Its flights, those of main `cce2aa9b` ("before") and those of Falcon 9's own guidance there are flown before the opening.
- Main reading: speed 3 s late, height 5.4 s late. Second reading: each pair of group and pad has one vote. Both must hold in T1 to T3 and T5. Rows and heights as in §18.
- T1: height at most 2.5 % and speed at most 1.8 % off on the mean. The bound of the fifth exam was 3 % for both; the app before this stands at 1.8 to 1.9 % and 1.9 to 2.0 % on the like flights that are open.
- T2: speed nearer than before on 7 flights of 10, and height not more than 0.3 points farther on the mean.
- T3: nearer than Falcon 9's own guidance on 7 flights of 10, in height and in speed.
- T4: no orbit lost that the app before this reached.
- T5: at most 10 % on the clock as it stands.
- T6: the first stage's cut-off within 2 s on the mean, read 3 s late (3 s in the fifth exam).
- T7: the second stage's speed within 50 m/s of the overlay's on the mean, at each of T+300, 360, 420 and 450 s, read 3 s late. This is the term that asks about the cause.
- The orbits aimed at are those of the fourth and fifth exams by group; group 12 has group 6's, and 13-1 goes to 43°, by Ed Kyle's list.
- The set is opened once, and scored by two readers who write their scorers apart. A mending after it is not proven by it.

**The result: one term fails.** The set was opened once, on 29 December at 12:20Z. Two scorers written apart agree within 0.01 points.

| 26 flights | height | speed |
|---|---|---|
| now, by flight | 2.38 % | 1.08 % |
| now, by group and pad | **2.62 %** | 1.12 % |
| before | 2.40 and 2.65 % | 1.64 and 1.55 % |
| Falcon 9's own guidance | 3.48 and 3.78 % | 5.93 and 5.85 % |

- T1 fails: height by group and pad is 2.62 %, over the 2.5 % that was set. T2 to T7 hold: speed is nearer than before on 20 of 26 and height 0.02 to 0.03 points nearer on the mean; nearer than its own guidance on 24 and 26 of 26; no orbit lost; the first cut-off 0.91 s off; the second stage 5, 13, 24 and 26 m/s slow at the four times, where it was 53, 79, 118 and 144.
- So the cause is confirmed on flights nobody had read, and the height is not better for it. What is left in the height is mostly between flights of one group: 15-8 of June 2025 and 15-15 of 2026, with like payloads to like orbits, are 6 km apart at T+270 s, and at T+30 s the overlay's step of 0.1 km is a twentieth of the height. A nose held a degree higher was tried and helps one half of the flights as much as it harms the other.

## 21. The second stage's throttle, and the terms of a seventh exam (30 December 2026)

With the FAA's masses the second stage's thrust can be read from the overlay to its last seconds. On each of 26 open flights with 13.5 to 16.7 t it falls from full at T+445 s to 92 % at about T+490 s and stays there (0.95 to 1.00 of full on the mean of T+450 to 480 s, 0.90 to 0.93 after T+486 s). On six flights with 3.8 to 7 t to a drone ship it stays full to the last seconds. The design now flies that (`UPPER_THROTTLE`, `AscentDesign.upperThrottle`), and between 7 and 13.5 t a share of it. No document says why the stage does it.

With it the first cut-off of the second stage comes at T+519 to 521 s on the open Starlink flights, where SpaceX's press kits print 519 to 530 s; without it, at T+514 to 517 s. The errors hardly move (speed on the sixth set 1.05 %, on the fifth 1.30 %, on the fourth 1.37 %; heights as they were), and no light flight changes.

**17.5 t to a sun-synchronous orbit.** Starlink 17-10 and 17-12 were the two flights the app could not take to orbit. Their listed mass is an estimate, and it is wrong: the acceleration of their second stage is that of the 14.4 t of the group's other flights. Flown with 14 375 kg both reach their orbit, and their speeds are 0.9 and 1.2 % off instead of 7.0 and 6.3 %.

**The terms of the seventh exam, written before its set is opened.** The set is drawn as the sixth was, from the Starlink flights left (`exam7/set7/RULE.md`). Every bound of the sixth stands as it was, T1's 2.5 % for height included, though it failed there and nothing here moves the height; "before" is main `cce2aa9b`. Two are added:

- T7 is asked at T+480 s too, where the stage is throttled down.
- T8: the median of the model's second cut-off, over the set, lies within the 519 to 530 s that SpaceX's press kits print. The overlay's own second cut-off is still not judged.
- The six flights of other kinds stay closed.
- The set came as 29 flights in eight pairs of group and pad (missions `2422f829…`, closed file `0deebc34…`, both sha256). Groups 10 and 6 fly to the orbits they had in the sixth, all others to 285 by 293 km.
- Starlink 17-6 and 17-8 are listed at 17.5 t. They are judged as listed, as every flight is; neither this change nor main takes them to orbit. They are also flown at 14 375 kg, told beside the result and outside every term.
- The method is frozen at `03e733cf`.

**Result (30 December 2026).** Frozen at `03e733cf`, opened once at 11:17Z, scored by two readers who agree on every verdict. Before is main.

| 29 closed Starlink flights | before | now | its own guidance |
|---|---|---|---|
| height, by flight and by group and pad | 3.70, 3.76 % | **3.46, 3.49 %** | 4.77, 4.85 % |
| speed | 2.24, 2.18 % | **1.65, 1.63 %** | 5.95, 5.93 % |
| second stage's speed at T+300, 360, 420, 450, 480 s | -61, -94, -143, -175, -197 m/s | -13, -28, -48, -57, -69 m/s | -154 to -289 m/s |

T2 to T6 hold. **T1 fails** on height, **T7 fails** at T+450 and 480 s, and **T8 fails** by half a second (median 518.5 s, from 517 to 523). So the set does not prove this change. T7's failure is 17-6 and 17-8 at their listed 17.5 t; at 14 375 kg, outside the terms, they are 1.0 and 1.2 % off in speed and the set is 1, 14, 30, 37 and 45 m/s slow.

## 22. The overlay's clock changed twice in 2025, and the terms of an eighth exam (30 December 2026)

**Found after the seventh set was opened.** Its height error is on the flights of January to June 2025. All of them read higher than the flights after them, by 0.5 to 1 km at T+60 s and 2.5 km at T+150 s, with the same speeds and the same final heights. That is what a different delay of the height would do.

§18 measured that delay without the model: on the first stage's coast above the air its energy is kept only if the height is read later than the speed. It did so on 52 flights, 51 of them after 12 July 2025. Done on 77 more flights to a drone ship, one reading a second (Fram2's are too poor to use), it gives three steps with nothing between them:

| Flights | height later than speed | so height is late by |
|---|---|---|
| to 24 May 2025 (23 flights) | -0.3 s (-0.4 to -0.2) | 2.7 s |
| 28 May to 1 July 2025 (10) | 1.4 s (1.3 to 1.4) | 4.4 s |
| from 13 July 2025 (95) | 2.4 s (2.3 to 2.5) | 5.4 s |

The speed's own delay did not move: the first cut-off stands where it did against the model on all three. What the app flies was read from flights of the last step alone, one apart, so no number in it changes.

**The two sets with each flight on the clock of its date.** Told after both were opened, so it proves nothing by itself:

| | height, before | now | speed, before | now |
|---|---|---|---|---|
| sixth set (26) | 1.89, 1.89 % | 1.87, 1.85 % | 1.64, 1.55 % | 1.05, 1.08 % |
| seventh set (29) | 2.04, 2.07 % | 1.94, 1.94 % | 2.24, 2.18 % | 1.65, 1.63 % |

So the height was right to about 1.9 % before this change and is now, and what this change mends is the speed.

**The terms of the eighth exam, written before its set is drawn.** The method stays `03e733cf`; only the reading of the clock is new. Every bound stands as it was. "Before" is main `cce2aa9b`.

- The set is drawn from the 100 Starlink flights no set has used, by group and pad as before, at least a third of it from before 27 May 2025 if there are that many.
- The clock of the main and second readings: speed 3 s late; height 2.7 s late to 26 May 2025, 4.4 s to 6 July 2025, 5.4 s after. T5 keeps the clock as it stands.
- A flight of group 17 listed at 17.5 t is flown at 14 375 kg, in all three methods. The four such flights that are open all show it. As listed is told beside the result.
- T1 to T8 as in §21, T7 with T+480 s.
- It is opened once and scored by two readers. Whatever it gives is told, and no further Starlink set is drawn for this change.

**Result (30 December 2026).** The set came as 18 flights (missions `c65f2676…`, closed file `87be6b57…`), 8 of them from before 27 May 2025. Opened once at 11:37Z, scored by two readers who agree on every verdict.

| 18 closed Starlink flights | before | now | its own guidance |
|---|---|---|---|
| height, by flight and by group and pad | 1.80, 1.77 % | **1.88, 1.83 %** | 2.77, 2.76 % |
| speed | 1.66, 1.62 % | **1.16, 1.21 %** | 5.53, 5.49 % |

T1 to T7 hold: speed is nearer than before on 13 flights of 18, no orbit is lost, and the second stage is 5 m/s fast to 20 m/s slow at T+300 to 480 s. **T8 fails**: the median second cut-off is 518.5 s where SpaceX prints 519 to 530 s. It is not mended here; the model ends the burn 0.5 s early at the least, and the overlay does not show when the real one ends.

What to keep in mind:

- The height is no nearer than before (1.9 against 1.8 %). What this change mends is the speed, by about 0.5 points on each of the three sets.
- The delay follows the coast above the air plus the speed's 3 s. Up there the overlay counts in whole kilometres, so the steps between dates are sure and each delay by itself is good to a few tenths of a second. Read on the climb at T+18 to 30 s the delay comes out about 1 s smaller, with the same steps.
- No light payload is in any of the three sets.
- Falcon 9's own kick went from 3.0 to 3.2° after the exam, for flights with a light payload in six-DOF (docs/VALIDATION.md §10). The design chooses its own kick: three of the exam's flights were flown again and are the same to the bit.

## 23. Light payloads, a crew and rideshares, and the terms of a ninth exam (31 December 2026)

**What was asked.** Shown the table of §20 to §22, the owner answered on 31 December "ยังไม่ใช้ แก้ต่อก่อน": not to be used yet, mend further first. Three things were open: flights with a light payload, the second cut-off half a second early, and the height, still 1.9 % off.

**What was found, on 30 open flights that are not Starlink and the 73 Starlink flights of the spent sets.**

| Flights | What their webcasts show | What the design did | Now |
|---|---|---|---|
| GPS III SV09, SV10 | throttled down for the speed of sound to T+62 s, not 58; 35.8 km at T+117 s, not 37.7; more left for the way back | 84 to 170 m/s too fast | within 45 m/s and 3 km |
| Crew-10, Crew-12, Fram2 | throttled down to T+68 s; 3.2 g and not 3.8; second stage at about 97 %; about 12 % of the load left for the way back to land (read by the Phase 5 thread from Crew-12's burns), not 15 | no design at all: the vehicle's own guidance, second cut-off at T+510 to 514 s | cut-off at T+532 s, as Crew-12's |
| Transporter 12, 14, 16, 17, 18 | a first cut-off near 160 km, then a second burn | one long burn, up to 310 km too high | within 10 km |
| 25 Starlink flights, a reading a second | the second stage throttles down again, from 91 to 87 % between T+501 and 513 s | held 92 % to the cut-off | median cut-off 519.8 to 520.6 s on the three spent sets, where SpaceX prints 519 to 530 |

- The design reads the kind of payload (`PAYLOAD_PRACTICE`, src/data/insertion-practice.ts). A Crew Dragon on Falcon 9 is now designed for, except on its way to a docking; to a circle above 260 km it is left at 200 km first. A GPS satellite with the booster back on land flies as any other payload: no such flight was seen.
- With each flight on the clock of its date (§22) the model flew 2 to 3 % low from T+150 to 270 s on all three spent sets. The nose is now held 5° above the airflow in thin air, not 4. Height on the sixth, seventh and eighth sets goes from 1.86, 2.04 and 1.88 % to 1.75, 2.01 and 1.67 %. What is left differs from flight to flight. These sets are spent, so this is told, not proven.
- Not mended: a cargo Dragon back to land climbs harder than the other flights that return (CRS-34 is 7 % faster than the model); a flight to the Moon or beyond, for which no design is found and the vehicle's own guidance flies (Blue Ghost, 14 % in height); a rideshare's mass, which no source gives, so its speed late in the burn is a guess.

**The terms, written before the opening.** The set is what §21 and §22 kept closed: the six flights of the sixth set that are not Starlink (TRACERS, O3b mPOWER 9-10, GPS III SV08, CRS-32, Amazon KF-01 and KF-02) and the closed half of the reference seat's eighth draw (Amazon LF-04, CRS-33, Transporter 13 and 15, Axiom 4, Crew-11, NAOS, SXM-10, IMAP, SpainSat NG I). IM-2 stays out: its mass is not known. The method is the commit of this section. "Before" is main `cce2aa9b`, where a crew flies the vehicle's own guidance. All 32 flights were flown before the opening. Orbits and masses the set does not give are from launchreport.neocities.org; Axiom 4 and Crew-11 are flown at 12,200 kg as Crew-10 and Crew-12 were, Transporter 13 at 3 t and 15 at 5 t as the open ones back to land and to a ship were, and LF-04 as KF-01.

The clock is §22's: speed 3 s late, height 2.7, 4.4 or 5.4 s late by date. Rows are read as in §6.

- L1: over GPS III SV08, Axiom 4 and Crew-11 the mean error is at most 3.5 % in height and 3.5 % in speed.
- L2: on each of those three the speed is nearer than before, and the height is on their mean.
- L3: over Transporter 13 and 15 the mean height error is at most 5 %. Their speed is told only.
- L4: over the other eleven, neither height nor speed is more than 0.3 points farther on the mean than before.
- L5: over the five flights of L1 and L3 the first cut-off is within 3 s on the mean.
- L6: no orbit that "before" reaches is lost.
- It is opened once and scored by two readers. No number is changed after it for the flights in it.

**Result (31 December 2026).** The method was `96e0b791`. Both files were opened once at 00:36Z and scored by two readers, who agree within 0.02 points.

| Closed flights | height, before | now | speed, before | now |
|---|---|---|---|---|
| GPS III SV08, Axiom 4, Crew-11 | 8.28 % | **2.38 %** | 7.25 % | **2.93 %** |
| Transporter 13 and 15 | 74.6 % | **2.50 %** | 18.9 % | 3.82 % |
| the other eleven | 8.54 % | 9.08 % | 6.20 % | 6.23 % |

L1, L2, L3, L5 and L6 hold: the first stage's cut-off is within 0.7 s on the mean, and no orbit is lost. **L4 fails**: the other eleven are 0.53 points farther in height, nine of them farther each. TRACERS and NAOS carry most of it; without them it is 0.24.

L5's wording was open to two readings. The second reader first took "first cut-off" as the second stage's, and scored it as the first stage's, which my scorer had been written for before the opening, afterwards.

**Changed after the opening, and so not proven by it.** The nose goes back from 5° to 4° above the airflow, the value of the sixth, seventh and eighth exams. The better heights of the spent Starlink sets did not carry over to flights not seen. With 4° the eleven are 0.21 points farther than before, the five new kinds are at 2.23 and 1.98 % in height, and the 30 open flights at 3.40 %. **So the height of a Starlink flight stays at 1.9 %.** The second stage's last throttle-down stays: with it the median second cut-off on the three spent sets is 520.6, 519.8 and 519.7 s (518.5 s on the seventh and eighth before), on sets that are spent.

**Seen in the closed flights, and left as it is.**

- TRACERS (0.9 t) cut off low, near 160 km, and lit again, where the design climbs in one burn: 54 % in height, before and now. It carried other satellites to two orbits, as a rideshare does, and the app flies it right if its payload is the rideshare dispenser.
- NAOS (1.4 t to 590 km) did climb in one burn, but gently: the design is up to 100 km above it. CSG-3 is alike (S20-LV §14).
- CRS-32 climbs harder than the model, as CRS-34 did: about 260 m/s. The app has no cargo Dragon.
- SpainSat NG I, with its booster expended, flew up to 19 km lower than the model from T+210 to 330 s.

**Falcon Heavy, found by the heavy run (31 December 2026).** With the FAA's propellant (§20) its six-DOF flight with 24.0 t to a transfer orbit ran dry some 25 m/s short, the one case of 493 that failed. Its core now throttles to 50 % beside the side boosters, 55 before, and its nose may rise to 16°. Figures, what was tried first and what it costs: [VALIDATION.md](../../VALIDATION.md) §10.

## 24. One long burn, the Moon, and what §23 had left as it was (31 December 2026)

**What was asked.** Asked for a second full run, the owner answered on 31 December "แก้ต่อ": mend further. The 46 flights whose webcasts are open were flown again, second by second. All of them were open before this section, so **nothing here is proven on a flight not seen**: two flights gave the one-burn figures, and the same two are what they are measured on.

**One long burn.** The thrust of the second stage, worked out from height and speed, is full to about T+350 s on CSG-3 (2.2 t to 620 km) and T+375 s on NAOS (1.4 t), and 58 to 59 % after that. The design held one share, 0.7 to 1, all the way. With so little thrust early the only way up was a steep one.

- The burn is now at full thrust to T+350 s and at 64 % after it (`ONE_BURN_FIRST`). 64 % is the lowest SpaceX prints for the Merlin Vacuum; the 58 % rest on a mass worked out here, and the two fit about as well.
- It also leaves more: 10.4 t in the orbit with CSG-3, 9.0 before. So one burn would now carry 4.7 t to 600 km, which Falcon 9 takes up in two. The reserve a single burn must leave goes from 1 to 2.7 %: SAOCOM 1A, PACE and CSG-3, flown in one burn, leave 3.1, 3.5 and 3.8 % in the model, and the RADARSAT Constellation and OneWeb 21, flown in two, would leave 2.2 and 2.1 %.
- The burn lasts 445 s with SAOCOM 1A, where the press kit has 461, and 444 s with PACE, where NASA has 470. CSG-3's ends some 45 s before the real one.

**NAOS was aimed at the wrong orbit in §23.** It was flown to 590 km. Its operator gives 450 km, and its webcast still climbs through 458 km at 6.5 km/s: it is flown to 465 km here. **TRACERS** is flown as a rideshare here, which it was. Both are readings of the flights, not changes of the app; "before" below has them too.

**To the Moon and beyond.** The search did find an ascent for Blue Ghost, and then dropped it: from a parking orbit cut off at 160 km the perigee ends 20 km under the target's, no burn at such an apogee mends it, and the vehicle's own guidance flew instead. Where that happens the parking orbit is now a circle at the target's perigee.

| Mean error, height and speed | before | now |
|---|---|---|
| CSG-3 | 2.1 %, 10.2 % | 2.5 %, **2.2 %** |
| NAOS, to 465 km | 2.9 %, 8.2 % | 2.7 %, **3.1 %** |
| Blue Ghost | 16.6 %, 6.6 % | **12.6 %**, **2.3 %** |
| IMAP | 3.6 %, 3.2 % | 5.5 %, 6.7 % |
| the other 42 | the same to the last digit | |
| all 46 | 3.22 %, 3.30 % | 3.18 %, 3.00 % |

IMAP is farther than before. Its first stage's cut-off is nearer, T+148.6 s for 150 (143.1 before), but it was slower than the flights whose path the design flies, by 150 m/s at T+120 s. Why is not known.

**What was looked at and left as it is.**

- A heavy ship under a fairing with the booster back on land (Cygnus NG-23 to NG-25) cuts off at T+133.8 s in the model and at 133 to 134 s in the webcasts. Crew Dragon, at 144 to 149 s, is the exception.
- A cargo Dragon climbs up to 260 m/s faster than the model on two flights and slower on a third. The app has none.
- 17.5 t to 300 km at 53° on the vehicle's own guidance, in six-DOF, with the booster on a ship, end 16 m/s short. A pitch-over of 3.4° in place of 3.2 mends it, and would move every six-DOF flight of Falcon 9 on its own guidance; the searched ascent arrives.
- SpainSat NG I is still the only open flight with its booster expended, and Fram2 the only crew to a polar orbit. One flight each is not enough to fit a path to.


## 25. Electron on its own webcasts, three exams (28 December 2026 to 1 January 2027)

Electron flew nine engines at full thrust from the pad and a second stage at full thrust, as its guide's figures allow and no flight of it does. Rocket Lab's webcasts show speed, height and a clock. Two sets were read, each with a rule written first ([VALIDATION](../../VALIDATION.md) §3, "Electron against its webcasts"; the rules, readings and scorers are in `tests/fixtures/astro/evidence/lv-electron/`).

**The first exam (28 December), missed.** Eight closed flights, method frozen at f365254: 8.4 % in height and 10.9 % in speed, for bounds of 10 % each. Build also found 446 kg to low orbit where 300 are published, and near its limit the kick stage had to end the climb. The owner's answer of 29 December ("รับแค่ส่วนที่แก้ได้แล้ว ที่ยังมีปัญหา แก้ต่อ") sent these three points back.

**The causes.** The 311 s that the guide prints for Rutherford are its value in vacuum, and the app had taken them for the pad. The empty masses were estimates without a check. Both now come from the ideal speed that each stage gains on its flights. VALIDATION §3 has the arithmetic, and says which part of it is an estimate.

**What a design takes from the flights** (`src/data/insertion-practice.ts`):

| | from | value |
| --- | --- | --- |
| the first stage's throttle, `BOOST_THROTTLE` | speeds of 30 flights | 58 to 80 % of the nine engines' thrust, a table for 100 kg and one for 150 |
| the load left at its cut-off, `CORE_LEFT` | the ideal speed gained | 5 %; 4 to 0 % where the payload needs it |
| the path, `BOOST_PATH` | heights; above 225 kg a choice | at T+140 s 60 km with 100 kg and less, 62 km with 150 to 225 kg, then down to 58.5 with 300 and 57 with 310; 71 km straight up, as F36 and F37 |
| the end of the second stage's burn, `LOW_INSERTION` | heights at the cut-off | 190 km; 285 km to circles of 700 km and more, and 250 km to those of 510 km and more at 39.5 to 42.5°, where the payload leaves enough for it; straight to a circle whose plane is more than 5° away, as F36 and F37 |
| the second stage's thrust (`engineEvents`) | speeds and the panel of propellant left | 17.9 kN, then 15.1 kN once the batteries are gone |

The path and the 190 km were set on 30 December, just before the second exam. Until then every payload passed 60 km and the second burn ended at 200 km. The repository's own test of the nose (7° at most around a staging, `tests/nose-swing.ts`) then failed on the launch in Watch, 150 kg to a Sun-synchronous orbit: it fell and rose again by 9.3° in six-DOF. Four of the five open flights with 150 kg and more
climb 1 to 4 km higher than that at T+140 s, and four of them 3 to 10 km higher at T+200 s (F40 is level at the first, F34, the heaviest, 1 km lower at the second). Nine of the 10 near-polar flights end 4 to 11 km lower. With both read from them the nose moves by 5.0° there, and the heights of those five flights are off by 2.2 % where they were off by 3.2.

**The second exam (30 December).** Method frozen at c881b6cc, 20 flights whose heights and speeds nobody who shaped it had seen, 19 graded, opened once. Height 6.7 % and speed 4.5 % in the mean (35.1 and 71.2 for the app before), for bounds of 10 % each; six-DOF gives the same. All 19 are nearer than before in both, and all reach their orbits, the second stage putting every one into the insertion orbit by itself.
**One bound fails:** both cut-offs of every flight within 10 % of its own time. 37 of 38 are; F22's second stage burnt until T+613.7 s, where F23's, with the same mass to the same orbit, stopped at 522.5 and the model stops at 539.2. No bound was moved, and the profile stays class C.

**After the exam.** Readers of the branch found faults in what follows the insertion. In the point mass, which the search flies, the kick stage's first burn was timed by what is left in the second stage, so it began at the apoapsis and not half its length before it. In both models that burn, on an ellipse, spent two or three times the propellant the perigee needs, on cancelling the radial speed as well; and a flight that ran dry just inside the band passed for one on its target. High circles and long ellipses missed for that (VALIDATION §10).
All are mended. All 50 flights were flown again: up to the second cut-off, which is what is scored, none differs in a figure.

**What stayed open on 30 December.** Two of the three points of 29 December are answered: the speed is off by 4.5 % on flights not used before, and Build finds 306 kg for the published 300. The third is answered in part: the second stage ends the climb alone on all 50 flights compared (up to 224 kg) and at the guide's limits of 198 kg to a Sun-synchronous 500 km and 264 kg to 500 km at 40°, but at the 300 kg to 180 × 500 km the kick stage still helps, on 11 % of its load. What was left then was the height at which the second stage's burn ends (190 km in the model, 263 to 334 on seven of the 30 flights read last), its thrust, which differs from flight to flight, one kind of ellipse, and the orbits that the kick stage's 20 kg of propellant no longer pay for and the app reached with 150: high circles with a heavy payload (180 kg to 1500 km, 150 kg to 1800 km), planes far from the launch site's (30 kg to 550 km at 32.7°), the full 300 kg to circles of 420 to 550 km, and GPS, GLONASS, Molniya and Tundra. The payloads and sites the exam did not have are named there too.

**The owner's answer (31 December).** Asked whether to take Electron as it stood, with the heavy run and the merge, the owner chose "แก้ต่อก่อน": mend more first, and use the reserve flights ([DECISIONS](../../DECISIONS.md), "Decided 2026-12-31 (Electron, #377; chat)"). No heavy run and no merge is authorized by that.

**The third round (31 December).** All of it is shaped by the 50 flights already read, and nothing in it is a test (the figures are in VALIDATION §3, "A third round"):

- *The end of the second stage's burn goes by the orbit.* 43 of the 50 show the height there. It is 190 km above the equatorial radius to Sun-synchronous and most other orbits, about 60 km more to 550 to 575 km near 42°, and about 95 km more to 750 and 1200 km. `higher` in `LOW_INSERTION` holds the two kinds, with a path for the first stage that keeps the nose steady; both are a fit. On the 49 graded flights the height is off by 4.3 % where the second exam's method is off by 6.2, and the speed by 4.7 (4.6).
- *The nose.* Above 225 kg no flight was read, and the path is chosen: low enough that the kick stage keeps something for 300 kg, high enough that the nose stays within the 7° of `tests/nose-swing.ts`. The second stage's three higher insertions for heavy payloads to high circles have paths of their own too, where the nose fell and rose by up to 17° on the way to 400 km. The two flights that went straight to 550 km passed 71 km at T+140 s, 12 km higher than the middle of the others; the design does too now, and the nose stays steady there, where it swung by 7.1° in six-DOF. Two cases keep a swing past the bound: the last 2 to 6 kg that still reach most low orbits, which only a wider pitch-over carries there (up to 13.1°, with 310 kg to 180 × 500 km), and at the kick stage's separation some payloads of 188 to 208 kg to 800 to 1100 km, where that stage ends the climb in 20 to 45 s (up to 9.4° in six-DOF, with 207 kg to 800 km at 90°; up to 16.3° in the point mass).
- *A low ellipse over the poles* is aimed short of its apogee by what the field adds to it, and arrives.
- *The search.* It tries several amounts of propellant left in the first stage at its cut-off, and several ascents with each. It took an amount as good when any of its ascents reached the target, and could then return another of those ascents, one that misses. It asks the one it returns now, and keeps an insertion that arrives with little to spare as the last resort. Where the second stage has enough on the published path and the kick stage cannot pay for its burns whatever the ascent, it flies that path, not a wide pitch-over.
- *Dispersed flights.* Of 168 in six-DOF, twelve draws each of 14 missions, 160 arrive, all of them up to the guide's 264 kg to 500 km. With 300 kg to 180 × 500 km, and with 285 kg to 500 km, eight of twelve do.
- *The guidance.* Of 120 flown on an earlier version of this round one was lost, 285 kg to 180 × 500 km: its second stage just lacked the orbit, and the plan of the ascent, which knows no air, took a line that dived to the ground and rose again. A stack that still climbs passes over such a line now, whatever the vehicle. And where the burn that ends an insertion fallen short comes a few seconds past the apoapsis of an orbit wholly below 200 km, it is made at once and does not wait a revolution: 294 to 295.5 kg to 180 × 500 km had no ascent for that. Both rules were too wide at first and were narrowed twice each, on what CI and readers found (VALIDATION §10). As they stand none of the fleet's 228 cases moves by them. Of 2,262 flights with an engine out four of H3's do, one in orbit 7 s later and three lost before and after, and of 976 flights to low orbits by fourteen vehicles 12, all Electron's near its limit and in orbit after 10 to 15 minutes, not 96 to 102.

**The third exam.** Its rule was written before a reserve flight was read: `RULE-3.md` in the evidence folder. The method is frozen for it at `02621817`. Ten flights, nine graded, with a bound of its own for the height at the second cut-off. They had to be read off recordings first, most of them in a browser on the owner's computer, since that site refuses automated reading.

**Its result (1 January 2027): every bound holds.** The ten were read by eye, each by a reader of its own, and the joined file's sha256 was on GitHub before the one opening. Eight are graded. F16 was seen before, and F50 could not be read: on 1 January bilibili answered with a refusal, and the reading stopped there. F99 was read from Rocket Lab's own broadcast on X.

- Height 3.6 % and speed 5.4 % in the mean (35.5 and 70.0 for the app before), for bounds of 10 %; six-DOF the same. All eight nearer than before in both, all in their orbits, all 16 cut-offs within 7.9 % of the flight's own time.
- The height at the second cut-off is off by 2.5 % in the mean. On F64 and F99, the two flights that try the change of 31 December, by 3.1 and 2.0 %, where 190 km would be off by 25. The 285 km, the climb straight up and the path above 225 kg stay untried.
- **Largest difference left:** the first stage's throttle. The model takes it from the payload, and the flights do not: F52 and F65 (165 and 138 kg) burn to T+157 s, 11 to 13 s longer than the model, and three flights with 100 kg stop 4 to 7 s sooner than it. Flights of one mission differ by as much, so nothing known before a flight tells it. Class C.
- The reserve is spent. A further change of this ascent needs flights that none of the three sets holds.

**Main taken in (1 January 2027).** Falcon 9's climb (#381) and this work changed the same four files of the search and the guidance. Together they fly as each did alone: the ten missions of the third exam come out byte for byte as frozen, in both models, and ten more of Electron, 20 to 300 kg, to the last bit in the point mass. Of ten missions of Falcon 9 nine are main's to the last bit, and so are one each of Ariane 64, Vega-C, H-IIA, H3 and PSLV-XL. The tenth, a navigation satellite to 1200 × 20 200 km, differs by 1 m and 1 m/s from the second stage's last burn on, which is steered along its path now. In six-DOF three Falcon 9 missions (Starlink, 4 t to 620 km with a landing on the coast, Crew Dragon) are main's to the last bit, and the navigation satellite reaches its orbit within 0.01 s of main's.

**The kick stage's gas (1 January 2027).** The thread that tries the app's missions one by one found two faults of Electron in six-DOF. The second stage turned over after the separation, at up to 88 °/s, with some satellites wider than the rocket. That is main's: this branch mended it with the drag such a satellite had inside the fairing. Here 48 missions drawn at random, on the vehicle's own guidance, turn at 2.4 °/s at the most, and the designed ones nearest the limit at 9. The other was still here. Near the payload limit with a long satellite the kick stage swung about until its 3 kg of attitude gas were gone, and its last burn waited in vain. Its pitch and yaw thrusters stood 0.3 m apart across a stage 0.5 m long, while the controller planned on some 33 times what they gave in pitch and 17 times in yaw (282 kg of the science satellite). They fire from the rim now, 1.2 m apart, and are counted by the pair (VALIDATION §10, "The gas that turns Electron's kick stage"). Of 63 missions flown before and after, four more arrive and none is lost.

- The third exam is not touched: its ten missions fly as frozen up to the kick stage's separation, and whole in the point mass (`RULE-3.md`, point 21).
- **Open, for the owner to choose:** the same fault, less of it, on Vega-C's AVUM+, Soyuz-2.1b's Fregat, PSLV's fourth stage and the Briz-M. In pitch their controllers brake with 3.1, 3.0, 1.9 and 1.3 to 1.4 times what a pair of thrusters gives, where 0.35 is meant (SIXDOF-VEHICLE-DATA, "Thrusters"). Whether it costs them a mission has not been tried. A mend moves the six-DOF flights of five vehicles, so it is work of its own.

**Phase 5's fix set taken in (1 January 2027).** #378 corrects a low circle after the cut-off on every rocket that can light its last stage again, hands an unfinished burn on to the next engine, and has the setup panel fly the ascent before it says ready. It and this work changed thirty files in common, eight of them in the same lines. The ten missions of the third exam come out as before the merge to the last bit, in both models, and what #378 brings mends two misses that this branch had left: 99 kg to 260 km at 73.3° on the vehicle's own guidance, and 286 kg to the station. Readers of the merge found two places where the two did not go together: the search stopped at an ascent that leaves the kick stage empty where another leaves something, and a satellite that goes on with the raise of a lost kick stage ran dry; both are mended. Of 1,500 missions of Electron drawn at random the panel calls 1,022 ready, and all arrive; of 160 more the 114 that are ready arrive in six-DOF too. Of the other vehicles' 219 cases in the fleet's matrix three move, Vega-C's, by 2 to 3 s (VALIDATION §10, "With Phase 5's fix set under it").
