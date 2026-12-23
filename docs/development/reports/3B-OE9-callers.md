# 3B, OE-9 step 2: one model answers and draws

The work package is step 2 of [S20-3B-OE9.md](../plan/S20-3B-OE9.md) §9: every caller of the sun-synchronous and repeat-track answers, and the motion Orbit draws, on one closed model (J2 to the second order, the other even zonals to J20).

## สรุปสำหรับเจ้าของ

- **สิ่งที่ได้:** เครื่องมือวงโคจร sun-synchronous วงโคจรซ้ำรอย ภาพที่วาดใน Orbit ดาวเทียมใน Build และเป้าหมาย sun-synchronous ของ Launch ใช้สูตรเดียวกันทั้งหมด
- **ความแม่น:** รอยทางของวงโคจรแบบ Landsat คลาดจากจุดเดิม 0.20 km ต่อรอบ 16 วัน จากเดิม 4.15 km รอบ 26 และ 30 วันคลาดราว 0.7 km จากเดิมเกือบ 8 km ที่ความเอียงอื่นซึ่งลองเพิ่มคลาดไม่เกิน 0.5 km จากเดิมมากสุด 16 km มีรอบหนึ่งที่แย่ลงเล็กน้อย คือ 15 รอบใน 1 วันที่ 51.6° จาก 0.05 เป็น 0.12 km
- **ค่าที่ขยับ:** อยู่ในตารางก่อนและหลังที่คุณอนุมัติเมื่อ 22 ธันวาคม ความเอียง sun-synchronous เพิ่มราว 0.02° เที่ยวบิน sun-synchronous 21 ลำจบด้วยผลเดิมทุกลำ
- **สิ่งที่ผู้ตรวจพบ:** สูตรฉบับแรกทำให้เส้นทางนัดพบที่มีจุดใกล้โลกอยู่ใต้ดินเพี้ยน จึงแก้ขีดจำกัดของพจน์สูง และพบว่าการอ่านมุมโหนดใกล้ศูนย์หยาบเกินไปจนวงโคจรผ่านขั้วโลกหาเส้นทางนัดพบไม่ได้ 33 ช่อง แก้แล้วเหลือหายทั้งหมด 23 จาก 23,705 ช่อง และได้เพิ่ม 70 ช่อง
- **สิ่งที่ยังเปิดอยู่:** วงโคจรที่เกือบกลมมาก (e ราว 1e-9) และไม่อยู่ในระนาบศูนย์สูตร ยังถูกวางผิดที่ได้หลายเมตรถึงราว 100 เมตร เหมือนก่อนหน้านี้

The English text below says everything this summary says.

## Authorization

The owner answered on 2026-12-21 that every caller switches now and that the drawn motion moves too ([DECISIONS](../../DECISIONS.md), "Decided 2026-12-21"). The plan merged as #346 and #347. On 2026-12-22 the owner approved the before-and-after table, the wording and one heavy and fleet run ("Decided 2026-12-22").

## What was built

- `src/astro/tools/drift.ts`: `driftRates` and `sunSyncByDrift`; `src/astro/base/sun-rate.ts`: the Sun's and the equinox's rates, shared with `sunsync.ts`.
- `src/orbit/kepler.ts`: `secularRates`, `sunSynchronousInclination` and `repeatOrbit` on it; `orbitFromState` puts the body where it is on an equatorial orbit, and reads a node near the x axis by its arctangent.
- `src/physics/mission.ts`: the `'sso'` target. `sunSyncInclination` of `src/physics/orbital.ts` is gone; the worksheets and the lesson that teach the first-order formula keep it.
- The text of the switch, the repeat tool, the hand-off from the sky and the rendezvous grid, in three languages.
- `src/astro/tools/sunsync.ts`, the engine of step 1 with its Cowell finish, stays as the reference the tests hold the closed answer to. The app does not call it.

## The seats

- **The fresh reader** (before any code): ten findings, settled in #347.
- **The reference author** (another thread of the project, from §9's text alone, never opening the module): R1's rates at 40 digits without the closed formulas (the field's own potential by quadrature, Brouwer's function by derivatives), which Orekit 13.1.9's Brouwer-Lyddane propagator cut to J2 and J4 confirms to 7.4e-16 n; R10's record on main's code; the four secular rows of `oe4-reference` solved again; and the failing tests, checked on a stand-in of its own (110 of 110) and with 40 deliberate breaks, of which 33 are caught and 7 change no answer. It sent back R7's step (1 mm to 1 µm: the zonals' slope, not a jump) and named R5's epoch.
- **The implementer** (an agent, from §9): R1 4.4e-16 n against its own coding, R3 5.1e-14°, R4 1.9 m and 16.6 m, R5 7.4 m, R9 1.1e-7 m, no cycle lost in R12, 0.17 µs a call. It found that a retrograde equatorial circle came back mirrored, as on main; fixed.
- **The reviewer** (an agent): six findings. (1) The higher terms stopped where the parabola's parameter meets the ground; for a transfer of high e with its perigee underground they then grew one to two orders above J2's own rates, and the J2-on rendezvous grids lost 252 of 23,705 cells. They now stop where the perigee does; no orbit with its perigee above ground changes by a bit. (2) The range over which the inclination moves by 0.023° to 0.024° is 400 to 2,000 km; the documents now give the rest. (3) Three figures of VALIDATION brought up to date. (4) The defect of nearly circular inclined orbits is recorded as open. (5) A height that is not a number gives no inclination, not 180°. (6) Two lines of the documents that no longer named the code.
- **The rest of finding 1, looked into here:** 33 cells of the polar preset were still lost, among them transfers of 500 to 900 m/s that fly. With the precession the preset's node leaves 0 by 1e-8 rad, where an arccosine holds it to 1.5e-8, up to 0.1 m of the body's place, and a transfer corrected to 0.01 m cannot close. After the fix of the node 23 cells of 23,705 are lost in all presets and 70 gained.

## The acceptance set

`tests/astro-tools-drift.test.ts`, `tests/oe9.test.ts` and `tests/oe4-reference.test.ts`, 110 cases, pass on the built code as they came, with no bound changed.

**Recorded again**: two fleet fingerprints (`vegac/sso/50`, `pslvxl/sso/50`), the polar node (now the precession), one figure of a lesson pack and the two packs' files, the hashes of the 99 J2-off plans and 11 searches, the three design records of the recheck (every verdict the same), and the text snapshot (four keys: `pg.j2`, `pg.j2.note`, `pg.rep.lead`, `sky.toPlayground.note`). These follow from the table the owner approved.

One group is **not in that table** and was put to the owner before the merge: the cheapest transfer of four example rendezvous with J2 on, 229.465 to 229.191, 270.188 to 270.164, 229.891 to 229.867 and 426.789 to 426.787 m/s, and with the last of them the propellant left after the finite-burn example, 514.850 to 514.852 kg (`tests/oe4.test.ts`, the journey `oe4-burns`).

## The gate

[`tests/fixtures/astro/evidence/oe9-step2-gate/`](../../../tests/fixtures/astro/evidence/oe9-step2-gate/): 16 cycles in no row, three epochs. Sun-synchronous cycles up to 16 days miss by 0.17 km at most; cycles at a given inclination by 0.50 km at most (47 in 3 at 140°, main 5.5 km). That is more than the 0.25 km R6 asks of the cycles it names, and the documents say so. The 21 vehicles' sun-synchronous flights end as on main.

## The hand-off runs

- Typecheck, build and the node verification pass. The Russian text goes from 599.99 to 600.35 kB and the Thai from 766.62 to 767.02; their ceilings go up by 1 kB each.
- **Found here, not named among the pins of §9:** the change map did not send `drift.ts` and `sun-rate.ts` to the flight's checks, though the flight now reads them; the propellant of the journey `oe4-burns`; the two recheck replies hashed by `tests/browser/t1/wl-recheck.mjs`; and the review record's hashes of the two lesson packs (`src/lessons/review.ts`; its human reviews are all still pending). All four are mended or recorded again.
- The twelve web workers' replies hashed in Chromium on this build and on main's: the altitude search, the requirement trades and the recheck differ, all three through the sun-synchronous inclination; the other nine are equal.
- D-64: `3fa876fd…` on main, `036d47f8…` here.
- Flown here before the heavy run, all passing: the two sun-synchronous missions of the six-DOF fleet's `dedicated.test.ts` (4 cases) and the Falcon 9 webcasts in six-DOF, one of them sun-synchronous (6 cases).
