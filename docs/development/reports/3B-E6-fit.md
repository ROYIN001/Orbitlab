# 3B, OE-8 Task 1: the weighted batch fit, as arithmetic, held to many digits

The work package is Task 1 of [S20-3B-OE8.md](../plan/S20-3B-OE8.md) §6, the first engine of OE-8 (E-6). It adds `src/astro/tools/fit.ts`, which nothing calls. This report covers the seats, the review round, the gate and the hand-off.

## สรุปสำหรับเจ้าของ

- **สิ่งที่ได้:** ตัวคำนวณที่ "ปรับค่าให้เข้ากับข้อมูลการวัด" ซึ่งเป็นหัวใจของ OE-8 ผู้เรียกส่งฟังก์ชันที่บอกว่าค่าที่คำนวณได้ต่างจากค่าที่วัดเท่าไร แล้วตัวคำนวณจะหาค่าที่ทำให้ความต่างรวมน้อยที่สุด พร้อมความไม่แน่นอนของคำตอบ (covariance) และคำบอกว่าหยุดเพราะอะไร ตัวนี้เป็นคณิตศาสตร์ล้วน ยังไม่รู้จักวงโคจร งานชิ้นถัดไปจะเขียนแบบจำลองการวัดมาต่อ
- **ยังไม่มีอะไรในแอปเปลี่ยน:** เป็นไฟล์ใหม่หนึ่งไฟล์ที่ยังไม่มีส่วนใดเรียกใช้ ค่าตรวจสอบ D-64 เท่ากับของ main
- **ความแม่น:** ค่าความไม่แน่นอนตรงกับการคำนวณ 80 หลักถึงระดับการปัดเศษของเครื่อง (ราว 4 ในร้อยล้านล้านล้านคูณค่า condition) วิธีที่ร่างแรกเสนอไว้ (normal equations) เสียความแม่นเป็นกำลังสองของค่านั้น จึงไม่ใช้
- **สิ่งที่การวัดก่อนเขียนโค้ดพบ:** เมื่อค่าที่วัดใหญ่กว่าความคลาดเคลื่อนของมันเป็นพันล้านเท่า เครื่องไม่สามารถยืนยันก้าวเล็ก ๆ จากผลรวมได้ ตัวคำนวณจึงเชื่อก้าวที่เล็กกว่าหนึ่งในพันของ σ โดยไม่ถามผลรวม และมีคำบอกเหตุหยุดแยกสำหรับกรณีนี้
- **วิธีทำงาน:** สี่บทบาทแยกกัน ผู้อ่านอิสระอ่านข้อกำหนดและเขียนตามตัวหนังสือก่อนมีโค้ด (13 ข้อ) ผู้เขียนค่าอ้างอิงเขียนชุดทดสอบโดยไม่เห็นโค้ด ผู้สร้างเขียนจากข้อกำหนดกับชุดทดสอบและผ่านตั้งแต่รอบแรก ผู้ตรวจซ้ำลองทำให้โค้ดผิด 192 แบบ
- **ผลการตรวจซ้ำ:** ไม่พบจุดที่โค้ดต่างจากข้อกำหนด พบหกเรื่องที่ข้อกำหนดกำหนดไว้แต่ชุดทดสอบยังจับไม่ได้ ผู้เขียนค่าอ้างอิงเพิ่มข้อทดสอบให้ครบแล้ว
- **การตรวจปิดงาน:** โจทย์ 81 ข้อที่เตรียมไว้ก่อนมีโค้ดและไม่อยู่ในชุดทดสอบ (เชิงเส้น 60 ข้อ สูตรปิด 9 ข้อ และโจทย์วงโคจร 12 ข้อ) อยู่ในขอบเขตทั้งหมด
- **สิ่งที่ยังไม่ได้ตัดสิน:** แบบจำลองการวัดทั้งสี่ชนิด ค่าเริ่มต้นของการปรับ และถ้อยคำที่เครื่องมือใช้บอกว่าข้อมูลไม่พอ เป็นงานชิ้นถัดไป หน้าจอและข้อความยังเป็นของคุณพร้อมต้นแบบ

The English text below says everything this summary says.

## Authorization

The owner gave OE-7, OE-8 and OE-9 to this project thread on 2026-12-16, verbatim "C ผมเข้าใจว่างานในเซสชั่นอื่นปิดหมดเรียบร้อยแล้ว", answered "เพิ่มระยะด้วย" to the question of which observations OE-8's first version takes, and wrote that night "ถ้าผ่านหมดแล้วก็รวมได้เลย แล้วทำงานขั้นต่อไปตามแผนได้เลยครับ" and, on a card, "รวมให้ทุก PR" ([DECISIONS](../../DECISIONS.md), "Decided 2026-12-16, night"). The fit is the engine every one of those observations needs.

## What was built

`src/astro/tools/fit.ts` (one file, no import): `fit(model, start, options?)`. The model returns the weighted residuals at a point and, when asked, the weighted partials of the computed values. At a point the partials are given unit columns and brought to a triangle by Householder reflections, the residuals with them; the triangle's singular values and vectors come from one-sided Jacobi rotations. The step, the covariance, the condition and the size of a step in formal sigmas are all formed from those; the normal matrix is never formed. The search has three kinds of step: a last small one that ends it `'converged'`; a Gauss–Newton step at or under 1e-3 sigma, taken without asking the cost, which ends `'floor'` when such steps stop shrinking; and a step that must lower the cost, damped by Marquardt's rule in whole powers of ten, which ends `'stalled'` past 1e12. The other ends are `'steps'`, `'stopped'`, `'model'`, `'few'` and `'input'`.

## The acceptance rows, as the module measures

The rows are §6's F1 to F21. The test (`tests/astro-tools-fit.test.ts`, 47 cases) holds every one; the figures here are the module's on the fixture, measured by the implementer, beside the pre-check's.

| Row | Bound | The module | The pre-check's device |
|---|---|---|---|
| F1, linear x | 5e-7 | 4.6e-9 | 3.4e-8 |
| F2 to F4, sigma, covariance, condition | 1e-13 + 1e-15 κ (twice that for the covariance) | 3.6e-17 κ, 7.3e-17 κ, 3.5e-17 κ | 3.3e-17 κ, 6.7e-17 κ, 3.3e-17 κ |
| F6, counts on the 48 linear problems | 2 or 3 steps | 2 steps, 4 calls, 2 with partials on every one | the same |
| F7 to F11, steps | 12; 90, 25, 35, 110; 45; 26; 30 | 6 and 3, 3, 4; 44, 11, 17, 54; 21; 13; 30 | the same |
| F12, Bard from (10, 10, 10) | `'stalled'` or `'steps'` | `'stalled'` at 26 | `'stalled'` at 25 |
| F13 (iv), (v) | `'floor'` or `'converged'`; not `'converged'` | `'floor'` at 5; `'stalled'` at 25 | `'floor'` at 5; `'stalled'` at 21 (its own draws) |
| F14, zero column; equal columns | `'stalled'` or `'steps'` | `'stalled'` at 20; `'steps'` at 30 | `'stalled'` at 23 and 21 |
| F16, nothing at the second call | x 2e-6, 16 steps | 3.4e-12 at 9 steps | 2.5e-7 at 9 steps |

Where two columns differ, rounding decides and the row says it may: step counts at `'stalled'`, and whether the last small step is taken.

## What the reference could and could not hold

One reference, in many digits (mpmath at 80), by the reference author's generator: 48 linear problems stored whole, the row problem's two changed forms, and 11 closed answers; 221 kB. Its self-checks stand at 6.1e-75 and 5.4e-31 for one more Gauss–Newton step, and its three costs of the literature at 7.3e-9, 6.0e-10 and 4.7e-11 from the printed figures. There is no second reference: the fit has no physics, and a reference tool's estimator would hold a model and not this arithmetic.

It cannot hold the exact factor of the rounding threshold at the threshold itself, the order of sums, which of row F12's two forms comes out, or the step counts where a search stalls: the text leaves those free or they hang on rounding. Two answers have no stored value because the search does not reach them: Powell's singular function (the condition rises with every step) and Meyer's problem (not solved in 300 steps by this rule for the damping, which three of the four other rules tried in the pre-check do solve in 59 to 143).

## The review round

- **Fresh reader, before any code.** Coded the search from §6 alone with a library's singular values and met the Measured column in every row it ran but one. Thirteen findings, all settled in the text before the reference author began: among them that the step of a zero column must be 0 exactly, that the damping is kept as a whole power of ten, that the many-digit search cannot halve its steps at 50 digits, and that the generator's self-check and three literature figures were worded wrongly.
- **Reference author.** Never saw the module or the pre-check's device. A stand-in of its own met every row; 124 breaks of it, 117 caught. One sentence sent back and corrected (a column of length 1e-170 is a zero column; the covariance doubles cannot hold belongs to lengths near 1e-160).
- **Implementer.** One file from the text, the fixture and the test; 42 of 42 at its first run, no case coded around.
- **Reviewer.** Read the module against the text, ran about 45 edge inputs, 400,000 scripted searches against its own coding of the search, 60,000 random fits and 248 hard matrices against 90 digits (worst 0.16 of the bounds of F2 to F4; at most 26 sweeps of the rotations against a cap of 60). 192 breaks: 165 caught, 13 free or equivalent, 14 that passed although the text pins them. **No departure of the code from the text.** The 14 are six cases, added by the reference author's third patch without sight of the module (five new cases and one extended, 47 in all; 134 breaks of its stand-in, 130 caught; §6, "The review round"). Two rulings: the sign of a zero is not held, and the threshold's case stays as the measure of how well a small singular value must be formed (to a part in 3 at 1e-15 of the largest, which rotations of the columns give).
- **After the round:** the module's comments took the reviewer's five remarks and one loop over two matrices became two loops. The module met the third patch's cases at its first run on them: 47 of 47, and the gate again without a change of figure.

## The gate

`tests/fixtures/astro/evidence/oe8-fit-gate/` (README, scripts, outputs). Made and run through the pre-check's device before the module existed. 81 problems that are in no fixture: 60 linear problems of another sampler (conditions 1.1 to 7.4e7), nine closed forms with data of the gate's own, and twelve orbit problems in the two-body field (fixes, range, range rate, angles from a site on a turning Earth) with noise of held-out seeds and a start 1 km and 1 m/s off. No failure. Against their bounds: linear x 0.005 and sigma, covariance and condition 0.09; the circle range x 0.23; the orbit problems x 6e-9 sigma (bound 2e-6) and covariance 1e-10 (1e-8). The module and the device took the same steps and askings of the partials on every orbit problem.

## Runs

- `npx vitest run tests/astro-tools-fit.test.ts`: 47 of 47 (42 before the third patch, at the implementer's first run). `npx tsc --noEmit`: clean.
- The unit files `scripts/verification/select-checks.mjs` lists for these paths: 67 files, 709 of 709 in 907 s, on a machine running nothing else. A first attempt had two runs of the same files going at once by this session's mistake, and four tests with a time limit failed in it (`astro-wl-numerics`, `astro-wl-steps`, `astro-tools-odm`, `astro-sun-of-date`, each over its limit of time and none on a figure); both runs were stopped and the files were run once more alone, which is the result above. Nothing was changed for them and no limit was lengthened.
- `npx vite build && node scripts/bundle-budget.mjs`: `bundle budget: ok`, the precache 12,416.6 kB. The module has no caller, so it is in no file of the build: `grep -rn "tools/fit" src/` finds nothing, and `tests/architecture.test.ts` passes.
- `node scripts/verification/d64-hash.mjs`: `9077c9c65af966f9a85bc33d26f367ef994ef6eda5993387648f54a6d1a39323` on this branch and on main `7f8c0106`.
- The gate: `MODULE_REPO=<work tree> node run_gate.mjs`, 81 problems, no failure (`tests/fixtures/astro/evidence/oe8-fit-gate/raw/run_gate.txt`); run against the implementer's module, again after the review round's edit and again after the third patch, the same figures each time.
- The selector also names six browser journeys (`oe1` to `oe6`) for a new file under `src/astro/tools`; they were left to the pull request's CI. No heavy or fleet run was made: the hash says no file those runs reach has changed.

## What this does not settle

- **The models.** Position fixes, angles, range and range rate, with the propagator and the transition matrix behind them, are Task 2 onwards. The pre-check measured that inexact partials move an answer by about the condition times their error times the residuals (6e-5 sigma with partials by plain differences): Task 2 measures what the transition matrix's 1e-7 to 1e-10 leaves.
- **The first guess, and the instant fitted at.** One kind of observation from a low orbit over a day converges from 10 km off (range in 13 askings, range rate in 9; angles do not) and not from 100 km off.
- **What the tool says of a fit that is not an orbit.** Range from one pass alone runs to the limit of steps with a size of 1 sigma, a condition of 1.7e7 and a formal position sigma of 1.9e7 m; the tool reads them through `onStep` and decides.
- **Whether Marquardt's rule stays.** It took the fewest askings of the partials on the orbit problems and is the weakest of five on Meyer's problem. If a model of Task 2 behaves like Meyer's, the rule is reopened there with that model as the case.
- **The screen and its wording** are the owner's, with a prototype.
