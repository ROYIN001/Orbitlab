# S20 Phase 2 — Orbit and Launch on the shared physics base

**Phase 2 assessment, 13 December 2026.** [S20 §6](../plan/S20-physics-foundation.md) calls for the changes a user can see, the evidence for each model's class, the gaps and the decisions waiting. This follows the [Phase 0 and 1 report](S20-gate-phase-0-1.md). The two switches are at different stages. This report records the measurements for [W-L, PR #304](https://github.com/ROYIN001/Orbitlab/pull/304) after the owner signed its [before-and-after table](W-L-rerecord.md) and requested correction of the T02 differences after investigation.

## สรุปสำหรับเจ้าของ

- **2A เสร็จแล้ว** หน้า Orbit ใช้ฐานคำนวณวงโคจรใหม่และอ่านความสูงกับละติจูดจากทรงรีโลกในจุดที่ระบุไว้ใน §1 หลังตรวจงานพบและแก้ข้อผิดพลาดที่ทำให้อายุของวงโคจรเดียวกันขึ้นกับจุดที่เริ่มคำนวณ ผลคำนวณอายุห้ากรณีต่างจาก Orekit ไม่เกิน 0.25% แต่เมื่อเทียบกับวัตถุจริงทั้งเจ็ดลูก แบบจำลองยังทำนายว่าตกเร็วกว่าจริงราว 1–26%
- **2B ลงนามแล้วและแก้ผลตรวจซ้ำแล้ว** รุ่นที่วัดใช้ฐานเวลา ตำแหน่งบนโลก สนามโน้มถ่วง และบรรยากาศร่วมกับ Orbit เมื่อหาคำตอบการนัดพบไม่ได้ ระบบจะแจ้งผู้เรียนและไม่บินตามค่าที่เดาไว้ ผู้ตรวจอิสระสองคนตรวจทั้งตารางและคอมมิตที่บันทึกค่าตามตารางแล้ว (§4)
- **ความแม่นของเที่ยวบินยังอยู่ระดับ C สำหรับการเรียนรู้** เกณฑ์เดิมของลำดับเหตุการณ์ 12 ภารกิจให้ผลตรงเกณฑ์น้อยลงสามค่าทั้งสองแบบจำลอง (§2) บท 5.3 ให้ผู้เรียนอ่านคาบ 95.21 นาทีแล้วเทียบกับ 96.2 นาทีของจริง คะแนนการอ่านค่าจากจอกับการไปถึงเป้าหมายของเที่ยวบินวัดคนละเรื่อง
- **[ผลหลังแก้](W-L-engine-comparison.md)** Node และ Chromium ให้เวลาและ Δv ตรงกันทุกหลักบนข้อมูลทั้งสองชุด ผลตรวจตรงกันทั้งหกบันทึก คงเกณฑ์เดิมทั้งหมด ดูรอบยืนยันและผลตรวจอิสระของ [PR #304](https://github.com/ROYIN001/Orbitlab/pull/304) ใน §4
- **ขั้นถัดไปคือ 3B** ตัวคำนวณสี่ชุดของ 3A รวมเข้าโครงการแล้ว การต่อเข้าหน้า Orbit ระดับวิศวกรยังไม่ได้เริ่ม เสนอให้เริ่มด้วยกรอบอ้างอิงและเวลา (OE-2) หลังรวม 2B และรายงานผลปิดเฟส

## 1. What changes on the site

### 2A · Orbit

[W-O, PR #287](https://github.com/ROYIN001/Orbitlab/pull/287) merged as `d61d9654`. Its publication is recorded on the later `4f8c52f7` in [HANDOVER-S20](../HANDOVER-S20.md) and [Pages run 46764630159](https://github.com/ROYIN001/Orbitlab/actions/runs/46764630159).

- Lifetime, re-entry and related design calculations use [the new propagator](W-O-task2.md) in `src/astro/propagate`. The [caller inventory](W-O-task3.md) shows where Orbit's live heights and latitudes became geodetic. The readouts use WGS-84 through 40,000 km. Higher up the helper uses geocentric latitude and height above the equatorial radius. Perigee, apogee and the re-entry threshold retain their radial definitions.
- The [2 December audit](physics-audit-2026-12-02.md) found the default lifetime method was treating instantaneous elements as mean elements. One orbit gave 145–184 days depending on the starting point. [PA-T](PA-T-tests.md) strengthened the tests, [PA-R](PA-R-drag-reference.md) supplied an independent drag comparison, and [PA-P, PR #300](https://github.com/ROYIN001/Orbitlab/pull/300) corrected the mean method. The [second PA-P table](PA-P-rerecord-2.md) supersedes the first. Engineer tools use Earth-orientation data under the [2 December decisions](../../DECISIONS.md). Stored lesson and re-check answers keep a reproducible convention.
- The [W-O record review](W-O-rerecord-summary.md) and [PA-D account of Appendix A](PA-P-propagator.md) distinguish the two successful heavy and fleet runs from the gaps in the procedure. W-O repeated the held-out cases and has no independent count of headline results reproduced. Rows 5 and 6 ended with looser allowances than the signed wording, and the saved design in row 3 still reported `differs` after PA-P. The review documents those differences without changing the records.

### 2B · Launch and the remaining Orbit callers

These are changes in the [measured source at `8669c5ce`](https://github.com/ROYIN001/Orbitlab/tree/8669c5ceb40dcfabdfd217712806e8ca26cb0569) and the [signed records and lesson texts](W-L-rerecord.md). The [implementation report](W-L-report.md) separates the changes in Task 3 (a)–(k).

- The flight and the map use the ellipsoid. Launch uses Earth-orientation data where available, the shared gravity field, the standard lower atmosphere and the shared upper-atmosphere model. Historical flights retain the UT1 = UTC convention where the table is unavailable.
- Launch and Orbit now use the same true Sun for the local time of the ascending node. This can change the node shown for a saved design. For example, the THEOS-2 example at 12:00 UTC on 26 September moves from 339.0569° to 336.8937°.
- The station transfer and its planner now warn the learner and leave the transfer incomplete when their solvers fail, addressing the two fallbacks identified by [PF-04](PF-04-silent-answers.md). The separate mismatch in Orbit's Lambert planner remains for OE-4.
- In self-study, Sputnik 5.3 keeps the off-target result visible. Lesson 1.4 uses 17.5 t as the passing example and records the miss at 18 t. Curriculum packs and the re-check UI remain hidden under `TEACHER_TOOLS = false`. In the [lesson table](W-L-rerecord.md), the A1 and R2 checks grade the displayed values with their existing tolerances. P6's 67.222 s difference still exceeds 60 s.

## 2. What the evidence supports

Under [S20 §§2 and 4](../plan/S20-physics-foundation.md), A requires an independent reference at about 1% or its own tolerance, B allows moderate simplifications at about 1–5%, C is educational and D illustrative. A fitted case cannot establish a higher class without an independent held-out comparison. The following is a reading of the [26 November audit](physics-audit-2026-11-26.md), the [2 December audit](physics-audit-2026-12-02.md) and the linked package reports. **A-level evidence** below applies only to the stated component and comparison. The December audit predates W-L. Where a replacement lacks a new independent assessment, the table explicitly identifies the earlier class.

| Shared model | Class and scope of the evidence |
|---|---|
| Time scales | A-level evidence for [PF-10](PF-10-time.md). The December audit reports exact agreement with ERFA at 6,000 instants. Data coverage and forecast flags remain limits in R-23. |
| Reference frames | A-level evidence for [PF-11](PF-11-frames.md) rotations. The audit reports 0.84 mas against the full IAU chain. The constant rotation rate in the velocity conversion has a separate error, R-23. |
| Earth shape and rotation | The old Launch combination was B. [PF-12](PF-12-geodesy.md) has A-level evidence for geodesy, with 2 × 10⁻¹⁶ rad against high-precision arithmetic in the audit. Accuracy of the rotating frame also depends on the date and data supplied. |
| Gravity | A-level evidence for the [PF-13](PF-13-gravity.md) field evaluation, checked by independent recursion. W-L uses EGM2008 to degree and order 20. The field is tide-free. |
| Sun and Moon | A-level evidence for [PF-14](PF-14-sun-moon.md) within its tested range. Audit differences from DE421 were 0.0022° for the Sun and 0.0046° for the Moon. |
| Atmosphere | A for US Standard 1976 below 86 km as a standard. The earlier Launch model above it was B. [PA-R](PA-R-drag-reference.md) gives A-level evidence for the NRLMSISE-00 implementation against the NRL Fortran release at 400 points. Actual upper-air density remains a limitation on predictions. |
| Integrators and Kepler | A-level evidence for the [PF-15](PF-15-kepler.md) reference cases including a Kepler error of 2 μm in a day in the audit. W-L uses the universal solver for open orbits. [PA-T](PA-T-tests.md) checks DOP853 at a common gravitational constant. The full flight schedule is a separate comparison below. |
| SGP4/SDP4 | A in the November audit, R01, against the Vallado reference set of 666 state lines. This class belongs to the standard propagation and the audited conversion. |
| Numerical propagator | A-level evidence for the tested Cowell states under matched forces. [W-O Task 2](W-O-task2.md) reports a worst ratio of 0.559 of a [PF-16](PF-16-trajectories.md) bound. Real low-orbit states below about 500 km, lifetime and re-entry remain C under the December audit's criterion. |
| Thrust law | The November audit rated the law B and propulsion overall C. W-L replaces the throttle treatment and records the sources in [Task 2 and Task 3 (g)](W-L-report.md). The component checks alone give no new flight-based class. |
| Equations of motion | The November integration grades were A for six-DOF and B for point mass. The fixed-cadence RK4 checks meet their limits in [VALIDATION §10](../../VALIDATION.md). The full point-mass schedule still misses a convergence check. Whole-flight performance remains C. |

**Against reference trajectories and against observations.** [PA-P §6](PA-P-rerecord-2.md) reports agreement within 0.25% on five held-out Orekit lifetimes and within 3% on 62 comparisons with the app's Cowell method. Against observations all seven spheres came down later than predicted. From a first element set the number of stages inside the ±20% window fell from 33 to 31 of 66. On the separate 100-object test the counts were 80, 85 and 79 at 30, 10 and 5 days. The last misses the 80% criterion by one object. [VALIDATION R-01](../../VALIDATION.md) keeps the bias open.

**Against flight data.** These are counts of measurements within the original limits from the [W-L comparison](W-L-rerecord.md) and [VALIDATION §10](../../VALIDATION.md). Matching an updated fingerprint only establishes repeatability.

| Comparison | Before W-L | W-L measurement |
|---|---:|---:|
| Falcon 9, point mass | 50/66 | 50/66 |
| Falcon 9, six-DOF | 55/66 | 53/66 |
| 12 mission timelines, point mass | 76/108 | 73/108 |
| 12 mission timelines, six-DOF | 72/108 | 69/108 |

The unchanged count in the first row hides one new miss and one recovered measurement. Both models lack the announced pair of orbital heights for Progress MS-19. Freedom 7's landing and Vostok-1's six-DOF return also miss their original limits.

**Other models retain their last audited classes.** The [November audit](physics-audit-2026-11-26.md) and [S20 §4](../plan/S20-physics-foundation.md) give A for pass and eclipse geometry and collision probability from a conjunction message, B for the playground, repeat and sun-synchronous solvers, maneuver planner, screening geometry, PEG/IGM, navigation model and staging budgets. Standard guidance, vehicle data, aerodynamics, payload rating, recovery and escape remain C. The satellite designer spans A–C. Station flight spans C–D. Wind scenarios, failure thresholds, vehicle statistics inferred from Monte Carlo, custom six-DOF vehicles, five satellite templates and uncertainty or collision probability inferred from element sets remain D. Phase 2 supplies no independent reassessment of those classes.

## 3. What remains and why

- **Decision timing.** At 500 s, halving the whole point-mass step gives a 1,464.05 m position difference. Halving it again gives 1,557.77 m. Changing the step also changes how often the model makes decisions. Holding that cadence fixed gives a different test in which RK4 meets the 5 cm and 2 mm limits. [R-23](../../VALIDATION.md) and the [step study](W-L-measure-steps.md) leave whole-flight convergence for a separate package under the owner's answer 27.
- **Cross-engine agreement.** Node and Chromium agree on all six results within the existing per-field limits on each dataset. The original differences of 6.594e-11 s and 3.616e-10 m/s exceeded both historical maxima. With scoped arithmetic they are zero on both datasets. Both engines find two additional discrepancies on the refreshed data. No learner's pass/fail verdict changes. The [comparison](W-L-engine-comparison.md) measures the calculation alone. The teaching tools remain held.
- **Speed and size.** The [Task 3 measurements](W-L-report.md) cost 7.0–7.1 times the baseline in the unit probes and 3.0–3.7 times in the browser worker. The ×3 target was missed. These ratios cannot substitute for total heavy and fleet time. The corrected build uses 11,335.2 of 11,362 kB of offline code and 12,454.0 of 12,706 kB overall. With refreshed data these figures are 11,336.7 and 12,457.8 kB.
- **Assessment history.** Two numerical keys depend on charts re-recorded for W-L. The signed second revision preserves the first keys for every saved or unversioned test. The answer bands remain 8% and 4%.
- **Monte Carlo.** The navigation set now has one loss and 18 of 20 on target. It fails the original counts of zero losses and at least 19 on target. The two affected trials are identified in the [measurement table](W-L-rerecord.md).
- **Replay memory.** The measured Vostok-1 six-DOF recording reached 101,678,540 bytes for 4,848 frames against a strict limit of 101,000,000 bytes. Sharing identical lists saved 2,428,016 measured heap bytes in a separate point-mass trial with 4,646 identical frames. The two measurements use different models and metrics. The six-DOF check remains necessary.
- **Next investigations.** The physical cause of R-01 is unresolved. The [Phase 3 draft](../plan/S20-phase3.md) assigns the atmosphere choice D-10 to a comparison of the options and the terms of NRLMSIS 2.1. The vehicle data and independent checks of fitted profiles belong to [Phase 4](../plan/S20-physics-foundation.md).

## 4. Decisions and confirmation

**Already decided.** The [decision log](../../DECISIONS.md) records the model choices, retention of the selected models despite the speed cost, the nine named time limits and the D-38 reallocation within the existing overall offline ceiling. It also records use of the displayed values for A1/R2, the comparison in 5.3, retaining every replay frame and the memory limit, and responsibility for 2B followed by 3B.

**[Task 4](../plan/S20-WL.md) through the signed record.** The [pre-record unit run](https://github.com/ROYIN001/Orbitlab/actions/runs/48849168548) reported 110 failures in 41 files. The [measurement run](https://github.com/ROYIN001/Orbitlab/actions/runs/49095161356) completed all 40 jobs. The fleet passed 164 of 164 and the heavy suite missed 34 of 258. Summed job time was 30,915 s against 30,529 s on the [PA-P baseline](https://github.com/ROYIN001/Orbitlab/actions/runs/47344839300), a ratio of 1.013. The [W-L table](W-L-rerecord.md) lists individual results. Two reviewers checked the table against the output. The owner signed the table, including the named misses, replacement checks, revision 2 for new placement tests and Thai, English and Russian wording. Both reviewers checked the resulting local commit `d7f6feb0` against the reviewed proposal. All 117 changed files matched.

**Correction.** The owner asked to investigate and stop before confirmation, then to fix and close 2B. The [T02 comparison](W-L-engine-comparison.md) meets both item 3 limits without a variance. Two independent reviewers passed the corrected code at `2382d3b0`. The first confirmation used D-64 `7ef0ace0ebb33fecf2e117bdc6abad36d533a27630c47d92fb53bd51c8482c63`. It passed 257/258 heavy and 164/164 fleet checks. See the [confirmation findings](W-L-report.md#confirmation-findings) and [signed S2 supplement](W-L-rerecord.md#s2). The correction at `dceccf50` has D-64 `bfa68e84d71e730640388a9eef9efb85cc42c394b95a942dd3a68d31b7a0a00b` for the additional confirmation.

**Gate evidence.** [PR #304](https://github.com/ROYIN001/Orbitlab/pull/304) is the record of CI, the confirming heavy and fleet run, the separate browser journeys on refreshed data and the independent count of headline results reproduced. The measurements in §2 come from the original held-out run.

## 5. Next on the site

[T-2, PR #249](https://github.com/ROYIN001/Orbitlab/pull/249) and W-O are in place. [3A](../plan/S20-phase3-3A.md) already delivered [calendar and state views](P3-E0-views.md), [Lambert](P3-E1-lambert.md), [relative motion](P3-E2-relative.md) and [OPM/OEM messages](P3-E7-odm.md). [HANDOVER-S20](../HANDOVER-S20.md) records that these packages added files without moving D-64. The site does not yet call them.

The requested sequence is to finish 2B and then start [3B](../plan/S20-phase3.md). After W-L merges and this gate is reported, the proposed first tool is **OE-2, frames and time**, because the other tools need those labels. The interface, wording in three languages, budget and verification for the changed D-64 inputs still need to be settled for that tool. Existing default answers stay fixed in 3B. The draft places changes to existing answers in 3C.

[S20 §9](../plan/S20-physics-foundation.md) also calls for revisiting the scope and date of GK2. This report sets neither.
