# 3B, OE-9's lifetime half, step A: an object's drag from its own history

The work package is step A of [S20-3B-OE9.md](../plan/S20-3B-OE9.md) §11. It adds `src/orbit/drag-history.ts`, which nothing calls yet: B = C_D A / m fitted to a year of an object's element sets, the histories it refuses, and the life that follows as a window. This report covers the seats, what each found, the rows as measured and the one opening of the held-out half.

## สรุปสำหรับเจ้าของ

- **สิ่งที่ได้:** ตัวคำนวณที่หาแรงต้านอากาศของวัตถุแต่ละชิ้นจากประวัติวงโคจรหนึ่งปีของมันเอง แล้วทำนายวันตกเป็นช่วง ยังไม่มีส่วนใดของแอปเรียกใช้ หน้าจอมาในขั้นต่อไป
- **ผลกับวัตถุ 40 ชิ้นที่กันไว้และไม่เคยเปิดดู:** ผ่านทุกเกณฑ์ที่เขียนไว้ก่อนเปิด เมื่อรู้กิจกรรมของดวงอาทิตย์จริง วันตกที่ทำนายคลาดไม่เกิน 20 % ของเวลาที่เหลือใน 146 จาก 153 ครั้ง ถ้าใช้ชุดค่าวงโคจรชุดเดียวแบบเดิมได้ 90 ครั้ง เมื่อต้องพยากรณ์ดวงอาทิตย์ล่วงหน้า ช่วงที่ให้ครอบวันตกจริง 285 จาก 306 ครั้ง (93 %) ไม่มีวัตถุใดถูกปฏิเสธ
- **สิ่งที่มันไม่ยอมตอบ:** วงโคจรที่เครื่องยนต์ยก รักษา หรือเปลี่ยน ประวัติสั้นเกินไป วงโคจรรี และชุดล่าสุดที่ไม่ต่อจากชุดก่อน ลองกับดาวเทียมจริงที่ยังใช้เครื่องยนต์ 24 ประวัติ ถูกปฏิเสธครบทั้ง 24
- **สิ่งที่พบระหว่างทาง:** ต้นแบบหน้าจอพบว่าเครื่องยนต์ที่ยกวงโคจรทุกเดือนหลอกตัวคำนวณรุ่นแรกได้ และการลองกับสถานี Mir ปี 1998 พบว่าการยกวงโคจรช่วงวันท้ายๆ ก็หลอกได้ ทั้งสองข้อแก้และมีข้อทดสอบแล้ว
- **สิ่งที่ยังจับไม่ได้:** เครื่องยนต์ที่ชดเชยการตกทีละน้อยอย่างสม่ำเสมอ ถ้าวัตถุตกไม่ถึง 5 km ต่อปี

The English text below says everything this summary says.

## Authorization

On 2026-12-22 the owner answered "ตามแนะนำ เอาให้งานออกมามีคุณภาพและประสิทธิภาพสูงสุดครับ" to the advice that an object's own drag go into the lifetime tool first ([DECISIONS](../../DECISIONS.md), "Decided 2026-12-22"), and on 2026-12-23 kept NRLMSISE-00 ("Decided 2026-12-23"). The plan merged as #349. Step A changes no screen, wording or figure of the app; the merge rests on "รวมให้ทุก PR" ("Decided 2026-12-16, night").

## The seats

- **The fresh reader** (before any code): coded the engine from the text and got the first table's counts to the object; fourteen findings, settled in #349.
- **The reference author** (the thread "Make Orekit reference values for OE-7 to OE-9"), from §11 only, without sight of the engine or of the pre-check: the drawing of the 80 objects and the keeping of the held-out half, an own quadrature of the drag for H1, and the tests `tests/drag-history.test.ts` (151 cases, 7 of them added from its own breaks: of 43 breaks of its stand-in 30 are caught, and the 13 others change no answer on any case it could build) and `tests/heavy/drag-history.test.ts`.
- **The implementer** (an agent, from §11): `src/orbit/drag-history.ts` and `tests/drag-history-unit.test.ts`.
- **The reviewer** (an agent), twice: no departure from the text and nothing that had to be mended; the text itself was wrong in one place (a set a day was refused as `changed`), and five things that should be mended were (§11, "Read by the reviewer of the whole"). One is left: a Sun series with a NaN in it gives a false life; `measuredActivity`, which makes the series in the app, fills its gaps.
- **Breaks of the engine made again after the last change:** nine, all caught by the unit test.

## What changed on the way

1. **The prototype of the screen:** a made satellite lifted by 2.6 km every 35 days was answered with a quarter of its drag. The refusals (ii) and (iii) of `raised` are the answer.
2. **H11, real satellites with an engine:** Mir in 1998, a set every ten days, was answered with a right B and a wrong life: its engine had raised it by 11 km between the last two sets. The refusal `latest` is the answer.
3. **The review:** (ii) needs a rise; the drag's share of the window grows for a history under a year; a B or an orbit that is none throws.

## The rows

The engine as it is in this pull request, on main `1c5603f8`, Node 22. No bound was moved.

| Row | Bound | Development half | Held-out half |
|---|---|---|---|
| H1 | M within 2 % of an own quadrature, 20 pairs | passes | |
| H2 to H4 | as written | pass, on the first run of the final text | |
| H5, 5 years | 80 % inside 20 % of the time left | 30 of 32 | **33 of 33** |
| H5, 3 years | 80 % | 37 of 40 | **38 of 40** |
| H5, 1 year | 85 % | 40 of 40 | **38 of 40** |
| H5, 180 days | 85 % | 39 of 40 | **37 of 40** |
| H6, one set's decay rate, 5 years, 3 years, 1 year (180 days) | at least five fewer | 15, 20, 29 (32) | **19, 22, 22 (27)** |
| H7, median of ln(predicted / true), 5 years, 3 years, 1 year, 180 days | ±0.10, the refused at either end | +0.020 to +0.024, +0.017 to +0.019, −0.038, −0.011 | **+0.038, −0.010, −0.061, −0.057** |
| H8, the Sun by the mean cycle | 85 % of all, 75 % at each time | 139 of 152 (91.4 %); 29 of 32, 33, 38, 39 of 40 | **144 of 153 (94.1 %); 32 of 33, 37, 38, 37 of 40** |
| H8, the Sun with fading | the same | 142 of 152 (93.4 %); 29 of 32, 34, 40, 39 of 40 | **141 of 153 (92.2 %); 33 of 33, 36, 37, 35 of 40** |
| late / early, medians | reported | 1.8 to 2.4 | 1.7 to 2.6 |
| H9 | reported | Iridium 9: `raised` at 5 years, `noise` at 3 | **none refused** |
| H10, slowest fit and life | 1 s, 10 s | 0.33 s, 6.3 s | 0.32 s, 4.8 s |
| H11, 24 histories of eight satellites with an engine | all refused | 24 of 24: 16 `raised`, 7 `noise`, 1 `latest` | |

## The held-out half

Drawn on 2026-12-22 with the other half and kept closed by the reference author, its sha256 (`d9d10648…`) recorded that day. Opened on 2026-12-23 at 15:17 UTC, after the unit test, the heavy test on the development half and H11 had passed, on the engine as committed (`src/orbit/drag-history.ts`, git blob `43d17b08`). The file's sha256 is the recorded one. The heavy test ran on it once: 19 of 19 in 908 s. The engine has not changed since, and nothing was run on the half before.

- **Every bound is met, and the half does no worse than the one the numbers were chosen on:** with the Sun as measured 146 of 153 predictions are inside 20 % (development 146 of 152); the window holds the real day in 285 of 306 (development 281 of 304), 93 % on both. The screen of step B may say 93 times in 100.
- **What lies outside 20 %** (predicted over true): Delta 7's third stage 0.71 and Tsiklon-3 No. 26L's 0.79 a year ahead; Thor Burner 1 (1)'s second stage 1.27 and Vostok-2M N68's third 0.78 three years ahead; Vostok-2M N58's third 0.80, EUVE 0.79 and Minisat-01 0.79 at 180 days.
- **It errs early in the last year,** by 6 % in the median (−0.061 and −0.057, development −0.038 and −0.011). It is inside the bound, and of the sign of the model's known bias below 300 km (§11, "What this does not settle"). No number was changed for it.
- **The real day outside the window, 21 of 306,** 13 of them past its late end and 8 before its early end. Thor Burner 1 (1)'s second stage is four of them, Vostok-2M N03's third three.

The reference author then ran its own coding of §11, written without sight of the engine, on the same half: the same figures object for object, the same seven outside 20 %, none refused.

The half is spent: a later change of the engine cannot be judged on it again. It is in the repository as `held-out.json.gz`, and `DRAG_HALF=held-out npx vitest run --config vitest.heavy.config.ts tests/heavy/drag-history.test.ts` runs it.

## The hand-off runs

- `npm run -s typecheck`: clean. `npx vite build` and `node scripts/bundle-budget.mjs`: ok; nothing in the app imports the module, so the built files are main's.
- `npx vitest run tests/drag-history.test.ts tests/drag-history-unit.test.ts`: 178 of 178, 133 s. Eight neighbouring unit files (hygiene, architecture, constants, EOP callers, privacy, playground, re-entry, mean elements): 81 of 81. The full unit suite is CI's.
- `npx vitest run --config vitest.heavy.config.ts tests/heavy/drag-history.test.ts`: 19 of 19 on the development half (956 s) and 19 of 19 on the held-out half (908 s), each run once. No other heavy or fleet file reaches the module, and no dispatch of the heavy workflow was used.
- `node --test tests/verification/*.test.mjs tests/browser/shard.test.mjs`: 154 of 154, with the reviewed heavy inventory at 37 files and 312 cases, and the heavy file's loader of Node's own modules on the list of imports that the D-64 parse cannot follow.
- The D-64 hash moves from main's `036d47f8` to `e0a0280c` by the heavy file, its two data files, the module it reaches and `src/orbit/ballistic.ts`, whose `forces` is exported now; no file of `src/physics` or `src/data` changed.
