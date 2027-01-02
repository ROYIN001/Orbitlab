# Electron, flights never read before: rule of a fourth exam

Written 2 Jan 2027, finished 07:13Z. No height, speed or event time of these flights, planned or flown, had been seen by the one who shapes the method. No bound of the three exams before it is moved.

## Why a fourth exam, and what it can show
Royin, 2 Jan 2027 02:51Z, asked after the third exam whether the big tests should run and the branch be merged: "แก้ต่อก่อน" (mend more first). One of the faults named on that card was the thrust of the first stage, which differs from flight to flight. The mend (S20-LV §25, "The fourth round") changed what the first exams tried:

- which throttle programme a mission gets goes by what its ascent has to spare (`ascentSpare`), and so does its path; it went by the payload;
- the engine's thrust is 24.91 kN in vacuum, and the flights leave the pad on 90 % of it;
- the second stage's thrust falls in six steps; the kick stage's specific impulse is 303 s and not 320;
- the nose stays 2.5 degrees above the airflow once the air is thin;
- the ascent turns by up to 3.6 degrees into a plane nearer the equator than the pad.

All of it was read from the 58 flights of the first three sets, so nothing of it has been tried. RULE-3.md, point 32, said that a further change needs flights of its own. The reserve is spent; these were left out of the earlier lists, each for a reason that stands below.

- F56, F54 and F90 flew after December 2023, when every flight read burns the same propellant. They are the ones that can try the new rule.
- F19, F21, F27 and F41 flew between March 2021 and September 2023, on programmes of less thrust that the model does not have. **Expected before the reading:** they come out no nearer than with the version of the third exam, in the mean: on the 18 flights read up to August 2023 the new method is off by 5.9 % in speed and 4.7 in height, the older by 5.4 and 4.4.
- F27 is the heaviest payload yet, and the only one of these to try the programme for a flight with little to spare. F21 tries the turn into a plane below the pad's latitude, though the overlay does not show the plane.

## What had been seen of them before this rule
- Their masses and target orbits (`missions-4.json`), and GCAT's inclinations of their second stages. Of F27 also GCAT's perigee and apogee, 154 and 171 km, which a helper printed when it looked for the parking orbit; they are those of the target. Of the others the perigee and apogee were filtered out unseen.
- F54 and F56 stood in the first round's list (`split.json`). No figure could be read from the recordings found then.
- Press kits of F19, F21, F27, F41 and F56 were fetched by helpers that looked for the orbits and for what Rocket Lab plans in general. Their planned times lie in files that the one who shapes the method did not open, and no table of planned cut-offs that was used holds them.

## Rule
1. **Flights.** Every Electron flight to orbit since F14, the first of today's version, that is in no earlier set and has a recording that plays without an account, but for the exceptions named here: F19, F21, F27, F41, F54, F56 and F90. Left out, unread and kept: F28 and F29 (the US reconnaissance office's; neither mass nor orbit is published), F20 (lost, and some of its figures were seen in 2026), and F104 (on X only, which refuses a browser without a window; the computer that could show it is off). F95, F102 and F105 had no webcast. The other numbers up to 105 are HASTE's, a suborbital rocket.
2. **Two groups.** *Known* are F21, F27, F41 and F56: what they carried is published, or so light that it does not matter. *Guessed* are F19, F54 and F90: the mass is GCAT's, with a question mark, and F90's target was not published. All seven are graded; each mean is given for the seven and for the known four.
3. **F41 is graded on its first stage**: it was lost as the second lit. Rows after its first cut-off are not used. F19's recording ends before the second cut-off. F27 is graded as far as its second cut-off: Lunar Photon took the kick stage's place, and its burns are not the app's.
4. **Source.** Speed, height and clock on Rocket Lab's own webcast, from the cuts that Space.com shows on its public pages (its video host, cdn.jwplayer.com; no account, no check). They are played in a browser without a window, and every digit is read by eye from enlarged stills. Nothing of a recording is kept.
5. **Clock.** As RULE-3.md, point 4: a row's time is the player's time less an offset found from the tick of the overlay's clock, once early and once late; beside each row stands the second its clock shows, and the scorer refuses a row whose time does not lie in it (0.35 s allowed). Where a cut jumps, each part has its own offset.
6. **Rows, measure.** As RULE-3.md, point 5. Rows of F41 after its first cut-off are dropped before they are chosen.
7. **What flies.** The app's designed ascent for each mission of `missions-4.json`, by `flyexam.ts` (RULE-3.md, point 18), in the point mass and in six-DOF. None of the missions is changed after this rule is on GitHub.
8. **Bounds.**

| | bound |
| --- | --- |
| E1 | height: the mean over the graded flights at most 10 %, for the seven and for the known four |
| E2 | speed: the same, at most 10 % each |
| E3 | nearer than the app of main 1fdf8023 on at least 70 % of them, rounded up (5 of 7), in height and in speed each |
| E4 | no flight more than 5 points farther than it in height |
| E5 | every model flight in its orbit, the second stage alone as far as the insertion |
| E6 | both cut-offs within 10 % of the flight's own time, wherever the overlay shows them |
| E7 | class B only if every row is within 5 % |
| E8 | the height at the second cut-off: the mean over the flights that show it at most 8 % off |

9. **Beside the version of the third exam** (02621817), which flies the same missions: reported flight by flight, and no bound. What is said of it is fixed now. *The new rule holds on flights it was not read from* only if the mean speed of F54, F56 and F90 is nearer than that version's; else the documents say that it does not.
10. **Six-DOF** beside it must meet E1, E2, E5 and E8, whole.
11. **Closed.** The method is a commit. Its flights of the seven missions in both models, those of the two older versions, `missions-4.json`, `score2.py`, `score3.py` and `score4.py` are fixed, and their sha256 written here, before a reading is joined. The readings may be made before that: the readers do not shape the method and report no figure, and the one who shapes it does not open their files. Seven stills a flight, drawn by lot, are read again by another reader. The joined file's sha256 is written here before the opening.
12. **When it may be opened.** Once, with at least five graded flights of five rows or more, F56 and F27 among them, and one of F54 and F90. With fewer the file stays shut.
13. **A scorer that stops** prints no figure. Then only the function that reads files may be changed, and both versions are published.
14. If a bound fails, the result goes to Royin as it is. No bound is moved.
