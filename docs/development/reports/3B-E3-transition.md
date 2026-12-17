# 3B, E-3: the transition matrix of a flown arc, held to two references

The work package is Task 1 of [S20-3B-OE7.md](../plan/S20-3B-OE7.md) §6, the first engine of OE-7 (and of OE-8). It adds `src/astro/tools/transition.ts`, which nothing calls. This report covers the seats, the review round, the gate and the hand-off.

## สรุปสำหรับเจ้าของ

- **สิ่งที่ได้:** ตัวคำนวณ "เมทริกซ์ส่งผ่านสถานะ" ซึ่งบอกว่าความคลาดเคลื่อนเล็กน้อยของตำแหน่งและความเร็วตอนต้น กลายเป็นเท่าไรเมื่อวัตถุโคจรไปตามเวลา เป็นฐานของ OE-7 (ความไม่แน่นอนของวงโคจร) และ OE-8 (การหาวงโคจรจากข้อมูลการวัด)
- **ยังไม่มีอะไรในแอปเปลี่ยน:** เป็นไฟล์ใหม่ที่ยังไม่มีส่วนใดเรียกใช้ ขนาดของเว็บและค่าตรวจสอบ D-64 เท่ากับของ main
- **ความแม่น:** ตรงกับคำตอบแม่นตรงของวงโคจรสองวัตถุถึง 2 ในพันล้าน และตรงกับ Orekit ถึง 2 ในพันล้านเมื่อมีแต่แรงโน้มถ่วงของโลก 8 ในร้อยล้านเมื่อมีดวงอาทิตย์กับดวงจันทร์บนวงโคจรรี ทุกแถวอยู่ในขอบเขตที่ตั้งไว้ก่อนเขียนโค้ด
- **วิธีทำงาน:** สามบทบาทแยกกัน ผู้เขียนค่าอ้างอิงและเทสต์ไม่เคยเห็นโค้ด ผู้เขียนโค้ดไม่เคยเห็นตัวสร้างค่าอ้างอิง ผู้ตรวจลองทำให้โค้ดผิด 54 แบบ พบว่าเทสต์ชุดแรกจับไม่ได้ 20 แบบและโค้ดมีข้อบกพร่องเล็กหนึ่งจุด จึงเพิ่มเทสต์เป็น 40 กรณีและแก้โค้ดสองบรรทัด
- **การตรวจปิดงาน:** วงโคจร 8 แบบที่กันไว้ไม่ให้ผู้เขียนโค้ดเห็น เทียบทั้งคำตอบแม่นตรงและ Orekit อยู่ในขอบเขตทั้งหมด
- **ที่ยังไม่รองรับ:** วงโคจรที่มีแรงดันรังสีดวงอาทิตย์ผ่านเงาโลก เพราะเครื่องมืออ้างอิงเองไม่ตรงกับตัวเองเกิน 1 ในหมื่นตรงนั้น

The English text below says everything this summary says.

## Authorization

The owner gave OE-7, OE-8 and OE-9 to this project thread on 2026-12-16, verbatim "C ผมเข้าใจว่างานในเซสชั่นอื่นปิดหมดเรียบร้อยแล้ว" on a card whose option C was to take them over, and wrote that night, in the reference thread, "ถ้าผ่านหมดแล้วก็รวมได้เลย แล้วทำงานขั้นต่อไปตามแผนได้เลยครับ"; the merging rule is the card answer "รวมให้ทุก PR" of 22:17Z ([DECISIONS.md](../../DECISIONS.md), "Decided 2026-12-16, night", rows 1 and 8). The task's text with its acceptance set went to main in pull request #330 before this package's pull request was opened.

## What was built

- `src/astro/tools/transition.ts` (154 lines): `transitionMatrices`, `phaseDisplacement` and the types `Transition` and `TransitionOptions`, as the task's interface gives them. It imports `EGM2008_20` (its `gm` only), the types `State`, `V3` and `Jd2` of the base, and `propagateCowell` with `CowellOptions` of `../propagate/core`, as `burn.ts` does. No file of the app imports it (`grep -rn "tools/transition" src/` finds nothing).
- How it works: the arc itself, then for each of the six components of the start state four runs displaced by +d, −d, +d/2 and −d/2 (d from the phase rule: the radial step and the along-track speed that each move the phase by θ = 1e-3 rad by the arc's end, capped at 1e-4 of the radius and the speed); each column is (4 M_h − M_d) / 3 of the two central differences. 25 runs of the propagator, which is not changed.
- The seats. **Reference author:** the session that holds the reference environment (the project thread of [3B-reference-precheck](3B-reference-precheck.md)); it wrote the two generators, the two fixtures and the tests from the task's text and never saw the module. **Implementer:** an agent with no history, from the text and the test, with the generators and the evidence folders closed to it. **Reviewer:** another agent with no history, which wrote neither. **Gate:** this session.

## The acceptance rows, as the module measures

Measured by a throwaway script over the fixtures' cases with the test's own measure (form B); not committed. "Before code" is the task's column.

| Row | Bound | The module | Before code |
|---|---:|---:|---:|
| T1, exact, arcs to 6 h | 5e-9 | 9.05e-10 (`molniya`, 60 s) | 9.0e-10 |
| T2, exact, whole spans | 1e-8 | 1.99e-9 (`station`, 24 h) | 2.0e-9 |
| T3, reference tool, levels A to C | 1e-8 | 2.07e-9 (`station` B, 24 h) | 2.1e-9 |
| T4, level D, three near-circular orbits | 3e-8 | 4.74e-9 (`gps`, 72 h) | 4.7e-9 |
| T5, level D, `geostationary` | 1e-7 | 2.91e-8 (66 h) | 2.9e-8 |
| T6, level D, `transfer`; `molniya` | 3e-7; 2e-7 | 8.05e-8; 5.43e-8 (42 h, perigee, both) | 8.1e-8; 5.4e-8 |
| T7, level G, `station`; `transfer` | 1e-7; 5e-7 | 1.42e-8; 1.51e-7 | 1.4e-8; 1.5e-7 |
| T8, `dr` and `dv` against the stored ones | 1e-12 | 3.3e-16 | |
| T12, θ = 3e-4 | 1.5e-8 | 3.02e-9 | 3.0e-9 |
| T9, T10, T11, T13, T14 | pass or fail | pass | |

## The review round

The reviewer read the module against the text sentence by sentence and made 54 breaks, one at a time, against the 27 cases the reference author had first written (rows T1 to T13).

- **Caught (34):** every break of the arithmetic (one displacement, the half alone, wrong weights, forward differences, exchanged signs, transposed, blocks exchanged, columns reversed), of the rule (dv as dr, the span as the first instant, the caps, GM, the factor 3, the default θ, θ ignored), the identity branch, the progress count, the callbacks passed on, the catch, and three of the option guards.
- **Not caught (20):** the guards of `o.times` and of `epoch` (masked by the propagator's own throw, the catch, and a fixture `eop` that throws on a non-finite epoch); an option of the caller not passed on (`tolerance`, `environment`, `refinePosition`, `constants`, `recordShadow: false`); runs flown at 2, 0.5 or 1.3 times the displacement returned; a catch that covers the arc only; the three paths the first text left to reading (a short run, a non-finite entry, `states`); the fraction inside a run; a running run not ended after false; `o.thrust: null`.
- **One defect of the module,** found by probing: a span of −0 gave −∞ for both displacements.
- **From the implementer's own report:** at magnitudes no orbit has, the rule gave NaN or 0.

The rulings are in the task's text ("The review round"). The reference author added row T14 (the runs themselves, through a spy that wraps the propagator) and T10's additions: 40 cases in two test files, and twelve further breaks each failing the case meant for it, by a stand-in of its own. Against the module as it stood, 38 of the 40 passed; the two that failed were the two defects named. **The fix round** changed two lines of `phaseDisplacement` and its comment. `o.thrust: null` stays refused, as the text's `!== undefined` reads, and a θ so small that the displacement vanishes is left to the module's comment.

## The gate

The orchestrating session's own set, kept from the seats: `tests/fixtures/astro/evidence/oe7-e3-gate/` (its README has the commands).

- **Eight seeded start states** from a sampler that is not the fixture's (three low orbits, one medium, one high, three eccentric with e from 0.62 to 0.68), flown at `station`'s epoch with its spacecraft.
- **Against the exact linearization, level A** (mpmath, 60 digits): the whole spans within 3.0e-9 (bound 1e-8), and arcs of 45, 900, 3,000 and 12,000 s within 2.5e-10 (bound 5e-9).
- **Against the reference tool** (26 cases, 181 matrices, made in the reference environment on these states and not shown to a seat): levels A and C within 3.0e-9 (1e-8); level D on the low orbits 2.2e-9, on the medium one 1.8e-8 (3e-8), on the high one 2.5e-8 (1e-7), on the eccentric ones 1.9e-8 (3e-7); level G 2.4e-9 (1e-7).
- **θ = 1e-3 against θ = 3e-4,** the eight states and PF-16's six orbits on every level flown: 1.0e-8 or less (held at 3e-8).
- **Across the fix round:** all 28,008 numbers of the gate's 132 cases, and their `dr`, `dv` and counts of states, are the same bit for bit before and after the fix.

## Runs

- `npx vitest run tests/astro-tools-transition.test.ts tests/astro-tools-transition-runs.test.ts`: 2 files, 40 of 40, 15 s.
- `npm run -s typecheck`: clean.
- The unit files `scripts/verification/select-checks.mjs` lists for these paths: 64 files, 592 of 592, 473 s.
- `npx vite build && node scripts/bundle-budget.mjs`: `bundle budget: ok`. Against a build of main's source on the same machine, the raw and the gzip size of every group are equal; the brotli column differs by 0.1 to 0.2 kB in five rows (the app chunk, `structure`, and three sums), and the precache manifest's hash differs, because a build embeds its commit's short SHA.
- `node scripts/verification/d64-hash.mjs`: `e9b66f1b4668230990a39fd1e01d20d4c6509a7457aaa9d2a9acd7a51a85f927` on this branch and on main `302dfb08` (as on `50c1b416`, where the runs above were made).
- The time of the 25 runs in Node on this machine, whole span asked every 6 h: `station` 1.13 s at level D and 0.07 s at level A; `transfer` 0.62 s and 0.06 s.
- No heavy, fleet or browser run was made here; the pull request's CI runs the browser journeys its plan selects.

## What this does not settle

- On `transfer` and `molniya` with the Sun and the Moon on, differences stop at 5e-8 to 8e-8 of the reference where the Phase 3 pre-check's variational prototype was 5 and 11 times nearer; the cause was not isolated. The bounds are what was measured with room.
- Levels E and F (radiation pressure through the shadow) are held by no test: the reference does not agree with itself beyond 1e-4 there.
- A browser's time for 25 runs was not measured; it belongs to the panel's prototype.
- The sensitivities to the drag and radiation coefficients are OE-8's.
- One session orchestrated, one machine, one night. The two references are independent of the module and of each other (they agree at level A to 1.7e-12 in form B, by the reference author's check); the gate's states were chosen by the session that also wrote the task.
