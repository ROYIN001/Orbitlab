# S20 Phase 3, stage 3A — the first four engines: work plan (written and pre-checked; ready for its orchestrating session)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

> **State on 2026-12-11: done.** All four tasks have merged, each through its seats, a review round and the orchestrating session's gate, each adding files only with the D-64 hash unchanged: Task 1 [#307](https://github.com/ROYIN001/Orbitlab/pull/307) (`dc44311b`), Task 2 [#309](https://github.com/ROYIN001/Orbitlab/pull/309) (`68549b22`), Task 3 [#311](https://github.com/ROYIN001/Orbitlab/pull/311) (`0b8d35d6`), Task 4 [#313](https://github.com/ROYIN001/Orbitlab/pull/313) (`73b2c2ce`). Each package's report under `docs/development/reports/P3-E*` says what was measured, what its review found and what was ruled. The rest of this note is as it was written.

> **State on 2026-12-10, later:** the role is taken, the four packages are authorized (D-65) and Task 1 is first (Status, below). The rest of this note is as it was written. **No task is dispatched yet.** Written on 2026-12-09 and 2026-12-10 by the session on `claude/laughing-faraday-5njcww` (`session_01TKnZLM68zyBUiVXcLKuakQ`), which holds no role in the track, on the owner's answer "ก." to the question that closed the pre-check's report ([DECISIONS](../../DECISIONS.md), "Decided 2026-12-09", third row). No package is authorized (D-65). On 2026-12-10 the owner answered two of the three questions a dispatch waited for ([DECISIONS](../../DECISIONS.md), "Decided 2026-12-10"): a package of this plan may merge while W-L is open (question 2 of [S20-phase3](S20-phase3.md) §6), and a written file carries up to 17 digits (question 14). The same day the owner answered the third (question 13): a new session takes the orchestrating role for this stage, beside the session that orchestrates W-L. That session, before it dispatches a task: confirms the role and the merging rule with the owner once ([HANDOVER-S20](../HANDOVER-S20.md) §7, "Merging"); reads the task again against main as it then is; and has one fresh reader try the corrected text of the task it dispatches first (Status, below).

## สรุปสำหรับเจ้าของ

แผนลงมือของตัวคำนวณสี่ชุดแรกของเฟส 3 ซึ่งไม่ขึ้นกับงาน W-L เขียนครบพร้อมขอบเขตของเทสต์ที่ตรวจล่วงหน้าแล้ว **ยังไม่มีชุดไหนถูกสั่งงาน** และแผนนี้เองไม่แตะโค้ดของเว็บ

- **ชุดที่ 1 ปฏิทิน กรอบอ้างอิง และมาตราเวลา (สำหรับ OE-2):** แปลงวันที่แบบ Julian สองส่วนเป็นปีเดือนวันชั่วโมงนาทีวินาทีและกลับ ตรงกับ ERFA ทุกบิต (ตรวจแล้ว 12 ล้านครั้ง) และแสดงสถานะหนึ่งเดียวในกรอบ GCRF, EME2000, TEME, ITRF กับพิกัดภูมิศาสตร์ โดยใช้ฟังก์ชันของฐานที่มีอยู่แล้วเท่านั้น
- **ชุดที่ 2 Lambert ฉบับเต็ม (สำหรับ OE-5 และ OE-4):** ทุกจำนวนรอบ ทั้งสองกิ่ง ทั้งสองทิศ และบอกเหตุผลเมื่อไม่มีคำตอบ ขอบเขตของเทสต์ปรับตามความไวของแต่ละกรณี เพราะขอบเขตคงที่ 1 มม. ใช้ไม่ได้กับคำตอบที่ถูกต้อง 143 จาก 1,354 กรณี
- **ชุดที่ 3 การเคลื่อนที่สัมพัทธ์ (สำหรับ OE-6):** สูตร Clohessy–Wiltshire และสูตรวงรีของ Yamanaka–Ankersen ที่เขียนใหม่ให้ไม่ต้องหารด้วยความรี ทั้งสองตรงกับค่าอ้างอิงเลขหลายสิบหลักถึง 1e-73 หรือดีกว่า
- **ชุดที่ 4 ไฟล์ OPM และ OEM (สำหรับ OE-3):** อ่านและเขียนแบบ KVN ค่าสถานะที่เขียนแล้วอ่านกลับตรงทุกบิต (ตรวจแล้วหนึ่งล้านค่า) ชุดนี้ต้องทำหลังชุดที่ 1
- **สิ่งที่ผมตัดสินใจไปและเปิดให้คุณแก้:**
  1. ตัวแก้ Lambert ไม่รู้จักดาวเคราะห์ มันคืนระยะใกล้ศูนย์กลางที่สุดบนเส้นทาง แล้วเครื่องมือเป็นฝ่ายบอกว่า "ชนโลก"
  2. กรอบ TEME ตรวจกับ Skyfield ไม่ใช่ Orekit เพราะ TEME ของ Orekit เป็นคนละนิยาม (ห่างกัน 31 mas)
  3. วินาทีที่ 60 (leap second) ในไฟล์ถูกปฏิเสธพร้อมเหตุผล เพราะเวลา UTC ของฐานนี้ไม่มีวินาทีที่ 60
  4. ไฟล์ OEM ที่สถานะไม่เรียงตามเวลาหรืออยู่นอกช่วงที่ประกาศถูกปฏิเสธ ซึ่งเข้มกว่ามาตรฐานและกว่า Orekit
- **คำตอบของคุณเมื่อ 2026-12-10:** ข้อ 2 ให้ชุดที่เพิ่มแต่ไฟล์ใหม่ merge ระหว่างที่ W-L ยังเปิดอยู่ได้ และข้อ 14 ตัวเลขในไฟล์ OPM/OEM ใช้ได้ถึง 17 หลัก (มาตรฐาน CCSDS ให้ 16 หลัก แต่ตัวเลข 37 % ต้องใช้ 17 หลักจึงจะอ่านกลับได้ตรงทุกบิต และ Orekit เองก็เขียน 17 หลัก)
- **ข้อ 13 คุณตอบแล้วเช่นกัน (2026-12-10):** ให้เปิด session ใหม่ถือบทบาทผู้ดำเนินงานของช่วง 3A คู่กับ session ของ W-L ก่อนสั่งงานชุดแรก session นั้นจะยืนยันบทบาทและกติกาการ merge กับคุณหนึ่งครั้ง อ่านงานย่อยเทียบกับ main ณ ตอนนั้น และให้ผู้อ่านคนใหม่อ่านข้อความที่แก้แล้วของชุดแรกที่จะสั่ง

The English text below says everything this summary says.

**Goal:** The first four engines of Phase 3 ([S20-phase3](S20-phase3.md) §3A): a calendar and one state seen in every frame and time scale (E-0), a whole Lambert solver (E-1), relative motion (E-2), and readers and writers of orbit data messages (E-7). Each is held to an independent reference by small tests, and none is called by the app.

**Architecture:** As Phase 1 ([S20-wave1](S20-wave1.md), [S20-wave2](S20-wave2.md)): modules that hold no state, each with a reference fixture written by a committed generator beside it and its own test file. They live in a new folder, `src/astro/tools/`, the third of `src/astro` beside `base/` and `propagate/`; a module there imports from `../base` and from its neighbours in `tools/`, and from nothing else. Nothing outside `src/astro/tools` imports them, so the build does not change and the D-64 content hash does not move.

**Tech stack:** TypeScript 7 (strict), vitest 5. For fixtures only: the Python environment of `tests/fixtures/astro/requirements.txt`; Tasks 1 and 4 also use Orekit 13.1.9 through `tests/fixtures/astro/trajectories/requirements-orekit.txt` and a Java runtime.

**Spec:** [S20-physics-foundation](S20-physics-foundation.md) §5.4 (OE-2, OE-3, OE-5, OE-6) and §8 (roles); [S20-phase3](S20-phase3.md) (the draft plan of the phase: §2 for what the inventory found, §3A for the engines); [P3-precheck](../reports/P3-precheck.md) and [P3A-precheck](../reports/P3A-precheck.md) for what was measured.

**Status, 2026-12-09:** No task of this plan has been dispatched. Every bound below was checked before any implementation exists, with reference tools only, by the scripts of `tests/fixtures/astro/evidence/p3a-precheck/` (one folder per task): a correct implementation was written in plain Python floats, or in JavaScript on the base's own functions, as a measuring device, and held to many-digit arithmetic, to ERFA or to Orekit; deliberately wrong versions were run against each proposed bound. The closed forms this plan prints (Task 1's calendar steps, Task 2's formula for x, Task 3's eccentric matrix, Task 4's number text) were each coded a second time from the printed text and checked. What could not be checked is said in each task's "Pre-checked" paragraph and in [P3A-precheck](../reports/P3A-precheck.md), "Not checked". **Readers with no context** (HANDOVER-S20 §5, rule 6): four on 2026-12-10, one per task, each asked to try the task as its reference author and as its implementer and to check five quoted numbers against the raw output. None could have started from the first text, and each said so. Task 1, 13 findings, two that blocked: the calendar fixture passes 1 MB as generators usually write it, and a calendar that drops the compensated sum of its steps 2 to 5 passed every case until a fourth split of the date was added. Task 2, 13 findings, three that blocked: the band round a minimum time was defined on times the fixture did not hold; arrival was asserted for every `'ok'` slot while either status is accepted at an edge; the slots with no plane were not left out of the minimum-time case. Task 3, 10 findings, two that blocked: a zero span gives −0 in four entries of the printed matrix, so a correct module failed a `toBe`; and `relativeKepler` met no other mu and had no rate checked, so a fixed Earth value passed. Task 4, 12 findings, two that blocked: the broken files were to be built from messages the text did not name, and the epoch cases named functions the module does not export. All 48 are answered in the text below. For Task 3 the helper then built the fixture's own 680 cases and ran the measuring device on them (`fixture_cases.py`, `fixture_measure.mjs`): the two bounds a reader found unmeasured were set from that run, three others that it showed inside by less than ten times were widened, and the nine places where Step 1's text had to be guessed to build a case were written in. The corrected text has not been read again by a fresh reader: the session that takes this plan up asks one more, on the task it dispatches first. **Done for Task 1 on 2026-12-10** by the session that took the role (`session_01TKnZLKdcHNFjwdMBejmhxh`), after the owner's "1.ก 2.ก 3.ก" ([DECISIONS](../../DECISIONS.md), "Decided 2026-12-10, later": the role and the merging rule confirmed, the four packages authorized under D-65, Task 1 first). The reader could have started both roles; it walked steps 1 to 17 from the printed text against ERFA (320,000 comparisons of the fields and 100,000 of the parts, none differing), confirmed every count but one, and listed 14 points, one that blocked: the hand list as written has 390 instants, not 392 (3,900 rows). The count is corrected and eight places where a seat would have guessed are written in (the splits' parts stored; which `second` the parts case passes; which function meets the refused dates; `parseIso` in the non-finite case; `dut1` under a non-finite input; the size command; the two places of NOTICE; the hand instants in the text round trip, so that a wrong day number outside 1900 to 2100 cannot pass). Not changed: the along-track figure 573.4623443633282, whose last digit is 3 in doubles, inside its bound of 1e-11 m by far; the Skyfield fixture stores a date as `[a, b]` where the ties store `{ a, b }`. Tasks 2, 3 and 4 are each read again the same way before they are dispatched. **Task 1 merged on 2026-12-10** ([PR #307](https://github.com/ROYIN001/Orbitlab/pull/307), `dc44311b`; the D-64 hash of main unchanged; W-L's session told). **Task 2 read again the same day:** the reader could have started both roles; it re-derived the closed form for x, matched every count of the fixture's row and sixteen quoted figures against the pre-check's raw output (the per-problem `maxRevolutions` and `edgeTimes` not verified: their file is made by `mp_nmax.py` and is not kept), and listed ten points, none that blocked. One could fail a correct module: the `toBe` on min(|r1|, |r2|) did not name the norm, and `Math.hypot` differs from the plain square root on four catalogue problems. All ten are written in (the norm; the order of the statuses; the band for a slot with no plane; what the non-finite walk covers; the shapes the fixture left open; whose v2 the audit's check uses; the sign conventions of the closed form, of a zero radial velocity and of the long way). No bound changed. **Task 2 through its seats on 2026-12-10** ([PR #309](https://github.com/ROYIN001/Orbitlab/pull/309)): its review round added the ruling on an overflowing problem and four cases, written into the task. **Task 3 read again the same day:** the reader could have started both roles; it coded formulas (1) to (10) from the printed text with a Kepler step and a central difference of its own (form S 5e-35 to 6e-34 over five cases, a backward span among them; equal to the printed Clohessy–Wiltshire matrix at e = 0 to 1e-58), derived four entries of that matrix from the equations of motion, confirmed the counts and the order of the draws, and listed twelve points, none that blocked. Two would have made a seat guess in a way that could fail a correct module or halve a block (the four start states of `kepler` read as two; whether a guard or the zero-span branch comes first). All twelve are written in; the bad-input row gains the target with no frame and a bad mu for the three functions that take them, rules the text already stated and no row held. No bound changed. **A count corrected during the package (2026-12-10):** the text said 20 entries lie outside the in-plane 4 × 4 and the cross-track 2 × 2; a 6 × 6 has 36, so they are 16. The author, five readers and the reference author passed it; the implementer met a length assertion no module could pass, stopped as blocked with the arithmetic, and the text and the test were corrected (the same 16 entries are held to exactly 0 as before). **Task 3 through its seats the same day** ([PR #311](https://github.com/ROYIN001/Orbitlab/pull/311)); its review round's rulings and two added blocks are in the task. **Task 4 read again the same day:** the reader could have started both roles and finished neither cleanly; it ran the number rules from the printed text (399,910 round trips, none failing; the longest text 24 characters and the line 254), the pre-check's mock on the table's changes as worded, and the reference tool on an OPM with two maneuvers, and listed 24 points. Two blocked: the table pinned line 4 for a change of line 5's keyword (the `=` of OBJECT_NAME is the one meant), and pinned a changed time system at the segment's META_STOP where the text's own rule says the line of the fault. Eleven would have made an implementer guess a fact of the format (the form of a comment line, the names of the covariance keywords, which keywords carry units, how a maneuver repeats, an empty value, the order of the checks on a data line); they are settled in a list under "What is read". The base OPM has 17 lines, not 16. Two files join the broken set, to 26 (a unit on MASS; a state before START_TIME), since only X's unit and only the end of the span were held. The mock differs from the text in four places, named in Step 1. No bound changed.

## Global constraints

- The global constraints of [S20-wave1](S20-wave1.md) and [S20-wave2](S20-wave2.md) hold, with `src/astro/tools/` in the place of `src/astro/base/`: units (radians, metres, seconds; a vector is `{ x, y, z }`), the non-finite rule, dates in two parts compared part by part, bounds never loosened (a bound that cannot be met is sent back), fixtures written by generators only (compactly, `separators=(',', ':')`, where the usual `indent=1` would pass the 1 MB that `tests/repo-hygiene.test.ts` allows a tracked file), one deliberate break per reference test where a task does not name more, H_b(i) for a Halton value, "within x m" of a vector as the length of the difference, and the roles of S20 §8.
- **The files a task may write:** `src/astro/tools/`, `tests/astro-tools-*.test.ts`, `tests/fixtures/astro/tools/**`, its report under `docs/development/reports/`, its fragment under `changes/`, and `NOTICE.md` where the task says so. Nothing else: no file of `src/astro/base` or `src/astro/propagate`, none of `src/orbit`, `src/physics`, `src/ui` or `src/data`, no existing test, no workflow, `budgets.json` or `vite.config.ts`.
- **A module of `src/astro/tools` imports only from `../base` and from `./` (its neighbours).** Task 3 and the tests of Task 2 use `keplerUniversal` of the base. No task of this plan imports from `../propagate`. `tests/architecture.test.ts` already keeps `src/astro` from importing the rest of `src`; it is not edited.
- **Nothing calls the new modules.** A search of `src/` for `astro/tools` finds it only inside `src/astro/tools`, in each task's hand-off. So: `npx vite build && node scripts/bundle-budget.mjs` prints `bundle budget: ok` with every group's size equal to main's, and `node scripts/verification/d64-hash.mjs HEAD` prints main's hash. Each pull request gives both hashes. If either moves, the task stops: something reaches the new file that should not.
- **The hand-off runs,** once, before a task's pull request: `npm run typecheck`; `npx vitest run` on the unit files that `node scripts/verification/select-checks.mjs --files <the task's files>` lists (for these paths on 2026-12-09: 21 files, every `tests/astro-*.test.ts` among them; about six minutes; a task's own new test files join the list once they exist, 23 for Task 1; with Task 1 merged, main lists 23 and Task 2's test makes 24; Task 3's makes 25 once Task 2 has merged, and Task 4's 26 once Task 3 has); the build and the budget as above. No heavy, fleet or browser run is selected, and none is made.
- **The bad-input rule,** as the base's: a non-finite number in any input gives NaN in every number returned, and nothing throws. Task 2 returns a status beside the NaN; Task 4 reads and writes text and returns a result that is either a value or an error with its line, never a thrown exception. Each task pins its rule with one case that walks every argument position of every function.
- **Sources and their terms** ([HANDOVER-S20](../HANDOVER-S20.md) §5, rule 16). An implementer works from this plan's text and the papers it names. Orekit (Apache-2.0), pyerfa (BSD-3-Clause), mpmath (BSD-3-Clause) and Skyfield (MIT) are run as reference tools by generators. lamberthub and pykep were run in the pre-check only, are not used by any generator, and their sources are not read by any seat: lamberthub's package carries an Apache classifier and a GPL-3 licence file. No file of the CCSDS standard is copied into the repository (Task 4).
- **Evidence scripts are reference-side code.** A reference author may read and reuse `tests/fixtures/astro/evidence/p3-precheck/` and `p3a-precheck/`; an implementer does not open them. They hold a correct implementation of each module in another language.
- **One task, one branch from `origin/main`, one pull request,** each merged before the next is opened: `claude/p-p3e0-s1`, `claude/p-p3e1-s1`, `claude/p-p3e2-s1`, `claude/p-p3e7-s1`. Tasks 1, 2 and 3 depend on nothing in this plan and may run in any order. Task 4 needs Task 1 merged (it reads epochs with the calendar). Near 400 changed source lines each; Task 4's reader and writer are a stated reason to pass it.
- **Roles per task** (S20 §8): a reference author who writes the generator, the fixture and the failing test and never sees the implementation; an implementer; a reviewer that wrote neither, who breaks the module on purpose, one input and one constant at a time (HANDOVER-S20 §5, rule 13); one fix round; then the orchestrating session's gate with a held-out set of its own. Levels: Tasks 2 and 3 large tier throughout; Task 1 middle tier writes and large tier reviews; Task 4 middle tier writes and large tier reviews.
- **While W-L is open** these packages may merge: the owner said so on 2026-12-10 (question 2 of [S20-phase3](S20-phase3.md) §6, option ก.; DECISIONS, "Decided 2026-12-10"). The conditions are the question's own: the package adds files only, its pull request shows the D-64 hash equal to main's, and W-L's session is told at the merge, since each such merge is one more commit of main for W-L to take in at its end.

## Review focus

Inputs and claims the spec does not spell out. Each is pinned by a test in the task named.

1. An instant that rounds up across midnight, the end of February in 1900, 2000, 2024 and 2100, and a Julian date split in an unusual way (Task 1).
2. A seconds field of 60: real UTC has it, this base's UTC does not. It is refused (NaN in Task 1, an error with its line in Task 4), never moved to the next day.
3. "Along-track" on an eccentric orbit: perpendicular to the position, not along the velocity. A circular test orbit cannot tell them apart (Tasks 1 and 3).
4. A frame that two tools define differently. Orekit's TEME is 31 mas from the base's; a bound against it would pass a wrong sidereal time (Task 1).
5. Transfer angles of 0° and 180°, to the last bit: only a cross product that is exactly zero has no plane; anything else is solved (Task 2).
6. A time of flight at the edge of a revolution count's minimum, where a double cannot say which side it is on (Task 2).
7. An answer that exists and passes through the planet. The solver knows no planet; it gives the caller the least radius on the arc (Task 2).
8. A gravitational parameter that is not the Earth's: every task that takes `mu` has cases with another, because a module that ignores its `mu` passed every case of PF-15 (Tasks 2 and 3).
9. A relative state's rate: as seen in the turning frame, not the difference of the inertial velocities. A round trip cannot see the difference (Task 3).
10. A transition matrix after whole revolutions of a circular target, where one block is exactly zero, and for a very short span, where entries cancel (Task 3).
11. A number that must come back bit for bit through a text in other units (Task 4).
12. A file from another tool: padded keys, units in brackets, acceleration columns, a keyword this module does not interpret (Task 4).
13. NaN or infinite input anywhere: NaN in every number returned, or a result with an error; nothing throws (every task).

---

### Task 1: the calendar, and one state seen in every frame and time scale (P3-E0, for OE-2 and the labels of every other tool)

**What it is.** Two thin modules. `calendar.ts` turns a two-part Julian date into a date and time of day and back, which the base lacks and every tool that prints or reads an instant needs (Task 4 reads epochs with it). `views.ts` gives one state in GCRF, EME2000, TEME, ITRF and as a geodetic point, one instant in UTC, UT1, TAI and TT, and the radial, along-track and cross-track components of a vector. The views add no arithmetic of their own: each is a function of the base or one of its matrices applied.

**Files:**
- Create: `src/astro/tools/calendar.ts`, `src/astro/tools/views.ts` (the folder is new: the third of `src/astro`, beside `base/` and `propagate/`)
- Create: `tests/astro-tools-calendar.test.ts`, `tests/astro-tools-views.test.ts`
- Create: `tests/fixtures/astro/tools/calendar/make_calendar_fixture.py`, `tests/fixtures/astro/tools/calendar/erfa-calendar.json`
- Create: `tests/fixtures/astro/tools/views/make_views_fixture.py`, `tests/fixtures/astro/tools/views/orekit-views.json`
- Modify: `NOTICE.md` (the ERFA row gains `src/astro/tools/calendar.ts`, which follows `jd2cal.c`, `cal2jd.c`, `d2tf.c`, `d2dtf.c` and `dtf2d.c` operation for operation; written by the implementer, in the table's ERFA row and in the list of files under the licence text below it. The implementer works from steps 1 to 17 and does not need the C sources)

**Interfaces:**
- Consumes: `Jd2`, `utcToUt1`, `utcToTai`, `utcToTt`, `taiMinusUtc`, `tdbMinusTt` of `../base/time`; `State`, `Frames`, `gcrfToItrfState`, `itrfToGcrfState`, `matVec`, `matT`, `rswBasis` of `../base/frames`; `V3`, `Geodetic`, `geodeticFromEcef` of `../base/geodesy`. Nothing of `../propagate`.
- Produces:

```ts
// calendar.ts
export interface Calendar { year: number; month: number; day: number; hour: number; minute: number; second: number }
/** The proleptic Gregorian date and the time of day of a two-part Julian date, in a scale whose days all have 86,400 s,
 *  with the time of day rounded to `decimals` places of a second (an integer 0 to 9) and carried. */
export function calendarOf(t: Jd2, decimals: number): Calendar;
/** The inverse: a is the Julian date of 0 h of that day, b the fraction of the day. */
export function jd2OfCalendar(c: Calendar): Jd2;
/** 'YYYY-MM-DDThh:mm:ss', with a point and `decimals` digits when decimals > 0. */
export function isoOf(t: Jd2, decimals: number): string;
/** Reads 'YYYY-MM-DDThh:mm:ss[.d…][Z]' and the day-of-year form 'YYYY-DDDThh:mm:ss[.d…][Z]'. */
export function parseIso(text: string): Jd2;

// views.ts
export interface TimeViews { utc: Jd2; ut1: Jd2; tai: Jd2; tt: Jd2; taiMinusUtc: number; dut1: number; tdbMinusTt: number }
export function timeViews(utc: Jd2, dut1: number): TimeViews;
export type FrameName = 'gcrf' | 'eme2000' | 'teme' | 'itrf';
/** A GCRF state seen in another frame of the same instant; `f` is framesAt(utc, eop) of the base. */
export function fromGcrf(frame: FrameName, s: State, f: Frames): State;
/** The inverse. */
export function toGcrf(frame: FrameName, s: State, f: Frames): State;
export interface StateViews { gcrf: State; eme2000: State; teme: State; itrf: State; geodetic: Geodetic }
export function stateViews(gcrf: State, f: Frames): StateViews;
/** The components of a vector along the radial, along-track and cross-track axes of a reference state. */
export function rswComponents(reference: State, d: V3): { r: number; s: number; w: number };
```

**Behaviour the signatures do not settle — the calendar.** It is ERFA's `d2dtf` and `dtf2d` as they behave for a scale without leap seconds (the name 'TAI'), which suits every scale of the base: the base's UTC has 86,400 s in every day and no 23:59:60. The order of the operations decides the last bit, so the steps are part of the interface. `P[n]` is 1, 10, …, 1e9 written as literals; `nint(x)` is 0 if |x| < 0.5, else `floor(x + 0.5)` for x ≥ 0 and `ceil(x − 0.5)` for x < 0; `div(x, y)` is `floor(x / y)`.

  *The day number J and the fraction f of (a, b), for any split:*
  1. d1 = nint(a); f1 = a − d1; d2 = nint(b); f2 = b − d2; J = d1 + d2.
  2. s = 0.5; c = 0. For x = f1, then x = f2: t = s + x; c += (|s| ≥ |x|) ? (s − t) + x : (x − t) + s; s = t; if s ≥ 1 then J += 1 and s −= 1.
  3. f = s + c; c = f − s.
  4. If f < 0: f = s + 1; c += (1 − f) + s; s = f; f = s + c; c = f − s; J −= 1.
  5. If f − 1 ≥ −2⁻⁵⁴: t = s − 1; c += (s − t) − 1; s = t; f = s + c; if f > −2⁻⁵³ then J += 1 and f = max(f, 0).

  *The fields at n decimals:*
  6. u = nint(P[n] × (86400 × |f|)), the products in that order.
  7. hour = floor(u / (3600·P[n])); u −= hour·3600·P[n]; minute = floor(u / (60·P[n])); u −= minute·60·P[n]; s = floor(u / P[n]); frac = u − s·P[n].
  8. If hour > 23: J += 1 and hour = 0 (minute, s and frac are then 0).
  9. l = J + 68569; N = div(4l, 146097); l −= div(146097N + 3, 4); i = div(4000(l + 1), 1461001); l −= div(1461i, 4) − 31; k = div(80l, 2447); day = l − div(2447k, 80); l = div(k, 11); month = k + 2 − 12l; year = 100(N − 49) + i + l.
  10. `calendarOf` returns second = (s × P[n] + frac) / P[n] (not s + frac / P[n], which differs in the last bit in 0.94 % of instants).
  11. `isoOf` prints the year in four digits and month, day, hour, minute and s in two each; for n > 0 a point and frac in n digits. It prints from s and frac, never from `second`.

  *`jd2OfCalendar`:*
  12. NaN in both parts unless year, month, day, hour and minute are integers, 1 ≤ year ≤ 9999, 1 ≤ month ≤ 12, 1 ≤ day ≤ the month's length (February has 29 days when year % 4 = 0 and (year % 100 ≠ 0 or year % 400 = 0)), 0 ≤ hour ≤ 23, 0 ≤ minute ≤ 59, 0 ≤ second < 60.
  13. my = −1 if month ≤ 2, else 0; y = year + my; M = div(1461(y + 4800), 4) + div(367(month − 2 − 12·my), 12) − div(3·div(y + 4900, 100), 4) + day − 2432076.
  14. a = 2400000.5 + M; b = (60 × (60 × hour + minute) + second) / 86400, in that order (hour/24 + minute/1440 + second/86400 differs in the last bits in a third of instants).

  *`parseIso`:*
  15. Match `^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2}(?:\.\d+)?)Z?$`; second = `Number` of the last group; then steps 12 to 14.
  16. Otherwise match `^(\d{4})-(\d{3})T(\d{2}):(\d{2}):(\d{2}(?:\.\d+)?)Z?$`; require 1 ≤ DDD ≤ 365, or 366 in a leap year; take steps 12 to 14 for 1 January and add DDD − 1 to a.
  17. Otherwise NaN in both parts.

- "Rounded" in `calendarOf` is ERFA's: the double of step 6 is rounded, halves away from zero. That double is within 0.015 of a unit of the exact value at nine decimals, so an instant that is a decimal half-way value may go either way; the fixture's values, from ERFA, decide.
- `calendarOf` and `isoOf` answer for 0001-01-01 to 9999-12-31, judged after rounding: NaN in every field, and the text `'NaN'`, when the day number J after step 8 is outside 1,721,426 to 5,373,484 (so 9999-12-31 at 23:59:59.9996 is NaN at three decimals), when `decimals` is not an integer from 0 to 9, or when a part is not finite.
- `parseIso` wants exactly four digits of year and no sign, a capital T, at least one digit after a point, and ignores one final capital Z whatever the scale. An hour of 24, an offset such as +07:00, a comma, a space, or a seconds field of 60 or more: NaN in both parts. A text with twelve or more nines after the point may read as b = 1 exactly, as ERFA does.
- A final Z names no scale: the caller knows the scale of the text. A seconds field of 60 is a leap second of real UTC, which this base's UTC cannot hold; it is refused, not moved.

**Behaviour the signatures do not settle — the views.**
- `fromGcrf`: `'gcrf'` returns a copy; `'eme2000'` applies `f.gcrfToEme2000` to r and to v; `'teme'` applies `f.gcrfToTeme` to r and to v (TEME taken as inertial, as `gcrfToTemeState` of the propagator's core does); `'itrf'` is `gcrfToItrfState(f, s)`, whose velocity is the one seen from the turning Earth. `toGcrf` applies the transposes, and `itrfToGcrfState` for `'itrf'`.
- `stateViews` is the four of them and `geodeticFromEcef(itrf.r)`.
- `timeViews` is `utcToUt1(utc, dut1)`, `utcToTai(utc)`, `utcToTt(utc)`, `taiMinusUtc(utc)` and `tdbMinusTt(utcToTt(utc))` (at TT; taken at UTC it is 2.3e-8 s off), with `utc` as a fresh copy and `dut1` as given (NaN, like every other number returned, when a part of `utc` or `dut1` is not finite).
- `rswComponents` is the dot products of d with the three axes of `rswBasis(reference)`. Along-track is perpendicular to the position in the orbit plane, not the direction of the velocity; the two coincide only on a circular orbit.
- A non-finite number in `s`, in `d`, in `utc`, in `dut1`, or in any of the 56 numbers of `f` (its six matrices, `gst` and `gmst82`) gives NaN in every number returned, for every frame name, `'gcrf'` included; so does a frame name that is none of the four. `timeViews` with a non-finite `dut1` returns NaN in every number, which is the one thing it adds to the base's functions. A reference state with r parallel to v gives NaN (the base's rule for `rswBasis`). Nothing throws.

- [ ] **Step 1 (reference author): the generators and the fixtures.**
  - `make_calendar_fixture.py` (pyerfa and numpy only, the environment of `tests/fixtures/astro/requirements.txt`; no requirements file and no README is added for `tests/fixtures/astro/tools/`) writes `erfa-calendar.json`. `instants` (700): 400 from numpy `default_rng(20261209)`, the day uniform over 1900-01-01 to 2100-12-31 and the fraction uniform in [0, 1); then 300 decimal half-way instants: for each of n = 0, 3 and 6, 100 instants whose time of day is a whole number of 10⁻ⁿ s plus half of one, the day and the time drawn from the same generator (the order of the draws and the way the fraction is formed are the reference author's: the stored parts and ERFA's integers for them are the case). Each instant in four splits, the two parts of each stored beside its integers: (the day's Julian date at 0 h, the fraction); (2400000.5, the rest); (the whole date in one double, 0); (the fraction, the day's Julian date at 0 h). The fourth is the one that fails a calendar whose steps 2 to 5 drop the compensation c; the other three cannot see it. For each split and each n of 0, 3, 6, 9: the seven integers of `erfa.d2dtf('TAI', n, a, b)` (year, month, day, hour, minute, whole second, fraction). `hand` (390 instants, in the first split, for n = 0 to 9: 3,900 rows of the same seven integers; 96 × 4 + 2 + 4): the first and the last day of every month of 1900, 2000, 2024 and 2100 (96 days), each at 0 h, 12 h, 23:59:59.9996 (the fraction `86399.9996 / 86400`) and a fraction of 1 − 2⁻⁵³; 2024-06-15 at 12:34:59.9996 and 12:59:59.9996; and 0001-01-01 and 9999-12-31, each at 0 h and 12 h. `parts`: for the 700 instants in the first split at n = 9, the two numbers of `erfa.dtf2d('TAI', year, month, day, hour, minute, second)` with second the double of the text `ss.fffffffff`. `refused`: the dates 1900-02-29, 2100-02-29, 2023-02-29, 2024-02-30, 2024-00-10, 2024-13-01, 2024-01-00 and 2024-01-32, each of which the generator has seen `erfa.dtf2d` refuse. Floats with 17 significant digits; the file written compactly (about 0.6 MB; with `indent=1` it passes 1 MB).
  - `make_views_fixture.py` (the environment of `tests/fixtures/astro/trajectories/requirements-orekit.txt`, Orekit set up as `make_trajectories.py` sets it up) writes `orekit-views.json`: for each of the 73 hourly instants of `../../trajectories/orekit-ties.json` whose hour a trajectory holds, and each of the six orbits, the level-E state of `../../trajectories/orekit-<name>.json` at that instant (294 states: the spans are one, two and three days), with Orekit's own state in `FramesFactory.getEME2000()` and in the ITRF of the generator (the full transform, velocity included), and the geodetic point of `OneAxisEllipsoid.transform` on the WGS-84 ellipsoid. The instant's `utc`, `dut1`, `xp`, `yp` are copied from the ties. TEME is not taken from Orekit (below). Also `rsw` (100 cases): seeded states at least 6° from r parallel to v, eccentric ones among them, a seeded vector d for each, and d's components by `LOFType.QSW`.

- [ ] **Step 2 (reference author): the failing tests.**

  `tests/astro-tools-calendar.test.ts`:

| Case | Assertion |
|---|---|
| `the fixture is whole` | 700 instants in four splits, 390 hand instants, 700 parts, 8 refused dates |
| `fields equal ERFA's` | for every instant, split and n: year, month, day, hour and minute `toBe` ERFA's, and second `toBe` (s·10ⁿ + f) / 10ⁿ of ERFA's two integers |
| `the hand cases` | the same for the hand list; and by name: 2024-02-29 at 23:59:59.9996 gives 2024-03-01 00:00:00 at three decimals and 23:59:59.9996 at four |
| `the parts equal ERFA's` | `jd2OfCalendar` of the stored fields of the first split at n = 9, with second = (s·10⁹ + f) / 10⁹ (the same double as the text `ss.fffffffff` read; the generator asserts it): a and b `toBe` the stored parts |
| `the text and back` | for every instant, and every hand instant (0001-01-01 and 9999-12-31 among them, so that the day number is held outside 1900 to 2100 in both directions; checked with ERFA on 2026-12-10: 1,560 of 1,560), and n = 0, 3, 6, 9: `isoOf(parseIso(isoOf(t, n)), n)` equals `isoOf(t, n)`; and the text of `isoOf` equals the one assembled from the stored integers |
| `the instant and back` | for the first split: `parseIso(isoOf(t, 9))` is within 7e-10 s of t, compared part by part (pre-check: 5.18e-10 s, half a unit of the last decimal plus rounding; 1e-9 s would pass a version that truncates) |
| `the day-of-year form` | for every day of the four hand years: `parseIso('YYYY-DDDT12:00:00')` `toBe` `parseIso` of the calendar form; day 000, day 366 of 1900 and of 2100, and day 367 of 2024: NaN |
| `refused texts and dates` | the `refused` dates, each through `jd2OfCalendar` at 00:00:00 and through `parseIso` of its text at `T00:00:00`; `0000-01-01T00:00:00`; hour 24; a seconds field of 60 and of 60.5; a lower-case t; a lower-case z; a leading and a trailing blank; an offset; a comma for the point; a point with no digit after it; a missing digit; a two-digit year; an empty text: NaN in both parts |
| `outside the range` | `calendarOf` and `isoOf` for a date before 0001-01-01 and after 9999-12-31, for 9999-12-31 at 23:59:59.9996 at three decimals (and not at four), and for decimals of −1, 10 and 2.5: NaN in every field and `'NaN'` |
| `a non-finite input gives NaN in every number returned` | NaN, +∞ and −∞ in every numeric argument position of `calendarOf`, `jd2OfCalendar` and `isoOf` (each part of `t`, `decimals`, each of the six fields); `isoOf` returns `'NaN'`; `parseIso`, which takes no number, gives NaN in both parts for the texts `NaN` and `Infinity` |

  `tests/astro-tools-views.test.ts` (it also imports `tests/fixtures/astro/frames/skyfield-teme.json`, which exists):

| Case | Assertion |
|---|---|
| `each view is the base's own function` | at the 294 states: `fromGcrf` of each frame `toBe`, number by number, `matVec` of the named matrix or `gcrfToItrfState`; `toGcrf`, given `fromGcrf`'s output, likewise with the transposes; `stateViews` `toBe` the five; `'gcrf'` returns the numbers bit for bit in a new object |
| `there and back` | `toGcrf(frame, fromGcrf(frame, s, f), f)`: position within 1.5e-14·|r| and velocity within 1.5e-14·|v|, for the three frames (pre-check: 1.18e-15 and 1.34e-15; the base's matrices are orthogonal to 1.3e-15) |
| `EME2000 against a second tool` | within 5e-7 m and 1e-10 m/s of Orekit's (pre-check: 3.0e-8 m, 5.5e-12 m/s) |
| `ITRF against a second tool` | position within 9.7e-9·|r|, which is 2 mas, the bound of the existing tie (pre-check: 0.524 mas, the two tools' models); velocity within 1.5e-3 m/s (pre-check: 1.51e-4 m/s at geostationary radius: Orekit carries the rate of precession and nutation and the length of day, which the base's velocity leaves out) |
| `the geodetic point against a second tool` | |Δlat| and |Δlon|·cos(lat) within 9.7e-9 rad; height within 5e-4 m (pre-check: 2.5e-9 rad, 5.2e-5 m) |
| `TEME against Skyfield` | at the 20 instants of `skyfield-teme.json` (60 vectors): `fromGcrf('teme', …)` of its GCRS vectors within 0.2 m of its TEME vectors, and `toGcrf` the other way (the fixture holds positions only: the state's velocity is 0 and only r is compared), with the fixture's `dut1` and a zero pole (the bound and the convention of the existing case `TEME to GCRF agrees with Skyfield`; pre-check: 2.14e-2 m) |
| `components along the orbit's axes` | within 1e-14·|d| of Orekit's, at the 100 cases (pre-check: 5.3e-16 against Orekit, 3.8e-16 against 50 digits) |
| `along-track is not along the velocity` | a state at e = 0.7 and a true anomaly of 90°, d = 1,000 m along its velocity: (573.4623443633282, 819.2319205190405, 0) within 1e-11 m |
| `one instant in every scale` | each output of `timeViews` `toBe` the base's function, at the first 50 of the calendar fixture's `instants` in the first split, `dut1` +0.3 s at an even index and −0.3 s at an odd one; `utc` is a new object |
| `a non-finite input gives NaN in every number returned` | every argument position of every function, each of the 56 numbers of `f` in turn for each frame name, a non-finite `dut1`, an unknown frame name, and a reference state with r parallel to v |

  Run them. Expected: they fail because `src/astro/tools/` does not exist.

- [ ] **Step 3 (implementer): `calendar.ts`**, from steps 1 to 17 as printed; then `views.ts`.
- [ ] **Step 4 (implementer): run**, then the hand-off runs.
- [ ] **Step 5 (implementer): three deliberate breaks.** In the calendar: truncate at step 6 instead of rounding. In the views: leave the frame bias out of `'eme2000'`; apply `f.gcrfToItrf` to the velocity instead of `gcrfToItrfState`. Record the failing cases; restore.
- [ ] **Step 6 (implementer): report, fragment, NOTICE, commit.** `docs/development/reports/P3-E0-views.md` gives the measured worst per case, the size of each module bundled alone and minified by the repository's rolldown, as PF-14's and PF-15's reports give theirs (ES module, `minify: true`; the command in the report), and the D-64 hash of the head beside main's. `changes/claude-p-p3e0-s1.md`. Commit as `Astro (P3-E0): the calendar, held to ERFA bit for bit, and one state in every frame`.

**Why TEME is not held to Orekit.** Orekit's TEME is the 1976/1980 true equator without corrections; the base's is within 0.39 mas of Skyfield's and of a construction from ERFA's 2006/2000A functions. The two differ by 30.8 mas (6.3 m at geostationary radius), which is a difference of definition, and no bound against Orekit both holds with a margin and fails a TEME built with the sidereal time of 2000 (72 mas at worst, 3.5 at least). Skyfield holds it.

**Pre-checked** (`tests/fixtures/astro/evidence/p3a-precheck/e0/`; report [P3A-precheck.md](../reports/P3A-precheck.md) §1). The calendar in plain Python floats: 12,000,000 comparisons with ERFA over 1900 to 2100 (200,000 instants, six splits, decimals 0 to 9), no field and no bit differing; the same in JavaScript on Node, 603,840 comparisons; the day algorithm against Python's `datetime` for every day of the years 1 to 9999; steps 1 to 10, 13 and 14 coded a second time from this text by the plan's author, 2,000,000 comparisons, none differing (the texts of steps 11 and 15 to 17 and the refusals of step 12 were not in that second coding). The text round trip holds for n = 0 to 10 and fails from 11. What the wrong variants give: 1900 as a leap year, truncation, a carry that stops at the minute (it prints 23:59:60), and a date that does not advance each fail 960 to 1,344 of 3,840 hand comparisons; forming a + b before splitting fails 45 % of all comparisons. The views, composed from the bundled base in a stand-in: round trips over 2,600 seeded states, radii of 6,600 to 45,000 km; against Orekit at 294 states, with the frame bias left out failing by 0.164 m or more, a transposed matrix by 0.33 m or more, the ω × r term left out by 72 m/s or more, and the geodetic point taken before the pole by up to 318 mas.

---

### Task 2: Lambert, whole (P3-E1, for OE-5 and OE-4)

**What it is.** The two-body orbit from one position to another in a given time, for every count of complete revolutions, both branches, both ways round, every conic for zero revolutions, and, where there is no answer, the reason. It does not replace the app's `lambert` (`src/orbit/maneuvers.ts`), which stays as it is until a tool calls this one (3B); it knows no planet and no J2.

**The method, settled here.** Izzo's formulation (D. Izzo, "Revisiting Lambert's problem", Celestial Mechanics and Dynamical Astronomy 121, 2015; arXiv 1403.2705): one variable x for every conic, a time-of-flight curve that is monotonic for zero revolutions and has one minimum for each count above it. The root finder is the implementer's (Householder iterations kept inside a bracket, or bisection): robustness comes before speed. The implementer works from the paper and this text; no library's source is read (Global constraints).

**Files:**
- Create: `src/astro/tools/lambert.ts`
- Create: `tests/astro-tools-lambert.test.ts`
- Create: `tests/fixtures/astro/tools/lambert/make_lambert_fixture.py`, `tests/fixtures/astro/tools/lambert/mpmath-lambert.json`

**Interfaces:**
- Consumes: `V3` of `../base/geodesy`. The test also uses `State` of `../base/frames` and `keplerUniversal` of `../base/kepler`.
- Produces:

```ts
export type LambertStatus = 'ok' | 'no-unique-plane' | 'below-minimum-time' | 'invalid';
export interface LambertAnswer {
  status: LambertStatus;
  /** m/s at r1 and at r2; NaN in every number unless the status is 'ok' */
  v1: V3; v2: V3;
  /** s; see below */
  minimumTime: number;
}
export function lambert(r1: V3, r2: V3, dt: number, mu: number, way: 'short' | 'long',
  revolutions?: number, branch?: 'left' | 'right'): LambertAnswer;
/** The largest count of complete revolutions that has an answer for this dt. */
export function lambertMaxRevolutions(r1: V3, r2: V3, dt: number, mu: number, way: 'short' | 'long'): number;
/** The way that goes round +z when `prograde`, round −z when not. */
export function wayFor(r1: V3, r2: V3, prograde: boolean): 'short' | 'long';
/** The least distance from the centre on the arc flown from r1 (velocity v1) to r2 (velocity v2). */
export function arcMinimumRadius(r1: V3, v1: V3, r2: V3, v2: V3, mu: number, revolutions: number): number;
```

**Behaviour the signatures do not settle:**
- `way`: `'short'` sweeps the angle between r1 and r2, under 180°, going round +(r1 × r2); `'long'` sweeps 360° less that angle, going round −(r1 × r2).
- The length of a vector, |r|, is `Math.hypot(x, y, z)` in the module and in the test, as in the base (the sum of squares under a square root differs from it in the last bit on 90 of the catalogue's 376 vectors, which a `toBe` below would see).
- `revolutions`: an integer of 0 or more, default 0. With 0 the orbit may be an ellipse, a parabola or a hyperbola; with 1 or more it is an ellipse.
- `branch`: for 1 or more revolutions there are two answers above the minimum time; `'left'` is the one with the smaller x and `'right'` the one with the larger, x being Izzo's variable (below). Default `'left'`. For zero revolutions a valid branch has no effect.
- Status `'no-unique-plane'`: r1 × r2 is exactly zero in doubles, each component computed as written (a.y·b.z − a.z·b.y, and so on): the same or opposite directions, where no plane is defined. Any other pair is solved, however close to 0° or 180°, in the plane that cross product gives.
- Status `'below-minimum-time'`: `revolutions` ≥ 1 and dt is below `minimumTime`.
- The statuses are decided in this order: `'invalid'`, then `'no-unique-plane'`, then `'below-minimum-time'`, then `'ok'`.
- Status `'invalid'`, decided before any other: a non-finite number anywhere, mu ≤ 0, dt ≤ 0, r1 = 0 or r2 = 0, `revolutions` not an integer of 0 or more, or a `way` or a `branch` that is not one of its two values (whatever the revolutions). Nothing throws. Also `'invalid'`: a problem whose own quantities overflow a double (a squared length, the cross product, or dt·√(2mu/s³) not finite); an answer is never `'ok'` with a non-finite number in it. (Added in the review round of 2026-12-10 by the orchestrating session's ruling: the first text was silent, and a module returned `'ok'` with NaN velocities at radii of 1e160 m. No new status, and no wrong number without a word. "Nothing throws" includes "always returns": `lambertMaxRevolutions` ends for every finite input, and above 2⁵³, where not every count is a double, it returns the largest count it has verified.)
- `minimumTime`: for `revolutions` ≥ 1, the least time of flight that has an answer with that count on that way, whether the status is `'ok'` or `'below-minimum-time'`. For zero revolutions, 0. NaN when the status is `'invalid'` or `'no-unique-plane'`.
- `lambertMaxRevolutions`: 0 or more; NaN where `lambert` would say `'invalid'` or `'no-unique-plane'`.
- `wayFor`: by the sign of (r1 × r2).z: `'short'` if that is positive and `prograde`, or negative and not `prograde`; else `'long'`. Where it is exactly 0, or an input is not finite, `'short'`: the function always returns one of the two.
- `arcMinimumRadius`: with `revolutions` ≥ 1, the periapsis distance. With 0, the periapsis distance if the arc passes periapsis, else the smaller of |r1| and |r2|. The arc passes periapsis when the radial velocity is negative at r1 and positive at r2; or positive at both ends with |r2| < |r1|; or negative at both ends with |r2| > |r1|. A radial velocity of exactly 0 counts as negative at r1 and as positive at r2 (on a zero-revolution arc the other reading gives the same number). NaN for a non-finite input, mu ≤ 0, a zero r1 or r2, or a `revolutions` that is not an integer of 0 or more. A caller compares the result with a planet's radius: an answer may exist and pass through the planet, and the solver does not know.
- **Izzo's x, so that the two branches are defined without reading an implementation.** With c = |r2 − r1|, s = (|r1| + |r2| + c) / 2, λ = ±√(1 − c/s) (positive for the short way, negative for the long), γ = √(mu·s / 2), ρ = (|r1| − |r2|) / c and σ = √(1 − ρ²), an answer's radial and transverse speeds at r1 are Vr1 = γ[(λy − x) − ρ(λy + x)] / |r1| and Vt1 = γσ(y + λx) / |r1|, with y = √(1 − λ²(1 − x²)). So, from an answer: x = (λ(1 − ρ)A − B) / (λ²(1 − ρ) + (1 + ρ)), with A = Vt1·|r1| / (γσ) and B = Vr1·|r1| / γ, where Vr1 = v1·r̂1 and Vt1 = |v1 − Vr1·r̂1|, which is never negative. In doubles, as written, this is good to 1e-8 for transfer angles of 0.01° or more and loses its digits below that.

**The reference.** Izzo's equation solved by bisection in mpmath, 50 digits kept and 150 carried, every answer judged by an exact Kepler step that shares none of its code (`tests/fixtures/astro/evidence/p3-precheck/lambert/`: `mp_lambert.py`, `mp_kepler.py`, which the generator may reuse). The generator refuses to write a slot whose many-digit answer misses r2 by more than 1e-30·|r2| under that step.

**The bounds are scaled, and why.** A Lambert answer's error is not a fixed number of metres. The best double there is, the many-digit v1 rounded, already misses r2 by (∂r2/∂v1) times half a step of a double, which is 0.75 mm for a 30-day transfer; and the time equation can only be matched to a few steps of a double, in which the craft moves |v2|·dt of a step. A fixed 1 mm fails 143 of 1,354 correct answers. So the fixture stores, per slot, the sensitivity `sens` = ‖∂r2/∂v1‖ (s; the largest singular value of that 3 × 3 matrix, as are the norms below) and the conditions `cond1` and `cond2` (m/s; cond1 = ‖∂v1/∂r1‖·|r1| + ‖∂v1/∂r2‖·|r2| + |∂v1/∂dt|·dt, cond2 likewise), from many-digit differences, and the test forms its bounds from them. With u = 2⁻⁵² and |v1|, |v2| the fixture's:
  - q = max(0, max(|r1|, |r2|)·(|v1|²/mu − 2/|r1|)), which is 0 on an ellipse;
  - sd = (1 + q)·(sens·|v1| + |v2|·dt + |r2|)·u, the scale of the arrival bound. The factor 1 + q is `keplerUniversal`'s own loss of digits on a hyperbola, measured, not derived.

- [ ] **Step 1 (reference author): the generator and the fixture.** `make_lambert_fixture.py` writes `mpmath-lambert.json`. `tests/fixtures/astro/evidence/p3a-precheck/e1/` holds scripts that build each of these sets and may be reused (`make_cases.py` of the Lambert evidence folder, `extra_cases.py`, `mp_ref.py`, `mp_nmax.py`).
  - `problems`, each with `id`, `group`, `mu`, `r1`, `r2`, `dt`, `way`, `maxRevolutions` (null where the status is `'no-unique-plane'`) and `edgeTimes` (a pair: the many-digit minimum time of `maxRevolutions` revolutions, null when that is 0, and that of `maxRevolutions` + 1; the whole field null where `maxRevolutions` is null), and its `slots`. `group` is the set's name as written here. A slot of zero revolutions has `branch` null:
    - `audit` (120 problems, one slot each, zero revolutions): the rows of `docs/audit-2026-09-29/audit-2026-09-29/solver-boundary-check.mjs`, lines 83 to 89, with its own constants (mu = 3.986004418e14; radii of 6,778,137 m and 7,078,137 m), the short and the long way; each also carries the row's `degrees`.
    - `catalogue` (68 problems, seven slots each: zero revolutions, and one to three revolutions on each branch): the 68 problems of the first pre-check beyond the audit's (`raw/lambert-cases.json` of `p3-precheck`), mu = 3.986004415e14. The two problems whose positions are exactly opposite (the catalogue's ways `hz+` and `hz-`; their cross products are exactly zero in doubles) are stored with the ways `'short'` (`hz+`) and `'long'` (`hz-`), and every slot's status is `'no-unique-plane'`.
    - `other-centre` (6 problems, seven slots each): heliocentric, mu = 1.32712440018e20, radii of 0.7 to 5.2 au, as `extra_cases.py` builds them (the six are listed there).
    - `minimum-time` (115 problems, two slots each, the two branches of one revolution count): five geometries from 6,778,137 m to 42,164,000 m, mu = 3.986004415e14 (a transfer angle of 120° prograde with 1, with 2 and with 3 revolutions; 120° retrograde with 1; 75° in a plane inclined 28.5°, its node at 40°, with 2, as `extra_cases.py` builds it), each at 23 times: the many-digit minimum time of that count rounded to a double and moved by −64, −16, −4, −2, −1, 0, +1, +2, +4, +16 and +64 steps of a double, and that minimum time multiplied by 1 ± 1e-15, 1e-14, 1e-13, 1e-12, 1e-10 and 1e-9.
  - No problem is within 1e-6 degrees of 0° or 180° unless it is one of the audit's rows (which lie in the x–y plane, where the cross product has one term) or its cross product is exactly zero.
  - Each slot: `revolutions`, `branch`, `status`; for `'ok'`: `v1` and `v2` (the many-digit answer rounded to the nearest doubles), `sens`, `cond1`, `cond2`, `minRadius` (the least radius on the arc, from the many-digit orbit) and `passesPeriapsis`; for one or more revolutions, when the status is `'ok'` or `'below-minimum-time'`: `minimumTime`.
  - Floats with 17 significant digits.

- [ ] **Step 2 (reference author): the failing test**, `tests/astro-tools-lambert.test.ts`. A slot of one or more revolutions is *outside the band* when |dt / minimumTime − 1| > 128·u for its own count; a slot of zero revolutions always is, and so is a `'no-unique-plane'` slot, which has no minimum time. A problem whose `maxRevolutions` is null is outside the band; any other problem is outside the band when dt differs from each of its `edgeTimes` that is not null by more than 128·u, relative.

| Case | Assertion |
|---|---|
| `the fixture is whole` | 120, 68, 6 and 115 problems; the three values of mu present; 868 slots: 550 `'ok'`, 292 `'below-minimum-time'`, 26 `'no-unique-plane'` (by group: audit 108, 0, 12; catalogue 308, 154, 14; other-centre 18, 24, 0; minimum-time 116, 114, 0) |
| `every answer arrives` | for every slot that is `'ok'` in the fixture and in the answer (outside the band it must be): `keplerUniversal({ r: r1, v: v1 }, dt, mu).r` within 64·sd of r2 (pre-check: 4.82·sd at worst; the bound runs from 4e-8 m to tens of metres, median 6.7e-5 m) |
| `velocities equal the many-digit answer` | for every `'ok'` slot outside the band, and i = 1, 2: |v_i − the fixture's| ≤ 32·u·(|v_i| + cond_i) (pre-check: 1.85 of that scale at worst) |
| `the least time of a revolution count` | for every slot of one or more revolutions that is not `'no-unique-plane'`: |minimumTime / the fixture's − 1| ≤ 64·u (pre-check: 3.07·u) |
| `status and count, away from an edge` | for every slot outside the band: `status` equals the fixture's; for every problem outside the band: `lambertMaxRevolutions` equals `maxRevolutions` (NaN where that is null) |
| `status and count, at an edge` | inside the band a double cannot say which side dt is on, so either status is accepted, and three things must hold together: the status is `'below-minimum-time'` exactly when dt < the `minimumTime` returned; `lambertMaxRevolutions` ≥ N exactly when the status for N is `'ok'` on some branch; an answer that is `'ok'` where the fixture has one passes `every answer arrives`, and one that is `'ok'` where the fixture has none (it has no stored scale) arrives within 1e-4 m (pre-check: no violation in 2,212 calls; the status differs from the many-digit one only within 0.63 of a step, on 2 slots the fixture calls `'ok'` and 8 it does not, and those 8 arrive within 2.3e-7 m) |
| `left has the smaller x` | for every problem and revolution count with both branches `'ok'` in the fixture, dt ≥ (1 + 1e-6)·minimumTime (the fixture's) and an angle between r1 and r2 of 0.01° or more: x of the `'left'` answer < x of the `'right'` answer, x from the closed form above (pre-check: the smallest gap is 1.63e-3, the closed form's error in doubles 8.6e-9) |
| `the least radius on the arc` | `arcMinimumRadius` with the fixture's v1 and v2: within 1e-12 relative of `minRadius` where that is at least 0.001·min(|r1|, |r2|) (pre-check: 1.1e-14); where `passesPeriapsis` is false, the result `toBe` min(|r1|, |r2|); where it is true and `minRadius` is under that threshold (an arc through the centre's neighbourhood), the result is under the threshold too |
| `the audit's 120 rows` | 12 are `'no-unique-plane'` (the rows whose `degrees` is 0) and 108 `'ok'`; of the 108, `arcMinimumRadius` of the module's own answer is at least 6,378,137 m for 64 and below it for 44 (the closest to it is 6,707,681 m); the 12 rows whose `degrees` is 180 are `'ok'`, 8 above and 4 below |
| `the audit's acceptance, where an arc can be flown` | for the 64 rows above the surface: the answer flown by `keplerUniversal` arrives within 1 m of r2 with a velocity within 1 mm/s of the module's own v2, which is S14's check (pre-check: 215 times inside) |
| `another centre` | the heliocentric slots are inside the bounds above; nothing more is asserted. A module with a fixed Earth mu fails them and 307 of the 308 catalogue answers |
| `wayFor` | (r1 × r2).z positive, negative and zero, prograde and not: the six results; a non-finite input gives `'short'` |
| `defaults and empty answers` | for ten problems of the catalogue: `lambert` without `revolutions` equals the call with 0, and without `branch` equals the call with `'left'` (`Object.is`, number by number); at zero revolutions `'left'` and `'right'` give the same numbers and `minimumTime` is 0; a `'below-minimum-time'` answer has NaN in v1 and v2 and a finite `minimumTime` |
| `invalid and no plane` | each `'invalid'` condition by name, an overflowing problem among them (r1 = (1e160, 0, 0), r2 = (0, 1e160, 0), dt = 1e240, mu = 1e14); an invalid `branch`, dt = 0 and mu = 0 on a pair with no plane are `'invalid'`, which pins the order; a pair a hair from opposite, r1 = (6778137, 0, 0), r2 = (−7078137, 1e-12, 0), is `'ok'` both ways and passes S14's check; `lambertMaxRevolutions` returns a finite integer within 1e-9 of dt·√(2mu/s³)/π for dt = 1e17 about a unit centre and 1e22 s about the Earth (the last four added in the review round); r1 and r2 equal, parallel and exactly opposite: `'no-unique-plane'`; in each, NaN in v1, v2 and `minimumTime`, and `lambertMaxRevolutions` is NaN; r1 = 0, whose cross product with anything is zero, is `'invalid'`, not `'no-unique-plane'`; `arcMinimumRadius` with mu ≤ 0, a zero vector, or `revolutions` of −1 or 1.5 is NaN |
| `a non-finite input gives the status 'invalid' and NaN in every number` | NaN, +∞ and −∞ in every number of the four functions (each component of each vector, dt, mu, `revolutions`; `way`, `branch` and `prograde` are not numbers and are not walked): `lambert` gives `'invalid'` and NaN in v1, v2 and `minimumTime`; `lambertMaxRevolutions` and `arcMinimumRadius` give NaN; `wayFor` gives `'short'` |

  Run it. Expected: it fails because `src/astro/tools/lambert.ts` does not exist.

- [ ] **Step 3 (implementer): `lambert.ts`.** Zero revolutions first, against the `audit` and `catalogue` slots; then the minimum time and the two branches; then `arcMinimumRadius`. Near x = 1 (the parabola) the time equation needs a series; near λ = ±1 (angles near 0° and 360°) and near λ = 0 (180°) the forms that subtract nearly equal numbers are to be avoided.
- [ ] **Step 4 (implementer): run**, then the hand-off runs.
- [ ] **Step 5 (implementer): two deliberate breaks.** Swap the two branches; return v2 with its radial component's sign flipped. Record the failing cases; restore. (The reviewer's breaks, by name in its brief: a fixed mu; the way ignored; one or more revolutions answered with the zero-revolution orbit; the minimum time of N returned for N + 1.)
- [ ] **Step 6 (implementer): report, fragment, commit.** `docs/development/reports/P3-E1-lambert.md` gives the measured worst per case in its own scale, the minified size of the module, and the D-64 hash of the head beside main's. `changes/claude-p-p3e1-s1.md`. Commit as `Astro (P3-E1): Lambert for every revolution count and branch, held to a many-digit solution`.

**Pre-checked** (`tests/fixtures/astro/evidence/p3a-precheck/e1/`; a correct solver in plain Python floats, in four configurations (Householder or bisection; a plain or an exact cross product), flown by the many-digit Kepler step and by the base's own `keplerUniversal` in Node; report [P3A-precheck.md](../reports/P3A-precheck.md) §2). Over 1,354 answers that can be asked: the 416 of the catalogue, 18 heliocentric, 114 at a minimum time, and a seeded sample of 806 that no bound was fitted to and that is not in the fixture (it is the gate's to draw again). The arrival scale sd holds every one at 4.82 or less; the velocity scale at 1.85 or less. The closed form for x equals the catalogue's to 4.7e-40 over 2,450 answers, and `'left'` has the smaller x in all 778 pairs; the plan's author checked both again with a script of his own, and the rule for passing periapsis against arcs flown in many digits. What the wrong variants give: the branches swapped, the way ignored, and one or more revolutions answered with the zero-revolution orbit all still arrive. The first and the third fail the velocity case (820 and 874 slots) and the order of x (332 pairs each); the way ignored fails the velocity case (561), the minimum time (1,050), the status (22) and the count (23); a fixed mu fails arrival on 1,136 slots; v2's radial sign flipped fails the v2 case on 1,342 and the audit's 1 mm/s on all; the minimum time of N for N + 1 fails the minimum-time case on 2,582 pairs. Arrival alone catches one of the six, so the fixture's velocities are not optional.

**Not in this task's cases, and why.** The audit's four rows of 60 s the long way at 1e-6° to 1° pass within 0.3 m of the centre; flown by `keplerUniversal` their arrival velocity is 1.4e-4 m/s off, which is that step's own error on such an arc (the same v1 under the many-digit step: 9e-11 m/s) and only 6.9 times inside 1 mm/s. They are held by the scaled bounds and classed as below the surface; S14's fixed check is asserted where an arc can be flown.

---

### Task 3: relative motion (P3-E2, for OE-6)

**What it is.** The motion of a chaser relative to a target, in the target's own turning frame: an exact change of coordinates, the Clohessy–Wiltshire transition matrix for a circular target, the transition matrix for an elliptic target, and the exact two-body answer to set beside them, so that a tool can show what the linear model leaves out. Nothing here knows about a page.

**The frame and the state, settled here.** Everything is in the target's radial, along-track and cross-track frame, which turns with the target: r̂ = unit(r_t), outward; ŵ = unit(r_t × v_t), the orbit normal; ŝ = ŵ × r̂, along-track (`rswBasis` of the base gives exactly these; ŝ is perpendicular to r̂ in the orbit plane, which is not the direction of the velocity on an eccentric orbit). The frame's angular velocity is ω = (r_t × v_t) / |r_t|², about ŵ. A relative state is six numbers [x, y, z, vx, vy, vz]: x, y, z are the components of r_c − r_t along r̂, ŝ, ŵ; vx, vy, vz are the components along r̂, ŝ, ŵ of that vector's rate as seen in the turning frame, (v_c − v_t) − ω × (r_c − r_t).

**Files:**
- Create: `src/astro/tools/relative.ts`
- Create: `tests/astro-tools-relative.test.ts`
- Create: `tests/fixtures/astro/tools/relative/make_relative_fixture.py`, `tests/fixtures/astro/tools/relative/mpmath-relative.json`

**Interfaces:**
- Consumes: `State`, `rswBasis` of `../base/frames`; `V3` of `../base/geodesy`; `keplerUniversal` of `../base/kepler`.
- Produces:

```ts
export type Rel6 = readonly [number, number, number, number, number, number];
/** The chaser's state relative to the target, in the target's turning frame. Exact: no linearization. */
export function relativeState(target: State, chaser: State): Rel6;
/** The inverse, exact. */
export function absoluteState(target: State, rel: Rel6): State;
/** Clohessy–Wiltshire: the 6 × 6 transition matrix over dt for a circular target of mean motion n (rad/s); row-major, 36 numbers. */
export function cwMatrix(n: number, dt: number): number[];
/** The same matrix for an elliptic target, from the target's state at the start: it carries a relative state in the
 *  target's frame at t0 to the relative state in the target's frame at t0 + dt. Row-major, 36 numbers. */
export function yaMatrix(target: State, dt: number, mu: number): number[];
/** The exact two-body answer: target and chaser both flown by keplerUniversal, then relativeState. */
export function relativeKepler(target: State, rel: Rel6, dt: number, mu: number): Rel6;
```

**Behaviour the signatures do not settle:**
- `cwMatrix`, with c = cos(n·dt) and s = sin(n·dt), row by row:
  `[4−3c, 0, 0, s/n, 2(1−c)/n, 0]`, `[6(s−n·dt), 1, 0, −2(1−c)/n, (4s−3n·dt)/n, 0]`, `[0, 0, c, 0, 0, s/n]`, `[3ns, 0, 0, c, 2s, 0]`, `[−6n(1−c), 0, 0, −2s, 4c−3, 0]`, `[0, 0, −ns, 0, 0, c]`.
  n must be finite and above 0; dt may be negative. n ≤ 0, or a non-finite n or dt: NaN in all 36 numbers, by an explicit guard (the entries alone would leave 1, 0 and 4 − 3c finite, and −n is a different matrix). dt = 0 returns the identity by an explicit branch (the entries alone give −0 in four places). In both matrix functions the guards come before the branch for dt = 0: a bad n, mu or target gives NaN at dt = 0 too. 1 − c may be taken as 2 sin²(n·dt/2); the bound passes both.
- `yaMatrix` is Yamanaka and Ankersen's solution (J. Guidance, Control, and Dynamics 25(1), 2002) with its two periodic solutions turned by the start anomaly, so that no anomaly is computed and nothing is divided by the eccentricity. Written out for this state, with (r0, v0) the target's state and r1 the position of `keplerUniversal(target, dt, mu)`:

  ```
  (1) h = |r0 × v0|,  R0 = |r0|,  R1 = |r1|,  p = h²/mu,  k = mu²/h³                       (k in 1/s)
  (2) ρ0 = p/R0,  q1 = ρ0 − 1,  q2 = (r0·v0)·h / (mu·R0),  η² = 1 − q1² − q2²
          (q1 = e cos θ0, q2 = e sin θ0, η² = 1 − e²)
  (3) with r̂, ŝ of rswBasis(target):  c = r̂·r1 / R1,  s = ŝ·r1 / R1                      (cosine and sine of the angle swept)
  (4) κ = q1·c − q2·s,  σ = q1·s + q2·c,  ρ = 1 + κ,  J = k·dt
  For one relative state [x, y, z, vx, vy, vz] at the start:
  (5) a = ρ0·x,  b = ρ0·y,  a′ = −q2·x + vx/(k·ρ0),  b′ = −q2·y + vy/(k·ρ0)
  (6) c2 = [ (3·q2/ρ0)·a + (1 − q1)·a′ + q2·b′ ] / η²
      c3 = −[ 3·(ρ0 + q2²/ρ0)·a + 2·q2·a′ + 2·ρ0·b′ ] / η²
      c4 = [ (ρ0·(ρ0 + 1) + q2²)·a + ρ0·q2·a′ + ρ0²·b′ ] / η²
      c1 = b − (ρ0 + 1)·c2
  (7) A  = c2·ρ·s + c3·ρ·c + c4·(2 − 3·ρ·σ·J)
      B  = c1 + (ρ + 1)·(c2·c − c3·s) − 3·c4·ρ²·J
      A′ = c2·(ρ·c − σ·s) − c3·(ρ·s + σ·c) − 3·c4·[ (κ + κ² − σ²)·J + σ/ρ ]
      B′ = −c2·(2·ρ·s + q2) + c3·(q1 − 2·ρ·c) − 3·c4·(1 − 2·ρ·σ·J)
  (8) x1 = A/ρ,  y1 = B/ρ,  vx1 = k·(σ·A + ρ·A′),  vy1 = k·(σ·B + ρ·B′)
  (9) cross-track:  g = ρ0·z,  g′ = −q2·z + vz/(k·ρ0),  G = g·c + g′·s,  G′ = −g·s + g′·c,
      z1 = G/ρ,  vz1 = k·(σ·G + ρ·G′)
  (10) column j of the matrix is (5) to (9) applied to the unit state e_j: an in-plane 4 × 4 at indices 0, 1, 3, 4 and a
       cross-track 2 × 2 at indices 2, 5; the other 16 entries are 0.
  ```

  NaN in all 36 numbers unless every input is finite, mu > 0, 2/|r0| − |v0|²/mu > 0 (an ellipse) and |r0 × v0| > 0. dt may be negative. dt = 0 returns the identity by an explicit branch (the formulas alone give it only to 1.1e-12 at e = 0.9). The bounds below are stated for e ≤ 0.9; the accuracy falls towards e = 1.
- `relativeState` and `absoluteState` are exact in the sense that they use no small-separation approximation. `relativeState` of two given doubles is accurate relative to the separation, because the difference of two close doubles is exact; `absoluteState` and a round trip are limited by one step of a double at |r_t| and |v_t|.
- `relativeKepler` flies both by `keplerUniversal` and inherits its contract (a state with r parallel to v is outside it); mu ≤ 0 gives NaN in every number.
- A target with r = 0 or with r parallel to v has no frame: `relativeState`, `absoluteState` and `relativeKepler` return NaN in every number (the base's rule for `rswBasis`).
- A non-finite number in any input gives NaN in every number returned. Nothing throws.
- A matrix with a non-finite entry in it is returned as NaN in all 36 numbers, by both matrix functions (added in the review round of 2026-12-10 by the orchestrating session's ruling: `cwMatrix(1e-300, 1e308)` returned one −∞ among 35 finite numbers).
- ω is formed as |r_t × v_t| / (r_t · r_t), which overflows above |r_t| of about 1.3e154 m and underflows below about 1.5e-154 m; outside that range the functions are not held to anything (the same round: left as it is, since another form would move the last bit of every answer for no orbit there is).

**The reference, settled here: the exact linearization.** The true transition matrix of this relative state is the derivative of the exact two-body relative motion at zero separation. In mpmath at 140 digits, with an exact Kepler step, column j is (the exact relative state at t0 + dt of a chaser displaced by +d along the j-th unit state, less that of one displaced by −d) / (2d), with d = 1e-40 m for a position and 1e-43 m/s for a rate. It uses no closed form of either model, so both closed forms are held to it. The fixture stores, for the eccentric matrix, formulas (1) to (10) evaluated in mpmath at the case's own doubles (r1 of formula (3) is then the position of the exact Kepler step, not of the base's function), and the generator asserts that they equal the exact linearization there to 1e-60, in form S, before it writes a case.

**Form S, the measure of a matrix in this task.** The entries of a transition matrix differ in size by many orders (1, 1/n and n), some cancel for a small n·dt, and one block is exactly zero for a circular target after whole revolutions, so neither an entry-by-entry relative bound nor "each block against its largest entry" is well posed. Form S: with n the target's mean motion (stored in the fixture), multiply the position-from-rate block by n and divide the rate-from-position block by n; then, for each of the four 3 × 3 blocks, the largest |M − reference| over max(1, the largest |reference|); S is the largest of the four.

- [ ] **Step 1 (reference author): the generator and the fixture.** `make_relative_fixture.py` writes `mpmath-relative.json` with mpmath at 140 digits. The exact Kepler step may be reused from `tests/fixtures/astro/evidence/p3-precheck/lambert/mp_kepler.py` (it takes dt ≥ 0; a negative span is the same step taken on the state with its velocity reversed, the result's velocity reversed again), and the library `relmp.py` of `tests/fixtures/astro/evidence/p3a-precheck/e2/` holds the exact linearization and the closed forms and may be reused (it finds the Lambert folder through the variable P3_REPO; the committed generator finds it from its own path). `fixture_cases.py` there builds exactly the cases below and `fixture_measure.mjs` runs the measuring device on them: the figures marked "on the fixture's cases" in this task are that run's.
  - `families` (4): Earth, mu = 3.986004415e14, perigee radius 6,778,137 m; Earth, the same mu, a = 42,164,000 m; the Moon, mu = 4.9028e12, perigee radius 1,838,000 m; the Moon, the same mu, a = 5,000,000 m. For a family given by its perigee radius, a = r_p / (1 − e).
  - Orientation: inclination, node and argument of perigee each uniform in [0.1, 3.0] rad from numpy `default_rng(20261209)`: 28 draws of the three, for each family in the order above the seven eccentricities of `ya` in the order listed. Every other block reuses the draw of its (family, eccentricity). The seeded directions of `coordinates` come from the same generator after those 28, in the order its loops are written below.
  - `ya` (360 cases): for each family, each e of 0, 1e-8, 0.01, 0.1, 0.3, 0.728312, 0.9 and each start anomaly of 60°, 135°, 270°: n·dt of 1e-3, 0.7, 2π and 10π (336 cases); and for each family, e of 0.1 and 0.728312, the same three anomalies: n·dt = 1e-6 (24 cases). The target's elements are turned into a state at 140 digits and rounded to doubles; the doubles are the case. For e = 0 the three anomalies are angles from the drawn perigee direction. n is the many-digit mean motion of those doubles (√(mu/a³), a from their own energy) and dt is the nominal n·dt, with π at 140 digits, over that n; each is rounded once to a double. Stored: the family, the nominal e, the anomaly, the nominal n·dt, mu, the target's r and v, dt, n, and the 36 numbers of formulas (1) to (10) in mpmath. Some of these targets pass below their body's surface (the Moon's a = 5,000,000 m at e = 0.728312 and 0.9; the Earth's a = 42,164,000 m at e = 0.9): intended, the motion is two-body only.
  - `yaBackwards` (8 cases): each family, e = 0.3, anomaly 135°, n·dt = −2 and −7.3; the same stored fields as `ya`.
  - `yaShort` (8 cases, added in the review round: a module that returned the identity below 1e-3 s passed every case): each family, e = 0.1 and 0.728312, anomaly 135°, n·dt = 1e-9; the same stored fields as `ya`. Held to S ≤ 1e-11 in a case `a very short span`, with the stored matrix more than 1e-10 from the identity in form S (it is 2.4e-9 to 2.7e-9). The pre-check's device on these: 1.55e-15.
  - `cw` (48 cases): for n = √(mu/a³) of each family's e = 0 orbit (a its perigee radius or its a), rounded to a double, and dt the nominal n·dt over that stored n, rounded once: n·dt of 1e-6, 1e-4, 1e-2, 0.1, 0.7, π/2, π, 2π, 7.3, 4π, 10π and −2: n and dt as doubles, and the 36 numbers of the exact linearization of a circular target built at 140 digits with radius (mu / n²)^(1/3) from the stored double n, over the stored double dt, in the orientation of the (family, e = 0) draw and starting at the drawn perigee direction, as `fixture_cases.py` builds it.
  - `coordinates` (120 cases): for each family at e = 0 and then e = 0.3 (anomaly 135°, for e = 0 from the drawn perigee direction), separations of 1e-3, 1, 1e3, 1e5 and 1e6 m, three cases each. A case draws two directions, the offset's and then the rate's, each three standard normals (`Generator.normal(size=3)`) over their length; the offset and a rate of 1e-3 times the separation per second are components in the target's frame, a relative state, from which the chaser is formed at 140 digits and rounded. Stored: the target and the chaser as doubles; `rel`, the many-digit relative state of those two doubles; and `chaserOfRel`, the many-digit chaser of the target and of `rel` read as doubles.
  - `kepler` (144 cases): for the four families, e of 0, 0.1 and 0.728312, anomaly 135°: four start states, each alone (10 m radial; 1 km along-track; 50 km cross-track; a 1 m/s along-track rate), each over 0.25, 1 and 5 revolutions (a revolution is 2π over the many-digit mean motion of the target's doubles; dt rounded once): the target, the relative state, dt, mu and the exact relative state at the end.
  - `keplerBackwards` (16 cases, added in the review round: a `relativeKepler` that flew |dt| passed every case): the four families, e of 0 and 0.1, anomaly 135°, the start states "1 km along-track" and "a 1 m/s along-track rate", over −1 revolution; the same stored fields as `kepler`. Held by the row `the exact two-body answer` to the bounds of e ≤ 0.1. The pre-check's device on these: 9.9e-8 m and 2.3e-11 m/s.
  - Where this step leaves a rounding open (whether a nominal relative state is rounded to doubles before the chaser is formed; whether a direction is normalized in doubles), `fixture_cases.py` is the model and the stored doubles are the case.
- Floats are written with 17 significant digits, compactly, by a small writer of the generator's own, since `json.dump` writes the shortest form (about 0.5 MB; 0.68 MB with `indent=1`). The names of the fields are the reference author's.

- [ ] **Step 2 (reference author): the failing test**, `tests/astro-tools-relative.test.ts`. "Step" is one step of a double: 2⁻⁵² times the power of two at or below the quantity.

| Case | Assertion |
|---|---|
| `the fixture is whole` | 360, 8, 48, 120 and 144 cases, and 8 `yaShort` and 16 `keplerBackwards`; the four families' mu `toBe` the values above |
| `Clohessy–Wiltshire equals the exact linearization` | S ≤ 1e-13 for the 48 cases (on the fixture's cases: 3.8e-15) |
| `the printed zeros are zeros` | the 16 entries outside the in-plane 4 × 4 and the cross-track 2 × 2 are 0 (`=== 0`) in `cwMatrix` and in `yaMatrix`, every case |
| `the eccentric matrix equals the exact linearization` | S ≤ 1e-11 for the `ya` cases with e ≤ 0.728312 (on the fixture's cases: 4.9e-13); S ≤ 5e-10 for e = 0.9 (8.3e-12 there; 1.17e-11 on the pre-check's grid, which is the base's Kepler step) |
| `backwards in time` | S ≤ 1e-11 for the 8 `yaBackwards` cases (on the fixture's cases: 2.2e-15) |
| `a zero span is the identity` | `yaMatrix(target, 0, mu)` and `cwMatrix(n, 0)` are the identity, `toBe`, for one target of each family at e = 0.9 |
| `a circular target built from a state gives Clohessy–Wiltshire` | for the `ya` cases with e = 0: S of `yaMatrix(target, dt, mu)`, with `cwMatrix(n, dt)` as its reference and the case's stored n, ≤ 2e-12 (on the fixture's cases: 1.15e-13; the first text's 1e-12 was inside by 8.7 times) |
| `relativeState equals the many-digit one` | position within 4e-15 × the separation; rate within 4e-15 × (|ω| × the separation + |v_c − v_t|), with the separation |r_c − r_t|, |ω| = |r_t × v_t| / |r_t|² and |v_c − v_t| formed in the test from the case's doubles (pre-check: 3.6e-16 and 2.9e-16 of them) |
| `absoluteState equals the many-digit one` | position within 16 steps at |r_t|, velocity within 64 steps at |v_t| (on the fixture's cases: 0.50 and 2.23 steps, the second on the Moon at a separation of 1,000 km with its rate of 1 km/s) |
| `round trips` | `absoluteState(target, relativeState(target, chaser))` against the chaser: position within 16 steps at |r_t|, velocity within 64 steps at |v_t|; `relativeState(target, absoluteState(target, rel))` against rel: its position part within 16 steps at |r_t|, its rate part within 64 steps at |v_t| (on the fixture's cases: 1.50 and 3.40 steps; 1.12 and 2.45). This case cannot see a convention that is wrong in both directions; the two cases above do |
| `the exact two-body answer` | `relativeKepler` against the fixture, all four families: position within 2e-5 m for e ≤ 0.1 and 5e-4 m for e = 0.728312; rate within 2e-9 m/s for e ≤ 0.1 and 2e-7 m/s for e = 0.728312 (on the fixture's cases: 8.1e-7 m, 9.5e-7 m, 1.35e-10 m/s, 9.0e-11 m/s; on the pre-check's wider grid: 1.6e-6 m, 5.1e-5 m, 1.5e-10 m/s, 6.6e-9 m/s) |
| `mu is used` | the Moon's cases are inside the bounds above; nothing more is asserted. A module with a fixed Earth mu in its matrices fails every Moon case of the matrix rows by 2e-5 or more, and one with it in `relativeKepler` alone fails all 72 Moon cases of the row above, by 150 m or more |
| `not an ellipse, and a bad mean motion` | at dt = 1000 s and again at dt = 0: `yaMatrix` with r = (8e6, 0, 0), mu = 4e14 and v = (0, 1e4, 0) (the energy is exactly 0 in doubles; a speed of √(2mu/R) formed in doubles often is not), v = (0, 1.1e4, 0), v = (1e3, 0, 0) (parallel), and v = (0, 7e3, 0) with mu = 0 and mu = −4e14: NaN in all 36; `cwMatrix` for n = 0 and n = −1e-3: NaN in all 36 |
| `a non-finite input gives NaN in every number returned` | NaN, +∞ and −∞ in each argument position of each of the five functions; and, for `relativeState`, `absoluteState` and `relativeKepler`, a target with r = 0 and one with r parallel to v, and for `relativeKepler` mu = 0 and mu < 0: NaN in every number (a module with a basis of its own would otherwise pass unseen); each preceded by a good call that returns finite numbers |

  Run it. Expected: it fails because `src/astro/tools/relative.ts` does not exist.

- [ ] **Step 3 (implementer): `relative.ts`.** The change of coordinates first, against `coordinates`; then `cwMatrix`; then `yaMatrix` from formulas (1) to (10) as printed; then `relativeKepler`.
- [ ] **Step 4 (implementer): run**, then the hand-off runs.
- [ ] **Step 5 (implementer): three deliberate breaks,** each one of the pre-check's variants. Flip the sign of the two `2s` entries of `cwMatrix`; in `yaMatrix` take J = n·dt, with n the mean motion, in place of k·dt; leave ω × (r_c − r_t) out of `relativeState`. Record the failing cases; restore. (On the fixture's cases the first fails 32 of the 48 `cw` cases, all but n·dt of π, 2π, 4π and 10π, where sin(n·dt) is 0 or nearly; the second fails every `ya` case with e ≥ 0.01, 264 in all, and none with e ≤ 1e-8; the third fails the rate of all 120 `coordinates` cases. Each break fails other rows as well: the first the circular-target row, whose reference is `cwMatrix`; the second all 8 `yaBackwards` cases; the third the rate rows of `kepler` and the round trips. The report says which cases failed, not only that some did.)
- [ ] **Step 6 (implementer): report, fragment, commit.** `docs/development/reports/P3-E2-relative.md` gives the measured worst per case, the minified size of the module, and the D-64 hash of the head beside main's. `changes/claude-p-p3e2-s1.md`. Commit as `Astro (P3-E2): relative motion, held to the exact linearization`.

**Pre-checked** (`tests/fixtures/astro/evidence/p3a-precheck/e2/`; a correct implementation in plain Python floats and the same in JavaScript on the base's own `keplerUniversal` and `rswBasis`, against the many-digit forms; report [P3A-precheck.md](../reports/P3A-precheck.md) §3). The reference is good to 1e-77: a difference step 1e5 times larger moves it by 5.4e-75, and the inertial matrix behind it is symplectic to 9.2e-78. Both closed forms equal it: Clohessy–Wiltshire as printed to 3.3e-87 over 32 cases, formulas (1) to (10) to 1.3e-83 over 1,320 cases, and to 9.0e-74 in a second coding by the plan's author that shares no code with the first (432 cases, the Moon and a negative span among them). What the wrong variants give under the bounds above: the frame turned the other way, rates taken as the inertial difference, and the radial and along-track axes swapped fail every one of 1,698 matrix cases by 1e-7 or more; the two 2s entries flipped fails all but the whole revolutions of a near-circular target; mean motion in the scaling of the rates fails every case with e ≥ 0.001, and mean motion in J every case with e ≥ 0.01; a fixed Earth mu fails every Moon case. A round trip catches none of them.

**For the tool that will call this (3B), not for this task:** what the linear model leaves out, in metres, is in the pre-check's report as a table (a 10 m radial offset at 6,778 km: 0.16 mm after a quarter revolution, 11 mm after one, 0.26 m after five; a 1 km offset: 1.6 m, 110 m, 2.6 km; Clohessy–Wiltshire used on an orbit of e = 0.1: 15 m after a quarter revolution for the 10 m offset). `relativeKepler` in doubles shows it down to about 1 mm: its own noise is 1.5e-6 m or less for a circular target and 5.1e-5 m at e = 0.728312 after five revolutions, so a tool prints "< 1 mm" below that.

---

### Task 4: orbit data messages, OPM and OEM (P3-E7, for OE-3)

> **Needs Task 1 merged** (epochs are read and written with `calendar.ts`). The owner's answer to question 14 of [S20-phase3](S20-phase3.md) §6 is in: up to 17 digits (2026-12-10), which is what the text below is written for.

**What it is.** A reader and a writer of two messages of the CCSDS Orbit Data Messages standard (CCSDS 502.0-B-3, April 2023; version 2 of the messages is 502.0-B-2): the Orbit Parameter Message, one state at one epoch, and the Orbit Ephemeris Message, a table of states. Keyword = value notation (KVN) only; XML is not read or written. The module turns text into numbers and back and judges nothing else: it keeps a frame's and a time system's name as text, and a caller decides which it can use. The CSV with inputs and sources of OE-3, and files kept per profile, are not in this task (they need the tool: 3B).

**Files:**
- Create: `src/astro/tools/odm.ts`
- Create: `tests/astro-tools-odm.test.ts`
- Create: `tests/fixtures/astro/tools/odm/make_odm_fixture.py`, `odm.json`, `base.opm`, `base.oem`, `written.opm`, `written.oem`, `reference.opm`, `reference.oem`, and `broken/` (41 files) in the same folder

**Interfaces:**
- Consumes: `Jd2` of `../base/time`; `State` of `../base/frames`; `V3` of `../base/geodesy`; `parseIso`, `isoOf` of `./calendar`.
- Produces:

```ts
/** creationDate is kept as its text and must be an epoch's text (below) */
export interface OdmHeader { version: string; comments: string[]; classification?: string; creationDate: string; originator: string; messageId?: string }
export interface OdmMetadata { comments: string[]; objectName: string; objectId: string; centerName: string;
  refFrame: string; refFrameEpoch?: string; timeSystem: string }
export interface Opm {
  header: OdmHeader; metadata: OdmMetadata;
  /** the comments before EPOCH */
  comments: string[];
  /** in the file's own time system */
  epoch: Jd2;
  /** metres and m/s (the file holds km and km/s) */
  state: State;
  /** kg, m², dimensionless, m², dimensionless */
  spacecraft?: { comments: string[]; mass?: number; solarRadArea?: number; solarRadCoeff?: number; dragArea?: number; dragCoeff?: number };
  /** every keyword line of the Keplerian, covariance, maneuver and user-defined blocks, and the COMMENT lines before
   *  those blocks (key 'COMMENT'), in file order; the value as written after '=', units included, blanks at its two ends
   *  removed. The keys are checked against the tables below (place, all or none); the values are not looked into */
  other: { key: string; value: string }[];
}
export interface OemSegment {
  metadata: OdmMetadata & { startTime: Jd2; stopTime: Jd2; useableStartTime?: Jd2; useableStopTime?: Jd2;
    interpolation?: string; interpolationDegree?: number };
  comments: string[];
  /** metres, m/s and, where the file has them, m/s² */
  states: { t: Jd2; r: V3; v: V3; a?: V3 }[];
  /** the lines between COVARIANCE_START and COVARIANCE_STOP, as text; not looked into */
  covarianceText: string[];
}
export interface Oem { header: OdmHeader; segments: OemSegment[] }

export type OdmErrorCode = 'not-an-odm' | 'unsupported-version' | 'missing-keyword' | 'keyword-out-of-place' | 'unknown-keyword'
  | 'bad-line' | 'bad-number' | 'bad-epoch' | 'bad-unit' | 'empty-segment' | 'not-ascending' | 'outside-segment-span'
  | 'time-system-changes' | 'not-finite';
export interface OdmError { line: number; code: OdmErrorCode; text: string }
export type OdmResult<T> = { ok: true; value: T } | { ok: false; error: OdmError };

export function parseOpm(text: string): OdmResult<Opm>;
export function parseOem(text: string): OdmResult<Oem>;
export function writeOpm(m: Opm): OdmResult<string>;
export function writeOem(m: Oem): OdmResult<string>;
/** The text of a double held in a unit 10^shift smaller than the file's (3 for km from m); null when x is not finite. */
export function numberText(x: number, shift: 0 | 3): string | null;
/** The double of a number's text; NaN when the text is not a number of the standard's form. It may be infinite. */
export function numberOf(text: string, shift: 0 | 3): number;
```

**Numbers: a state comes back bit for bit.** A state is held in metres and written in kilometres. Dividing by 1,000 and multiplying back does not return the same double (1.58 % of orbital-size values come back one step off). The text is therefore made from the metre value's own shortest decimal form with the point moved, and no arithmetic touches the number.

  *Writing a double x with shift k (3 for a position, a velocity or an acceleration; 0 for everything else):*
  1. If x is NaN or infinite: no text (`'not-finite'`).
  2. If x is zero: `0.0`, or `-0.0` for negative zero.
  3. Take the digit string s (1 to 17 digits, no leading or trailing zero) and the integer p with |x| = 0.s × 10^p, s being the shortest that converts back to |x|. In TypeScript: `[m, e] = Math.abs(x).toExponential().split('e')`; s is m without its point; p = `Number(e)` + 1.
  4. q = p − k.
  5. If −2 ≤ q ≤ 0: `0.`, then −q zeros, then s. If 1 ≤ q ≤ 21: when s has at most q digits, s padded with zeros to q digits, then `.0`; otherwise the first q digits of s, a point, the rest. Otherwise: the first digit of s, a point, the rest of s (or `0` when there is none), `E`, and q − 1 as an integer with no plus sign.
  6. A `-` first if x is negative.

  *Reading a token with shift k:*
  1. It must match `^([+-]?)(\d+)(?:\.(\d+))?(?:[eE]([+-]?\d+))?$` (sign S, digits I, fraction F, exponent e); otherwise `'bad-number'`.
  2. Convert once, with `Number()`, the text S + I + F + `e` + (e − the length of F + k), e taken as 0 when absent.
  3. If the result is not finite: `'not-finite'`.

- This holds between this module's writer and its reader. A reader that multiplies by 1,000, as the reference tool does, returns the neighbouring double for about 18 % of the numbers this writer makes (and for 1.6 % of its own). A file from such a tool, read here, gives the correctly rounded value of its text, which is one step from that tool's own reading in about 18 % of numbers and never more.
- The text may carry 17 significant digits. The standard's 7.5.6 and 7.5.7 say 16 or fewer; 36.7 % of doubles need 17 to come back, and the reference tool writes 17 too. The owner chose 17 on 2026-12-10 (question 14; DECISIONS); the tool that exports such a file says so to its user (3B).
- The longest number text is 24 characters, so an OEM line of an epoch with nine decimals and nine numbers is at most 254 characters, the standard's limit for a line (7.3.2).

**Epochs.** Read with `parseIso`: the calendar and the day-of-year forms, an optional final Z, any count of decimals with at least one digit after a point. Written with `isoOf(t, 9)`, then the trailing zeros of the fraction and a bare point removed. An epoch that came from a text of at most nine decimals comes back as its canonical text (the calendar form, no Z, the fraction's trailing zeros and a bare point removed) and the same two parts; any other two-part date comes back as the same instant within 7e-10 s, split at 0 h. A seconds field of 60 or more is `'bad-epoch'`: the standard and the reference tool allow a leap second there, and this base's UTC cannot hold one.

**What is read.** Versions 2.0 and 3.0 exactly (the text of the version line; anything else, 1.0 included, is `'unsupported-version'`; CLASSIFICATION and MESSAGE_ID are taken in a 2.0 file too). Lines end in LF, CR LF or CR; a byte-order mark before the first line is skipped; blank lines are skipped anywhere; blanks round `=`, before a key and after a value are free. Keys are upper case; a key in lower case is `'bad-line'`. CREATION_DATE and REF_FRAME_EPOCH are kept as text and must read as epochs (`'bad-epoch'`). INTERPOLATION_DEGREE is an integer's text (`[+-]?\d+`). A value's units, where the standard gives the keyword units, may follow it in square brackets after at least one blank and must then be exactly the standard's (`[km]`, `[km/s]`, `[kg]`, `[m**2]`, …), else `'bad-unit'`. A TAB, or a character outside printable ASCII, anywhere: `'bad-line'`. The keywords, their blocks and their order are the standard's, in the two tables below; a well-formed keyword the message does not have is `'unknown-keyword'`, and a COMMENT anywhere but before the first keyword of its block is `'keyword-out-of-place'`. Within a block the reader goes by rank: a keyword that ranks at or before the last one read in that block (its own second appearance included) is `'keyword-out-of-place'`, at its own line; a mandatory keyword, or a member of an all-or-none group, still missing when the block ends is `'missing-keyword'`. So X and Y swapped is out of place at X's line, not a missing X.

  Settled on 2026-12-10, after one more reader, where the paragraph above left a seat to guess (the standard is not in the repository, and an implementer needs none of it beyond this text):
  - **Lines that are not `KEY = value`.** A comment is the line `COMMENT text`: written with one blank; read, its text is what follows the word with the blanks at both ends removed (an empty comment is allowed). META_START, META_STOP, COVARIANCE_START and COVARIANCE_STOP stand alone on their line.
  - **An empty value** (`ORIGINATOR =`) is `'missing-keyword'`, at that line.
  - **The first line** that is not blank must be the version line of the message asked for: a CCSDS_OEM_VERS line given to `parseOpm`, or the other way, is `'not-an-odm'`.
  - **Units** are looked at only on the keywords of the state and of the spacecraft block: X, Y, Z `[km]`; X_DOT, Y_DOT, Z_DOT `[km/s]`; MASS `[kg]`; SOLAR_RAD_AREA and DRAG_AREA `[m**2]`. SOLAR_RAD_COEFF and DRAG_COEFF have none, and a bracket after either is `'bad-unit'`. In the tables above a unit in brackets belongs to the keywords listed with it up to the semicolon before them, so ECCENTRICITY has none. A value kept in `other` keeps its brackets, unchecked. An OEM data line carries no units.
  - **REF_FRAME_EPOCH** is read as optional in both versions; its condition is not checked.
  - **The covariance keywords** are named C<row>_<column>, in this order: CX_X, CY_X, CY_Y, CZ_X, CZ_Y, CZ_Z, CX_DOT_X, CX_DOT_Y, CX_DOT_Z, CX_DOT_X_DOT, CY_DOT_X, CY_DOT_Y, CY_DOT_Z, CY_DOT_X_DOT, CY_DOT_Y_DOT, CZ_DOT_X, CZ_DOT_Y, CZ_DOT_Z, CZ_DOT_X_DOT, CZ_DOT_Y_DOT, CZ_DOT_Z_DOT. COV_REF_FRAME is optional beside them and may stand without them.
  - **Maneuvers.** MAN_EPOCH_IGNITION directly after MAN_DV_3 opens another maneuver. Inside a maneuver the seven come one after another: a maneuver keyword that ranks at or before the last one read is `'keyword-out-of-place'` (MAN_EPOCH_IGNITION inside an unfinished maneuver among them), and one that skips a member is `'missing-keyword'`, at its own line; a maneuver cut short by the end of the block is `'missing-keyword'`.
  - **USER_DEFINED_x** lines come in any order among themselves.
  - **INTERPOLATION_DEGREE** that is not an integer's text is `'bad-number'`.
  - **An OEM data line** is judged in this order: the count of its fields (`'bad-line'`), its epoch, its numbers left to right, its order after the state before it (`'not-ascending'`), the segment's span (`'outside-segment-span'`). A keyword line between two data lines is `'keyword-out-of-place'`.
  - **`'time-system-changes'`** is reported at the TIME_SYSTEM line of the segment that changes it.

  Ruled in the review round of 2026-12-10/11, where the text above was still open and the generator's reader and the module read it two ways (each is the module's reading, and now pinned by a case):
  - A COMMENT line before the first USER_DEFINED_x line is read into `other`, with the key `COMMENT`.
  - An empty comment is written as the line `COMMENT`, with no blank after it.
  - A version line with an empty value is `'missing-keyword'` at that line.
  - In an OEM, a metadata keyword met before its segment's META_START is `'keyword-out-of-place'` at its own line.
  - A well-formed keyword the message does not have is `'unknown-keyword'` wherever it stands: between two data lines, EPOCH in an OEM header, a bare META_START in an OPM.
  - A data line where none may stand, after COVARIANCE_STOP, is `'bad-line'`.

  *OPM* (M mandatory, O optional, C conditional; 3.0 / 2.0; "-" absent from 2.0):

| Block | Keywords, in order | 3.0 / 2.0 | Here |
|---|---|---|---|
| header | CCSDS_OPM_VERS; COMMENT; CLASSIFICATION; CREATION_DATE; ORIGINATOR; MESSAGE_ID | M; O; O / -; M; M; O / - | read into `header` |
| metadata | COMMENT; OBJECT_NAME; OBJECT_ID; CENTER_NAME; REF_FRAME; REF_FRAME_EPOCH; TIME_SYSTEM | O; M; M; M; M; C / O; M | read into `metadata` |
| state | COMMENT; EPOCH; X; Y; Z [km]; X_DOT; Y_DOT; Z_DOT [km/s] | O; M | `comments`, `epoch`, `state` |
| Keplerian | COMMENT; SEMI_MAJOR_AXIS [km]; ECCENTRICITY; INCLINATION; RA_OF_ASC_NODE; ARG_OF_PERICENTER [deg]; TRUE_ANOMALY or MEAN_ANOMALY [deg]; GM [km**3/s**2] | all or none (one of the two anomalies) | kept in `other`; a part of the block is `'missing-keyword'` |
| spacecraft | COMMENT; MASS [kg]; SOLAR_RAD_AREA [m**2]; SOLAR_RAD_COEFF; DRAG_AREA [m**2]; DRAG_COEFF | each O; MASS required with a maneuver in a 3.0 file (the reference tool refuses a spacecraft block without MASS; this module follows the standard) | read into `spacecraft` |
| covariance | COMMENT; COV_REF_FRAME; CX_X … CZ_DOT_Z_DOT (21, lower triangle, row by row) | all 21 or none | kept in `other` |
| maneuver, repeatable | COMMENT; MAN_EPOCH_IGNITION; MAN_DURATION [s]; MAN_DELTA_MASS [kg]; MAN_REF_FRAME; MAN_DV_1; MAN_DV_2; MAN_DV_3 [km/s] | all seven, in this order | kept in `other` |
| user-defined | USER_DEFINED_x, any number | O, last | kept in `other` |

  *OEM* (the header as the OPM's, with CCSDS_OEM_VERS):

| Block | Keywords, in order | 3.0 / 2.0 | Here |
|---|---|---|---|
| metadata | META_START; COMMENT; OBJECT_NAME; OBJECT_ID; CENTER_NAME; REF_FRAME; REF_FRAME_EPOCH; TIME_SYSTEM; START_TIME; USEABLE_START_TIME; USEABLE_STOP_TIME; STOP_TIME; INTERPOLATION; INTERPOLATION_DEGREE; META_STOP | M; O; M; M; M; M; C / O; M; M; O; O; M; O; C (required with INTERPOLATION in a 3.0 file) / O; M | read into the segment's `metadata` |
| data | COMMENT (before the first line only); then lines of an epoch and 6 or 9 numbers, one or more blanks between them: X Y Z [km], X_DOT Y_DOT Z_DOT [km/s], and X_DDOT Y_DDOT Z_DDOT [km/s**2] | at least one line | `comments`, `states`; a line of another count of fields is `'bad-line'`; none is `'empty-segment'` |
| covariance | COVARIANCE_START; …; COVARIANCE_STOP | O | the lines between, as `covarianceText` |

- Two rules for an OEM are this module's own, where the standard's text for the ephemeris lines and the reference tool require nothing: within a segment each state is later than the one before it (`'not-ascending'`), and no state is before START_TIME or after STOP_TIME (`'outside-segment-span'`). An interpolating tool that met a file without them would answer wrongly without saying so. Epochs may repeat between two segments (the standard's 5.2.4.4). A later segment in another time system is `'time-system-changes'` (5.2.4.5).
- **What is written.** Version 3.0, whatever `header.version` holds. One keyword a line as `KEY = value`, units in brackets after one blank where the standard gives them, no padding, LF line ends, no blank lines, the blocks and keywords in the tables' order; `other` entries up to the last Keplerian keyword before the spacecraft block and the rest after it. INTERPOLATION_DEGREE is written as an integer. The writer refuses whatever its own reader would refuse (it reads its text back before returning it), a number or a part of a date that is not finite (`'not-finite'`), a finite date outside the years 1 to 9999 (`'bad-epoch'`), and a line over 254 characters or with a character outside printable ASCII (`'bad-line'`).
- **Errors.** The first fault in reading order is the one reported. `line` is the 1-based line of the fault; for `'missing-keyword'` and `'empty-segment'` it is the line at which the reader found the thing missing, and the tests do not pin it. `text` is for a person and is not pinned. A writer's refusal that belongs to no line has `line` 0. Nothing throws.

- [ ] **Step 1 (reference author): the generator and the fixtures.** `make_odm_fixture.py` (the Orekit environment, and pyerfa) holds its own writer and reader by the rules above; `mock_odm.py` of `tests/fixtures/astro/evidence/p3a-precheck/e7/` is nearly one and may be reused once it is brought to this text in the places where it differs: it accepts version 1.0; it wants INTERPOLATION_DEGREE in a 2.0 file; it looks for a missing mandatory keyword of an OPM only at the end of the file, where the text says when its block ends; it reports `'time-system-changes'` at the segment's META_STOP, where the text says the TIME_SYSTEM line. No example of the standard is copied: every file is made here.
  - `odm.json`, `numbers` (2,044): 2,000 doubles from numpy `default_rng(20261209)` (1,000 of orbital size, magnitudes log-uniform from 1e-3 to 1e9, half of them negative; 1,000 raw bit patterns, the non-finite ones redrawn) and the 44 values of `EDGES` in `sample.py` of the evidence folder (zero and negative zero, 1e-7, 1.5e21, the powers of ten at which the form changes, the smallest and largest doubles, subnormals, integers, values below 1 mm): each with its text at shift 3 and at shift 0.
  - `base.opm`, `base.oem`: two minimal messages, as `OPM` and `OEM` of `cases.py` of the evidence folder (an OPM of a header, the metadata, the state, MASS and SOLAR_RAD_COEFF, 17 lines: the version line, CREATION_DATE, ORIGINATOR, OBJECT_NAME, OBJECT_ID, CENTER_NAME, REF_FRAME, TIME_SYSTEM, EPOCH at line 9, X to Z_DOT at lines 10 to 15, MASS, SOLAR_RAD_COEFF; an OEM of one segment of three states a minute apart, 15 lines), and their content as JSON in the interface's shape (`baseOpm`, `baseOem`).
  - `epochs` (300): texts with 0 to 9 decimals in both forms, with and without Z, on days drawn from the same generator over 1960-01-01 to 2100-12-31, each with the two parts of `erfa.dtf2d('TAI', …)` and its `canonical` text (the calendar form, no Z, the fraction's trailing zeros and a bare point removed). `dates` (200): two-part dates, the day uniform over the same span and the fraction uniform in [0, 1), each in the first three splits of Task 1's fixture (the day's Julian date at 0 h and the fraction; 2400000.5 and the rest; the whole date in one double and 0).
  - `opm` and `oem`: one full message of each as JSON in the interface's shape (the `station` orbit, propagated by Orekit from the initial state of `tests/fixtures/astro/trajectories/orekit-station.json` as `samples.py` of the evidence folder does, since that file holds hourly states and no accelerations; every date of the content is `parseIso` of a text of at most nine decimals, so that the writer's text does not hang on how a date that is no such text rounds; the OEM with two segments, one with accelerations and one without, comments, a covariance section; the OPM with every block, a second maneuver among them), and `written.opm`, `written.oem`: the generator's writer's text of them.
  - `reference.opm`, `reference.oem`: the same content written by Orekit 13.1.9 (`WriterBuilder`, KVN), with its padding, its units column, its blank lines and its 17 digits; and `referenceReading`: for each number of the state lines of those two files (positions, velocities, accelerations: shift 3) and of the OPM's spacecraft block (shift 0), in file order, the correctly rounded value of its text times 10^shift (by Python's `fractions`), and Orekit's own reading of it. The numbers of `other` are not in it.
  - `broken/` and `broken` in `odm.json`: 41 files (26 in the first text; 15 added in the review round, each a rule the text settles that no case held: units glued to a number, a maneuver member skipped and a maneuver cut short, a covariance with 20 of its 21 keys, a COMMENT out of place in an OPM and in an OEM's metadata, OBJECT_ID missing from each message, REF_FRAME_EPOCH that is no epoch, a bracket after SOLAR_RAD_COEFF, a degree that is not an integer's text, META_START missing, an unknown keyword between data lines, a data line after the covariance, an empty version line; `make_odm_fixture.py` lists them), each `base.opm` or `base.oem` with one change, and the code a reader must give; the line where the table pins one:

    | File | The one change to the base message | Code | Line |
    |---|---|---|---|
    | `not-an-odm.opm` | the version line removed | `not-an-odm` | 1 |
    | `unsupported-version.opm` | version 4.0 | `unsupported-version` | 1 |
    | `missing-keyword.opm` | Z_DOT removed | `missing-keyword` | - |
    | `missing-keyword-header.opm` | ORIGINATOR removed | `missing-keyword` | - |
    | `missing-keyword.oem` | STOP_TIME removed | `missing-keyword` | - |
    | `missing-keyword-group.opm` | SEMI_MAJOR_AXIS and ECCENTRICITY lines added after the state | `missing-keyword` | - |
    | `keyword-out-of-place.opm` | the X and Y lines swapped | `keyword-out-of-place` | 11 |
    | `keyword-out-of-place-twice.opm` | the OBJECT_ID line written twice | `keyword-out-of-place` | 6 |
    | `keyword-out-of-place-comment.oem` | a COMMENT line between the first two states | `keyword-out-of-place` | 14 |
    | `unknown-keyword.opm` | `FOO = 1` added before EPOCH | `unknown-keyword` | 9 |
    | `bad-number.opm` | a comma for the point in X | `bad-number` | 10 |
    | `bad-number.oem` | `km` glued to the first number of the first state | `bad-number` | 13 |
    | `bad-epoch.opm` | EPOCH on 30 February | `bad-epoch` | 9 |
    | `bad-epoch-leap.opm` | EPOCH = 2016-12-31T23:59:60 | `bad-epoch` | 9 |
    | `bad-epoch.oem` | the second state's epoch without its seconds | `bad-epoch` | 14 |
    | `bad-unit.opm` | X given with `[m]` | `bad-unit` | 10 |
    | `bad-unit-mass.opm` | MASS given with `[g]` | `bad-unit` | 16 |
    | `bad-line.opm` | the `=` of the OBJECT_NAME line removed | `bad-line` | 4 |
    | `bad-line.oem` | the second state with its epoch and five numbers | `bad-line` | 14 |
    | `empty-segment.oem` | the three states removed | `empty-segment` | - |
    | `not-ascending.oem` | the first two states swapped | `not-ascending` | 14 |
    | `not-ascending-twice.oem` | the first state written twice | `not-ascending` | 14 |
    | `outside-segment-span.oem` | STOP_TIME one minute earlier | `outside-segment-span` | 15 |
    | `outside-segment-span-start.oem` | START_TIME one minute later | `outside-segment-span` | 13 |
    | `not-finite.opm` | X = 1E999 | `not-finite` | 10 |
    | `time-system-changes.oem` | a second segment, in TAI | `time-system-changes` | 21 |

    The generator makes each with its own reader's code and line and stops if they are not the table's; `errors.py` of the evidence folder builds 24 of them, a few with another wording that gives the same code and line (it removes the `=` of OBJECT_NAME, glues `km` to the second number, moves STOP_TIME by 30 s); this table is the rule.

- [ ] **Step 2 (reference author): the failing test**, `tests/astro-tools-odm.test.ts` (it reads the text files with `readFileSync`, and replaces CR LF by LF in what it reads, so that a checkout whose tool converted the line ends does not fail a comparison character for character; the writer's own text is compared as it is).

| Case | Assertion |
|---|---|
| `the fixture is whole` | 2,044 numbers, 300 epoch texts, 200 dates, 41 broken files, 14 codes among them; `parseOpm(base.opm)` and `parseOem(base.oem)` equal `baseOpm` and `baseOem` |
| `a number's text` | `numberText(x, 3)` and `numberText(x, 0)` equal the fixture's texts |
| `a number comes back` | `numberOf(numberText(x, k), k)` is x, `Object.is`, for every number and both shifts |
| `the writer's text` | `writeOpm(opm)` and `writeOem(oem)` equal `written.opm` and `written.oem`, character for character |
| `the reader's content` | `parseOpm(written.opm)` and `parseOem(written.oem)` equal the fixture's content: every text equal, every number and every part of every date `Object.is` |
| `a file from another tool` | `reference.opm` and `reference.oem` are read; every number is `Object.is` the correctly rounded value of `referenceReading`, and within 2 steps of a double of Orekit's own reading (pre-check: 1 step, in 17 to 18 % of numbers) |
| `an epoch's text and back` | the module exports no epoch function, so each of the 300 texts is put in the EPOCH line of `base.opm` and parsed: `epoch`'s two parts `toBe` the fixture's; and the EPOCH line of `writeOpm` of that result is `EPOCH = ` and the fixture's `canonical` |
| `any date and back` | for the 200 dates in each split, set as `epoch` of `baseOpm`: `parseOpm(writeOpm(…))` gives the instant within 7e-10 s, compared part by part (pre-check: 5.18e-10 s) |
| `the day-of-year form` | `base.opm` with EPOCH = `2024-080T12:00:00` and with `2024-03-20T12:00:00`, with `2023-365T06:00:00` and with `2023-12-31T06:00:00`: the same two parts |
| `each broken file` | the code is the fixture's, and the line where the fixture pins one |
| `the writer refuses` | on `baseOpm` and `baseOem`, one change each: NaN, +∞ and −∞ in turn in every number of the message (each component of the state and of every OEM state and acceleration, each spacecraft number, each part of `epoch`, `startTime`, `stopTime` and the two useable times; the accelerations and the useable times, which the base messages lack, are added by the change): `'not-finite'`; an epoch in the year 12000 and a `creationDate` of `today`: `'bad-epoch'`; a line break in a comment, a non-ASCII object name, a comment of 300 characters: `'bad-line'`; states out of order: `'not-ascending'`; a state after `stopTime`: `'outside-segment-span'`; no states: `'empty-segment'`; no segments, an empty originator, two of the seven Keplerian entries in `other`: `'missing-keyword'`; a key in `other` the standard does not have: `'unknown-keyword'`; a user-defined entry before a maneuver in `other`: `'keyword-out-of-place'` |
| `the longest line` | an OEM state whose nine numbers are all −1.2345678901234567e-300 (m, m/s, m/s²) at an epoch of 2024-03-20T12:00:00.123456789 is written as a line of exactly 254 characters, and is read back |
| `forms` | built in the test by replacement on `base.opm` and `base.oem` (a committed file with CR would be changed by the repository's `.gitattributes`): the version line as 2.0 is read, and CLASSIFICATION and MESSAGE_ID in it; as 1.0 it is `'unsupported-version'`; CR LF and CR line ends, a byte-order mark, blank lines, padded keys and blanks round `=` are read to the same content; a TAB and a non-ASCII character are `'bad-line'`; a lower-case key is `'bad-line'`; MEAN_ANOMALY in place of TRUE_ANOMALY in a whole Keplerian block is read; INTERPOLATION without INTERPOLATION_DEGREE is `'missing-keyword'` in a 3.0 file and read in a 2.0 file; a maneuver without MASS is `'missing-keyword'` in a 3.0 file |
| `number forms` | `numberOf` of `.5`, `5.`, `0x10`, the empty text, `Infinity`, `1,5`, ` 1` and `1D3` is NaN for both shifts; of `+1.5e3`, `1E3` and `007.50` it is 1500, 1000 and 7.5 at shift 0; of `1e999` it is infinite; `numberText` of NaN, +∞ and −∞ is null |
| `nothing throws` | `parseOpm` and `parseOem` of an empty text, of 10,000 bytes from mulberry32 seeded 20261209 read as Latin-1, and of each `.opm` and `.oem` fixture file cut at every tenth character: a result, never an exception |

  Run it. Expected: it fails because `src/astro/tools/odm.ts` does not exist.

- [ ] **Step 3 (implementer): `odm.ts`.** `numberText` and `numberOf` first, against `numbers`; then the OPM; then the OEM.
- [ ] **Step 4 (implementer): run**, then the hand-off runs.
- [ ] **Step 5 (implementer): three deliberate breaks.** Read km as metres; write numbers with `toPrecision(15)`; accept states out of order. Record the failing cases; restore.
- [ ] **Step 6 (implementer): report, fragment, commit.** `docs/development/reports/P3-E7-odm.md` gives the measured results per case, the minified size of the module, the reason if the diff passes 400 lines, and the D-64 hash of the head beside main's. `changes/claude-p-p3e7-s1.md`. Commit as `Astro (P3-E7): OPM and OEM read and written, a state back bit for bit`.

**Pre-checked** (`tests/fixtures/astro/evidence/p3a-precheck/e7/`; a reader and a writer in plain Python by these rules, and the number steps again in JavaScript on Node; report [P3A-precheck.md](../reports/P3A-precheck.md) §4). The number rule: 1,000,000 seeded doubles and 44 edge forms written and read, none differing, in Python and in Node, with the same text from both. The dividing way: 18,187 of 1,000,000 fail to come back; 15 significant digits: 839,606. The reference tool forms metres as the text's double times 1,000 in 335,529 of 335,529 numbers. Its files, read by these rules: none of 335,529 differs from the correctly rounded value. Epochs: 300,000 texts of at most nine decimals come back as the same text and the same parts; no count of decimals returns every fraction of a day bit for bit (16.5 % of doubles in [0, 1) are no seconds-of-day value at all). The keyword tables: the standard's text (both issues), and the reference reader's behaviour with each keyword removed, repeated and moved. The 24 broken files each get their code from the mock; the reference reader accepts 12 of them, which is why the codes rest on the standard and on two stated rules of this module's own. All eight wrong variants fail a case: km read as metres, position and velocity columns swapped, the day of the year off by one, 15 digits, states accepted out of order, units taken as part of a number (strictly and leniently), and the dividing way. A file of 259,201 states (34.5 MB) is read in 0.9 s of per-line work in Node, with 115 MB of heap: no streaming form is needed, and a page would do it in a worker.

**Terms.** CCSDS states on its site that "reasonable reuse of materials published in CCSDS documents is permitted with attribution". That is not a licence text, and the standard's PDF carries none. Nothing of the standard is copied: the keyword names are facts of a format, and every sample file is made by the generator. Whether an annex example may be committed is the owner's, and this task does not need one.

---

## After this plan

- The other engines of [S20-phase3](S20-phase3.md) §3A (E-3 the transition matrix, E-4 finite burns and targeting, E-5 covariance, E-6 batch least squares, E-8 the second-order solvers) lean on what W-L leaves and are written as tasks after it has merged.
- The gate's held-out sets: for Task 2 the seeded sample of the pre-check (`sample_cases.py` of `p3a-precheck/e1/`, drawn again with another seed); for Task 3 the case grid of `p3a-precheck/e2/` beyond the fixture's; for Tasks 1 and 4 seeded instants and numbers of the gate's own.
- Wiring any of these into a page is 3B, after W-L: a panel, a job, texts in three languages, a size the owner signs.
