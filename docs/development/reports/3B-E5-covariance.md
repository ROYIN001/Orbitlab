# 3B, E-5: a covariance carried along an arc, held to three references

The work package is Task 2 of [S20-3B-OE7.md](../plan/S20-3B-OE7.md) §7, the second engine of OE-7. It adds `src/astro/tools/covariance.ts`, which nothing calls. This report covers the seats, the review round, the gate and the hand-off.

## สรุปสำหรับเจ้าของ

- **สิ่งที่ได้:** ตัวคำนวณสองตัว ตัวแรกพา "กลุ่มความไม่แน่นอน" ของตำแหน่งและความเร็ว (ความแปรปรวนร่วม 6 × 6) จากเวลาเริ่มไปยังเวลาใดก็ได้บนวงโคจร แล้วบอกเป็นค่า σ ในแนวรัศมี แนวตามทางโคจร และแนวตั้งฉากระนาบ ตัวที่สองบอกสิ่งที่วิธีเส้นตรงมองไม่เห็นเมื่อกลุ่มยืดยาวไปตามวงโคจรที่โค้ง
- **ยังไม่มีอะไรในแอปเปลี่ยน:** เป็นไฟล์ใหม่ที่ยังไม่มีส่วนใดเรียกใช้ ค่าตรวจสอบ D-64 เท่ากับของ main
- **ความแม่น:** ตรงกับการคำนวณ 50 หลักถึง 1.4 ในสิบล้านล้าน และตรงกับ Orekit ถึง 6.5 ในหมื่นล้าน (ส่วนต่างเป็นของ Orekit เอง ซึ่งคำนวณในลำดับที่เสียความละเอียดมากกว่า)
- **เรื่องที่ค้นพบ:** เมื่อกลุ่มยืดยาวตามวงโคจร ค่า σ แนวรัศมีแบบเส้นตรงเล็กเกินจริงได้ถึง 180 เท่าบนวงโคจรต่ำ ตัวคำนวณที่สองแก้ให้อยู่ภายใน 1.4 % ของตัวอย่างสุ่ม 400,000 จุด (4.9 % บนวงโคจรมอลนิยา) ตราบที่กลุ่มยาวไม่เกินหนึ่งในสิบของรัศมี
- **ข้อจำกัดที่วัดได้ในรอบตรวจ:** ตัวคำนวณที่สองใช้ได้กับกลุ่มที่การโคจรยืดออกเองจากค่าเริ่มต้นที่เล็ก ค่า "จุดกึ่งกลางเลื่อนเข้าหาโลก" เชื่อได้เมื่อกลุ่มมีอายุราวหนึ่งรอบขึ้นไป และถ้าค่าเริ่มต้นที่พิมพ์เข้ามายาวมากอยู่แล้ว (เช่น 350 กม. ตามทางโคจร) ทั้งสองตัวใช้ไม่ได้ เรื่องนี้จะเป็นคำถามตอนทำหน้าจอ
- **วิธีทำงาน:** สามบทบาทแยกกันเหมือนงานที่ 1 ผู้ตรวจลองทำให้โค้ดผิด 105 แบบ ไม่พบข้อผิดในโค้ด พบกฎสองข้อที่ยังไม่มีแบบทดสอบจับ จึงเพิ่มแถว U13
- **การตรวจปิดงาน:** 2,253 ผลลัพธ์จากกรณีที่เตรียมไว้ก่อนมีโค้ดและไม่อยู่ในชุดทดสอบ อยู่ในขอบเขตทั้งหมด

The English text below says everything this summary says.

## Authorization

The owner gave OE-7, OE-8 and OE-9 to this project thread on 2026-12-16, verbatim "C ผมเข้าใจว่างานในเซสชั่นอื่นปิดหมดเรียบร้อยแล้ว", and wrote that night "ถ้าผ่านหมดแล้วก็รวมได้เลย แล้วทำงานขั้นต่อไปตามแผนได้เลยครับ" and, on a card, "รวมให้ทุก PR" ([DECISIONS](../../DECISIONS.md), "Decided 2026-12-16, night"). Task 2 is the next step of the brief the owner's answer "รวมประวัติ TLE" set in motion.

## What was built

- `src/astro/tools/covariance.ts` (229 lines, of which the arithmetic is about 90): `carryCovariance`, `curveOf` and the types `Carried` and `Curved`, as the task's interface gives them. It imports `State` and `rswBasis` of the base and nothing else.
- `carryCovariance(p0, phi, to, from?)`: Ψ = J(`to`) Φ J(`from`)ᵀ first (J is two copies of the 3 × 3 matrix of the radial, along-track and cross-track axes: position and velocity turned alike, "axes held"), then Ψ P₀, then one triangle of the product with Ψᵀ copied to the other, so the result is symmetric bit for bit.
- `curveOf(covariance, at, gm)`: the task's second-order term δv τ − ½ a τ² (a sample far along the track is the nominal orbit at another time), from the linear covariance alone: three position sigmas, how far the mean sits toward the centre, and the cloud's angular size.
- The seats. **Reference author:** the session that holds the reference environment (Orekit 13.1.9); it wrote three generators, three fixtures and the test from the task's text and never saw the module. **Implementer:** an agent with no history, from the text and the failing test. **Reviewer:** another agent with no history, in a copy of the work tree. **Orchestrator:** this session, which wrote the text, the pre-check and the gate, and changed only comments of the module.

## The acceptance rows, as the module measures

The implementer's and the reference author's figures agree; "before code" is the task's column.

| Row | Bound | The module | Before code |
|---|---:|---:|---:|
| U1, 50 digits: sigma; block | 5e-12; 2e-14 | 1.42e-13 (`transfer` A, 151,200 s); 1.3e-15 | 1.7e-13; 2.8e-15 |
| U2, the reference tool's own covariance: sigma; block | 1e-8; 1e-12 | 6.5e-10 (`transfer` G, 151,200 s); 5.7e-15 | 6.5e-10; 4.8e-15 (the tool against 50 digits) |
| U4, `curveOf` against 50 digits | 1e-12 | 6.7e-16 | 1.4e-15 |
| U5, the identity | 1e-14 | 8.9e-16 | 8.3e-16 |
| U8, samples: radial and cross-track; on `molniya`; `inward`; `size` | 3 %; 7 %; 6 %; 1e-9 | 1.4 %; 4.9 %; 3.9 %; 4.4e-16 | 1.3 %; 4.8 %; 3.6 % |
| U9, samples: along-track | 3 % | 2.0 % | 1.8 % |
| U10, the pair with Task 1's module: position; rate; block | 1e-5; 1e-3; 1e-6 | 1.9e-6; 2.5e-5; 2.5e-7 (the reference author's stand-in) | 2.6e-6; 1.6e-4; 2.6e-7 |
| U12, no spread in some direction | 1e-6 | 2.6e-13, no NaN, no entry returned as 0 | none negative in 7,344 |
| U3, U6, U6b, U7, U11, U13 | pass or fail | pass | |

The sample figures differ a little from the pre-check's because the reference author's 400,000 samples are its own draws.

## The review round

The reviewer read the module against the text sentence by sentence, made 105 breaks one at a time against the 40 cases first written, and probed with inputs of its own (6,000 random positive-definite first covariances with five kinds of matrix; 7,604 results from exactly semi-definite ones; exact rational arithmetic as the reference).

- **No defect of the code.** Every break of the arithmetic, of a refusal that is not redundant, of the convention and of the handling of inputs is caught by a row.
- **A gap:** neither 1e-12 rounding rule was held by any case (the rule left out, its constant at 1e-9 or 1e-15, `<=` as `<`, the largest taken over all six, a small positive entry returned as 0: thirteen breaks passed). Row U13 was added to the text with nine hand-made cases that are exact in doubles on any order of the products, and the reference author coded them and ran them on its own module and on a second order: 50 cases in the file; 14 of its 16 breaks of the two rules are caught. The two that pass: whether the figures formed from the variance along the velocity before its root use it as computed or as 0 (the text now says this is not pinned; the difference is below 1e-12 of any figure), and the rule left off the three sums of `curveOf` while kept on the variance along the velocity (no exact case makes such a sum negative).
- **What `curveOf` may be given** (the implementer's observation, confirmed by the reviewer and measured at the gate). The closed form on a circle, `inward` = σ_T² / 2R, holds for a carried covariance, which has the relation between a sample's lead and its radial velocity; with along-track position variance alone the same formulas give −σ_T² / 2R, and a position block alone also loses the cross-track term. The text has a paragraph and the module's comment three sentences; the gate measured two limits (below).
- **Five sentences corrected** in the text and the comment: the sigma that the frame-first route loses most is the cross-track one (not the radial), by a factor of 130 to 6,200; "a part in a thousand" for the returned along-track sigma is for the sample cases; a state whose r × v overflows or underflows is without axes; a covariance of zeros gives zeros for a state of any orbit's magnitude, not at 1e-150 m; and a half whose three carried entries are all rounding has nothing for the rule to measure against, so a sigma can be NaN there (2,000 constructed rank-one cases gave 526; the rule is left as it is and the comment says so).
- **Equivalent, not defects:** the finite test of `phi` and of `gm` left out (the refusal after the arithmetic returns the same NaN result), cᵢ read from the upper-right block, −A for A, other orders of the same products.

The module's code did not change in the round; its comments did.

## The gate

The orchestrating session's own set: `tests/fixtures/astro/evidence/oe7-e5-gate/` (its README has the commands). Its cases and their expected values were made at 01:02Z, before the module existed.

- **543 carried covariances** on Task 1's 26 gate arcs (eight seeded states that are in no fixture, levels A, C, D and G) with three first covariances seeded here: sigmas within 1.2e-13 of 50 digits (bound 5e-12), block measure 8.8e-15 (2e-14). All symmetric, every sigma the root of its entry.
- **1,629 sets of `curveOf` figures** at two scales and two values of GM: 6.7e-16 (1e-12).
- **75 results without spread in some direction:** no NaN, 7.5e-15 of the largest sigma (1e-6).
- **Six sample cases** on three orbits that are not in the fixture (e = 0.1, e = 0.6, e = 0.001), a correlated first covariance, 400,000 samples: radial 0.6 %, cross-track 0.7 %, `inward` 1.1 %, along-track 0.5 %.
- **How old a cloud `curveOf` describes** (`young.py`): the sigmas hold from a quarter of a revolution on (within 1.4 % on a low and a geostationary orbit, within 3.6 % on e = 0.2, at 1.3 revolutions and a size of 0.1, which is outside U8's 3 %: the row's cases are 20 hours old or more); `inward` is 1.9 to 2.8 times the samples' at a quarter of a revolution, 11 to 30 % over at 0.6, within 3.3 % from 1.3 on.
- **A first covariance that is long already** (`typed.py`: 350 km along the track typed with small rates): outside both functions. After three revolutions the samples' along-track sigma is 2.2 times the carried one and their radial sigma 14 times `curveOf`'s.

## Runs

- `npx vitest run tests/astro-tools-covariance.test.ts`: 50 of 50, 9 s.
- `npx tsc --noEmit`: clean.
- The unit files `scripts/verification/select-checks.mjs` lists for these paths: 65 files, 642 of 642 (905 s on a machine that was also running browser journeys).
- `npx vite build && node scripts/bundle-budget.mjs`: `bundle budget: ok`. The module has no caller: `grep -rn "tools/covariance" src/` finds nothing, and `tests/architecture.test.ts` passes.
- `node scripts/verification/d64-hash.mjs`: `e9b66f1b4668230990a39fd1e01d20d4c6509a7457aaa9d2a9acd7a51a85f927` on this branch and on main `a33bae96`.
- The gate: `MODULE_REPO=<work tree> node run_gate.mjs`, 543 carried, 1,629 curve, 75 without spread, 6 sample cases, no failure of kind (`tests/fixtures/astro/evidence/oe7-e5-gate/raw/run_gate.txt`). The module's code is the same before and after the review round, which changed comments only.
- No heavy, fleet or browser run was made for this package; the pull request's CI runs the browser journeys its plan selects.

## What this does not settle

- What the tool does with a first covariance that has no velocity block (typed sigmas, a message's position block), from what age of the cloud it shows `inward`, and what it says of a first covariance that is long already: the wiring's and the prototype's, and where they show on screen, the owner's.
- `curveOf` is two-body curvature. With forces on, the reference pre-check found the same excess at levels A, B and D, but no row of this task holds `curveOf` against samples flown with forces.
- Past a size of 0.1 nothing holds the figures; the mean's offset along the track is not given at all.
- The rule for a rounding-negative entry does not cover a half of pure rounding (above).
- U10's figures are what Task 1's differences cost a covariance on five arcs; a covariance carried over many days with drag was not measured.
- One session orchestrated, one machine, one night. The three references are independent of the module; the gate's cases were chosen by the session that also wrote the text.
