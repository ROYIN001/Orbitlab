# Physics audit of the merged S20 work, 2026-12-02

> **What this is.** The record of the audit the owner asked for on 2026-12-02 ("ตรวจงานฟิสิกส์เฟสที่ทำการ merge แล้วทั้งหมดอีกครั้งว่ามีจุดผิดพลาดหรือยังมีช่องโหว่ตรงไหนมั้ย และเทียบความสมจริง": check all the merged physics work again for errors and gaps, and compare its realism). The audit was made by the session that planned the track (`session_01JPSDqC2YnTUhAaDr2T2c9J`) with four independent auditors on main at `4f8c52f7`; no heavy, fleet or Orekit run was repeated. Its findings reached this record through that session's hand-over brief, not through the repository: the auditors' scripts were in that session's scratch space and are not kept. The session that wrote this record (`session_01JPSDq8ApGACz8QhZyrvusX`) marks below which findings it has checked again itself; every other figure is the audit's, as handed over. Where this file and code or GitHub disagree, code and GitHub are right.

## สรุปสำหรับเจ้าของ

- **ฐานทั้งเจ็ดโมดูล (เวลา กรอบอ้างอิง รูปทรงโลก สนามโน้มถ่วง ดวงอาทิตย์และดวงจันทร์ Kepler) ไม่พบตัวเลขผิด** เมื่อเทียบกับค่าอ้างอิงที่สร้างใหม่ ตัวอินทิเกรตและโมเดลแรงของตัวคำนวณวิถีตรงกับตัวอินทิเกรตอิสระและอยู่ในขอบเขตของ Orekit
- **ข้อบกพร่องร้ายแรงหนึ่งข้อ (C1):** วิธี mean-element ซึ่งเป็นค่าเริ่มต้นของหน้าต่างอายุวงโคจร รับ osculating elements มาใช้เป็น mean elements อายุวงโคจรที่ได้จึงขึ้นกับว่าส่งสถานะมา ณ จุดไหนของวงโคจร: วงโคจรเดียวกันให้ 145 ถึง 184 วัน (Cowell ให้ 161 วัน) ตรวจซ้ำแล้วได้ตัวเลขเดิมทุกค่า
- **ข้อสำคัญแปดข้อ (I1–I8)** ส่วนใหญ่เป็นช่องโหว่ของเทสต์และเอกสาร ไม่ใช่ตัวเลขผิดบนเว็บ: เทสต์หนึ่งตัววัดส่วนต่างของค่า GM สองค่าแทนที่จะวัดตัวอินทิเกรต, แรงต้านอากาศแบบ NRLMSISE-00 ยังไม่เคยเทียบกับแหล่งอิสระ, อายุวงโคจรแบบ Cowell ถูกพิมพ์แต่ไม่ถูกตรวจ, และการบันทึกค่าใหม่ของ W-O ทำไม่ครบตามขั้นตอน Appendix A
- **ระดับ C สามรายการ** (อายุวงโคจร, สถานะในวงโคจรต่ำกว่า 500 กม., การทำนาย re-entry) มีแนวทางยกระดับใน §3 เป้าคือ B หรือ B− ไม่ใช่ A เพราะความหนาแน่นบรรยากาศชั้นบนรู้ได้เพียงราว ±15 %
- **ส่วนที่ไม่แตะ:** งานของ W-L (ฝั่งปล่อยจรวด) ซึ่งอีก session กำลังวางแผนอยู่ (ร่าง PR #292)

---

## 1. What was found right

No wrong number was found in the seven base modules against fresh references (the audit's figures):

| Module | Agreement | Reference |
|---|---|---|
| Time | exact at 6,000 instants | ERFA |
| Frames | 3e-16 per element; 0.84 mas | ERFA; the full IAU 2006/2000A chain |
| Geodesy | 2e-16 rad | 50-digit arithmetic |
| Gravity | 3.6e-16 | an independent evaluation |
| Moon, Sun | 0.0046°, 0.0022° | DE421 |
| Kepler | 2e-6 m in a day | 90-digit arithmetic |
| Propagator: integrator and force model | 1.5e-5 m a day (LEO and GEO, two-body and J2) | an independent integrator |
| Propagator against Orekit | inside the PF-16 bounds, worst 0.559 of a bound | PF-16's trajectories |

## 2. The defects

"Checked again" says what the session that wrote this record did itself on `4f8c52f7`. "Whose" says whether the fix is this follow-up's or W-L's.

### Critical

**C1. The mean-element method takes osculating elements as mean.** `meanElements` starts from `elementsOf(r0, v0)` (`src/astro/propagate/front.ts:280`). It is the lifetime dialog's default (`src/ui/lifetime.ts:100`) and is fed the flight's osculating state (`src/orbit/handoff.ts:127-129`). The lifetime therefore depends on where in its orbit the state is handed over. It predates W-O, which carried it over; it explains most of the 11 to 21 % gap between the two methods that [W-O-lifetimes](W-O-lifetimes.md) records (a design orbit starts where the osculating semi-major axis is largest). `docs/PHYSICS.md` names the convention, not its size. No test covers it.

*Checked again, 2026-12-02, same figures as the audit's.* One orbit (400 km, 51.6°, 100 kg, 1 m², C_D 2.2, ECSS moderate activity, epoch JD 2460389.5 + 0.5) carried one revolution by the Cowell core under the degree-20 field without drag, and handed to the mean method (J2 and the field beyond, drag; no Sun, Moon or radiation pressure) at eight equally spaced times:

| Time in the revolution, s | Osculating a − 6,378,137 m, km | Mean-method lifetime, days |
|---|---|---|
| 0 | 400.00 | 183.7 |
| 694 | 394.00 | 164.6 |
| 1,388 | 387.91 | 145.5 |
| 2,083 | 394.07 | 164.9 |
| 2,777 | 400.06 | 182.8 |
| 3,471 | 393.85 | 164.3 |
| 4,165 | 387.95 | 145.4 |
| 4,859 | 394.11 | 165.0 |

Cowell with J2 and drag from the first state: 161.3 days. The spread is −10 % to +14 % of that.

*Whose:* this follow-up's. S20-WL §1.4 lists "the gap between the two lifetime methods" as left for later.

### Important

| Id | Finding | Checked again | Whose |
|---|---|---|---|
| I1 | `tests/integrator-convergence.test.ts:82-100` (the DOP853 case) sets its speed with `MU_EARTH` (3.986004418e14) while the propagator uses the field's GM (3.986004415e14). Its recorded "floor" of 5.27e-3 m is that offset in the semi-major axis, not the integrator. With the field's GM the audit measured 5.02e-2, 2.81e-4 and 1.61e-6 m at tolerances 1e-8, 1e-10, 1e-12. The bounds in force would pass an integrator about 6e4 times worse, and the case compares the semi-major axis only, so it is blind to phase | read: the two constants are as stated, and a·Δμ/μ at 7,000 km is 5.27e-3 m. The three figures with the field's GM are the audit's | this follow-up; tests only |
| I2 | The NRLMSISE-00 drag of the Cowell core (`core.ts:189-204`), the app's only drag, is compared with nothing independent: every PF-16 row with drag uses an exponential atmosphere, and W-O removed the unit test of the MSIS drag formula. A spot check found no bug (8.89877e-6 against 8.89814e-6 m/s²) | no | this follow-up |
| I3 | No Cowell lifetime is asserted (`tests/astro-propagate-mean.test.ts:122-132` prints C01 and C02); PF-16 rows E (`station`, `transfer`) and F are printed, not asserted; C01 moved 96.257 → 95.557 days (−0.73 %) where the plan had predicted −0.30 % for a part of the changes ([W-O-rerecord](W-O-rerecord.md), row 12), with no breakdown of the rest (tolerance is not the cause: 95.5587 at 1e-9, 95.5572 at 1e-13) | read: C01 and C02 are printed, not asserted | this follow-up |
| I4 | Orbit gives two answers on Earth orientation: every propagator caller passes no `eop` (UT1 = UTC, no pole), while the sky panel loads the IERS table (`src/ui/orbit/sky-panel.ts:215-221`). Cost in the propagator: 1.1 to 2.4 m a day in LEO; at most 6.8e-3 % on a lifetime | read: no caller of `propagate` under `src/orbit` or `src/ui` passes `eop`. S20-WL (head `28b494a0`) gives the table to the flight (5.ข, 16.ข) and holds W-O's propagator reference and `lifetimes.json` as must-not-move (§1.3), so it does not bring the table to the Orbit propagator's callers | this follow-up, if the owner wants it changed |
| I5 | The W-O re-baseline did not meet S20 Appendix A in full: no single "run once" result of the 20 lifetime cases (step 4); the core's local-solar-time convention for MSIS changed after C01 and C02 numbers existed; `tests/astro-propagate-mean.test.ts:84-95` compares the new code with the old code's answers; no independent re-run "confirmed N of M" (step 7); `docs/VALIDATION.md` got path edits only (step 9). Unpredicted moves were absorbed, not stopped on: re-record rows 3, 8 and 12 | no | a record; nothing to change in code |
| I6 | The owner's approvals for W-O were read broadly: "3.ก" (2026-11-30) for all 13 rows, and "เริ่มทำตามที่คุณแนะนำครับ" (2026-12-01) read as ก on seven questions, among them removing an assertion, row 3 changing after it was signed, and a new miss (`sat.dvMargin` 1.65e-9 against 1e-9) | read: DECISIONS, "Decided 2026-11-30, later" and "Decided 2026-12-01", record "3.ก" for every row, the one answer read as ก on seven questions, the assertion removed (question 2) and the new miss (question 3). That row 3 changed after the signature is the audit's statement: row 3 of [W-O-rerecord](W-O-rerecord.md) proposed to re-record the `sat.*` entries, and question 3 of 2026-12-01 then recorded one design as "differs"; the table's history is one squashed commit, so the order was not checked here | the owner's to look at: a one-page, row-by-row summary is owed |
| I7 | Class claims on weak evidence: the standard atmosphere to 86 km is called A on three points (`tests/physics-core.test.ts:20-34`) and never compared with the published US Standard 1976 table across the range; six-DOF "A" rests on step-halving against itself and point-mass "B" on comparison with six-DOF | no | the atmosphere table: this follow-up, tests only. The Launch side: a proposal, not built now |
| I8 | Documents: HANDOVER-S20's table said W-O was not started; `docs/VALIDATION.md` has no row for PF-16 or the W-O lifetimes; W-O's changelog line, not folded yet (`changes/claude-s20-wo.md:3`), "Checked against Orekit's reference trajectories (PF-16); lifetimes move by at most 0.73 %.", reads as if Orekit checked lifetimes (it checks gravity, third bodies, radiation pressure and shadow over one to three days) | HANDOVER-S20 corrected with this record | this follow-up |

### Minor

| Id | Finding |
|---|---|
| M1 | `scripts/verification/change-map.json`: the `astro-propagate` rule does not select tests that run the propagator (case-worksheets, case-lessons, design-lesson-example, design-authoring). No test holds the rule's eight hand-listed base files equal to the import closure |
| M2 | The label `life.f.j3j4` (`src/i18n/en.ts:1855`) says "to degree and order 20" while the default mean method ignores that box and the Sun, Moon and radiation boxes. A wording change: the owner's |
| M3 | `src/astro/base/time.ts`: the leap-second table ends at 2017-01-01 with no expiry flag; `EopTable` has no `predictedFrom`, so forecast values are flagged 'data'; before 1960 the held value leaves TT about 1.3 s off with no flag |
| M4 | `src/astro/base/frames.ts:300-319`: the state velocity uses a constant rotation rate; the error is 7.3e-5 m/s at 7,000 km and 4.4e-4 at GEO, and the test checks 7,000 km only with a bound GEO would exceed. No date guard: against the full chain 1.03 mas by 2060, 2.69 mas at 1900, 5.42 mas at 2150 |
| M5 | The field is tide-free and no tide is modelled (2.3e-7 m/s² at 300 km for the permanent tide). To be stated; no tide is built without the owner |
| M6 | Three height definitions meet on one Orbit screen: geodetic live altitude; perigee, apogee and the re-entry stop as radius minus 6,378,137 m; geodetic height in the density |
| M7 | No test calls `taiMinusUtc` with an odd split of a two-part date. Duplicated constants: J2 in `src/physics/constants.ts:15` against the field's, the rotation rate in `constants.ts:13` against `frames.ts:48`, a third ellipsoid in `src/orbit/applications.ts:30-44`. Stale comments naming the deleted propagator folder |
| M8 | Speed after W-O was measured for one case only (C02 3.38 → 8.45 s); the mean method, the re-entry tool, the Build lifetime search and the ballistic fit are unmeasured. The default tolerance 1e-13 takes 3.3 times the steps of 1e-9 for a lifetime change of at most 2e-5 relative |

None of the minor findings has been checked again by this session yet.

## 3. The three class-C results

A class is that of the weakest link of a result. Upper-atmosphere density is known to about ±15 %, and a ±20 % re-entry window is what the agencies achieve, so class A is not a target here.

| Result | Target | The way |
|---|---|---|
| Orbit lifetime | B | Fix C1 first (it removes an error of −10 to +14 %). Then find why the seven reference spheres come down 8 to 23 % early, one candidate at a time, each against a reference and none by fitting: the drag coefficient used for spheres, the activity inputs and their dates, the density model against an independent implementation, the mean method's averaging and its first-order step. Judged on held-out objects not used to choose anything, opened once |
| State in low orbit below about 500 km | B only when the ballistic coefficient comes from the object's own tracking | Give NRLMSISE-00 its independent check (I2); the tool says which case the user is in |
| Re-entry prediction | B− | With the coefficient fitted the agencies' way 81 to 85 % of cases fall inside the ±20 % window at 30 and 10 days (79 % at 5 days); from a first element set 33 of 66. Make the better path the default where the data allow, and give the eccentric Cowell path a bound |

Each of these changes numbers on the site, so each follows S20 Appendix A: pre-register, predict, measure once, and a before-and-after table for the owner.

## 4. What is not this follow-up's

W-L's (draft pull request #292, `claude/s20-wl-plan`): the fixes of PF-04's two pinned defects, the e ≥ 1 fallback of `propagateKepler`, one Sun for the whole app, NRLMSISE-00 above 86 km in the flight, the flight's Earth-orientation table, anything under `src/physics` that moves a flight. OE-4's: the Lambert plan under J2.

Two points the audit could not confirm in S20-WL, read on 2026-12-02 at head `28b494a0`:

- **Orbit's old time and Sun code** (`eopAt`, `earthAngle` and `temeToItrf` of `src/orbit/earth-orientation.ts`; `gmst` and `sunDirectionEci` of `src/physics/orbital.ts`): covered. S20-WL §1.2 ("Orbit tools' last old functions", answer 7.ก) and Task 3 (h) retire them onto the base.
- **The point-mass step schedule's first-order error** (1.27 km at 500 s, PF-15): not found as work in S20-WL. The plan lists the step-schedule case of `tests/integrator-convergence.test.ts:102-133` among the values to re-record and names no change to the schedule itself. To be put to the owner and to W-L's session.

## 5. Order against W-L

W-L's base rests on main's D-64 hash (`node scripts/verification/d64-hash.mjs`), which covers `src/astro/propagate` and the base files the heavy and fleet suites reach. A merge that changes a hashed file moves that hash. The owner chose (2026-12-02, "ก.") that the fixes touching the propagator merge before W-L is released; anything hash-changing that is not merged by then waits until W-L has merged. Each pull request of this follow-up says whether it moves the hash.
