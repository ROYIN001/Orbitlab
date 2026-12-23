# S20 Phase 4 · Realistic ascents for flights that were never flown (LV-1 to LV-4). Draft brief

> **Status, 2026-12-23: a draft with its pre-check; not to be dispatched.** Written by the session on `claude/project-thread-ogqyf6` on main `084b0843`, after the owner's answer of 2026-12-23, 17:04Z ([DECISIONS](../../DECISIONS.md), "Decided 2026-12-23"). It widens LV-3 of [S20-physics-foundation](S20-physics-foundation.md) §5.5 from "fitted on some flights" to a method that designs a flight nobody has flown. No code, no figure and no flight of the app changes with this PR.

## สรุปสำหรับเจ้าของ

- **สิ่งที่คุณขอ (23 ธ.ค.):** หาข้อมูลจากแหล่งอ้างอิงให้เรียบร้อย แล้วหาวิธีคำนวณการบินที่สมจริงสำหรับเที่ยวบินทดลองหรือสมมุติ ให้ค่าการบินใกล้ความจริงที่สุด
- **สาเหตุที่แอปวันนี้ยังไม่ใกล้:** จรวดหนึ่งลำใช้ท่าเอียงชุดเดียวกับทุกน้ำหนักบรรทุกและทุกวงโคจร แต่เที่ยวบินจริงออกแบบใหม่ทุกเที่ยว
- **วิธีที่เสนอ:** ให้แอปออกแบบเส้นทางของแต่ละภารกิจเอง โดยลองมุมเอียงหลายค่าและเลือกค่าที่เหลือเชื้อเพลิงมากที่สุด ตามลำดับการบินแบบเดียวกับที่ใช้ในงานวิจัย
- **ผลลองในแอปจริงกับเที่ยวบินที่รู้คำตอบแล้ว:** ความสูงของ Bangabandhu-1 คลาดจาก 14 % เหลือ 2 % GPS III จาก 7 % เหลือ 3 % PSLV จาก 33 % เหลือ 15 % และ H3 จาก 39 % เหลือ 12 % แต่ CRS-16, Soyuz ที่มีลูกเรือ และ Ariane 64 แย่ลง
- **ยังไม่ใช่ข้อพิสูจน์:** วิธีนี้ปรับขึ้นขณะที่เห็นเที่ยวบินเหล่านี้ จึงต้องตัดสินด้วยเที่ยวบินชุดใหม่ที่ปิดไว้ เปิดดูได้ครั้งเดียว และเกณฑ์เขียนไว้ในส่วนที่ 6 ก่อนเห็นผล
- **สิ่งที่จะถามคุณภายหลัง:** ตารางค่าก่อนและหลังของทุกเที่ยวบินที่ขยับ ข้อความบนหน้าจอ และการรันทดสอบชุดใหญ่หนึ่งรอบ ไม่มีเที่ยวบินใดในแอปเปลี่ยนก่อนคุณเห็นตาราง

The English text below says everything this summary says.

## 1. What is wrong today

`guidanceDefaults` (`src/data/vehicles.ts`) gives each vehicle one kick angle and one turn rate, whatever the payload and the orbit, and `planMission` sends almost every flight through a 200 km parking orbit. `autotune.ts` can search a kick for a mission, but only when asked, and only that kick. A real ascent is designed for its mission. [VALIDATION](../../VALIDATION.md) already says that one pitch programme per vehicle cannot follow it.

Three further causes were found by the pre-check:

1. **Launch heading.** H3 F3 left Tanegashima on 90.5° for a 97.9° orbit and turned south later ([JAXA's launch plan](https://www.jaxa.jp/press/2024/04/files/20240426-1_01.pdf)). The site's window in `src/data/sites.ts` is 90° to 190°, so the app flies it straight south and has too much speed at every point. Sriharikota has the same fault: PSLV flies round Sri Lanka.
2. **Falcon 9's first stage is too strong after max q.** The five flights with telemetry gain speed as if the stage gave about 0.9 of its rated thrust from T+75 s. The rating is SpaceX's "up to".
3. **The frame of H3 F3's speeds.** JAXA's table says inertial; `tests/validation/reference-data.ts` says "frame not stated" and compares them with the air-relative speed.

## 2. The method

The order of phases is the usual one in the literature, for example [arXiv 1910.03268](https://arxiv.org/pdf/1910.03268): a vertical rise, a short pitch-over, a gravity turn, and a linear-tangent law in the vacuum.

1. Vertical to 100 m, on the site's launch heading.
2. A pitch-over (kick) of 1° to 60° in max(10 s, kick / 1.2 °/s).
3. A gravity turn (thrust along the air-relative velocity) while q is above 500 Pa.
4. From there to the cut-off, thrust along H + (a + b·τ)·U + c·(1 + d·τ)·N in the inertial frame: U up, H along the horizontal speed still to be gained, N across. The unknowns a, b, c and the time T are solved for radius, radial speed, horizontal speed and inclination. A flight that has to turn into its plane does it here.
5. The kick that leaves the most mass wins.
6. The insertion is direct when the mass left covers the last stage's dry mass and the payload; otherwise through a 185 km perigee whose apogee is the target, the second burn charged by the rocket equation. A flight to a station keeps its published insertion orbit.
7. The fairing goes at 1,135 W/m², or later where the vehicle's own data say so.

Thrust and mass flow against time come from the app's own vehicle, so throttle buckets, reserves and staging are the app's.

**How the app flies it.** The design gives a table of pitch against time. `GuidanceParams.pitchProgram` already flies such a table in both flight models, with the closed loop from its last point. One thing is missing. On a direct insertion the cut-off rules of `src/physics/sim/ascent.ts` read an apoapsis past the target as a stall or a runaway and stop the engine early (SSO-A at 449 km, still climbing at 511 m/s), so a designed flight must be cut off on its orbit's energy and not on its apoapsis. That is a new rule, off for every flight that has no design.

## 3. What the pre-check gives

Mean error against the published points, the app's own point mass flying the design's table ("A": the table to the end of the gravity turn, then the closed loop; "B": to 60 s before the cut-off).

| Flight | height: app, A, B | speed: app, A, B |
|---|---|---|
| CRS-16 | 5, 11, 11 % | 6, 13, 13 % |
| SSO-A | 8, 5, 6 | 15, 15, 17 |
| Iridium-8 | 5, 3, 3 | 8, 13, 13 |
| Bangabandhu-1 | 14, 2, 2 | 6, 3, 3 |
| GPS III SV01 | 7, 3, 3 | 5, 9, 9 |
| Soyuz MS-25 | 3, 13, 16 (B fails) | 7, 6, 6 |
| Progress MS-19 | 6, 5, 3 (B fails) | none published |
| Ariane 64 VA267 | 7, 10, 22 | none published |
| PSLV C52 | 33, 29, 15 | 15, 11, 10 |
| H3 F3 (speeds taken as inertial) | 39, 35, 12 | 36, 30, 27 |

**These ten were all seen while the method was shaped. They are development flights and prove nothing.** What they show:

- The height improves on seven of ten and worsens on three.
- **CRS-16** returns to its pad. That favours a steeper climb, which the design does not know. §4, item 3.
- **Crewed Soyuz** climbs steeper than the best payload asks for. It has a stored programme taken from its own documents and keeps it.
- **Ariane 64** lies between a direct and a parked insertion. Not explained.
- **PSLV** coasts before its fourth stage. Adding 160 s of coast in the offline design moves the cut-off from T+831 s to T+998 s (published 1,020) and the heights by at most 10 km.
- **Falcon 9**, offline, with 0.9 of the thrust after T+75 s, about 0.95 from T+40 s, full before, and today's bucket kept: over five flights the mean speed error falls from 13.4 to 7.2 %, height from 7.2 to 5.0 %, the cut-off time from 5.1 to 3.7 s. This is a fit, and would be recorded as one.
- **H3** still has far too much speed. Its published speeds fit a core that throttles down before its cut-off, which the app's data do not have.

The heading used for PSLV, 140°, has no document yet; until it has, its row is an estimate.

The scripts and their output are in the project's folder, `orbitlab/lv-designer/`. They go into the repository as evidence with the first code PR.

## 4. The work, in order

| Step | What | Changes flights |
|---|---|---|
| LV-1 | The source ledger for the five families as a report, each number with its source or marked as an estimate. A draft exists | no |
| LV-2 | The sourced corrections: the audit's for Falcon 9 and Electron; Blok I's propellant (23,000 to 25,400 kg), Fregat-M's dry mass, the ST fairing; Angara's core, URM-2 and fairing; the launch headings of item 1 of §1; Falcon 9's flown thrust level as a fitted figure | yes, after the owner's table |
| LV-3a | The designer as a pure module, called by nothing, with an independent reference | no |
| LV-3b | The cut-off rule; the design flown for a mission without a stored profile; the text on the page | yes, after the owner's table |
| LV-4 | Angara-A5 without its upper stage | new configuration |

Within LV-3a, before the method is frozen:

1. **A coast before the last stage** as a third search variable, for vehicles whose timeline has one.
2. **The launch heading** as site data with its source.
3. **The first stage's return**: the propellant kept back depends on the state at cut-off, so that a return to the pad prefers a steeper climb.
4. **Time**: the offline search tries 60 kicks and takes about 0.1 to 5 s per mission. A bracketed search should need about ten, in the worker, below 1 s on the test machine.

**Which flights use it.** A vehicle with a stored programme from documents (the R-7 family) keeps it for the missions it was made for. An operator who sets the pitch-over by hand flies that. Everything else is designed.

## 5. What a figure is

Each number keeps one role, as [FLIGHT-PROFILE-METHOD](../../FLIGHT-PROFILE-METHOD.md) asks. Thrusts, masses and headings are inputs. The kick, the steering constants and the insertion height are results. The 500 Pa hand-over, the 100 m start and the kick's rate are constructions, set here. The 0.9 thrust level is fitted. No published time of a flight is an input to that flight.

## 6. Acceptance, fixed before the new flights are opened

**The flights.** The reference author collects published ascents not named in §3 for the same vehicles, splits them per vehicle by the sha256 of the mission's name, and keeps one half closed. The missions of that half (vehicle, site, orbit, payload) are handed over without their figures. It is opened once, after the engine's blob is frozen and named.

Bounds on the closed half, height at the published points, both flight models:

| | Bound |
|---|---|
| L1 | the mean error over all flights is at most 10 % |
| L2 | at least three flights in four are nearer than the app of main `084b0843` |
| L3 | no flight is worse than that app by more than 5 percentage points |
| L4 | every designed flight that the app of today brings to orbit still reaches its orbit |
| L5 | speed at the published points: mean at most 12 %; reported per flight |
| L6 | a vehicle is called class B only where its closed flights are within 5 % ([S20](S20-physics-foundation.md) §5.5); otherwise it stays C and the page says so |

If a bound fails, the result is reported to the owner as it is; no bound is moved and the half is spent.

**The engine alone** (LV-3a), against the reference author's own coding: the same mission gives the same cut-off time within 1 s, mass within 0.2 % and height within 1 km along the way; the kick found is within 0.25 % of the payload of the best of a fine grid; a mission out of reach is refused, not answered.

## 7. What goes to the owner

1. Before LV-2 merges: the table of every flight that moves, before and after.
2. Before LV-3b merges: the same, with the words that say a profile was designed and how near such profiles came on the closed flights.
3. One heavy and one fleet run, asked for once, at the end.

## 8. Not settled

- The closed half may hold no flight for Angara-A5 and few for Electron and Soyuz-2.1b. Those stay class C.
- Range safety below the flight path (where stages fall) is not part of the design beyond the heading.
- The payload a stage could lift and does not is spent by real planners in ways this method cannot know (a gentler return, a disposal burn). A light payload will be less well predicted than a heavy one.
