# 3B · OE-8 Task 4: the orbit-from-observations tool in the app

Session `session_01TKnZLMKDoHwdVNSfVUjtcW`, branch `claude/project-thread-ogqyf6`, 2026-12-18. The task is [S20-3B-OE8](../plan/S20-3B-OE8.md) §9, on main as PR #342 (`857e858`). The owner approved the prototype's screen and words ("ใช้ตามต้นแบบ", 05:56:45Z; [DECISIONS](../../DECISIONS.md), "Decided 2026-12-18").

## What was built

- `src/orbit/oe-determine.ts`: the job (`determineOrbit`, `exampleObservations`, `parseTable`), run in the shared tools worker; `src/orbit/oe-determine-data.ts`: the words the page and the worker share.
- `src/orbit/oe-tools-job.ts`: the two new kinds, their 180 s limit and the full check of their replies; `src/orbit/oe-tools.worker.ts`.
- `src/ui/orbit/oe8/`: `verdict.ts` (the words for the answer and the tone shown, page-free), `plot.ts`, `panel.ts`, `panel.css`, `text.ts`, `title.ts`; the button in `src/ui/orbit/sky-panel.ts`; the panel in `vite.config.ts`'s list.
- Tests: `tests/oe8.test.ts` (the reference author's, 80 cases, rows T1 to T13) and `tests/fixtures/astro/tools/refraction/` (Orekit 13.1.9's `EarthStandardAtmosphereRefraction`, 206 elevations); `tests/oe8-panel.test.ts` (the implementer's, 6); `tests/oe8-review.test.ts` (the review round's, 14); `tests/browser/journeys/oe8-determine.mjs`.

## The steps, as §9 lists them

1. **Fresh reader** (before the plan merged): coded the job from the text, met every row it ran; 19 findings settled in the text (PR #342), among them a defect of the prototype: its example wrote times rounded to the second while its values were up to 0.5 s away, which moved the offset from the element set 3.5 km along the track with no sign in the residuals.
2. **Plan** on main (#342).
3. **Reference author** (the thread "Make Orekit reference values for OE-7 to OE-9"): the refraction fixture and `tests/oe8.test.ts` from the text only, on a stand-in of its own (80/80, 118 s); 89 breaks of its stand-in, 84 caught. Nothing sent back. Its figures: T3 0.015 m and 991 m; T4 1.92e-10 rad; T5 3.8e-16; T7 as the pre-check; T8 RMS 0.78 to 1.11; T9 'stalled' at size 0.060 (the pre-check's 1.1e-2: less room under the 0.1 line), RMS 1.58; with 100 m RMS 15.8 and misfit.
4. **Implementer:** from the prototype to the text. 80/80 on `tests/oe8.test.ts` (129.8 s); the full unit suite (460 files) in one run, with one failure (`bundle-budget.test.ts`, code + data against the total) fixed and re-run; `node --test` 154/154; the journey with OE-7's, 2/2.
5. **Reviewer:** no defect in the job's arithmetic, the table, the example, `verdict.ts` or the reply's check. 153 breaks: 121 caught, 7 equivalent (no number changes), 1 an order the text did not fix (now fixed: `site` before `site-twice`), 5 outside what the text holds (the example's exact noise), **19 real gaps**, each with a case in `tests/oe8-review.test.ts` shown failing on its break: the Earth-orientation table never used by a row (three breaks), unequal sigmas of one observation, `in` against own properties for a kind, every sigma checked, a position's site word, the iterates' start, the example's last instant and its 10° cut, the azimuth's wrap, the name fallback, and seven of the reply's check. Its other points: two ceilings 3 kB above the measured size (kept, see below), the example's range default and the 320 px table rule not in the text's list (now listed), the Files list (now complete), T9's and the file's times (now as measured). Not changed: writing an example offers no Stop of its own (inherited from the prototype; Find the orbit cancels it).
6. **Fix round** (this session): the review's cases taken as `tests/oe8-review.test.ts`, with one more for the panel's tone, now `shownTone` in `verdict.ts` (the reviewer found the rule only in the panel, untested); §9's text brought to what was measured.
7. **Gate** (`tests/fixtures/astro/evidence/oe8-tool-gate/`): a truth flown here 2 km off the element set, tables written by rules no fixture uses (commas, ordinal dates, capitals), two hemispheres. The sun-synchronous, navigation, MOLNIYA 2-14 and ITALSAT 2 orbits: every fit converged; the error over the formal sigma, mean square over three axes, 0.80, 1.09 (48 draws), 1.21 and 1.10 (48 draws). Positions: 2.8 m off. Apparent angles from one southern site: 55 m off within a sigma; the same read as geometric 982 m off, 23 sigma, RMS 3.47. The full model over a day from two sites: 4.7 m, 11.3 s. Nothing failed.

## Hand-off runs (on the branch's head)

- `npx tsc --noEmit -p .`: clean.
- `tests/oe8.test.ts`, `oe8-review`, `oe8-panel`, `bundle-budget`, `repo-hygiene`: 117/117. The implementer's full unit run (all 460 files) is before the fix round, which changed `verdict.ts`, `panel.ts`, a test file and documents only.
- `npx vite build`, `npm run budget`: ok. Growth: the shared tools worker 13.5 → 30.3 kB (the job, E-8, E-7 and E-6 now in it; ceiling 14 → 31); other chunks 2387.9 → 2421.2 kB (+33.2: the panel 31.0 kB, the job's check, the shared words, the refraction split out of coverage; ceiling 2410 → 2425); precache code 11337.7 → 11388.2 kB (+50.4; ceiling 11362 → 11392, taken from precache data/'s unused room, 1344 → 1314, the total 12706 unchanged). Two ceilings are 3 kB above the measured size because a Pages build with refreshed data measures about 1.5 kB more and would otherwise fail after the merge; the owner lifted the ceilings for the repository (DECISIONS, "Decided 2026-12-16, night").
- Journeys `oe8-determine` (92 s, pictures at scale 2) and `oe7-uncertainty`: pass.
- D-64: `f3527b78…` on main, `3fa876fd…` here (the worker's imports moved). The one Heavy and Fleet run the owner allowed ("อนุญาต หนึ่งรอบ", DECISIONS, "Decided 2026-12-18"): `heavy.yml` run [50319244346](https://github.com/ROYIN001/Orbitlab/actions/runs/50319244346), `suite` `both`, on head `3c93a79`, all 44 jobs green (2026-12-18, 14:48Z to 15:58Z).

## Times in a browser (Chromium, this machine)

The element set over 6 h: 2.2 to 2.9 s; a day's example of angles and range: 4.5 to 4.9 s (12.6 s before the start was rounded, when the example had more lines in view); one pass 0.3 s. In Node the longest span the panel allows (72 h every 5 minutes, every force) took 85 s against the 180 s limit.

## For the owner, with the final pictures (`/mnt/project-files/orbitlab/oe8-final/`)

The texts and values that differ from the prototype: the default 1σ of the element set's positions, 1,000 m (100 m in the prototype); the misfit box, "ค่าคงเหลือใหญ่กว่าความคลาดเคลื่อนที่ให้มามาก (RMS เกิน 2) ข้อมูลกับแบบจำลองไม่เข้ากัน ความไม่แน่นอนที่แสดงจึงน้อยกว่าความจริง" (and in English and Russian as §9 quotes them); the example's range on by default (as the approved pictures showed it).
