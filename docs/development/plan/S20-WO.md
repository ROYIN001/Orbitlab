# S20 W-O — the Orbit side moves onto the new base. Draft work plan

> **Status, 2026-11-29: a draft, not ready to dispatch.** It holds what an inventory of today's code found, what that changes in the spec's row for W-O, the first measurement of today's propagator against the reference trajectories (§2a), what the callers pass (§2b) and which integrator meets the bounds at what cost (§2c), all three added on 2026-11-29, how far the lifetimes move (§2d, the same day), a proposed shape, the checks still to be made before any bound can be written, and the questions that will go to the owner. No bound is set here: W-O's bounds are those of PF-16's budget ([PF-16-trajectories.md](../reports/PF-16-trajectories.md)), and which of them a new propagator can meet at a cost the Orbit workers can bear is not established (§5). Nothing in this file is a decision until the owner has seen the questions of §6. The spec is [S20-physics-foundation.md](S20-physics-foundation.md) (§5.3, §6, §7, Appendix A); the inventory is [W-O-inventory.md](../reports/W-O-inventory.md), cited below as "inv." with its section.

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
5. **Not covered:** levels E to G (radiation pressure across a shadow edge, drag), the speed in a browser worker, the mean-element method, and the coefficients of the order-8 pair against a published copy (the seat typed them from memory and verified their 200 order conditions and the order shown on a Kepler orbit; W-O's package must take them from the source).

What it changes in this draft: the integrator question of §2a has a candidate answer with its cost; the interpolation of the time-only part becomes part of the proposed shape, to be held by its own bound; and the cost, about five times today's for the Cowell method, is a number the owner should see with the plan, because the lifetime window offers that method to users.

## 2e. Rows E and G, and the shadow (measured 2026-11-29)

Pre-checked by a large-tier seat with the base's force model plus radiation pressure, the Earth's shadow and drag, DOP853 at 1e-13 ([W-O-integrator.md](../reports/W-O-integrator.md), last section; `tests/fixtures/astro/evidence/wo-eg/`).

1. **Every usable row E and G is met** at the end of the span and in hourly position: factors 0.010 to 0.28.
2. **Hourly velocity is not met on `molniya`** (D and E, factor 1.36 to 1.38), from the base's Sun and Moon near perigee. PF-16 bounds the end of the span; W-O's tests hold the end in position and velocity, and hourly positions, not hourly velocity. §2c's "all 24 rows" is to be read the same way.
3. **The shadow is the reference's ellipsoid,** limb point on the Sun's side (agrees with Orekit's eclipse times to 0.08 s; a sphere is 160 s off on `station`).
4. **The shadow's edges are located and stepped on.** Without it `geostationary` E's integration error is 8.9 times its allowance and the low orbits' rows E change erratically with the tolerance; with it every row is inside its allowance and `station` E, marked not usable, comes to 5.5 mm.

## 2d. How far the lifetimes move (measured 2026-11-29)

Items 9 and 3 of §5, measured by a large-tier seat on twenty cases built with the callers' own request builders; the orchestrating session ran parts again (the same figures). The tables are in [W-O-lifetimes.md](../reports/W-O-lifetimes.md), the scripts in `tests/fixtures/astro/evidence/wo-lifetimes/`. Not included: the field to degree and order 20 and the new integrator of the Cowell method.

1. **Under the base's constants, frames, geodesy and rotation rate together, a mean-method lifetime moves by −1.8e-4 % to +6.8e-3 %**: at most 1,567 s on a 266-day lifetime. Almost all of it is the Earth-fixed position the density is evaluated at (UT1 − UTC and the pole). No lifetime the app shows would display it.
2. **The lifetime window's Cowell does not move; the eccentric re-entry's comes down 0.30 % sooner** (6.9 hours in 96 days), from the base's Sun and Moon, which are about 0.4° from today's series.
3. **Today's two methods disagree by far more:** on the same request the mean method lasts 11 % to 21 % longer on circular orbits, 23 % shorter on one stage, and on the eccentric stage stays up past 400 days where Cowell brings it down in 96. The switch leaves these gaps as they are, to 0.01 %.
4. **Pinned tests:** six to re-record or rewrite (the bitwise references, the re-check's bit-for-bit output, the radiation pressure's two pins, the eclipse angle, an integrator case, a density-position case); the lifetime tests with tolerances pass with every stored count unchanged; the heavy agencies test is not decided.
5. **A proposal for the mean method's bound** (the seat's judgement): each lifetime within 0.02 % of today's plus the case's noise floor; J2's secular rates to 1e-12 relative with the field's constants; mean against the package's Cowell within today's gap case by case.

What it changes in this draft: the lifetimes, the number the Orbit tools show most, barely move, so the re-record table for the mean method is short. The larger question is one W-O does not answer: the 11 % to 23 % between today's two methods, which a user who switches the lifetime window from one to the other already sees. That is a finding about today's app, for the owner (§6).

## 3. A proposed shape (the author's, open to correction)

- **Nothing the flight imports is edited.** `src/physics/constants.ts`, `orbital.ts`, `geodesy.ts`, `ephemeris-series.ts` and `lunar/` are left byte for byte. The must-not-move list is then held by construction as well as by the tests, and the identical-output evidence for the flight is the heavy and fleet run of the base commit against the run on the head.
- **What moves to `src/astro/propagate/`:** the integrator and the mean-element method, the force model (third body, radiation pressure, shadow, the mechanics of drag), the two atmosphere-model files as they are, and the density function rebuilt on the base's frames and geodesy. **What stays outside,** as thin callers: the activity loader (it reads `src/data` and a provider type) and the spacecraft table (it reads `src/types.ts`), each passing plain numbers in.
- **Frames and time at the boundary.** The propagator integrates in GCRF. Each caller says what frame its state is in and converts once on the way in and once on the way out; the Earth-orientation table is an argument, as in the base. Which frame each of today's callers actually holds is not established yet (§5, item 4).
- **Constants.** The Moon's GM becomes DE441's value, defined once in `src/astro`; Apollo's literal stays where it is and a guard test holds the two equal, bit for bit. The radiation pressure becomes 1361 W/m² over the speed of light (D-41). The Earth's GM and radius for the field are the model's own (PF-13).
- **Readouts.** The sites of inv. §6 that show a height or a latitude take it from the base's geodesy. This changes numbers a user reads (§6, question 4).
- **The change map.** The widened rule names the test files of §2, item 11.
- **Out of W-O:** the `e >= 1` fallback (§2, item 1); the Sun of passes, eclipses and Launch (§2, item 4); the thermosphere model (D-10, tier 3); every item of the list of constants to merge (M-PHYSICS-015) that sits in a file the flight imports.

## 4. What is expected to move, and what must not (for the pre-registration, not yet complete)

| Expected to move | Where it is pinned |
|---|---|
| every bitwise reference of the propagator | `tests/eo-phy-6/ref/propagator.json`, `ref/msis.json` if the density's inputs change |
| lifetimes, decay rates and re-entry predictions | `tests/propagator.test.ts`, `tests/activity.test.ts`, `tests/reentry.test.ts`, `tests/ballistic.test.ts`, `tests/d06-disposal.test.ts`; the exact counts of `tests/heavy/reentry-agencies.test.ts` (81, 85, 79 of 100) |
| the design entries of the lessons' re-check | `tests/fixtures/recheck/expected.json`, its `sat.*` entries only |
| the radiation pressure and its ties | `tests/power.test.ts:51-56`, `tests/satellite-attitude.test.ts:253-254` |
| the propagator's Sun against the Orbit tools' Sun | `tests/eclipse.test.ts:180-243`, the cases that read the propagator |
| heights and latitudes shown in Orbit | the sites of inv. §6; which tests pin them is not established |

| Must not move | Where it is pinned |
|---|---|
| every flight fingerprint | `tests/d01-fleet-fingerprint.test.ts`, `tests/heavy/sixdof-fingerprint.test.ts`, the flexible goldens |
| the Apollo run | `tests/eo-phy-6/apollo11.test.ts` and the other files of inv. §9.1 |
| passes | `tests/passes.test.ts` |
| eclipses of the Orbit tools | `tests/eclipse.test.ts`, the cases that do not read the propagator |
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
