# 3B · The tools of OE-7, OE-8 and OE-9 and the lifetime dialog, tested on the published site

2026-12-23, on the site as published from main `ad28b16`, in Thai, English and Russian, at 1366, 768, 390 and 320 px, against independent figures (Python's `sgp4`, `skyfield` and `scipy`, and hand-made tables). The figures of the tools agreed with them. What did not hold up was how the tools behave with slow data, wrong data and an object about to fall. The owner's word for the fixes: "แก้ตามที่คุณเห็นสมควรเลยครับ" (fix them as you see fit, 2026-12-23T23:11:38Z).

## What was found, and what it does now

| Where | Found | Now |
|---|---|---|
| Online mode | One limit of 8 s covered all eight questions put to CelesTrak. At about a second an answer the catalogue never came, and the reason was in English in the Thai and Russian pages | 8 s for each question and 30 s for all of them. What came before a question that got no answer is kept, and a host that lets one time out is asked nothing more in that load. Two parts of the page that ask at once share one load. The reasons are translated |
| OE-8 | With one wrong row the answer was titled an orbit found | The title says not to use it, and names the row where one stands out |
| OE-7 | An object about to come down ran for up to minutes and ended in "try a shorter duration" | One flight first. The panel says when it falls and which span can be had, and starts from the drag nearest to the object's own |
| OE-8 | A Buddhist year in a table was put down to the element set. One row a month off ran until the time limit | Both are refused with the line's number and the reason |
| OE-8, OE-9 | Closing the dialog, or writing an example, lost the table or the paste | It is kept while the page is open, and an example can be switched back |
| Re-entry panel | A life from a history was dated by the set picked, not by the latest one it was fitted to | Dated by the latest |
| OE-7 | The warning that the cloud is too long for straight axes went away again at some samples | It stays from the first such sample on |
| OE-7, OE-8, OE-9 | Below 780 px, with a mouse, the first press on Run after typing did nothing: leaving the field hid the old result, and the page moved under the press | The old result goes while typing |
| Small | OE-8's charts and the lifetime dialog's had no name for a screen reader; the lifetime dialog lost the focus on each change; an end without an answer still showed figures; the steps showed the engine's English word | Each mended |

## How the wrong row is found

The largest residual is not the wrong row's: a wrong observation draws the fit to itself. Each residual is taken over the root of 1 less the observation's hold on the fit ([S20-3B-OE8](../plan/S20-3B-OE8.md) §9). Measured on the station seen from Bangkok, tables of 8 to 30 rows with one row wrong (an angle by 1° or 100°, a range by 1, 5 or 100 km, a time by a minute):

| Rule | Tables | The wrong row named | A good row named | None named |
|---|---|---|---|---|
| this one, 1.5 times the next | 34 | 23 | 0 | 11 |
| the largest residual, 2 times the next | 34 | 26 | 2 | 6 |

On 24 more tables of 8 to 12 rows, with 5 km on a range or 1° on an azimuth, the largest residual was a good row's 12 times, by up to 4.8 times the next. This rule named 5 rows there, all of them the wrong one. With the forces reduced to a point mass, where no row is wrong, its ratio stays under 1.2 and nothing is named. The cost is one more call of `transitionMatrices`, only on a misfit.

## What is left

- The Launch page's items of the test wait for the pull request that is changing those files.
- A table whose dates are all shifted alike (a year, say) is not refused: the element set cannot be told from the table as the one that is off. It can run to the time limit of 180 s, and the panel says after 30 s to check the dates.
- Dates and units in OE-7's and OE-8's results stay as ISO dates and Latin units.

## Checks

- Unit tests added: `tests/satellite-catalogue.test.ts` (6), `tests/online-reason.test.ts`, `tests/oe7-panel.test.ts`, `tests/oe8-review.test.ts` (7) and `tests/result-slot.test.ts`. No existing assertion changed.
- Journeys extended: `oe7-uncertainty`, `oe8-determine` and `oe9-history`.
- D-64: the hash moves by the tools worker's imports. No file of `src/physics` or `src/data` changed. One heavy file, `tests/heavy/screening-filter.test.ts`, reaches a module changed here, `src/provider/data-provider.ts`, for the packaged data: HEAVY. No dispatch of the heavy workflow was used.
