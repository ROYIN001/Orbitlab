# S20: the gate after Phase 0 and Phase 1

The report plan [S20](../plan/S20-physics-foundation.md) §6 asks for when a phase closes: what changed on the site, each model's class with its evidence, what was not reached and why, and the decisions waiting. Written on 2026-11-29 by the session that orchestrates the track, from the package reports and the plan; every number is copied from the report named beside it. Where a sentence is this session's reading and not something a document states, it says so.

## สรุปสำหรับเจ้าของ

- **เฟส 0 และเฟส 1 ครบแล้ว** สิบงาน merge ทั้งหมด: ฐานฟิสิกส์ใหม่หกโมดูล (เวลา กรอบอ้างอิง รูปทรงโลก สนามโน้มถ่วง ดวงอาทิตย์และดวงจันทร์ Kepler) วิถีอ้างอิงสำหรับตรวจตัวคำนวณวงโคจร งานแก้เอกสาร งานวินิจฉัยคำตอบผิดเงียบ และงานลดขนาด
- **หน้าเว็บยังไม่เปลี่ยน** ยังไม่มีโค้ดของแอปเรียกใช้ฐานใหม่ สิ่งเดียวที่ถึงผู้ใช้คืองานลดขนาด (T-1): ชุดติดตั้งออฟไลน์เล็กลง 4.0 MB คำตอบทุกอย่างเหมือนเดิม
- **ระดับความสมจริงของแบบจำลองในแอปยังเท่าเดิมทุกตัว** เพราะระดับวัดจากสิ่งที่แอปคำนวณ และแอปยังใช้โค้ดเดิม สิ่งที่เฟสนี้ทำสำเร็จคือ ชิ้นส่วนที่จะพาแต่ละแบบจำลองไประดับ A มีอยู่แล้ว และแต่ละชิ้นตรวจกับแหล่งอ้างอิงอิสระผ่านแล้ว (§2) ระดับจะขยับจริงเมื่อสลับแอปไปใช้ฐานใหม่ (W-O ฝั่ง Orbit แล้ว W-L ฝั่งปล่อยจรวด)
- **หลักฐานที่แข็งที่สุดของเฟสนี้:** อินทิเกรตวงโคจรด้วยโมดูลของฐานใหม่เองโดยไม่ใช้เครื่องมืออ้างอิง แล้วเทียบกับวิถีของ Orekit: ต่างกัน 6 ถึง 7 mm ในหนึ่งวันสำหรับวงโคจรต่ำ และ 0.1 m ในสามวันสำหรับวงโคจร GPS อยู่ในขอบเขตทั้งเก้าแถวที่ลอง
- **สิ่งที่ยังไปไม่ถึง (§4):** ข้อบกพร่องของโค้ดวันนี้ที่พบระหว่างทางเจ็ดเรื่องยังไม่ได้แก้ (แต่ละเรื่องมีงานรับไว้แล้ว), วิถีอ้างอิงสี่แถวยังใช้ตัดสินไม่ได้, หน้าเงื่อนไขของ EGM2008 ยังไม่มีใครได้อ่าน, journey หนึ่งตัวล้มใน Pages หนึ่งครั้งโดยยังไม่รู้สาเหตุ
- **การตัดสินใจที่รอเจ้าของ (§5):** ตอนนี้ไม่มีข้อใดขวางงาน มีหนึ่งข้อเสนอ (PR เล็กสำหรับวินิจฉัย journey ที่ล้ม) และคำถามห้าข้อของ W-O ที่จะนำมาถามพร้อมตัวเลขเมื่อแผน W-O พร้อม
- **ขั้นต่อไป:** วางแผน W-O โดยละเอียด เป็นการสลับครั้งแรกที่ตัวเลขบนหน้า Orbit จะเปลี่ยน จึงมีตารางก่อนและหลังให้เจ้าของเซ็น

## 1. What changed on the site

Nothing a user reads. No file of the app imports `src/astro`, and no file under `src/physics`, `src/orbit` or `src/data` was edited by any package.

One package changed how the site is built. T-1 ([#268](https://github.com/ROYIN001/Orbitlab/pull/268), report [EQ-8-module-workers.md](EQ-8-module-workers.md)) makes the twelve workers share their code: the offline install's code went from 15,198.5 kB to 11,176.1 kB. Every worker gives the same answers (the digests of all twelve agree before and after). Its cost: the first load makes 49 requests where it made 24, for 18.4 kB more. A browser older than the supported set (D-40) is expected not to start the workers; none was tried, and the owner ruled that no fallback is built.

Two documents changed for readers of the repository: PF-03 brought `docs/PHYSICS.md`, `docs/VALIDATION.md`, `docs/IMPLEMENTATION-STATUS.md` and two numbers of `docs/ROADMAP-PART2-3.md` to the code; none is shown in the app.

## 2. What exists now, and what holds it

Each module is held to a reference that shares no code with the app. The bound is the acceptance bound of the plan; the measured value is the worst in the package's fixture; the held-out set is the orchestrating session's own, made after the module was written, from a different sampler.

| Package | Module | Independent reference | Worst measured against bound | Held-out set at the gate |
|---|---|---|---|---|
| PF-12 ([#251](https://github.com/ROYIN001/Orbitlab/pull/251)) | `geodesy.ts`: WGS-84, both directions, the local frame, normal gravity | ERFA; a 40-digit solution for the inverse | position 4.2e-9 m (1e-6 m); latitude 2.2e-16 rad (1e-11 rad); normal gravity 4.5e-13 relative (5e-10) | 4,228 points; all inside the bounds (the worst is not recorded in the report) |
| PF-10 ([#254](https://github.com/ROYIN001/Orbitlab/pull/254)) | `time.ts`: UTC, TAI, TT, TDB, UT1, Earth orientation | ERFA | TDB − TT 3.40e-5 s (50e-6 s); UTC to TT 0 (1e-6 s); round trip 2.4e-12 s (1e-6 s) | about 22,800 instants; TDB − TT 3.75e-5 s; one round-trip window at 3.2e-9 s against 3.3e-9 s (S20 amendment 10) |
| PF-11 ([#256](https://github.com/ROYIN001/Orbitlab/pull/256)) | `frames.ts`, `nutation-2000b.ts`: GCRF, ITRF, TEME by IAU 2000B | ERFA; Skyfield | rotation to the full IAU 2006/2000A chain 4.14e-9 rad (9.7e-9 rad, 2 mas); TEME to GCRF against Skyfield 2.14e-2 m (0.2 m) | 405 instants over 1960 to 2060; 4.5e-9 rad; 3.0e-2 m |
| PF-13 ([#269](https://github.com/ROYIN001/Orbitlab/pull/269)) | `gravity.ts`, `egm2008-20.ts`: EGM2008 to degree and order 20 | a 40-digit evaluation by another recursion | acceleration 4.8e-16 relative (1e-10); potential 2.0e-16 (1e-12); the table equal to the source entry by entry | 373 points; 5.9e-16 and 2.2e-16 |
| PF-14 ([#262](https://github.com/ROYIN001/Orbitlab/pull/262)) | `sun-moon.ts`: ERFA's two series, ported whole | ERFA term by term; JPL DE421 | Moon against ERFA 6.7e-8 m (1e-3 m); against DE421 Moon 0.00286° and Sun 0.00200° (0.01°) | 3,012 instants against ERFA, 2,000 against DE421; all inside the bounds (the worst is not recorded) |
| PF-15 ([#263](https://github.com/ROYIN001/Orbitlab/pull/263)) | `kepler.ts`: one step for every conic | an 80-digit classical solution | 2.8e-6 m and 1.2e-9 m/s (1e-3 m, 1e-7 m/s) over 888 cases, e from 0 to 10 | 1,509 cases; all inside the bounds (the worst is not recorded) |
| PF-16 ([#271](https://github.com/ROYIN001/Orbitlab/pull/271)) | no module: an error budget of 34 rows and reference trajectories for six orbits | Orekit 13.1.9 | the reference tied to the base ingredient by ingredient: Kepler 9.02e-6 m (1e-3 m); field 3.92e-16 (1e-10); Earth-fixed frame 0.524 mas (2 mas); Sun and Moon 0.00128° and 0.000628° (0.01°) | nine trajectories integrated with the base's own modules: all inside their budget rows (below) |

**The check that joins the modules.** The last row's gate is the only place where the modules were used together. An integrator written for the purpose, with the base's frames, field and Sun and Moon series and no Orekit code, started from the reference's states and was compared with them at the end of the span ([PF-16-trajectories.md](PF-16-trajectories.md), "The second review and the gate"):

| Orbit | Force model | Difference | Budget row |
|---|---|---|---|
| low orbit, one day | J2 | 6.69e-3 m | 0.0120 m |
| | the whole field to degree 20 | 6.67e-3 m | 0.0123 m |
| | with the Sun and the Moon | 6.16e-3 m | 0.0724 m |
| | with drag (no radiation pressure) | 5.93e-3 m | 0.594 m |
| GPS orbit, three days | J2 | 4.15e-4 m | 4.74e-3 m |
| | the whole field | 4.12e-4 m | 4.79e-3 m |
| | with the Sun and the Moon | 0.105 m | 5.13 m |

It shares with the reference the initial states, the Earth-orientation values, the GM of the Sun and the Moon and the field's coefficients. It does not cover radiation pressure or four of the six orbits.

**The seats.** Each package had a reference author who never saw the implementation, an implementer who never edited a check, a reviewer that wrote neither, one fix round with a second look, and this session's gate. The reviews of PF-13, PF-14 and PF-15 state that they found no defect in the code. Every review found cases the tests could not see, and each was closed by a new case, recorded in S20's amendments. No bound was loosened after a result was seen; one was moved before the work with the owner's word (amendment 12).

## 3. Each model's class

The classes are the plan's (§2): A, agreement with an independent reference to about 1 % or to the reference's own tolerance; B, within about 1 to 5 %; C, within about 5 to 20 %; D, illustrative.

**No class of the audit has changed.** This is this session's reading; the plan does not say in so many words whether a class moves when a module exists or when the app uses it. A class describes what the app computes, and the app computes today exactly what it computed before the track began. What Phase 1 establishes is narrower and is what §2 shows: for each tier-1 model, the part that is meant to carry it to A exists and agrees with its reference far inside the tolerance of class A. The class is claimed when the app's own answer is measured, at the switch.

| Tier-1 model | Class today (the audit) | The part that exists | What is still needed |
|---|---|---|---|
| Time scales | UTC only; no TAI, TT, TDB | PF-10 | a caller: W-O |
| Reference frames | TEME taken as inertial; no precession or nutation | PF-11 | W-O |
| Earth shape and rotation | a sphere in Launch, WGS-84 in passes | PF-12 | W-L |
| Gravity | J2; zonals to J4 in the propagator; none under thrust in point mass | PF-13 | W-O, W-L |
| Sun and Moon | four separate models; the propagator's 0.45° from the of-date frame | PF-14 | W-O, W-L |
| Integrators, Kepler | a crude fallback for e ≥ 1; no step test in point mass | PF-15; convergence tests of today's integrators | W-L, as W-O's draft proposes: the fallback's callers are all in the flight |
| SGP4/SDP4 | A | TEME to GCRF, in PF-11 | a caller |
| Numerical propagator | C, never checked at state level | PF-16: the budget and the trajectories it will be checked against | W-O |
| Atmosphere, thrust law, equations of motion | A to 86 km and two models above; 14 to 19 % high when throttled in air; point mass B | nothing yet | W-L |

Tier 2 and tier 3 (the Orbit engineer's tools, the four launcher families, the add-ons) are untouched: their packages are Phase 3 and later.

## 4. What was not reached, and why

**Found in today's code and not repaired.** Each was found by a pre-check, a review or the inventory; none was in a package's scope to repair, because every repair moves recorded results and belongs to a switch.

| Finding | Size | Where it goes |
|---|---|---|
| The Kepler fallback for open orbits | 5.8 km off after ten minutes, 61 km after an hour (e = 1.04) | W-L: every caller is in the flight ([S20-WO](../plan/S20-WO.md) §2) |
| The elliptic Kepler path near e = 1 | 29 m at 1 − e = 1e-6; 23 km at 1e-8 | W-L, with the fallback |
| The point-mass step schedule converges at about first order | halving the step moves a flight by 1.27 km at 500 s | W-L |
| The station transfer keeps its first guess when its solver fails, and says nothing | forced: 107 km from the station at arrival against 2.1 km | W-L; pinned as a known defect by PF-04 |
| A second silent fallback of the same kind in the planner | not reached on the flights swept | W-L |
| A Lambert plan solved for two bodies and flown with J2 | 59.5, 15.3 and 28.4 km at three inclinations; the page shows nothing | OE-4; pinned by PF-04 |
| The comment in `src/physics/atmosphere.ts` on the density at 86 km, and six other source comments | wording | carried in PF-03's report for the batch that next edits each file |

**Limits of the evidence.**

- *Four rows of the trajectories cannot judge a propagator as they stand.* Radiation pressure makes noise at the edge of the Earth's shadow in the reference itself (0.047 to 0.14 m) on the two low-perigee orbits. Drag is judged on a level added for it; radiation pressure across a low-orbit shadow edge has no usable row. A remedy (event detection in the reference, or a tighter tolerance) is a change of plan for W-O.
- *The budget's frame term is too optimistic for low orbits.* The 6.7 mm above comes from 0.52 mas between the reference's Earth-fixed frame and the base's, about nine times what the rule estimates for that angle. The rows hold, with about 5 mm left for everything else. No bound was changed. If W-O finds them too tight, the question comes to the owner with these numbers (amendment 19 e).
- *The term-size case of PF-16 is not an independent check.* It compares with a pre-check made with the same library, and for eight of its 52 figures the printed figure's own rounding can take more than half of the 1 %.
- *Three held-out results were not written down.* For PF-12, PF-14 and PF-15 the reports record that the held-out set passed, with its size, and not its worst value. The checkers are in the evidence folder and print it.
- *Three rows of PF-03 still wait.* Rows 22 to 24 (the counts of flights passing in `docs/VALIDATION.md` and `docs/PHYSICS.md`) were left for the track's first heavy and fleet run. That run was made at T-1 and was green; nobody has yet read the counts out of it.
- *The inventory for W-O has had no independent review,* and lists eight things it did not establish.

**Outside the code.**

- *The terms of EGM2008.* The model's own page at the agency was never reached. PF-13 is published on the owner's ruling of 2026-11-28, on what the agency's main site says; `NOTICE.md` says so. If that page is found to say otherwise, the excerpt and the table of PF-13 are what would change.
- *One failed Pages run.* The run that followed PF-13's merge failed on one journey of 48: after a reload the page loaded and then never ran its first line of start-up, with no error text. The next run on the same commit passed and published; the journey passed 20 of 20 on this session's machine and in the run that published PF-16. The cause is not known. Whether it has to do with T-1, which changed how the page's scripts are split the day before, is neither shown nor excluded (HANDOVER-S20 §5, trap 17).

## 5. Decisions waiting for the owner

Nothing blocks the next step.

| | Question | Recommendation |
|---|---|---|
| Now | A small pull request, outside this track and touching only the test harness, that prints the page's console and errors when a journey fails, so that a repeat of the failed run can be diagnosed | do it |
| With W-O's plan | The five questions of [S20-WO](../plan/S20-WO.md) §6: the open-orbit Kepler fallback moves to W-L; one value for the Moon's GM, Apollo's; passes and eclipses keep today's Sun until W-L; heights and latitudes in Orbit change when measured on the ellipsoid, with what the labels say; the re-record table | each comes with numbers when the plan is finished |
| At each switch | The re-record table, and the table of size ceilings: every ceiling stands at the measured size, so a switch that adds code raises ceilings with the owner's signature (D-38) | |
| At the Phase 3 gate | The licence terms of NRLMSIS 2.1 | |
| Standing | GK2's date and scope, which the plan says are set again at the first gate (S20 §9, item 1); the independent science review by a named person (D-55), for which the plan proposes the second agent and the owner's signature on each re-baseline | |

## 6. What it cost

Heavy and fleet runs: one of the four the track may use (at T-1). CI: two rounds per package, three where main moved or an unrelated journey failed. Subagent tokens as the tool reported them, where they were recorded: the first three packages between 420 and 625 thousand each over four seats ([HANDOVER-S20](../HANDOVER-S20.md) §4); PF-16 about 840 thousand over its seats (budget 160, reference 265, two reviews 295, the gate's integration 120), and the inventory for W-O 340 thousand. The figures for PF-13, PF-14, PF-15, PF-03, PF-04 and T-1 were not written down.

## 7. What comes next

1. W-O's work plan, from the draft: today's propagator measured against PF-16's trajectories, the offsets of the two constants, the frame of each caller's state, the size the base adds to the Orbit workers, every bound pre-checked, a reader with no context. Then its questions to the owner.
2. W-L's plan beside it; the two switches may be prepared together and merge one at a time, W-O first.
3. The change fragments of this phase folded into `CHANGELOG.md` and `docs/development/PROGRESS.md`.
4. The three waiting rows of PF-03 read from the heavy and fleet run of T-1.
