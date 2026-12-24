## CHANGELOG

- Launch (the test of the published site, 2026-12-23): **Next window** moves on to the next window; on a Sun-synchronous orbit it used to stay in the one the launch was in. The windows listed for such an orbit are one a day, each on its plane: every second row was the plane of the day before, 0.9° off and 3.6 minutes early. A Sun-synchronous target too high for one to exist, above about 5,980 km for a circular orbit, is said to be so, where it was planned at an inclination of 180°. In Russian, "from this version of Orbitlab" no longer has a plural verb for one satellite's elements.
- Budgets: other chunks 2484 → 2485 kB, th 772 → 773, precache code 11480 → 11481 with the total precache 12739 → 12740. The ceilings are lifted ("Decided 2026-12-16, night").

## PROGRESS

| Launch windows and Sun-synchronous targets, the last items of the live test | In review (PR #360) | On main, a press on Next window at a window of the `sso` preset found the same window again, and the second of the three windows listed missed the plane by 0.892° at every site; now each press moves on a day, and every window at every site is within 0.01° of its plane. No file of `src/physics` or `src/data` changed: the panel asks `launchWindows` (`src/physics/mission.ts`) for one window at a time, well clear of any other. The D-64 hash moves by the English strings and by `src/config/verdict-core.ts`, which the ratings worker reads; no heavy or fleet case reads the verdict, and none was dispatched. No existing assertion changed. | [3B-OE-live-test.md](reports/3B-OE-live-test.md) |
