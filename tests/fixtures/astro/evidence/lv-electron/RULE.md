# Electron flights: selection rule

Written 28 Dec 2026 about 21:55Z, before any height, speed or event time was read from a recording.

## What had been seen before the rule
- Rocket Lab's Electron Payload User Guide 7.0, p. 15 (example profile): stage separation L+155 s at ~78 km, second-stage ignition L+162 s at ~82 km, fairing L+184 s at ~126 km, cut-off L+535 s.
- Press reports: F10 (about 8,300 km/h and 74 km near the first cut-off), F13 (13,700 km/h at T+341 s, 194.8 km at the top), F16 (~80 km at separation).
- A public spreadsheet of F20's overlay (Thomas Countz, 2021): a few rows near T+198 s.

These four flights and the guide can shape the method. They are never a check.

## Rule
1. **Source of the ascent.** The speed and the altitude that Rocket Lab's own webcast shows on the screen, read from a recording that opens without an account. YouTube asked for a sign-in to prove a person, so it was not used. The recordings are on Dailymotion (Space.com, SpaceVids, Nasa Space, ComputerHoy, Business Insider) and archive.org (NASA TV, SciNews and private recordings). They are listed in `split.json`, field `src`.
2. **Candidates.** Every flight with such a recording found on 28 Dec 2026: 34 with F20. HASTE flights are left out: suborbital, another vehicle.
3. **Main set (25).** F14 and later (the version with 300 kg to low orbit), payload mass known, nothing of it seen before.
4. **Split.** The 25 are sorted by the sha256 of `name`. The 1st, 3rd, 5th and so on are development (13), the others are closed (12).
5. **Apart.** F2, F3 and F4 (the first version), F20 (seen), F26, F70 and F80 (mass unknown), F46 and F54 (classified). They may shape the method and are not graded.
6. **Points.** One every 10 s of the webcast's clock from T+10 s, from the overlay alone, at the first frame that shows that second. Speed in km/h and altitude in km, as shown.
7. **Graded points.** Above 1 km, up to the second stage's cut-off. A point is dropped where either figure stood still for 10 s while the clock ran, where the two figures cannot be read, or where the picture shows the falling first stage's own figures.
8. **Events.** First cut-off, separation, second-stage ignition, fairing, battery jettison and second cut-off are read from the overlay's figures (a break in the speed) or from the webcast's own event marks. Each says which.
9. **Closed half.** It is read by the same program as the open half. Its figures go to `held-out.json`, whose sha256 is posted, and are not printed, plotted or compared with anything until one opening, after the method is frozen. A reader who checks the closed half's readings reports only how many agree.
10. **Mission.** Mass, orbit and site come from Rocket Lab's press kits and releases where they give them, else from Wikipedia's list (28 Dec 2026).

## Amendment 1, 28 Dec 2026 about 22:15Z (F35, a development flight, and two frames of F42, another, had been looked at)
11. **Points.** A still every 10 s of the clock to T+200 s, every 20 s after it, every 2 s around the two cut-offs, for the browser recordings. The archive.org recordings are read the same way where the flight is shown.
12. **Propellant left.** The webcast shows a panel, "Stage 2", with the share of kerosene and of oxygen still in the tanks. It is read wherever it shows. The same goes for a first-stage panel.
13. **Clock.** The time of a point is the player's time less an offset found from one tick of the overlay's clock, so it is good to about 0.3 s.

## Amendment 2, 28 Dec 2026 about 22:45Z (before the closed half was opened; the method is not frozen yet)
Known of the closed half when this was written: its missions (mass, target, the second stage's orbit in GCAT), and from the readers' reports the number of points per flight (F56 none, F60 three). No height, speed or event time.

14. **What flies.** The app's designed ascent, point mass, for each flight's own mass, site and target (`closed-missions.json`): the press kit's altitude and inclination; GCAT's inclination of the second stage where the kit prints whole degrees or none (F37: the kick stage's, as on F36, which flew the same mission); for F76, whose target was not published, the satellite's own orbit, 470 km. All model flights are flown, and their files' sha256 posted, before the opening.
15. **Graded rows.** Every 10 s of the overlay's clock from T+20 s to the flight's second cut-off (its last reading where none was read), the reading nearest to it within 4.5 s, above 1 km. The model keeps its own values after its own insertion. A flight with fewer than five such rows is reported and not graded.
16. **Measure.** Per flight, the mean relative difference in height and, apart, in speed. Each flight has one vote.
17. **Bounds** (those of S20-LV §6, carried over):
    - E1 height: the mean over the graded flights is at most 10 %.
    - E2 speed: the mean is at most 10 %.
    - E3 nearer than the app of main `1fdf802` on at least 7 of 10 graded flights, in height and in speed.
    - E4 no flight more than 5 percentage points farther than that app in height.
    - E5 every flight reaches its orbit (`evt.targetOrbit`).
    - E6 (new) first and second cut-off within 10 % of the flight's own time wherever the overlay shows it.
    - E7 class B only if every graded row of every graded flight is within 5 % in height and speed.
18. **Six-DOF** is reported beside it and must meet E1 and E5.
19. **Named beforehand.** F37 flew the mission of F36 (11 kg to 550 km, 32.7 deg), a development flight. Both need the kick stage to turn the plane, which leaves it nothing for the climb, so the second stage goes straight to 550 km; the method finds that by itself. F37 stays in the grade although its mission is known. F73, F91, F93 and F94 are close to the missions of F42, F61 and F69 (100 kg to about 575 km, 42 deg) and stay in too.
20. If a bound fails, the result goes to the owner as it is. No bound is moved, and the half is spent.
21. **Second reading** (done 22:52Z, before the opening): a blind sample of seven stills a flight by the sha256 of the still's name, 200 stills in all, read again by three readers who had not seen the first figures. 193 the same to the last digit; two within 10 km/h; one apart (F61, T+378 s), where the first reading proved right; one height under a logo not readable; three heights of F37 differ in the tenths of a km, also under the logo. The first readings were left as they were.

## Frozen, 28 Dec 2026 22:58Z, before the opening
- Method: commit f365254e66823eb798410a1045848cdcbb982756 on branch claude/project-thread-8vyc85 (src/physics tree cff76afe, src/data tree b06b2d29). Baseline: main 1fdf8023.
- Closed file (held-out.json, built from the readers' files): sha256 802e962a4bfa3d8e32422f7087f5d614213019c18288938359a432acc46d0389.
- Model flights of the 12 closed missions, flown before the opening (exam/): sha256 of the baseline's files joined in name order 07730277..., of the method's af2f227b...
- Scorer: exam/score_exam.py, sha256 2317e812...; it gives F33, F40, F47 and F69 of the development half what the development scorer gave.
- Development half with the frozen method: 5.8 % in height and 6.6 % in speed over 12 flights (F58 has one point), against 33.4 % and 69.9 % for the baseline.

## Opened once, 28 Dec 2026 22:58Z. The half is spent.
Eight flights graded (F34, F37, F63, F78, F81, F91, F93, F94); F60, F73 and F76 have three or four rows and F56 none, so they are reported and not graded.

| Bound | Result | |
|---|---|---|
| E1 height, mean at most 10 % | 8.37 % (baseline 43.84 %) | holds |
| E2 speed, mean at most 10 % | 10.92 % (baseline 83.31 %) | **fails** |
| E3 nearer than the baseline on 7 of 10 | 8 of 8 in height, 8 of 8 in speed | holds |
| E4 no flight more than 5 points farther in height | the least gain is 24.7 points | holds |
| E5 every flight reaches its orbit | 12 of 12 | holds |
| E6 cut-offs within 10 % | 9 first and 4 second cut-offs, the farthest 8.1 % (F78) [first written as 10 and 4; the closed file holds 9 and 4, corrected 28 Dec 2026] | holds |
| E7 class B: every row within 5 % | no | stays C |

E2 fails on F78 (64 kg from Wallops, seven rows, 31.9 %); the other seven average 7.9 %. No bound is moved and F78 stays in.

## Added after the opening, 28 Dec 2026
- **The baseline of the development half.** The 33.4 % and 69.9 % in the frozen note above are the older app on its own guidance. The closed half's baseline is that app's designed ascent, and on the same footing the development half gives 32.2 % and 70.4 %.
- **Six-DOF (rule 18), the frozen method.** Closed half: 8.67 % in height, 10.43 % in speed, so E1 holds. It reaches the orbit on 11 of 12 flights, so **E5 fails in six-DOF**: F34 (224 kg to 600 km from Wallops) ends at 198 x 362 km. Its second stage ran dry a little short, the kick stage finished the climb and had too little left to raise the perigee. Development half: 6.10 % and 6.42 %, 12 of 12 in orbit.
- **Mended after the opening, so no evidence.** A six-DOF ascent whose last stage cannot pay the burns it still owes now gives way to one that leaves less in the first stage (`asRigid`). F34 then ends at 600 x 610 km. The point-mass figures do not depend on it.
- **What ships (28 and 29 Dec 2026), so no evidence.** An independent review of the pull request found faults in the plans of the burn ahead, the engine-out case, the Monte Carlo and the throttle on the pad (`docs/VALIDATION.md` §10). They were mended without touching a bound, a throttle level or the remainder. The merged version scores 8.55 % in height and 10.49 % in speed on the closed half (six-DOF 8.25 and 10.18 %) and 5.96 and 6.28 % on the development half (5.83 and 6.06 %), with 24 of 24 flights in orbit in both models. The first cut-off is 0.8 s later than in the frozen method.
- **Corrected 30 Dec 2026.** Nothing of this was merged: the owner sent it back on 29 Dec 2026. `rows.csv` holds a later state of that branch than the last figures above, and gives 8.35 and 11.02 % on the closed half (six-DOF 8.19 and 10.69 %), 6.01 and 6.53 % on the development half (5.86 and 6.29 %). The second set, `RULE-2.md`, replaces it.
