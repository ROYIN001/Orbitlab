# W-O's re-record table: what was signed, what was done, what changed after (I6)

> **For the owner.** This page answers finding I6 of the [audit of 2026-12-02](physics-audit-2026-12-02.md): a row-by-row summary of [W-O-rerecord](W-O-rerecord.md). For each row it gives:
> - what you signed;
> - what was done in the end;
> - whether anything changed after your signature;
> - which of your answers covers it.
>
> It was written on 2026-12-04, after PA-P merged, by the session that finished PA-P (`session_01JPSDqBJxjUNw5zuMxi3WzZ`). It changes none of W-O's records. The facts were gathered by a read-only search of the branch `origin/claude/s20-wo`, PR #287 and [DECISIONS](../../DECISIONS.md), then spot-checked against git by this session. **Whether any row is reopened is your decision.** The step-by-step check against S20 Appendix A (finding I5) is in [PA-P-propagator](PA-P-propagator.md), the last section.

## สรุปสำหรับเจ้าของ

- คุณเซ็นตารางของ W-O ครบ 13 แถวด้วย "3.ก" เมื่อ 30 พ.ย. ฉบับที่ถือว่าเซ็นคือ commit `40ad0df` (ตารางส่งให้คุณทางแชต จึงระบุฉบับได้โดยอนุมานจากเวลา)
- แถว 2, 7 ถึง 12 และกลุ่ม (c) ทำตรงตามที่เขียนไว้ แถว 4 ทำตามความหมายอย่างแคบของข้อความ
- แถว 1, 3, 5, 6 และ 13 เปลี่ยนไปหลังคุณเซ็น แถว 1, 3 และ 13 มีคำตอบของคุณรองรับ แถว 6 เปลี่ยนจาก "ตรงเป๊ะ" เป็นค่าเผื่อ 5e-7 (วัดได้ตรงเป๊ะ) ส่วนแถว 5 มีคำตอบรองรับเพียงบางส่วน (ดูข้อถัดไป)
- **แถวที่ควรดูมากที่สุดคือแถว 5 (`activity`)**
  - ตารางเขียนว่า "ไม่ใช่ขอบเขตที่หลวมขึ้น" แต่เทสต์ที่ merge ไปแล้ว เทียบ longitude กับจุดที่ตั้งไว้ที่ 1e-7° (เดิม 1e-9°)
  - คำถามข้อ 4 ของ 1 ธ.ค. ถามเรื่องเวลาสุริยะท้องถิ่นเท่านั้น ส่วน 1e-7 ปรากฏเฉพาะในคำอ่าน "Where it lands" ของ DECISIONS ซึ่งถูกแก้หลังคุณตอบแล้ว
- แถว 4 (integrator) PA-T เปลี่ยนเทสต์ไปแล้ว ส่วนแถว 3 ยังไม่จบ: บน main การออกแบบนั้นยังตรวจซ้ำได้ `differs` แต่ตอนนี้ต่างสองค่า (`sat.lifetime` +7.853 % และ `sat.dvMargin` +4.168 %) ตามแถว 39 และ 40 ที่คุณเซ็นใน PA-P

## The rows

The signed version is taken to be `40ad0df` (2026-11-30, 06:57 UTC): the table was sent to you in chat, so the version is inferred from the times. It is the last change to the table before your answers were recorded at `9f3ce4e` (07:44 UTC). Its §1 and §2 are word for word those of the first draft, `f48ef61`. The table changed twice more afterwards:
- `314af91` swapped the old and new sample counts in row 1;
- `8967af7` added the "Signed and done" paragraph and the second heavy run.

"11-30 Q3" is your "3.ก" of 2026-11-30, recorded as signing every row: the re-records of §1, the five rewrites as proposed, and the group (c) changes of §2. "12-01 Qn" is question n of 2026-12-01, all seven answered "เริ่มทำตามที่คุณแนะนำครับ" and read as ก.

| # | What you signed | What was done (W-O's squash `d61d965`) | Changed after the signature? | Covered by |
|---|---|---|---|---|
| 1 | Re-record `tests/eo-phy-6/ref/propagator.json`; "the cases and assertions are unchanged" | Re-recorded at `6104d38`. The `derivCalls` assertion was removed, and `tests/astro-propagate-rejection.test.ts` was added | **Yes.** An assertion was removed and a test added, so "assertions unchanged" did not hold. The old and new sample counts in the row were also swapped (`314af91`); the data agree with the corrected row | 12-01 Q2. Its "Where it lands" was rewritten at `66390e1`, after your answer |
| 2 | Re-record `ref/msis.json` (four values) | `7d7d05c`; all four values as in the row | No | 11-30 Q3 |
| 3 | Re-record the `sat.*` entries of `tests/fixtures/recheck/expected.json`; the result "match 3, differs 1" | `6104d38`. One design's `sat.*` values and its status were re-recorded as `differs`, and the tests expect match 3, differs 1 | **Yes, in substance.** The signed row already read "match 3, differs 1", but gave as its reason a move "inside the 0.1 % value tolerance". Two things changed after the signature: the cause, `sat.dvMargin` 1.65e-9 outside its 1e-9 tolerance (found at 08:06 UTC on 2026-11-30); and the action, which re-recorded the record's status and the tests' counts as well, beyond "the `sat.*` entries only". The row's text was not changed | 12-01 Q3 ("record it as it is"). **Still open on main:** since PA-P the record re-checks as `differs` on two measures, `sat.lifetime` +7.853 % and `sat.dvMargin` +4.168 % (PA-P's signed rows 39 and 40); `sat.dvMargin` now has a tolerance of its own, 1e-4 |
| 4 | Rewrite the integrator case for an order-8 pair: the error falls with the tolerance (ratio > 1), and the 1e-12 run is within the case's bound. "The new figures are given to the owner first" | `694c5a5`. The 1e-6 run and both ratio bounds (≥ 30, ≤ 300) were dropped; the 1e-12 run is not required to beat 1e-10 (measured 4.49e-2, 4.99e-3, 5.27e-3 m) | The row's text no; the work matches its narrow reading. **No record was found that the figures went to you first** | 11-30 Q3. The audit (I1) later found that the rewritten case's 5.27e-3 m floor was the offset between two values of GM, so its bounds would have passed an integrator about 6·10⁴ times worse. **Since PA-T (#298)** the case has been replaced |
| 5 | Compare with the base's frames "to the same 1e-9°; it is a rewrite, not a looser bound" | `tests/activity.test.ts`: the longitude is held to the built point (100°) within **1e-7°**. Latitude and longitude are held to the base's frames at 1e-9°, and the local time to the base's longitude at 1e-9 | **Yes.** Against the built point the bound is looser (1e-7° where it was 1e-9°). The 1e-9° holds only against the same computation, which the test's own comment calls "the plumbing" | 12-01 Q4 asked about the **local time only**. The 1e-7 appears in its "Where it lands", rewritten at `66390e1` after your answer; the reading at `d59ec9c` had said "at 1e-9 as before". **Still so on main** |
| 6 | Hold the radiation pressure × c = 1361 W/m² "exactly" | `7e36355`: within 5e-7 W/m²; measured exactly 1361 | **Yes, minor:** "exactly" became a 5e-7 W/m² rounding allowance | 11-30 Q3 |
| 7 | Nothing beyond a comment | The comment, before the signature | No | 11-30 Q3 |
| 8 | Re-record the worksheet's two days; the 1e-6 d bound stays | `a220697`; the bound unchanged | No | 11-30 Q3 |
| 9 | Compare the radius less 6,378,137 m with the entry height | `b801643` | No | 11-30 Q3 |
| 10 | Compare with the geocentric latitude | `917526e`, the same 5e-7 rad | No | 11-30 Q3 |
| 11 | Re-record the i18n snapshot once the wording is in | `cee8408` | No | 11-30 Q3 and Q4 |
| 12 | Nothing: C01 and C02 printed, not asserted | Still printed | No. But the move, −0.73 % on C01, is more than twice the −0.30 % predicted for part of the changes, and no breakdown of the rest was made (the audit's I3) | 11-30 Q3 |
| 13 | The size question under D-38: measured 2,278.0, 11,218.6 and 764.4 kB against the ceilings 2241, 11177 and 764 | `other chunks` 2279, `precache code` 11223, `precache` 12622, `th-*.js` 765 | **Yes**, each by a later answer: `precache code` 11219 → 11223 after the AF merge; `th-*.js` and the total `precache` as new questions | 11-30 Q1; 12-01 Q1, Q5, Q6 |
| §2 | The group (c) test changes (six bullets) | Made before the signature. After it, only the files of row 1 changed | No, apart from row 1 | 11-30 Q3; 12-01 Q2 |

## Other points found

- **The second heavy and fleet run** (46642901056, on `6104d38`, 42 of 42) is recorded in the table as made "on the owner's 'ก' of 2026-12-01". None of the seven questions of 2026-12-01 names it.
- **Where the questions were put.** DECISIONS says the four questions of 2026-11-30 were put "in Thai on PR #287". PR #287 has four comments, and none is a question in Thai. The questions and your answers were in chat, so their exact times are not known. They fall before 07:44 UTC on 2026-11-30 and before 11:42 UTC on 2026-12-01.
- **A stale sentence.** The table still says "Nothing in this table has been re-recorded yet" above the paragraph that says every row is done. It is left as it is, because this page changes none of W-O's records.
- **The heavy runs** named in the table exist as stated. Both were dispatched on `claude/s20-wo` and both passed 42 of 42 jobs:
  - 46359474645, on `824c8c2`, 2026-11-30, 05:25 to 06:20 UTC;
  - 46642901056, on `6104d38`, 2026-12-01, 12:06 to 13:08 UTC.

## For you to decide (nothing is done without your word)

The rows that changed after your signature are 1, 3, 5, 6 and 13. Two of them leave a bound on main today looser than the row you signed said:
- row 5: the longitude against the built point, at 1e-7° instead of 1e-9°;
- row 6: a rounding allowance of 5e-7 W/m², where the value is measured exactly.

Row 3 is still open on main: the record re-checks as `differs`, now on two measures, by PA-P's signed rows 39 and 40. Row 4's case has since been replaced by PA-T. If you want row 5, or any other row, reopened, say so; it would be a package of its own.
