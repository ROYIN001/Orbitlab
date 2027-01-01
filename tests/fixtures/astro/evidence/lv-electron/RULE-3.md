# Electron flights, the reserve: rule of a third exam

Written 31 Dec 2026 about 01:00Z and again at 01:35Z, after a reviewer had tried it on flights already opened. No height, speed or event time of these ten flights had been read from a recording at either time. No bound of the first two exams is moved.

## Why a third exam, and what it can show
Royin, 31 Dec 2026 00:02Z, asked whether the version of the second exam should be run in full and merged: "แก้ต่อก่อน" (mend more first), knowing that it would use up the reserve. One thing was mended that such flights can try: the height at which the second stage's burn ends. It was 190 km for every mission. Now it is 285 km on the way to circles of 700 km and more, 250 km to circles of 510 km and more in planes of 39.5 to 42.5 degrees, and 190 km for the rest. This was read from the 50 flights of the first two sets. No reason for it is known, and Rocket Lab prints none.

- Only F64 and F99 go to an orbit for which the height was changed. Eight of the ten fly, up to the second cut-off, what the version of the second exam flew. On them this is a second try of that method, and the only bound that tries the change is E8's second half.
- F64 and F99 fly the mission of F42, F66, F69, F74, F79, F92, F93 and F100 (100 kg to 575 km at 42 degrees), from which the 250 km were read, with F91 (552 km) and F33. They try whether it holds on two more flights of a known kind, not whether it holds elsewhere. F33, the only one from Wallops (90 kg, 550 km, 40.5 degrees), ended the burn at 331 km and is the rule's worst case.
- The 285 km, read from two flights, are not tried at all: none of the ten goes to 700 km or more.
- Four more repeat a mission that shaped the method: F45 (F30's, to 2 km), F49 (F48's), F50 (F53's, F59's and F62's, 8 to 15 km lower) and F65 (F60's). F52's satellite is as heavy as F40's in the same plane, 25 km lower. New are F17 and F87.

## What had been seen of the ten before this rule
- Press reports of F16 before the first rule: its stages part at about 80 km (RULE.md). RULE.md says that it is never a check.
- The press kits of those up to F77, with their planned times. F50's, "No Time Toulouse", is in the app's tests and in the reasoning for the engine's thrust (`tests/validation/reference-data.ts`, `src/design/part-sources.json`), so neither of its cut-offs is blind. The kits' first cut-offs of the heavy flights helped to suggest a throttle by payload, so those of F17 and F52 are blind only in part.
- Masses and orbits (`missions-3.json`), and GCAT's inclination of the second stages. GCAT's perigee and apogee of them, which tell where the burn ended, were not looked at.

## Rule
1. **Flights.** The ten of the reserve: F16, F17, F45, F49, F50, F52, F64, F65, F87 and F99.
2. **F16 is reported apart** and counts in no bound: it was seen, and its mass is a guess from the size of its satellites. Nine are graded. One with fewer than five rows counts in E5, E6 and E8 only.
3. **Source.** Speed, height and clock on Rocket Lab's own webcast. F16 from archive.org. The other nine from bilibili.com in a browser on the owner's computer, as any visitor sees them. No program reads that site (RULE-2.md, point 38), and where it asks for a sign-in or a check the reading stops.
4. **Clock.** A row's time is the player's time less an offset. The offset is the player's time at which the overlay's clock changes to a second, less that second, found once early and once late in the flight; the two differ by 0.3 s at most, or the part between is read with an offset of its own. Beside each row stands the second its clock shows, and the scorer refuses a row whose time does not lie in it (0.35 s allowed). No field that shifts a time is left in the file.
5. **Rows, measure.** Read every 10 s of the clock to T+200 s, every 20 s after it, every 2 s around the cut-offs. Graded are the rows of RULE.md, points 7 and 15; compared as in its point 16. The model's second cut-off is that of RULE-2.md, point 20.
6. **What flies.** As RULE-2.md, point 16, for the missions of `missions-3.json`. F45, F64 and F16 have doubtful masses. None is changed after the freeze.
7. **Bounds.** E1 to E4, E6 and E7 are those of the first exam. E5 also asks what its text always meant and no scorer checked.

| | bound |
| --- | --- |
| E1 | height: the mean over the graded flights at most 10 % |
| E2 | speed: the same, at most 10 % |
| E3 | nearer than the app of main 1fdf8023 on at least 70 % of them, rounded up (7 of 9), in height and in speed each |
| E4 | no flight more than 5 points farther than it in height |
| E5 | every flight in its orbit, the second stage alone as far as the insertion |
| E6 | both cut-offs within 10 % of the flight's own time, wherever the overlay shows them |
| E7 | class B only if every row is within 5 % |
| E8, new | the height at the second cut-off: the mean over the flights that show it at most 8 % off, and F64 and F99 each nearer than with the 190 km of the second exam's version (c881b6cc) |

8. **E8.** The flight's height is the reading nearest its second cut-off, within 3 s of it; the model's is its height at its own second cut-off, over the ground, as the overlay counts. If F64 or F99 does not show it, E8 is not decided, and the exam does not hold. The mean alone says little: with 190 km for all it would be about 7 or 8 %.
9. **Six-DOF** beside it must meet E1, E2, E5 and E8, whole.
10. **Closed.** The method is a commit. Its flights of the ten missions in both models, those of the two older versions, `missions-3.json`, `score2.py` and `score3.py` are fixed, and their sha256 written here, before a reading is joined. The readers do not shape the method and report no figure. Seven stills a flight are read again by another reader. The joined file's sha256 is written here before the opening.
11. **When it may be opened.** Once, with at least seven graded flights of five rows or more, F64 and F99 among them. With fewer the file stays shut and the rest is read later.
12. **A scorer that stops** prints no figure. Then only the function that reads files may be changed, and both versions are published.
13. If a bound fails, the result goes to Royin as it is. No bound is moved.
14. Beside the result, the means without the six repeated missions (F45, F49, F50, F64, F65 and F99) are reported.

## The freeze, 31 Dec 2026, 10:10Z (before any of the ten was read)
15. **The frozen commit is 02621817** (`026218172b212b839437fd5af0650271efca4265`), all checks of its CI run 52938342241 green. What it holds beyond the version this rule was written beside: flights straight to 550 km pass 71 km at T+140 s, as F36 and F37 did (none of the ten goes that way); a line of the ascent's plan that dives through the air is passed over; the burn that ends an insertion fallen short below 200 km is made at once; and the search asks the ascent it returns. The last three were asked for by readers of the branch, on dispersed flights and near the payload limit, and move no figure of the 50 flights already read up to the second cut-off. The ten missions themselves fly the same to the last digit, up to the second cut-off in the point mass, as with that earlier version. If `src` changes after this for another reason, the ten missions are flown again and the report says whether a figure up to the second cut-off moves.
16. **Flown before the opening**, in both models: all ten on their targets, the second stage alone as far as the insertion. So E5 was known to hold when this was written; it is kept as a bound because the readings do not touch it.
17. **On the 43 flights already read that show it** the height at the second cut-off is off by 4.0 % in the mean, and by 9.8 % with 190 km for all. E8 asks 8 %.
18. **sha256.** `score3.py` was tried on readings made up from the model's own flights: it reads every file below, and prints every bound.

| file | sha256 |
| --- | --- |
| flyexam.ts (that of the second exam) | bb855d0aed36a669c28e377b82f54697ca9efbdd56266a897fc9f79c01eec91d |
| new-pm.json, 02621817, point mass | 756688104f4e7b89f21b56d8ba3f13863f173e97e899be6ecfb9fdb0c6bab43f |
| new-6d.json, 02621817, six-DOF | 9278a777676960785dfe95038a781da4f6977ea9d9dad2eb8046ad0dd714f301 |
| base-pm.json, main 1fdf8023, point mass | e57ff9fe76445a0bf7e19f3b49643bb976b945b748c5387a9b59af31193d14c6 |
| base-6d.json, main 1fdf8023, six-DOF, for the report | 57c8e6c947cfb4655f802bd3a74c2936ba4c023387f69b7104041323f17d42d9 |
| old-pm.json, c881b6cc, F64 and F99, point mass | bad96e0bf53b7956e69e73f41ed2dbbd65b842452839042248fdb98b2162fc86 |
| missions-3.json | ca8e4c7aafee8f849bed6dc6117b9a9f33519167a7b8c9e345c1b6e5f76cd0d6 |
| score2.py | d749011e93c05fe2b0835b9cb0e979df05efd0b8c0e7d697d9c441822e0f2e06 |
| score3.py | fe018857025823b1fc67c6891e4722820806c09f636854af6e5703cf05a0ac97 |

19. **Still to come before the opening**: the readings, the second reading of seven stills a flight, and the sha256 of the joined file, written here.

## The method on a newer main, 1 January 2027 (nothing opened)
20. **Main a9fd3989 was taken in** (#381, Falcon 9, and #383). `src` changed by it, so the ten missions were flown again, as point 15 asks. Both files come out byte for byte as the frozen ones, with the same sha256: `new-pm.json` 756688104f4e… and `new-6d.json` 9278a7776769…. The exam goes on with the files of point 18.
21. **The kick stage's attitude thrusters were moved** to the stage's rim, and the controller counts them by the pair (S20-LV §25, "The kick stage's gas"). `src` changed by it, so the ten were flown again. The point mass has no thrusters: `new-pm.json` comes out byte for byte, 756688104f4e…. In six-DOF, which must meet E1, E2, E5 and E8 (point 9), all ten are the same to the last digit from the lift-off to the kick stage's separation, the second cut-off among them, so E1, E2 and E8 do not move; they end on the same orbits to the kilometre, so E5 holds; the kick stage's burns start and end up to 1.1 s earlier or later. That file's sha256 is therefore another one. The exam goes on with the frozen files of point 18, which hold every figure it grades.

## The readings, 31 December 2026 and 1 January 2027 (written and pushed before the opening)
22. **How they were read.** In a browser on the owner's computer, signed in to nothing. A few lines of script in the page moved the player to a wanted second and laid the clock, the speed and the height of up to twelve stills beside each other, enlarged; every digit was read from such a sheet by eye, at the clock's second plus about 0.4 s. bilibili gives 640 x 360 without an account. F16's stills were taken from archive.org, which offers its files to programs. Each flight had a reader of its own, who did not see the others' files and reported counts only. The one who shapes the method has seen counts only.
23. **What is read.** F16 59 rows, F17 60, F45 63, F49 62, F52 54, F64 60, F65 60, F87 60, F99 54, each with both cut-offs, and F50 2 rows with none. In every file the times rise, every row lies in the second its clock shows, and the offset early and late differs by 0.1 s at most (F16: 0.4 s, in parts of their own). Of the stills drawn by lot another reader read 62 again, and five more of F17 round a row that stands out from its neighbours: 67 of 67 are the same to the last digit.
24. **Departures from points 3 and 11, decided before the opening and without a figure known.**
   - **F99 was read from Rocket Lab's own broadcast on X** (`x.com/i/broadcasts/2onApoMWPzRvjm`, 1920 x 1080, which plays without an account), and not from bilibili. The upload there is a re-stream with its maker's own clock laid over Rocket Lab's and over the foot of the height. It had been read first, and is not used. Beside each other the two agree: the maker's clock is 0.1 s off, and of 12 rows compared before T+135 s all are within 30 km/h and 0.5 km. The cut-offs differ by 0.0 and 0.3 s.
   - **F50 is not graded.** Two rows were read on 31 December before the connection to the computer was lost. On 1 January bilibili answered the first page with a refusal of its security control ("automatic verification failed"). For F87 the reading stopped there. F50's page then opened by itself and its reader went on for two minutes; that broke point 3, so the reader was stopped and the 34 rows are not used. No other recording of it that plays without an account was found. So eight flights are graded, F64 and F99 among them, where point 11 asks for seven.
   - **F87's cut-offs** rest on stills 2 s apart, not 0.5 s, and the rows at 142 and 528 s are missing, because of the same refusal.
25. **sha256 of the joined file: `913e32046274e4305491e0f316cc4bb69cae9dbd36e246161cc682faa6eaff07`.** It holds the rows and the cut-offs of the ten flights and nothing else. It is opened once, with the files of point 18, after this text is on GitHub.
