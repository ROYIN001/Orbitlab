# 3B, OE-7 Task 4: the uncertainty tool in the app, on typed figures and on the object's own history

The work package is Task 4 of [S20-3B-OE7.md](../plan/S20-3B-OE7.md) §9. It adds the fourth engine of OE-7 (`src/astro/tools/typed.ts`), the job in the shared tools worker (`src/orbit/oe-uncertainty.ts`), and the panel in Orbit → Sky (`src/ui/orbit/oe7/`), from the prototype the owner saw. This report covers the seats, the acceptance rows as the modules measure, the review round, the gate and the hand-off.

## สรุปสำหรับเจ้าของ

- **สิ่งที่ได้:** ปุ่ม "ความไม่แน่นอนของตำแหน่ง" ในการ์ดของวัตถุใน Orbit → Sky ระดับ Engineer ตามต้นแบบที่คุณตอบว่า "ใช้ตามต้นแบบ" เริ่มได้สองแบบ คือพิมพ์ค่า σ สามแนวกับอัตราโตต่อวันเอง หรือใช้ประวัติชุดค่าวงโคจร (TLE) ของวัตถุเองเมื่อมีอย่างน้อย 4 ชุด แล้วพาความไม่แน่นอนไปตามวงโคจรภายใต้แรงที่เลือก 6 ชั่วโมงถึง 7 วัน แสดงเป็นกราฟสามแนวพร้อมตาราง
- **ที่ต่างจากต้นแบบ:** วิธีเติมค่าความเร็วจากค่าที่พิมพ์ของต้นแบบถูกเฉพาะวงโคจรเกือบกลม จึงเปลี่ยนเป็นหกคอลัมน์ตามแผน §9 ที่ถูกบนวงโคจรผูกพันทุกแบบ ตำแหน่งตอนเริ่มเท่ากับค่าที่พิมพ์ทุกหลัก
- **ข้อความที่เปลี่ยนจากต้นแบบ (รอคุณดูพร้อมภาพหน้าจอ):** "ยังไม่เปิดใช้" สำหรับแหล่งที่ยังเลือกไม่ได้ การนับชุดค่าในข้อความ "ใช้ได้เพียง ..." ให้ถูกไวยากรณ์ทั้งสามภาษา คำว่า "วัตถุนี้" ในคำนำ ข้อจำกัดของประวัติ ("มักอยู่ไกลกว่า") หัวข้อ "ค่าตอนเริ่ม" และบรรทัดภาษาไทยที่บอกว่าคำนวณเส้นทางซ้ำ 25 ครั้ง
- **ความแม่น:** ค่าตอนเริ่มตรงกับการคำนวณ 50 หลักถึง 2 ในร้อยล้านล้านบนค่าปกติ และเมื่อบินครบรอบในสนามโน้มถ่วงศูนย์กลาง ค่า σ กลับมาตรงสูตรปิดถึง 1 ในร้อยล้าน
- **วิธีทำงาน:** ห้าบทบาทแยกกันตามเดิม ผู้อ่านอิสระ (29 ข้อ แก้ในแผนแล้ว) ผู้เขียนค่าอ้างอิง (64 ข้อทดสอบ ไม่เห็นโค้ด) ผู้ลงมือเขียน ผู้ตรวจทาน (ลองทำโค้ดเสีย 162 แบบ) และชุดตรวจของผมเองที่ทำไว้ก่อนมีโค้ด
- **ผลการตรวจทาน:** ไม่พบข้อผิดในตัวคำนวณ งาน หรือการตรวจคำตอบ พบสองจุดในกราฟ (พื้นที่สีแดงไม่เริ่มที่แถวแรกเมื่อแถวแรกยาวเกินแล้ว และสเกลเป็น NaN เมื่อทุกค่าเป็นศูนย์) แก้แล้ว และเพิ่มการทดสอบของหน้าจอที่ขาด ลองทำโค้ดเสียซ้ำ 17 แบบ จับได้ครบ
- **ชุดตรวจของผม:** 120 กรณีค่าตอนเริ่มและ 56 เที่ยวบินกับ 13 คำขอที่ไม่อยู่ในชุดทดสอบใด ไม่มีข้อใดเกินขอบเขต
- **ค่าตรวจสอบ D-64 เปลี่ยน** เพราะ worker นำเข้างานใหม่ ต้องรันชุดทดสอบหนักกับ Fleet หนึ่งรอบตามที่คุณอนุญาตก่อนรวม

The English text below says everything this summary says.

## Authorization

The owner gave OE-7, OE-8 and OE-9 to this project thread on 2026-12-16 and chose the object's own TLE history as a source ("รวมประวัติ TLE"); on 2026-12-17 they answered "ใช้ตามต้นแบบ" on the prototype of the screen, "ขยายเป็น 45 นาที" on the unit job's limit of time, and "อนุญาต หนึ่งรอบ" on one Heavy and Fleet run for this pull request ([DECISIONS](../../DECISIONS.md), "Decided 2026-12-16, night" and "Decided 2026-12-17"). The merge rule is the owner's "รวมให้ทุก PR" of 2026-12-16. The texts that differ from the prototype's went to the owner with the final pictures and were approved ("อนุมัติตามนี้", 2026-12-17 17:58:56Z; [DECISIONS](../../DECISIONS.md), "Decided 2026-12-17").

## What was built

- `src/astro/tools/typed.ts`: `typedFirst(sigmas, growthPerDay, at, field)`, the six columns of §9. The position block is the typed figures exactly; every column but the growth's keeps the orbit's energy; at whole revolutions in the central field the sigmas are a closed form. J2 is in the columns exactly when the arc is flown with degree 2 or more.
- `src/orbit/oe-uncertainty.ts`: `carryUncertainty(request, progress)`, the six steps of §9 (the first covariance from typed figures or from `historyOf`, the state, the flight of 25 runs by `transitionMatrices`, `carryCovariance` and `curveOf` per row, the period). `src/orbit/oe-uncertainty-data.ts` holds what the page and the worker share (`HOURS`, `intervalOf`).
- `src/orbit/oe-tools-job.ts` and `oe-tools.worker.ts`: the new kind, its limit of 180 s, progress, and the reply's check of two kinds (a short reply of a history too short, and a full reply).
- `src/ui/orbit/oe7/`: the prototype's panel brought to §9. The review round moved what the form asks the job into `request.ts` (`requestOf`, `enough`, `WINDOWS`, `DEGREES`, `RATIOS`) and the plot's three rules into named functions (`longFrom`, `inwardOf`, `decades`), so that the panel's unit test holds them without a document. The button in `sky-panel.ts`; `'oe7'` in the list of panels in `vite.config.ts`.
- Tests: the reference author's `tests/astro-tools-typed.test.ts` (16 cases) and `tests/oe7.test.ts` (48), with the generator and `exact-typed.json` (212,073 bytes, mpmath only); `tests/oe7-panel.test.ts` (13); the journey `tests/browser/journeys/oe7-uncertainty.mjs` (Thai at 1366 px, English at 1024 px, Russian on a 320 px touch screen, both sources).
- `budgets.json`: the tools worker's entry from 5 to 14 kB (measured 13.5 kB; the ceilings are lifted, the growth is stated below). `scripts/verification/change-map.json` and `tests/browser/shard-seconds.json` name the new files and the journey.
- The seats. **Fresh reader:** before any code (§9, 29 findings settled in the text). **Reference author:** the session that holds the reference environment; it wrote the generator, the fixture and the two test files from the text and never saw the modules, the prototype's completion or the pre-check's codings. **Implementer:** an agent with no history, in a work tree without the pre-check's evidence. **Reviewer:** another agent with no history, in a copy of the work tree. **Orchestrator:** this session, which wrote the text, the pre-check and the gate, and made the review round's changes.

## The acceptance rows, as the modules measure

"Before code" is §9's measured column (this session's coding, a fresh reader's, or the reference author's stand-ins).

| Row | Bound | The modules | Before code |
|---|---:|---:|---:|
| Y1, entries against 50 digits: ordinary; (10000, 1, 10000, 0); (0.001, 100000, 0.001, 10000) | 1e-12; 1e-12; 1e-6 | at most 1.8e-14 of the bound's measure over the 336 cases (the gate: 3.7e-15, 3.6e-15, 1.1e-8 on its own 120) | 7.4e-14; 3.1e-15; 3.7e-8 |
| Y2, the position block against the typed figures; symmetry; diagonal | 1e-14; exact | 1.1e-16; exact; none negative | 1.1e-16 |
| Y3, the closed form at whole revolutions, six ordinary figures | 1e-6 | 1.0e-8 (252 flights) | 1.3e-8 |
| Y4, the same with (10000, 1, 10000, 0) | 0.1 | 1.5e-2 | 2.5e-2 |
| Y5, Y6, Y8: refusals, zeros, frozen inputs | as written | pass | |
| Y7, the field is read | > 1e-9 | 2.2e-3 | 2.2e-3 |
| W1, W2, the job against the direct calls | exact; 1e-12 | the same doubles; `period` 0 | |
| W3, W4, W7, W8 | as written | pass | |
| W5, the along-track sigma at 1 m a day: degree 2; degree 0 | 1 % | 0.20 %; 0.11 % | 0.20 %; 0.11 % |
| W6, the growth with every force; the radial sigma | 2 %; 0.98 to 1.04 of 107 m | −1.21 %; 106.97 to 109.26 m; 2,175 progress calls, rising, the last 1 | −1.21 %; 106.97 to 109.26 m |

The 64 cases pass on the modules (`npx vitest run tests/astro-tools-typed.test.ts tests/oe7.test.ts`, 46 s).

## What the reference author raised, and how it stands

Nothing was sent back: no bound failed and no row was left uncoded. Its stand-ins pass 64 of 64, stubs that refuse everything fail 60, and 224 of its 237 breaks are caught; the 13 that pass give the text's numbers on every input a row can form. Its nine guesses were taken as coded. Its points to weigh:

- **The quality in the central field.** The flight asks for an orientation only at the start there (25 calls, all at 0 s), so a table that covers the start and ends inside the span gives `'data'`, by the text's rule "any orientation asked for". Kept: in the central field nothing after the start depends on the table, so the word says truly what the numbers used. It does not say whether the table covers the span.
- **A flight that does not return.** A start that falls to the centre makes `transitionMatrices` run for half an hour; only the worker's limit of 180 s ends it in the app. No row holds it; no ordinary element set or typed figure can make it.
- **`inclo` NaN** ends as `'Incomplete propagation'`; W4 takes any message.
- **Three cases wrap `transitionMatrices`** with `vi.doMock` of `src/astro/tools/transition`: they hold options and outcomes no input can produce, and lean on the job importing it from that file, which it does.

## The review round

The reviewer read the three modules against §9 sentence by sentence and made 162 single breaks against the tests then written.

- **No defect** in `typed.ts`, `oe-uncertainty.ts`, the reply's check or the worker's hook. 128 breaks were caught.
- **Two defects in the plot, fixed:** the red region began after the first row when the first row was already too long (`edge > 0` where `>= 0` was meant), and a result whose figures are all zero gave a scale of NaN (now one decade below 1 m).
- **Equivalent, not defects (16):** six early refusals of the engine whose last check of the result still gives 36 NaN; `p` without the max; two parts of the reply's check that a reply of another shape already fails; seven parts of the job's checks or forms that give the same doubles on every input the rows can form (among them `period` from the TEME state, inside 1e-12, and the first `utc` through TAI). The engine's `p` was tried on 300,000 calls.
- **Missing cases (13), now held:** three parts of the reply's check (a `days` that is not finite, the reason `'object'`, a short reply with one row), five of the form (the growth, every set, 20 × 20, four sets at least, the ratio), and four of the plot (kilometres from 1,000 km, four figures from 100 m, the 10 % warning, `inward` from one revolution). The review round's 17 breaks of these, made again on the committed tree, are all caught. One is left to the eye: the Sky panel's estimate handed with its axes swapped (the panel's table shows it, no unit case does).
- **Left to the journey (4):** a typed 0 refused in words (also held by `requestOf` now), the worker's progress messages, the new kind handled by the worker, and the object's sets handed by the Sky panel.
- **Texts, changed for the owner to see:** a count of sets with the noun in the form the number asks for (`setsOf`: Russian "набор", "набора", "наборов"; "1 set" in English), the lead "this object", the history's limits "usually further off", "Starting values:", the Russian "Ввод вручную", and the Thai line for the 25 flights, which was left in English.

## The gate

The orchestrating session's own set: `tests/fixtures/astro/evidence/oe7-tool-gate/` (its README has the commands). Its cases and their expected values were made before the module came back and tried on the fresh reader's coding first.

- **120 typed first covariances** on states and figures of its own draws (perigees 200 to 36,000 km, eccentricities to 0.78): entries within 0.004 of their bounds on ordinary and thin figures and 0.011 on the long ones; the position block 0.02 of its bound.
- **56 Kepler flights** of whole revolutions: the closed form within 0.0001 of its bound on ordinary figures and 0.03 on the thin clouds.
- **13 requests of the job** on eight element sets the tests do not use and on the three histories with windows and an order the tests do not ask: typed figures within 0.0004 of the bound of 1e-8; the histories the same doubles as this session's own coding.
- No failure (`raw/run_gate.txt`, run on this pull request's tree).

## Runs

- `npx tsc --noEmit` (`npm run -s typecheck`): clean.
- The selector names every unit file for these paths (`vite.config.ts` and `budgets.json` select the whole suite); the pull request's CI runs them. Here: the 25 files nearest the change (OE-1 to OE-7, the four engines of OE-7, Sky, the architecture, the repository's hygiene, the budgets, the language boundary of the workers), 404 of 404; `node --test tests/verification/*.test.mjs tests/browser/shard.test.mjs`, 154 of 154.
- `npx vite build && node scripts/bundle-budget.mjs`: ok. The tools worker's entry 13.5 kB (ceiling 14.0 kB, from 5.0); the precache 12,416.6 to 12,456.5 kB (+39.9 kB); other chunks 2,387.9 kB.
- Journeys on that build: `oe7-uncertainty` at double resolution, 201 s, its six pictures to the owner; `oe6-relative`, `oe1-propagation`, `oe3-files` and `fx3-thai-in-sky`, 4 of 4.
- `node scripts/verification/d64-hash.mjs`: `9077c9c65af966f9a85bc33d26f367ef994ef6eda5993387648f54a6d1a39323` on main `47a96c0`, `2c6c627650b07a2359014c0d820c4979e4df44681a21871e510857a8fcb1039e` on this branch (375 files to 382: the worker imports the job). The one Heavy and Fleet run the owner allowed: `heavy.yml` run 50068997093, `suite` `both`, on head `8f034af`, all 40 jobs green (2026-12-17, 13:54Z to 14:50Z).
- The gate: `MODULE_REPO=<work tree> node run_gate.mjs`, no failure, on this branch's tree.

## What this does not settle

- **A conjunction message and OE-8's result as sources.** They are named in the list and cannot be chosen ("Not available yet").
- **A first covariance that is long already.** The red warning starts where the cloud is longer than a tenth of the orbit's radius; what the tool should do beyond that is not this task's.
- **The quality's word in the central field** says what the numbers used, not whether the table covers the span (above).
- **A flight that does not return** is ended only by the worker's limit (above).
- **Keeping a history between visits,** and whether 168 h stays among the spans on a phone (19 s on a desktop), are the owner's.
- One session orchestrated, one machine, one day. The reference is independent of the modules; the gate's cases were chosen by the session that also wrote the text.
