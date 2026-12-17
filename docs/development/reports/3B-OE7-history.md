# 3B, OE-7 Task 3: the scatter of a history of element sets, held to two references

The work package is Task 3 of [S20-3B-OE7.md](../plan/S20-3B-OE7.md) §8, the third engine of OE-7. It adds `src/astro/tools/history.ts` and `src/orbit/oe-history.ts`, which nothing calls. This report covers the seats, the review round, the gate and the hand-off.

## สรุปสำหรับเจ้าของ

- **สิ่งที่ได้:** ตัวคำนวณที่สร้าง "ความไม่แน่นอนตอนเริ่ม" จากประวัติชุดค่าวงโคจร (TLE) ของวัตถุเอง ตามที่คุณตอบไว้ว่า "รวมประวัติ TLE" วิธีคือพาชุดค่าเก่าแต่ละชุดไปยังเวลาของชุดใหม่สุดด้วย SGP4 ดูว่าแต่ละชุดชี้ตำแหน่งต่างจากชุดใหม่สุดเท่าไร แล้วสรุปความกระจายนั้นเป็นค่า σ ในแนวรัศมี แนวโคจร และแนวขวาง (วิธีของ Osweiler ปี 2006)
- **ยังไม่มีอะไรในแอปเปลี่ยน:** เป็นไฟล์ใหม่สองไฟล์ที่ยังไม่มีส่วนใดเรียกใช้ ค่าตรวจสอบ D-64 เท่ากับของ main
- **ความแม่น:** เลขคณิตตรงกับการคำนวณ 50 หลักถึง 5 ในร้อยล้านล้าน และเมื่อเทียบกับ Orekit บนประวัติสามชุด ต่างกันไม่เกิน 8 ในพันล้านของค่า σ
- **วิธีทำงาน:** สี่บทบาทแยกกัน ผู้อ่านอิสระตรวจข้อกำหนดก่อนมีโค้ด (14 ข้อ) ผู้เขียนค่าอ้างอิงเขียนชุดทดสอบโดยไม่เห็นโค้ด ผู้สร้างเขียนจากข้อกำหนดกับชุดทดสอบ ผู้ตรวจซ้ำลองทำให้โค้ดผิด 158 แบบ
- **ผลการตรวจซ้ำ:** ไม่พบข้อผิดเมื่อใช้กับชุดค่าปกติ พบสองจุดที่ขอบเมื่อค่าเวลาในชุดค่าผิดปกติมาก (เช่น 1e308) จุดหนึ่งทำให้การคำนวณค้างเกินหนึ่งนาที แก้แล้วทั้งสองจุด  และผู้เขียนค่าอ้างอิงเพิ่มข้อทดสอบที่ขาดให้ครบ รวมเป็น 54 ข้อ ผ่านทั้งหมด
- **การตรวจปิดงาน:** 256 กรณีกับประวัติอีก 4 ชุดที่เตรียมไว้ก่อนมีโค้ดและไม่อยู่ในชุดทดสอบ อยู่ในขอบเขตทั้งหมด
- **ข้อจำกัดที่ต้องรู้ก่อนขึ้นหน้าจอ:** วิธีนี้บอกได้แค่ว่าชุดค่าเก่ากระจายรอบชุดใหม่สุดเท่าไร ไม่เห็นความคลาดเคลื่อนที่ทุกชุดมีร่วมกัน ไม่รู้ว่าวัตถุปรับวงโคจรระหว่างทางหรือไม่ และชุดที่เก่ากว่าจะอยู่ไกลกว่าเสมอ ประวัติจริงชุดเดียวที่มีในโครงการ (วัตถุใกล้ตกสู่บรรยากาศ) ห่างกันราว 830 กม. ซึ่งไกลเกินกว่าที่วิธีนี้ใช้ได้ คำถามเรื่องจำนวนชุดขั้นต่ำ ช่วงวันที่ให้เลือก และเมื่อใดควรเตือน จะมาพร้อมต้นแบบหน้าจอ

The English text below says everything this summary says.

## Authorization

The owner gave OE-7, OE-8 and OE-9 to this project thread on 2026-12-16, verbatim "C ผมเข้าใจว่างานในเซสชั่นอื่นปิดหมดเรียบร้อยแล้ว", answered "รวมประวัติ TLE" to the question of where OE-7's first covariance comes from, and wrote that night "ถ้าผ่านหมดแล้วก็รวมได้เลย แล้วทำงานขั้นต่อไปตามแผนได้เลยครับ" and, on a card, "รวมให้ทุก PR" ([DECISIONS](../../DECISIONS.md), "Decided 2026-12-16, night"). Task 3 is that answer's engine.

## What was built

- `src/astro/tools/history.ts`: `scatterOf(carried, newest)` and the type `Scatter`. Plain arithmetic on states in any one frame. Each carried state less the newest is taken in the frame, then turned into the newest state's radial, along-track and cross-track axes (axes held, as `carryCovariance` reads a first covariance with `from` given). It returns the differences, their mean, the covariance about the mean over n − 1, the second moment about zero over n, both sets of sigmas, and `size`, the longest position difference over the radius. It imports `State` and `rswBasis` of the base and nothing else.
- `src/orbit/oe-history.ts`: `historyOf(sets, options?)` and the types `History`, `HistoryOptions`, `LeftOut`. It chooses the newest set and the object, leaves sets out with a reason (`'object'`, `'epoch'`, `'window'`, `'sgp4'`), carries the rest to the newest epoch with the app's own SGP4, and hands the states to `scatterOf`. Epochs are compared and differenced from their two parts, and the time handed to SGP4 is formed from the two parts of both epochs.
- The seats. **Fresh reader:** an agent with no history read the text before any code and coded a throwaway version from it; its 14 findings were folded into the text. **Reference author:** the session that holds the reference environment (Orekit 13.1.9, the `sgp4` package 2.27); it wrote two generators, two fixtures and the two test files from the text and never saw the modules. **Implementer:** an agent with no history, in a work tree that held the text and the tests and not the pre-check's evidence. **Reviewer:** another agent with no history, in a copy of the work tree. **Orchestrator:** this session, which wrote the text, the pre-check and the gate, and made the review round's changes.

## The acceptance rows, as the modules measure

"Before code" is the task's column or the reference author's self-check.

| Row | Bound | The modules | Before code |
|---|---:|---:|---:|
| H1, 50 digits: sigma about the mean; its block | 1e-11; 1e-11 | 4.4e-14; 4.9e-14 | 4.8e-14; 2.6e-14 |
| H1: sigma about zero; its block | 1e-12; 1e-13 | 1.5e-14; 6.3e-16 | 1.2e-14; 5.4e-16 |
| H1: the mean, of its sigma; `size`; differences | 5e-11; 1e-13; 1e-13 | 2.3e-13; 4.4e-16; 3.1e-16 | 1.9e-13; 3.9e-16; 3.8e-16 |
| H3 (b), three identical states: along-track sigma | 5e-13 m | 7.0e-14 m | |
| H8, H9, three histories against the reference tool: ages | 1e-10 d | 2.0e-14 d | |
| H8, H9: the newest state | 1e-4 m; 1e-7 m/s | 5.3e-6 m; 2.8e-9 m/s (`sun-synchronous`) | 1.9e-5 m (the package against the tool, carried states) |
| H8, H9: sigma; block; the mean, of its sigma | 5e-8; 1e-7; 1e-7 | 7.9e-9; 1.5e-8; 1.6e-8 | 7.9e-9; 1.1e-8; 1.6e-8 |
| H2, H4 to H7, H10 to H12 | pass or fail | pass | |

The modules' figures against the reference tool are the `sgp4` package's own: the app's SGP4 is 3e-9 of a sigma from the package (the pre-check), and the package is up to 7.9e-9 from the tool.

## What the references could and could not hold

- **Three histories, not four.** The reference tool's propagator and the `sgp4` package part on a 12-hour resonant orbit: 8e-6 m after 0.7 days, 0.11 m after 13.8 days, 1.2e-4 in a sigma (the reference author's measurement on MOLNIYA 2-14). The fixture holds `station`, `sun-synchronous` and `navigation`; the gate holds the app's SGP4 to the package on MOLNIYA 2-14 (below).
- **The order of the arithmetic is not pinned, the bounds are.** With the newest state a hundred scatters from the others, the sum of products less n mean meanᵀ is 3e-11 to 2e-9 out in a sigma, turning the states before subtracting 5e-8, and the mean of the states first 2e-7 in the mean: all outside H1. Forming both matrices in the frame from the differences and turning them afterwards meets H1 (2.2e-13); an earlier issue of the text listed it as outside, from a coding that did not take the differences first.
- **One Julian date in a double is held by the state.** The sum of an epoch's two parts is 20 µs coarse, which is 0.14 m in the newest state and 4e-8 in a sigma; H8's bound on `state` (1e-4 m) is what catches it.
- **Sent back by the reference author and ruled** before the implementer started: H2's symmetry is not asked of a covariance that is NaN (one state); H5 gained the refusal after the arithmetic and the walk with one state and with none; H11 holds the WGS 84 option for the earlier sets too; sets of two objects at the latest epoch (the object is the last one's in `sets`).

## The review round

The reviewer read both modules against the text sentence by sentence, made 158 single breaks against the 43 cases then written, and probed with inputs of its own (20,636 calls of `historyOf` with odd values in every numeric field, 131,328 direct calls of SGP4).

- **No defect on element sets as a reader gives them** (a day count and a fraction of a day) and states of ordinary size.
- **Two defects at the edge, one cause: an epoch split very unevenly between its two parts.** "The same epoch" is defined pairwise (the two-part difference is exactly 0) and is then not one relation among three sets. (a) A set with the newest's epoch by the formula, but not next to it in the order, was used at an age of 0. (b) A set with parts of 1e308 and −1e308 has "the same epoch" as every ordinary set; through it a set a hundred million days *after* the newest was handed to SGP4, whose resonance integrator walks in steps of 720 minutes, and the call did not return in a minute. The 36,525-day rule was written to prevent exactly that and looked one way only. **Fixed:** a set is asked against the newest directly as well as against its neighbour, and days to the newest that are above 36,525 either way, or not a number, are `'window'` without the propagator. The text says what holds for such parts. No figure of any test or of the gate moves.
- **18 breaks passed where the text pins the behaviour** and no case held it; the code was right in each. The most useful: an earlier set that SGP4 refuses with an error other than 1 (a decayed set gives error 6 and a finite position underground), which is the realistic refusal for objects near re-entry. Others: `elnum` deciding the newest itself, a tie loser's reason against the later reasons, a loser whose winner is then refused, `windowDays` judged before the sets, `left` empty in a refusal that has other sets, a newest whose `satnum` is NaN, and three parts of the refusal after the arithmetic. **The reference author coded thirteen items for them and for the two new rules in a fourth commit, none sent back: 54 cases in the two files, all passing on the modules.** Of 94 breaks of its own modules, recoded to the amended text, 88 are caught; the six that pass are three orders inside H1's bounds, two checks no input can tell apart, and an invented rule no case triggers. The break "days beyond 36,525 after the newest go to the propagator" is caught by the run not returning.
- **Said in the text now:** which set counts at an epoch is settled before the window and before SGP4, so a sound set is lost to a copy of its epoch with a larger `elnum` that SGP4 then refuses; a newest whose `satnum` is NaN is its own object, alone.
- **Equivalent, not defects (9):** the check of the inputs before the arithmetic left out (a non-finite input leaves `aboutZero` not finite and the check after returns the same result; the check is kept because it says the text's rule in its words), `elnum` compared by subtraction, the index term of the sort, the finite test asked of one half of a state, and `Math.abs` on the age for ordered epochs.
- **Remarks kept as remarks.** States near either end of the range of a double get finite figures that mean nothing (squares that underflow give sigmas of 0; a radius near 1e308 gives axes of zeros, which is `rswBasis`'s and older than this task); the module's comment says so. Identical carried states give a sigma of rounding that grows with the count (2.0e-16 of the difference at 3 states, 2.7e-14 at 1,000). The 36,525-day rule bounds each set and not the call: an ordinary Molniya set at 36,525 days costs about 40 ms. One stray set of another object at or after the latest epoch empties the history (every other set is `'object'`); that is as written and matters for the wiring.

## The gate

The orchestrating session's own set: `tests/fixtures/astro/evidence/oe7-history-gate/` (its README has the commands). Its cases and their expected values were made at 03:38Z, before either module existed, and tried the same hour on the fresh reader's throwaway version.

- **256 cases of `scatterOf`** on Task 1's eight gate states with a scatter that is not the fixture's, counts 2 to 100, the newest 1, 30 and 100 scatters away: sigmas about the mean within 7.1e-13 of 50 digits (bound 1e-11), about zero 8.8e-14 (1e-12), blocks 1.4e-13 and 1.4e-15 (1e-11, 1e-13), the mean 2.4e-12 of its sigma (5e-11), `size` and the differences 5.6e-16 (1e-13). All symmetric, every sigma the root of its entry.
- **Four histories for `historyOf`** on element sets the fixture does not use (DELTA 1 DEB, MOLNIYA 2-14, ITALSAT 2, COSMOS 1024 DEB; 6 to 20 earlier sets over 10 to 30 days), against the `sgp4` package in 50 digits, every set and a window: the newest state 3.4e-10 m (1e-4 m), sigmas 1.2e-8 about the mean and 1.8e-8 about zero (5e-8), the mean 4.9e-8 of its sigma (1e-7), blocks 1.7e-8 (1e-7). The worst are the two eccentric orbits.
- **Epoch parts of absurd size** (`edge.mjs`): every call returns within milliseconds after the review round.

## Runs

- `npx vitest run tests/astro-tools-history.test.ts tests/oe7-history.test.ts`: 54 of 54. `npx tsc --noEmit`: clean.
- The unit files `scripts/verification/select-checks.mjs` lists for these paths (a new file under `src/orbit` selects the Orbit side's as well as the base's): 152 files, 1,743 of 1,744 in 1,246 s on a machine that was also running browser journeys at double resolution. The one that failed is `tests/d07-trades.test.ts`, "names the requirement with the largest ratio as the one that binds", which ran 6.2 s against the runner's default limit of 5 s; this package touches nothing it reads. Run again by itself on the idle machine, the file passes, 12 of 12. Nothing was changed for it and no limit was lengthened.
- `npx vite build && node scripts/bundle-budget.mjs`: `bundle budget: ok`, the precache 12,416.3 kB as before the package. The modules have no caller: `grep -rn "tools/history\|oe-history" src/` finds only the second module's import of the first, and `tests/architecture.test.ts` passes.
- `node scripts/verification/d64-hash.mjs`: `e9b66f1b4668230990a39fd1e01d20d4c6509a7457aaa9d2a9acd7a51a85f927` on this branch and on main `a33bae96`. The selector names three heavy files for a new file under `src/orbit`; none was dispatched, because the hash says no file those runs reach has changed.
- The gate: `MODULE_REPO=<work tree> node run_gate.mjs`, 256 scatter cases and four histories, no failure (`tests/fixtures/astro/evidence/oe7-history-gate/raw/run_gate.txt`), run again after the review round's change.
- No heavy, fleet or browser run was made for this package; the pull request's CI runs the browser journeys its plan selects.

## What this does not settle

- **What a history cannot show.** The scatter about the mean is the earlier sets' spread about each other at one epoch. An error every set shares is not in it; a manoeuvre between two sets makes the differences the manoeuvre's; an older set is further off, so a long window is mostly its oldest sets'. Osweiler's residuals show these as trends against age, which is why `ages` is returned beside `differences`; nothing here fits or removes them. Geul's weighted reference and growth model (2017) could be read only in part and are not used.
- **No real history of a quiet orbit was available here.** The only real sets in the repository are the re-entry fixture's pairs a week apart on objects near re-entry: 830 km apart along the track at the median a month before re-entry, far outside the method. The fixture's and the gate's histories are synthetic, made by the reference pre-check's maker.
- **Straight axes bend a long history.** A set far along a curved track has a radial part the axes did not ask for: the radial sigma gains g σ² / (√2 V²), about 10 m at an along-track sigma of 10 km on a low orbit and 1 km at 100 km. `size` is returned so that a caller can tell; from what `size` the tool warns or refuses is the owner's with the prototype.
- **About the mean or about zero.** Both matrices are returned. Which one the tool carries, and what it is called on screen, is the owner's, as are the least count of sets and the window of days offered.
- **Not held by a case:** `opsmode` (it changes no state on the three histories) and the object chosen from two-part epochs rather than one double (it matters only for two objects within 20 µs).
- One session orchestrated, one machine, one night. The two references are independent of the modules; the gate's cases were chosen by the session that also wrote the text.
