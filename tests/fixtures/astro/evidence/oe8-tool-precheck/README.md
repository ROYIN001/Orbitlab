# OE-8 Task 4 pre-check (2026-12-18)

Made by the session on `claude/project-thread-ogqyf6` for [S20-3B-OE8](../../../../../docs/development/plan/S20-3B-OE8.md) §9, before any code of the task was written for main. The job measured is the prototype's (`src/orbit/oe-determine.ts` on this session's local branch `oe8-proto`, `49278a3` on main `edf0837`, never pushed); its source is not kept here, so that the reference author's seat stays clean of it.

- `probe.test.ts.txt`: the probe (a vitest file run from the prototype's tree, then deleted). P1 the inversion of the app's refraction by fixed-point iterates; P2 apparent elevations written and removed, against geometric ones and against the same table read as geometric; P3 the element set as the source on five orbits (station, sun-synchronous, navigation, MOLNIYA 2-14 and ITALSAT 2 of `tests/fixtures/sgp4/SGP4-VER.TLE`), with 1σ 100 m and then 1 km; P4 the longest spans the panel allows; P5 one pass of one site, by kind; P6 the example's residuals over ten seeds.
- `precheck.txt`: what it wrote. The first run is with 8 iterates and 1σ 100 m; the second ("--- second run ---") with 10 iterates, 1σ 1 km on the five orbits, and P6.
- `reference/`: the reference author's Orekit 13.1.9 refraction figures (asked 2026-12-18 05:58Z, delivered 06:01Z; `refraction.py` made `refraction.json`, `README.md` reads them). No app code was run there.

Times are of this session's 4-core container in Node; the prototype in Chromium (headless, the same machine) took 2.2 to 4.5 s for 6 h of the element set and 10.6 to 13 s for a day's example of angles and range.
