# S20 W-O — the Orbit side moves onto the new base. Draft work plan

> **Status, 2026-11-29: a draft, not ready to dispatch; its tasks are written (§7), a reader with no context has tried them and they are corrected (§8). Before dispatch: a second reader and the owner's word to start; the size in a real build can only be measured in Task 2's pull request, where a size over the target stops the switch (§7, last list).** It holds what an inventory of today's code found, what that changes in the spec's row for W-O, the first measurement of today's propagator against the reference trajectories (§2a), what the callers pass (§2b) and which integrator meets the bounds at what cost (§2c), all three added on 2026-11-29, how far the lifetimes move (§2d, the same day), a proposed shape, the checks still to be made before any bound can be written, and the questions that will go to the owner. No bound is set here: W-O's bounds are those of PF-16's budget ([PF-16-trajectories.md](../reports/PF-16-trajectories.md)), and which of them a new propagator can meet at a cost the Orbit workers can bear is not established (§5). Nothing in this file is a decision until the owner has seen the questions of §6. The spec is [S20-physics-foundation.md](S20-physics-foundation.md) (§5.3, §6, §7, Appendix A); the inventory is [W-O-inventory.md](../reports/W-O-inventory.md), cited below as "inv." with its section.

## สรุปสำหรับเจ้าของ

- **นี่คือร่าง ยังไม่ใช่แผนที่สั่งงานได้** W-O คือการย้ายตัวคำนวณวงโคจรระยะยาว (propagator) ของฝั่ง Orbit ไปใช้ฐานฟิสิกส์ใหม่ เป็นการสลับครั้งแรกที่ตัวเลขบนเว็บจะเปลี่ยน จึงต้องมีตารางก่อนและหลังให้เจ้าของเซ็น
- **สำรวจโค้ดวันนี้แล้ว (อ่านอย่างเดียว) พบสี่เรื่องที่แผนเดิมไม่ได้เขียนไว้:**
  1. ตัวคำนวณ Kepler สำรองสำหรับวงโคจรเปิด (e ≥ 1) ที่แผนให้เปลี่ยนใน W-O ไม่มีโค้ดฝั่ง Orbit เรียกใช้เลย ผู้เรียกทุกตัวอยู่ฝั่งการบิน การแก้จึงเป็นงานของ W-L ไม่ใช่ W-O
  2. ไฟล์ดวงอาทิตย์และดวงจันทร์ของ propagator ถูกโค้ด Apollo ฝั่งการบินเรียกใช้ด้วย (เป็นทางสำรองนอกช่วงปี 1969) W-O จึงต้องไม่แก้ไฟล์นั้น แค่เลิกใช้
  3. ค่า GM ของดวงจันทร์มีสองค่า ค่าของ Apollo ขยับไม่ได้แม้บิตเดียว ถ้าจะเหลือค่าเดียวต้องเป็นค่าของ Apollo
  4. ไฟล์คำตอบของบทเรียน (`tests/fixtures/recheck/expected.json`) เก็บทั้งผลการบินและผลฝั่ง Orbit ไว้ด้วยกัน ส่วนของ Orbit จะขยับ ส่วนของการบินต้องไม่ขยับ
- **สิ่งที่จะกลับมาถามเจ้าของเมื่อแผนพร้อม (§6):** ย้ายงาน Kepler สำรองไป W-L, ใช้ GM ดวงจันทร์ค่าเดียว, ยอมรับว่าเครื่องมือ passes และ eclipses ยังใช้สูตรดวงอาทิตย์เดิมจนถึง W-L, และตัวเลขความสูงกับละติจูดบนหน้า Orbit ที่จะเปลี่ยนเมื่อวัดจากทรงรี
- **วัดตัวคำนวณวันนี้เทียบกับวิถีอ้างอิงแล้ว (2026-11-29, §2a) เป็นครั้งแรกที่วัดในระดับตำแหน่ง:** ห่างจากค่าอ้างอิง 0.15 ถึง 1.5 เมตรเมื่อมีแต่แรงโน้มถ่วงจุดเดียว และ 0.3 ถึง 11 กิโลเมตรหลังหนึ่งถึงสามวันเมื่อเปิดแรงครบ สาเหตุหลักสามอย่างคือ แบบจำลองสนามโน้มถ่วงของแอปมีแค่ J2 ถึง J4 (ค่าอ้างอิงใช้ 20×20), แกนของ J2 ไม่ได้ชี้ตามขั้วโลกจริงเมื่อป้อนพิกัด GCRF, และตัวอินทิเกรตที่ความละเอียดปัจจุบันคลาดระดับเมตรต่อวัน ทั้งสามอย่างอยู่ในแผนที่จะเปลี่ยนอยู่แล้ว **ในรูปที่ผู้ใช้เห็น** (องค์ประกอบวงโคจร) ต่างกันตั้งแต่สิบเมตรถึงราวหนึ่งกิโลเมตรในระยะจุดใกล้และไกลโลก และไม่เกินราว 0.015 องศาในมุมเอียงและมุมโหนด (ตัวเลขนี้รวมผลของแกนที่ป้อนพิกัด GCRF ไว้ด้วย ยังไม่ได้วัดด้วยพิกัดที่แอปใช้จริง)
- **ข้อจำกัดของการวัดนี้:** วัดเฉพาะวิธีอินทิเกรตตรง (Cowell) ยังไม่ได้วัดวิธี mean-element ที่เครื่องมือส่วนใหญ่ใช้ และยังไม่ได้วัดแรงต้านอากาศ ดังนั้นยังบอกไม่ได้ว่า "อายุวงโคจร" ที่แสดงบนเว็บจะเปลี่ยนเท่าไร
- **ตัวอินทิเกรต (§2c):** ตัวปัจจุบันทำตามขอบเขต 3 มิลลิเมตรไม่ได้ที่ความละเอียดที่ใช้อยู่ วัดแล้วพบว่าวิธีอันดับ 8 (Dormand-Prince 8) ผ่านครบทั้ง 24 แถว ต้นทุนคือการรันแบบอินทิเกรตตรงช้าลงราว 5 เท่าจากวันนี้ (30 วันของวงโคจรสถานีอวกาศ: 0.76 วินาที เป็น 3.8 วินาที วัดใน Node ยังไม่ได้วัดในเบราว์เซอร์)
- **เจ้าของตอบห้าคำถามแล้ว (2026-11-29, "1.ก 2.ก 3.ก 4.ก 5.ก"):** ตัวคำนวณ Kepler สำรองย้ายไป W-L; GM ดวงจันทร์ใช้ค่า DE441 นิยามใน `src/astro`; passes และ eclipses คงสูตรเดิมจนถึง W-L; ความสูงและละติจูดในหน้า Orbit วัดบนทรงรีพร้อมป้าย WGS-84 สามภาษา (ส่งข้อความให้ดูก่อน merge); ความต่างของสองวิธีเป็นงานแยกหลัง W-O ขั้นต่อไปคือเขียนงานย่อยพร้อมขอบเขต แล้วให้ผู้อ่านที่ไม่มีบริบทลองอ่าน
- **อายุวงโคจร (§2d):** เมื่อเปลี่ยนค่าคงที่ กรอบพิกัด และ geodesy ตามฐานใหม่ อายุวงโคจรที่แสดงในแอปขยับไม่เกิน 0.007 % (มากสุดราว 26 นาทีในอายุ 266 วัน) ซึ่งหน้าเว็บไม่แสดงละเอียดถึง ยกเว้นกรณี re-entry ของวงโคจรรีมากที่ตกเร็วขึ้น 0.3 % (ราว 7 ชั่วโมงใน 96 วัน) เพราะตำแหน่งดวงอาทิตย์และดวงจันทร์ใหม่ เรื่องที่ใหญ่กว่าคือแอปวันนี้มีสองวิธีที่ให้อายุต่างกัน 11 ถึง 23 % ซึ่ง W-O ไม่ได้แก้ และจะเป็นคำถามถึงเจ้าของ
- **ผู้เรียกในแอป (§2b):** เกือบทุกเครื่องมือใช้วิธี mean-element ไม่ใช่การอินทิเกรตตรง การตรวจวิธีนั้นจึงเป็นงานส่วนใหญ่ที่ยังขาด และไม่มีบทเรียนใดเก็บผลของตัวคำนวณวงโคจรไว้เป็นตัวเลข
- **ผู้อ่านคนที่สี่ (2026-11-29, §8)** พบ 14 จุด แก้ใน §7 ครบแล้ว มีสองเรื่องที่จะมาถึงเจ้าของพร้อมตารางบันทึกค่าใหม่ (Task 4):
  1. ช่อง "J3, J4" ในหน้าต่างอายุวงโคจรจะหมายถึงสนามโน้มถ่วงส่วนที่เกิน J2 ทั้งหมดถึงดีกรี 20 จึงต้องเปลี่ยนข้อความของช่องนี้ ข้อความใหม่จะส่งให้ดูพร้อมข้อความ WGS-84
  2. มีเทสต์จำนวนหนึ่งที่ทดสอบฟังก์ชันแรงของตัวเก่าโดยตรง ซึ่งตัวใหม่ไม่มีฟังก์ชันเหล่านี้แล้ว แผนเสนอทางออกให้ทีละเทสต์ (คัดลอกเป็นค่าอ้างอิง เปลี่ยนไปเทียบกับตัวใหม่ หรือเลิกใช้ โดยระบุว่ากรณีไหนของ Task 1 ครอบคลุมแทน) และจะไม่ลบอะไรก่อนเจ้าของลงนาม

## 1. The spec's row, and what it rests on

> W-O | Orbit side. The numerical propagator moves into `src/astro` onto PF-10 to PF-14, so later work on it no longer selects the flight suites; one value each for the Moon's GM and the solar constant (D-41); the Orbit section's readouts become geodetic. Must not move: every flight fingerprint, the Apollo run, passes, eclipses. Anything that would move a flight belongs to W-L.

It follows the re-baseline protocol of the spec's Appendix A: pre-registration before any run, one evidence set, before and after, a held-out run made once, misses pinned by name, a re-record table the owner signs. It is one of the four places the track may spend a heavy and fleet run (spec §7); one is spent (T-1).

## 2. What the inventory found that the row does not say

1. **The `e >= 1` fallback of `propagateKepler` has no caller on the Orbit side.** Its nine call sites are in the flight simulation and the Launch map (`src/physics/simulation.ts:1140`, `frame.ts:899`, `sim/burns.ts`, `sim/debris.ts`, `sim/apollo-entry.ts`, `src/ui/map.ts`); the Orbit side has its own conic code in `src/orbit/kepler.ts` (inv. §7). The function is in `src/physics/orbital.ts`, which selects every heavy and fleet file. PF-15's row and the hand-over record say the fallback is replaced "when its callers switch at W-O". By the row's own last sentence it is W-L's.
2. **The propagator's Sun and Moon file is in the flight's code.** `src/physics/propagator/ephemeris.ts` is one line that re-exports `src/physics/ephemeris-series.ts`, and the Apollo module imports that same file as its fallback outside the 1969 table (`src/physics/lunar/ephemeris.ts:18`, `:76-87`). The file's own header says it was kept apart so that the flight never imports the propagator (inv. §9.2, item 1). W-O can stop using the file; it cannot edit it.
3. **The Moon's GM has two values and one of them cannot move.** The propagator uses 4.9048695e12 (`propagator/forces.ts:31`); Apollo uses DE441's 4.902800066e12 (`lunar/ephemeris.ts:22`), and an earlier harness records that one unit in the last binary place of Apollo's value changes the Apollo 11 run (inv. §4). The Sun's GM is the same literal in both files.
4. **Passes and eclipses stand on functions the flight also uses.** `sunDirectionEci` and `gmst` in `src/physics/orbital.ts` serve passes, eclipses, coverage and the 3-D lighting, and also the flight's launch planning (`mission.ts:190`) and the simulation itself (`simulation.ts:53`) (inv. §9.2, item 3). The row puts passes and eclipses on the must-not-move list, which agrees with leaving these two functions alone.
5. **One pinned test of the must-not-move list reads the propagator.** `tests/eclipse.test.ts:29-30` imports the propagator's shadow function and its Sun, and one of its cases holds today's 0.45° between the propagator's Sun and the Orbit tools' Sun (`:230-243`). That case is about the propagator and has to change with it; the others in the file are about the Orbit tools and must not.
6. **One fixture holds flight records and Orbit answers together.** `tests/fixtures/recheck/expected.json` stores `sat.lifetime`, `sat.eclipseMax`, `sat.powerMargin` and `sat.batteryDod` beside flight records, and `src/lessons/recheck.ts` both flies flights and runs the propagator (inv. §9.2, item 9). `tests/integrator-convergence.test.ts` likewise pins the propagator and a flight in one file.
7. **Two things W-O changes are pinned today as they are.** `tests/power.test.ts:51-56` holds the propagator's radiation pressure to 1367 W/m² (± 1.5) and above the 1361 of power sizing; `tests/satellite-attitude.test.ts:253-254` prints `4.56e-6`. D-41 ("1361 everywhere, in the model re-baseline") makes both move.
8. **The folder cannot move as it is.** `tests/architecture.test.ts` refuses any import from another `src` folder under `src/astro`. Of the propagator's eight files, six import from outside (`constants`, `orbital`, `geodesy`, `ephemeris-series`, a type from `src/provider`, a type from `src/types.ts`, and the data file `src/data/solar-daily.json`); only the two atmosphere-model files are self-contained (inv. §1.3).
9. **The propagator has no frame and one clock.** It takes whatever inertial state it is given (SGP4's TEME, the playground's Kepler states, the flight's frame), places the Sun and the Moon in mean J2000 axes, and uses one Julian date as UTC, as UT1 and as the ephemeris time (inv. §3.2, §3.6, §3.7). The base has GCRF, TT, UT1 and the pole. The switch is therefore a change of what the inputs mean, not only of which functions are called.
10. **The base has no third-body term, no radiation pressure, no shadow and no integrator.** These stay propagator code, written new under `src/astro/propagate/` (inv. §3.3, §3.4, §3.8). PF-16's levels D, E and F are what they will be held to.
11. **The `orbit` rule of the change map does not select everything the propagator moves.** It leaves out `tests/eo-phy-6/*.test.ts` (bitwise references of the propagator), `tests/integrator-convergence.test.ts`, `tests/lifetime-job.test.ts`, `tests/design-lessons.test.ts`, `tests/recheck*.test.ts`, `tests/lunar-ephemeris.test.ts` and the lesson-pack tests (inv. §8.2). Today the propagator is under `src/physics/**`, which selects everything, so the gap does not show.
12. **The lifetime window is opened from Launch too** (`src/main.ts:1130`). W-O changes what Launch shows after a flight without changing the flight (inv. §9.2, item 10).

## 2a. Today's propagator against the reference trajectories (measured 2026-11-29)

The check of §5, item 2. A large-tier seat made it, read-only; the orchestrating session ran it again (the same bytes) and added the comparison in elements. The script is `tests/fixtures/astro/evidence/wo_before_measure.mjs`. It starts the app's propagator, unchanged, from the reference's own epoch state of each level and compares the state at the end of the span. `propagate()` returns elements without the anomaly, so the script runs a copy of its Cowell loop that keeps the state and calls the app's own `acceleration()`; it stops unless each of its 2,958 runs has the same number of steps and bit-identical samples as the public `propagate()`. This is the first comparison of the propagator at state level (the spec's class C).

**Distance from the reference at the end of the span, metres** (default tolerance 1e-10; the last column is an isolation run, explained below):

| Orbit (span) | A two-body | B J2 | C field | D Sun and Moon | E radiation | B with the axis on the pole |
|---|---|---|---|---|---|---|
| `station` (1 d) | 0.828 | 2,030 | 11,300 | 11,300 | 11,300 | 4.48 |
| `sun-synchronous` (1 d) | 0.692 | 2,490 | 6,240 | 6,240 | 6,240 | 1.93 |
| `gps` (3 d) | 0.502 | 651 | 2,390 | 2,400 | 2,400 | 0.751 |
| `geostationary` (3 d) | 0.816 | 26.1 | 5,590 | 5,590 | 5,590 | 0.857 |
| `transfer` (2 d) | 1.54 | 563 | 9,360 | 9,350 | 9,350 | 2.11 |
| `molniya` (2 d) | 0.152 | 1,260 | 323 | 319 | 319 | 0.298 |

The budget's bounds for these rows are 3 mm at A, 4.7 to 63 mm at B and C, 0.07 to 12.5 m at D and 0.10 to 18.8 m at E. They were written for the propagator W-O will deliver, not as a judgement of today's for the lessons it serves. Rows E of `station` and `transfer` cannot judge a propagator as they stand (PF-16).

What carries each level:

1. **A: the step error and the GM, about equal and partly cancelling.** Against a Kepler orbit with the app's own GM the integrator is 0.29 to 1.8 m off at the default tolerance, and 4.3 to 19 mm at 1e-12 for 2.5 times the steps: above 3 mm on all six orbits. The GM (3.986004418e14 against the field's 3.986004415e14) is 0.15 to 2.2 m by itself.
2. **B: the axis.** The app's zonal terms take the z axis of whatever frame the state is in. Handed a GCRF state, that axis is 0.134° from the pole at this epoch (2024-03-20), and J2 then acts about the wrong axis: 26 m to 2.5 km. With the state turned onto the pole of the epoch first, the same runs are 0.30 to 4.5 m from the reference (last column). The app's callers do not hand the propagator GCRF states (§2, item 9), so the first figure is what the propagator does with these inputs and the second is nearer what a user gets today; which frame each caller holds is still open (§5, item 4).
3. **C: no field beyond J4.** From B to C the reference adds a field to degree and order 20 and the app adds J3 and J4. The two additions differ by 1.5 to 9.6 km; on `geostationary` the reference adds 5.6 km and the app 2.5 m.
4. **D and E inherit C.** What each side adds for the Sun and the Moon differs by 0.05 to 8.5 m, and for radiation pressure by 0.015 to 2.2 m. These two figures are differences between runs that are already kilometres apart, so they bound the two terms loosely and do not isolate them.
5. **The clock.** Passing TT instead of UTC as the one Julian date moves level D by 0.03 to 3.9 m.

**The same end states as the osculating elements `propagate()` reports** (the app minus the reference, level D; this is the part a caller of `propagate()` can see, here for a GCRF input, so the axis effect of item 2 is in it):

| Orbit | Semi-major axis (m) | Perigee radius (m) | Apogee radius (m) | Inclination (°) | Node (°) | Perigee argument (°) |
|---|---|---|---|---|---|---|
| `station` | -90.5 | 28.1 | -209 | 0.0113 | 6.78e-07 | 0.222 |
| `sun-synchronous` | 21.7 | 93.6 | -50.2 | 0.000118 | 0.0151 | -0.145 |
| `gps` | 12.1 | 212 | -188 | -0.000152 | 0.000234 | 0.0145 |
| `geostationary` | 382 | 383 | 381 | 9.23e-05 | -0.0104 | 0.00869 |
| `transfer` | 546 | 10.4 | 1,080 | 0.00162 | 0.000718 | 0.000316 |
| `molniya` | -57.3 | 18.3 | -133 | 6.99e-06 | -0.000646 | -0.000675 |

What was not measured, and why it matters:

- **The mean-element method.** Most callers use it (`src/orbit/lifetime-altitude.ts`, `ballistic.ts`, `src/design/design-lesson-key.ts`, and the lifetime window by default); Cowell is used by `src/orbit/reentry.ts` (at a tolerance of 1e-9, ten times looser than the default measured here) and as the lifetime window's other choice. A mean-element run has no state to compare with a trajectory; it needs a check of its own (§5, item 9).
- **Drag** (levels F and G). The app's drag uses a different atmosphere from the reference's exponential one, so a difference of states would compare two atmospheres. Lifetimes, the number the Orbit tools show most, are therefore not in this measurement at all.
- **The states the callers really pass.** Item 2 above.

What it changes in this draft:

- §3's shape already replaces each cause found: the base's frames (the axis), the model's own GM, the field to degree and order 20. Nothing found argues against it.
- **The integrator is a new question.** Today's fifth-order pair cannot meet level A's 3 mm at the tolerance it runs at, and misses it by a factor of 1.4 to 6.4 at 1e-12. W-O needs either another integrator or a much tighter tolerance, and the cost of either in the Orbit workers has to be measured before a bound is promised (§5, item 10).
- **The size of what the owner will be asked to sign** can now be stated for the elements over one to three days: ten metres to about a kilometre in the semi-major axis and the perigee and apogee radii, up to about 0.015° in inclination and node, and about 0.2° in the perigee argument of a near-circular orbit. These are for GCRF inputs, so they include the axis effect of item 2; with the callers' own frames they are not measured. For lifetimes nothing can be stated yet.

## 2b. What the callers pass, and what is stored (read 2026-11-29)

Items 4, 5 and 6 of §5, read from the code by a middle-tier reader; six statements checked by the orchestrating session. The full answers, each with its file and line, are in [W-O-callers.md](../reports/W-O-callers.md).

1. **Seven call sites in five files, and no caller converts a frame or passes a GCRF state.** The states are of four kinds: SGP4's TEME output (re-entry of eccentric orbits only); a Kepler state rebuilt from an element set's mean elements, with TEME's angles taken as the simulator's frame (`src/orbit/mean-state.ts` says the difference is about a second of arc); a Kepler state from elements a user typed or a design's orbit; and a flight's end state, which the Apollo ephemeris file describes as mean equator and equinox of date. By their own descriptions all four are frames of date, whose z axis is the true or the mean pole of date (the two differ by the nutation, under 20 arcseconds), not 0.134° away; so §2a's level-B figure for GCRF inputs is not what these callers get. This is a reading of what the code says of itself, not a measurement: how far each caller's state is from the reference in its own frame is not measured.
2. **Every Julian date is UTC** from a `Date` or a TLE epoch, used as the one date for everything.
3. **Almost every call uses the mean-element method:** re-entry of near-circular orbits, the ballistic-coefficient fit, the altitude-for-lifetime search, the design lifetimes of Build and of the lessons, and the lifetime window by default. That method takes the osculating start as mean elements, carries them with J2's secular rates and drag, and reads neither the Sun, the Moon, radiation pressure nor the tolerance. **Cowell runs in two places only:** re-entry when the eccentricity is 0.1 or more, and the lifetime window when the user chooses it, both at a tolerance of 1e-9. So §2a measured the method the users of the app meet least, and §5's item 9 is the larger part of the work.
4. **`flights.json` and the five lesson packs store no output of the propagator, of passes or of eclipses.** Two stored starting inclinations of designs (97.871° and 97.516°) come from the sun-synchronous formula of `src/orbit/kepler.ts`, which W-O leaves alone; one stored right ascension comes from `gmst`. The lesson criteria that use Orbit answers compute them when a lesson is graded, so they move with W-O without a stored number moving.
5. **M-PHYSICS-020's full title is in the plan draft of 2026-10-05, not on main** (commit `3c90d749`, `docs/development/plan-v2-draft/ledger/unified-physics.jsonl`, line 13): "… MU_MOON = DE441 value, run as ONE validated package with D-10 and the solar-constant decision". Its section in the draft S14 (commit `c2af8aed`) asks for one definition of `MU_MOON` in `constants.ts` and lists `src/physics/constants.ts`, `ephemeris-series.ts` and `lunar/ephemeris.ts` among its files. S20's row for W-O forbids moving a flight, and §3 below therefore edits none of those three. The value asked for is the same (DE441's); where it is defined differs, and that goes to the owner with §6, question 2.

## 2c. Which integrator, and what it costs (measured 2026-11-29)

Item 10 of §5, measured by a large-tier seat with the force model of the gate's script (the base's frames, the field to degree and order 20, the base's Sun and Moon), on levels A to D of the six orbits; the orchestrating session ran four rows again. The tables are in [W-O-integrator.md](../reports/W-O-integrator.md), the scripts in `tests/fixtures/astro/evidence/wo-integrator/`. Times are Node on one machine.

1. **A method exists that meets all 24 rows** (at the end of the span and in hourly position; not in hourly velocity on `molniya`, §2e): the Dormand-Prince pair of order 8 with dense output, at a tolerance of 1e-13 (chosen after the results were seen; at 1e-12 four rows miss, at 1e-14 all meet). Its worst factor against a bound is 0.56, on `station` B, and that is the 6.7 mm of the frames, which no integrator removes.
2. **Today's fifth-order loop can meet them only at 1e-13, by a hair** (worst factor 0.98), for almost six times the evaluations of the order-8 pair.
3. **The evaluation sets the cost, not the integrator.** One evaluation of the new force model takes about 36 microseconds against today's 1.1. Of the 36, 31 are the part that depends on time only: the frame chain 15, the Sun 8, the Moon 6. Computing that part at hourly nodes and interpolating it costs 0.7 microseconds and moves an end state by at most 3.6e-5 m, 0.4 % of the tightest bound.
4. **Against today's app as it is,** a 30-day run of `station` at level D takes 0.76 s today and 3.8 s with the order-8 pair and the interpolated environment (14.6 s without the interpolation): about five times, or nineteen. A year, extrapolated and not run: 9 s, 47 s and 178 s.
5. **Not covered here:** levels E to G (since measured, §2e), the speed in a browser worker, the mean-element method (§2d). The coefficients of the order-8 pair, typed from memory, were afterwards found equal, every one, to SciPy 1.18.1's published file; W-O's package takes them from that file.

What it changes in this draft: the integrator question of §2a has a candidate answer with its cost; the interpolation of the time-only part becomes part of the proposed shape, to be held by its own bound; and the cost, about five times today's for the Cowell method, is a number the owner should see with the plan, because the lifetime window offers that method to users.

## 2d. How far the lifetimes move (measured 2026-11-29)

Items 9 and 3 of §5, measured by a large-tier seat on twenty cases built with the callers' own request builders; the orchestrating session ran parts again (the same figures). The tables are in [W-O-lifetimes.md](../reports/W-O-lifetimes.md), the scripts in `tests/fixtures/astro/evidence/wo-lifetimes/`. Not included: the field to degree and order 20 and the new integrator of the Cowell method.

1. **Under the base's constants, frames, geodesy and rotation rate together, a mean-method lifetime moves by −1.8e-4 % to +6.8e-3 %**: at most 1,567 s on a 266-day lifetime. Almost all of it is the Earth-fixed position the density is evaluated at (UT1 − UTC and the pole). No lifetime the app shows would display it.
2. **The lifetime window's Cowell does not move; the eccentric re-entry's comes down 0.30 % sooner** (6.9 hours in 96 days), from the base's Sun and Moon, which are about 0.4° from today's series.
3. **Today's two methods disagree by far more:** on the same request the mean method lasts 11 % to 21 % longer on circular orbits, 23 % shorter on one stage, and on the eccentric stage stays up past 400 days where Cowell brings it down in 96. The switch leaves these gaps as they are, to 0.01 %.
4. **Pinned tests:** six to re-record or rewrite (the bitwise references, the re-check's bit-for-bit output, the radiation pressure's two pins, the eclipse angle, an integrator case, a density-position case); the lifetime tests with tolerances pass with every stored count unchanged; the heavy agencies test is not decided.
5. **A proposal for the mean method's bound** (the seat's judgement): each lifetime within 0.02 % of today's plus the case's noise floor; J2's secular rates to 1e-12 relative with the field's constants; mean against the package's Cowell within today's gap case by case.

What it changes in this draft: the lifetimes, the number the Orbit tools show most, barely move, so the re-record table for the mean method is short. The larger question is one W-O does not answer: the 11 % to 23 % between today's two methods, which a user who switches the lifetime window from one to the other already sees. That is a finding about today's app, for the owner (§6).

## 2e. Rows E and G, and the shadow (measured 2026-11-29)

Pre-checked by a large-tier seat with the base's force model plus radiation pressure, the Earth's shadow and drag, DOP853 at 1e-13 ([W-O-integrator.md](../reports/W-O-integrator.md), last section; `tests/fixtures/astro/evidence/wo-eg/`).

1. **Every usable row E and G is met** at the end of the span and in hourly position: factors 0.010 to 0.28.
2. **Hourly velocity is not met on `molniya`** (D and E, factor 1.36 to 1.38), from the base's Sun and Moon near perigee. PF-16 bounds the end of the span; W-O's tests hold the end in position and velocity, and hourly positions, not hourly velocity. §2c's "all 24 rows" is to be read the same way.
3. **The shadow is the reference's ellipsoid,** limb point on the Sun's side (agrees with Orekit's eclipse times to 0.08 s; a sphere is 160 s off on `station`).
4. **The shadow's edges are located and stepped on.** Without it `geostationary` E's integration error is 8.9 times its allowance and the low orbits' rows E change erratically with the tolerance; with it every row is inside its allowance and `station` E, marked not usable, comes to 5.5 mm.

## 3. A proposed shape (the author's, open to correction)

- **Nothing the flight imports is edited.** `src/physics/constants.ts`, `orbital.ts`, `geodesy.ts`, `ephemeris-series.ts` and `lunar/` are left byte for byte. The must-not-move list is then held by construction as well as by the tests, and the identical-output evidence for the flight is the heavy and fleet run of the base commit against the run on the head.
- **What moves to `src/astro/propagate/`:** the integrator and the mean-element method, the force model (third body, radiation pressure, shadow, the mechanics of drag), the two atmosphere-model files as they are, and the density function rebuilt on the base's frames and geodesy. **What stays outside,** as thin callers: the activity loader (it reads `src/data` and a provider type) and the spacecraft table (it reads `src/types.ts`), each passing plain numbers in.
- **Frames and time at the boundary.** The propagator integrates in GCRF. Each caller says what frame its state is in and converts once on the way in and once on the way out; the Earth-orientation table is an argument, as in the base. Which frame each of today's callers actually holds is not established yet (§5, item 4).
- **Constants.** The Moon's GM becomes DE441's value, defined once in `src/astro`; Apollo's literal stays where it is and a guard test holds the two equal, bit for bit. The radiation pressure becomes 1361 W/m² over the speed of light (D-41). The Earth's GM and radius for the field are the model's own (PF-13).
- **Readouts.** The sites of inv. §6 that show a height or a latitude take it from the base's geodesy. This changes numbers a user reads (§6, question 4).
- **The change map.** The widened rule names the test files of §2, item 11.
- **Out of W-O:** the `e >= 1` fallback (§2, item 1); the Sun of passes, eclipses and Launch (§2, item 4); the thermosphere model (D-10, tier 3); every item of the list of constants to merge (M-PHYSICS-015) that sits in a file the flight imports.

## 4. What is expected to move, and what must not (for the pre-registration)

Completed on 2026-11-29 from Table 9 of `tests/fixtures/astro/evidence/wo-lifetimes/tables.txt`, which decided each pinned test from its stored number and tolerance against the changes measured in §2d. The pre-registration of Task 1 copies these lists and may add to them; nothing is taken off without a run.

| Expected to move (re-record or rewrite, for the owner's table) | Where it is pinned |
|---|---|
| the bitwise references of the propagator and of the density | `tests/eo-phy-6/ref/propagator.json`, `ref/msis.json` |
| the re-check's design entries, held bit for bit | `tests/recheck.test.ts` with `tests/fixtures/recheck/expected.json`, its `sat.*` entries only |
| the radiation pressure and its ties (D-41) | `tests/power.test.ts:51-56`, `tests/satellite-attitude.test.ts:253-254` |
| the propagator's Sun against the Orbit tools' Sun | `tests/eclipse.test.ts:230-243` |
| an integrator case that keeps today's GM | `tests/integrator-convergence.test.ts`, "Dormand–Prince answers to its tolerance" (`:83`; the name has an en dash) |
| the density's position to 1e-9° | `tests/activity.test.ts`, "asks the model about the right place and time" |
| the two Cowell lifetimes of §2d | the cases C01 and C02 of `wo-lifetimes/tables.txt`, Table 1 |
| heights and latitudes shown in Orbit | the sites of inv. §6; Task 3 lists the tests that pin them before it changes them |

| Expected to stay inside their tolerances (Table 9: pass under every change) | Where it is pinned |
|---|---|
| lifetimes, decay rates and re-entry windows | `tests/propagator.test.ts`, `tests/reentry.test.ts`, `tests/ballistic.test.ts`, the spheres of `tests/activity.test.ts`, `tests/d06-disposal.test.ts`, `tests/d07-lifetime-altitude.test.ts`, `tests/design-lessons.test.ts`, `tests/lifetime-job.test.ts` |
| not decided (300 fits, not run) | `tests/heavy/reentry-agencies.test.ts` (81, 85, 79 of 100): run in Task 4 |

| Must not move | Where it is pinned |
|---|---|
| every flight fingerprint | `tests/d01-fleet-fingerprint.test.ts`, `tests/heavy/sixdof-fingerprint.test.ts`, the flexible goldens |
| the Apollo run | `tests/eo-phy-6/apollo11.test.ts` and the other files of inv. §9.1 |
| passes | `tests/passes.test.ts` |
| eclipses of the Orbit tools | `tests/eclipse.test.ts`, the cases other than `:230-243` |
| recorded flights of the lessons | `src/lessons/assessment/flights.json`, the flight entries of `tests/fixtures/recheck/expected.json`, the five lesson packs |

## 5. Checks to make before this can be a plan

1. **PF-16 merged.** Its budget gives W-O's bound for each orbit and level; its ties show which base module a miss belongs to. Known from its gate (2026-11-29; S20 amendment 19): levels E and F of `station` and `transfer` cannot judge a propagator as they stand, so drag is judged on level G and radiation pressure across a low-orbit shadow edge has no usable row; and on the low orbits the frame alone uses 6.7 mm of the 12 mm of rows B and C, because the base's Earth-fixed frame is 0.52 mas from the reference's and a low orbit is about nine times as sensitive to that angle as the budget's rule supposes. The gate's integration of nine trajectories with the base's modules (`tests/fixtures/astro/evidence/pf16_gate_integration.mjs`) is the starting point for W-O's own comparison.
2. **Today's propagator against PF-16's trajectories,** level by level: the "before" column, and the first measurement of the propagator at state level (the spec's class C, "never checked at state level"). **Made on 2026-11-29 for the Cowell method, levels A to E (§2a).** Not made: items 9 and 10 below, and drag.
3. **The offset from D-41 and from the Moon's GM,** computed, since PF-16's reference uses its own radiation pressure and GM (S20-wave2, Task 4, "Assumed of the propagator"). **On lifetimes, measured on 2026-11-29 (§2d)**: the Moon's GM +0.004 % and the radiation pressure nothing distinguishable on the two Cowell paths. **Against PF-16's trajectories, measured the same day** (`tests/fixtures/astro/evidence/wo-lifetimes/offsets.mjs`: two runs of one propagator differing only in the constant):
   - **Radiation pressure 1361/c (D-41) against the reference's 4.56e-6 N/m² is 0.443 % lower and moves level E's end state by 0.0085 m to 6.12 m: 43 % of row E's bound on `gps`, 33 % on `geostationary`, 22 % on `molniya`,** 9 % on `transfer`, 8 % on `sun-synchronous`. The effect is linear in the constant. So the package cannot hold the app's 1361/c to rows E as written: it must run its comparison with the reference's radiation pressure passed in, and hold 1361/c by its own case (the constant, and that the term scales with it).
   - **The Moon's GM of DE441** is 1.07e-8 below the reference's and moves level D by 0.27 mm at most: nothing. Today's propagator's value (4.22e-4 above) moves it by 1.1 to 10.6 m on the high orbits, up to 85 % of row D's bound on `geostationary`; the change W-O makes (§6, question 2) is needed for row D, not only for tidiness.
   - The Sun's GM of the reference (1.32712440041e20) and the app's (1.32712440018e20) differ by 1.8e-10: not measured, below anything a row can see.
4. **The frame of each caller's state,** read from the code of each of the callers of inv. §2.1, and what each shows the user afterwards. **Read on 2026-11-29 (§2b, items 1 to 3).** Not measured: how far each caller's own state is from the reference.
5. **Whether the lesson packs and `flights.json` store any Orbit answer as a recorded number** (inv., "Not established"). **Read on 2026-11-29: none (§2b, item 4).**
6. **The full text of M-PHYSICS-020,** which the registry cuts short at "MU_MOON = "; its home, the draft S14, is not on main. **Found on 2026-11-29 in the history (§2b, item 5).**
7. **The size** the base's modules add to the chunks the Orbit workers load, against the spec's target of 60 kB, measured on a scratch build. **A first figure, 2026-11-29:** the base's modules a new propagator would import (`gravity`, `egm2008-20`, `frames` with `nutation-2000b`, `time`, `sun-moon` with its tables, `geodesy`), bundled alone and minified by the repository's bundler, are 29.3 kB (13.2 kB gzipped): `frames` 11.1, `sun-moon` 10.6, `egm2008-20` 9.1, the rest under 4 each, alone. Not yet measured: the new propagator's own code, what leaves the workers with today's propagator, and the size in each worker's chunk of a real build, which is what the target is held to.
8. **Every bound pre-checked with reference tools only, and a reader with no context trying the plan,** as for each plan before it (HANDOVER-S20 §5, rules 1 and 6).
9. **The mean-element method, which most callers use** (§2a). What it is held to has to be designed: a trajectory fixes states, and a mean-element run has none. **Measured on 2026-11-29 (§2d)**: how far lifetimes move, and a proposal for the bound.
10. **The integrator.** Which method and tolerance meet PF-16's rows A to D, and what each costs in steps and time in the Orbit workers against today's (§2a: today's pair needs 2.5 times the steps for 1e-12 and still misses level A). **Measured on 2026-11-29 in Node (§2c).** Not measured: a browser worker; levels E to G.

## 6. Questions that will go to the owner with the finished plan

Questions 1, 2, 3, 4 and 6 were put to the owner on 2026-11-29 with the numbers of §2a to §2d, before the tasks are written, because their answers decide the tasks' scope (numbered 1 to 5 in the chat). **The owner answered "1.ก 2.ก 3.ก 4.ก 5.ก" the same day: every recommendation below is the owner's decision** (`docs/DECISIONS.md`, "Decided 2026-11-29"). Question 5 waits for the runs.

1. **The `e >= 1` fallback moves from W-O to W-L** (decided: "1.ก"), because every caller is in the flight. PF-15's module is ready for it either way.
2. **One value for the Moon's GM: DE441's, the one Apollo flies with** (decided: "2.ก"). The other choice would re-record the Apollo run, which the row forbids in W-O. The earlier draft of this item (M-PHYSICS-020 in S14) asked for the one definition to sit in `src/physics/constants.ts`; this plan would define it in `src/astro` and hold Apollo's literal equal to it by a test, because any edit of `constants.ts` selects every flight suite (§2b, item 5).
3. **After W-O the Orbit tools' passes and eclipses still use today's Sun formula** (decided: "3.ก"), and the propagator uses the base's. "One series used everywhere" is then complete at W-L, where the flight's side of those functions can move. The alternative, moving them in W-O, touches functions the flight reads.
4. **Heights and latitudes in the Orbit section are measured on the ellipsoid, and their labels say WGS-84 in the three languages** (decided: "4.ก"; the wording is shown to the owner before the pull request merges): a height by up to about 21 km near the poles against the equatorial sphere used today. Whether the labels say what the height is measured from is a matter of wording, which is the owner's.
5. **The re-record table** itself, when the runs exist.
6. **Today's two methods disagree by 11 % to 23 %** (decided: "5.ก" in the chat's numbering: a separate piece of work after W-O, in which the lifetime window also says which method it used) on the same request, and on an eccentric stage the mean method never brings it down (§2d). W-O does not change this. Whether it is a matter for later work, and whether the lifetime window should say which method it used, are the owner's.

## 7. Tasks (draft of 2026-11-29, written after the owner's answers; not dispatched)

### Global constraints

- **One branch, one pull request, one base commit.** Tasks 1 to 3 are made on one branch, `claude/s20-wo`, created from main by the orchestrating session before Task 1 starts; **the base commit** is the main commit it is created from, and Task 1's report writes its hash first. Task 4 runs on the same branch. Main sees only the finished state, so it is never red between tasks: Task 2 adds the new module and leaves `src/physics/propagator/` and every test as they are; Task 3 moves the callers and the tests and deletes the old folder (Task 3, item 2).
- **Files the flight imports are not edited:** `src/physics/constants.ts`, `orbital.ts`, `geodesy.ts`, `ephemeris-series.ts`, `src/physics/lunar/**`, and anything else the flight's import graph reaches (inv. §9). The heavy and fleet run of the base commit and of the head is the evidence that nothing the flight computes moved. It is the second of the four heavy and fleet runs the spec allows for the whole track (spec §7, item 7: T-1, W-O, W-L and Phase 4).
- **The new code lives in `src/astro/propagate/`** and imports only `src/astro/base/` and itself (`tests/architecture.test.ts`). Data the app loads (the solar activity table, the Earth-orientation table, the spacecraft) are passed in as arguments by the callers.
- **Units and frames:** SI throughout; states in GCRF inside the propagator; epochs as two-part Julian dates (`Jd2`, UTC) with the Earth-orientation value of the date passed in, as the base does.
- **Constants:** the field's own GM and radius (`EGM2008_20`); the Moon's GM is DE441's, 4.902800066e12 m³/s², defined once in `src/astro/propagate/` and held equal to `src/physics/lunar/ephemeris.ts`'s literal bit for bit by a test ("2.ก"); the Sun's GM as the app has it today; the radiation pressure at 1 AU is 1361 W/m² over the speed of light (D-41). Every constant of the force model is an option of the call, so that the comparison with PF-16 passes the reference's own constants (§5, item 3).
- **Seats** as in every package of the track: a reference author who writes the checks and never sees the implementation; an implementer who never edits a check or a fixture; an independent reviewer, read-only; one fix round, then a re-review; then the orchestrating session's gate. A failing test first for every bug found on the way.
- **No bound is loosened after a result is seen; no timeout is lengthened; no existing assertion is changed or removed** without the owner, except the re-records of Task 4, which the owner signs.

### Task 1: the checks, written first (reference author, large tier)

Written against the interface below, before the module exists; every case fails at first for the module's absence, and the report says so. The evidence the task cites lands on main with this plan (PR #278): `tests/fixtures/astro/evidence/wo-lifetimes/` (`tables.txt` holds Tables 1, 2 and 9 cited below; `cases.mjs`; `offsets.mjs`) and `tests/fixtures/astro/evidence/wo-eg/` (`tables.txt`). The test files are `tests/astro-propagate-cowell.test.ts`, `tests/astro-propagate-mean.test.ts` and `tests/astro-propagate-units.test.ts`, so that the change map's `astro` rule selects them.

**The interface.** `src/astro/propagate/` has two layers. The reference author and the implementer both work to them, and neither changes them without the orchestrating session. The files: `core.ts` (the core below), `front.ts` (the front), `activity.ts`, `density.ts`, `dop853.ts`, `environment.ts`, `shadow.ts`, `msis.ts`, `msis-data.ts`, and `index.ts`, which re-exports every name below; tests import from `src/astro/propagate` (that is, `index.ts`). The two layers each have a type named `V3`; `index.ts` exports the front's tuple as `V3` (today's name, which the callers use) and the base's object type as `Vec3`.

*The core* (`core.ts`), in the base's types (`V3 = { x, y, z }`, `State`, `Jd2` of `src/astro/base/`):

```ts
type Field = { degree: number; order: number; withoutJ2?: boolean };
  // { 0, 0 } two-body; { 2, 0 } J2 alone; { 20, 20 } the whole field of EGM2008_20;
  // withoutJ2 (default false) leaves out the C̄20 term only, for the front's `j3j4` without `j2`
type Drag =
  | { model: 'msis'; activity: Activity }           // NRLMSISE-00 with the app's indices, as today (Activity below)
  | { model: 'exponential'; rho0: number; h0: number; scaleHeight: number };   // PF-16's levels F and G: the fixture's `atmosphere`;
                                                    // height above the WGS-84 ellipsoid, as pf16_gate_integration.mjs measures it
interface Forces { field: Field; sun: boolean; moon: boolean; radiation: boolean; drag: Drag | null }
interface Body { mass: number; srpArea: number; cr: number; dragArea: number; cd: number }   // kg, m², m²
interface Constants {
  gmSun: number; gmMoon: number;                   // m³/s²
  radiationPressure: number;                       // N/m² at referenceDistance
  referenceDistance: number; sunRadius: number;    // m
}
export const DEFAULT_CONSTANTS: Readonly<Constants>;
// gmSun 1.32712440018e20 and gmMoon 4.902800066e12 (equal to MU_SUN and MU_MOON of src/physics/lunar/ephemeris.ts),
// radiationPressure 1361 / 299792458, referenceDistance 149597870700, sunRadius 695700000
type EopAt = (utc: Jd2) => { dut1: number; xp: number; yp: number };   // s, rad, rad
interface CowellOptions {
  forces: Forces; body: Body; constants?: Partial<Constants>; eop: EopAt;
  times: number[];          // SI seconds after the epoch, ascending, 0 allowed, the last is the span's end; a state is returned
                            // for each, from the dense output; no step is cut to land on one, except the last step, which is
                            // cut to end at the span's end
  tolerance?: number;       // default 1e-13; the scaled error test of "The step control" below
  environment?: 'interpolated' | 'exact';   // default 'interpolated' (below)
  stop?: 'reentry' | 'none';                // default 'none'; 'reentry' as today (below)
  onProgress?: (fraction: number) => boolean | void;   // called as today, at most once per 1 % of the span; returning false
                                                       // (=== false) ends the run there, as today; `lifetime` is then null
}
export function propagateCowell(r0: V3, v0: V3, epoch: Jd2, o: CowellOptions): {
  states: State[];          // GCRF, one per entry of `times`, fewer if it came down or was ended
  lifetime: number | null;  // s after the epoch, null if it did not come down
  downState: State | null;  // GCRF, the state at `lifetime`; null if it did not come down
  steps: number;
  initialLighting: 'sun' | 'penumbra' | 'umbra';
  shadowEvents: { t: number; kind: 'penumbra-in' | 'umbra-in' | 'umbra-out' | 'penumbra-out' }[];   // t in s after the epoch
};
export function secularRates(a: number, e: number, i: number): { node: number; perigee: number };   // rad/s (below)
export function temeToGcrfState(s: State, utc: Jd2, eop: EopAt): State;   // the state turned by framesAt(utc, eop(utc)).gcrfToTeme's
export function gcrfToTemeState(s: State, utc: Jd2, eop: EopAt): State;   // transpose, and back; position and velocity alike (TEME taken
                                                                          // as inertial at the instant)
```

*The front,* the one the app calls: today's `propagate` of `src/physics/propagator/propagate.ts`, moved, with today's types (`V3` as a tuple `[number, number, number]`, `ForceModel`, `Spacecraft`, `PropagationOptions`, `PropagationResult`, `OrbitSample`, `Elements`), today's helpers (`elementsOf`, `stateAt`, `dragRates`, `REENTRY_ALTITUDE`) and `ALL_FORCES`, and these differences, all of them:

```ts
export function propagate(r0: V3, v0: V3, epoch: Jd2, o: PropagationOptions): PropagationResult;
// PropagationOptions as today, less `tolerance`, plus `eop: EopAt`
export function dragRates(el: Elements, epoch: Jd2, f: ForceModel, sc: Spacecraft, eop: EopAt, indices?: Indices): { da: number; de: number };
export function airDensity(r: V3, utc: Jd2, eop: EopAt, i: Indices): number;   // in density.ts; r in TEME of `utc`
export function msisInput(r: V3, utc: Jd2, eop: EopAt, i: Indices, out?: MsisInput): MsisInput;   // in density.ts, the same change
// density.ts also keeps TOP_OF_ATMOSPHERE and heightKm(r) (height above the WGS-84 ellipsoid) unchanged
```

- the epoch is a `Jd2` (UTC) in place of the Julian date in one number, in `propagate`, `dragRates`, `airDensity` and `msisInput`, which also take `eop`;
- the state handed in and the elements handed back are TEME of the epoch, converted by the front;
- `ForceModel` maps onto the core's `Forces`: `j2` and `j3j4` to the field (both: `{ 20, 20 }`; `j2` alone: `{ 2, 0 }`; `j3j4` alone: `{ 20, 20, withoutJ2: true }`; neither: `{ 0, 0 }`; the lifetime window lets a user tick `j3j4` alone, `src/ui/lifetime.ts:98` and `:163`); `sun` and `moon` as they are; `srp` to `radiation`; `drag` to `{ model: 'msis', activity }` with `ForceModel.activity`; `Spacecraft.area` to both `srpArea` and `dragArea`. The `j3j4` box then means "the field beyond J2, to degree and order 20", not J3 and J4 alone; its label (`life.f.j3j4`, "Pear shape and beyond (J3, J4)", `src/i18n/en.ts:1855`, and its Russian and Thai) changes in Task 3 and goes to the owner with the WGS-84 wording (Task 3, item 4);
- Cowell always runs at the core's default tolerance, 1e-13;
- with `untilDown` the front ends where the core reports `lifetime` and adds a last sample at it, from `downState`, as today's adds one at the 60 km stop (`propagate.ts:182`); without it, the 120 km rule below ends it first.

The front's Cowell calls the core. Its mean method is today's, with the constants below. **The activity's day:** wherever today's code passes a Julian date in one number to `indicesAt` or `indicesOver` (the epoch plus t / 86,400), the new code passes `utc.a + utc.b + t / 86400` with `utc` the epoch's `Jd2`: a UTC Julian date, as today. `dragRates`'s optional `indices` is formed by its callers as today. `Activity`, `Indices`, `DailyActivity`, `ECSS_LEVELS`, `EcssLevel`, `indicesAt` and `indicesOver` move from `src/physics/propagator/activity.ts` into `src/astro/propagate/activity.ts` unchanged: they are data and arithmetic on it, and the core needs them. The loaders that read files and the provider (`loadSolarDaily`, `measuredActivity`, `meanCycle`, `dailyAp`, `kpToAp`, the cycle constants, `ForecastSide`) stay outside `src/astro` (Task 3).

*Fixed choices the implementer does not make:*
- **The re-entry stop** is today's, the datum the equatorial sphere of 6,378,137 m (moving it to the field's radius moved one lifetime by 2.9e-4 %, `wo-lifetimes/tables.txt`, Table 3, `a_heightR`). The core, with `stop: 'reentry'`, ends the run where the distance from the centre less 6,378,137 m first falls below 60 km, located on the dense output like a shadow's edge; `lifetime` is that time. The front adds today's second rule: it asks the core for `times` = k · duration / samples (k = 0 … samples), forms the elements of each state, and, unless `untilDown`, ends at the first sample whose perigee radius less 6,378,137 m is below 120 km, with `lifetime` that sample's time.
- **The step control** is that of Hairer's `dop853.f`, as `tests/fixtures/astro/evidence/wo-eg/lib.mjs` (`runDop853X`) ran it in the pre-check: the error of each component scaled by `tolerance` · |r| for positions and `tolerance` · |v| for velocities, |r| and |v| those of the step's new state; the norm err = |h| · e5 / √(6 (e5 + 0.01 e3)), with e5 and e3 the sums of squares of the scaled fifth- and third-order estimates; a step is accepted when err ≤ 1; the next step is h · min(6, max(1/3, 0.9 · err^(−1/8))) after an accepted step and h · max(1/3, min(1, 0.9 · err^(−1/8))) after a rejected one (and no growth on the step after a rejection); the first step 60 s; no largest step; the last stage of an accepted step is the first of the next (FSAL).
- **Edges** (the shadow's four and the re-entry stop) are located on the dense output to 1e-7 s, by bisection or a secant. A step that crosses one is cut to end at it: the cut step is accepted, its last stage is evaluated at the edge and carried on as FSAL, and the next step takes the step size the cut step would have proposed, not 60 s.
- **The shadow** (`shadow.ts`): from the spacecraft, θ is the angle between the directions of the Sun and of the Earth's centre, ρ the angular radius of the Earth's limb, s the Sun's angular radius (`sunRadius` over the distance). The limb is the WGS-84 ellipsoid's, in the plane through the spacecraft, the Sun and the Earth's centre, at the tangent point on the Sun's side (`pointOnLimb` of `wo-eg/lib.mjs` computes it; the far point is 66.8 s off in umbra time on `station`). The lighting ratio is 0 when θ − ρ + s ≤ 1e-10, 1 when θ − ρ − s ≥ −1e-10, and otherwise 1 minus the area of the overlap of two flat discs of radii s and ρ whose centres are θ apart, divided by π s². The edges are the zeros of g_penumbra = θ − ρ − s and g_umbra = θ − ρ + s.
- **The exponential atmosphere:** ρ = rho0 · exp(−(h − h0) / scaleHeight), h the height above the WGS-84 ellipsoid (the base's `geodeticFromEcef`).
- **The interpolated environment:** nodes at the epoch plus whole multiples of 3,600 SI seconds, made as the integration reaches them, and only the two around the current time kept (a 25-year run would otherwise hold 219,000); a node's UTC is formed from the epoch through TAI with the base's `utcToTai` and `taiToUtc`, so the seconds between nodes are SI seconds across a leap second too, and the Sun's and the Moon's velocities (m per SI second) suit the Hermite as they are; the bias-precession-nutation matrix and the pole matrix interpolated element by element, linearly; the sidereal angle linearly after unwrapping; the Sun's and the Moon's positions by cubic Hermite on their positions and velocities at the two nodes.
- **The secular rates:** with n = √(GM/a³), p = a(1 − e²) and k = 1.5 · J2 · (R/p)² · n, `node` = −k cos i and `perigee` = k (2 − 2.5 sin² i); GM and R are `EGM2008_20`'s, J2 = −C̄20 · √5 of `EGM2008_20` (the relation of `zonalField`'s comment, `src/astro/base/gravity.ts:26`, C̄(n,0) = −Jn / √(2n + 1), turned round). This is today's formula (`propagate.ts:258-261`) with the field's constants.
- **The heights handed back** (`OrbitSample.perigeeAlt` and `apogeeAlt`) and the mean method's `margin` (`propagate.ts:265`) keep today's 6,378,137 m, as the re-entry datum does: they are the same kind of height, and the lifetime bound was measured so (variant `f`; `a_heightR` is the variant that moved them).
- **`elementsOf` and `stateAt`** use the field's GM, 3.986004415e14 m³/s² (today's read `MU_EARTH`, 3.986004418e14), as variant `f` did.
- **The mean method's other constants** are the field's GM and radius where today's reads `MU_EARTH` and `R_EARTH`, except the heights and the datum above, and the base's rotation rate `EARTH_ROTATION_RATE` (7.292115146706979e-5 rad/s) where today's reads `OMEGA_EARTH`, in the co-rotating air: the changes of variant `f` in §2d, under which the lifetime bound below was measured.

**The cases.** States are compared at the fixtures' stored times, which include the epoch: `times` is `[0, 3600, …, span]` and the i-th state is compared with the fixture's i-th.

PF-16's levels as `Forces` (from each fixture's `levels.<L>.forces` text; `field` `{ 0, 0 }` is the central term with the field's GM):

| Level | `field` | `sun` | `moon` | `radiation` | `drag` |
|---|---|---|---|---|---|
| A | `{ 0, 0 }` | no | no | no | `null` |
| B | `{ 2, 0 }` | no | no | no | `null` |
| C | `{ 20, 20 }` | no | no | no | `null` |
| D | `{ 20, 20 }` | yes | yes | no | `null` |
| E | `{ 20, 20 }` | yes | yes | yes | `null` |
| F | `{ 20, 20 }` | yes | yes | yes | `exponential`, the fixture's `atmosphere` |
| G | `{ 20, 20 }` | yes | yes | no | `exponential`, the fixture's `atmosphere` |

`body` is the fixture's `spacecraft` (`mass`, `srpArea`, `cr`, `dragArea`, `cd`, the same names) at every level; A to D do not read it.

| Case | Assertion | Pre-checked by |
|---|---|---|
| `cowell: PF-16 levels A to D` | for each of the six orbits, from the reference's epoch state with the reference's constants passed in (`orekit-ties.json`, `constants`: `sunGm.value`, `moonGm.value`, `radiation.referencePressure.value`, `radiation.referenceDistance.value`, `radiation.sunRadius.value`) and `eop` from the 73 hourly values of `orekit-ties.json` (`frames.instants`: `utc`, `dut1`, `xp`, `yp`), linear between them: at the end of the span, position and velocity within the row's bounds (PF-16, "The bounds"); at every stored hour, position within the row's position bound | §2c: worst factor 0.56 |
| `cowell: PF-16 levels E and G` | the same for rows E of `sun-synchronous`, `gps`, `geostationary`, `molniya` and rows G of `station`, `transfer` (drag `exponential` with the fixture's `atmosphere`); rows E of `station` and `transfer`, and rows F, are run and printed, not asserted (PF-16: not usable as they stand) | §2e: factors 0.010 to 0.28 |
| `cowell: the shadow is the reference's` | on the three eclipsed orbits, from `initialLighting` and `shadowEvents` of the level E run: the number of penumbra crossings (the count of `penumbra-in` and `penumbra-out` events, as `shadowTimes` of `wo-eg/lib.mjs` counts them), the total time in the penumbra (in the shadow but not in the umbra) and the total time in the umbra over the span equal Orekit's within 1 s. Orekit's figures are in PF-16's report (the table after "The generator runs level E once more"): `station` 32 crossings, 273.5 s, 34,099.5 s; `geostationary` 6, 774.1 s, 12,086.5 s; `transfer` 9, 51.3 s, 6,072.2 s (in the shadow at the epoch) | §2e and `wo-eg/tables.txt`, Table 3: within 0.08 s |
| `cowell: the shadow's edges are stepped on` | `geostationary` E at tolerances 1e-13 and 1e-14: the two end positions within 1e-3 m (the row's allowance for the integration) | `wo-eg/tables.txt`, Table 2: each run's error against a converged run is 1.9e-4 m located and 8.9e-3 m not, so the two runs differ by about 1.7e-4 m located and 8.7e-3 m not |
| `cowell: the interpolated environment` | `station` D and `geostationary` D with `environment` `'interpolated'` and `'exact'`: end positions within 1e-4 m | §2c: 3.6e-5 m at most over the 18 rows B to D (`W-O-integrator.md`, "The interpolated environment") |
| `cowell: the re-entry stop` | `station` from its epoch state with drag `exponential` of rho0 1e-9 kg/m³ at h0 400 km and scale height 60 km, `stop: 'reentry'` and `times` up to 30 days: `lifetime` is not null, and the state at `lifetime` from a second run whose last `times` entry is `lifetime` is 60 km ± 1 m above 6,378,137 m | not measured: a decay of about 100 km a day at the start is estimated (ρ B √(GM a), B = 0.022 m²/kg), so the run comes down in a few days. Before writing the case the reference author runs it with `runDop853X` of `tests/fixtures/astro/evidence/wo-eg/lib.mjs` (level G's force model with this atmosphere, at 1e-13), finds the first time the distance less 6,378,137 m falls below 60 km by bisection on its dense output to 1e-7 s, and reports the time and the descent rate there; the script goes beside the lib as `reentry.mjs`. The ±1 m rests on that 1e-7 s, the tolerance every edge is located to |
| `cowell: two-body is Kepler` | level A on every orbit against `keplerUniversal` (`src/astro/base/kepler.ts`) with the field's GM: at the end within 1e-3 m and 1e-6 m/s; at every hour within 3e-3 m (the dense output) | `W-O-integrator.md`, "The integrator alone": end 4.7e-6 to 3.2e-4 m, hourly at most 1.14e-3 m (`molniya`); and its last section: end velocity 2.6e-9 to 3.4e-8 m/s |
| `units: the constants of the app` | `DEFAULT_CONSTANTS.radiationPressure` is 1361 / 299,792,458; `gmMoon` and `gmSun` equal `MU_MOON` and `MU_SUN` of `src/physics/lunar/ephemeris.ts` bit for bit; on `geostationary`, with every other constant the reference's, the end states of level E at `radiationPressure` 1361/c and at 4.56e-6 differ by (1 − (1361/c) / 4.56e-6) times the distance between the same propagator's level E end state at 4.56e-6 and its level D end state, within 1 % of that product | §5, item 3: the effect is linear to 0.2 % (`offsets.mjs`); 6.12 m of 1,382 m |
| `units: the secular rates` | `secularRates` equals the formula above at the epoch elements of the sixteen mean cases of the next row, to 1e-12 relative | the same formula |
| `units: the TEME round trip` | `gcrfToTemeState(temeToGcrfState(s))` returns `s` within 1e-6 m and 1e-9 m/s at 7,000 km and at 42,000 km | a rotation and its transpose: about 1e-9 m |
| `mean: today's lifetimes` | the sixteen mean cases of `wo-lifetimes/tables.txt`, Table 1, that come down (M01 to M07, M09 to M16, M18), through the front with each case's stored request: lifetime within 0.02 % of today's plus the case's floor in per cent (Table 2, last column); M08 (stays up): the end semi-major axis within 0.05 m and the node within 0.05° of today's | §2d: largest change 6.8e-3 %; M08 6 mm and 0.026° |

**The lifetime fixture.** The reference author makes a git worktree of the base commit, links `node_modules` into it, runs `tests/fixtures/astro/evidence/wo-lifetimes/build.mjs` there (it finds the repository's root from its own place and writes its bundles beside itself), and writes a driver that takes each case of `cases.mjs`, calls today's `propagate` with it, and stores its request (state, Julian date, options, the activity it uses) and today's answer. The request is stored without `tolerance` (M11, C01 and C02 carry 1e-9; the front has no such option). Each distinct activity is stored once, in a top-level `activities` object under a name (an ECSS level by its name in `ECSS_LEVELS`; a daily series by the name of its source in `cases.mjs`, `measuredNull` and `measuredSnap`), and a case's `forces.activity` holds that name. A daily series is cut to the days from the earliest epoch of the cases that use it to the latest end, one day kept on each side, with `from` moved to match: `indicesAt` reads nothing outside it, so the answers do not change, and the driver checks that by running each case again on the cut series and comparing. The file is to stay under 2 MB; if it does not, the author stops and reports the size. Nineteen cases are stored: the seventeen of the next sentence and C01 and C02. The fixture is `tests/fixtures/astro/propagate/lifetimes.json`; the driver is committed beside it as `make_lifetimes.mjs`; the worktree and its bundles are not. The test hands each stored request to the front with the epoch as a `Jd2`, the state as TEME, and `eop` from the app's table (`public/data/earth-orientation.json` through `eopAt`). The seventeen asserted cases are M01 to M16 and M18 (the sixteen that come down, and M08). Cases built by a caller rather than a request (M17, the ballistic fit) belong to Task 3. C01 and C02 (Cowell) are stored and printed, not asserted: they go to the re-record table (§4).

**The pre-registration** of Appendix A goes into the task's report before any run of the implementation: the base commit and its green heavy and fleet run (`npm run test:heavy`, `npm run test:sixdof-fleet`), the references with their hashes, the bounds above, and the lists of §4.

### Task 2: the propagator (implementer, large tier)

1. **The integrator:** the Dormand–Prince pair of order 8 with its dense output of order 7. The coefficients are taken from SciPy's `scipy/integrate/_ivp/dop853_coefficients.py` (BSD licence; installed with `pip install scipy` in a scratch environment, outside the repository; the package registry is reachable from this project's sessions, and if a seat's is not, the orchestrating session hands it the file), which reproduces Hairer, Nørsett and Wanner's `dop853.f`; the report names the SciPy version and the file's hash, and `NOTICE.md` gains the entry. Not from `tests/fixtures/astro/evidence/wo-integrator/lib.mjs`, whose coefficients were typed from memory.
2. **The time-only environment** as Task 1 fixes it.
3. **The force model** in GCRF: the field of `EGM2008_20` to the degree and order asked, in the Earth-fixed frame; the Sun and the Moon of the base; radiation pressure with the shadow `orekit-ties.json` describes in `constants.radiation.shadowModel` (the ellipsoid's limb, taken on the Sun's side: §2e); drag with the co-rotating air at the base's rotation rate.
4. **The shadow's edges and the re-entry stop** located and stepped on as Task 1's "Edges" fixes (1e-7 s; the cut step's last stage carried on). The shadow's are returned as `shadowEvents`.
5. **The front** as Task 1 describes it: the mean method moved from `src/physics/propagator/propagate.ts` with the field's constants and its density through the base's frames and geodesy; its Cowell through the core.
6. **Task 2 adds; it deletes nothing.** In `src/astro/propagate/` it writes `msis.ts` and `msis-data.ts` as byte-for-byte copies of today's (they import only each other); `density.ts` rebuilt on the base's frames and geodesy; the core and the front in place of `forces.ts` and `propagate.ts`; `activity.ts` with the arithmetic Task 1 names, copied. Today's `src/physics/propagator/` and every test are left exactly as they are, so the whole suite passes at Task 2's hand-off with the new module beside the old. Task 3 deletes the old copies.
7. **The size and the time,** measured in this pull request: each Orbit worker's chunk in a production build against today's (target: no more than 60 kB added, spec §5.2; over it, the switch stops for the owner, D-38), and the time of the lifetime window's default Cowell run of 25 years in a browser worker, which goes to the owner with the re-record table.

Then the deliberate breaks, each with the case it must fail: the default radiation pressure at 4.56e-6 (`units: the constants of the app`); the shadow as a sphere of the equatorial radius (`cowell: the shadow is the reference's`: the umbra 160 s off on `station`); the edges not located (`cowell: the shadow's edges are stepped on`).

### Task 3: the callers (implementer, middle tier, after Task 2)

1. Every caller of §2b calls the front: the epoch as a `Jd2` in UTC (`jd2` of `src/astro/base/time.ts`), the state as it has it today (taken as TEME: SGP4's output and the states rebuilt from mean elements are TEME; the flight's hand-off and the playground's Kepler states are taken as TEME too, author's call below), `eop` built as `(utc) => eopAt(table, utc)` with the base's `eopAt` (`src/astro/base/time.ts`, which takes the table and a `Jd2`; not the one of `src/orbit/earth-orientation.ts`, which takes a number), the table being the `data` field of `public/data/earth-orientation.json` (`from`, `dut1`, `xp`, `yp`, `predictedFrom`), and no `tolerance`. A worker receives that whole table inside its request (the file is 75,123 bytes; as data across `postMessage`, as the activity is today).
2. The loaders of `activity.ts` (`loadSolarDaily`, `measuredActivity`, `meanCycle`, `dailyAp`, `kpToAp`, the cycle constants, `ForecastSide`) and `spacecraft.ts` move to `src/orbit/`; `src/physics/propagator/` is removed when nothing imports it. **Every file that imports it today** changes its import (the list on the base commit, from `grep -rn "propagator/" src --include=*.ts`, imports only): `src/orbit/{lifetime-now,playground-model,disposal,satellite-cores,mean-state,power,handoff,reentry,lifetime-altitude,satellite-air,reentry-job,ballistic}.ts`, `src/ui/orbit/sky-panel.ts`, `src/ui/lifetime.ts`, `src/ui/build/satellite-bench.ts`, `src/worksheets/cases.ts`, `src/lessons/progress.ts`, `src/physics/lifetime-job.ts`, `src/physics/lifetime.worker.ts`, and any other the grep finds then. Their changes beyond the import: `disposal.ts` and `ballistic.ts` call `dragRates` with the epoch and `eop`; `satellite-air.ts` calls `airDensity` with them; `power.ts` takes `AU` and `sunPosition` from `src/physics/ephemeris-series.ts` (a flight file, imported and not edited), since `ephemeris.ts` goes; `mean-state.ts` and `handoff.ts` take the tuple `V3` from the front. Comments that name a file of the old folder are changed to the new path. When nothing in `src/` imports the old folder, Task 3 deletes it (`ephemeris.ts`, a one-line re-export of `src/physics/ephemeris-series.ts`, with it), and moves the tests.

   **The tests that import the old folder** (`grep -rln "propagator/" tests` on the base commit: 28 test files and two helpers) fall into three groups; `satellite-attitude` names the old path only in a comment (`:253`), changed with its re-record. Task 3's report lists every file with its group and its diff.
   - *(a) The import path only.* The names exist unchanged in their new home (the front, `src/astro/propagate/{activity,msis}.ts`, `src/orbit/` for the loaders and `spacecraftFor`, `src/physics/ephemeris-series.ts` for `AU`, `sunPosition`, `moonPosition` and `V3`): `ballistic`, `case-lessons`, `case-worksheets`, `d06-build-orbit-handoff`, `d06-custom-satellite`, `d06-satellite-area`, `lesson-packs`, `reentry`, `result-slot`, `phase4-contracts`, `msis`, `lunar-ephemeris`, `tests/fixtures/reentry/agencies.ts`, `tests/eo-sto/da67341/handoff.ts`.
   - *(b) The calls adapted, nothing asserted changed.* A Julian date in one number becomes `jd2(…)`, and `eop` is passed, from a new helper `tests/helpers/app-eop.ts` that builds `(utc) => eopAt(table, utc)` from `public/data/earth-orientation.json`; no value, bound or expectation is touched: `d06-disposal`, `d06-satellite-model`, `design-lessons`, `integrator-convergence`, `lifetime-job`, `orbit-handoff`, `eo-phy-6/msis-order`, `activity` (its `airDensity`, `msisInput` and `propagate` calls), `power` (`AU` from `ephemeris-series.ts`), and `i18n-worker-path`, whose list of known dynamic imports names `activity.ts`'s data import by its path (`:65`) and takes the new path. A test of group (b) that then fails goes to Task 4's table with its numbers; it is not changed further.
   - *(c) Tests of functions the core replaces.* `acceleration`, `gravityAcceleration`, `thirdBody`, `inShadow`, `J3_EARTH`, `J4_EARTH`, `P_SUN`, `MU_SUN` and `MU_MOON` of `forces.ts`, and `geodetic` of `density.ts`, are used by no file of `src/` outside the old folder (grep on the base commit) and are not kept. The tests that use them, and what Task 3 proposes for each, which the owner signs in Task 4's table before anything is removed: `astro-gravity.test.ts` compares the base's zonal field with `gravityAcceleration` as an outside reference, so that function and the two literals are copied unchanged into `tests/fixtures/astro/legacy-zonal.ts` and the test imports them from there (assertion unchanged); `propagator.test.ts`'s cases of `gravityAcceleration` against a potential, `inShadow` and `acceleration` with drag are retired, each with the Task 1 case that now covers it named (rows B to D, the shadow case, rows G); `eo-phy-6/propagator.test.ts`'s hex record of `acceleration` and its count of `acceleration` calls through `vi.mock` are retired, the count rewritten on the core's `steps`; `eclipse.test.ts:180-228` keeps its `inSunlight` half and retires its `inShadow` half; `power.test.ts` takes `P_SUN`'s place from `DEFAULT_CONSTANTS.radiationPressure` (its lines 51-56 are already a re-record); `activity.test.ts`'s `geodetic` loop takes the base's `geodeticFromEcef`; `vostok-descent.test.ts:63` (the density's `geodetic` is the flight's) is retired, since the new density uses the base's geodesy.
   - **The boundary guard** of `tests/propagator.test.ts:229` ("imports the propagator from nothing that flies the ascent or judges the orbit") finds the propagator's own files by the string `/propagator/`; Task 3 changes it to `/astro/propagate/`, so that it keeps guarding, and lists the change in Task 4's table.
3. **The ballistic fit (M17):** `tests/ballistic.test.ts` passes unchanged (Table 9), and the fit's coefficient on the two Starshine sets stays within 1e-4 relative of today's (measured 1e-5 per cent, that is 1e-7 relative, `wo-lifetimes/tables.txt`, Table 3).
4. The **Orbit section's heights and latitudes** of inv. §6 come from the base's geodesy, and their labels say WGS-84 in the three languages ("4.ก" of the chat's numbering; `docs/DECISIONS.md`, "Decided 2026-11-29"). Before changing them, the task lists the tests that pin those readouts. The orchestrating session sends the owner the exact text in English, Russian and Thai, with the Thai explained, before the pull request merges.
5. **The change map** (`scripts/verification/change-map.json`, read by `scripts/verification/select-checks.mjs`): the `orbit` rule names the files of §2, item 11; and, as the spec's "Rules after a switch" requires of W-O (spec §5.3), `src/astro/propagate/**` and every `src/astro/base/**` file it imports select the `orbit` rule's unit files and its three heavy files, in the same diff. The `astro` rule's text ("not yet called by the app") is changed to say what it now is.

### Task 4: the re-baseline (orchestrating session, then the owner)

Appendix A of the spec, in order: the pre-registration of Task 1 committed before any run; the before and after evidence set on one commit; the held-out run made once (the twenty lifetime cases are the held-out set; the PF-16 rows were known when the method was chosen and are not held out); the misses pinned by name; the heavy and fleet run of the head against the base commit's, every flight fingerprint and the Apollo run identical; then **the re-record table** for the owner's signature (§6, question 5): the entries Table 9 of `wo-lifetimes/tables.txt` marks to re-record or rewrite (`tests/recheck.test.ts` with `tests/fixtures/recheck/expected.json`; `tests/eo-phy-6/ref/propagator.json` and `ref/msis.json`; `tests/integrator-convergence.test.ts`, "Dormand–Prince answers to its tolerance" (en dash); `tests/activity.test.ts`, "asks the model about the right place and time"; `tests/power.test.ts:51-56` and `tests/satellite-attitude.test.ts:253-254`; `tests/eclipse.test.ts:230-243`), the two Cowell lifetime cases C01 and C02, Task 3's group (c) and the boundary guard, any test of Task 3's group (b) that failed, the `j3j4` label's new text, and whatever the runs add, each with the old value, the new value and the reason. Nothing merges before the owner signs.

### Calls made by the author, open to correction

- **The flight's hand-off is treated as TEME,** although its own description is the mean equator and equinox of date. The two differ by the nutation in longitude and the equation of the equinoxes, under 20 arcseconds; §2d measured at most 8e-4 % on a lifetime between TEME and true of date. The base has no mean-of-date matrix; adding one would be a change of `src/astro/base/frames.ts` with its own reference.
- **The held-out set is the twenty lifetime cases,** because the PF-16 rows chose the method.
- **Hourly position is asserted although PF-16 bounds the end of the span;** hourly velocity is not (§2e). The hourly position is the plan's own addition, met with a margin on every row (§2c, §2e).
- **The Moon's GM of the new propagator is DE441's (Apollo's literal), where today's propagator has 4.9048695e12 (`forces.ts:31`); the reference's is DE-440's,** 1.07e-8 from DE441's (§5, item 3); the comparison passes the reference's.
- **Cowell's tolerance is the module's own, 1e-13, for every caller,** where callers pass 1e-9 to today's fifth-order pair. The cost (§2c: about five times today's in Node) is measured in a browser worker in Task 2 and shown to the owner; no limit is set by this plan.
- **The Sun's GM** is the app's literal, the same in `forces.ts` and `lunar/ephemeris.ts` today; the constants case holds the new default equal to the latter.

### What could make this plan wrong

- The cost: a 30-day Cowell run goes from 0.76 s to 3.8 s in Node (§2c); in a browser worker it is not measured, and the lifetime window offers Cowell for years. If the worker's time is not acceptable, the plan comes back with a number before any re-record.
- The size: 29.3 kB of base modules alone (§5, item 7) against 60 kB; the real chunk is measured in Task 2's pull request, and a size over the target stops the switch for the owner (D-38).
- The shadow's formula: `orekit-ties.json` (`constants.radiation.shadowModel`) states Orekit's lighting ratio in words, from the source of `SolarRadiationPressure.java` and `OccultationEngine.java` at the tag 13.1.9; §2e's run agrees with Orekit's eclipse times to 0.08 s; the limb point on the Sun's side is inferred from that agreement, not read from the source.

## 8. What a reader with no context could not act on, and what was done

A middle-tier reader with no part in the track tried §7 as the reference author, then as each implementer, on 2026-11-29, against main at `0dc3a34d`. It found five blocking points and three lesser ones; each is answered in §7 above.

1. *The interface was too thin to write tests against* (no option fields; today's switches cannot say "degree 2 only" or "to degree 20"; no way to pass PF-16's exponential atmosphere; no unit for the times; nothing to call for the shadow, the default constants or the secular rates; two readings of "0.443 % within 1 %"). Task 1 now gives the interface in full, with `Field`, `Drag`, `Constants`, `DEFAULT_CONSTANTS`, `shadowEvents`, `secularRates`, and the constants case states what is compared with what.
2. *The callers' frame case could not be written before Task 3* (`gcrfToTeme` is a matrix, not a function; no conversion named; the bound untraced). The interface now has `temeToGcrfState` and `gcrfToTemeState`, and the bound is traced.
3. *The cited evidence was not on main* (`wo-eg/`, `offsets.mjs`, the last section of `W-O-integrator.md`). They land with this plan; Task 1 says so.
4. *The lifetime case named tables that are not in the report, and four of the twenty cases cannot take the rule* (M08 stays up, M17 is a fit, C01 and C02 are Cowell; the floor's unit unsaid). The case now names `wo-lifetimes/tables.txt`, gives M08 and M17 their own bounds, prints C01 and C02 for the re-record table, and takes the floor in per cent from Table 2.
5. *The Earth orientation was unclear* (a table or a value; 73 hourly values against a daily table; how a worker receives it). `eop` is a function; the test builds it from the ties' 73 values, the callers from the app's table, and a worker receives its part of the table in the request.
6. *Files without a home* (`activity.ts`, `density.ts`, `spacecraft.ts`, `ephemeris.ts`; who moves the types). Task 2, item 6, places each.
7. *The shadow's formula and figures* (the formula is in `orekit-ties.json`; the plan's figures are penumbra crossings and times). Both are now named.
8. *Open choices* (hourly position is the plan's own addition; rows F; a break's pass condition; the Sun's GM; the six re-records; DE-440 against DE441). Each is now stated: §7's calls, Task 1's table, Task 2's breaks, Task 4's list.

The reader confirmed as written: `keplerUniversal`, `EGM2008_20`, the Moon's GM literal of `lunar/ephemeris.ts` (exported), the generator's eclipse function and totals, every bound of rows A to D and the final bounds of E and G against PF-16's report, the 0.443 %, the hourly states of all six fixtures, the architecture rule, Task 4's order and the seats.

**A second reader, 2026-11-29,** tried the corrected §7, checking each answer above against the repository rather than trusting it, and found 24 points; §7 and §4 were rewritten for them. The blocking ones:

1. *The mean method had two interfaces that disagreed* (today's types and the new ones; tuple against `{ x, y, z }`; a number against `Jd2`; `Activity` and `Indices` outside `src/astro`). The module now has two named layers: the core in the base's types, and the front, today's `propagate` moved with four named differences; the activity's data and arithmetic move into `src/astro/propagate/activity.ts`.
2. *No rule turned a caller's request into the new options, and the cases were rebuilt from callers that Task 3 changes.* The lifetime fixture now stores each case's request and answer, made in a scratch copy outside the repository tree; the test hands the stored request to the front.
3. *The app's Cowell had no force mapping, field or tolerance.* The front maps `j2` and `j3j4` to a field; Cowell runs at 1e-13 for every caller, and its cost goes to the owner from Task 2.
4. *`tolerance` had no meaning.* It is defined in the interface.
5. *The interpolated environment was described only in an evidence script and had no case.* It is fixed in Task 1, with a case that compares it with the exact environment.
6. *The stop, the elements and three exported functions had no rule or home.* The stop is today's, datum included; `elementsOf`, `stateAt`, `dragRates` and `REENTRY_ALTITUDE` move with the front.
7. *§4 contradicted Table 9.* §4 is rewritten from Table 9.

The others, each answered in §7: the constants case's two readings (now a ratio within the same propagator); the secular rates' formula (written out); the ballistic fit (moved to Task 3); what `times` holds and how the shadow's totals are read (`initialLighting`; penumbra = shadow less umbra); what the edge case's pre-check measured (stated as such); the Kepler velocity bound (now traced: 3.4e-8 m/s at most); the coefficients' source (SciPy's file, which the measurement's coefficients equal exactly); the worker's table (the whole of it); Orekit's eclipse totals (read from PF-16's report, not re-run); the test files' names; the heavy and fleet commands; the en dash; the chat's numbering; who sends the wording and in which languages.

**A third reader, 2026-11-29,** tried the rewritten §7 and found 14 points, each now answered in §7: the module's file names; `dragRates` and `airDensity` given their new signatures (and `satellite-air.ts`, a caller of the density the earlier lists missed); the rotation rate of the mean method, which the lifetime bound was measured with; which of the two `eopAt` is meant and the table's `data` field; the re-entry stop split between the core and the front, with a case of its own; the shadow's formula and its edge functions written out; what a penumbra crossing counts; the step control, as the pre-check ran it; a lifetime-fixture recipe that runs as written, and the count of its cases; the Kepler velocity traced; every importer of today's propagator listed with what it changes; and the smaller points (`j3j4` without `j2`, the unit of the ballistic figure, the en dash, 18 rows for the interpolation, the mapping of `Spacecraft.area` and `srp`, the network for SciPy, the exponential atmosphere's formula).

**A fourth reader, 2026-11-29,** tried §7 against main at `db198923` as the reference author and as each implementer, and found 14 points, each now answered in §7. The blocking ones:

1. *Names of `forces.ts` and `density.ts` with no home.* About thirty test files import the old folder, and some use force and density functions that the core replaces and no app file outside the folder uses. Task 3, item 2 now sorts every test file into three groups: the import path only; the calls adapted with nothing asserted changed; tests of replaced functions, with a proposal for each that the owner signs in Task 4. The front keeps `ALL_FORCES`, and `density.ts` keeps `msisInput`, `heightKm` and `TOP_OF_ATMOSPHERE`.
2. *Who deletes what, and when.* Tasks 1 to 3 are on one branch with one pull request. Task 2 adds and deletes nothing; Task 3 moves the callers and tests and deletes the old folder.
3. *The base commit was not named.* It is the main commit the W-O branch starts from, written first in Task 1's report. "The second of four" is the spec's count of heavy and fleet runs.
4. *The lifetime fixture's layout and size.* Activities are stored once by name and cut to the days the cases use, and the driver checks that this changes nothing. Requests are stored without `tolerance`, under 2 MB.
5. *The boundary guard would silently stop guarding.* Task 3 re-points it to the new folder and lists the change.

The others: the change map file and the spec's widening (Task 3, item 5); the heights and the elements' GM (fixed choices); `j3j4` without `j2`, which the lifetime window allows (a `withoutJ2` field and a label change sent to the owner); the activity's day from a `Jd2`; the re-entry case's reference tool and one locating tolerance of 1e-7 s; the evidence's bundle entries, now committed as `wo-integrator/base-entry.ts.txt` and `app-entry.ts.txt`, bundled and loaded to check them; the step control's |r| and |v|, FSAL across an edge, the last step and `onProgress`; PF-16's levels as `Forces`; and the smaller points (`Vec3`, the sample at `untilDown`'s stop, the line of `gravity.ts`, the interpolation's nodes and leap seconds, the pressure of the constants case's level E run).

One slip in the evidence was found on the way and is left as it is: `wo-eg/lib.mjs` and `wo-integrator/lib.mjs` give the app's Earth radius as 6,371 km in a stop check (`R_EARTH_APP`). The app's `R_EARTH` is 6,378,137 m (`src/physics/constants.ts:9`). The check only throws, and no orbit there came within hundreds of kilometres of it, so no figure depends on it.
