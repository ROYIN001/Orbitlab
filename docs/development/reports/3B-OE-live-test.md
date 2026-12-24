# 3B · The tools of OE-7, OE-8 and OE-9 and the lifetime dialog, tested on the published site

2026-12-23, on the site as published from main `ad28b16`, in Thai, English and Russian, at 1366, 768, 390 and 320 px, against independent figures (Python's `sgp4`, `skyfield` and `scipy`, and hand-made tables). The figures of the tools agreed with them. What did not hold up was how the tools behave with slow data, wrong data and an object about to fall. The owner's word for the fixes: "แก้ตามที่คุณเห็นสมควรเลยครับ" (fix them as you see fit, 2026-12-23T23:11:38Z).

## What was found, and what it does now

| Where | Found | Now |
|---|---|---|
| Online mode | One limit of 8 s covered all eight questions put to CelesTrak. At about a second an answer the catalogue never came, and the reason was in English in the Thai and Russian pages | 8 s for each question and 30 s for all of them, for NOAA's four too. Of CelesTrak's lists what came is kept, and so is what a load of less than two hours ago brought; a host that lets a question time out is asked nothing more in that load. Two parts of the page that ask at once share one load. Going back to offline stops the Sky page's, unless Home's globe still waits for it. The reasons are translated |
| OE-8 | With one wrong row the answer was titled an orbit found | The title says not to use it, and names the row where one stands out |
| OE-7 | An object about to come down ran for up to minutes and ended in "try a shorter duration" | One flight first. The panel says when it falls and which span can be had, and starts from the drag nearest to the object's own |
| OE-8 | A Buddhist year in a table was put down to the element set. One row a month off ran until the time limit | Both are refused with the line's number and the reason: the year always, the date when it is more than 300 revolutions from every other, which a month is on a low orbit and a year on a geostationary one |
| OE-8, OE-9 | Closing the dialog, or writing an example, lost the table or the paste | It is kept while the page is open, the switch for elevations seen through the air with it, and an example can be switched back |
| Re-entry panel | A life from a history was dated by the set picked, not by the latest one it was fitted to | Dated by the latest |
| OE-7 | The warning that the cloud is too long for straight axes went away again at some samples | It stays from the first such sample on |
| OE-7, OE-8, OE-9 | Below 780 px, with a mouse, the first press on Run after typing did nothing: leaving the field hid the old result, and the page moved under the press | The old result goes while typing |
| Small | OE-8's chart had no name for a screen reader; the lifetime dialog lost the focus on each change; an end without an answer still showed figures; the steps showed the engine's English word | Each mended |

## How the wrong row is found

The largest residual is not the wrong row's: a wrong observation draws the fit to itself. What counts is how much of the sum of squares the fit would lose without the observation ([S20-3B-OE8](../plan/S20-3B-OE8.md) §9), and it has to stand out three ways before a row is named. A wrong name costs more than none, since it sends the person to a good row.

The limits were chosen on one lot of made-up tables and then tried on another. Each table is a low or a 12-hour orbit seen from one or two sites, 4 to 39 rows of angles, ranges and range rates. It has one or two wrong rows (a value off, two digits swapped, a time off by 10 s to an hour), or none wrong but the whole of it off: forces left out, sigmas too small, a site or a clock wrong, another object's element set to start from. Of those that end in a misfit (in the first lot, of more than six numbers):

| Lot | Rule | Tables | A wrong row named | A good row named | None named |
|---|---|---|---|---|---|
| the first | this one | 758 | 234 | 2 | 522 |
| the first | the largest residual, twice the next | 758 | 249 | 33 | 476 |
| the second | this one | 1056 | 268 | 1 | 787 |

In the second lot, 226 of the 423 tables with just one wrong row had it named. The three good rows named in the two lots are in tables without a wrong row: the sigmas were too small in one, the clock 5 s off in another and the site misplaced in the third. The cost is one more call of `transitionMatrices`, only on a misfit.

## The Launch page (a second pull request, 2026-12-24)

| Found | Now |
|---|---|
| **Next window**, pressed in a window of a Sun-synchronous orbit, found the same window again. The panel asked for the windows from a minute before the launch time, and `launchWindows` gives those a minute or more away: a window came back or was passed over by how its last decimals fell | The list and the button hold only later windows, and a press moves on a day (`src/config/launch-windows.ts`). A time typed to the minute is in the window of that minute |
| The second of the three windows listed for a Sun-synchronous orbit was on the plane of the day before, at every site: 0.89° off and 3.6 minutes early in mid-September, 1.10° and 4.4 minutes on the day of the test. It is inside the tolerance of 1.5°, so nothing said so; found while mending the first | Each window is asked for alone and looked for once more from ten minutes before the answer. At every site, in September and in December, the plane is met within 0.01° |
| Build's review, and the satellite designer's "Fly it", take the first window after the Launch section's time. With that time in a window, where Next window puts it, a Sun-synchronous flight got the plane of the day before; found by the review of this change | The same second look (`firstWindow`). From any other time the answer is `launchWindows`' own to the millisecond |
| A Sun-synchronous target above about 5,980 km (circular) was planned at an inclination of 180°, and the verdict spoke of the site's corridor or of the launch window | The verdict says first that there is no such orbit, and up to which height there is. The planned inclination itself is as before |
| For a design that high the satellite designer said that the inclination typed is flown instead, and handed Launch a Sun-synchronous target all the same; found by the review | It hands over the inclination typed, and no local time, as with the Sun-synchronous switch off |
| In Russian, "поставляются с этой версией Orbitlab" (plural) stood after a single satellite's elements | "из комплекта этой версии Orbitlab", for one and for many |

## What is left

- `launchWindows` in `src/physics/mission.ts` still gives a Sun-synchronous orbit the plane of the day before when it is asked in a window or up to about three and a half minutes after one, which is also how it steps to its own second and later ones. The pages above no longer take its word alone. One caller that a person reaches still does: the Electron flight of Watch, when it is opened in a window or up to about four and a half minutes after one (it drops the seconds of the time it is opened). The mend at the root is to settle which day's window is meant once and not at each of its three rounds; it changes a file of `src/physics`, so it belongs with the next change that runs the heavy and fleet suites.
- A table whose dates are all shifted alike (a year, say) is not refused: the element set cannot be told from the table as the one that is off. It can run to the time limit of 180 s, and the panel says after 30 s to check the dates.
- While real satellites cannot be loaded at all, not even the packaged ones, the reason stays in the browser's English: an existing assertion holds that sentence.
- The lifetime dialog's charts tell a screen reader their days as seconds, a text they share with the flight's charts.
- A row a month off on a 12-hour or a 24-hour orbit is still fitted, which took from 5 s to two minutes in Node. The answer is titled as not to be used; on a geostationary and a GPS orbit the row was named, on a Molniya orbit none was.
- Dates and units in OE-7's and OE-8's results stay as ISO dates and Latin units.

## Checks

- The Launch page: `tests/launch-live-test.test.ts` (21) for the windows, Build's launch time, the verdict and the designer's hand-over; the journey `stage2-preflight` for the panel's own list and button, with three presses on Next window, and the verdict at 320 px, in the three languages; the strings by the fixture of `tests/i18n-resolved-snapshot.test.ts`. No file of `src/physics` or `src/data` changed; the D-64 hash moves by the English strings and by `src/config/verdict-core.ts`, which no heavy or fleet case reads.
- Unit tests added: `tests/satellite-catalogue.test.ts` (8), `tests/fx3-catalogue-load.test.ts` (3), `tests/online-reason.test.ts`, `tests/oe7-panel.test.ts`, `tests/oe8-review.test.ts` (10) and `tests/result-slot.test.ts`. No existing assertion changed.
- Journeys extended: `oe7-uncertainty`, `oe8-determine` and `oe9-history`.
- D-64: the hash moves by the tools worker's imports. No file of `src/physics` or `src/data` changed. One heavy file, `tests/heavy/screening-filter.test.ts`, reaches a module changed here, `src/provider/data-provider.ts`, for the packaged data: 12 of 12 (267 s), run here on this change. No dispatch of the heavy workflow was used.
