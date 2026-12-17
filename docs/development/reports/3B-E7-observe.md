# 3B, OE-8 Task 2: the observation models with the signal's time of flight, held to many digits and to the reference tool

The work package is Task 2 of [S20-3B-OE8.md](../plan/S20-3B-OE8.md) §7, OE-8's second engine (E-7). It adds `src/astro/tools/observe.ts`, which nothing calls. This report covers the seats, the rulings before any code, the review round, the gate and the hand-off.

## สรุปสำหรับเจ้าของ

- **สิ่งที่ได้:** ตัวคำนวณว่าสถานีบนพื้นจะวัดดาวเทียมได้ค่าเท่าไร ณ ขณะที่รับสัญญาณ คือมุมทิศกับมุมเงย ระยะทาง และอัตราเร็วแนวเล็ง ทั้งแบบทางเดียวและไปกลับ โดยคิดเวลาที่สัญญาณเดินทาง (ดาวเทียมขยับไปเท่าไรระหว่างนั้น) และให้อนุพันธ์ของค่าที่วัดต่อตำแหน่งและความเร็วของดาวเทียม ซึ่งตัวปรับค่า (E-6) ต้องใช้
- **ยังไม่มีอะไรในแอปเปลี่ยน:** เป็นไฟล์ใหม่ที่ยังไม่มีส่วนใดเรียกใช้ ค่าตรวจสอบ D-64 เท่ากับของ main
- **ความแม่น:** ตรงกับการคำนวณ 50 หลักถึงระดับการปัดเศษของเครื่อง (ระยะทางราว 3 ในหมื่นล้านล้านส่วน) และตรงกับ Orekit ระดับ 7 ในร้อยล้านเมตรสำหรับระยะทาง
- **สิ่งที่พบระหว่างทาง:** อนุพันธ์ของ Orekit ถือว่าความเร่งของดาวเทียมไม่เปลี่ยนระหว่างที่สัญญาณเดินทาง ส่วนข้อกำหนดของเรารวมการเปลี่ยนนั้นไว้ (แม่นกว่า) จึงต่างกันในส่วนอนุพันธ์ของอัตราเร็วแนวเล็งต่อตำแหน่ง 3.4 ในแสนส่วน ผมตัดสินก่อนเขียนโค้ดให้เทียบส่วนนั้นกับ Orekit ที่เกณฑ์ 1 ในหมื่น และคงการตรวจกับ 50 หลักไว้ที่ 1 ในล้านล้าน
- **วิธีทำงาน:** ผู้อ่านอิสระอ่านข้อกำหนดก่อนมีโค้ด (11 ข้อ) ผู้เขียนค่าอ้างอิงเขียนชุดทดสอบ 18 ข้อโดยไม่เห็นโค้ด ผู้สร้างเขียนจากข้อกำหนดและผ่านตั้งแต่รอบแรก ผู้ตรวจซ้ำไม่พบจุดผิดและลองทำโค้ดเสีย 99 แบบ ช่องที่หลุดสี่ช่องได้ข้อทดสอบเพิ่มแล้ว
- **การตรวจปิดงาน:** 150 กรณีที่เตรียมไว้ก่อนมีโค้ดและไม่อยู่ในชุดทดสอบ (ห้าสถานี หกวงโคจร รวมมุมเงยใกล้ขอบฟ้าและใกล้จุดเหนือศีรษะ) อยู่ในเกณฑ์ทั้งหมด
- **สิ่งที่ยังไม่ได้ตัดสิน:** กรอบอ้างอิงของสถานี การหักเหของบรรยากาศ และการเลือกข้อมูลที่จะใช้ปรับค่า เป็นงานชิ้นที่ 3 หน้าจอและข้อความยังเป็นของคุณพร้อมต้นแบบ

The English text below says everything this summary says.

## Authorization

The owner gave OE-7, OE-8 and OE-9 to this project thread on 2026-12-16, answered "เพิ่มระยะด้วย" to the question of which observations OE-8's first version takes (position fixes, angles from one site, range and range rate), and wrote that night "ถ้าผ่านหมดแล้วก็รวมได้เลย แล้วทำงานขั้นต่อไปตามแผนได้เลยครับ" and, on a card, "รวมให้ทุก PR" ([DECISIONS](../../DECISIONS.md), "Decided 2026-12-16, night"). This module is the models of the three kinds that need one.

## What was built

`src/astro/tools/observe.ts` (one file; type imports only, `State` from `../base/frames` and `V3` from `../base/geodesy`): `observe(kind, twoWay, sat, site, field)` returns `{ value, partials, delay }`. The satellite at emission by Taylor's second order with the central term and J2 exactly as `typed.ts`; the down leg's time of flight as a fixed point from 0 with at most ten iterates; the up leg, two-way, with the site shifted by its velocity and acceleration; azimuth in [0, 2π) and elevation, range, range rate; the partials to the satellite's state at reception with the central term's gradient of g over the flight. Refusals give NaN of the kind's length and nothing throws. The implementer's two choices of arithmetic, both inside the text: d is formed as (r − R) − vτ + ½gτ² so that the large cancellation comes first, and a rate's derivative along û takes û's part out of the relative velocity first. The reviewer measured what they buy against the direct forms: range 2.2e-16 against 1.3e-15 of itself, range rate 1.5e-12 against 9.0e-12 m/s.

## Rulings before any code

The reference author, building the reference tool's fixture on main `5418880`, sent back two figures and one import, ruled in [PR 338](https://github.com/ROYIN001/Orbitlab/pull/338) and in §7:

- **O5, the range rates' position block, 1e-4 of the block against the reference tool** (the rest of O5 stays 1e-5). Orekit's state derivatives behave as if the satellite's acceleration were held over the flight: a coding of the text with g's gradient set to zero meets them to 9.3e-10, and with it misses by 3.43e-5 (Molniya from the third site). That is the pre-check's "held" figure, 3.4e-5; the gradient itself stays held by O2 and O3 at 1e-12 against 50 digits.
- **The generator's self-check of Orekit's one-way range against the time-of-flight form, 1e-7 m** (the text had said 1e-8 m, never measured): Orekit's own participants differ from their double forms by up to 2.6e-8 m; worst 2.98e-8 m.
- **`V3` comes from `../base/geodesy`**; frames does not export it.

## The acceptance rows, as the module measures

| Row | Bound | The module | The reference author's stand-in |
|---|---|---|---|
| O1 range; range rate; elevation; azimuth on the sky; delay | 1e-14; 1e-10 m/s; 1e-14 rad; 1e-14 rad; 1e-14 | 2.2e-16; 1.5e-12; 2.2e-16; 8.8e-16; 3.3e-16 | 1.4e-15; 9.1e-12; 1.6e-15; 8.8e-16; 1.3e-15 |
| O2, O3 partials against 50 digits | 1e-12 of block | 5.9e-15 (angles at 88.8°); 7.4e-16 or less for the rest | 6.9e-14 (89.4°); 3.2e-15 |
| O4 range; range rate; angles | 1e-6 m; 1e-5 m/s; 1e-11 rad | 7.1e-8; 2.0e-6; 9.7e-15 | 7.1e-8; 2.0e-6; 9.9e-15 |
| O5 rates' position block; every other block | 1e-4; 1e-5 | 3.4e-5; 1.7e-10 | 3.43e-5; 1.9e-10 |
| O6, O7, O8 | as written | pass | pass |

## The review round

- **Fresh reader, before any code.** Coded `observe` and the 50-digit references from §7 alone and met every row it could run; eleven findings, all settled in the text before the reference author began (§7, "Read by a fresh reader").
- **Reference author.** Never saw the module or the pre-check's coding. Two fixtures (`tests/fixtures/astro/tools/observe/`: 120 cases at 50 digits, 343 kB; 120 instants of Orekit 13.1.9, 224 kB, both regenerated byte for byte) and `tests/astro-tools-observe.test.ts`, 18 cases. 78 breaks of its stand-in, 71 caught. Seven readings it chose are in its README (among them the kind keys, the sites' epochs and the Orekit start states).
- **Implementer.** One file from the text and the test: 18 of 18 at its first run, no case coded around.
- **Reviewer.** Read the module against §7 line by line: **no defect, no departure from the text.** 99 breaks, 82 caught. Of the 17 that passed, 13 are equivalent on any input (a fixed point stays fixed, redundant refusals that the final finiteness check makes anyway, rounding only) and four change a number: ten iterates against nine or eleven (a satellite receding at half the speed of light reaches the cap), an azimuth that rounds to 2π, the down leg's denominator, and the up leg's (û_u · V_t) dτ_d term, which the module's way of forming the two-way range's row makes second order (9.9e-13 of the block, under O2's 1e-12). This session added `tests/astro-tools-observe-review.test.ts`, four cases, one for each, plus the up leg's denominator; each fails on its break and the module passes all four unchanged (22 of 22 in the two files).

## The gate

`tests/fixtures/astro/evidence/oe8-observe-gate/` (README, scripts, outputs). Made before the module and run on its coding of the pre-check first (0 failures). 150 cases in no fixture: five other sites (Svalbard, Hobart, Kourou, Mauna Kea, the Dead Sea at −420 m), six other orbits (250 km, sun-synchronous, a transfer orbit and e 0.85 near perigee, lunar distance, e 0.2), elevations from 0.05° to 89.99°, against 50 digits. Bounds: O1's, and the partials at 1e-13 of their block, ten times O3's, except the angles' above 89.4° where doubles lose as 1 / cos(elevation) (§7, "What doubles hold"). **No failure** on the implementer's module or on this head: range 3.3e-16 of itself, range rate 1.8e-12 m/s, angles 8.9e-16 rad, delay 4.4e-16, partials 8.4e-16 of their block, the angles' at 89.99° 3.5e-13. The gate's 1e-13 also catches the up leg's omitted term the reviewer found.

## Runs

The hand-off runs on this head, on a machine running nothing else:

- `npx vitest run tests/astro-tools-observe.test.ts tests/astro-tools-observe-review.test.ts`: 22 of 22. `npm run -s typecheck`: clean.
- The unit files `scripts/verification/select-checks.mjs` lists for these paths: 73 files, 842 of 842 in 492 s.
- `npx vite build && node scripts/bundle-budget.mjs`: `bundle budget: ok`, the precache 12,456.5 kB, as on main. The module has no caller, so it is in no file of the build: `grep -rn "tools/observe" src/` finds nothing.
- `node scripts/verification/d64-hash.mjs`: `2c6c627650b07a2359014c0d820c4979e4df44681a21871e510857a8fcb1039e` on this branch and on main `c1623c0`.
- The selector also names seven browser journeys (`oe1` to `oe7`) for a new file under `src/astro`; they were left to the pull request's CI, since the build holds no byte of the module. No heavy or fleet run: the hash says no file those runs reach has changed.

## What this does not settle

- **The frames.** The site's position, velocity, acceleration and axes in GCRF at each instant, from its geodetic place, the Earth's orientation and the time scales, are Task 3's (by the base's `framesAt`), and so are refraction, the troposphere and whether low observations are refused.
- **Which observations a fit takes,** their weights, the first guess, the instant fitted at and the drag and radiation coefficients as parameters: Task 3, with E-3's transition matrix behind the partials at the fitted instant.
- **The screen and the wording** are the owner's, with a prototype (Task 4).
