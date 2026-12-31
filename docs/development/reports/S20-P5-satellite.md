# S20 Phase 5, topic 5: the satellite designer on real satellites

**2026-12-31.** Brief, with the bounds written before the code: [S20-P5-satellite.md](../plan/S20-P5-satellite.md). Base main `cce2aa9b`; main `cd888b03` (#380) and `b120c4ae` (#379) taken in on 2026-12-31. Branch `claude/project-thread-thtlfn`. Registry rows it touches: M-ORBIT-046 (one satellite model, and its known misses), M-ORBIT-047 (which starting satellites close), M-PHYSICS-028 (the node's convention: the notes on the Sun's direction only).

## สรุปสำหรับเจ้าของ

- **หน้าออกแบบดาวเทียมเริ่มจากดาวเทียมจริงแล้ว** เจ็ดดวงคือ NAPA-2, THEOS-2, ไทยคม 8, Sentinel-2, GOES-16, Galileo และ SMAP ทุกตัวเลขบอกว่าเป็นค่าที่ผู้สร้างเผยแพร่ ค่าที่คำนวณจากค่าที่เผยแพร่ หรือค่าประมาณ แบบเพื่อการสอนเจ็ดแบบเดิมยังอยู่สำหรับบทเรียนและแบบร่างเก่า แต่ไม่อยู่ในรายการให้เลือก
- **กำลังไฟของแผงโซลาร์คำนวณจากส่วนประกอบจริง** คือพื้นที่เซลล์ในแผง อุณหภูมิ รังสีตลอดอายุ มุมของแสง และวันที่หนักที่สุดของปี แทนค่ารวมค่าเดียวที่เคยใช้
- **แผงโซลาร์สอบไม่ผ่านระดับ C ทั้งสองครั้ง** ครั้งแรก ดาวเทียมจริง 19 ดวงที่ปิดไว้จนกว่ากฎจะเขียนเสร็จ ให้ค่าสูงเกินจริงเฉลี่ย 23.6 % (กฎเดิม 84.4 %) และ 11 ดวงคลาดไม่เกิน 20 % ครั้งที่สอง ดาวเทียม 26 ดวงที่มีการเผยแพร่ชนิดเซลล์ ค่าเฉลี่ยคลาดเพียง −1.7 % แต่คลาดไม่เกิน 20 % แค่ 14 ดวง ส่วนสิบดวงที่ใช้เซลล์แบบสามรอยต่อผ่านทุกเกณฑ์ ยกเว้นจำนวนดวงที่คลาดไม่เกิน 20 % ซึ่งได้หกจากที่ต้องได้แปด จึงใช้เป็นค่าเฉลี่ยได้ แต่ดาวเทียมดวงใดดวงหนึ่งอาจคลาดได้ถึงหนึ่งในสามหรือมากกว่า หน้าเว็บบอกความคลาดนี้ข้างแผงทั้งสามภาษา
- **ดาวเทียมสองดวงขาดเล็กน้อยและหน้าเว็บบอกไว้** THEOS-2 และ SMAP มีเชื้อเพลิงไม่พอสำหรับการกลับสู่โลกแบบควบคุมที่หน้านี้คิดให้เสมอ และแผงของ SMAP ขาดราว 3 % ในวันที่หนักที่สุด
- **ไทยคม 8 เข้ามาแทน GSAT-10 ตามที่เจ้าของเลือกเมื่อ 31 ธันวาคม** ที่เผยแพร่มีอายุใช้งาน มวลตอนปล่อย ไฟของอุปกรณ์ภารกิจราว 5 กิโลวัตต์ จำนวนแผงและชนิดเซลล์ วงโคจรถ่ายโอน และสัญญาณที่ส่ง ที่เหลือเป็นค่าประมาณ 30 จาก 40 ค่า ตัวสำคัญอย่างมวลแห้ง พื้นที่แผง แบตเตอรี่ และเครื่องส่ง มาจากดาวเทียมพี่น้องบนโครงแบบเดียวกัน ตามกติกาที่เขียนไว้ก่อนลองแบบ แผงตามวิธีคำนวณของหน้านี้จ่ายให้อุปกรณ์ภารกิจได้ 3.2 กิโลวัตต์ ไม่ถึง 5 กิโลวัตต์ และหน้าเว็บบอกว่าส่วนที่ต่างมาจากการประมาณ ไม่ได้แปลว่าดาวเทียมจริงไฟไม่พอ

## 1. What changed on the site

- **Where a design starts.** The picker had seven teaching designs, two of them close to a Thai satellite and five of a class. It now offers seven satellites that flew. An old draft, a lesson or a worksheet still opens the design it names, marked "earlier teaching design".
- **The array and the battery.** One function sizes both pages (`sizePowerOverYear`, `src/orbit/power.ts`): the array for the day of the year that asks the most of it, the battery for the longest eclipse, or, for cells that look straight up, for the day that draws the most near dawn and dusk and in the shadow. New mounts: a wing that turns about one axis, a fixed wing of a dawn–dusk orbit, cells on the top face. A payload may rest in the shadow.
- **The communications satellite** is Thaicom 8. It was GSAT-10 until the owner chose on 2026-12-31, on the card that asked to merge. What is published of Thaicom 8 was collected again by three seats and checked by a fourth; brief §5.1 fixed how the rest is estimated before the design was on the bench. Its loads were then set as the brief says: on the published 5 kW the array is 28 % short, and 3.2 kW is the most it carries beside the bus's 1 kW, in whole hundreds of watts. A seat of its own wrote its tests, two readers found 26 points on it, a third who tried to refute them could not, and found 6 more: words, sources and records, and one reading, which edge of the body is which. Two were there before and stay on the list: the drawing lays the wings of a one-axis mount in the page's plane, and a Thai unit can break in the middle at the end of a phone's line. No figure of the table but the three edges and the inertia that follows them moved, and no margin. One more read all of that again, worked every number out from the saved sources, and found 13 points, all of them words and records; they are mended too.
- **What the page says.** Each satellite's text names its estimates and what falls short; the array carries the error its examination measured; the list of sources at the Engineer level prints what an estimate rests on.
- **The requirements page** starts from Sentinel-2, since THEOS-2 as published cannot meet its own 0.5 m there (its mirror's diffraction), and an orbit whose array mount cannot power the satellite no longer counts as meeting the requirements.

## 2. How it was checked

| # | what | result |
| --- | --- | --- |
| B1 to B5 | the array's rule on 19 satellites kept closed | **outside class C**: [VALIDATION §9](../../VALIDATION.md), [verdict.md](../../../tests/fixtures/satellites/array-exam/verdict.md) |
| 4.6 | the same rule on 26 more satellites kept closed, whose cells are published | **outside class C again, by the spread and not by the mean**: −1.7 %, 14 within ±20 %, the largest +94.9 %; the ten with triple-junction cells −2.3 %, root mean square 19.2 %, the largest 34.1 %, and 6 within ±20 % where the bound asks for 8: [verdict.md](../../../tests/fixtures/satellites/array-exam-2/verdict.md) |
| B6 | NAPA-2's 25 W at the peak against 8.0 W round the orbit (±20 %) | met: 6.85 W, −14 % |
| B7 | NAPA-2's re-entry (±25 %) | met: −16 % at 7.6 kg, +18 % at 10 kg |
| B8 | fuel against a published Δv or burn (±5 %) | GOES-16 met (−1.3 %); SMAP's figure is of another design; the others publish none. GSAT-10, which left the picker on 2026-12-31, had **missed it as written**, 362 kg printed where thrust and time give 983 kg, set aside as a misprint |
| B9 | which satellites close | GOES-16, Galileo, Thaicom 8, Sentinel-2 and NAPA-2 without a shortfall, whatever month they start in; THEOS-2 and SMAP short of a controlled re-entry, and SMAP of 3 % of its array, each named on the page. B9 asks about the array, the battery and the Δv; the links are printed in VALIDATION, and Thaicom 8's, 3.1 dB, is the nearest to the page's 3 dB line |
| B10 | the requirements page against the bench on THEOS-2 (1 %) | met: array 0.0002 %, battery 0.12 % |

**Seats.** One agent collected the closed set, another checked the overlap and wrote the grader, two read and one settled, one wrote the reference tests (`tests/satellite-array.test.ts`) from the brief, and four reviewers read the whole change after it was written. None of them wrote the rule. The second set had seats of its own.

**The review** found 65 points, some of them by two readers, and four more seats confirmed them. Three more reviewers read what came after the second examination and found 31 points more, some of them twice, which a fourth seat could not refute: all of them words, records or tests, and no figure of the rule. The worst on the page: a warning about a mount named a day with the Sun far behind the panels and said that it lay almost in their plane; the page gave the second result without saying that silicon cells had been allowed a loss the page does not count; and a Thai sentence could be read the wrong way round. The worst of the first 65 were wrong answers on the page: a box emptied and typed again left the design refused for good; a rounding of 1e-16 called up to a third of the designs opened from the requirements page short of power; an orbit whose mount cannot power the satellite was said to meet every requirement; NAPA-2's battery was said to be sized for the longest eclipse, which it is not; and no page said that the array had failed its examination. All are mended, each with a test where one can hold it.

**The runs on `138a447f`**, the last commit before this line: CI run [1484](https://github.com/ROYIN001/Orbitlab/actions/runs/52750631172), all 12 jobs; and the topic's one heavy and fleet run, made by hand in the cloud container: 320 of 320 heavy tests in 37 files, 173 of 173 six-DOF fleet tests in 6 files. After it Thaicom 8 took GSAT-10's place: one template, its name and texts, the tests that name it and the records. Main with [#380](https://github.com/ROYIN001/Orbitlab/pull/380) was then merged in; its flights were tested by that pull request's own heavy and fleet run, [52866953923](https://github.com/ROYIN001/Orbitlab/actions/runs/52866953923) on `bdb83e2a`. This topic changes no flight code and no heavy or fleet test reads a satellite template, so its own heavy and fleet run was not made again. CI run [1508](https://github.com/ROYIN001/Orbitlab/actions/runs/52880296492) on `211d1b79`, all 12 jobs, covers the merged tree, and of the nine journeys that open the Build pages eight passed on it in Chromium here. The ninth, `r7-cross-system`, failed on main itself since #380, whose Soyuz-2.1b no longer lifts the crew ship that the journey gave it; [#383](https://github.com/ROYIN001/Orbitlab/pull/383) mends it.

## 3. What stays as it was

- No launch flies differently: `src/data/satellites.ts` and the flights' fixtures are untouched.
- The earlier seven designs keep their stored figures. Their margins move by −1 to −4 points, all of it the Sun's distance on the hardest day; the lesson built on one of them (`ipst-physics` P6) was worked through again and its key passes.
- The answers of the built app's workers were compared with main's of that day (`cce2aa9b`) in Chromium (`tests/browser/t1/worker-digests.mjs --wl`, two builds): flight, ascent search, attitude tuning, Monte Carlo, ratings, readiness, re-entry, screening and both lifetime workers are the same digest for digest. The requirements page's trades and the re-check's two satellite designs differ, as they should.
- Those two re-check records were built again (`tests/recheck-fixture-build.ts` says why); Node and the built app's worker in Chromium give the same figures for them. A design handed in in October with a power margin of 10.0 % against a floor of 10 % re-checked as 10.4 % before this change and as 6.9 % after it, so a re-check now says that it differs and fails. The re-check is among the teaching tools held since 2026-10-17.

## 4. What it does not do

- The array's error is measured, not mended. The rule is not changed after its examination, and nothing was tuned to the result.
- The battery's class stays as it was: too few satellites publish a load in the shadow, a capacity and a depth together.
- Satellite mass and heat budgets, strength, radiation on parts and cost are outside the phase, by the owner's choice.

## 5. Size

One pull request, above the usual 400 lines, for the reason the brief gives: the session may push one branch, and the rule, the satellites and the words describe one another. About four fifths of the added lines are the two examinations' folders: the readers' tables and the reports. The commits are kept apart so that each can be read alone.
