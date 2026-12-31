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
