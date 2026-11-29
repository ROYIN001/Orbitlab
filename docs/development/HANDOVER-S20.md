# Hand-over of the physics-foundation track (plan S20)

> **What this is.** The record that lets someone who was not in the chat continue the physics work at once. Written on 2026-11-26 by the session that orchestrated the track (`claude/tender-tesla-4xh9wa`, `session_01JPSDqC2YnTUhAaDr2T2c9J`) on the owner's instruction of that day: "merge งานปัจจุบันเสร็จแล้วยังไม่ต้องเปิดงานต่อไปให้ทำการบันทึกแผนการแก้ไขงานส่วนฟิสิกส์ทั้งหมดที่เราได้คุยและคุณได้วางแผนลงใน repo ได้เลยครับเพื่อให้คนอื่นสามารถเข้ามาอ่าแล้วทำต่อได้เลย" (once the current work is merged, do not open the next work yet; record the whole plan for correcting the physics in the repository, so that others can read it and continue at once; [DECISIONS](../DECISIONS.md), "Decided 2026-11-26, the plan-review chat, later"). State: main at `40218ecc`, after [PR #251](https://github.com/ROYIN001/Orbitlab/pull/251). It was tested on a reader with no context before it was merged, and corrected from what that reader could not do (§5, rule 6). Where this file and code or GitHub disagree, code and GitHub are right. Where it and DECISIONS disagree, DECISIONS is right.

## สรุปสำหรับเจ้าของและผู้รับช่วง

- **แผนทั้งหมดอยู่ใน repo แล้ว** อ่านตามลำดับใน §1: ไฟล์นี้ → แผน S20 → ผลตรวจความสมจริง → แผนลงมือชุดแรก → รายงานงานนำร่อง
- **สถานะ:** แผนได้รับอนุมัติแล้ว ("1.ก 2.ก 3.ก 4.ก.") งานนำร่อง PF-12 (รูปทรงโลก WGS-84 และกฎของพื้นที่โค้ดใหม่ `src/astro`) merge แล้วใน PR #251 ยังไม่มีโค้ดใดของเว็บเรียกใช้ฐานใหม่ เว็บจริงจึงยังไม่เปลี่ยน
- **อัปเดต 2026-11-27:** PF-10 (มาตราเวลา, PR #254) และ PF-11 (กรอบอ้างอิง, PR #256) เสร็จและ merge แล้วโดย session ที่รับช่วง ชุดงานแรก (S20-wave1) จึงครบสามงาน ยังไม่มีโค้ดใดของเว็บเรียกใช้ฐานใหม่ งานถัดไปยังไม่เปิด: ต้องเขียนแผนลงมือชุดที่สอง (§3.3) และรอคำสั่งของเจ้าของ
- **อัปเดต 2026-11-27 (ครั้งที่สอง):** แผนลงมือชุดที่สองเขียนแล้ว ([S20-wave2](plan/S20-wave2.md)) ครอบคลุม PF-13, PF-14, PF-15, PF-16, PF-03 และ PF-04 ขอบเขตที่ตรวจได้ก่อนมีโค้ดตรวจล่วงหน้าแล้ว และผู้อ่านที่ไม่มีบริบทสามคนลองใช้แผนแล้ว ยังไม่มีแพ็กเกจใดถูกเปิด ส่วน T-1 (ลดขนาด) ยังไม่พร้อม: วัดแล้วพบว่าการตั้ง worker เป็น ES module อย่างเดียวไม่ลดขนาด จึงต้องมีแผนของตัวเองก่อน (S20 amendment 14)
- **อัปเดต 2026-11-27 (ครั้งที่สาม):** แผนลงมือชุดที่สอง merge แล้ว (PR #259) session ใหม่รับบทผู้สั่งงานต่อ และเจ้าของตอบ "ก.ทุกข้อ" ต่อห้าคำถาม: รับบทและ merge เองตาม "2.ก", merge #259, เปิดงานตามลำดับ PF-13, PF-14, PF-15, PF-16, PF-03, PF-04 บน branch ตามแผน, คงการตัดสินใจของผู้เขียนสองข้อ (PF-14 และ PF-15), และให้เขียนแผนของ T-1 ตอนนี้คู่ขนานกัน PF-13 เปิดงานแล้วบน `claude/p-pf13-s1` และผ่านการตรวจกับการตรวจรับแล้ว แต่ยังไม่ push: เงื่อนไขการเผยแพร่ไฟล์ EGM2008 ของหน่วยงานเจ้าของยังอ่านไม่ได้ (หน้าเว็บเข้าไม่ได้) เจ้าของจึงให้พักไว้และเปิด PF-14 ต่อบน `claude/p-pf14-s1`
- **อัปเดต 2026-11-28:** ชุดงานที่สองเสร็จสี่ในหกงาน: PF-14 (ดวงอาทิตย์และดวงจันทร์, PR #262), PF-15 (Kepler ทุกชนิดวงโคจรและเทสต์ของตัวอินทิเกรต, PR #263), PF-03 (เอกสารให้ตรงกับโค้ด, PR #264) และ PF-04 (คำตอบผิดเงียบสองจุด วินิจฉัยและตรึงด้วยเทสต์, PR #265) merge แล้ว PF-13 (สนามโน้มถ่วง) ทำเสร็จและผ่านการตรวจรับ แต่ยังพักไว้ในเครื่องของ session โดยไม่ push เพราะยังอ่านเงื่อนไขการเผยแพร่ EGM2008 ไม่ได้ PF-16 จึงยังเปิดไม่ได้เพราะต้องใช้สนามโน้มถ่วงของ PF-13 แผนของ T-1 เขียนเป็นร่างแล้ว (PR #261) รอคำตอบของเจ้าของสามข้อ ยังไม่มีโค้ดใดของเว็บเรียกใช้ฐานใหม่ เว็บจริงจึงยังไม่เปลี่ยน สิ่งที่รอเจ้าของอยู่ใน §7
- **อัปเดต 2026-11-28 (ครั้งที่สอง):** เจ้าของตอบสี่ข้อ ("1.ข 2.ลองหาข้อมูลเพิ่มเติมจากแหล่งที่น่าเชื่อถือ 3.ก 4.ก"): PF-13 พักต่อจนกว่าเจ้าของจะส่งเงื่อนไขจากหน้า earth-info.nga.mil มา; เรื่องตาราง Vallado ของ PF-03 ค้นจากแหล่งอ้างอิงแล้วพบว่าตารางไม่มีแถว 86 km จึงแก้ `docs/PHYSICS.md` แล้ว; สามการตัดสินใจของ T-1 รับตามคำแนะนำทั้งหมด; และ merge PR #261 แผน T-1 แก้ตามที่ผู้อ่านที่ไม่มีบริบทสองคนพบแล้ว (S20-T1 §6) ยังสั่งงานไม่ได้เพียงเพราะยังไม่มีชื่อ branch และยังไม่ได้แจ้ง session ที่ทำ T-2
- **อัปเดต 2026-11-28 (ครั้งที่สาม):** T-1 (ลดขนาด) เสร็จและ merge แล้ว (PR #268, `69186a79`): worker ทั้ง 12 ตัวเป็น entry ของ build หลักและใช้โค้ดร่วมกัน แก้เฉพาะ `vite.config.ts` กับ `budgets.json` ไม่แตะไฟล์ใดใน `src` โค้ดในชุดติดตั้งออฟไลน์ลดจาก 15,198.5 kB เหลือ 11,176.1 kB (ว่างขึ้น 4,022.4 kB) worker ทุกตัวให้คำตอบเดิม (digest ตรงกันทั้ง 12 ตัวก่อนและหลัง) เจ้าของเซ็นตารางเพดานขนาดแล้ว (D-38) สิ่งที่เปลี่ยนให้ผู้ใช้เห็น: ไม่มี ยกเว้นเบราว์เซอร์ที่เก่ากว่าชุดที่รองรับ (D-40) ซึ่งคาดว่าจะเริ่ม worker ไม่ได้ (ไม่ได้ลองจริง) ที่ยังรอเจ้าของมีข้อเดียว: เงื่อนไขการเผยแพร่ EGM2008 ซึ่งพัก PF-13 และ PF-16 ไว้ (§7)
- **อัปเดต 2026-11-28 (ครั้งที่สี่):** เจ้าของสั่ง "เผยแพร่" PF-13 (สนามโน้มถ่วง EGM2008) จึง push และ merge แล้ว (PR #269, `4a0ddcca`) โดยอาศัยข้อความในเว็บหลักของหน่วยงานที่ว่าข้อมูลเผยแพร่และคัดลอกได้ หน้าของโมเดลเองยังไม่ได้อ่าน และ `NOTICE.md` เขียนไว้ตรงตามนั้น PF-16 (วิถีอ้างอิงจาก Orekit) เปิดงานแล้วบน `claude/p-pf16-s1`: ตารางงบความคลาดเคลื่อน commit ก่อนมีค่าอ้างอิงใดๆ และผู้เขียนค่าอ้างอิงกำลังทำงาน ร่างแผนของ W-O (การสลับฝั่ง Orbit) เขียนแล้วพร้อมผลสำรวจโค้ด ยังสั่งงานไม่ได้จนกว่า PF-16 จะ merge ตอนนี้ไม่มีอะไรรอเจ้าของ
- **อัปเดต 2026-11-29:** PF-16 (วิถีอ้างอิงจาก Orekit) ผ่านการตรวจสองรอบและการตรวจรับ และ merge แล้ว (PR #271, `fc04b77d`): ตารางงบ 34 แถว, วิถีอ้างอิงของหกวงโคจร, และการตรวจอิสระครั้งแรกที่อินทิเกรตวงโคจรด้วยโมดูลของฐานใหม่เองแล้วได้ผลอยู่ในขอบเขตทั้งเก้าแถวที่ลอง สี่แถว (แรงดันแสงอาทิตย์และแรงต้านอากาศของ `station` กับ `transfer`) ยังใช้ตัดสินไม่ได้เพราะสัญญาณรบกวนของค่าอ้างอิงเอง แรงต้านอากาศจึงตัดสินที่ระดับใหม่ G แทน เฟส 0 และ 1 จึงครบ และถึงประตูรายงานต่อเจ้าของ (§3.4) อีกเรื่อง: Pages รอบของ PF-13 ล้มที่ journey `stored-mission-newer` หนึ่งตัว (หน้าเว็บไม่เริ่มทำงานหลัง reload) รอบถัดมาบนโค้ดเดียวกันผ่านและเผยแพร่แล้ว รันซ้ำในเครื่อง 20 รอบผ่านทั้งหมด สาเหตุยังไม่ทราบ (§5 trap 17)
- **อัปเดต 2026-11-29 (ครั้งที่สอง):** รายงานประตูหลังเฟส 0 และ 1 merge แล้ว (PR #272) และบันทึกการเปลี่ยนแปลงของทั้งเฟสรวมเข้า CHANGELOG กับ PROGRESS แล้ว (PR #273, `97edb259`) งานของประตู §3.4 จึงครบ เริ่มงานของแผน W-O: วัดตัวคำนวณวงโคจรของแอปวันนี้เทียบกับวิถีอ้างอิงของ PF-16 เป็นครั้งแรก ([S20-WO](plan/S20-WO.md) §2a) ห่างจากค่าอ้างอิง 0.15 ถึง 1.5 เมตรที่ระดับแรงโน้มถ่วงจุดเดียว และ 0.3 ถึง 11 กิโลเมตรเมื่อเปิดแรงครบ เพราะสนามโน้มถ่วงมีแค่ J2 ถึง J4, แกนของ J2 ไม่ตามขั้วโลกเมื่อป้อนพิกัด GCRF, และตัวอินทิเกรตคลาดระดับเมตรต่อวัน ยังไม่ได้วัดวิธี mean-element (ที่เครื่องมือส่วนใหญ่ใช้) และแรงต้านอากาศ จึงยังบอกไม่ได้ว่าอายุวงโคจรบนเว็บจะเปลี่ยนเท่าไร
- **วิธีทำงาน:** ผู้สั่งงานหนึ่งคนเขียนใบสั่งงาน ตรวจรับ และแก้งานที่ถูกส่งกลับ ผู้ลงมือสามบทบาทแยกกัน (ผู้เขียนค่าอ้างอิง ผู้ลงมือทำ ผู้ตรวจ) รายละเอียดใน §4
- **บทเรียนสำคัญจากงานนำร่อง:** ขอบของเทสต์ต้องตรวจด้วยเครื่องมืออ้างอิงก่อนสั่งงาน แผนตั้งขอบผิดสามจุดในชุดแรก (แก้เป็น amendment 6, 7, 8 โดยไม่คลายขอบ) รายละเอียดใน §5
- **สิ่งที่ยังเป็นของเจ้าของทุกครั้ง:** ตารางบันทึกค่าใหม่ตอนสลับฐาน (W-O, W-L, เฟส 4), เพดานขนาด (D-38), การเปลี่ยนหน้าตาหรือถ้อยคำ และการเปลี่ยนขอบเขต
- **ผู้รับช่วงที่เป็น session ใหม่** ควรยืนยันกับเจ้าของหนึ่งครั้งว่ารับบทผู้สั่งงานของแทร็กนี้ก่อน merge เอง (§7)

The English text below says everything this summary says. Three older plan sections that this track leans on are written in Thai ([S09](plan/S09-eq-identical-output.md), [S10](plan/S10-r16-fx-data-safety.md), and the owner's words in DECISIONS); what a reader needs from them is restated in English where it is used (§3.3, T-1).

---

## 1. Read these, in this order

| # | File | What it gives |
|---|---|---|
| 1 | this file | where the track stands, the next steps, how a package is run, what the first package taught |
| 2 | [plan/S20-physics-foundation.md](plan/S20-physics-foundation.md) | the plan: the owner's instruction, classes A to D, the target of every model, every package of every phase, the verification design, the roles, the owner's four answers, amendments 1 to 19 |
| 3 | [reports/physics-audit-2026-11-26.md](reports/physics-audit-2026-11-26.md) | what the audit found, model by model and vehicle by vehicle, with code locations; the list of documents that disagree with the code (PF-03's work order); the suspected silent wrong answers (PF-04) |
| 4 | [plan/S20-wave1.md](plan/S20-wave1.md) | the work plan of the first three packages, task by task, with interfaces, fixtures, test tables and bounds. All three tasks are done |
| 4a | [plan/S20-wave2.md](plan/S20-wave2.md) | the work plan of the rest of Phase 0 and Phase 1: six tasks ready to dispatch, and why T-1 is not |
| 4b | [plan/S20-T1.md](plan/S20-T1.md) | T-1's own work plan, carried out on 2026-11-28: what the scratch builds measured, the owner's three decisions, the tasks, and what two readers with no context could not act on. Its report is [reports/EQ-8-module-workers.md](reports/EQ-8-module-workers.md) |
| 4c | [plan/S20-WO.md](plan/S20-WO.md) | a draft of W-O's work plan, not ready to dispatch: what an inventory of today's Orbit-side code ([reports/W-O-inventory.md](reports/W-O-inventory.md)) changes in the spec's row, a proposed shape, the checks still to make, the questions that will go to the owner |
| 4d | [reports/S20-gate-phase-0-1.md](reports/S20-gate-phase-0-1.md) | the gate report after Phase 0 and Phase 1 (2026-11-29): what exists and what holds it, each model's class, what was not reached, the decisions waiting |
| 5 | [reports/PF-12-geodesy.md](reports/PF-12-geodesy.md) | the first package's report: the worked example of a finished package |
| 6 | [DECISIONS](../DECISIONS.md), "Decided 2026-11-26, the plan-review chat" and "…, later" | the owner's words, verbatim, each with an English gloss |
| 7 | [SESSION-PROTOCOL.md](SESSION-PROTOCOL.md) §1 (the S20 paragraph), [VERIFICATION.md](VERIFICATION.md), [../../changes/README.md](../../changes/README.md) | the merge rule of this track, the verification contract, the change fragment |

**Words used in this track**

| Word | Meaning |
|---|---|
| the owner | the repository's owner. Questions are put and answered in chat with the session at work, and every answer is recorded verbatim in DECISIONS |
| orchestrating session | the one session (or person) that runs the track: it writes each task's text, starts the seats, rules on what they send back, makes the gate check and merges. On 2026-11-26 it was the session named above |
| seat | one role in a package, held by a separate model instance (or person) that sees only its brief: reference author, implementer, reviewer, re-reviewer. S20 §8 calls them roles |
| brief | what a seat is given: one task of the work plan, plus the lines of Appendix A |
| level, tier | S20 §8's levels of difficulty. L1, L2 and L3 go to the smallest, the middle and the largest of the three model sizes the tool offers; L4 is the orchestrating session. No model is named in the repository, on purpose. A team of people would read them as junior, mid-level and senior. S20 §4's "Tier 1 to 3" is a different thing: three groups of models by target class |
| pilot | the first package, PF-12, run to test this way of working |
| pre-check | a measurement with reference tools only, before anyone is dispatched, of whether a correct implementation can meet a bound |
| hand-off runs | the checks an implementer runs once before it reports |
| held-out set | reference points the writers never see, made by the orchestrating session for its own check |
| gate | the orchestrating session's check of a package before it merges; also the report to the owner that closes a phase (S20 §6) |
| class A to D | how close a model is to reality; defined in S20 §2 |
| re-baseline; W-O, W-L | a change that moves recorded results once, under S20 Appendix A. W-O and W-L are the two of Phase 2: the Orbit side and the Launch side |
| T-1, T-2 | groundwork taken from the older plan. T-1: FX-4's shared worker runner, then EQ-8 (workers built as ES modules that share the physics code). T-2: EQ-6's language loader |
| heavy, fleet | the two expensive suites (34 heavy files; 6 six-degree-of-freedom fleet files, about two hours). They run by dispatch (`.github/workflows/heavy.yml`), not on every pull request |
| CI | `.github/workflows/ci.yml`, on every pull request: plan, typecheck, three unit shards, build and size budget, five browser smoke shards, verify |
| Pages run | `.github/workflows/deploy.yml`, which publishes main to the live site after a merge |
| fragment | `changes/<branch>.md`, the one file a work pull request adds for the changelog and the progress table |
| D-25, D-38, D-40, D-55, D-64, D-65 | numbered decisions of the owner in DECISIONS. D-25: a pull request stays near 400 changed lines and has a second reviewer. D-38: only the owner raises a size ceiling, against a named offset. D-40: the oldest browsers supported. D-55: an independent science review. D-64: a green heavy or fleet run may be reused while the physics tree's content hash is unchanged. D-65: work needs the owner's authorization |
| GK1, GK2 | gates of the older plan's waves. S20 replaced "plan work only until GK2" |

## 2. Where the track stands

Nothing of the new base is called by the app. The live site is unchanged by this track so far.

| Package | What | State on 2026-11-28 |
|---|---|---|
| S20 itself | the plan | approved by the owner, "1.ก 2.ก 3.ก 4.ก." ([PR #250](https://github.com/ROYIN001/Orbitlab/pull/250)) |
| PF-01 | oracle toolchain | started inside PF-12: `tests/fixtures/astro/requirements.txt`, its `README.md`, the first generator. The JPL kernel (DE421) is needed first by PF-14; it is downloaded, never committed |
| PF-02 | the area `src/astro`, its change-map rule and import boundary | **done** ([PR #251](https://github.com/ROYIN001/Orbitlab/pull/251)) |
| PF-12 | WGS-84 geodesy | **done** ([PR #251](https://github.com/ROYIN001/Orbitlab/pull/251)); report [PF-12-geodesy.md](reports/PF-12-geodesy.md) |
| PF-10 | time scales | **done** ([PR #254](https://github.com/ROYIN001/Orbitlab/pull/254), 2026-11-27, `b372c474`); report [PF-10-time.md](reports/PF-10-time.md) |
| PF-11 | reference frames | **done** ([PR #256](https://github.com/ROYIN001/Orbitlab/pull/256), 2026-11-27, `8aaadc9a`); report [PF-11-frames.md](reports/PF-11-frames.md) |
| PF-13 | gravity field: EGM2008 to degree and order 20 | **done** ([PR #269](https://github.com/ROYIN001/Orbitlab/pull/269), 2026-11-28, `4a0ddcca`); report [PF-13-gravity.md](reports/PF-13-gravity.md); S20 amendment 15. It was held unpublished from 2026-11-27 for the terms of its source and published on the owner's ruling of 2026-11-28 ("เผยแพร่"; DECISIONS, "Decided 2026-11-28"), on what the agency's main site says of copying; the model's own page at the agency is still unread, and `NOTICE.md` says so. Its held-out set (`heldout_gravity.py`, `check_gravity.mjs`) is not in the evidence folder yet: it goes in with PF-16's pull request |
| PF-14 | the Sun and the Moon by ERFA's series | **done** ([PR #262](https://github.com/ROYIN001/Orbitlab/pull/262), 2026-11-28, `b75edcb8`); report [PF-14-sun-moon.md](reports/PF-14-sun-moon.md); S20 amendment 16 |
| PF-15 | Kepler for every conic; tests of today's integrators | **done** ([PR #263](https://github.com/ROYIN001/Orbitlab/pull/263), 2026-11-28, `1ab87939`); report [PF-15-kepler.md](reports/PF-15-kepler.md); S20 amendment 17. The fallback inside `propagateKepler` is replaced when its callers switch at W-O, not before |
| PF-16 | reference trajectories from Orekit | **done** ([PR #271](https://github.com/ROYIN001/Orbitlab/pull/271), 2026-11-29, `fc04b77d`; published by Pages run 46240194485, every job green); report [PF-16-trajectories.md](reports/PF-16-trajectories.md); S20 amendment 19. The budget (34 rows) was committed before any reference number; the reference author (large tier) made the generator, seven fixtures and the test; a large-tier review passed it with fixes; one fix round added a case that holds each term's size and a level G (drag without radiation pressure); a second reviewer found all addressed and one exchange of labels that still passed, which the gate closed. The gate's own check integrated nine trajectories with the base's modules by an independent method: all inside their budget rows. Four rows (levels E and F of `station` and `transfer`) are not usable as they stand; radiation pressure across a low-orbit shadow edge has no usable row. PF-13's held-out set joined the evidence folder with it. With it Phase 0 and Phase 1 are complete |
| PF-03 | documents brought to the code | **done** ([PR #264](https://github.com/ROYIN001/Orbitlab/pull/264), 2026-11-28, `0bcef972`); report [PF-03-documents.md](reports/PF-03-documents.md). Row 4, undecided when it merged, was settled the same day on the owner's word to look for sources: Vallado's table has no row at 86 km, the row `[86, 6.6e-6, 5.5]` was the app's own, and `docs/PHYSICS.md` §3 is corrected (the report's section "Row 4, settled"). The comment in `src/physics/atmosphere.ts` still says otherwise; its wording is carried in the report for the batch that next edits that file |
| PF-04 | two suspected silent wrong answers | **done** ([PR #265](https://github.com/ROYIN001/Orbitlab/pull/265), 2026-11-28, `8facce5d`); report [PF-04-silent-answers.md](reports/PF-04-silent-answers.md); S20 amendment 18. No source changed: two test files pin today's behaviour under `known defect (PF-04)` titles. The fixes are W-L's (the station transfer's fallback, and a second one of the same kind in the planner) and OE-4's (the Lambert plan under J2) |
| T-1 | size headroom: EQ-8's first pull request (M-PLATFORM-033), by the owner's decision of 2026-11-28 | **done** ([PR #268](https://github.com/ROYIN001/Orbitlab/pull/268), 2026-11-28, `69186a79`; published by Pages run 46168948064 the same day, every job green, the journeys included); plan [S20-T1](plan/S20-T1.md); report [EQ-8-module-workers.md](reports/EQ-8-module-workers.md). A build-only plugin in `vite.config.ts` makes each worker an entry chunk of the main build, so the twelve workers share their code; no file under `src` changed. The precache code went from 15,198.5 kB to 11,176.1 kB (4,022.4 kB freed). `budgets.json` is the table the owner signed on 2026-11-28 (D-38): every ceiling down to the measured size, and `other chunks` up from 772 to 2,241 kB because the shared code is there now. The same answers: one fixed request to each built worker in Chromium, the digests of all twelve equal before and after (`tests/browser/t1/`). The cost: the first load makes 49 requests where it made 24, for 18.4 kB more. Not tried: any browser but Chromium; a browser below D-40, which is expected not to start the workers (the owner ruled no fallback); the held `recheck` journey. The rest of FX-4 and EQ-8's second pull request are not this track's: they went back to their own lanes |
| T-2 | EQ-6's loader | **done by another session**: [PR #249](https://github.com/ROYIN001/Orbitlab/pull/249), merged on 2026-11-26 as `c0e2ca75` on the owner's approval |
| W-O, W-L | the two switches (re-baselines) | not started. W-O has a draft work plan ([S20-WO](plan/S20-WO.md)) and an inventory of today's code ([W-O-inventory](reports/W-O-inventory.md)): the draft is not ready to dispatch, sets no bound, and lists questions for the owner that are not asked yet. Its first measurement exists (2026-11-29, draft §2a; `tests/fixtures/astro/evidence/wo_before_measure.mjs`): today's propagator, Cowell method, is 0.15 to 1.5 m from the reference at level A and 0.32 to 11 km at levels C to E; the mean-element method and drag are not measured. W-L resumes the parked branch described in S20 §5.3 |
| OE-1 to OE-9, LV-1 to LV-4, Phase 5 | Orbit engineer's tools, four launcher families, the rest | not started; each phase is planned in detail at the gate before it |

## 3. The next steps, in order

### 3.1 PF-10, time scales (S20-wave1 Task 2) — done on 2026-11-27

Kept as it was written, for the record of how the package was set up. What it found is in §5, rules 8 to 12.

1. Branch `claude/p-pf10-s1` from `origin/main`.
2. Run the seats of §4 on Task 2 as written. The plan's levels: reference author and implementer on the middle tier, reviewer on the large tier.
3. Already checked, with reference tools only (`tests/fixtures/astro/evidence/pf10_pf11_prechecks.py`, last block): the two-term TDB − TT formula of the plan is within 37.5 µs of ERFA `dtdb` at 200,001 instants from 1960 to 2060, against a bound of 50 µs. ERFA `dat` behaves as the plan says: 0.943482 s on 1960-01-01, 0 with a warning before 1960, 37 s with a "dubious year" warning after 2028; `utctai` leaves the first part of a date as given and moves the offset into the second.
4. The task adds an ERFA entry to `NOTICE.md` (the leap-second and drift tables come from its `dat.c`); Task 2's Step 6 says what the entry holds.

### 3.2 PF-11, reference frames (S20-wave1 Task 3) — done on 2026-11-27

Kept as it was written. The next step is §3.3.

1. Branch `claude/p-pf11-s1` from `origin/main` after PF-10 has merged. Large tier for all three seats.
2. Already checked the same way: the velocity formula of the plan is within 5.8e-5 m/s of the centred difference of the full chain (bound 2e-4); the bound against the app's present `temeToItrf` was ill-posed and is corrected (S20 amendment 8).
3. Why this chain, measured by `tests/fixtures/astro/evidence/pf11_chain_choice.py`: the IAU 2000B chain is within 1.1 mas of the full IAU 2006/2000A chain for GCRF→ITRF from 1990 to 2055 (bound 2 mas); the planned definition of TEME is within 0.6 mas of Skyfield's from 2020 to 2030 (bound 0.2 m at 7,000 km, which is 5.9 mas).
4. The ERFA C sources come from the pyerfa 2.0.1.5 source archive; `tests/fixtures/astro/README.md` has the command.

### 3.3 The rest of Phase 0 and Phase 1: write a second work plan first

> **Written on 2026-11-27:** [plan/S20-wave2.md](plan/S20-wave2.md), with S20 amendment 14. It settles every "open" entry of the table below for PF-13 to PF-16, PF-03 and PF-04; its bounds were pre-checked where a bound can be before an implementation exists (rule 1; amendment 14 h names the three groups that cannot), and three readers with no context tried it task by task (rule 6); what they could not act on was corrected. T-1 is the exception: two measurements showed it needs a work plan of its own (wave 2, Task 7). The table is kept as it was written. The next step is to dispatch wave 2's tasks on the owner's word, one at a time (§4); Task 4 after Tasks 1 to 3.

> **State on 2026-11-29:** every package of the second work plan has merged (PF-13 to PF-16, PF-03, PF-04; the table of §2 has the pull requests) and T-1 is done. Phase 0 and Phase 1 are complete. The gate of §3.4 is done: the report to the owner ([S20-gate-phase-0-1.md](reports/S20-gate-phase-0-1.md), PR #272) and the change fragments folded (PR #273, `97edb259`). Now: W-O and W-L planned in detail. W-O's draft ([S20-WO](plan/S20-WO.md)) is the starting point; its §5 lists what must be done before it is a plan. Of that list, item 2 is made (today's propagator against the reference trajectories, §2a of the draft, with the script in the evidence folder); it added two items: the mean-element method, which most callers use and which no trajectory can judge, and the integrator, which cannot meet level A's bound as it runs today.

PF-13 to PF-16, PF-03, PF-04 and T-1 have acceptance rows in S20 §5 but no task-level plan. Write `plan/S20-wave2.md` in the form of S20-wave1 before dispatching any of them, pre-check its bounds (§5, rule 1), and have a reader with no context try to use it (§5, rule 6). What is known and what is still open:

| Package | Known | Open, to settle in the work plan |
|---|---|---|
| PF-13 gravity field | Degree and order 20 in code; acceptance 1e-10 relative at 16 points from 300 km to 36,000 km; the J2-only term equal to `gravityJ2` within 1e-13; Laplace's equation holds numerically. The module takes an Earth-fixed position and returns an Earth-fixed acceleration, so it needs nothing from PF-11 | Which published model. The plan says "the published coefficients" without naming one. A model comes with its own GM, reference radius and tide system, which are not the app's `MU_EARTH` and `R_EARTH`; the work plan has to name the model, its source and licence, those three, the 16 points and the second recursion the reference uses. The author's suggestion, not yet checked: EGM2008 truncated to degree and order 20 |
| PF-14 Sun and Moon | Bounds: Sun 0.01° and 0.1 % in distance, Moon 0.01° and 0.05 %; reference Skyfield with DE421, 400 epochs 1950 to 2050. Skyfield's `load('de421.bsp')` downloads the kernel; that worked in the cloud environment on 2026-11-26. The four Sun models it replaces or keeps are named in S20 §5.2's row: `src/physics/ephemeris-series.ts`, `sunDirectionEci` in `src/physics/orbital.ts`, the series fallback in `src/physics/lunar/ephemeris.ts`, and the mean Sun of `src/orbit/kepler.ts`, which stays as a named convention | Which series. The shortest that meets the Moon's bound has to be found against the reference; the size rule of S20 §5.2 applies (a table over 30 kB becomes a data file). The fixture has to carry the kernel's hash |
| PF-15 Kepler for e ≥ 1, integrator tests | Written in `src/astro`; the fallback inside `propagateKepler` (`src/physics/orbital.ts`) is replaced only when its callers switch at W-O, because any change under `src/physics` selects every heavy and fleet file (S20 amendment 9). Reference mpmath at 50 digits | "Elliptic results bit-identical to today's" needs a capture of today's outputs, which is a TypeScript generator, not a Python one. The Dormand–Prince and step-schedule tests have no bounds yet |
| PF-16 reference trajectories | Six orbits, force model built up term by term; bounds written into the report before the reference is opened | Orekit installed with pip on 2026-11-26 but was never run. Try it once; if it does not run, the reference is an independent Python integrator on ERFA, DE421 and the published coefficients, anchored by one real orbit arc, and the work plan has to say how that arc is chosen |
| PF-03 documents | Markdown only, small tier. Work order and its rule: the audit record's §5 (28 rows; five cite a test that does not exist; three need a run for the true count; one is LV-2's) | none |
| PF-04 silent wrong answers | The audit record's §6. `src/physics/sim/rendezvous.ts:262-267` keeps its first guess when the solver fails, with no flag. The Lambert plan is solved for two bodies and flown with J2; the audit computed a miss of 15 to 58 km with a script that was not kept | Whether either is reachable in real use: Phase 0 does the diagnosis and writes the test with the app's own code. A fix touches `src/physics` or `src/orbit`, so it lands in the batch that owns the seam (S20 amendment 9) |
| T-1 size headroom | Each worker embeds the physics core, so physics code is paid about seven times in the precache. After #249 the precache code measures 15,198,503 B against a ceiling of 15,199 kB (`budgets.json`). EQ-8's estimate is −2.75 MB. From [S09](plan/S09-eq-identical-output.md) (EQ-8) and [S10](plan/S10-r16-fx-data-safety.md) (FX-4), in English: EQ-8 depends on FX-4's shared runner (M-PLATFORM-035) and on D-40, which is answered (Chrome and Edge 94, Safari 16.4, Firefox 114); its files are `vite.config.ts`, the worker entries `src/**/*.worker.ts` and `src/ui/build/ratings-job.ts`; it is two pull requests, both identical-output; a pull request that shrinks a chunk does not edit `budgets.json` (the ceiling is lowered later, in a ratchet pull request); if a supported browser lacked module workers the fallback would be feature detection, never a blanket move to the main thread | Identical output, with its own heavy and fleet run (one of the four budgeted in S20 §7). S09 marks EQ-8 "execution_authorized: false"; the owner's answer "4.ก" of 2026-11-26 authorizes it as this track's groundwork |

### 3.4 The gate after Phase 0 and Phase 1

Report to the owner (S20 §6): what changed on the site (nothing, until a switch), each model's class with its evidence, what was not reached and why, the decisions waiting. Fold the change fragments once per phase. Then plan W-O and W-L in detail. Both follow the re-baseline protocol of S20 Appendix A; the owner signs each from a one-page before-and-after table.

### 3.5 After the switches

Phase 3 (Orbit engineer's tools, S20 §5.4) needs W-O and T-2. Phase 4 (four launcher families, S20 §5.5) needs W-L. Phase 5 is planned at the gate after Phase 3.

## 4. How a package is run

The owner's rule (S20 §1): the orchestrating session designs the work and hands it to other models by difficulty; it does the work itself only when a package is sent back as unsolvable. S20 §7 and §8 define the verification design, the levels and the roles. This is how the first package applied them.

**In practice.** In a coding-agent session each seat is a subagent started with the tool's agent call, with its model size stated in the call, a prompt made of the task's text and the lines of Appendix A, and nothing of the session's own history. A seat is resumed, not replaced, when it has to come back to its own work. A team of people would run the same sequence with three people and a lead.

**The seats, in order, never two at once on one checkout**

| Seat | Level in the first package | Does | Never does |
|---|---|---|---|
| Reference author | middle tier | the fixture generator, the fixture, the failing test, from the task's text | sees or reads the implementation; changes an assertion because it fails |
| Implementer | middle tier | the module, the rule files the task names, the hand-off runs once, one deliberate break, the package report, the change fragment, one commit | edits the test, the fixture or the generator; loosens a bound; runs the default, heavy or fleet suites |
| Reviewer | large tier | reads the whole package against the task's text; judges whether a wrong implementation could pass the tests; regenerates the fixture or re-derives values from the reference; may run the task's test file once and one break of its own | writes code; re-runs whole suites to confirm a report |
| Re-reviewer (after a fix) | middle tier | verdicts each finding as addressed or not; looks for breakage in the fix diff only | re-reviews untouched code |
| Orchestrating session | L4 | the task text and its pre-check; rulings; anything sent back; the gate; the pull request and the merge | hands-on work that a seat can do |

**The sequence for one package**

1. Pre-check every bound of the task with reference tools only (§5, rule 1). Correct the plan before anyone is dispatched.
2. Reference author: generator, fixture, failing test. The test fails because the module does not exist.
3. Implementer: makes it pass. A status of "blocked" with evidence is a good outcome, not a failure (§5, rule 4).
4. Reviewer: one full review. A finding that contradicts the plan's own text is the orchestrating session's to rule on, in writing.
5. One fix round and one further look, as S20 §8 allows: test changes by the reference author (told not to open the implementation), code changes by the implementer, then one re-review of the fix. A package that needs more than that goes back to the orchestrating session.
6. The orchestrating session's gate:
   - a held-out set of its own, seeded, from a different sampler than the fixture's, with hard points added by hand; all inside the same bounds (`tests/fixtures/astro/evidence/` has the first package's);
   - the module read line by line;
   - the unit files that `node scripts/verification/select-checks.mjs --files <changed files>` lists, and `npm run typecheck`, run once;
   - the changed files are all inside the task's list; no model name in any committed file (the trailers a session's tool adds to its commit messages are the one exception);
   - the report and the fragment say only what the diff and the runs support;
   - across a fix round, every number the module returns on the held-out set is compared with the version before the fix, so a fix that claims to change nothing is shown to change nothing.
7. Pull request with the template's headings (`.github/pull_request_template.md`). CI runs. Then the fragment gets the pull request number and the CI run "on the last head tested before the fragment's own update" ([changes/README](../../changes/README.md)), and CI runs once more on that head.
8. If main has moved meanwhile, main is merged into the branch and CI runs on that head ([HANDOVER-K2](HANDOVER-K2.md) §16.6: up to date before review or merge). Merge by squash when CI is green on the head and no Pages run is in progress (the Actions tab, workflow "Deploy to GitHub Pages"). The next branch starts from the new `origin/main`.

**What the second and third packages cost** (2026-11-27, as the tool reported subagent tokens). PF-10: reference author 109 thousand, implementer 119, reviewer 125, re-reviewer 86; two CI rounds, then a third after an unrelated journey failed (§5, traps 7 and 8). PF-11, large tier throughout: reference author 192 thousand, implementer 173, reviewer 151, re-reviewer 108; two CI rounds. The fix of the journey, outside the track: one reviewer of 101 thousand and three CI rounds, one of them the twenty-run round.

**What the first package cost.** The tool reported, as subagent tokens: reference author 96 thousand, implementer 117 thousand, reviewer 120 thousand, re-reviewer 88 thousand. Three CI rounds of about fourteen minutes each (the package, the fragment, and main merged in after another pull request landed). No heavy or fleet run: the `astro` rule does not select them while nothing calls the area.

**Sending work back** is in S20 §8. Every brief repeats it: two diagnosed attempts without success, a suspected reference, a file outside the brief, a must-not-move value that moves, or a bound that would have to be loosened, each stops the seat and returns the package with what was tried and the numbers seen.

Appendix A has the skeleton of each seat's brief.

## 5. What the first package taught

The first package (PF-12) found defects in the plan, not in the approach. Each is now a rule.

1. **Pre-check every bound before dispatch, with reference tools only.** Three kinds of ill-posed bound were found in the first work plan:
   - *Below what a double can carry.* "Height +1 m ± 1e-8 m" at 46,000 km from the Earth's centre, where one step of a double is 7e-9 m (S20 amendment 6).
   - *Tighter than the reference itself.* ERFA's inverse geodetic transform is one pass of Halley's method and is off by up to 2.6e-11 rad near 20,000 km; the bound against it was 1e-11 rad (amendment 7). A forward transform in closed form gives the truth for an inverse by construction: use its inputs.
   - *Tighter than the present code it is compared with.* Today's `temeToItrf` is off by up to 2.1 cm at 7,000 km through a rounded rate and a Julian date in one number; the bound against it was 1e-4 m (amendment 8).

   For each bound ask: what is the size of the quantity, and what is one step of a double there; how accurate is the reference, measured against something better (40-digit arithmetic, a closed form); when the comparison is with the app's present code, what is that code's own error budget. Scripts that answer these for PF-12, PF-10 and PF-11 are in `tests/fixtures/astro/evidence/`.
2. **The table of test cases must cover the plan's own review focus, and every function.** The reviewer found that the focus asked for NaN on infinite input while the table did not, and that nothing fixed the orientation of the local frame: a frame turned about "up" passed every case, and the next task's azimuth test would have built its targets from that same frame. The reader of rule 6 then found three functions of Task 2 with no test at all. Cases a wrong implementation cannot fail (`toBeDefined` on a result) are defects.
3. **One rule for bad input in the whole base:** a non-finite number in any input gives NaN in every number returned, and nothing throws. The exceptions are named in the plan (`eopAt`, the three matrix helpers). Each module pins it with one case that walks every argument position of every function.
4. **A seat that stops is doing its job.** The implementer met a bound it could not reach, measured which side was wrong, and returned the package instead of loosening the bound or copying the reference's error. The orchestrating session then measured the reference without any app code before ruling. Keep "blocked is acceptable, loosening is not" in every brief.
5. **The hand-off unit list comes from the change map, not from the plan.** The map selects five unit files for a file under `src/astro` (the task's test, the architecture test, and three repository-wide ones); the plan had named two.
6. **A plan is ready when a reader with no context can act on it.** Before this record was merged, a fresh reader was asked to start PF-10 from the repository alone and to list every point where it had to guess. It found the value held before 1960 unstated, `taiToUtc` at a leap second undefined, the generators' sampling unspecified, three functions untested, a check that could not be called as written, and several places where this file disagreed with S20. All are corrected (S20 amendment 9). A second reader compared the audit record with its five sources, claim by claim. Do both for the next work plan: they cost less than one fix round.
7. **A figure is re-measured before it is repeated.** Writing the evidence script for the frame chain showed that the "2.4 m" of amendment 1 was the error of the inertial frame's orientation, not of the complete GCRF→ITRF chain (1.6 m). The conclusion stood; the sentence was wrong.

8. **A sampling rule is checked against the table it is meant to cover, entry by entry.** PF-10's work plan sampled the drift years at 48 instants that left five of the table's fourteen entries untouched; a wrong number in such a row passed every case (S20 amendment 11). The same question for a series: which terms can the bound see at all? PF-11's 1e-11 cannot see most of the smallest terms, so a checksum against the source holds the copy (amendment 13).
9. **Every prose claim of a work plan is a bound, and is pre-checked like one.** PF-10's text said a round trip was good to 1e-9 s everywhere; with the one correction pass it prescribed, 3.2e-9 s is left in the seconds before nine steps of the 1961–1972 table (amendment 10).
10. **The reference's convention is pinned where it differs from the base's.** ERFA's `utcut1` and `utctai` treat a day that ends in a leap second, and a day of the drift years, by stretching its seconds; this base's UTC has 86,400 s in every day. A fixture must form UT1 and TT as the base does or say why not (amendment 12, point a). ERFA's `anp` returns exactly 2π at some instants; a range the plan promises is checked at the wrap (amendment 13, point a).
11. **A case that reads a function only where one of its inputs is zero does not test that input.** `gcrfToTeme` was compared only with Skyfield, which has no polar motion; the velocity case used only a point at rest in GCRF. Both hid a whole term (amendments 12 c and 13 b). For each case ask which argument it leaves at zero or at identity.
12. **A bound that would be met or missed by rounding is moved before the work, with the owner's word if it is the spec's.** Measure what the reference's own numbers leave (ERFA's matrices are rotations to 1.2e-15, which is 8.5e-9 m at 7,000 km) and set the bound clear of it (amendment 12, point b).
13. **A reviewer breaks the module on purpose, one input and one table number at a time.** PF-15's cases all used the Earth's gravitational parameter, and a copy of the module that ignored its `mu` argument passed every one; PF-14's bounds let three of 735 table numbers move unseen (amendments 16 and 17). Ask the reviewer for these breaks by name in the brief, and pre-check the bounds of the cases the review adds before the reference author writes them.
14. **A sweep is counted by what it varies, not by how many runs it makes.** PF-04 flew 36 nominal flights; the plan places the station in the spacecraft's own plane, so they were three geometries. "Not reached" is then a statement about three (amendment 18 b).
15. **A pin of a known defect covers the place where the fix will speak.** PF-04's first pin started at the burn's event; a warning logged just before it, in the same step, would have left the pin green after a fix (amendment 18 a).
16. **The terms of a source are read before its numbers are copied.** PF-13's reference author could not reach the agency's page for EGM2008; the package was finished locally and held, and PF-16 waits behind it. Put "where may this be copied from, and under what terms" in the pre-check of any package that commits someone else's data.
17. **A figure of the plan made with one tool is the plan's tool's figure.** The loss from textbook Stumpff forms was 2.4e-2 m with the pre-check's solver and 1.99e-3 m with the module's (amendment 17 e). Quote such a figure with what made it, and hold the test to the bound, not to the figure.
18. **A check of identical output is written and run on today's build before the change exists.** T-1's reference author wrote the twelve requests, the digest script and the module comparison against the baseline alone, and never saw the plugin; the implementer then had numbers to meet and no check to bend. The plan's first draft did not say which seat writes which file; a reader with no context caught it (S20-T1 §6).
19. **When a check and the change disagree, find which is wrong before either moves.** T-1's plugin first returned no source map, and the module comparison differed for exactly the twelve files that start a worker. The check was right about what it saw, so it stood, and the plugin now returns a line-level map with the file as written. The opposite ruling, an exclusion in the check, would have hidden any later edit of those twelve files.
20. **A step that is red by design is said before it is red.** Between the build change and the owner's signature the budget job failed on every push (three CI runs), because `budgets.json` could not change before the signature. The plan said so, the pull request said so in a comment, and each red run was still read to its failing line: an expected failure can hide an unexpected one.
21. **An exclusion from a comparison is a named field in a table, with its reason.** T-1's digests leave out four things (two wall-clock fields, the screening worker's progress messages, the `app` fields of the recheck replies); everything else in every message is hashed, and the canonical form throws on what it cannot represent, so nothing is left out by accident.

**Traps met**

1. `pip download --no-binary` of pyerfa builds the package and does not return. Fetch the source archive with curl (`tests/fixtures/astro/README.md`); the C sources are under `liberfa/erfa/src/`.
2. Node 22 runs a TypeScript module that has only erasable syntax directly (`node script.mjs` importing `…/geodesy.ts`), which is enough for a probe of `src/astro`. Modules of the app proper need vitest.
3. A review package that includes a large generated fixture costs the reviewer its context for nothing. Leave the fixture out of the diff file and say how to inspect it.
4. A fixture's first Halton points can sit exactly on a boundary (latitude 0). That is useful, and it is why the hand-added points are not the only boundary cases.
5. The cloud machine has Node 22.23.5; the project's reference is 22.23.3. Local runs are early feedback; CI is the evidence.
6. A push to a pull request cancels the CI run in progress on the earlier head, and the aggregate `verify` job of that run then shows red. It is not a failure of the change; the run on the new head is the evidence.
7. Re-running the failed jobs of a CI run cannot pass in this repository: the verification plan belongs to attempt 1 and `scripts/verification/run-browser.mjs` refuses a different attempt ("Workflow differs from the verification plan"; [VERIFICATION.md](VERIFICATION.md): never combine artifacts from different attempts). A red shard is diagnosed from its log and fixed at its cause.
8. A browser journey that fails on a pull request whose diff cannot reach it is still a failure to diagnose. PF-10's second CI round failed in `launch-explore`, a race between the journey's click and Explore's end card; the fix was a pull request of its own (#255), with rule 2's twenty runs on CI, and the owner ordered its merge ([smoke-launch-explore-race.md](reports/smoke-launch-explore-race.md)).
9. Node cannot import a module of `src/astro` that imports a neighbour without a file extension (`./time`). A probe or a checker bundles it first with rolldown, which is installed with vite (`node_modules/.bin/rolldown <file> --format esm --file <scratch>`); esbuild is not installed.
10. A held-out point can itself be ill-posed: a date split as `{ 2400000.5, 51544.5 }` cannot carry a nanosecond in its second part. Judge an "out of bound" of the gate's own set by what a double carries there before ruling on the module.
11. CI skips a pull request that changes only Markdown, unless it touches one of the three documents the app or its tests read (`.github/workflows/ci.yml`, `paths`: `docs/ROADMAP-PART2-3.md`, `docs/SIXDOF-VEHICLE-DATA.md` and one research note under `docs/history/`). PF-03 changed two numbers in the first, which is why #264 ran CI where the work plan said it would not; the fragment's second push then cancels a run like any other (trap 6). A records pull request has no CI run: repository hygiene and the links are checked by hand.
12. A file added under `tests/fixtures/astro/` widens the hand-off list: the change map then selects typecheck, build, budget and every `tests/astro-*.test.ts`, even when the package's own files select three unit files. Run the list for the final set of files.
13. The heavy and fleet suites run from `vitest.heavy.config.ts`, which stands alone and does not read `vite.config.ts`: they run the source, not the build, so they cannot see a change of the build. T-1's budgeted run (34 heavy, 6 fleet, green) shows that nothing else moved; the evidence for the build is the worker digests. Say which of the two a run can show before spending it.
14. The change map selects every suite for `vite.config.ts`, for `budgets.json` and for a new file under `tests/browser/` or `tests/fixtures/` that no rule names (378 unit files, 54 journeys, the heavy and fleet lists). For T-1 the orchestrating session ruled that the default suite and the journeys run once, in CI on the pushed head, and not a second time on the implementer's machine; the report says so under "Not run".
15. `scripts/bundle-budget.mjs` reads the `dist` of the directory it is run in. To measure two builds side by side, build each in its own worktree and run the script there.
16. A chunk whose name changes fails the budget even when every total falls: the budget's groups are name patterns, a group that has no file fails, and chunks under new names land in `other chunks` and take it over its ceiling. A change of how the build splits its output therefore changes `budgets.json` in the same pull request, with the owner's signature (D-38).
17. **A Pages run failed on a journey that the change could not reach, and the cause is not known.** The push run of PF-13 (46194702188, on `4a0ddcca`) failed in `browser (2)` at `stored-mission-newer`: after the journey's second reload the page reported `load` in 5.5 s and then never ran its first line of start-up for 125 s (no start-up mark, the canvas at its default size, no pending request, no processor time in any browser process, no crashed process, no error text in the log). The other 47 journeys passed, the scheduled run on the same commit (46199081691) passed and published, and the commit adds only files the app does not import. A reader of the log judged a stalled runner or browser the best fit (another journey of that job took 300 s against a usual 80) and could not exclude a defect of the app that shows only sometimes. The orchestrating session then ran the journey 20 times on a build of that commit on its own machine: 20 of 20, about 61 s each. Not established: why the page's script never started; whether it has to do with T-1, which changed how the page's scripts are split the day before and after which this is the first failure of the kind (the journey has run with T-1's build in Pages runs 282 to 285 and in the green CI rounds of #268, #269 and #271, and failed in one of them, run 283). The log carries no console output and no list of page errors for a failed journey; printing them in the harness's failure diagnostics would be the cheapest next step if it happens again, and that is a change outside this track, which needs the owner's word. Nothing was re-run to get a green.

## 6. Evidence and tools in the repository

| Path | What |
|---|---|
| `tests/fixtures/astro/requirements.txt`, `README.md` | the pinned Python packages that write fixtures, how to make the virtual environment, how to fetch the ERFA sources and the JPL kernel. Run by hand, never by CI |
| `tests/fixtures/astro/geodesy/` | the first package's generator and fixture |
| `tests/fixtures/astro/time/`, `tests/fixtures/astro/frames/` | the generators and fixtures of PF-10 (ERFA) and PF-11 (ERFA and Skyfield) |
| `tests/fixtures/astro/evidence/` | the orchestrating session's own measurements, with a README of commands: ERFA's inverse against 40-digit arithmetic (amendment 7), the held-out geodesy set and its checker (the gate of PF-12), the pre-checks of PF-10 and PF-11 (amendment 8, the velocity bound, TDB − TT), the choice of the frame chain (amendments 1 and 2), and the pre-checks of the second work plan (amendment 14: the gravity field, the Sun and Moon, Kepler and the integrators, the Orekit trial, the two suspects of PF-04) |
| `tests/browser/t1/`, `tests/fixtures/t1/`, `tests/verification/t1-canonical.test.mjs` | T-1's checks of a build, run by hand and not by CI (`tests/browser/t1/README.md` has the commands): one fixed request to each of the twelve built workers and a digest of everything each answers; the modules of two source-map builds compared; the first load measured. They can be run again on any later change of the build or of a worker's entry |
| `scripts/verification/change-map.json`, rule `astro` | the new area runs its own tests only. The pull request that switches a caller widens the rule in the same diff (S20 §5.3, "Rules after a switch") |
| `tests/architecture.test.ts` | `src/astro` imports nothing from another `src` folder |

## 7. Rules to keep, and what waits for the owner

- **Merging.** By the owner's answer "2.ก" the session that orchestrates S20 merges this track's pull requests itself when CI is green on the head, a reviewer that did not write the work has passed it, and its own gate is done (SESSION-PROTOCOL §1). That answer was given to the session that held the role on 2026-11-26, and confirmed for the two sessions that took the role over on 2026-11-27. A session that takes the role over should say so to the owner once and have it confirmed before its first merge.
- **No merge of any kind during a Pages run** ([HANDOVER-K2](HANDOVER-K2.md) §16.6): a code push cancels the release in progress, and a Markdown merge makes its publish step refuse a source that is no longer main's tip.
- **Always the owner's:** a re-record table (W-O, W-L, Phase 4), a size ceiling (D-38), a change of look or wording, a change of scope.
- **Never:** a bound loosened after a result is seen; a failed run repeated without a diagnosed cause; agreement obtained by fitting reported as validation.
- **Runs are budgeted** (S20 §7): heavy and fleet four times in the whole track, at T-1, W-O, W-L and Phase 4. The first is spent: run 46161223893 on `589b3c5a`, at T-1, green.
- **Waiting for the owner now** (2026-11-29): nothing that blocks. Told to the owner and open for a word: the failed Pages journey of trap 17, with the offer of a small tests-only pull request, outside this track, that prints the page's console and errors when a journey fails. The question of EGM2008's terms was closed by the owner's ruling to publish; the model's own page at the agency (earth-info.nga.mil) is still unread, and if it is ever found to say otherwise than the agency's main site, the excerpt and the table of PF-13 are what would have to change (`NOTICE.md`, "EGM2008"). The questions of W-O's draft ([S20-WO](plan/S20-WO.md) §6) are not asked yet: they go to the owner with numbers when that plan is finished. PF-16 has merged; the gate of §3.4 is next.
- **Settled by T-1, and what it leaves:** S20 §5.2 makes a switch wait if T-1 frees less than the switch needs. It freed 4,022.4 kB, where the two switches' targets are 40 kB and 60 kB, so that half of the rule no longer holds a switch. Two things stay. The targets themselves are still measured in each switching pull request. And the owner chose to bring every ceiling down to the measured size (the precache code is 11,176.1 kB under a ceiling of 11,177 kB), so a switch that adds code raises ceilings in `budgets.json` in its own pull request, each raise with the owner's signature (D-38): bring the table of old and new ceilings to the owner with W-O's and W-L's re-record tables.
- **Waiting for the owner later, none of it blocking wave 2:** the licence question of NRLMSIS 2.1 at the Phase 3 gate (S20 §10); GK2's date and scope, to be set again at the first gate (S20 §9, item 1).
- **Another session's planned documents pull request "on GK2's answer"** may be overtaken by S20. The owner was told on 2026-11-26; it is the owner's call.

## Appendix A — the skeleton of each seat's brief

Each brief is one task of the work plan, extracted to a file the seat reads first, plus the lines below. A seat gets its task, the interfaces it touches and the binding constraints, and nothing of the session's history.

**Reference author**

- Scope: the steps of the task marked "reference author", and nothing else. Files it may write: the generator, the fixture, the test (and, for the first task of an area, the requirements file and its README).
- The Python environment to use, and that a fixture is written by its generator only, with 17 significant digits and no random numbers without a fixed seed.
- It never opens the implementation. In a fix round it is told which assertions to add, taken from definitions, and that a new assertion failing is the wanted result.
- Run the test once; the expected failure is "module not found" (or, in a fix round, the new case only).
- One commit, not pushed. Reply: status, commit, what failed and why.

**Implementer**

- Scope: the steps marked "implementer". The files it may write, by name. It never edits the test, the fixture or the generator.
- The binding constraints of the work plan, verbatim.
- The orchestrating session's resolution of anything the task leaves open.
- While iterating, the task's own test file only. Before hand-off, once: typecheck, the unit files the change map selects, the build and the budget. Never the default, heavy or fleet suites.
- One deliberate break, recorded with the cases that failed, then undone.
- The package report `docs/development/reports/<package>.md` (what was built, the worst measured difference per case, the break, the runs with counts, what was not checked) and the change fragment.
- "Blocked" with evidence is the right answer when a bound cannot be met, the reference is suspected, or a file outside the list is needed.
- One commit with the subject the task names, not pushed. Reply under fifteen lines: status, commit, one line of test counts, concerns.

**Reviewer**

- The task's text, the binding constraints verbatim, the plan's review focus.
- Who wrote which commit, as facts. No instruction to overlook anything.
- The diff as one file (a large generated fixture left out, with a note). Read-only on the checkout.
- Verdict on the requirements first (missing, extra, misunderstood), then on quality: could a wrong implementation pass these tests; is each bound meaningful; do the rules select what they should; do the documents say only what the runs support.
- Findings with file and line, sorted Critical, Important, Minor.

**Re-reviewer**

- The findings verbatim, the fix diff as one file, the fix report.
- A verdict per finding, "addressed" or "not addressed", and any breakage the fix itself introduced. Nothing outside the fix diff.
