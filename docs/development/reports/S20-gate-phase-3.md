# S20 Phase 3 — the engineer's tools in Orbit

**Phase 3 assessment, 24 December 2026.** [S20 §6](../plan/S20-physics-foundation.md) asks each gate for what changed on the site, each model's class with its evidence, what was not reached and why, and the decisions waiting. This follows the [Phase 2 report](S20-gate-phase-2.md). It is written on main `3217ffbc`, by a session that built none of the tools, from the package reports, the plans, DECISIONS and GitHub. What that session checked for itself is in §4.

> **Closed on 24 December 2026.** The owner took the first option of all four questions of §5 ("ทำให้เสร็จเลย", [DECISIONS](../../DECISIONS.md)). Items 1 and 2 of §3 are the package [S20-3B-followup](../plan/S20-3B-followup.md). The text below is the report as it was put to the owner.

## สรุปสำหรับเจ้าของ

- **เครื่องมือครบทั้ง 9 ชิ้น (OE-1 ถึง OE-9) และขึ้นเว็บจริงแล้ว** อยู่ในหน้า Orbit ระดับ Engineer ชิ้นสุดท้ายขึ้นเว็บเมื่อ 23 ธ.ค. และจุดที่พบตอนทดสอบเว็บจริงแก้แล้ว ขึ้นเว็บ 24 ธ.ค. (§1)
- **ตัวเลขเดิมที่ขยับมีสองเรื่อง คุณอนุมัติแล้วทั้งคู่:** แผนนัดพบเมื่อเปิด J2 (เดิมพลาดเป้า 15 ถึง 60 km ตอนนี้ไม่ถึง 8 mm) และความเอียงของวงโคจร sun-synchronous ที่เพิ่มราว 0.02° ทั้งแอป
- **ความแม่น:** ทุกเครื่องมือตรวจกับแหล่งอ้างอิงอิสระแล้วและผ่านเกณฑ์ที่ตั้งไว้ในแผนงานของตัวเอง แต่เกือบทั้งหมดเป็นการเทียบแบบจำลองกับแบบจำลอง ที่เทียบกับวัตถุจริงมีเรื่องเดียวคืออายุวงโคจรจากประวัติ: วันตกจริงอยู่ในช่วงที่ทำนาย 285 จาก 306 ครั้ง (93 %) บนวัตถุ 40 ชิ้นที่กันไว้ (§2)
- **ยังไม่ครบตามที่แผนเขียนไว้ 4 เรื่อง (§3):**
  1. OE-8 ยังไม่หาค่าแรงต้านอากาศและแรงดันแสงอาทิตย์จากข้อมูล ใช้ค่าคงที่แทน
  2. OE-7 ยังเริ่มจากข้อความเตือนการเข้าใกล้ (CDM) หรือจากผลของ OE-8 ไม่ได้ ทั้งที่คุณเลือกให้มี
  3. โอกาสชนที่คิดจากชุดค่าวงโคจรยังใช้ตารางค่าประมาณตามชนิดวงโคจร จึงยังอยู่ระดับ D
  4. เกณฑ์รับของ OE-9 ข้อหนึ่ง (ตัวอย่าง 11-2 ในหนังสือของ Vallado) ไม่เคยได้ลองเพราะไม่มีหนังสือ และข้อของ Sentinel-2 ทำตามตัวอักษรไม่ได้
- **ข้อเสนอ:** ปิดเฟส 3 โดยบันทึกสี่เรื่องนี้เป็นงานค้างที่มีชื่อ แล้วทำงานต่อสั้น ๆ หนึ่งชุด (ข้อ 1 และ 2) ก่อนวางแผนเฟส 5
- **รอคุณตัดสิน 4 ข้อ อยู่ใน §5**

The English text below says everything this summary says.

## 1. What changed on the site

Stage 3A wrote four engines that nothing called: the calendar and state views ([#307](https://github.com/ROYIN001/Orbitlab/pull/307)), Lambert ([#309](https://github.com/ROYIN001/Orbitlab/pull/309)), relative motion ([#311](https://github.com/ROYIN001/Orbitlab/pull/311)) and orbit messages ([#313](https://github.com/ROYIN001/Orbitlab/pull/313)). Stage 3B put the nine tools on the page. All are at the Engineer level, in Thai, English and Russian. All but OE-9's solver, which is part of the playground, load on demand and calculate in one shared worker.

| Tool | What a user can do now | Merged | First published by |
|---|---|---|---|
| [OE-2](3B-OE2.md) | Read one state in GCRF, EME2000, TEME, ITRF and as a geodetic point, with UTC, UT1, TAI and TT | [#317](https://github.com/ROYIN001/Orbitlab/pull/317), 13 Dec | [49179292936](https://github.com/ROYIN001/Orbitlab/actions/runs/49179292936) |
| [OE-1](3B-OE1.md) | Fly an orbit numerically with chosen forces, beside Kepler and SGP4 | [#318](https://github.com/ROYIN001/Orbitlab/pull/318), 14 Dec | [49237864673](https://github.com/ROYIN001/Orbitlab/actions/runs/49237864673) |
| [OE-3](3B-OE3.md) | Open and save OEM and OPM files (KVN), and CSV with inputs and sources | [#319](https://github.com/ROYIN001/Orbitlab/pull/319), 14 Dec | [49266697358](https://github.com/ROYIN001/Orbitlab/actions/runs/49266697358) |
| [OE-5](3B-OE5.md) | Compare Lambert transfers of several turns, both ways round, out of plane, with perturbations and finite burns | [#321](https://github.com/ROYIN001/Orbitlab/pull/321), 15 Dec | [49607717757](https://github.com/ROYIN001/Orbitlab/actions/runs/49607717757) |
| [OE-6](3B-OE6.md) | Watch two craft move relative to each other, with the linear models beside the two-body path | [#322](https://github.com/ROYIN001/Orbitlab/pull/322), 15 Dec | [49677759322](https://github.com/ROYIN001/Orbitlab/actions/runs/49677759322) |
| [OE-4](3B-OE4.md) | Fly a plan with finite burns, aim at a target in another plane, and get a rendezvous corrected for J2 | [#324](https://github.com/ROYIN001/Orbitlab/pull/324), 16 Dec | [49827813163](https://github.com/ROYIN001/Orbitlab/actions/runs/49827813163) |
| [OE-7](3B-OE7-tool.md) | Carry a position uncertainty along an orbit, from typed figures or the object's own element sets | [#336](https://github.com/ROYIN001/Orbitlab/pull/336), 17 Dec | [50150048397](https://github.com/ROYIN001/Orbitlab/actions/runs/50150048397) |
| [OE-8](3B-OE8-tool.md) | Find an orbit from positions, angles, range and range rate, with its uncertainty and residuals | [#343](https://github.com/ROYIN001/Orbitlab/pull/343), 18 Dec | [50373545397](https://github.com/ROYIN001/Orbitlab/actions/runs/50373545397) |
| OE-9, [the solver](3B-OE9-callers.md) | Sun-synchronous and repeating orbits on one closer model, in Orbit, Build and Launch | [#348](https://github.com/ROYIN001/Orbitlab/pull/348), 23 Dec | [51339757829](https://github.com/ROYIN001/Orbitlab/actions/runs/51339757829) |
| OE-9, [the lifetime](3B-OE9-history-screen.md) | Say when an object should come down, as a window, from up to a year of its own element sets | [#352](https://github.com/ROYIN001/Orbitlab/pull/352), 23 Dec | [51392210468](https://github.com/ROYIN001/Orbitlab/actions/runs/51392210468) |

The published tools were then [tested on the site](3B-OE-live-test.md) on 23 December. Their figures agreed with independent ones. How three of them behaved with slow data, wrong data and an object about to fall did not hold up, and was mended in [#358](https://github.com/ROYIN001/Orbitlab/pull/358), published by [51572010221](https://github.com/ROYIN001/Orbitlab/actions/runs/51572010221).

**Figures that existed before and moved.** Two groups, each with a before-and-after table the owner approved.

- **The rendezvous plan and its grid with J2 on** (OE-4, "อนุมัติร่างและผลก่อน–หลัง J2", 16 December). The three plans that [PF-04](PF-04-silent-answers.md) found 15 to 60 km off their target now arrive within 8 mm in the same model. With J2 off nothing moved, byte for byte.
- **Sun-synchronous and repeating orbits, and the drift Orbit draws** (OE-9 step 2, 22 December). Inclinations are 0.023° to 0.024° higher from 400 to 2,000 km. A Landsat cycle misses its first track by 0.20 km where it missed by 4.15 km. One cycle is slightly worse: 15 turns in a day at 51.6°, 0.12 km where it was 0.05 km. Two flight fingerprints were recorded again and the 21 vehicles' Sun-synchronous flights end as before. Four transfer costs, 0.002 to 0.27 m/s, had been left out of the table and were approved on 23 December.

The plan had put figures that move into one batch, 3C, at the end of the phase. They moved with their own tools instead, on the owner's answers. No separate 3C remains except the row named in §3, item 3.

## 2. What the evidence supports

The classes are the plan's ([S20 §2](../plan/S20-physics-foundation.md)): A, agreement with an independent reference to about 1 % or to the reference's own tolerance; B, about 1 to 5 %; C, about 5 to 20 %; D, illustrative. As in the Phase 2 report, **A-level evidence** applies only to the stated part and comparison. The last column is this session's reading. No independent audit has classed these tools.

| Model | Before | Evidence from this phase | Reading |
|---|---|---|---|
| Repeat and Sun-synchronous solvers | B | Landsat's design inclination 98.2096° met. In the pre-check the fuller model lies within 0.011° of five satellites' own element sets. The reference engine agrees with Orekit's own answers within 0.05 m and 0.00003° | A-level evidence for the inclination and the node. B kept for the playground: no drag, Sun or Moon, and the closed answer misses a cycle by up to 0.5 km |
| Maneuver planner, Lambert, finite burns | B | Ten Orekit endpoints within 0.02 mm. 18 complete sequences replayed in Orekit within 1 mm. Lambert against 868 many-digit answer slots | A-level evidence for the arithmetic under the stated forces. B kept: fixed thrust direction, no steering or engine transients |
| Relative motion | new | 84 instants of 12 cases against an 80-digit calculation, all inside the brief's limits | A-level evidence for the linear models. The tool shows where they stop being true: 109.7 m after one turn from a 1 km offset |
| Numerical orbit on the page | A-level states, C in real low orbits | The page calls the Phase 2 propagator. Nothing new was compared with a real object | Unchanged |
| Position uncertainty, carried (OE-7) | none | The transition matrix within 2 parts in 10⁹ of Orekit under gravity alone. The covariance within 6.5 parts in 10¹⁰. The curved correction within 5 % of 400,000 samples while the cloud is under a tenth of the radius | A-level evidence for the carrying. No class for the starting figures: they are the user's, or the scatter of old sets, which cannot see an error all sets share |
| Uncertainty by class of orbit, collision probability from element sets | D | Not touched | D |
| Orbit from observations (OE-8) | none | Within 0.0062 of its formal sigma of Orekit's estimator on the same data. With made-up noise the real error matches the sigma it states | A-level evidence on made-up observations. No class for real ones: no real tracking data was tried |
| Lifetime from an object's own history | none | 40 objects kept closed and opened once. With the Sun as measured, 146 of 153 predictions within 20 % of the time left, where one element set gives 90. With the Sun forecast, the window holds the real day in 285 of 306 | C, now held by real objects no one had tuned to. The strongest evidence of the phase, and spent: that half cannot judge a later change |
| Lifetime from size and mass, re-entry panel | C | Figures unchanged. The bias now stands beside every life the app shows | C. Spheres still come down 1 to 26 % early |

**The atmosphere.** NRLMSIS 2.1 was accepted on 21 December, tried on the same objects and set aside on 23 December ("คงรุ่นเดิมแต่บันทึกเป็นเงื่อนไขไว้สำหรับเปิดทางแก้ไขในอนาคต"). It is better on the spheres and worse on NAPA-2 (57 % long against 18 %). The conditions for looking again are in [S20-3B-OE9 §10](../plan/S20-3B-OE9.md).

**The inherited acceptance** ([S20-phase3 §1](../plan/S20-phase3.md)).

| Item | State |
|---|---|
| M-ORBIT-020, Lambert (OE-5) | Met. The 72 answers of before are the same bits, and the 48 blank cases are all classed. The tool tells "no unique plane" and "below the least time" from "unverified" |
| M-ORBIT-021, finite burns (OE-4) | Met in the form the owner approved, "อนุมัติให้แยกตรวจทั้งสองกรณีและระบุแหล่งที่มาตามจริง". The Curtis example found is not a transfer to geostationary orbit, so that transfer is a benchmark of its own |
| M-ORBIT-022, numerical orbit (OE-1) | Met. Seven days with every force take about 1.5 s. One 70 ms stall was seen in a run beside other tests |
| M-ORBIT-019, second-order solver (OE-9) | **Met in part.** See §3, item 4 |
| M-ORBIT-023, lifetime and re-entry | Met with the model kept: the choice recorded, the checks rerun in Phase 2, the bias shown. The 80 % mark at 5 days is still missed by one object, 79 of 100, and was not loosened |

## 3. What was not reached, and why

**Parts of the plan that are missing.**

1. **OE-8 does not fit drag or radiation.** S20 §5.4 asks for "batch least squares … with drag and radiation coefficients". The tool fits position and velocity only and takes C_D 2.2 and C_R 1.3 as given (`src/orbit/oe-determine.ts`). The brief put the coefficients off at each task ([S20-3B-OE8](../plan/S20-3B-OE8.md) §6 to §9). For radiation there is a real obstacle: Orekit's own matrix disagrees with itself by more than 1 part in 10⁴ through the Earth's shadow. For drag there is none on record.
2. **OE-7 has two of its four sources.** The owner chose a conjunction message, typed figures, OE-8's result and the object's own sets (16 December). The first and third are listed on the page as "not available yet". OE-8 did not exist when OE-7 was built. It does now.
3. **The collision probability from element sets still uses the table by class of orbit.** `src/orbit/screening.ts` calls `uncertaintyAt` for both objects. S20 §4 gives this D-class model to OE-7, and S20-phase3 §3C listed the change. No package took it up.
4. **Two of M-ORBIT-019's checks.** Vallado's Example 11-2 was never tried: [the pre-check](3B-OE9-precheck.md) says the book was not at hand, and no later report returns to it. "Within 0.01° of the published inclination" holds for Landsat and cannot hold for Sentinel-2, whose page says 98.62° while its three satellites fly 98.57°. The model gives 98.57°. The pre-check proposed judging Sentinel-2 by its own sets. DECISIONS has no entry of the owner being asked about either.

**Limits of what was built.**

- **Hardly any real data.** OE-7's histories and OE-8's observations are made up. The repository has no year of sets of a quiet object under known tracking, and no real pass from a station.
- **A nearly circular, inclined orbit** (eccentricity just above 10⁻¹⁰) can still be drawn some 100 m from its place. It is older than this phase and written in [VALIDATION §5](../../VALIDATION.md).
- **The tool for lifetimes cannot see** an engine that makes up for the drag evenly while the orbit falls less than 5 km a year.
- **Six smaller points** of the live test are listed in [its report](3B-OE-live-test.md), "What is left". The first touches Launch: the Electron flight of Watch can take the orbital plane of the day before. Its mend is in `src/physics` and waits for a change that runs the heavy suite.
- **Not taken up:** R-13, R-17 and R-20 of [VALIDATION's register](../../VALIDATION.md), which the draft plan said this phase meets. No report of the phase names them. Files kept per profile (M-ORBIT-009) stay with ED-MIL-1, as planned.
- **No phone, tablet or browser at the minimum version** was tried. The browser checks ran on current engines on a desktop machine.

**The records are behind.** At this gate 79 change fragments wait to be folded, the register still shows M-ORBIT-019 to -023 as `open`, and `IMPLEMENTATION-STATUS.md` was last brought up to date on 25 November. This pull request adds the tools to that page and the state to HANDOVER-S20. It folds nothing.

## 4. Checks

**At this gate, by this session.** On main `3217ffbc`, Node 22.23.3: the 37 unit files of the tools and their engines (`tests/oe*.test.ts`, `tests/astro-tools-*.test.ts`), 860 of 860. The code was read for §3, items 1 to 3. The `publish` job of each run in §1 was read on GitHub and had succeeded. The references were not generated again and no held-out set of this session's own was made. The two gates before this one had such sets, or named who did.

**CI and the long suites.** Main's tree equals `fe30a960`, on which [CI 51618755847](https://github.com/ROYIN001/Orbitlab/actions/runs/51618755847) and [heavy and fleet run 51618761761](https://github.com/ROYIN001/Orbitlab/actions/runs/51618761761) passed, all 45 jobs of the latter. So the long suites cover all of Phase 3 as it stands.

**How the packages were held.** Each engine had a reference that shares no code with it, and each pull request at least one independent reviewer. In stage 3A and from OE-7 on, the reference author never saw the module, and the orchestrating session kept cases of its own. The tools between them did not all have that seat: OE-4's reference was written by the session that then built the tool, in that order, and OE-6's added reference went in with the job in one commit.

**Runs.** The plan allowed heavy and fleet four times in the whole track. Phase 3 used nine, one for each of OE-1 to OE-8 and one for OE-9's solver, each allowed by the owner and each green at its first try.

**Publishing.** Five merges of the tools did not publish on their own first run (OE-6 and its follow-up, OE-7, OE-8, OE-9's solver). The causes: a journey that read a table before it was filled (OE-6), unit cases or a job over their time limits on a slow runner (the follow-up, OE-7, OE-8), and a journey that depended on the hour of the day (OE-9). Each was published by a later run within a day.

**Size.** The whole offline copy stayed under its ceiling of 12,706 kB to the end of OE-9. Inside it, code went from a ceiling of 11,362 to 11,436 kB, and the new shared worker has one of 32 kB. The owner lifted the ceilings as a stop for the whole repository on 16 December. They are still measured.

## 5. Decisions waiting

No answer here blocks Phase 4, whose last step, LV-4, does not lean on Phase 3.

1. **Close Phase 3?** ก. close it, with items 1 to 4 of §3 kept as named work (recommended) / ข. keep it open until items 1 and 2 are done.
2. **The follow-up package.** ก. one small package: OE-8's result as a source for OE-7, conjunction messages as a source, and drag as a fitted value in OE-8, with radiation left out by name until a reference exists (recommended) / ข. only the two sources / ค. none of it now.
3. **The collision probability from element sets.** ก. leave the table, labelled an estimate as today, until item 2's work is in (recommended) / ข. move it now, with a before-and-after table.
4. **OE-9's two checks.** ก. accept the Orekit comparison in place of Example 11-2, and Sentinel-2 judged by its own element sets (recommended) / ข. the owner supplies the page of the book and the example is run.

**Next.** S20 §5.6 has Phase 5 planned at this gate. It is not planned here: it needs its own inventory, and Phase 4's gate is close. Its list is in S20 §4: payload rating and launcher sizing, the satellite designer's C rows, booster recovery and crew escape, wind, failures, Monte Carlo as statistics, and six-DOF for custom vehicles. S20 §9 also asks for GK2's scope and date again. This report sets neither.
