# S20 Phase 5, topic 5: the satellite designer on real satellites

> **Fifth issue, 2026-12-31.** The owner was asked whether the seven satellites, Thaicom 8 among them, may go on the site, and answered to go on mending. §5.1 gains one row, the packing of Thaicom 8's cells, and says under its tables why the row comes so late and what was not allowed beside it. It is committed before the code has it. The array's rule, its default packing, its two examinations and every bound stay as they were, and there is no third examination.
>
> **Fourth issue, 2026-12-31.** The owner chose Thaicom 8 for the communications satellite, in GSAT-10's place. §5.1 says how each figure that nobody publishes of it is estimated. It was written and committed before the design was in the app or on the bench. The review after it mended words and one reading, which edge of the body is which (the moments of inertia follow it, by up to 6 %), and moved no other figure and no margin; every such line is marked *Review*. The array's rule, its two examinations and every bound stay as they were; GSAT-10 stays in the open set of the first examination.
>
> **Third issue, 2026-12-29.** A fourth reader worked every number of the second issue out again and found the formulas right and 17 faults, 3 of them blocking, most in the readers' sheet of §4.3: a dawn–dusk satellite with a wing that turns was read as a wing edge-on to the Sun, two sizes of area could both be taken, and the batteries had no reading rule. The author of the grader then found 7 more, among them that a satellite of the closed set stands in the paper that gave the rule its radiation in medium orbit. All are answered below. Still before the closed set is opened.
>
> **Second issue, 2026-12-29.** Three readers who had not written it looked for faults in the first issue (same day, not committed) and found 49 that would have changed an answer or spoiled the examination, 18 of them blocking: the reading rules left one satellite open to two readings, the packing was taken from sources that disagree, a cant had been ignored, and an error at the beginning of life hid behind one of opposite sign at the end. Every one is answered here. The bounds of §4 were fixed before the rule was in the app and before the closed set of §4.2 was opened; where this issue changes a bound of the first it is made tighter (B2) or able to fail (B4, B5, B8, B9).
>
> **First issue, 2026-12-29.** Written by the design lane of Phase 5 on main `1fdf8023`, before any code. The owner opened the topic the same day (the Phase 5 card's answer "ครบเจ็ดข้อ", which accepts class C for satellites). Where this brief and [DECISIONS](../../DECISIONS.md) disagree, DECISIONS is right.

## สรุปสำหรับเจ้าของ

- **ปัญหาวันนี้:** แบบดาวเทียมห้าจากเจ็ดแบบในหน้า Build แต่งขึ้น สามแบบเชื้อเพลิงไม่พอสำหรับภารกิจของตัวเอง และสูตรแผงโซลาร์ให้กำลังไฟสูงกว่าที่ประกาศไว้ 16 ถึง 57 % ในหกดวงจากเจ็ดดวงที่ลองเทียบ นักเรียนจึงได้แผงที่เล็กเกินไป
- **สาเหตุที่พบ:** แอปเรียกช่องนี้ว่า "พื้นที่เซลล์" แต่ตัวเลขที่ดาวเทียมจริงประกาศมักเป็นพื้นที่แผงทั้งแผ่น ซึ่งมีเซลล์จริงราวสามในสี่ นอกจากนี้แอปยังคิดความร้อนของแผงน้อยไป ไม่คิดว่าแผงที่หมุนได้แกนเดียวหันหาดวงอาทิตย์ได้ไม่ตรงทั้งปี และให้เซลล์เสื่อมช้าเกินจริง
- **วิธีแก้:** คิดทีละสาเหตุจากเอกสารของผู้ผลิตเซลล์และของ NASA โดยไม่ปรับตัวเลขให้ตรงผล แล้วสอบกับดาวเทียม 19 ดวงที่ผู้เขียนสูตรยังไม่เคยเปิดดูค่า เกณฑ์ผ่านเขียนไว้ในส่วนที่ 4 ก่อนเปิด
- **แบบใหม่:** GOES-16 (อากาศ) Galileo (นำทาง) Sentinel-2 (สำรวจโลก) SMAP (วิทยาศาสตร์) และไทยคม 8 (สื่อสาร) ซึ่งคุณเลือกแทน GSAT-10 ข้อมูลของไทยคม 8 เกินครึ่งไม่มีใครเผยแพร่ จึงประมาณจากดาวเทียมพี่น้องที่ใช้โครงเดียวกัน และมีป้ายบอกทุกค่า ส่วน NAPA-2 และ THEOS-2 ยังอยู่ แต่ใช้ตัวเลขที่ตรวจใหม่
- **สิ่งที่คุณจะเห็นขยับ:** พื้นที่แผง กำลังไฟ และแบตเตอรี่ของแบบใหม่ ชื่อช่อง "พื้นที่เซลล์" และคำอธิบายของแบบทั้งเจ็ด ส่วนงานที่นักเรียนบันทึกไว้และบทเรียนที่มีอยู่ยังเปิดได้ด้วยแบบเดิม ตัวเลขขยับราว 3 % ตามระยะจากดวงอาทิตย์ ตารางก่อนและหลังจะส่งให้คุณดูก่อนรวม

## 1. What is settled

- **The owner's answer** (2026-12-29, 09:26 UTC, the Phase 5 card): "ครบเจ็ดข้อ". The card says the pick covers "เริ่มงานในหัวข้อที่เลือก และรับระดับ C ในสามหัวข้อข้างบน", "รันชุดทดสอบหนักได้หนึ่งรอบต่อหัวข้อ รอบละราวหนึ่งชั่วโมง ถ้าต้องรันซ้ำผมถามก่อน", and "งานที่เปลี่ยนตัวเลขหรือหน้าตาบนเว็บ ผมยังถามก่อนรวม".
- **The plan the owner approved** for this topic: "เลิกใช้แม่แบบที่แต่งขึ้น แล้วใช้ข้อมูลของดาวเทียมจริงแทน เช่น GOES-R, Galileo และ Sentinel-2 จากนั้นแก้กำลังไฟของแผงโซลาร์".
- **D-47** ([DECISIONS](../../DECISIONS.md)): "(ค) ผสม: ทุกประเภทมีแบบที่ทำได้จริงหนึ่งแบบ กรณีขาดมีป้าย". Every type has one design that works, and a design that falls short says so.
- **M-ORBIT-046** ([S13](S13-r4-vehicle-realism.md)): the requirements page and the bench use one rule for the array, the battery and the lifetime, or show the difference with its reason. The tests of d06 and d07 change only with a before-and-after table the owner approves; the "sourced" and "estimate" labels stay.
- **The communications template** is Thaicom 8: the owner's answer of 2026-12-31, 00:01 UTC, on the card that asked to merge the seven satellites with GSAT-10 among them ("เปลี่ยนเป็น Thaicom 8 ก่อน"). The card said that about half of its figures would be estimates and that it is tested and reviewed again before it is on the site. The owner is asked once more before the merge.
- **NAPA-2's mass** (7.6 kg in its builder's paper, 10 kg in the catalogue the app cites) has been put to the owner and is unanswered. This topic works on 7.6 kg as a proposal, one constant to turn back.
- **Out of the topic:** a mass budget by part, heat, strength, radiation dose, cost. The structure pages' own power estimate (`src/structure-host/power-env.ts`) keeps its 0.77, with a cell area; it is not a satellite of this designer.

## 2. What was wrong

The app's rule on main (I_d 0.77, 0.5 % a year, the full Sun at 1 AU), given each satellite's published area, efficiency and life, against its published power:

| Satellite | Published power | Area published | The app on main |
|---|---|---|---|
| GOES-R | 4830 and 5489 W after 15 years | panel | +52 and +33 % |
| Galileo | 1900 W after 12 years | panel, and cells | +57 % |
| Sentinel-2 | 1700 W after 7.25 years | cells | +18 % |
| SMAP | 2000 W new | panel | +16 % |
| Sentinel-3 | 2300 W after 7.5 years | not said which | +29 % |
| Pleiades | 1500 W after 5 years | cells | −8 % |
| GSAT-10 | 6100 W after 15 years | counted from pictures | +43 % |

1. **A panel is not all cells.** Most publish the area of the panels or do not say which. The form asks for the "solar cell area". A student's report that follows SMAD counts the packing of the cells in its inherent degradation I_d, so that I_d would belong with a panel area; a lecture's list of the same losses does not name it, and SMAD itself was not read. The app pairs it with a cell area by name.
2. **A wing that turns about one axis** meets the Sun at the β angle (at the Sun's declination on a geostationary orbit), less the cant it was built with. The app gives every wing the full Sun.
3. **Ageing** at 0.5 % a year is a figure the source gives with no orbit, fluence or glass attached. The cells' own data sheets, at the fluence their makers name for low and geostationary orbits, with ultraviolet, contamination and micrometeorites, come to 1.3 to 1.8 % a year over the lives of these satellites.
4. **The Earth's distance from the Sun** takes 3.3 % off in July. The app sizes at 1 AU.

## 3. The rule

For a panel of area A facing the Sun at 1 AU, new: P = S · η · A · I_d, as today, with S = 1361 W/m² and η the cell's efficiency at 28 °C. What changes is what I_d, the yearly loss and the angle are.

### 3.1 The inherent degradation, from its parts

I_d = packing × assembly × temperature.

| Part | Value | Source |
|---|---|---|
| Packing: the cells' area by their data sheet, over the panel's | the satellite's own where it is published, else **0.74** | see below |
| Assembly: glass 0.985, mismatch 0.980, measurement 0.980, harness and diodes 0.960 | **0.908** | NASA CR-195029 (NTRS 19950018008), table on p. 2-38. Its product of 0.809 is these with a packing of 0.900 and a cleanliness of 0.990; the cleanliness is counted in §3.2 instead |
| Temperature: 1 + c·(T − 28 °C) | c = −0.0023 per K for triple-junction cells; T = **70 °C** in low orbit, **54 °C** in medium, **53 °C** in geostationary, or the satellite's own | c: the data sheets of AZUR 3G30, ZTJ, UTJ and XTJ Prime, −0.0021 to −0.0027 new; the aged cell's coefficient is ignored, which costs 1 to 2 %. T: CR-195029 p. 2-40 (70, panels of a low orbit, heated by the Earth); JPL's *Solar Cell Array Design Handbook* (NTRS 19770007250) p. 8.5-4 (54, 53) |

**The packing's evidence**, none of it better than this: Galileo 0.717 (7.76 m² of cells on 10.82 m², both printed); SMAP 0.80 (a printed factor, though its areas of 7.0 and 7.9 m² give 0.886); GOES-R 0.67 (6720 cells, of an assumed 26.6 cm²); Sentinel-2 0.70 to 0.80 (2016 cells, of an assumed 30.18 cm², on an outline taken from drawings); CubeSat panels sold with 30.18 cm² cells 0.75, 0.68 and 0.60. The mean of the four spacecraft is 0.735, taken as 0.74. The closed set tests the figure (B4). An area that is published as **laid with cells** (a "photovoltaic assembly", "cell-covered") still has the gaps between them: its packing is **0.90**, CR-195029's (table 2-9, p. 2-38), inside the 0.85 to 0.92 of the handbooks.

**The orbit** is low with a mean altitude under 2,000 km, geostationary with a 24-hour period, medium between. Above an eccentricity of 0.1 the class still follows the mean altitude, and the rule was not examined there.

So I_d is 0.607 in low orbit, 0.632 in medium and 0.633 in geostationary orbit at the default packing. It ends where the wing's harness meets the regulator; SMAD's path efficiencies X_d and X_e begin there. If a source of X_d meant the wing's harness too, 2 to 4 % is counted twice, on the safe side.

### 3.2 The output left at the end of life

L = RF × 0.983 × 0.99 × 0.99 × (1 − 0.0025)^years: the cells' remaining factor after the life's fluence, ultraviolet, contamination, micrometeorites, and thermal cycling (Landis and Bailey, AIAA-2002-0718, NTRS 20030006444, p. 2).

- **Fluence**, 1-MeV electrons per cm²: 1e13 a year in low orbit (Spectrolab's data sheet labels 1e14 as ten years there), 4.7e13 in medium (Aerospace 2025, 12, 633, over ten years), 6.67e13 in geostationary (the same sheet's 1e15 for fifteen years). JPL 96-9's table for gallium arsenide has 1e12 to 5e12 at 555 and 833 km and 2.7e13 of trapped electrons in geostationary orbit, so the low and the geostationary figure lie on the safe side.
- **RF of a triple-junction cell:** 0.99 at 3e13 (ZTJ, the only sheet that prints it), then the mean of AZUR 3G30 (its 8 × 8 cm sheet), ZTJ and XTJ Prime (its AIAA column): 0.952 at 1e14, 0.903 at 5e14, 0.863 at 1e15, 0.633 at 1e16. From 1 at no fluence linear to the first point; between points linear in the logarithm of the fluence; above 1e16 the last value.
- The design stores a yearly loss, as today: d = 1 − L^(1/years), and (1 − d)^years is then L. For a life under half a year d is that of half a year.
- **A stored d that is the rule's own follows the design.** If a student changes the life or the orbit, d is worked out again, because the d of fifteen years used for five is wrong by up to 7 %. A d that was typed, or came with an older design (0.5 %), stays. I_d stays when the orbit changes, which costs up to 4 %: a template's own packing or temperature could not be told from a typed figure.

**A limit that is known:** an array that feeds its bus directly is held at the bus's voltage, chosen so that the array still reaches it when old. When new it works below its peak, so a rule of peak power gives too much at the beginning of life. For the examination alone, a beginning-of-life figure of a satellite whose source says direct energy transfer or a shunt regulator is compared with the peak power × the voltage left at the end of its design life, by ZTJ's sheet: 0.98 at 3e13, 0.97 at 1e14, 0.93 at 5e14, 0.91 at 1e15, read between points as RF is. The app sizes at the end of life and does not show this.

### 3.3 The angle: what a mount gets of the Sun

`k` is the mean over the sunlit part of a revolution of the cosine between the Sun and the array's normal, never negative. β is the Sun's elevation above the orbit plane; P the period; T_d the daylight.

| Mount | k | Flown by |
|---|---|---|
| `tracking`: a wing that follows the Sun about two axes, or about one with the body turning in yaw, or fixed on a craft that turns to the Sun in daylight | 1 | Galileo, Pleiades |
| `oneAxis` (new): a wing that turns once a revolution, its axis along the orbit's normal | cos β | GOES-R; Thaicom 8 (published for Galaxy 15, a satellite on the same bus) |
| `sunSide` (new): a fixed wing whose normal is the orbit's normal, for a dawn–dusk orbit; its side is the one the Sun is on for most of the year | s · sin β, s = ±1 | SMAP |
| `body`: cells on a face kept toward the Sun | cos 23.5° | as today |
| `zenith` (new): cells on the top face of a craft that keeps its base to the Earth; a circular orbit's formula, good to e of about 0.02 | cos β · P / (π · T_d) | NAPA-2 (an assumption, §3.6) |
| `spinner`: cells round a spinning drum | cos 23.5° / π | as today |

- **Cant.** A one-axis wing may be tilted from its axis for its orbit: k is then cos(β − s · cant), the cant a positive number and s = ±1 the side the Sun is on for most of the year, as for `sunSide`. Sentinel-2's is 22.5°, for its β of 17 to 27°, so k is above 0.99. The app gets no new field for it: the template is `tracking`, and its source says why. In the examination a published cant is used.
- **A mount that does not suit its orbit.** k is held at no less than 0.1. On a day when it would be less, the page says that this mount does not suit this orbit, with the date, and the design is short of power whatever its area.

### 3.4 The day it is sized on

Every day of the year from the design's date has its β, its eclipse and its distance from the Sun. The array is sized on the day that asks the most of it: the largest P_sa / (S(day) · k(day)). Today's rule takes the longest eclipse of the year and the Sun at 1 AU; for a one-axis wing in geostationary orbit the hardest day under one constant load is the June solstice, with no eclipse at all. The battery keeps today's rule, the longest eclipse of the year; for `zenith` it is the day with the largest E_b of §3.5, because as β grows the shadow shortens and the shortage near dawn and dusk grows faster.

The bench takes the daily eclipses that `worstEclipse` already samples; the requirements page the closed form at the same days' β. One function picks the day for both.

### 3.5 What draws power in the shadow (M-ORBIT-046)

The two pages part because the requirements page rests a camera in the Earth's shadow and the bench does not. One field settles it for both: `power.payloadInEclipse`. Absent, the payload works through the shadow, as every kept design has it. The new templates with a camera write `false`, the requirements page writes what its "daylight only" box says, and a menu on the bench sets it.

A `zenith` array gives less than the loads near dawn and dusk too, and that energy also comes through the battery. With p the power the regulator passes on when the Sun is at the top of its arc (X_d times the array's), D and N the loads in daylight and shadow, and f_e the shadow's share of the revolution:

    φ0 = arccos(min(1, D / p))
    E_b / P = N·f_e + D·(1 − f_e − φ0/π) − p·(1 − sin φ0)/π
    E_all / P = N·f_e + D·(1 − f_e)
    the array's mean over the daylight, P_sa = (E_b/X_e + (E_all − E_b)/X_d) / T_d

p = X_d · S(day) · η · I_d · L · A · cos β, at the end of life and on the day in question; when the array is being sized that is X_d · P_sa · π · T_d / P, so the two are solved together. The bench's battery is asked for E_b with the design's own array, the requirements page's with the array it asks for.

### 3.6 NAPA-2

Its builder's paper gives 25 W at the peak, 8.0 W on average over the orbit, 7.8 W used, and a camera on the face toward the Earth. It does not say how the craft is held when it does not image, nor where the cells are. The template takes `zenith` because it agrees with the paper's own two figures: 25/π is 8.0. Its node is at 02:06 ascending, worked out from the repository's own element set of 2021-07-25 (`src/data/napa2.ts`: the node at 334.986°, the mean Sun near 123.5°). Its panel area is worked out from the 25 W and comes out larger than its one top face, so several faces must be lit; the area is an equivalent one, and says so. With the textbook path losses the 7.8 W does not close; the template's load is therefore an estimate that does, with the 7.8 W beside it.

### 3.7 What does not change

`arrayPowerRequired`, `arrayArea`, `batteryCapacity` and the published worked examples V-P1 to V-P4 that hold them. A design a student saved keeps its own numbers for efficiency, I_d, yearly loss and mount; its answers move by the distance to the Sun.

### 3.8 The names in the code

`src/orbit/power.ts`: `ARRAY_PACKING`, `LAID_PACKING`, `ARRAY_ASSEMBLY`, `CELL_TEMPERATURE` (°C by `ArrayOrbit` = `'leo' | 'meo' | 'geo'`), `CELL_TEMPERATURE_COEFFICIENT`, `inherentDegradation({ orbit, packing?, temperature?, coefficient? })`, `FLUENCE_PER_YEAR`, `cellsRemaining(fluence)`, `arrayLife(orbit, years)` (L), `arrayLossPerYear(orbit, years)` (d), `sunOnMount(mount, beta, daylight, side = 1)` (k before the floor, `daylight` = T_d / P), `MIN_SUN` (0.1), `zenithBattery({ noon, dayLoad, eclipseLoad, dark })` (E_b / P in W, `noon` = p, `dark` = f_e), `sizeArrayOverYear(days, input)`. A day is `{ jd, beta, eclipse, period, flux }`. The input is `{ dayLoad, eclipseLoad, Xd, Xe, cellEff, Id, degPerYear, years, mount }`; the answer `{ day, k, unfit, side, power, array }` with `power` = P_sa and `array` what `arrayArea` gives for it. `src/orbit/eclipse.ts`: `eclipseYear(o, jd0, days)`, the daily samples that `worstEclipse` reads.

## 4. What counts as passed

### 4.1 The open set

Seven real arrays were seen while the rule was made, so agreement with them is not validation. Six are read by §4.3; GSAT-10, whose area and mount are estimates and whose 6100 W is the satellite's power, is shown and not counted (`tools/open-set.py` beside the sources prints this table; the closed set's readers read these too, and the report prints their column):

| Satellite | Area, cells | Life, mount | Published | Main | This rule |
|---|---|---|---|---|---|
| GOES-R | 26.62 m² panel (5 panels of 1.357 × 3.923 m), 28.3 % | 15 years, `oneAxis` | 4830 W old, June | +52 % | −4.3 % |
| | | | 5489 W old, September | +33 % | −6.0 % |
| | | | 5177 W new, June | +52 % | +1.4 % |
| | | | 5956 W new, September | +33 % | −1.6 % |
| Galileo | 10.82 m² panel, own packing 0.717, 28 % | 12 years, `tracking`, 61.5 °C | 1900 W old | +57 % | +5.7 % |
| Sentinel-2 | 7.2 m² laid with cells, 27.5 % | 7.25 years, `oneAxis`, cant 22.5° | 1700 W old | +18 % | +2.7 % |
| | | | 2300 W new | −10 % | −13.5 % |
| SMAP | 7.9 m² panel, own packing 0.80, 28 % | 3 years, `sunSide` | 2000 W new | +16 % | −3.2 % |
| Sentinel-3 | 10.5 m², not said which, 28 % (default) | 7.5 years, `oneAxis` | 2300 W old | +29 % | −18.8 % |
| Pleiades | 5 m² of cells, 27 % | 5 years, `tracking` | 1500 W old, June | −8 % | −9.8 % |
| GSAT-10 | 32.2 m² panel (an estimate), 28 % (default) | 15 years, `oneAxis` (an estimate) | 6100 W old | +43 % | −9.5 % |

One grade a satellite, the mean of the six is −4.6 % and the root mean square 9.3 % (−4.7 and 9.3 % by the grader, which walks the year from each satellite's own launch). No figure of the rule was adjusted to these, with three things to know. Galileo, SMAP, GOES-R and Sentinel-2 gave the packing. The voltage of an array that feeds its bus directly (§3.2) was added after GOES-R's beginning of life had shown too much power (+11 and +8 % with this issue's packing), so GOES-R no longer tests it. The packing of an area laid with cells was added after Sentinel-2 had been seen, and brings its old figure nearer (from +14 %) and its new one farther (from −4 %). SMAP's other published figure when new is 1800 W (+7.5 %).

### 4.2 The closed set

26 satellites collected by a separate reader who did not know the rule, 19 of them counted: those with a published array area and a published array power (13 in low orbit, 2 medium, 4 geostationary; 14 with a cell type). The file is `phase5-satellite/closed/array-set.json` in the project's folder, 147,678 bytes, 2026-12-29 09:54 UTC, SHA-256

    87ef683fc73bad13f897b86de4f24f815436d812d08b7c1aff08e0161d85cff3

The author of the rule knows the names and how many figures each kind has, not one value of the file, and may know public figures of famous satellites; the report says so. A reviewer's file listing once showed four file names of the set and no value. It is opened once, after the rule is in the app and committed:

0. **Overlap.** Before that, a seat that is not the author matches the names, and only the names, against the survey, the open sources and `src/`. A satellite whose array area and power, or whose battery figures, stand there is marked "seen" and is not counted for that quantity. Found: for the battery Terra and Hubble; for the array none by this rule. The satellite in medium orbit launched in May 2018 is marked "seen" for the array all the same: the rule's radiation in medium orbit (§3.2) is from the paper that describes it, so its end of life is no independent test. n is then at most 18.
1. **Two readers**, each given only §4.3 on a separate sheet, an empty table with the columns' names and the file, not the rest of this brief. Each writes the tables alone, the arrays' and the batteries', the input columns first (written and hashed) and the power columns after. A script compares the two; where they differ a third seat settles the cell from the quote and the text of §4.3, before anything is computed. All three tables and the count of cells that differed are committed.
2. **The grader** is a script written from this brief before the file is opened. It checks the digest, runs the app's own functions on the settled table, and prints every row, main's rule beside it, and the verdict.
3. **The settled table decides.** If a row is questioned after the grade, every row is checked again against its quote by a seat that has not seen the errors, both grades are printed, and the lower class counts. If the rule or its code has to change after the opening, the set is spent, the report says so, and no class is claimed from it.

### 4.3 How a satellite is read

This part is the readers' sheet, word for word.

**Columns.** Name; launch date; mean altitude (km), inclination (deg), local time of the ascending node (h; a descending node's time + 12 h); orbit class; area (m²); area kind (`panel`, `laid`, `cell`, `unstated`); own packing; cell type (`Si`, `GaAs`, `dual`, `triple`), and whether published or by year; efficiency, and whether published or default; temperature (°C), and whether own or by class; years; mount, cant (deg), and the line of the list used; regulation (`DET`, `PPT`, `not published`); then stage (`EOL`, `BOL`); season; `sunlight` or `mean`; published power (W); reason left out; and the quote and its place for every published cell. The batteries have a table of their own (below). A second row holds the other stage's figure where both are published, marked "not graded".

**Names and dates.** A satellite is named as the file spells it. Where the file has one satellite twice, the entry with `countsTowardEight` true is graded, and the other's power is written as not graded. A launch known only by its month or year is written so (YYYY-MM or YYYY), and its first day is taken.

**Orbit class.** Low: a mean altitude under 2,000 km. Geostationary: a 24-hour orbit. Medium: between. An eccentricity above 0.1: left out, E4.

**Which document.** Where documents differ, every column follows the order given for the power under (c) below.

**Area.** The published area of the array. A printed size or area of one panel or wing times a printed number of them is a published area; a count of cells times an assumed cell is not, and a reader's own inference from drawings is not. The kind is `cell` if the source says cells or cell area; `laid` if it says cell-covered or photovoltaic assembly; `panel` if it says panels or wings, or gives their outline; else `unstated`, treated as a panel. If the document that gives the area does not say the kind, take it from another document that prints an area within 2 % of it. No area: left out, E2. **Own packing:** a stated packing factor, else cell area over panel area where both are printed (then the area is the panel's).

**Cells.** A published type is a stated number of junctions or a cell's model name. "Silicon" is a type. "GaAs", "gallium arsenide" or "multi-junction" without a number is not, and the launch year decides: "GaAs" is `GaAs` before 2002 and `triple` from 2002; "multi-junction" is `dual` before 2002 and `triple` from 2002. No word at all: `Si` before 1995, `GaAs` from 1995 to 2001, `triple` from 2002. **Efficiency:** the figure a source gives for this satellite; else, where the file quotes the data sheet of the model named, that; else silicon 14.5 %, gallium arsenide 18.0 %, dual 22.0 %, triple 28.0 %.

**Temperature.** The satellite's own published operating temperature in sunlight (the middle of a range), else 70, 54 or 53 °C in low, medium and geostationary orbit.

**Regulation.** `DET` if the source says direct energy transfer, shunt regulator, S3R or switched array sections. `PPT` if it says peak or maximum power point tracking. Otherwise `not published`, an unregulated or battery-connected bus included.

**Years.** The year the end-of-life figure is quoted for, else the design life in orbit, with commissioning and storage in orbit, without storage on the ground, fuel reserve or "mean mission duration". Missing: 5 years low, 10 medium, 15 geostationary, marked.

**Mount,** the first line that fits:
1. a craft that points anywhere on the sky, or that turns its body to the Sun in daylight or in yaw: `tracking`, fixed wings included;
2. a medium orbit, or a low orbit that is not Sun-synchronous, with a wing that rotates or tracks, or a mount not published: `tracking`, because β there passes 55° and such craft steer in yaw;
3. a Sun-synchronous orbit whose ascending node lies within two hours of 06:00 or 18:00, where β passes 55° too: with a wing that rotates or tracks, `tracking`; with a fixed wing on an Earth-pointing craft, or a mount not published, `sunSide` if the node lies within one hour; beyond one hour a mount not published is `tracking`, and a fixed wing is left out, E3;
4. a geostationary orbit, or any other Sun-synchronous orbit, with a wing that rotates or tracks, or a mount not published: `oneAxis`, with the published cant, a positive number, if there is one;
5. cells round a spinning drum: `spinner`, the area that of the whole side;
6. anything else: left out, E3.

A missing local time on a Sun-synchronous orbit is 22:30, marked.

**Which power.** Only a power the source gives to the solar array, generator, wings or panels; a power of the satellite, bus, payload or load is not read. (a) A figure labelled end of life, else one labelled beginning of life; a figure without a label is noted and never graded. (b) In one document a table before prose. (c) Between documents: a builder's or agency's technical document, then the array's maker, then the operator's page, then an encyclopedia or catalogue; at equal rank the latest. (d) Within the chosen place the season with the lowest figure, read with its own season. ">", "about", "up to" and "minimum" are read as the number; a range at its middle. A string or section the source counts as lost is noted, not corrected for. No labelled array power: left out, E1.

**Season.** As stated: 20 March, 21 June, 22 September, 21 December. "Equinox" without a month is September; "solstice" or "summer" without a month is June; "winter" is December. Otherwise `none`. **Sunlight or mean:** `mean` only if the source calls the figure an orbit average.

**A satellite is left out only for E1 to E4,** in the settled table, before anything is computed.

**Batteries,** a table of its own, for all 26 satellites, also those left out above. Columns: name; load in the longest eclipse (W); length of that eclipse (min); energy (Wh) and how it was found (`published`, `voltage`, `cells`); depth of discharge (0 to 1) and its kind (`reached`, `expected`, `limit`, `season's average`); the quotes and their places. The load is the satellite's in the shadow; a load that the source does not tie to the shadow is written and marked `not said`, and the row is then not graded. Energy: watt hours as published (at the beginning of life), else amp hours × the battery's published mean voltage, else amp hours × cells in series × 3.6 V (lithium-ion), 1.25 V (nickel–hydrogen) or 1.2 V (nickel–cadmium). A bus voltage or an end-of-life capacity is not used. An "at most" or an allowed depth is a `limit`. A figure that is missing stays empty.

### 4.4 What the grader computes

- P = 1361 · (1 AU / r)² · η · A · I_d · L · k, with I_d from §3.1 (packing 1 for a cell area, 0.90 for one laid with cells) and k from §3.3 with the cant; for a `spinner` k = cos β / π on the date, since 23.5° is the app's worst case. A stated packing beside an area laid with cells counts for B4 only. β and r are those of the satellite's own orbit on the date, its node set by the mean local time that sources print (the app counts from the true Sun, up to 16 minutes off); β is the Sun's declination on a geostationary orbit. A `mean` figure is compared with P · (1 − f_e); where it has no season at the beginning of life, or the orbit is neither Sun-synchronous nor geostationary, f_e is that of β = 0 at the mean altitude.
- The year is the 365 days from launch. An end-of-life figure with no season is compared on the day S · k is least (for a mean, S · k · (1 − f_e)); a beginning-of-life figure with no season at 1 AU and the best angle the mount allows, k = 1, or 1/π for a `spinner`.
- L is §3.2's for triple-junction cells. For older cells, all causes, fixed here: low orbit silicon 3.75 % a year, gallium arsenide and dual junction 2.75 %; geostationary 4 % and 1.25 %; medium 4 % and 2.75 %. Their temperature loss: silicon −0.46 %, gallium arsenide −0.22 % per K, dual junction as triple. New: L = 1, or for a `DET` satellite with triple-junction cells §3.2's voltage factor; `not published` has 1.
- e = (rule − published) / published, unrounded. The mean is the arithmetic mean of e, one weight a satellite. "Within ±x %" is |e| ≤ x/100, ends included. n is what remains after E1 to E4 and "seen".

### 4.5 The bounds

| # | What | Bound | Known before |
|---|---|---|---|
| B1 | closed set, triple-junction cells: the mean of e | within ±10 % | the open set, −4.6 % |
| B2 | closed set, triple-junction cells: each satellite | at least four fifths of n within ±20 %, none beyond ±35 %, the root mean square of e at most 20 % | the open set, 6 of 6, 18.8 %, 9.3 % |
| B3 | closed set, all counted satellites: B1 and B2 again | the same | no |
| B4 | closed set: the mean of the packings that a source states or that a cell area and a panel area, both printed, give | 0.67 to 0.81 | no |
| B5 | closed set, battery: load × eclipse / (0.9 × energy) against the depth reached or expected in the longest eclipse | at least three quarters within ±20 % of the published depth | GOES-R −4 to +3 %, Galileo +7 to +26 %, by which figures are taken |
| B6 | NAPA-2: 25·cos β/π at its node of 02:06 on 2021-07-25 against 8.0 W on average | within ±20 % | yes: 6.85 W, −14 % |
| B7 | NAPA-2's re-entry against the date it came down | within the repository's ±25 % | yes: −16 % at 7.6 kg, +18 % at 10 kg |
| B8 | each template's fuel and engine, where a source publishes the total Δv of the satellite in the same mass state: Isp·g₀·ln(m₀/m₁) at least that total, and at most 1.05 of the capability if one is given; where only a burn is published, that burn's fuel | as written, the burn within ±5 % | partly |
| B9 | each template on the bench | `goes16`, `galileo` and the communications satellite (`gsat10` until the fourth issue, `thaicom8` since) without a shortfall; at least one of `sentinel2` and `gistda-theos2` and at least one of `smap` and `rtaf-napa2` without one; any other shortfall carries a D-47 label that names it | partly |
| B10 | the requirements page and the bench on THEOS-2, the same loads and the same date | array and battery within 1 % | 0.003 % in a prototype |

**B5** grades the rows of the batteries' table that have a load in the shadow, a length, an energy and a depth that is `reached` or `expected`.

**Counts.** Triple-junction means the settled cell type `triple`, published or by year; the rows whose type is published are printed apart too. Fewer than 8 triple-junction satellites: B1 and B2 are "not tested". Fewer than 16 satellites, or 16 less those marked "seen": B3 "not tested". Fewer than 3 packings: B4 "not tested". Fewer than 4 batteries: B5 "not tested", and printed. By their names and launch years alone 11 of the 19 were launched in 2002 or later, so B1 and B2 may end as not tested however good the rule is.

**What the grade means.** B1, B2 and B3 passed, B4 passed or not tested: class C. B1 and B2 passed, B3 failed or not tested, B4 passed or not tested: class C for triple-junction cells only. B1 or B2 failed or not tested, or B4 failed: outside class C, and the page states the mean and the spread measured. Nothing is adjusted to the closed set. B5 failed or not tested leaves the battery's class as it is, and the page says so; B5 passed is stated with its count and claims no class. B8, B9 or B10 failed stops the pull request. B6 and B7 are checks whose result is known, no evidence for a class.

**Printed, not bounded:** the rows with the default packing apart from those with their own; main's rule on the same table; and, for every satellite that publishes both, the published ratio of the end of life to the beginning against the rule's. GOES-R's own is 0.92 to 0.93, where the rule has 0.80 of the peak power, and 0.88 with the voltage of §3.2.

### 4.6 The first examination's result, and a second set

**Result, 2026-12-29.** Two readers, a third seat for the 6 of 888 cells that differed, the tables committed (`cc8ace71`), then one run of the grader (`tests/fixtures/satellites/array-exam/verdict.md`): **outside class C.** All 19 counted satellites: mean +23.6 %, 11 within ±20 %, the largest +136.5 %, root mean square 54.3 % (main's rule on the same table: +84.4 % and 112.7 %). The ten read as triple-junction: +48.4 %, 4 within ±20 %. B4 failed (mean packing 0.849). B5 not tested. This stands, the page says it, and nothing is adjusted to it.

**Seen after the grade, so no evidence of anything:** seven of those ten had no published cell type and got it, with 28 %, from their launch year alone. The grader prints the three whose type is published apart: −6.3 % and 10.2 %. In the designer nobody guesses: the cells' efficiency is a number the student types, and it shows its source.

**So one more examination, of the same rule, on a narrower question:** how far off is the array's power when the cells are known? Written here before anything is collected:

- The rule is the code of `8ba5850b`, unchanged. If it changes, both sets are spent.
- **Admission.** An Earth satellite (eccentricity up to 0.1) launched in any year, in neither set and not seen before (§4.2, step 0), whose sources print: the array's area, as §4.3 reads one; an array power whose own quote names the array, generator, wings or panels and says beginning or end of life; the cells' number of junctions, model or material, or their efficiency; and the orbit. Every satellite found that meets it goes in, none is dropped for its figures, and the collectors neither compute a power from an area nor see this brief. Those looked at and refused are listed with the reason.
- **Reading.** §4.3 and §4.2's seats and order, with two lines stricter: a cell type is only ever published, "by year" is left out as E5; a stage counts only if the quote itself says it, else E1.
- **Bounds.** B1 to B4 and the counts of §4.5 as they stand. Passed: class C where the cells are known, said beside the first result, which stays on the page. Failed or not tested: outside class C, and the page prints both. There is no third set.

**The second closed set, 2026-12-29 12:08 UTC.** Three collectors who had not seen this brief, then a seat that joined their lists, checked every quote against its saved text and matched the names against §4.2, step 0. 42 satellites, 34 in low orbit and 8 geostationary, by the words of their sources 16 with triple-junction cells, 1 dual-junction, 9 gallium arsenide and 16 silicon; 247 looked at and refused, with the reason. GOCE and TerraSAR-X are marked "seen": the open sources and the Phase 5 survey print their arrays. The author of the rule knows the names, these counts and the collectors' remarks on how a source words a figure, not one value. The file is `phase5-satellite/closed/array-set-2.json` in the project's folder, 445,815 bytes, SHA-256

    403ccc69600840c77f24b3f87b80f7c613c1527e325630a1a2904892eb56c565

This line and the digest are committed before the file is opened. The overlap's list is `tests/fixtures/satellites/array-exam-2/seen.json`.

**Read and settled, 2026-12-30, before the grader is run.** Two readers, each alone with the sheet and the closed file, then a third seat for the 23 of 1,456 cells that differed, 16 of them in the reading and 7 in the rounding. The tables are in `tests/fixtures/satellites/array-exam-2/`. Left out by the sheet: AlSat-1 (E1), INTELSAT VI (E2), BILSAT-1, LAPAN-A3, SAC-B and SAC-C (E3), INSAT-2E, DEMETER, HJ-1C, SAMPEX, SAR-Lupe, VRSS-1 and YouthSat (E5).

- **One ruling by the author, made on the third seat's question and on nothing else:** KOMPSAT-6's source says it "has not been launched yet". The admission above asks for a launched satellite, and without a launch there is no year to walk. It is left out as E0, a reason the grader has gained for it; no other cell of the settled table was touched.
- **What is printed beside the verdict and binds nothing:** the same grade with one of the readers' open doubts at a time decided the other way, KOMPSAT-6 counted among them. The list, `other-readings.json`, is written and committed with the tables, before anything is computed.

**Result, 2026-12-30.** The tables committed (`45880cb3`), then one run of the grader (`tests/fixtures/satellites/array-exam-2/verdict.md`): **outside class C.** The 26 counted satellites: mean −1.7 %, 14 within ±20 %, the largest +94.9 %, root mean square 28.8 % (main's rule on the same table: +53.5 % and 70.4 %). The ten with triple-junction cells: mean −2.3 %, the largest 34.1 %, root mean square 19.2 %, and 6 within ±20 % where 8 were needed. B1 passed, B2 failed on that count, B3 failed, B4 and B5 not tested (two packings, no battery). Both results stand, the page prints both, nothing is adjusted to either, and there is no third set.

## 5. The templates

Each is the satellite as flown. A figure is published, worked out from published ones (the source text says how), or an estimate with its label. Where the published figures do not give an array or battery load that the rule closes, the load is what is estimated, never the array. Sources with their quotes: `phase5-satellite/sources/` in the project's folder, 915 quotes checked by script against the saved texts.

| Id (new) | Satellite | Orbit | Launch and dry mass | Array and mount |
|---|---|---|---|---|
| `goes16` | GOES-16, weather | geostationary | 5192 kg, 2864 kg | 26.6 m², `oneAxis` |
| `galileo` | Galileo FOC, navigation | 23,222 km, 56° | 730 kg, 667 kg | 10.8 m², `tracking` |
| `sentinel2` | Sentinel-2, Earth observation | 786 km, 98.62°, 22:30 ascending | 1144 kg, 1011 kg | 7.2 m² laid with cells, `tracking` (the cant, §3.3) |
| `smap` | SMAP, science | 685 km class, 98.12°, 18:00 ascending | 944 kg, 863 kg | 7.9 m², `sunSide` |
| `thaicom8` | Thaicom 8, communications | geostationary | 3025 kg, 1270 kg (an estimate) | 29.1 m² (an estimate), `oneAxis` (an estimate): §5.1 |
| `gistda-theos2` | THEOS-2, Earth observation | 621 km, 22:15 ascending | 455 kg, 425 kg (an estimate: sources differ) | an estimate, `tracking`: fixed wings, the craft turned to the Sun in daylight as THEOS was |
| `rtaf-napa2` | NAPA-2, science | 520 × 540 km, 97.5°, 02:06 ascending (worked out, §3.6) | 7.6 kg | from 25 W peak, `zenith` |

**The seven old templates stay in the code and leave the picker.** A kept draft, a lesson, a worksheet and EduSat name them by id, and their answers must not change under a student. They are labelled "the earlier teaching design" where one is open. `src/data/satellites.ts`, the Launch section's catalogue, does not change.

### 5.1 Thaicom 8, and what is estimated of it

Built by Orbital ATK on its GEOStar-2 bus for Thaicom, launched on a Falcon 9 on 27 May 2016. Collected on 31 December 2026 by three seats and checked by a fourth, every quote against its saved text: `phase5-satellite/thaicom8/collected.json` in the project's folder.

**Published of it, or worked out from what is:** a life of 15 years, 3025 kg at lift-off (Spaceflight Now; the operator and SpaceX print about 3000, the maker at most 3200), about 5 kW for the payload, two wings of four panels with UTJ cells, the transfer orbit it was tracked in, a carrier it sends to South-East Asia. **Published by nobody we could read:** dry mass, propellant, the panels' area or power, the batteries, the loads, the transmitters' power, the EIRP, the pointing, the wheels.

**The rule for the second list,** in this order. A figure so found is an estimate, carries the label, and its source says what it is taken from:

1. the figure of its twins, the satellites on the same bus with four panels a wing and a payload of about 5 kW, 24 Ku-band channels first. Several twins that agree: the figure. That do not: the mean, of a ratio where the size differs;
2. the figure the maker prints for the bus, or for the kind of part;
3. the designer's own figure for a satellite of this kind, as it stood for GSAT-10. *Review:* these carry the label without a text.

| Field | Value | Kind | From |
|---|---|---|---|
| design life | 15 years | published | the operator, the maker, SpaceX |
| dry mass | 1270 kg | estimate, 1 | dry over lift-off mass of Amazonas 4A 1241/3000, SKY Mexico-1 1250/3000 and Intelsat New Dawn 1283/3000: 0.419 × 3025, to 10 kg. Range 1220 to 1400. *Review:* they are the three on this bus that lifted off at 3000 kg, nearest to 3025; Optus D3, a twin by step 1, lifted off at 2500 kg with 1188 kg dry (0.475); in the place of New Dawn, which has 16 Ku-band channels and 14 C-band ones, it would make it 1316 kg. SatBeams, which gives SKY Mexico-1's dry mass, has 2475 kg for its lift-off, where its launch kit has 3000 |
| propellant | 1755 kg | estimate | 3025 less the dry mass, both propulsion systems and the pressurant together |
| body | 1.75 m high × 1.7 m wide × 1.8 m long | estimate, 2 | the maker's sheet for the bus, p. 4; Hall (AMOS 2011) has the same three for Galaxy 15. *Review:* the first commit had the three on other edges; no margin moved. The kits' 4.7 × 2.5 × 3.2 m of Amazonas 4A cannot be the bare box |
| panels' area | 29.1 m² | estimate, from the bus | eight panels, published, of 3.64 m² (2.17 × 1.68 m), measured on the line drawing of Galaxy XII in its launch kit, scaled by its printed span. Range 25.6 to 31. *Review:* Galaxy XII and 15 have two panels a wing, so they are not twins by step 1; and the spans of Amazonas 4A, SES-2 and New Dawn, 23 to 25.6 m, would allow 32 to 36 m² if their panels and not their yokes are longer |
| cells | 28.3 % | estimate, 2 | UTJ is published; the figure is Spectrolab's for its UTJ cell, whose maker here is not said |
| packing of the cells, and so I_d | 0.89; I_d 0.762 | estimate, 1: counted on a picture, not printed | *Fifth issue, added after the shortfall had been seen; more under the tables.* The drawing on p. 1 of the maker's sheet for Thaicom 8 (FS014_13_3695): each panel has 24 rows of about 52 cells, less about 25 cut out for hinges and fittings, so about 1,220. At 26.62 cm² a cell, the smaller standard size on Spectrolab's UTJ sheet, they cover 3.25 m² of the panel's 3.64 m². The drawing of Amazonas 4A, a twin by step 1, shows the same grid. Range 0.87 to 0.92 |
| mount | `oneAxis` | estimate, from the bus (*Review:* the first commit had "1") | Galaxy 15's panels "articulate about an axis aligned with Earth's N/S poles" (Hall) |
| batteries | 9680 Wh | estimate, 1 | two of more than 4840 Wh, printed for SES-8 and eleven more satellites of the bus. *Review:* not the mean with Amazonas 4A (more than 5053) and Optus D3 (5140 when new), because AMC-21's sheet has 9680 Wh as the total at the end of life |
| depth allowed | 0.8 | estimate | the shared figure for this orbit; also what Saft rates its cell for |
| bus load | 1000 W | estimate, 1, with one exception | the least that end-of-life power leaves after the payload's on a twin (SKY Mexico-1, 6.0 less 5.0 kW). Range 600 to 1300. *Review:* the least and not the mean, because what is left on each twin (1.0, 1.28, 1.75 and 2.2 kW) holds its power margin too, so each is an upper limit. With the mean, 1.56 kW, the payload would have 2.7 kW |
| payload load | the rule below | estimate | published: about 5 kW |
| engine | 450 N, 326 s | estimate, 2 | IHI's product page for the BT-4, which the press names on this satellite; IHI's brochure has 329 s and its releases 500 N |
| Δv to the ring | 1487 m/s | worked out | 347 × 90,190 km at 21.2° (Jonathan's Space Report 726), two burns, the change of plane shared so that their sum is least |
| transmitter | 120 W | estimate, 1 | SES-8's tubes, 24 channels and about 5 kW too. *Review:* Optus D3 has 125 W |
| antenna | the round dish of 35.7 dBi | estimate, 1 | 55 dBW over Thailand (range 52 to 57), from Amazonas 4A's 47 dBW contour and the two beams' areas, with 1.5 dB lost before the antenna. Its reflectors of 2.4 to 2.7 m shape the beam. *Review:* this reads the outline that Thaicom draws, which has no level on it, as the same kind of line; Star One C3's map, worked the same way and brought from its 140 W to 120 W, gives 52.5 dBW; the power of Amazonas 4A's tubes is not published |
| carrier | 11.52 GHz, 59.4 Mbit/s, 3.65 dB | published, worked out | LyngSat's list for 11,520 MHz: DVB-S2, 8PSK 2/3, 30 Msymbol/s. ETSI EN 302 307-1, Table 13: 1.980636 bit a symbol and an E_s/N₀ of 6.62 dB, without a receiver's own loss |
| receiver | a 0.6 m dish, 250 K, 4 dB | estimate | a home set as sold in Thailand for this satellite, in rain that Bangkok passes 0.2 % of the time (an operator's slide at an ITU seminar, 12.2 GHz) |
| pointing | 0.1° | estimate, 2 | the maker's sheet for payloads hosted on this bus |
| wheels, dipole, centre of pressure | 50 N·m·s, 10 A·m², 0.3 m | estimate, 3 | as for GSAT-10 |

In the template from its first commit, `89b0e1d6`, and missing from the table until the review:

| Field | Value | Kind | From |
|---|---|---|---|
| regulator | `DET` | estimate, 3 | as for GSAT-10; the maker's sheet for the bus says only that its power is regulated to 36 V. With `PPT` the payload would have 3.0 kW |
| loss before the antenna | 1.5 dB | an assumption | it cancels in the EIRP, which the antenna's row is made to give |
| inertia | a uniform box | estimate | the lift-off mass in the body above, without the wings, as for the other satellites |

**The packing's row, and why it comes last** (fifth issue).

- **The field had no row.** The packing stood at 0.74, the array rule's default, which is none of the three steps above, and neither the table nor its review said so. It was noticed when the payload had come out at 3.2 kW where the maker prints about 5. This row was written after that shortfall had been seen, and after the seat that checked the count had worked out what it gives, 4,100 W by the rule for the loads below. So it is not a blind estimate, and the reader is told.
- **What it rests on.** The count uses no power figure. Two readers made it apart, each straightening the drawn panels anew, and a third, who checked both, made it again: 24 rows each time, 52 to 54 cell spacings along a panel with its two wiring strips, and 0.89 from all three. NASA CR-195029, p. 2-38, has 0.85 for panels with cut-outs to 0.92 for clear ones.
- **What is assumed.** The cell's size and its maker: the sheet says only UTJ, and the spacing of about 4.0 × 7.0 cm fits only the smaller of Spectrolab's two standard sizes. The drawing is an advertisement and no plan. The sheets of Thaicom 8 and Amazonas 4A may share artwork, so they are not two witnesses.
- **It is this satellite's own and not the bus's default.** Facing the Sun after 15 years the array gives 6,840 W with 0.89 and 5,685 W with 0.74. The launch kits of seven sisters with four panels a wing print 6,000 to 7,000 W, 6,497 W on average, so 0.89 is 5 % over that and 0.74 is 12 % under. Four more with four panels a wing print less and had been set aside before this question came up, as the power of a payload or as misprints: Intelsat 11 (4,400 W), Optus D2 (4,000 W), Star One C3 (5 kW) and HYLAS 2 (5,140 W). For Optus D2 that is shown, for the others it is a judgement. The satellites of the bus with two or three panels a wing fit less than 0.89: with it this calculation is 17 % over what is printed for Horizons-2 and Telkom 2, and 30 % over Galaxy XII and Galaxy 14. The array rule's default stays 0.74.
- **What was not allowed,** because each would only move the payload toward 5 kW: an area of 33 m² or more (drawings of three sisters, scaled by their printed spans, give panels 2.17, 2.17 and 2.24 m long, where the table has 2.17); 0.91 to 0.95 by day from the array to the loads in place of the page's 0.85 (no document ties the top of that range to this bus, and it would change every satellite with direct energy transfer); a bus load under 1,000 W; and a packing of 0.90, or 29.4 m² from the same count, for the next hundred watts.
- **What it gave on the bench:** 4,100 W, as worked out beforehand; the most is 4,163 W. The two loads that the rows above name in passing were worked out with 0.74: with the mean of the four bus loads it is now 3.6 kW, and with `PPT` 3.8 kW.
- **What the page still prints** beside the load that this gives: the maker's 5 kW for this payload, and that the maker offers the bus for payloads of up to 5,550 W after 15 years.

**The loads.** The published 5 kW goes on the bench first, with the bus load above. If the array or the battery is short on any day of the year from the bench's date, the rule of §5 holds: the load is what is estimated, never the array. The payload's load is then the most, in whole hundreds of watts, with neither short on any of those days, and the text says that the maker prints about 5 kW and what this array gives. No other figure of the table moves, whatever the bench says; if the Δv is short, the design carries the label and B9 has failed.

**B8** has nothing to ask of it: no total Δv and no burn is published.

## 6. The work

1. `src/orbit/power.ts`, `eclipse.ts`, `satellite-cores.ts`: §3.8.
2. Both pages on the rule: `src/design/satellite-model.ts`, `satellite-spec.ts`, `requirement-inverses.ts`, `requirement-trades.ts`, `requirements-page.ts`, `src/config/satellite-design.ts`; every place that asks whether the array is a wing (`satellite-area.ts`, `satellite-drawing.ts`, the figure on the page); the lesson locks (`src/lessons/design-lesson.ts`) for the new field and for a d that follows the design. A design read from a file with a mount or field an older version does not know is refused by name, as today.
3. Freeze: commit; then §4.2.
4. `src/data/satellite-templates.ts` and the text of three languages: the seven satellites, "solar panel area", the notes of D-47, the measured error beside the array.
5. Lessons, packs and worksheets that start from an old template: each still teaches what it says and its key still passes.
6. Stale records: IMPLEMENTATION-STATUS, VALIDATION, PHYSICS on the Sun's direction and the 1367 W/m²; the registry's M-PHYSICS-028, M-ORBIT-046, M-ORBIT-047.
7. Selected checks, an independent review, main taken in after PR 374, the topic's one heavy and fleet run, the before-and-after table to the owner.

**Seats.** The closed set was collected by one agent. Another does the overlap check and writes the grader. Two read the set and one settles. The tests that hold the rule to its sources are written by one more from this brief. The reviewer is none of them, and none of them wrote the rule.

**Size.** One pull request, above the usual 400 lines: the session may push one branch, and the templates, the rule and the words describe one another. The commits are kept apart so that each can be read alone.

## 7. The verdict against the flight

Written on commit `8e4f9968`, before any code of this section.

### 7.1 What was wrong, and why each flight ends as it does

The page offers THEOS-2 and Sentinel-2 a Soyuz-2.1a and says "Ready to fly"; the flights end at 196 × 610 km and 197 × 787 km. An independent reader found it. To find the causes, 521 pairs were flown whole before the rule was written: the seven flown satellites and the seven teaching designs by the page's own "Fly it", and the seven satellites of the catalogue with an engine of their own, each to its own orbit, on the 22 rockets on offer and the 4 historical ones (the cargo ship on its own carrier only), as a point mass, launched from 2026-10-01 12:00 UTC on, to 110 hours. That is `LONGEST_MISSION` (`src/physics/mission.ts`), the app's own limit for a whole mission. Of the 239 that the verdict does not fail, 43 miss: 18 that it calls "ok" and 25 that carry a caution. Their causes, read from the burn sequencer (`src/physics/sim/burns.ts`) and the flights' events:

| Class | Pairs | What ends the flight |
|---|---|---|
| A. The trim of the highest point does not fit in one burn | 18 (11 ok) | Nothing in the rocket lights again, so it leaves the satellite at about 200 km × the target's height. The highest point that the sequencer forecasts is some 20 km too high (THEOS-2 on Soyuz-2.1a: 200 × 644 km for a 621 km orbit), and it asks the satellite for a small burn to bring it down. That burn is aimed at the forecast orbit and is made once: when it has lasted a tenth of a revolution (at most 900 s) and is not done, the mission is given up. THEOS-2's 4 N needs 717 s for its 6 m/s and is given 556 s. (Corrected with the code: as first written, this row had the forecast low and the burn lifting it, and no seconds. The rule and the bounds are as they were) |
| B. The passes run out | 2 (2 ok) | The satellite lifts its lowest point in burns of at most 0.12 of a revolution, one each time round, and the sequencer re-plans at most 16 times (`MAX_REPLANS`). THEOS-2 and Sentinel-2 on Long March 2D end at 530 × 622 km and 326 × 789 km |
| C. A turn of the plane made in passes | 9 (0 ok) | The satellite's engine turns the plane to the equator in several burns. Between them the sum of the errors in height and plane does not fall, and two such re-plans end the mission: GOES-16 and the communications satellites on Falcon 9, Atlas V 551 and Starship |
| D. The satellite runs out of propellant | 12 (3 ok) | The rocket's last stage has less left than the plan asks of it, or none, and the satellite spends its own tank on the way: on Long March 3B/E, Soyuz-2.1b, Starship, PSLV-XL, Vega-C and Long March 2D |
| E. Not over after 110 hours | 1 (1 ok) | Galileo on Starship: the last stage runs dry on the way, and 4 N finishes in one burn of an hour at most each 14-hour revolution |
| Other | 1 (1 ok) | SMAP on Soyuz-2.1a: nine passes of its 18 N engine, and the last re-plans on a nearly round orbit leave the apogee 17 km high |

The verdict missed them because it flies its check (`probeForVerdict`) only where the budget on paper is tight, and then asks whether the Δv is enough, not whether the engine may burn for as long as it needs. On paper none of the 18 called "ok" is short. (Corrected with the code: this said that none of the 43 is; two with a caution are, in the ascent.)

### 7.2 The rule

1. **When the check flight is flown.** As now, and also where nothing in the rocket can light again and the satellite's own engine has to finish, and where the last stage can light again but the Δv that the plan leaves it on paper is not clearly more than the burns after the ascent. "Clearly" is measured on 3,280 missions of inert payloads on the rockets on offer, to every orbit of the Launch section's menu at 16 loads from 10 to 85 % of the rating. 1,829 of them have a last stage that lights again and were called neither a failure nor tight. Where such a stage had too little, or under 100 m/s to spare, the paper figure was up to 689 m/s above the burns below 80 % of the rated payload, and up to 1,861 m/s above them from 80 % on, where Vulcan's slow last stage loses most. So the line is 800 m/s, and from 80 % of the rating on the check flight is always flown (until now from 90 %).
2. **Too weak to finish: a failure.** Where nothing in the rocket lights again, the check flight goes on until the satellite's first burn is set, and the verdict compares it with what the sequencer will allow. It fails the mission if the trim of class A needs longer than the sequencer's longest burn for it, or if the rest needs more burns, each as long as the sequencer lets it be on that orbit, than the sequencer makes. Both use `maxBurnDurationFor` and `MAX_REPLANS` themselves. The text names the two orbits and how long the engine would have to burn. Where the last stage runs dry on the way, the same count is made of the least that is left over for the satellite.
3. **May miss: the caution that exists.** "The payload's own engine has to finish the way, and can miss it", on its existing measures (a fifth of a revolution of burning, or less than 100 m/s to spare). Where the plane has to be turned as well, the same is added to that caution if the last stage cannot do all of it.
4. **Longer than the app follows a mission.** If the least number of burns, one a revolution, takes longer than `LONGEST_MISSION`, a caution says so.
5. **The first offered rocket.** A template may name the nearest rocket that the app has where the real one is missing, and the page says that it is that. A rocket that the student did not pick, and that fails or can miss, is put as a choice to make.
6. The Launch section and the page keep one verdict (`src/config/verdict-core.ts`). No flight code changes.

### 7.3 The bounds

The measured set is the 521 pairs of §7.1, flown whole.

- **V1.** No pair called "ok" ends off target or unfinished.
- **V2.** No pair failed by the new rule arrives.
- **V3.** No pair that arrives and was not failed before is failed now. Of the pairs that arrive and were "ok" (133), at most 5 % turn to "warn".
- **V4.** The first offered rocket of each of the seven flown satellites arrives, and is "ok" or carries a caution that says what is true. If no rocket can, the page says to choose.
- **V5.** The Launch section's default missions of every rocket keep their level unless their flight misses. That is its opening mission with each rocket picked, and each satellite of its catalogue to its own orbit on each rocket.

A bound that cannot be met honestly is said to be missed. None is moved.

**What the rule has seen.** The set was flown to find the causes, so passing it is no blind test. Three sets that the rule has not seen are flown after this commit and reported whatever they give, with V1 and V2 asked of them too: the same pairs launched from 2027-03-20 12:00 UTC on; made-up satellites with an engine of 2 to 600 mm/s² on the five rockets whose last stage cannot light again (`angaraa5leo`, `longmarch2d`, `soyuz21a`, `vostok8k72k`, `vostokk`), 40 each from seed 31; and made-up satellites with an engine of 20 and of 200 mm/s² on every rocket on offer, to every orbit of the menu, at 35, 60 and 80 % of its rated payload.

### 7.4 A turn of the plane, flown to its end before it is spoken of

Written on commit `be848b8a`, before any code of this subsection.

**What is wrong.** "A plane change is scheduled at apogee" says what the plan is and not what the flight does. GOES-16 on Atlas V 551, second in the page's list of rockets with a caution, ends 4.1° off the equator; Thaicom 8 on Falcon 9 with an engine of 1 N or 20 N misses by 15° on the standard ascent; of 57 payloads with no engine to geostationary orbit on 12 rockets 22 miss, and all of them stand under that one sentence. No margin separates them: Ariane 64, Vulcan and Long March 5 spend 236 to 1,165 m/s over the plan and arrive.

**What the page does today.** The page and the Launch panel work the verdict out on the browser's main thread. The page keeps each one by rocket, site, time and design (400 at most) and goes through its list a rocket at a time between frames. The panel keeps the check flight of the last mission only, and flies again when the mission changes in anything but its launch time.

**What a whole flight costs.** Measured before this rule, on `be848b8a`, warm in Node on the shared machine, three rounds: the 44 pairs among the 521 that have a caution for a turn (the seven satellites that flew and the seven of the catalogue), each flown whole. The median pair takes 0.6 s, the cheapest 0.24 s and the dearest 1.9 s (GOES-16 on Angara-A5, 78 hours of flight), of which the check flight that the verdict makes already is 0.13 to 0.53 s. The ten of GOES-16 take 9.5 s together. That is too long for the main thread and short enough for a worker.

**The rule.**

1. *When.* A plane that the site cannot reach has to be turned, the verdict is not a failure, and no fault is armed: then the mission is flown ahead to its end or to `LONGEST_MISSION` (110 hours), with the app's own flight, as a point mass, as it is set, the armed fault aside. The result is the orbit that the flight itself is judged on, whether it arrives (`evt.targetOrbit`), and by what it misses.
2. *Where.* In a worker, one flight at a time, never on the main thread. The rocket chosen goes first, then the page's list in its order. Each result is kept by mission, and the page and the Launch panel share what is kept, so a mission that the page has flown ahead is not flown again when it is opened in Launch. Where no worker can be made nothing is flown ahead.
3. *What is said.* Before the result, or without one: such a flight can miss its orbit. After it: that the mission flown ahead arrives, or that it misses, with the orbit it ends in beside the orbit wanted. The estimate "can miss it" gives way to the result.
4. *For which ascent it speaks.* On a computer or a tablet Launch first looks for an ascent of the mission's own on seven rockets, which takes from half a minute to minutes and cannot be done here. There the sentence says that it speaks for the rocket's standard ascent, and if that one misses the page says that Launch looks for another first. A mission that already carries its own ascent is flown ahead on that one. Where the mission is set to fly as a rigid body the sentence says that it was flown ahead as a point mass.
5. *The level.* It stays a caution in every case.
6. *The list.* Rockets that are ready come first, then those with a caution, and last, under a line of their own, those on which the mission flown ahead misses. A rocket chosen on which it misses gets the list too.
7. No flight code changes.

**The bounds.**

- **T1.** No caution that says that the flight arrives belongs to a mission that misses on the ascent that the sentence names.
- **T2.** No caution that says that it misses belongs to a mission that arrives on that ascent.
- **T3.** The result moves no level: what was a caution stays one, and nothing refused before is let through.
- **T4, the cost.** No flight is added to the main thread. A mission flown ahead takes at most 2.5 s warm in Node and 4 s in Chromium on this machine, over the 44 pairs. In Chromium the chosen rocket's result is there within 5 s of its verdict, and the whole list of GOES-16 within 30 s, while the page answers: no task longer than 50 ms comes from this. A result that is kept costs nothing.
- **T5.** In the page's list no rocket on which the mission flown ahead misses stands before one that is ready or on which it arrives, and the page and the Launch panel say the same of the same mission.

T1 and T2 are asked of the 521 pairs, of the 57 missions of the reader, and of a draw that nobody has looked at: satellites with and without an engine from seed 20270101, 100 missions that the verdict does not refuse and whose plane has to be turned, half of them to geostationary orbit and half to round or elliptic orbits between 400 and 36,000 km at an inclination 2° to 25° below the lowest of the site, on every rocket with a rating for them, launched from 2027-05-14 06:00 UTC on. The flight that the words are held against is flown by the harness with the options of the Launch section's own flight, not by the code that makes the words.

If T4 cannot be met, nothing is flown ahead and the sentence alone is changed to say that such a flight can miss. If T1 or T2 is broken by one mission, the cause is found and written down, and the sentence is not used where it holds.

### 7.5 Rockets whose fairing is smaller than the satellite stand last

Written on commit `06276443`, before any code of this subsection.

**What is wrong.** The list of GOES-16 begins with Proton-M. The page's own estimate of the fairing (C2, `fairingFit` in `src/config/satellite-spec.ts`) says of it "Does not fit the fairing: 4.7 × 6.1 m is larger than the fairing itself, 4.4 × 15.0 m". A student who presses the first button reads that beside a caution that says that the mission arrives. §7.4 puts Proton-M there because it arrives, and no rule of the list asks about the fairing. The report (its section 4) left it open whether such a rocket should stand last.

**What the page does today.** The fourteen designs (the seven satellites that flew and the seven teaching designs), each on the 22 rockets on offer, with the Launch section as it opens: of the rockets that the verdict does not refuse, five are in the state "does not fit". For GOES-16 they are Proton-M and Angara-A5, first and second in its list, and Long March 3B/E, among those that miss. For the science design they are Vega-C and PSLV-XL, the last two of those with a caution. The other twelve designs have none. The softer state "may not fit" (inside the shell, outside the 85 % and 80 % of it that are taken as usable) belongs to nine more pairs, among them GOES-16 on Atlas V 551, whose sister Atlas V 541 launched it, and Sentinel-2 on Vega-C, whose predecessor launched it: that state says too little to move a rocket.

In Chromium the buttons of GOES-16's list change their place 24 times in all at 1440 px, in English and in Thai, and 30 times at 390 px, in all three languages, from the first drawing to the last result (one button that stands elsewhere in its list after a result counts once).

**The rule.**

1. *Which.* A rocket is too small if the fairing estimate that the page shows for it says that the satellite is larger than the fairing itself (`tooBig`). "May not fit", a rocket with no fairing and a satellite with no size are not too small. It is asked of the page's one function, for the rocket and the satellite that the note under the menu is about.
2. *Where.* Those too small stand last, in a row of their own, whatever their verdict: ready, with a caution, or one that the mission flown ahead misses. The line over them says that by this page's estimate the satellite is larger than these rockets' fairings.
3. *The order otherwise* is the one of §7.4, among those large enough and among those too small. The missions are flown ahead in the order of the list, so those of the small ones come last.
4. *What the lines say.* A rocket too small is not counted among those ready. The sentence "no rocket here is ready to fly it" does not stand over a list in which a small one is marked ready: there it speaks of those that are not too small.
5. *If every rocket in the list is too small,* the line says so. The box then does not ask to choose another rocket, for none of them has room: it gives the verdict on the rocket in the menu, as it does where none can fly the satellite.
6. *What stays.* The dot, the verdict and the words of each button; a click picks the rocket, and its note says that the satellite does not fit. The fit stays an estimate and refuses nothing. No verdict, no flight and nothing in the Launch section changes.

This narrows T5 of §7.4, which is asked from here on of those large enough among themselves, and of those too small among themselves: Proton-M, on which GOES-16 arrives, now stands after Atlas V 551, on which it misses.

**The bounds.** The fourteen designs on every rocket on offer, with the Launch section as it opens.

- **O1.** No rocket too small stands before one that is large enough: at the first drawing, after the result of each mission flown ahead, and at the end.
- **O2.** No rocket leaves a list and none comes in. Two rockets that are both large enough, or both too small, stand in the order in which they stand today.
- **O3.** No verdict changes, in level, cause or words, and the same missions are flown ahead, no more and no fewer.
- **O4.** No line is untrue of its row: none too small under "ready to fly it", and no "no rocket here is ready" over a list with one marked ready.
- **O5.** No more movement than today: over GOES-16's whole list in Chromium at most 24 changes of place at 1440 px and 30 at 390 px, and no two buttons ever change their order that do not today.
- **O6.** The cost: at most 0.5 ms for a list, warm in Node, with no plan, check flight or mission more.

If O5 is missed the rule stays and the drawing is changed until it holds. Any other bound that cannot be met is said to be missed. None is moved.

### 7.6 The verdict joined with the fix set's

Written on commit `06276443`, before the merge, before any code of this subsection and before anything was flown or asked on the joined tree. What it rests on was read from the code and the records of both sides.

**Why.** PR 378, "the fix set" (head `1c947c81`), changes flight code and the same verdict (`src/config/verdict-core.ts`), and is expected on main before this branch. Each side measured its rule on its own flights. 378's bound is that of the app's own 3,207 missions every one that is called ready arrives (1,482 there); this branch's are V1 to V5 and T1 to T5. Here is one rule for both, for each place where the two meet.

**What 378 changes in the flight that this section's rule was built on** (`src/physics/sim/burns.ts`, `ascent.ts`, read at `1c947c81`):

- A burn aimed at a height in the field, the trim of the highest point of class A among them, no longer ends the mission when its time is up. The engine stops, the orbit is judged as it is, and the plan goes on. The trim ahead of another burn is made three times at the most (`rigidApexCorrections`), each time as long as one burn may last; a fourth ends the mission.
- A correction with nothing to follow it is made twice at the most (`MAX_FINAL_CORRECTIONS`), and each may last a fifth of a revolution where it needs it (`AIMED_ARC`).
- The passes that lift the lowest point keep their limits: 0.12 of a revolution each, and `MAX_REPLANS`.
- After a cut-off with no burn to follow, every engine that can still light corrects the orbit: that of the rocket, or that of the satellite after a rocket that burns once.

**The joined rule, place by place.**

| Where they meet | 378 | 382 | Joined, and why |
|---|---|---|---|
| The share of the rating from which the check flight is always flown | 85 % | 80 % | **80 %.** The one that flies more. 378 measured its allowances up to 85 %, so they hold below it too; what the five points cost is counted and said |
| The last stage of a rocket that lights again has little to spare over the burns on paper | under 1,100 m/s, 2,300 where it lights under 0.32 g, and not asked where the plane has to be turned | under 800 m/s, a turned plane included | **378's two lines, a turned plane included.** Both measure the same figure, the margin of the ascent counted from the orbit it is cut off in. 378's are the larger and were measured over the whole corridor of each pad. 378 left a turned plane out because its verdict said nothing of it; here the check flight says whether the burns can be paid for at all, and who pays them. `PAPER_ERROR` and `paperLeft` go |
| The same under a kick stage | the stages under it under 1,100 m/s, or the full kick stage under 100 m/s over the burns | both together under 800 m/s | **378's.** Whatever passes its two lines has 1,200 m/s together, so 382's asks for no flight that 378's does not |
| A rocket that cannot burn again, under a satellite with an engine | flown only where the cut-off is the orbit itself, else a caution from paper for a long burn | always flown | **Always flown.** The refusal of a weak engine needs the orbit that the rocket really leaves it in. What this costs is counted and said. The caution from paper stays for a mission whose check flight could not be made |
| A rocket that cannot burn again, with nothing above it, and a cut-off that is the mission's orbit (`endsAtCutoff`, under 1,100 m/s) | flown | not asked | **Flown**, as 378 has it |
| How far the check flight goes | to the insertion where burns follow; else on through the correction, 16,200 s at the most | to the insertion, and where the satellite finishes on to the moment when its first burn is set | **One flight that stops where its question is answered.** At the insertion where the rocket has burns to come; when the satellite's first burn is set where the satellite flies them; and through the correction where no burn is planned. The orbit that the rocket leaves its satellite in is noted on the way in the last case too, since the flight goes on past it. Both of the latter stop after 16,200 s |
| What counts as Δv left for the burns | the smaller of what the check flight shows and the full last stage (`stageDv`), because what a stage under the kick stage still holds goes with it | what the check flight shows | **`stageDv`, everywhere**: for a turned plane, for the way left over, and for what the last stage leaves the satellite's engine to do |
| The three refusals on paper (beyond its capability, no restart, burns that nothing can pay) | lifted by a check flight that ends on the mission's own orbit | read no check flight but the first | **Lifted, as 378 has it.** So the check flight has to be flown for them where it can end there. "Beyond its capability" always asks for it. The other two ask where the plan itself cuts off on the mission's orbit (`endsAtCutoff`), or where the mission is aimed at another orbit than it is judged on (`MissionPlan.aim`, Vostok-1). Anywhere else the plan cuts off outside the mission's bands and a burn has to follow, so no such flight ends on it. `wantsCheckFlight` leaves those out, and with them no rating, over the rating and outside the corridor, which no flight lifts |
| The trim of the highest point, too long for one burn | the flight goes on | refused | **Refused only past what the sequencer gives it**: three burns of the longest length for a trim ahead of another burn, two for a correction with nothing to follow. What the engine must take off is counted to the edge of the band, not to its middle, so that nothing is refused that can arrive |
| The passes | as they were | refused over 17, or over 16 after a burn of another kind | **As 382 has it.** The Δv that is counted for them starts from the orbit as it is after the trim |
| What may miss | the satellite's engine has under 100 m/s to spare, burns for over a fifth of a revolution, or finishes for a last stage that fell short or came there dry | the same, but for the last | **All of them, and each sets `mayMiss`**, also the caution from paper and the one of a last stage that came there dry, because the sentence is the same one: it can miss |

**The order.** First what no flight changes: no sun-synchronous orbit there, no rating, over the rating, outside the corridor. Then the three refusals on paper, unless the check flight ended on the orbit. Then a check flight that reaches no orbit. Then the engine that is too weak. A refusal stands before every caution, so `burnsShort`, `insertedOff` or `ownEngine` never stands where the engine cannot do it at all. Then the turn of the plane, with what the mission flown ahead came to. Then the change of site. Then the notes: first what the check flight says of the way left over (`standardBeside`, `burnsShort`, `insertedOff`, or `ownEngine`, with the hours in its place where they pass 110), and only where none of these stands the ascent's shortfall, the kick stage that had to finish the ascent, `thinReserve`, or the last stage that came there dry. Then the 90 % of the rating, and the ship that comes home.

**An addition to the notes, 2027-01-01, by an independent reader (an AI review), written before its code.** `insertedOff` says that the stack ends in an orbit beside this one "and no burn follows to correct it". Where no burn is planned and the rocket cannot light again, the check flight goes on through the correction that the satellite's own engine makes, so there a burn did follow, and the sentence is not true. Of 1,700 missions that the reader drew, 586 of them ready, it stood so on three, all on rockets that burn once, whose satellite flew both of its corrections of some 1,060 to 1,080 s and ended 10 to 12 km over the highest point. It says `ownEngine` there (or the sentence with the hours), once: the satellite's engine has to finish the way, and can miss it. `insertedOff` stays where no engine lit. No text is new, and nothing else may change: of every mission asked before and after, the level, the cause, `mayMiss` and `standardMisses` are the same, and the sentence is another only where the check flight has noted the satellite's first burn (`InsertionProbe.handover`) and still ends beside the orbit. *Result:* so it is on the 1,700 missions, judged before and after: three sentences are others, and no level, cause or mark. None of the app's own missions is of that kind.

**A second addition, 2027-01-01, by the same reader, written before its code.** The table has the check flight go "through the correction where no burn is planned". The code asks for burns to come at the moment of the insertion. Where the cut-off leaves the orbit far enough off, the flight has planned new burns by then, and the check flight stops there, before the correction, though the mission's plan had none. Of 60 missions at the weakest engine that is called ready one is ready for that reason and misses: 769 kg with 4 N on Soyuz-2.1a from Plesetsk to 235 km at 65.6°, which ends with its highest point at 254.9 km. #378's head and this branch alone called it ready too.

So "planned" is read from the plan as the verdict has it, before the launch: a mission with no burn in it is flown through whatever corrects its orbit, with the rocket's engine or the satellite's, for 16,200 s after the insertion at the most. Nothing else of the rule moves. Every one of the app's own missions and of the designs on the page has a burn in its plan, since a plan without one is for an orbit that the ascent is cut off in, with its lowest point at 300 km or under; so J1 to J6 stand as they were measured. Its bounds, on the reader's 1,700 missions and its missions at the edges, and on 400 that are drawn for it after this is committed (seed 20270718, no burn in the plan, every rocket, with no engine or with one of 1 to 300 mm/s²):

- none of them that is called ready misses;
- no mission that arrives is newly refused;
- of those that were ready and arrive at most 5 % turn to a caution;
- no verdict moves of a mission whose plan has a burn.

Told with them: how long these check flights take beside before. If a bound is missed it is said, and the code goes back to what it was.

*Result:* the four bounds are met ([VALIDATION §9](../../VALIDATION.md), "Read by an independent reader"). Two missions were called ready and missed before, the one above and one of the 400, and have their caution now; three cautions became ready and arrive. One sentence got less true by it and is put right by the same condition as in the first addition: Soyuz-2.1b with 7,368 kg to 279 km, whose Fregat runs dry and whose satellite then burns three times with 1.3 N, was followed to its end and told that no burn follows. So the satellite's engine is named as well where the last stage had too little left for the correction.

**A third addition, 2027-01-01, by the same reader, after the second was measured and before its own code.** A test of #378's side (`tests/angara-a5-three-stages.test.ts`) found a sentence that the second addition takes along. Angara-A5 without an upper stage leaves 23,800 kg bound for 200 km at 63° in an orbit of 161 × 200 km, the payload's own engine lifts it from there, and it arrives. Followed to that end it is told that the stack reaches this orbit with 0 m/s left. Before, it was told that the rocket is 20 m/s short and the payload's own engine has to make up the difference. Both are cautions, but the new one gives the rocket what the satellite does.

So the old sentence stays there: where a rocket that burns once is short on paper and the check flight ended on the orbit, `ascentShortOwn` stands if the lowest point was under its band when the satellite was let go (`InsertionProbe.handover`). A satellite that was let go with its lowest point in the band, and only came down from over the highest, keeps `thinReserve`, as that test has it for 23,640 kg. No text is new. Bounds, on the 1,700 missions, on the 400 and on that rocket from 23.5 to 24.05 t by 10 kg with both engines of that test, and nothing is moved after the count:

1. no level, no cause and no mark is another than with the second addition alone;
2. no mission that said `ascentShortOwn` before the second addition says `thinReserve` with the third.

*Result:* both bounds are met: no level, cause or mark moves, and none says `thinReserve` that said `ascentShortOwn`. The sentence is put right on one mission of the 1,700, on none of the 400, and on 20 of the 112 of Angara-A5, 19 of them back to the words they had and one to them from `ownEngine`, whose mission now is followed to the orbit.

**The caution past 110 hours** is this branch's alone. It stays, and counts the passes at 0.12 of a revolution as before.

**The mission flown ahead (7.4)** keeps its rule. It is the app's own flight, so it flies 378's corrections and hand-overs without a change of its own. What is not flown ahead stays so: a turn for which the check flight shows that the burns cannot be paid is refused first.

**The flight readiness review** keeps the gate of the check flight itself (`marginalMission`) and not `wantsCheckFlight`: it reports the flight, also of a mission that is refused.

**What does not change.** No flight code beyond what either side has. No text is new: each sentence of the two sides says what the joined rule means by it. Ariane 5G is one of the historical rockets, and the satellite page offers none of those.

**The bounds of the join.** "Before" is the verdict of 378's head, which is what main says once it has landed.

- **J1.** 378's own: of the app's own missions (every rocket, pad, preset orbit and catalogue satellite with its own mass inside the rating; 3,207 on 378's head) none that is called ready misses.
- **J2.** V1 to V4 of 7.3 on the 521 pairs, flown again on the joined flight code. For V3 "before" is as above.
- **J3.** V5 as it is written, told against the verdicts of 378's head.
- **J4.** T1, T2, T3 and T5 of 7.4 on the same 521 pairs.
- **J5.** The page and the Launch panel say the same of the same mission.
- **J6.** A mission that 378 calls ready and that arrives is not refused, and at most 5 % of those turn to a caution.

Told with them, whatever it is: how many check flights the joined gate asks for on both sets beside either side alone, and what they take; and that the check flights which `wantsCheckFlight` leaves out would have changed no verdict, by flying them all the same.

A bound that is missed is said to be missed, with its cause, and is not moved. No number of the rule is moved after a result is seen.

**Result, 2027-01-01.** J1 to J6 are met, and no number of the rule was moved ([VALIDATION §9](../../VALIDATION.md), "The two verdicts joined"). Another seat then measured them again with a harness of its own, all 3,207 missions flown, and every bound came out the same. It flew the sets that the rule had not seen on the joined tree too: on them nothing that is refused as too weak arrives, every sentence on a turn of the plane is right, and of 1,803 missions called ready 6 miss, all of the one kind that the other author had found,
in a burn that the flight does not end and that no check flight sees. They are no mission of J1 to J6, and the rule was not changed for them. T4 was not timed again in Chromium. With the three additions above in, every verdict of J1 to J4's missions was asked again on `159c6413`, and each is what it was.
