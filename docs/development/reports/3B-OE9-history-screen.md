# 3B, OE-9's lifetime half, step B: how long an object stays up, from its own history, in the app

The work package is step B of [S20-3B-OE9.md](../plan/S20-3B-OE9.md) §12, on the engine of [step A](3B-OE9-drag-history.md). It adds a tool to Orbit → Sky at the Engineer level, "Lifetime from history", a sentence of doubt to the re-entry panel, and the model's bias beside the two lives that Build shows (M-ORBIT-023).

## สรุปสำหรับเจ้าของ

- **เครื่องมือใหม่:** "อายุวงโคจรจากประวัติ" ใน Orbit → Sky ระดับวิศวกร รับประวัติจากไฟล์ที่เปิดหรือข้อความที่วาง ตอบเป็นวันที่น่าจะตกพร้อมช่วงเร็วสุดถึงช้าสุด หรือบอกเหตุผลที่ตอบไม่ได้และสิ่งที่ควรทำต่อ
- **หัวข้อ "จะตกกลับสู่โลกเมื่อใด":** ตัวเลขไม่เปลี่ยน แต่เตือนเมื่อประวัติแสดงว่ามีเครื่องยนต์ทำงาน หรือชุดล่าสุดไม่ต่อจากชุดก่อน
- **Build:** เพิ่มประโยคบอกความเอนเอียงของแบบจำลองข้างอายุสองแห่ง ใช้ข้อความเดียวกับที่คุณอนุมัติไว้แล้ว
- **ความแม่น:** ช่วงที่ให้ครอบวันตกจริง 285 จาก 306 ครั้ง (93 %) บนวัตถุ 40 ชิ้นที่กันไว้

The English text below says everything this summary says.

## Authorization

The owner answered "ตามแนะนำ เอาให้งานออกมามีคุณภาพและประสิทธิภาพสูงสุดครับ" on 2026-12-22 to the advice that an object's own drag go into the lifetime tool first ([DECISIONS](../../DECISIONS.md), "Decided 2026-12-22"). The screen and its words, with the choice to leave the re-entry panel's figures alone, went to the owner on a card on 2026-12-23. The answer, 16:51Z that day, is "ใช้ และคงวิธีเดิมไว้": the screen is used as it is, and the re-entry panel keeps its method ([DECISIONS](../../DECISIONS.md), "Decided 2026-12-23").

## What was built

- **The tool** (`src/ui/orbit/oe9/`, `src/orbit/oe-history-life.ts`), loaded when it is opened. It takes the object's own sets when there are two or more, or a paste of TLEs or OMMs, read in the page and sent nowhere. It answers with the expected day and the two ends of the window, each also as a time from the latest set, or with the reason for having no answer and what to do about it. The chart has the sets, the fitted line, the fall and the window.
- **The re-entry panel** ("When it will come down") keeps its own fit and every figure: measured on the 91 near-circular objects of VALIDATION M03 near their re-entry and on the 40 of the development half, neither fit does better there (§12's table). New is one sentence of doubt, where the sets show an engine at work or a latest set that does not follow from the others.
- **Build:** the satellite's lifetime tab and the requirements page now carry the sentence about the model's bias that the Orbit side already had.

## The review

An agent with no part in the writing read §12 and the code, ran the real job and the real check behind the panel in a browser, and tried 15 breaks of the code. Everything it called a must and a should was mended but one part, named last.

- **Must:** an object whose perigee was already in the atmosphere got "calculation failed" (the reply's check asked for two samples of the fall); an engine that worked more than a year before the latest set was not told of in the re-entry panel, whose fit spans every set of the file (the panel's drag for Iridium 9's sets of five years was a seventh of the real one, with no doubt); "still in orbit after 1 year" did not say from when, nor that the day had passed.
- **Should:** plurals in Russian and English; the hint for eccentric orbits, which sent the user to a section that is often not there; sets in a paste that could not be read, dropped without a word; the chart's labels running out of it or over each other at 320 px, and its axis for heights beyond the usual, on which one bad record could stop the page; a paste of 40,000 sets read in quadratic time; the doubt where the drag is had another way or not found; Russian units.
- **Its breaks:** 12 of the 15 passed the unit test as it was. The test is now 24 cases, among them the chart, and catches those 12 and ten more.
- **Left:** a history of a few sets whose scatter hides an engine (`noise`) raises no doubt in the re-entry panel, nor does an eccentric orbit's.

With every year of the sets looked at, the doubt falls on one of the 40 development objects, Iridium 9, which had an engine; on none of the 39 others.

## Acceptance (§12)

| Row | Result |
|---|---|
| B1 to B5 | `tests/oe9-history.test.ts`, 24 of 24 |
| B6, the chart | the same file |
| B7, in the browser | `tests/browser/journeys/oe9-history.mjs`: Thai at 1366, English at 1024 and Russian at 320 px, passed |

## The hand-off runs

On main `284407fa`, Node 22:

- `npm run -s typecheck`: clean. `npx vite build`: built. `node scripts/bundle-budget.mjs`: ok, with six ceilings moved and their reasons in `budgets.json` (the tools' worker 31 to 32 kB, other chunks 2425 to 2472, Russian 601 to 602, Thai 768 to 769, precache code 11392 to 11436 out of the data side's unused room).
- The strings: `reentry.historyDoubt` is new, `build.sat.life.lead` and `build.req.note.life` are longer; the dumps of the base and of this branch differ in those three keys only, and the fixture of `tests/i18n-resolved-snapshot.test.ts` is recorded again.
- Journeys, after the build: oe9-history, oe7-uncertainty, requirements, satellite, 4 of 4, 200 s. The full unit suite and the smoke journeys are CI's.
