# 3B, OE-9 step 1: the sun-synchronous and repeat-track solver, against the reference tool and on cycles in no fixture

The work package is step 1 of [S20-3B-OE9.md](../plan/S20-3B-OE9.md) §8, E-8 of [S20-phase3](../plan/S20-phase3.md) §3A. It adds `src/astro/tools/sunsync.ts`, which nothing calls. This report covers the seats, the review round, the gate and the hand-off.

## สรุปสำหรับเจ้าของ

- **สิ่งที่ได้:** ตัวคำนวณใหม่หาความเอียงของวงโคจร sun-synchronous และความสูงของวงโคจรที่รอยทางวนซ้ำ โดยใช้ J2 อันดับสองและ zonal ถึง J20 แล้วปรับคำตอบด้วยการบินจำลองสั้น ๆ สองรอบ
- **ยังไม่มีอะไรในแอปเปลี่ยน:** เป็นไฟล์ใหม่ที่ยังไม่มีส่วนใดเรียกใช้ ตัวเลขบนเว็บไม่ขยับ การสลับจุดที่เรียกใช้เป็นขั้นที่สอง ซึ่งจะมาพร้อมรอบทดสอบของเฟส 4 และตารางก่อนและหลังให้คุณอนุมัติ
- **ความแม่น:** รอยทางวนมาบรรจบภายใน 0.012 km ต่อรอบ 16 วัน (ของวันนี้คลาด 2.4 ถึง 4.9 km) ความเอียงของวงโคจร Landsat ได้ 98.2096° ตรงค่าออกแบบ คำตอบห่างจากคำตอบที่ Orekit หาเองด้วยเงื่อนไขเดียวกันไม่เกิน 0.05 m และ 0.00003°
- **เวลา:** แบบ frozen 0.07 ถึง 0.23 วินาทีต่อคำตอบ แบบวงกลมนานสุดราว 3 วินาทีบนรอบ 30 วัน
- **สิ่งที่พบ:** ที่วันที่อื่น อัตราการหมุนของระนาบวงโคจรเมื่อวัดเทียบเส้นศูนย์สูตรจริงของวันนั้นแกว่งตาม nutation ของแกนโลกได้ราว 10 ในล้านส่วน กรณีหนึ่งในการตรวจปิดงานเกินเกณฑ์ 10 ไปเล็กน้อย (10.56) ซึ่งเทียบเท่าเวลาท้องถิ่นของวงโคจรเลื่อนราวหนึ่งวินาทีต่อปี ไม่ใช่ความผิดของตัวคำนวณ ผมบันทึกไว้และไม่ได้ปรับเกณฑ์
- **วิธีทำงาน:** ผู้อ่านอิสระอ่านข้อกำหนดก่อนมีโค้ด (11 ข้อ) ผู้เขียนค่าอ้างอิงเขียนชุดทดสอบ 73 ข้อด้วย Orekit โดยไม่เห็นโค้ด ผู้สร้างเขียนจากข้อกำหนดและผ่านทั้งหมดในรอบแรก ผู้ตรวจลองทำให้โค้ดเสีย 148 แบบ ไม่พบข้อผิดพลาด และเพิ่ม 16 ข้อทดสอบปิดช่องโหว่ 37 แบบ

The English text below says everything this summary says.

## Authorization

The owner gave OE-7, OE-8 and OE-9 to this project thread on 2026-12-16, answered "ทุกที่ในแอป" to where the second-order solver goes (step 2, with Phase 4's run), and wrote that night "ถ้าผ่านหมดแล้วก็รวมได้เลย แล้วทำงานขั้นต่อไปตามแผนได้เลยครับ" and, on a card, "รวมให้ทุก PR" ([DECISIONS](../../DECISIONS.md), "Decided 2026-12-16, night"). Step 1 changes no screen, wording or figure of the app, so it asks the owner nothing; the plan merged as #344.

## What was built

`src/astro/tools/sunsync.ts` (one file, 296 lines; imports only from `src/astro`, `j2SecondRates` and `zonalRates` from their own files): `SUN_RATE`, `PRECESSION_RATE`, `nodeRate`, `latitudeRate`, `frozenEccentricity`, `sunSyncInclination` and `repeatOrbit`, as §8 writes them. Nothing calls it (`grep -rn "tools/sunsync" src/` finds nothing), so the build is main's and the D-64 hash equals main's.

## The seats

- **The fresh reader** (before any code): coded the module and the judge from §8 alone; its figures equalled the pre-check's to the digits printed; eleven findings, settled in #344 (among them S7's test of the frozen eccentricity, which could not be met as first written, and the node's share of the perigee's turn in the frozen condition).
- **The reference author** (the thread "Make Orekit reference values for OE-7 to OE-9", Orekit 13.1.9), from §8 only, without sight of the module or the pre-check: `tests/fixtures/astro/tools/sunsync/` (`make_orekit_fixture.py`, `first_states.mjs`, `orekit-sunsync.json`) and `tests/astro-tools-sunsync.test.ts`, 73 cases. S6 was measured first and met with room: its stand-in less Orekit's own answer to §8's conditions is 0.049 m and 2.5e-5° on 233 in 16, 0.051 m and 3.4e-5° on 143 in 10, against 2 m and 0.0005°; most of it is the length of the reading (one day against the cycle). Its stand-in caught 41 of 55 breaks; a stub that refuses everything fails 70 of 73. Readings it coded: the judge's instants by `utcAfter(utcToTai(epoch), t)`; crossing 1 the first upward crossing after the epoch; the limits of size strict.
- **The implementer** (an agent, from §8, without the pre-check's coding): 73 of 73 on its first run, 45 s.
- **The reviewer** (an agent): no departure from §8 and no defect in the arithmetic (the precession constant, `latitudeRate`, the frozen condition's signs against `zonal-rates.ts` and the front's `advance`, the Hermite basis, the 2 × 2 solve). 148 breaks: 85 caught by the reference test, 13 equivalent, 10 that move an answer only at rounding, 1 outside the text, 2 with no input found (the limit of six runs: no case of about 250 needs more than 3), and **37 real gaps**, each now caught by `tests/astro-tools-sunsync-review.test.ts` (16 cases, 8 s): the limits of size and their checks after each stage (cases tuned to fall a few metres either side of a limit), the inclination's edges at 1° and 179°, a case that needs 3 runs, `sunSyncInclination`'s perigee test and bracket, the secant's end, an Earth orientation that throws, and a second coding of stages 2 and 3 from the text on eight cycles, two of them at another epoch and Earth orientation, which pins a to 5e-5 m, i to 5e-12 rad, P to 5e-8 s and the node to 5e-11 of itself. The module was not changed in the review round; the hand-off changed how two limits are written (below).

## The acceptance rows

| Row | Bound | The module (this session's run of the pre-check's battery on it, `oe9-solver-gate/module-run.txt`; S1 and S6 from the reference test) |
|---|---|---|
| S1 | 0.005 % | −0.0032 % at worst |
| S2 | 0.01 % | 14.0 to 56.5 millionths; today's 0.09 to 0.36 % |
| S3 | 0.01° | 98.20960° frozen, 98.20952° circular; today's 98.1863° |
| S4 | 0.05 km a cycle up to 16 days, 0.2 km on 91 | 0.000 to 0.012 km on cycles up to 16 days, both shapes; 0.158 km on 1387 in 91; today's 2.41 to 4.86 km |
| S5 | 0.001 % | −0.83 to 3.94 millionths of the Sun's rate |
| S6 | 2 m, 0.0005° | passes the reference test (its stand-in 0.05 m, 3.4e-5° at worst; the module and that stand-in agree to the test's own figures) |
| S7 | as written | runs 2 on every case; e within 3.6e-8 of the frozen eccentricity at the answer |
| S8 | as written | every case null as listed |
| S9 | measured | frozen 74 to 146 ms; circular 76 ms (1 day) to 1.23 s (16 days) |

## The gate

[`tests/fixtures/astro/evidence/oe9-solver-gate/`](../../../tests/fixtures/astro/evidence/oe9-solver-gate/): 47 cases in no test, on the module after the review round. Cycles 175 in 12 (as Sentinel-1 flies), 431 in 30, 59 in 4 and 233 in 16, sun-synchronous, and 14 in 1 at 98.7°, 44 in 3 at 45°, 127 in 9 at 70° and 31 in 2 at 97° at a set inclination; at 2025-01-01 with no Earth orientation, 2027-06-15 (UT1 − UTC −0.2 s, pole 1.2 and 2.0 µrad) and 2030-03-20 12:00 (0.35 s, −0.8 and 1.5 µrad); both shapes. Judged by §8's judge (the pre-check's coding).

- **The track:** 0.012 km at most on cycles up to 16 days, 0.055 km on 30 days. Every answer took 2 runs; a frozen answer 72 to 232 ms.
- **The node: 46 of 47 within S5's 10 millionths; one case is over it.** 431 in 30, frozen, at 2030-03-20: the node of date read over the 30 days is 10.56 millionths of the Sun's rate. The node of date is read on the true equator of each instant, whose equinox moves by the nutation in longitude as well as by the precession; the nutation's semiannual term alone moves it at up to about 13 millionths of the Sun's rate, and the 18.6-year term at about 4.5. The frozen shape's finish reads one day and cannot see what the nutation does over 30 days. The circular shape, whose finish reads the cycle, gives −2.25 millionths on the same case (2.7 s). The node read on the equator held still plus the mean precession is not free of it either (−7.36 millionths there), because the field turns about the true pole of date, which nods. S5 holds on its own row (2025-01-01, no Earth orientation). 10 millionths of the node's rate is 0.0036° a year of the orbit's local time, about one second of time a year. **No bound was changed;** §8 records the finding under "What this step does not settle", for step 2 to weigh (a finish over the cycle, or a rate averaged over the nutation).

## The hand-off runs

On the module as it is in this pull request, on main `067dc05`, Node 22:

- `npm run -s typecheck`: clean. `npx vite build`: built. `node scripts/bundle-budget.mjs`: ok.
- The D-64 hash: `3fa876fd76d281ac39ea0858f09acac86cc714d15961299e79958ddcc3ff48d9`, main's (399 files; the module is reached from no entry).
- The 77 unit files `select-checks` names for the change: on the first run 969 of 970 passed. The one that failed was `tests/astro-wl-constants.test.ts`, "src/ holds no more literals of the set than the base commit did": the module wrote the limits of size as `6378137 + 150e3` and `6378137 + 5000e3`, two new literals of WGS 84's radius. They now read `WGS84_A` from `src/astro/base/geodesy.ts` (and `sunSyncInclination`'s perigee test, 6,528,137 m, is written `WGS84_A + 150e3`); every value is the same to the bit. That file, `tests/architecture.test.ts` and the two files of the module then passed, 100 of 100, and the type check again; the other 76 files import nothing the change touches. This is the only change to the module after the review round.
- The browser journeys `select-checks` names: 7 of 7 (oe1-propagation to oe7-uncertainty), 400 s.

## What is left for step 2

Which callers take the finished answer and which the closed one (Build's trades ask for hundreds of cycles; one answer here is 0.07 to 0.23 s); whether the callers' circular orbits become frozen ones; the drawn motion of the brief's §6, item 3, which is the owner's question; the model's name in three languages; the 20 × 20 field; the nutation in the node's rate (the gate).
