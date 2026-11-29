# S20 W-O — the Orbit side moves onto the new base. Draft work plan

> **Status, 2026-11-28: a draft, not ready to dispatch.** It holds what an inventory of today's code found, what that changes in the spec's row for W-O, a proposed shape, the checks still to be made before any bound can be written, and the questions that will go to the owner. No bound is set here: the reference trajectories (PF-16) do not exist yet, and W-O's bounds are theirs. Nothing in this file is a decision until the owner has seen the questions of §6. The spec is [S20-physics-foundation.md](S20-physics-foundation.md) (§5.3, §6, §7, Appendix A); the inventory is [W-O-inventory.md](../reports/W-O-inventory.md), cited below as "inv." with its section.

## สรุปสำหรับเจ้าของ

- **นี่คือร่าง ยังไม่ใช่แผนที่สั่งงานได้** W-O คือการย้ายตัวคำนวณวงโคจรระยะยาว (propagator) ของฝั่ง Orbit ไปใช้ฐานฟิสิกส์ใหม่ เป็นการสลับครั้งแรกที่ตัวเลขบนเว็บจะเปลี่ยน จึงต้องมีตารางก่อนและหลังให้เจ้าของเซ็น
- **สำรวจโค้ดวันนี้แล้ว (อ่านอย่างเดียว) พบสี่เรื่องที่แผนเดิมไม่ได้เขียนไว้:**
  1. ตัวคำนวณ Kepler สำรองสำหรับวงโคจรเปิด (e ≥ 1) ที่แผนให้เปลี่ยนใน W-O ไม่มีโค้ดฝั่ง Orbit เรียกใช้เลย ผู้เรียกทุกตัวอยู่ฝั่งการบิน การแก้จึงเป็นงานของ W-L ไม่ใช่ W-O
  2. ไฟล์ดวงอาทิตย์และดวงจันทร์ของ propagator ถูกโค้ด Apollo ฝั่งการบินเรียกใช้ด้วย (เป็นทางสำรองนอกช่วงปี 1969) W-O จึงต้องไม่แก้ไฟล์นั้น แค่เลิกใช้
  3. ค่า GM ของดวงจันทร์มีสองค่า ค่าของ Apollo ขยับไม่ได้แม้บิตเดียว ถ้าจะเหลือค่าเดียวต้องเป็นค่าของ Apollo
  4. ไฟล์คำตอบของบทเรียน (`tests/fixtures/recheck/expected.json`) เก็บทั้งผลการบินและผลฝั่ง Orbit ไว้ด้วยกัน ส่วนของ Orbit จะขยับ ส่วนของการบินต้องไม่ขยับ
- **สิ่งที่จะกลับมาถามเจ้าของเมื่อแผนพร้อม (§6):** ย้ายงาน Kepler สำรองไป W-L, ใช้ GM ดวงจันทร์ค่าเดียว, ยอมรับว่าเครื่องมือ passes และ eclipses ยังใช้สูตรดวงอาทิตย์เดิมจนถึง W-L, และตัวเลขความสูงกับละติจูดบนหน้า Orbit ที่จะเปลี่ยนเมื่อวัดจากทรงรี
- **ยังทำต่อไม่ได้จนกว่า** PF-16 (วิถีอ้างอิงจาก Orekit) จะ merge เพราะขอบเขตของ W-O ตั้งจากวิถีเหล่านั้น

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
2. **Today's propagator against PF-16's trajectories,** level by level: the "before" column, and the first measurement of the propagator at state level (the spec's class C, "never checked at state level").
3. **The offset from D-41 and from the Moon's GM,** computed, since PF-16's reference uses its own radiation pressure and GM (S20-wave2, Task 4, "Assumed of the propagator").
4. **The frame of each caller's state,** read from the code of each of the callers of inv. §2.1, and what each shows the user afterwards.
5. **Whether the lesson packs and `flights.json` store any Orbit answer as a recorded number** (inv., "Not established").
6. **The full text of M-PHYSICS-020,** which the registry cuts short at "MU_MOON = "; its home, the draft S14, is not on main.
7. **The size** the base's modules add to the chunks the Orbit workers load, against the spec's target of 60 kB, measured on a scratch build.
8. **Every bound pre-checked with reference tools only, and a reader with no context trying the plan,** as for each plan before it (HANDOVER-S20 §5, rules 1 and 6).

## 6. Questions that will go to the owner with the finished plan

None is asked yet; each will come with numbers. The author's recommendation is given so that the direction of the draft is plain.

1. **The `e >= 1` fallback moves from W-O to W-L** (recommended), because every caller is in the flight. PF-15's module is ready for it either way.
2. **One value for the Moon's GM: DE441's, the one Apollo flies with** (recommended). The other choice would re-record the Apollo run, which the row forbids in W-O.
3. **After W-O the Orbit tools' passes and eclipses still use today's Sun formula,** and the propagator uses the base's. "One series used everywhere" is then complete at W-L, where the flight's side of those functions can move. The alternative, moving them in W-O, touches functions the flight reads.
4. **Heights and latitudes in the Orbit section change when they are measured on the ellipsoid:** a height by up to about 21 km near the poles against the equatorial sphere used today. Whether the labels say what the height is measured from is a matter of wording, which is the owner's.
5. **The re-record table** itself, when the runs exist.
