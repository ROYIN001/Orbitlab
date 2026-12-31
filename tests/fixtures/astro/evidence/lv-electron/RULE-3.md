# Electron flights, the reserve: rule of a third exam

Written 31 Dec 2026 about 01:00Z, before any height, speed or event time of these ten flights was read from a recording. It follows RULE.md and RULE-2.md and changes none of their bounds.

## Why a third exam
Royin, 31 Dec 2026 00:02Z, asked whether the version of the second exam should be run in full and merged: "แก้ต่อก่อน" (mend more first), knowing that it would use up the reserve. What was mended and needs flights that had no part in it: the height at which the second stage's burn ends. It was 190 km for every mission. Now it is 285 km on the way to circles of 700 km and more, 250 km to circles of 510 km and more in planes of 39.5 to 42.5 degrees, and 190 km for the rest. This was read from the 50 flights of the first two sets; no reason for it is known, and Rocket Lab prints none.

## What had been seen of the ten before this rule
- The press kits of those up to F77, with their planned times (as RULE-2.md, point 35, says of the second set). F16's says that the stages part at about 80 km. The app does not use them.
- Masses and orbits (`missions-3.json`), and GCAT's inclination of each second stage. GCAT's perigee and apogee of the second stages, which tell where the burn ended, were not looked at.
- That F64 and F99 fly the mission of F42, F61, F66, F69, F74, F79, F91 to F93 and F100 (100 kg to 550 to 583 km at 42 degrees), from which the 250 km were read. They try whether the rule holds on two more flights of a known kind, not whether it holds elsewhere. Of the other eight, none goes to 700 km or more: the 285 km, read from two flights, are not examined at all.

## Rule
1. **Flights.** The ten of the reserve: F16, F17, F45, F49, F50, F52, F64, F65, F87 and F99. All are graded; one with fewer than five rows counts in E5, E6 and E8 only.
2. **Source.** Speed, height and clock on Rocket Lab's own webcast. F16 from archive.org. The other nine from bilibili.com in a browser on the owner's computer, as any visitor sees them. No program reads that site (RULE-2.md, point 38), and if it asks for a sign-in or a check the reading stops there.
3. **Points, clock, rows, measure, what flies.** As RULE-2.md, points 5, 10, 16 and 20. Rows at the times of RULE.md, rules 11 and 15. The clock is read on every still.
4. **Bounds.** E1 to E7 as before, on ten flights:

| | bound |
| --- | --- |
| E1 | height: the mean over the graded flights at most 10 % |
| E2 | speed: the same, at most 10 % |
| E3 | nearer than the app of main 1fdf8023 on at least 7 of 10, in height and in speed each |
| E4 | no flight more than 5 points farther than it in height |
| E5 | every flight in its orbit, the second stage alone as far as the insertion |
| E6 | both cut-offs within 10 % of the flight's own time, wherever the overlay shows them |
| E7 | class B only if every row is within 5 % |
| E8, new | the height at the second cut-off: the mean over the flights that show it at most 8 % off, and F64 and F99 each nearer than with the 190 km of the second exam's version (c881b6cc) |

5. The height of E8 is the reading nearest the second cut-off, within 3 s of it; the model's is its height at its own second cut-off, over the ground, as the overlay counts. Of the 40 flights that show both, the method of 31 Dec is off by the mean that the amendment below gives, before the opening.
6. **Six-DOF** beside it must meet E1, E2, E5 and E8.
7. **Closed.** The method is a commit, its flights of the ten missions are flown in both models and their sha256 written here before a reading is joined. The readers do not shape the method. Seven stills a flight are read again by another reader. One opening. If a bound fails the result goes to Royin as it is, and no bound is moved.
