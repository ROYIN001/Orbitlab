# 3B · What Phase 3 left in OE-7 and OE-8

The package is [S20-3B-followup](../plan/S20-3B-followup.md), in [PR #362](https://github.com/ROYIN001/Orbitlab/pull/362) together with [the gate report](S20-gate-phase-3.md) it comes from. One pull request because this session may push one branch only.

## สรุปสำหรับเจ้าของ

- **OE-8 หาแรงต้านจากข้อมูลได้แล้ว** เป็นช่องเลือกที่ปิดไว้ก่อน เมื่อเปิด จะได้ค่า C_D·A/m พร้อมความไม่แน่นอน ถ้าข้อมูลบอกไม่ได้ เครื่องมือจะพูดตรง ๆ และไม่ส่งคำตอบนั้นต่อ
- **OE-7 เริ่มจากผลของ OE-8 ได้แล้ว** และถ้าหาแรงต้านมาด้วย กราฟจะรวมความไม่แน่นอนของแรงต้านให้
- **OE-7 เริ่มจากข้อความเตือนการเข้าใกล้ (CDM) ได้แล้ว** เมื่อข้อความที่เปิดไว้ใน Sky เป็นของวัตถุที่เลือก และมีความไม่แน่นอนของความเร็วครบ
- **ความแม่น:** อัตราที่วงโคจรเปลี่ยนตามแรงต้านตรงกับการคำนวณอิสระใน Python ภายใน 1 ในแสน ความไม่แน่นอนที่พาไปตรงกับการบินจำลอง 2,000 ครั้งภายใน 6 %
- **สิ่งที่ควรรู้:** ที่ความสูงของสถานีอวกาศ ข้อมูลครึ่งวันจากสถานีเดียวยังบอกแรงต้านไม่ได้ ต้องใช้ข้อมูลยาวขึ้นหรือวงโคจรต่ำกว่า ทุกการทดสอบใช้ข้อมูลที่สร้างขึ้น ยังไม่มีข้อมูลติดตามจริง

The English text below says everything this summary says.

## What was built

- `src/astro/tools/drag.ts`: `dragSensitivity`, the derivative of a flown state with respect to b = C_D A / m, and `carryWithDrag`, the covariance of a state fitted together with b.
- `src/astro/tools/determine.ts`: b as a seventh unknown, only when asked.
- `src/orbit/oe-determine.ts`, `oe-uncertainty.ts`, `oe-tools-job.ts`: the option, what OE-7 can start from, the two new starts and the reply's check.
- `src/orbit/cdm.ts`: the velocity rows of a message, and `messageStart`, which says why a message cannot be started from.
- `src/ui/orbit/oe8/`, `oe7/`, and `answer.ts`, which keeps each object's last usable answer while the page is open.

## The acceptance rows

| Row | Result |
|---|---|
| G1 | three orbits, five instants each, inside 1e-5. The reference's own accuracy is 1.3e-8 or better |
| G2 | positions, and angles with range from two sites, inside the bounds |
| G3 | inside 0.75 to 1.25, over 60 draws of six hours |
| G4 | a misfit without the option, an answer with it, in the engine; and in the job at five times the drag assumed |
| G5 | every existing test of the engines and the jobs passes unchanged. One assertion changed: the unit test and the journey of OE-7 held that two sources read "Not available yet", which is what this package ends |
| G6 | b not resolved, nothing throws |
| F1 to F3 | as written |
| M1 to M3 | as written |
| P1 | a journey of its own, `oe7-sources`, in the three languages and widths, instead of longer versions of the two there were |

**Found on the way.** The station's drag, seen from one site for 13 hours, came out as 0.013 ± 0.019 m²/kg where 0.044 was flown: true to its sigma, and no answer about drag. The page says so and does not hand it on. It is a case of the test. The first form of `carryWithDrag` was not symmetric to the last bit, and OE-7 refused it; a test now holds the symmetry.
