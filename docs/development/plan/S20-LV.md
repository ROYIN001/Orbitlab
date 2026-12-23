# S20 Phase 4 · Realistic ascents for flights that were never flown (LV-1 to LV-4). Draft brief

> **Second issue, 2026-12-23, after a fresh reader.** The first issue proposed a new designer module and quoted PSLV and H3 results the app had not flown as designed (the heading was never set). Both are replaced: the app's own explicit guidance (PEG) already flies the upper part, so what is new is a search and three small rules (§2). §3 is measured again, with 13 flights the method had not seen.
>
> **Status: a draft with its pre-check; not to be dispatched.** Written by the session on `claude/project-thread-ogqyf6` on main `084b0843`, after the owner's answer of 2026-12-23, 17:04Z ([DECISIONS](../../DECISIONS.md), "Decided 2026-12-23"). It widens LV-3 of [S20-physics-foundation](S20-physics-foundation.md) §5.5 from "fitted on some flights" to a method that designs a flight nobody has flown. No code, no figure and no flight of the app changes with this PR.

## สรุปสำหรับเจ้าของ

- **สิ่งที่คุณขอ (23 ธ.ค.):** หาข้อมูลจากแหล่งอ้างอิงให้เรียบร้อย แล้วหาวิธีคำนวณการบินที่สมจริงสำหรับเที่ยวบินทดลองหรือสมมุติ ให้ค่าการบินใกล้ความจริงที่สุด
- **สาเหตุที่แอปวันนี้ยังไม่ใกล้:** จรวดหนึ่งลำใช้ท่าเอียงชุดเดียวกับทุกน้ำหนักบรรทุกและทุกวงโคจร แต่เที่ยวบินจริงออกแบบใหม่ทุกเที่ยว
- **วิธีที่เสนอ:** ให้แอปลองบินภารกิจนั้นหลายมุมเอียงแล้วเลือกมุมที่เหลือเชื้อเพลิงมากที่สุด ช่วงบนใช้ระบบนำทาง PEG ที่แอปมีอยู่แล้ว ออกตัวตามมุมที่ฐานปล่อยใช้จริง และเข้าวงโคจรเป้าหมายโดยตรงเมื่อทำได้
- **ผลกับเที่ยวบินจริง 13 เที่ยวที่วิธีนี้ไม่เคยเห็นมาก่อน:** ค่าคลาดเฉลี่ยของความสูงลดจาก 20.5 % เหลือ 16.8 % และของความเร็วจาก 14.3 % เหลือ 9.8 % ความสูงดีขึ้น 10 เที่ยว แย่ลง 3 เที่ยว
- **ยังห่างจากความจริง:** ส่วนที่เหลือมาจากข้อมูลจรวดเป็นหลัก เช่น PSLV ในแอปสูงเกินค่าที่ประกาศราว 40 % ตั้งแต่ 25 วินาทีแรก ซึ่งน่าจะมาจากแรงขับช่วงต้นที่มากเกินไป จึงควรแก้ข้อมูลจากแหล่งอ้างอิงก่อน แล้วค่อยใช้วิธีนี้
- **การตัดสิน:** เที่ยวบินอีก 11 เที่ยวปิดไว้ เปิดดูได้ครั้งเดียว และเกณฑ์เขียนไว้ในส่วนที่ 6 ก่อนเห็นผล
- **สิ่งที่จะถามคุณภายหลัง:** ตารางค่าก่อนและหลังของทุกเที่ยวบินที่ขยับ ข้อความบนหน้าจอ และการรันทดสอบชุดใหญ่หนึ่งรอบ ไม่มีเที่ยวบินใดในแอปเปลี่ยนก่อนคุณเห็นตาราง

The English text below says everything this summary says.

## 1. What is wrong today

`guidanceDefaults` (`src/data/vehicles.ts`) gives each vehicle one kick angle and one turn rate, whatever the payload and the orbit, and `planMission` inserts at a perigee of about 200 km, with the apogee at the target up to 2,000 km. `autotune.ts` can search a mission's kick, turn rate and loft, but only when asked and only with the standard closed loop. A real ascent is designed for its mission; [VALIDATION](../../VALIDATION.md) already says that one pitch programme per vehicle cannot follow it.

Also found:

1. **Launch heading.** H3 F3 left Tanegashima on 90.5° for a 97.9° orbit ([JAXA's launch plan](https://www.jaxa.jp/press/2024/04/files/20240426-1_01.pdf)); H-IIA left on 106° and 110° for others; PSLV-C54 and C61 left Sriharikota on 140° (ISRO's brochures). All turn south later. The app flies the plane's own heading, about 190°, and so keeps speed the real vehicles spend on the turn. The site's window does not cure this: 90.5° is inside Tanegashima's already. The heading belongs to a site and an orbit.
2. **Vehicle data.** PSLV-XL is at 3.9 km at T+25 s against 2.7 km published for C54 and C61. The published height and speed together ask for about 250 m/s over the ground there, and the app has 312, so its early thrust is probably too high; the real vehicle also tilts earlier. Falcon 9 gains speed after max q as if its first stage gave about 0.9 of its rated thrust. H3's core does not throttle down.
3. **A frame.** JAXA's table gives H3 F3's speeds as inertial; `tests/validation/reference-data.ts` says "frame not stated" and the comparison takes them as air-relative.

## 2. The method

The order of phases is the usual one, for example [arXiv 1910.03268](https://arxiv.org/pdf/1910.03268): a vertical rise, a short pitch-over, a gravity turn, a linear-tangent law in the vacuum. The app has every part.

1. **Heading:** the published one for the site and orbit (`OrbitSpec.flightAzimuth`), a table with a source per row. Without a row, today's rule.
2. **Kick:** the app's own, at up to 1 °/s, by the angle under search.
3. **Gravity turn** until q falls below 500 Pa, after T+60 s and above 25 km. Today's hand-over is at 4 kPa. This is rule A.
4. **Closed loop:** the standard loop, then PEG (`src/physics/explicit-guidance.ts`) once q is below 100 Pa above 70 km, its own rule. PEG turns into the plane and aims at the insertion orbit.
5. **Insertion:** direct into a circular target between 300 and 2,000 km when some kick reaches it; otherwise today's perigee with the apogee at the target. A flight to a station keeps its published insertion orbit.
6. **Cut-off on a direct insertion:** when the orbit's semi-major axis reaches the target's. This is rule B. Today's rules in `src/physics/sim/ascent.ts` read an apoapsis past the target as a stall or a runaway and stop the engine early. The depletion and range-safety rules still hold. If the orbit reached is outside `orbitResiduals`' tolerance, the candidate is rejected.
7. **Search:** kicks of 1.5, 2.5, 4, 6.5, 11, 18 and 28°, then 0.8 and 1.25 times the best, then 0.9 and 1.1 times the best. A candidate is rejected when it does not reach orbit or passes the vehicle's max q or, in six-DOF, any bound of [FLIGHT-PROFILE-METHOD](../../FLIGHT-PROFILE-METHOD.md) (angle in dense air, q·α, turn rate, the aerodynamic table). The best leaves the most mass after the burn still owed to the target.
8. **No candidate left:** the vehicle's own defaults fly, and the page says the profile is the generic one.

The search is `autotune` with a new mode, not a new module. It takes 11 point-mass ascents for each kind of insertion, 0.5 to 2 s each on this machine: too slow to run unasked on every change of a slider, see §8.

## 3. What the pre-check gives

A copy of the app with rules A and B flew each mission in the point mass. An error is the mean, over the published points up to the cut-off, of the relative difference.

**Ten flights the method was shaped on** (they prove nothing):

| Flight | height: app, new | speed: app, new |
|---|---|---|
| CRS-16 | 5, 5 % | 6, 11 % |
| SSO-A (direct) | 8, 7 | 15, 20 |
| Iridium-8 | 5, 5 | 8, 14 |
| Bangabandhu-1 | 14, 11 | 6, 4 |
| GPS III SV01 | 7, 4 | 5, 9 |
| Soyuz MS-25 | 3, 3 | 7, 6 |
| Progress MS-19 | 6, 2 | none published |
| Ariane 64 VA267 (direct) | 7, 6 | none published |
| PSLV C52 (direct) | 28, 15 | 16, 6 |
| H3 F3 (direct) | 33, 17 | 43, 29 |

**Thirteen flights seen for the first time.** The reference author collected them; the method was run on them once as it stood:

| Flight | height: app, new | speed: app, new |
|---|---|---|
| Falcon 9 SAOCOM 1A (direct) | 8, 6 % | 8, 17 % |
| Falcon 9 Iridium NEXT 7 | 11, 5 | 4, 9 |
| Falcon 9 Es'hail 2 | 12, 26 | 14, 9 |
| H-IIA F31 | 8, 6 | 3, 3 |
| H-IIA F37 (direct) | 27, 15 | 31, 12 |
| H-IIA F34 | 10, 8 | 4, 5 |
| H3 F9 | 21, 27 | 9, 8 |
| H3 TF2 (direct) | 32, 14 | 39, 24 |
| PSLV C54 (direct) | 31, 26 | 16, 8 |
| PSLV C61 (direct) | 30, 22 | 14, 7 |
| PSLV C40 (direct) | 29, 20 | 15, 6 |
| Vega-C VV26 (direct) | 16, 4 | none published |
| Vega-C VV28 (direct) | 32, 40 | none published |
| **mean** | **20.5, 16.8** | **14.3, 9.8** |

What the tables say:

- The method is nearer in height on ten of the thirteen and farther on three. It is far from the 5 % that class B asks for.
- **Es'hail 2 and H3 F9** go to a transfer orbit through a perigee the app sets at 250 km. Es'hail's stage flew level near 165 km. The insertion height of a transfer is not settled by this method.
- **VV28** took a direct insertion that ends on 314 × 837 km for a 576 km target: step 6 rejects it, which the prototype did not do. SSO-A, SAOCOM and Ariane 64 also ended on orbits outside the tolerance, so those rows show the climb and not a finished flight. Rule B needs work: PEG reaches the energy before it is level.
- **PSLV** is high from the first seconds (§1, item 2). Its thrust and mass come first.
- **The best kick is flat.** On Bangabandhu-1, 3.1° and 3.5° leave the same mass and differ by 10 km at stage separation. A designed profile cannot be nearer than that to one real flight.
- **Falcon 9's speeds** get worse because the shallower climb shows the thrust that is too high.

The scripts, the patch and the output are in the project's folder, `orbitlab/lv-designer/`. They go into the repository as evidence with the first code PR.

## 4. The work, in order

The order of the vehicles is Falcon 9, Soyuz-2.1b, Angara-A5, Electron, as proposed to the owner. PSLV-XL, H3, H-IIA, Vega-C and Ariane 64 have the flights that can judge the method, so their thrust and mass data join LV-1 after those four.

| Step | What | Changes flights |
|---|---|---|
| LV-1 | The source ledger as a report, each number with its source or marked as an estimate. A draft for the first four exists | no |
| LV-2 | The sourced corrections: the audit's for Falcon 9 and Electron; Blok I's propellant (23,000 to 25,400 kg), Fregat-M's dry mass, the ST fairing; Angara's core, URM-2 and fairing; PSLV's and H3's first stages | yes, after the owner's table |
| LV-3a | Rules A and B, the heading table and the search, off by default | no |
| LV-3b | The search used for the missions of §5, with its text on the page | yes, after the owner's table |
| LV-4 | Angara-A5 without its upper stage | new configuration |

Falcon 9's 0.9 thrust level is a fit to telemetry, and FLIGHT-PROFILE-METHOD forbids adjusting a thrust to a flight. It is not applied. Either a source for the flown throttle is found, or the disagreement stays pinned by name.

## 5. Where it applies

| Case | What flies |
|---|---|
| A stored programme from documents (Soyuz-2.1a with a crew ship or Progress, Saturn V) | the programme, as today |
| Historical missions, suborbital flights, Vostok, Mercury | as today |
| An operator's own pitch-over, or a mission file that holds one | the operator's |
| A mission file or lesson saved before this change | what it was saved with. The search's result is stored in the file as plain guidance figures with a mark that says "designed"; no mark means the old guidance |
| A lesson that pins a flight or grades "standard guidance" (track 2's engine-out) | as today until its author's package moves it |
| Custom vehicles | the search, on request |
| Computed ratings and the pre-flight check | the same guidance the flight would fly, or the verdict and the flight differ |
| Failure cases and dispersions | the nominal design; PEG steers from the state it finds |
| Booster return | the reserve as today; landings of every changed flight are checked again |
| Six-DOF | the kick is searched in the point mass, then confirmed by one six-DOF ascent, because the six-DOF needs its own kick on some vehicles (Falcon 9: 3.5°) |

FLIGHT-PROFILE-METHOD's tiers keep the generic kick for a vehicle without a source. LV-3b's PR amends that text: a designed profile is labelled "designed", never "flown" or "fitted".

## 6. Acceptance, fixed before the closed flights are opened

**The flights.** 24 published ascents not in `reference-data.ts`, split per vehicle by the sha256 of the flight's name: 13 for development (§3), 11 closed (sha256 of the closed file `d9a5c9db…03f694`): PSLV-XL 3, H-IIA 3, Falcon 9 2, H3 1, Vega-C 1, Ariane 64 1. Their missions are known, their figures are not. H-IIA F36 repeats a development flight's mission and is reported apart. The half is opened once, after the code's blobs are frozen and named and after the development flights meet the bounds below. If they do not, it stays shut.

**The measure.** Per flight, the mean relative difference in height (and, apart, in speed) over the graded points: published points with a height above 1 km, from liftoff to the first cut-off of the stage that inserts. Of points within 3 s of each other one counts. A point whose time is an input to that flight (a timed fairing) is not graded. A speed counts only in the frame its source states. A flight cut off early keeps its last value for the points after. Each flight has one vote.

| | Bound |
|---|---|
| L1 | height: the mean over the flights is at most 10 % |
| L2 | speed: the mean is at most 10 % |
| L3 | height: nearer than the baseline on at least 7 of the 10 flights without F36 |
| L4 | no flight more than 5 percentage points farther than the baseline in height |
| L5 | every flight that reaches its orbit today still does (`evt.targetOrbit`), on the closed flights and on the fleet's own list |
| L6 | class B for a vehicle only where every graded row of its closed flights is within 5 % in height and speed; otherwise it stays C and the page says so |

The baseline is LV-2's data with today's guidance, so that better data do not hide a poor design; the app of main `084b0843` is reported beside it. All bounds are on the point mass; six-DOF is reported beside it and must meet L1 and L5.

If a bound fails, the result goes to the owner as it is. No bound is moved, and the half is spent.

## 7. What goes to the owner

1. Before LV-2 merges: the table of every flight that moves, before and after.
2. Before LV-3b merges: the same, with the words that say a profile was designed and how near such profiles came on the closed flights.
3. One heavy and one fleet run, asked for once, at the end.

## 8. Not settled

- **When the search runs:** on a button, or by itself in the worker with the old profile shown until it ends. A screen question for the owner, with a prototype.
- **The insertion height of a transfer orbit** (Es'hail 2, H3 F9).
- **The coast before PSLV's fourth stage.** The published timeline has one; the app lights the stage at once.
- **CRS-16's climb** is steeper than the best payload asks for, as a return to the pad wants. The reserve does not yet depend on the state at cut-off.
- The closed half has no flight of Soyuz-2.1b, Angara-A5 or Electron: no published heights were found. Those stay class C whatever the bounds say.
- A light payload will be less well predicted than a heavy one: planners spend the spare capacity in ways this method cannot know.
