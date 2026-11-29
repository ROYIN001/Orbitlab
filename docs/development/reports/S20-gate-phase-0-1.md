# S20: the gate after Phase 0 and Phase 1

The report plan [S20](../plan/S20-physics-foundation.md) §6 asks for when a phase closes: what changed on the site, each model's class with its evidence, what was not reached and why, and the decisions waiting. Written on 2026-11-29 by the session that orchestrates the track, from the package reports and the plan. A seat that wrote none of it then checked it claim by claim against those reports (262 claims; 29 were not plainly supported, and each is corrected here). Where a sentence is this session's reading or opinion and not something a document states, it says so.

## สรุปสำหรับเจ้าของ

- **เฟส 0 และเฟส 1 ครบแล้ว** สิบงาน merge ทั้งหมด: ฐานฟิสิกส์ใหม่หกโมดูล (เวลา กรอบอ้างอิง รูปทรงโลก สนามโน้มถ่วง ดวงอาทิตย์และดวงจันทร์ Kepler) วิถีอ้างอิงสำหรับตรวจตัวคำนวณวงโคจร งานแก้เอกสาร งานวินิจฉัยคำตอบผิดเงียบ และงานลดขนาด
- **หน้าเว็บยังไม่เปลี่ยนสิ่งที่ผู้ใช้อ่าน** ยังไม่มีโค้ดของแอปเรียกใช้ฐานใหม่ สิ่งเดียวที่ถึงผู้ใช้คืองานลดขนาด (T-1): โค้ดในชุดติดตั้งออฟไลน์เล็กลง 4.0 MB และ worker ทั้ง 12 ตัวให้คำตอบเดิมต่อคำขอทดสอบ (ลองเฉพาะ Chromium) แลกกับการโหลดครั้งแรกที่ขอไฟล์มากขึ้น (§1)
- **ระดับความสมจริงของแบบจำลองในแอปยังเท่าเดิมทุกตัว (นี่คือการอ่านของ session แผนไม่ได้เขียนไว้ตรงๆ ว่าระดับขยับเมื่อใด)** เหตุผล: ระดับวัดจากสิ่งที่แอปคำนวณ และแอปยังใช้โค้ดเดิม สิ่งที่เฟสนี้ทำสำเร็จคือ สำหรับแบบจำลองชั้นฐานแปดในสิบเอ็ดตัว ชิ้นส่วนที่จะพาไประดับ A มีอยู่แล้วและตรวจกับแหล่งอ้างอิงอิสระผ่านแล้ว (§2) อีกสามตัว (บรรยากาศ กฎแรงขับ สมการการเคลื่อนที่) ยังไม่มีอะไร เป็นงานของ W-L
- **หลักฐานที่ session เห็นว่าหนักแน่นที่สุด:** อินทิเกรตวงโคจรด้วยโมดูลของฐานใหม่เองโดยไม่ใช้เครื่องมืออ้างอิง แล้วเทียบกับวิถีของ Orekit: ต่างกัน 6 ถึง 7 mm ในหนึ่งวันสำหรับวงโคจรต่ำ และ 0.1 m ในสามวันสำหรับวงโคจร GPS อยู่ในขอบเขตทั้งเก้าแถวที่ลอง ไม่ครอบคลุมแรงดันแสงอาทิตย์และอีกสี่วงโคจร
- **สิ่งที่ยังไปไม่ถึง (§4):** ข้อบกพร่องของโค้ดวันนี้ที่พบระหว่างทางเจ็ดเรื่องยังไม่ได้แก้ (สามเรื่องมีงานรับไว้แล้ว อีกสี่เรื่องยังเป็นข้อเสนอหรือยังไม่มีงานรับ), วิถีอ้างอิงสี่แถวยังใช้ตัดสินไม่ได้, หน้าเงื่อนไขของ EGM2008 ยังไม่มีใครได้อ่าน, journey หนึ่งตัวล้มใน Pages หนึ่งครั้งโดยยังไม่รู้สาเหตุ
- **การตัดสินใจที่รอเจ้าของ (§5):** ตอนนี้ไม่มีข้อใดขวางงาน มีหนึ่งข้อเสนอ (PR เล็กสำหรับวินิจฉัย journey ที่ล้ม) และคำถามห้าข้อของ W-O ที่จะนำมาถามพร้อมตัวเลขเมื่อแผน W-O พร้อม
- **ขั้นต่อไป:** วางแผน W-O โดยละเอียด เป็นการสลับครั้งแรกที่ตัวเลขบนหน้า Orbit จะเปลี่ยน จึงมีตารางก่อนและหลังให้เจ้าของเซ็น

## 1. What changed on the site

Nothing a user reads. No file of the app imports `src/astro`. From the commit before the first package ([#251](https://github.com/ROYIN001/Orbitlab/pull/251)) to main today, no commit touches any file under `src` outside `src/astro` (checked with `git log` on 2026-11-29).

One package changed how the site is built. T-1 ([#268](https://github.com/ROYIN001/Orbitlab/pull/268), report [EQ-8-module-workers.md](EQ-8-module-workers.md)) makes the twelve workers share their code: the offline install's code went from 15,198.5 kB to 11,176.1 kB. One fixed request to each of the twelve built workers, in Chromium, gives the same digests before and after. What it costs and what was not tried:

- The first load asks for 49 files where it asked for 24 before the page is ready, for 18.4 kB more. Once the page has settled it has made 56 requests and 10,092.4 kB where it made 24 and 9,497.2 kB: seven more requests and 576.8 kB that the report reads as the flight worker asking again for chunks the page already fetched, in a context with no cache. That reading was not measured.
- No browser but Chromium was tried. A browser older than the supported set (D-40) is expected not to start the workers; the owner ruled that no fallback is built.
- The held `recheck` journey and the Monte Carlo CSV were not compared between the builds. The heavy and fleet run that went with the package was green and cannot see a change of the build.

Documents changed for readers of the repository: PF-03 brought `docs/PHYSICS.md`, `docs/VALIDATION.md`, `docs/IMPLEMENTATION-STATUS.md` and two numbers of `docs/ROADMAP-PART2-3.md` to the code. None is shown in the app.

## 2. What exists now, and what holds it

Each module is held to a reference that shares no code with the app. The bound is the acceptance bound of the plan or of the package's work plan; the measured value is the worst in the package's fixture. The held-out set is the orchestrating session's own, never shown to the writers and drawn by a different sampler than the fixture's; its checkers are in `tests/fixtures/astro/evidence/`.

| Package | Module | Independent reference | Worst measured against bound | Held-out set |
|---|---|---|---|---|
| PF-12 ([#251](https://github.com/ROYIN001/Orbitlab/pull/251)) | `geodesy.ts`: WGS-84, both directions, the local frame, normal gravity | ERFA; a 40-digit solution for the inverse | position 4.2e-9 m (1e-6 m); latitude 2.2e-16 rad (1e-11 rad); normal gravity 4.5e-13 relative (5e-10) | 4,228 points: 8.3e-9 m, 2.2e-16 rad, round trip 2.5e-8 m (run again for this report) |
| PF-10 ([#254](https://github.com/ROYIN001/Orbitlab/pull/254)) | `time.ts`: UTC, TAI, TT, TDB, UT1, Earth orientation | ERFA | TDB − TT 3.40e-5 s (50e-6 s); UTC to TT 0 (1e-6 s); round trip 2.4e-12 s (1e-6 s) | about 22,800 instants: TDB − TT 3.75e-5 s; one round-trip window at 3.2e-9 s against 3.3e-9 s (S20 amendment 10) |
| PF-11 ([#256](https://github.com/ROYIN001/Orbitlab/pull/256)) | `frames.ts`, `nutation-2000b.ts`: GCRF, ITRF, TEME by IAU 2000B | ERFA; Skyfield | rotation to the full IAU 2006/2000A chain 4.14e-9 rad (9.7e-9 rad, 2 mas); TEME to GCRF against Skyfield 2.14e-2 m (0.2 m) | 405 instants over 1960 to 2060: 4.5e-9 rad; 3.0e-2 m |
| PF-13 ([#269](https://github.com/ROYIN001/Orbitlab/pull/269)) | `gravity.ts`, `egm2008-20.ts`: EGM2008 to degree and order 20 | a 40-digit evaluation by another recursion | acceleration 4.8e-16 relative (1e-10); potential 2.0e-16 (1e-12); the table equal to the source entry by entry | 373 points: 5.9e-16 and 2.2e-16 |
| PF-14 ([#262](https://github.com/ROYIN001/Orbitlab/pull/262)) | `sun-moon.ts`: ERFA's two series, ported whole | ERFA term by term; JPL DE421 | Moon against ERFA 6.7e-8 m (1e-3 m); against DE421 Moon 0.00286° and Sun 0.00200° (0.01°) | 3,012 instants against ERFA and 2,000 against DE421: Moon 0.00415°, Sun 0.00215° (run again for this report) |
| PF-15 ([#263](https://github.com/ROYIN001/Orbitlab/pull/263)) | `kepler.ts`: one step for every conic | an 80-digit classical solution | 2.8e-6 m and 1.2e-9 m/s (1e-3 m, 1e-7 m/s) over 888 cases, e from 0 to 10 | 1,509 cases: 3.05e-5 m, 1.14e-9 m/s (run again for this report) |
| PF-16 ([#271](https://github.com/ROYIN001/Orbitlab/pull/271)) | no module: an error budget of 34 rows and reference trajectories for six orbits | Orekit 13.1.9 | the reference tied to the base ingredient by ingredient: Kepler 9.02e-6 m (1e-3 m); field 3.92e-16 (1e-10); Earth-fixed frame 0.524 mas (2 mas); Sun and Moon 0.00128° and 0.000628° (0.01°) | nine trajectories integrated with the base's own modules: all inside their budget rows (below) |

The reports of PF-12, PF-14 and PF-15 do not record their held-out results. For this report the three checkers were run once on main (2026-11-29): all inside the bounds, with the worst values shown.

**The modules used together to propagate an orbit.** At PF-16's gate an integrator written for the purpose, with the base's frames, field and Sun and Moon series and no Orekit code, started from the reference's states and was compared with them at the end of the span ([PF-16-trajectories.md](PF-16-trajectories.md), "The second review and the gate"). Before it, nothing but Orekit itself had reproduced any level beyond the two-body one.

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

**The seats and the bounds.** Each of the seven module packages had a reference author who never saw the implementation, an implementer who never edited a check (PF-16 has none: it delivers no module), a reviewer that wrote neither, one fix round with a second look, and this session's gate; PF-03, PF-04 and T-1 had the seats their own plans gave them. The reviews of PF-13 and PF-14 state that they found no defect in the code, and PF-15's none in the solver (it found one input, a step beyond about 1e150 s, where the result is NaN; the module's documentation now says so). Each review of a module package, and PF-04's, found something its tests could not see, and each was closed by a new case (S20 amendments 11, 13, 15 to 19; for PF-12, HANDOVER-S20 §5, rule 2).

Bounds were corrected before the work where a pre-check showed them ill-posed (amendments 6, 8, 10 and 12; the last with the owner's word). No acceptance bound of a package was changed after its module's result was seen. One bound of a gate's own held-out check was corrected after a result: PF-10's round trip at one date whose two-part form cannot carry a nanosecond (6.3e-8 s where one step of that form is 9.9e-7 s); the check was corrected, not the module, and the report says so.

## 3. Each model's class

The classes are the plan's (§2): A, agreement with an independent reference to about 1 % or to the reference's own tolerance; B, within about 1 to 5 %; C, within about 5 to 20 %; D, illustrative.

**No class of the audit has changed. This is this session's reading;** the plan does not say in so many words whether a class moves when a module exists or when the app uses it. The reasoning: a class describes what the app computes, and the app computes today what it computed before the track began. What Phase 1 establishes is narrower: for eight of the eleven tier-1 models, the part meant to carry the model to A exists and agrees with its reference far inside the tolerance of class A (§2). For three, nothing exists yet. A class is claimed when the app's own answer is measured, at a switch.

| Tier-1 model | Today (S20 §4, from the audit) | The part that exists | What is still needed |
|---|---|---|---|
| Time scales | UTC only; UT1 for the Earth's rotation in Orbit; no TAI, TT or TDB | PF-10 | a caller: W-O |
| Reference frames | one inertial frame, TEME taken as inertial; no precession or nutation | PF-11 | W-O |
| Earth shape and rotation | a sphere in Launch, WGS-84 in passes | PF-12 | W-L |
| Gravity | J2; zonals to J4 in the propagator; none under thrust in point mass | PF-13 | W-O, W-L |
| Sun and Moon | four separate models; the propagator's 0.45° from the of-date frame | PF-14 | W-O, W-L |
| Integrators, Kepler propagation | RK4 and Dormand–Prince; a crude fallback for e ≥ 1; no step test in point mass | PF-15; convergence tests of today's integrators | a switch of the fallback's callers, all of which are in the flight (W-O's draft proposes W-L; not decided) |
| SGP4/SDP4 | A | TEME to GCRF, in PF-11 | a caller |
| Numerical propagator | C, never checked at state level | PF-16: the budget and the trajectories it will be checked against | W-O |
| Atmosphere | US Standard 1976 to 86 km (A); two models above | nothing yet | W-L |
| Thrust law | exact at full throttle, 14 to 19 % high when throttled in air | nothing yet | W-L |
| Equations of motion | six-DOF A; point mass B | nothing yet | W-L |

Of tier 2 and tier 3 (the Orbit engineer's tools, the four launcher families, the add-ons) no package has merged. One tier-2 row, the lifetime, depends on W-O.

## 4. What was not reached, and why

**Found in today's code and not repaired.** Each was found by a pre-check, a review or the inventory. Six would move recorded results, so they belong to a switch or a later package; the seventh is wording in source files, left because PF-03 edited Markdown only.

| Finding | Size | Where it goes |
|---|---|---|
| The Kepler fallback for open orbits | 5.8 km off after ten minutes, 61 km after an hour (e = 1.04) | proposed for W-L in [S20-WO](../plan/S20-WO.md) §6, question 1; not decided |
| The elliptic Kepler path near e = 1 | 29 m at 1 − e = 1e-6; 23 km at 1e-8; 13,000 km at 1e-10 | open: amendment 14 d left "where the switch should sit" to W-O's plan, and the inventory has since shown that every caller is in the flight; W-O's draft has not taken it up yet |
| The point-mass step schedule converges at about first order | halving the step moves a flight by 1.27 km at 500 s | no package named; it is a finding for W-L's plan |
| The station transfer keeps its first guess when its solver fails; the flight then ends on a propellant failure and nothing names the transfer | forced: 107 km from the station at arrival against 2.1 km | W-L; pinned as a known defect by PF-04 |
| A second fallback of the same kind in the planner | not reached on the flights swept | W-L |
| A Lambert plan solved for two bodies and flown with J2 | 59.5, 15.3 and 28.4 km at three inclinations; the page shows nothing | OE-4; pinned by PF-04 |
| The comment in `src/physics/atmosphere.ts` on the density at 86 km, and six other source comments | wording | carried in PF-03's report for whichever batch next edits each file |

**Limits of the evidence.**

- *Four rows of the trajectories cannot judge a propagator as they stand.* Radiation pressure makes noise at the edge of the Earth's shadow in the reference itself (0.047 to 0.14 m) on the two low-perigee orbits. Drag is judged on a level added for it, and only with the same exponential atmosphere on both sides, so no density model is tested. Radiation pressure across a low-orbit shadow edge has no usable row. The remedy the report names is a change to the reference's integration settings; it was not made, and no package is assigned it: W-O's plan has to decide.
- *The budget's frame term underestimates low orbits.* The 6.7 mm above comes from 0.52 mas between the reference's Earth-fixed frame and the base's, about nine times what the rule estimates for that angle. The rows hold, with about 5 mm left for everything else; a frame using its whole 2 mas allowance would not fit them. No bound was changed (amendment 19 e).
- *The term-size case of PF-16 is not an independent check.* It compares with a pre-check made with the same library, and for eight of its 52 figures the printed figure's own rounding can take more than half of the 1 %.
- *What each module was not checked for,* as its own report lists: the field has no reference point between the reference sphere and 300 km or beyond 35,786 km; the geodesy is checked from −10 km to 40,000 km; the Kepler step is held over many revolutions at two inputs only; the Sun and Moon are sampled at 65 instants over the years 1000 to 3000; outside the span of the Earth-orientation data (before 2019) the Earth's angle is good to 0.9 s of time, about 420 m on the ground; the reference's own Earth-orientation data and GM values were not compared with their issuing bodies; the reference's data archive differs in size from the plan's and its content is taken as the same from the sizes alone.
- *PF-04 swept little.* Its 36 nominal flights are in effect three geometries; the six-DOF ascent, off-nominal flights, other ports and masses and other Lambert transfers were not swept, and no browser run looked at what the user sees.
- *PF-03 left more than its three waiting rows.* Rows 22 to 24 (counts of flights passing, in `docs/VALIDATION.md`, `docs/PHYSICS.md` and `docs/IMPLEMENTATION-STATUS.md`) were left for the track's first heavy and fleet run. That run was made at T-1 and was green; no document records that the counts were read from it, and this session has not read them. Also open: six claims that no test holds (rows 13, 14, 15, 17, 18, 27), one data question (Soyuz-2.1b to low orbit, 8.2 t in the document against 8,670 kg in the vehicle data), and some stale counts the report lists.
- *The inventory for W-O has had no independent review,* and lists ten things it did not establish. The draft built on it is not a plan: it sets no bound, and its §5 lists eight checks to make first.
- *W-L starts from a parked branch* that was 82 commits behind main when read on 2026-11-26, with seven files in conflict and, by design, 81 default-suite files and 29 heavy tests failing until the re-record; guidance in the geodetic frame, the published exit areas, the historical vehicles and the close-out are not done on it (S20 §5.3).

**Outside the code.**

- *The terms of EGM2008.* The model's own page at the agency was never reached. PF-13 is published on the owner's ruling of 2026-11-28, on what the agency's main site says; `NOTICE.md` says so. If that page is found to say otherwise, the excerpt and the table of PF-13 are what would change.
- *One failed Pages run.* The run that followed PF-13's merge failed on one journey of 48: after a reload the page loaded and then never ran its first line of start-up, with no error text. The scheduled run on the same commit passed and published, and the journey passed 20 of 20 on this session's machine. The run that published PF-16 was green in every job. The cause is not known: the reader of the log judged a stalled runner or browser the best fit and could not exclude a defect of the app that shows only sometimes; whether it has to do with T-1, which changed how the page's scripts are split the day before, is neither shown nor excluded (HANDOVER-S20 §5, trap 17).

## 5. Decisions waiting for the owner

Nothing blocks the next step. The recommendations are this session's.

| | Question | Recommendation |
|---|---|---|
| Now | A small pull request, outside this track and touching only the test harness, that prints the page's console and errors when a journey fails, so that a repeat of the failed run can be diagnosed | do it |
| With W-O's plan | The five questions of [S20-WO](../plan/S20-WO.md) §6: the open-orbit Kepler fallback moves to W-L; one value for the Moon's GM, Apollo's; passes and eclipses keep today's Sun until W-L; heights and latitudes in Orbit change when measured on the ellipsoid, with what the labels say; the re-record table | each comes with numbers when the plan is finished |
| At each switch | The re-record table, and the table of size ceilings: every ceiling stands at the measured size, so a switch that adds code raises ceilings with the owner's signature (D-38) | |
| At the Phase 3 gate | The licence terms of NRLMSIS 2.1 | |
| At a gate | GK2's date and scope, which the plan says are set again at the first gate (S20 §9, item 1) | |

## 6. What it cost

Heavy and fleet runs: one of the four the track may use (at T-1). CI: two green rounds per package, the package and its fragment, as the merge messages record; PF-03 one green round and one cancelled by the push that followed it; PF-12 and PF-10 a third (main had moved; an unrelated journey had failed); T-1 three more that were red by design before the budget file could change.

Subagent tokens, as the tool reported them to the orchestrating session. For the first three packages they are in [HANDOVER-S20](../HANDOVER-S20.md) §4: between 420 and 625 thousand each over four seats. Recorded here for the first time, from this session's own tool reports: PF-16 about 840 thousand (budget 160, reference 265, two reviews 295, the gate's integration 120); the inventory for W-O 340 thousand; this report 540 thousand (gathering 260, the claim-by-claim check 280). The figures for PF-13, PF-14, PF-15, PF-03, PF-04 and T-1 were not kept.

## 7. What comes next

1. W-O's work plan, from the draft: today's propagator measured against PF-16's trajectories, the offsets of the two constants, the frame of each caller's state, the size the base adds to the Orbit workers, every bound pre-checked, a reader with no context. Then its questions to the owner.
2. W-L's plan beside it; the two switches may be prepared together and merge one at a time, W-O first.
3. The change fragments of this phase folded as `changes/README.md` describes.
4. The three waiting rows of PF-03 read from the heavy and fleet run of T-1.
