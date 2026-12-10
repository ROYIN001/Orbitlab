# W-L: today's Launch seams against independent references (measurements 4a, 4b, 4f, 4j, 4k)

> **What this is.** Five of the thirteen measurements that W-L's draft plan asks for before it is final ([S20-WL](../plan/S20-WL.md) §4, items 4a, 4b, 4f, 4j and 4k), made on 2026-12-01 in a worktree of branch `claude/s20-wl-plan` at `b560f42f` (main `d61d9654`, W-O merged, plus the draft's documents; no source differs from main). It delivers no source code and decides nothing: it puts numbers beside the draft's questions 3, 4, 5 and 8. One seat made it, read-only on `src/` and on every existing test. An independent review on 2026-12-01 found the slips this revision corrects (the 0.45° case and the frame of the Orbit swap and the node tolerance in 4a, UT1 = UTC outside 2026, two figures of 4k, what 4j's full-throttle match shows, the parked tree's files, the evidence README); no measurement of this report was re-run for it, except the check of the parked tree named under "How it was measured". The scripts are in `tests/fixtures/astro/evidence/wl-refs/`, with their full output of this run in `tables.txt`. Each section separates **what was measured** from **what it suggests**; the second is the seat's reading, not a finding. Times are Node 22.23.5 and Python 3.13 on a machine shared with other agents (load about 5 on 4 cores during the runs).
>
> **One size margin for three reports.** This report weighs no build, but its options do (the nozzle law, loading the Earth-orientation table). They and the two sibling reports, [W-L-measure-flights](W-L-measure-flights.md) (the Launch seams) and [W-L-measure-orbit](W-L-measure-orbit.md) (the Orbit swap, `claude/pd-r41-s1`), draw on the same budget margins of main at `d61d9654`: `other chunks` 0.1 kB and `precache code` 0.6 kB, under 1 kB between them. Each report measured its own change alone; the combination was not built or measured.

## How it was measured

**Today's code, unchanged.** `wl-refs/build.mjs` bundles `wl-refs/entry.ts.txt` with the repository's rolldown into a folder outside the repository: re-exports of the app's own modules (`src/physics/orbital.ts`, `geodesy.ts`, `atmosphere.ts`, `vehicle.ts`, `gravity.ts`, `src/astro/base/*`, `src/astro/propagate/density.ts`, `src/orbit/applications.ts`, `src/orbit/kepler.ts`, the data, and `tests/fleet-harness.ts`'s `flyCase`). One change: every import of `src/physics/sim/forces.ts` is redirected to `wl-refs/forces-wrap.ts.txt`, which calls the real `pointMassAcceleration` and returns the same vector, and also stores each evaluation while a flag is on. **That the bundle flies the app's flights bit for bit was checked:** all 27 point-mass fleet cases of `tests/d01-fleet-fingerprint.test.ts`, flown through it with `flyCase`, give their pinned fingerprints (27 of 27 equal; `angle.json`, field `fingerprint` against `pinned`). `wl-refs/record.mjs` evaluates today's functions at the points below and writes JSON (about 6 s).

**References** (none of them the app's code): pyerfa 2.0.1.5 (`gd2gc`, `gc2gd`, `gmst82`, `gst00b`, `pmat06`, `pnm06a`, `ee06a`, `utcut1`); Skyfield 1.55 with JPL DE421 (the Sun, 1957 to 2049); mpmath 1.4.1 at 30 to 40 digits (the geodetic inverse; the nozzle law); SciPy 1.18.1's DOP853 (the re-integration); EGM2008 to degree 20 from `tests/fixtures/astro/gravity/EGM2008-to-20.gfc` with the recursion of `pf13_gravity_precheck.py` (the copy in `reintegrate_4b.py` gives the same acceleration as that script's function to 0.0 relative at a test point, and its degree-2 field equals the closed-form J2 to 1.8e-16). UT1 − UTC from `public/data/earth-orientation.json` (from 2019-01-01). The parked branch's nozzle code is `git show 5d942b45:<path>` of `claude/charming-archimedes-01p1h5-wip-rebaseline-snapshot`, written into a throwaway folder outside the worktree and bundled from there.

**Commands** (from `tests/fixtures/astro/evidence/wl-refs/`; `run_all.sh` does all of them):

    node build.mjs <out> <parked-tree>       # app.mjs and parked-nozzle.mjs in <out>, outside the repository
    node record.mjs <out>                    # about 6 s: pads, angle, sun, flight-*, geodesy, density, engines .json
    python -I refs_4a.py <out> <de421-folder>   # a few seconds
    python -I geodesy_4f.py <out>            # 3 s
    python -I density_4k.py <out>            # a second
    python -I nozzle_4j.py <out>             # 3 s
    python -I reintegrate_4b.py <out>        # about 5 minutes (EGM20 is most of it)

The Python environment was a virtual environment outside the repository with exactly those packages (`python3 -I` ignores the user site, so the requested `pip install --user` was not usable with it). The folder's row in `tests/fixtures/astro/evidence/README.md` was added with the flight measurements (`8c1cb97c`); each script's header says what it does and how to run it, and `run_all.sh` runs them in order.

The parked tree (`run_all.sh`'s fourth argument) held five files of `5d942b45` at their repository paths: `src/physics/nozzle.ts`, `src/data/nozzles.ts`, `src/physics/constants.ts`, `src/types.ts` and `src/physics/rigid/vehicle-data.ts`. The bundle needs only the first three (`nozzle.ts` imports `P0` from `constants.ts`; the imports of `types.ts` and `vehicle-data.ts` are type-only and erased): a folder holding only those three gave the same `parked-nozzle.mjs`, paths aside (checked after the review). `build.mjs`'s header, which spoke of a whole copy of the repository, now says the same as `run_all.sh`.

---

## 4a. Today's seams against independent references

### Pads (measured)

`groundPositionEci(lat, lon, alt, θ = 0)` (`orbital.ts:240`, the sphere of 6,378,137 m with the catalogue latitude used as geocentric) against ERFA `gd2gc` (WGS-84, the catalogue latitude as geodetic, the site altitude as ellipsoidal height), for the 20 sites of `src/data/sites.ts` and their four named pads. `|dr|` is the distance between the two points; "dRadius" the app's radius less the reference's; "dHoriz" the rest; "angle" the angle between the two position vectors at the Earth's centre, which is also the angle of the pad direction of `simulation.ts:291` (`padEcef`) from the reference.

| Site | lat ° | h m | \|dr\| m | dRadius m | dHoriz m | angle ° |
|---|---|---|---|---|---|---|
| baikonur | 45.965 | 90 | 24,058 | 11,008 | 21,411 | 0.1923 |
| plesetsk | 62.925 | 100 | 24,255 | 16,925 | 17,397 | 0.1563 |
| vostochny | 51.884 | 250 | 24,632 | 13,195 | 20,822 | 0.1870 |
| cape (SLC-40) | 28.562 | 3 | 18,596 | 4,857 | 17,957 | 0.1613 |
| cape/lc5 | 28.439 | 3 | 18,538 | 4,819 | 17,907 | 0.1609 |
| ksc39a | 28.608 | 3 | 18,618 | 4,871 | 17,976 | 0.1615 |
| vandenberg | 34.742 | 100 | 21,185 | 6,906 | 20,038 | 0.1800 |
| wallops | 37.840 | 3 | 22,217 | 8,006 | 20,738 | 0.1863 |
| starbase | 25.997 | 5 | 17,325 | 4,081 | 16,843 | 0.1513 |
| kourou | 5.239 | 10 | 3,887 | 177 | 3,883 | 0.0349 |
| wenchang | 19.614 | 10 | 13,719 | 2,392 | 13,511 | 0.1214 |
| tanegashima | 30.400 | 10 | 19,437 | 5,442 | 18,668 | 0.1677 |
| sriharikota | 13.720 | 10 | 9,913 | 1,194 | 9,842 | 0.0884 |
| jiuquan | 40.958 | 1,000 | 23,072 | 9,145 | 21,198 | 0.1904 |
| taiyuan | 38.849 | 1,500 | 22,514 | 8,371 | 20,914 | 0.1878 |
| xichang | 28.246 | 1,825 | 18,445 | 4,759 | 17,828 | 0.1601 |
| mahia | −39.260 | 40 | 22,630 | 8,521 | 20,978 | 0.1884 |
| yasny | 51.094 | 300 | 24,591 | 12,907 | 20,953 | 0.1882 |
| kapustinyar | 48.567 | 20 | 24,387 | 11,976 | 21,264 | 0.1910 |
| svobodny | 51.817 | 200 | 24,629 | 13,170 | 20,833 | 0.1871 |
| palmachim | 31.884 | 10 | 20,073 | 5,930 | 19,186 | 0.1724 |

(Baikonur's two named pads differ from its row by at most 12 m in every column, and SLC-40's entry equals the Cape's; every row is in the script's output.) Range: 3.9 km (Kourou) to 24.6 km (Vostochny); radius too large by 0.18 to 16.9 km; angle 0.035° to 0.192°. S20 §2's "0.19° / 21 km at Baikonur" is the horizontal part of Baikonur's row. The base's `ecefFromGeodetic` and `orbit/applications.ts`'s `geodeticToEcef` give ERFA's points to 1.0e-9 m at every pad.

### The vertical along three recorded ascents (measured)

The flight's radial "up" (`enuFrame`, `normalize(r)`) against the ellipsoid normal at the same point (ERFA `gc2gd`), at each RK4 step of the ascent as the app flew it (`falcon9/iss/50` from the Cape, `soyuz21a/iss/50` from Baikonur, `vegac/sso/50` from Kourou). "dh" is the flight's height (`|r| − R_EARTH`, what it reads the air at) less the WGS-84 height of the same point.

| Flight | T+ (s) | sphere height km | WGS-84 height km | dh km | deflection ° |
|---|---|---|---|---|---|
| falcon9/iss/50 | 0.1 | 0.003 | 4.910 | −4.907 | 0.1618 |
| | 62.2 | 10.0 | 14.9 | −4.909 | 0.1615 |
| | 125.0 | 50.0 | 55.0 | −4.955 | 0.1611 |
| | 198.4 | 100.0 | 105.3 | −5.281 | 0.1633 |
| | 514.2 (last) | 200.0 | 208.1 | −8.154 | 0.1810 |
| soyuz21a/iss/50 | 0.1 | 0.090 | 11.169 | −11.079 | 0.1920 |
| | 58.9 | 10.0 | 21.1 | −11.084 | 0.1917 |
| | 118.5 | 50.1 | 61.2 | −11.153 | 0.1904 |
| | 173.1 | 100.0 | 111.3 | −11.301 | 0.1888 |
| | 489.9 (last) | 200.0 | 212.9 | −12.877 | 0.1822 |
| vegac/sso/50 | 0.2 | 0.010 | 0.189 | −0.179 | 0.0351 |
| | 44.8 | 10.0 | 10.2 | −0.180 | 0.0351 |
| | 100.9 | 50.1 | 50.3 | −0.191 | 0.0360 |
| | 158.3 | 100.0 | 100.3 | −0.244 | 0.0403 |
| | 338.8 (last) | 200.0 | 201.2 | −1.212 | 0.0863 |

Over each whole ascent the deflection stays within 0.1610–0.1810° (Cape), 0.1822–0.1920° (Baikonur) and 0.0351–0.0863° (Kourou): it is set by the latitude, not the height, at these heights. The app's pad sits on the sphere, so its whole ascent is 4.9 km (Cape), 11.1 km (Baikonur) and 0.18 km (Kourou) above the ellipsoid at the start, growing as the track moves to higher latitudes.

### The Earth's angle (measured)

The flight's two angles, `θ = gmst0 + OMEGA_EARTH·t` (`simulation.ts:843`) and `gmst(julianDate + t/86400)` (`:1600`), against ERFA `gmst82` on UT1 (UT1 = UTC + dUT1 from the app's table) and `gst00b`, for the 27 fleet cases and the four flights of 4b, at launch, at each flight's end, and at 1 h, 10 h and 30 h. 25 of the 29 cases launch at the same instant (`LAUNCH_TIME`, 2026-09-15 12:00 UTC); the others at 13:50:01 (`vegac/sso/50`), 17:08:30 (`pslvxl/sso/50`), 23:58:27 (`soyuz21a/iss/50`) and 2026-09-16 07:28:53 (`falcon9/iss/50`).

| Quantity | Largest over every case and sample | At the equator |
|---|---|---|
| θ − gmst82(UT1) | 0.143″ (0.113″ at launch, 0.137–0.143″ at 30 h) | 3.5 to 4.4 m |
| gmst(jd) − gmst82(UT1) | 0.133″ | 3.5 to 4.1 m |
| θ − gst00b(UT1, TT) | 7.88″ (the equation of the equinoxes) | 244 m |
| gmst(jd) against `gmst82` handed the same UTC day as UT1 | 1.1e-4″ | — |
| dUT1 on those days | −7.5 to −8.8 ms | — |

The rate: `OMEGA_EARTH` = 7.2921159000e-5 rad/s; gmst82's rate in 2026 is 7.2921158554e-5 rad/s; the difference is 4.46e-13 rad/s, **0.25 m a day at the equator**. So the flight's two angles drift apart by 0.25 m a day, not by the 4.15 m of the draft's §2 item 6: the 7.5e-12 rad/s it quotes is between `OMEGA_EARTH` and the base's `EARTH_ROTATION_RATE` (`frames.ts:48`, 7.292115146706979e-5, the rate of the Earth rotation angle against UT1, which is not a sidereal-time rate). Both of today's angles are gmst82 on UT1 = UTC to within the 3.5 to 4.4 m that dUT1 makes on these dates. Every instant measured lies between 2026-09-15 and 2026-09-17 (the launches and 30 h after them); no other date was measured.

### The Sun (measured)

`sunDirectionEci(jd)` (`orbital.ts:270`, the Almanac's low-precision Sun) and the base's `sunState(tt)` turned by `biasPrecessionNutation(tt)`, against Skyfield with DE421, at 1,688 instants from 1957 to 2049 (2050 to 2100 not compared: DE421 ends in 2050), plus named instants. "Apparent" is Skyfield's `observe().apparent()` (light time, aberration, deflection); "geometric" the Sun's position less the Earth's at the same instant; the frames of date by ERFA `pmat06` (mean), `pnm06a` (true) and `ee06a` (TEME).

| Comparison | max ° | rms ° | max ″ |
|---|---|---|---|
| `sunDirectionEci` vs apparent Sun, mean equator and equinox of date | 0.00987 | 0.00309 | 35.5 |
| `sunDirectionEci` vs apparent Sun, true equator and equinox of date | 0.01358 | 0.00475 | 48.9 |
| `sunDirectionEci` vs apparent Sun, TEME | 0.01020 | 0.00350 | 36.7 |
| `sunRightAscension` vs apparent right ascension of date (true) | 0.01281 | 0.00456 | 46.1 |
| base `sunState`, of date, vs geometric Sun, true of date | 0.00213 | 0.00075 | 7.7 |
| base `sunState`, GCRF, vs geometric Sun, GCRS | 0.00213 | 0.00075 | 7.7 |
| base `sunState`, of date, vs apparent Sun, true of date | 0.00777 | 0.00588 | 28.0 |
| `sunDirectionEci` vs base `sunState` of date (what a swap moves) | 0.01640 | 0.00685 | 59.1 |

At the named instants (angle of `sunDirectionEci` from the apparent Sun of date, true equator; the true Sun's right ascension as `sunRightAscension` gives it, less the mean Sun's of `orbit/kepler.ts:275`, in minutes of time):

| Instant | angle ° | app RA − true RA ° | true − mean Sun |
|---|---|---|---|
| fleet `LAUNCH_TIME` 2026-09-15 12:00 | 0.00771 | −0.00719 | −4.80 min |
| `vegac/sso/50` launch (13:50:01) | 0.00773 | −0.00721 | −4.83 min |
| `pslvxl/sso/50` launch (17:08:30) | 0.00777 | −0.00724 | −4.88 min |
| d06 2026-10-01 12:00 | 0.00497 | −0.00447 | −10.35 min |
| passes 2026-09-21 00:00 | 0.00822 | −0.00756 | −6.76 min |
| eclipse test 2027-03-20 20:25 | 0.00176 | −0.00163 | +7.43 min |
| eclipse test 2027-06-21 14:11 | 0.00238 | −0.00089 | +1.80 min |
| Apollo 11 1969-07-16 13:32 | 0.00290 | +0.00177 | +5.97 min |
| Sputnik-1 1957-10-04 19:28 | 0.00265 | −0.00262 | −11.31 min |

Over every day of 2026 (12:00 UTC), `sunRightAscension − meanSunRightAscension` runs from −4.112° to +3.550°, −16.4 to +14.2 minutes of time.

### What 4a suggests (interpretation)

- **The pads move 3.9 to 24.6 km and the vertical turns by up to 0.19°** when the flight goes to WGS-84; the ascent is today 0.2 to 11 km higher above the ellipsoid than it believes, which matters for the air it flies (4k) and for every check measured against the sphere.
- **Question 5 (the Earth's rotation).** On the 2026 dates measured, UT1 = UTC costs 3.5 to 4.4 m at the equator (dUT1 −7.5 to −8.8 ms), and today's two angles differ from each other by 0.25 m a day. On other dates the cost is |UT1 − UTC| × 465 m/s, which was not measured here: since 1972 UTC is kept within 0.9 s of UT1 (up to about 420 m), and before 1972 it was steered to within about 0.1 s of UT2 (about 46 m); those bounds are the definitions of UTC, not measurements (see "Not measured"). If the flight's frame is TEME (as W-O took it), today's angle is already gmst82 on UT1 = UTC; the base's `gmst1982` with UT1 = UTC would change nothing measurable. If it is taken as the true equator of date, the angle is 7.9″ (244 m) off. Option ก (the base's sidereal time with UT1 = UTC, as a stated limit) costs metres on the 2026 dates; on other dates up to the bounds above. Historical dates were not measured (below).
- **Question 3 (LTAN).** The Launch Sun is within 0.013° of the true Sun in right ascension, so the Launch planner's true-Sun convention is well implemented; the difference between the two conventions is the equation of time, up to 4.1° of node in 2026 and 1.2° (4.8 to 4.9 minutes) on the date of the fleet's sun-synchronous flights. If Launch moves to the mean Sun (option ก), those flights' target node moves by about 1.2°. That is not to be held against the fleet's node tolerance of 1.5° (`tests/fleet-harness.ts:55`): the gate compares the reached node with `sim.plan.target.raan` (`:96-98`), which `resolveTarget` computes from the LTAN with the planner's own convention, and `flyCase` takes its launch time from `launchWindows` for that target; the target and the window move with the convention. The consequence is moved launch windows and node values to re-record, not a test of the band; neither was flown (4c switched no LTAN).
- **The base's Sun against today's.** It is geometric and up to 0.0078° from the apparent Sun of date (aberration, about 20″). Swapping `sunDirectionEci` for the base's `sunState` turned to the true equator and equinox of date moves the Sun direction by up to 0.0164° (rms 0.0069°) at the 1,688 instants of 1957–2049. The Orbit swap that was actually run (4h, [W-L-measure-orbit](W-L-measure-orbit.md)) turns the base's Sun to TEME instead (the frame of the Orbit tools' states) and gives at most 0.0132° over 1990–2060; the two figures are of different frames and samples, the larger one being the true-of-date turn. Either is small against the 0.3° bound of `tests/d06-satellite-launch.test.ts`. The 0.45° of `tests/eclipse.test.ts:209` is not a tolerance: that case pins the gap between two old functions (`sunPosition` against `sunDirectionEci`, which it imports directly), so it is no measure of what a swap may move; 4h found it passes under the swap and has nothing to compare once both functions go.

---

## 4b. Four flights integrated again outside the app

### How (measured)

The four flights of the draft (`falcon9/iss/50`, `soyuz21a/iss/50`, `ariane64/gto/50`, `vegac/sso/50`), flown point-mass by `flyCase` through the recorder bundle (`ariane64/gto/50` and `vegac/sso/50` are D01 rows and gave their pinned fingerprints; the two `iss` rows are not pinned). For every step the recorder keeps the four evaluations of the app's own force closure; every step of the four flights after the pad hold was identified as either an RK4 step whose result the recorded evaluations rebuild to 4.7e-9 m and 1.0e-11 m/s, or a Kepler step equal bit for bit to `propagateKepler`; none was neither. In all four flights every RK4 step had `useJ2 = false` and the coasts were Kepler: **the app flew central gravity throughout**, including the few final steps in `orbit` status (an engine tail-off, flown by `stepFlight`). `soyuz21a/iss/50` ended "off target" (`evt.insufficientDv`, `evt.offTargetOrbit` at T+491 s): its force model is still what is measured.

`reintegrate_4b.py` takes the non-gravitational acceleration (thrust and drag) of each RK4 step as the quadratic in time through its start, middle and end evaluations (the polynomial the app's RK4 integrates exactly), holds it fixed (open loop: neither guidance nor drag is re-evaluated), and integrates from the app's state at the first powered step with DOP853 (rtol 1e-13), segment by segment, under four fields: **central** (the flight's `MU_EARTH`), **J2** (the flight's `gravityJ2` constants), **EGM20** (EGM2008 to degree and order 20, its own GM and radius, in the Earth-fixed frame of the flight's own θ) and **EGM(2,0)** (EGM2008 cut to C20). Columns: "app − central", the app's state against the re-integration of the same model (the app's integrator and step schedule plus the quadratic representation); "J2 − central", the size of J2; "E20 − J2", the full field against the flight's J2; "E20 − E2", the terms beyond C20 alone; "E2 − J2", the two sets of constants (GM, radius, C20 against `J2_EARTH`).

### Results (measured)

Position and velocity differences at each mark (m, m/s). The app against the same model is the first pair; the rest compare the models with each other along the same open-loop path.

| Flight | Mark | app − central \|dr\| | \|dv\| | J2 − central \|dr\| | \|dv\| | E20 − J2 \|dr\| | \|dv\| | E20 − E(2,0) \|dr\| | \|dv\| | E(2,0) − J2 \|dr\| |
|---|---|---|---|---|---|---|---|---|---|---|
| falcon9/iss/50 | cut-off T+158.3 (first stage) | 1.1e-8 | 1.3e-10 | 176.9 | 2.21 | 3.1 | 0.039 | 3.1 | 0.039 | 0.000 |
| | cut-off T+515.2 (SECO-1) | 1.1e-7 | 3.2e-10 | 1,770.7 | 6.57 | 34.1 | 0.139 | 34.1 | 0.139 | 0.002 |
| | end of the coast (2,672 s, T+515 to T+3,187) | 3.0e-6 | 3.0e-9 | 43,410.6 | 51.07 | 316.9 | 0.390 | 316.8 | 0.390 | 0.079 |
| | end T+3,190.5 | 3.0e-6 | 3.1e-9 | 43,483.0 | 51.15 | 317.2 | 0.391 | 317.1 | 0.391 | 0.079 |
| soyuz21a/iss/50 | cut-off T+490.9 | 8.5e-8 | 2.8e-10 | 2,087.3 | 8.36 | 45.9 | 0.182 | 45.9 | 0.182 | 0.001 |
| ariane64/gto/50 | cut-off T+446.4 (core) | 4.2e-8 | 1.2e-10 | 1,555.7 | 7.11 | 29.1 | 0.124 | 29.1 | 0.124 | 0.002 |
| | cut-off T+792.1 (Vinci, first burn) | 3.5e-7 | 2.9e-10 | 5,165.5 | 14.23 | 76.6 | 0.156 | 76.6 | 0.156 | 0.006 |
| | end of the coast (6,050 s, T+792 to T+6,842) | 1.6e-6 | 6.0e-10 | 165,942.0 | 197.06 | 1,158.3 | 1.366 | 1,158.1 | 1.366 | 0.223 |
| | cut-off T+7,099.6 (Vinci relight) | 1.7e-6 | 2.7e-10 | 166,927.5 | 199.59 | 1,102.9 | 1.330 | 1,102.7 | 1.330 | 0.224 |
| vegac/sso/50 | cut-off T+135.7 (P120C) | 1.1e-8 | 7.6e-11 | 144.1 | 2.12 | 2.9 | 0.042 | 2.9 | 0.042 | 0.000 |
| | cut-off T+230.5 (Zefiro 40) | 2.1e-8 | 9.8e-11 | 413.8 | 3.57 | 8.3 | 0.071 | 8.3 | 0.071 | 0.000 |
| | cut-off T+343.6 (AVUM+, first burn) | 5.9e-8 | 2.7e-10 | 913.1 | 5.27 | 18.4 | 0.108 | 18.4 | 0.108 | 0.001 |
| | end of the coast (2,750 s, T+344 to T+3,094) | 1.9e-6 | 1.7e-9 | 39,382.9 | 41.20 | 695.9 | 0.589 | 695.8 | 0.589 | 0.071 |
| | end T+3,214.0 | 2.0e-6 | 1.8e-9 | 41,859.4 | 43.89 | 693.8 | 0.608 | 693.7 | 0.607 | 0.075 |

The same states as osculating elements (apoapsis / periapsis height above R_EARTH in km, inclination °, node °), central (= the app, to the digits shown) against J2 and EGM20:

| Flight | Mark | central (app) | J2 | EGM20 |
|---|---|---|---|---|
| falcon9/iss/50 | SECO-1 T+515.2 | 417.62 / 199.82, 51.638, 2.194 | 401.22 / 199.16, 51.608, 2.168 | 401.09 / 199.18, 51.609, 2.168 |
| | end T+3,190.5 | 419.95 / 418.05, 51.640, 2.197 | 419.36 / 402.66, 51.614, 2.009 | 419.28 / 402.66, 51.615, 2.009 |
| soyuz21a/iss/50 | cut-off T+490.9 | 418.35 / 200.00, 51.641, 3.600 | 409.69 / 200.92, 51.621, 3.545 | 409.61 / 200.96, 51.621, 3.546 |
| ariane64/gto/50 | first Vinci cut-off T+792.1 | 1,997.34 / 226.72, 5.289, 40.514 | 1,993.57 / 225.11, 5.288, 40.366 | 1,993.88 / 225.14, 5.288, 40.362 |
| | relight cut-off T+7,099.6 | 35,716.50 / 237.53, 5.289, 40.514 | 35,618.59 / 235.11, 5.286, 40.059 | 35,622.06 / 235.03, 5.286, 40.052 |
| vegac/sso/50 | AVUM+ first cut-off T+343.6 | 599.65 / 199.94, 97.770, 150.634 | 594.14 / 199.12, 97.771, 150.634 | 593.99 / 199.13, 97.771, 150.634 |
| | end T+3,214.0 | 599.42 / 599.31, 97.787, 150.640 | 599.93 / 588.18, 97.789, 150.675 | 599.97 / 588.20, 97.787, 150.674 |

Each run took 81,000 to 178,000 right-hand-side evaluations; the quadratic's middle point sat within 9.1e-13 s of the step's middle.

### What 4b suggests (interpretation)

- **The app integrates its own force model essentially exactly.** Open loop, its RK4 steps and Kepler coasts are within 3 µm and 3e-9 m/s of DOP853 at 1e-13 for the whole of every flight. Whatever the step-convergence case of `tests/integrator-convergence.test.ts:102-133` measures (30 m to 3 km between step sizes), these numbers suggest it is not the integration of gravity along a given thrust history but the closed loop (guidance, events and cut-offs decided on step boundaries) and how thrust and drag are sampled, which this open-loop comparison holds fixed by construction. A J2 coast would need its own convergence case, but these numbers give no reason to expect the integrator to be the bound's limit.
- **J2 is large in an ascent and dominant in a coast.** At the first stage's cut-off (T+136 to 158 s) it is 144 to 177 m and 2.1 to 2.2 m/s; at the end of a 490 to 515 s ascent 1.8 to 2.1 km and 6.6 to 8.4 m/s, which is S20 §2's "about 8 m/s per 500 s" (Soyuz 8.4, Falcon 9 6.6, Ariane 6's core 7.1 at 446 s). Along the path flown, it moves Falcon 9's SECO-1 apoapsis by −16.4 km and Soyuz's by −8.7 km, the GTO's final apogee by −98 km and its node by −0.46°, and over coasts of 45 to 100 minutes it amounts to 39 to 166 km and 41 to 197 m/s. Open loop, so the guidance that would answer these is not in the numbers; they are the size of the disturbance the switch hands the guidance.
- **Question 4 (terms beyond J2).** Under thrust, the terms beyond C20 are 3 to 46 m and 0.04 to 0.18 m/s at the cut-offs, under 2.5 % of J2's effect at each mark and 0.01 to 0.31 km in the osculating apsides (the largest, Ariane 6's first Vinci cut-off). Over the coasts they grow to 0.3 to 1.2 km and 0.39 to 1.37 m/s (the GTO's apogee 3.5 km, its node 0.007°; Vega's perigee 0.02 to 0.11 km). The difference between the field's constants and the flight's (GM, radius, C20 against `J2_EARTH`) is at most 0.22 m. So, on these four flights: beyond J2 is far below the J2 term itself in the ascent, and in a coast of up to 100 minutes it is a few hundred metres to about a kilometre and about 1 m/s, the size that a closed-loop guidance's final burn removes; whether that is "below the flight's own known errors" (the draft's condition for option ก) depends on bounds W-L has not set yet, and on 4c and 4d.


---

## 4f. The three WGS-84 codes

### Measured

4,286 seeded points (4,000 uniform in sin(latitude), longitude and height from −10 km to 2,000 km, plus 286 at 13 heights × 22 latitudes including both poles, the equator and the pads' latitudes), through the base's `ecefFromGeodetic`, `orbit/applications.ts`'s `geodeticToEcef`, and from the base's forward point back through the base's `geodeticFromEcef` and `physics/geodesy.ts`'s `geodetic` (two Bowring passes). References: ERFA `gd2gc` (forward) and a 40-digit mpmath solution of the same doubles (inverse); ERFA's `gc2gd` beside it. Largest |difference| by band (latitude as metres along the meridian):

| Quantity | −10–0 km | 0–100 km | 100–1,000 km | 1,000–2,000 km |
|---|---|---|---|---|
| forward, base − ERFA, m | 1.6e-9 | 1.9e-9 | 2.1e-9 | 2.2e-9 |
| forward, applications − ERFA, m | 1.6e-9 | 1.9e-9 | 2.1e-9 | 2.2e-9 |
| forward, base − applications, m | 0 | 0 | 0 | 0 |
| inverse, base, latitude, m | 1.4e-9 | 1.4e-9 | 1.4e-9 | 1.4e-9 |
| inverse, base, height, m | 1.4e-9 | 2.0e-9 | 2.4e-9 | 2.6e-9 |
| inverse, physics (2 passes), latitude, m | 1.4e-9 | 1.4e-9 | 1.4e-9 | 1.4e-9 |
| inverse, physics (2 passes), height, m | 1.8e-9 | 3.1e-9 | 3.4e-9 | 3.7e-9 |
| inverse, ERFA `gc2gd`, latitude, m | 2.1e-9 | 5.7e-9 | 3.3e-6 | 1.6e-5 |
| the flight's sphere (`eciToLatLon`), latitude, m | 21,420 | 21,390 | 21,030 | 18,410 |
| the flight's sphere, height \|r\| − R_EARTH, m | 21,380 | 21,380 | 21,380 | 21,380 |

At the pads (4a) both forward codes agree with ERFA to 1.0e-9 m. Time per call (median of 7 runs of 200,000 calls, one core of a loaded machine): base `geodeticFromEcef` 376 ns, physics `geodetic` 238 ns, the sphere's `eciToLatLon` 73 ns; base `ecefFromGeodetic` 48 ns, applications `geodeticToEcef` 40 ns, the sphere's `groundPositionEci` 31 ns.

### What 4f suggests (interpretation)

The three WGS-84 codes are one code three times: the two forward transforms are bit-identical on every point, and the two inverses agree with a 40-digit solution to a few nanometres over the flight's whole domain (ERFA's own inverse is the least accurate of the three above 100 km, 16 µm at 2,000 km, as PF-12 found). Keeping only the base's loses nothing in accuracy; the base's inverse costs about 140 ns more per call than the physics module's two passes (1.6 times), which 4d weighs against the steps a flight takes. The sphere is 18 to 21 km off in latitude and height, everywhere.

---

## 4j. The thrust law

### Measured

`record.mjs` collects the 55 distinct engine specs of the built-in vehicles and the parts catalogue and evaluates at sea level (101,325 Pa) and in vacuum, at full throttle and at the catalogue's `minThrottle`: today's `engineThrust` × level (`vehicle.ts:220`), and the parked branch's `engineThrustAt` (`5d942b45:src/physics/nozzle.ts`) with its nozzle model (exit area, area ratio, γ by family, `wallFactor`). `nozzle_4j.py` evaluates the law again from the published formulas only (isentropic area–Mach relation, ideal vacuum thrust coefficient, Schmucker's criterion p_sep/p_a = (1.88 M − 1)^−0.64 of NASA TM-77396 eq. 11; mpmath, root-finding in place of the branch's 64-point table), on the branch's geometry, with k = the factor on the one-dimensional wall pressure: the branch's rule (the least k ≥ 1 that keeps full thrust at sea level attached, worked out here) and k = 1.

- **The parked code against the reference:** at most 3.5e-5 relative (L-2-5 at sea level; the branch's table interpolation) over all three points of all engines with an exit area. The reference returns the catalogue's vacuum thrust exactly and every ground-lit engine's catalogue sea-level thrust to 2.6e-17; both are true by construction and are no evidence of the law: the chamber pressure is solved from the catalogue's vacuum thrust, the exit area is the catalogue pair's (F_vac − F_SL)/p0, and the branch's k is chosen so that full thrust at sea level stays attached.
- **Today's law throttled at sea level**, against the reference (attached, or separated where Schmucker says so):

| Engine | min throttle | today, kN | reference, kN | today high by | against the attached law alone | separated at min throttle (ε_s of ε) |
|---|---|---|---|---|---|---|
| Merlin 1D | 0.40 | 338.0 | 298.9 | +13.1 % | +14.0 % | yes (15.2 of 16.0) |
| RD-191 | 0.30 | 576.0 | 510.7 | +12.8 % | +26.0 % | yes (22.1 of 37.0) |
| BE-4 | 0.40 | 960.0 | 853.4 | +12.5 % | +14.3 % | yes (17.3 of 19.1) |
| Raptor 2 | 0.40 | 920.0 | 832.0 | +10.6 % | +15.0 % | yes (27.0 of 34.3) |
| RD-180 | 0.47 | 1,798.7 | 1,648.2 | +9.1 % | +10.6 % | yes (33.5 of 36.9) |
| Rutherford | 0.50 | 12.0 | 11.1 | +8.1 % | +8.1 % | no |
| RD-108A | 0.50 | 396.2 | 368.6 | +7.5 % | +33.2 % | yes (10.7 of 19.3) |
| RD-107A | 0.50 | 419.2 | 391.8 | +7.0 % | +27.9 % | yes (10.5 of 19.1) |
| RD-276 | 0.60 | 1,047.0 | 979.0 | +6.9 % | +6.9 % | no |
| Raptor 2 / RVac | 0.40 | 800.0 | 751.4 | +6.5 % | +42.9 % | yes (43.2 of 94.9) |
| LE-9 | 0.63 | 768.6 | 742.3 | +3.5 % | +13.7 % | yes (25.1 of 37.0) |

At full throttle today's law equals the reference for every ground-lit engine (0.0 %), by construction as above (both are F_vac − p_a·A_e there, with the same A_e), not as a finding.
- **Vacuum engines lit at sea level** (today flies F_vac there): today is 1.21 (Rutherford Vacuum) to 1.59 (L-2-5) times the reference's separated thrust, 1.23 for the J-2, 1.27 for the Merlin Vacuum, 1.29 for Vinci, 1.32 for the RL10C-1. For ten of the nineteen the exit Mach number is 5.2 to 5.9, beyond the M ≤ 5 of Schmucker's data; the branch caps the criterion at M = 5, and lifting the cap changes no thrust at the minimum throttle (full throttle for engines without one) by more than 3.6e-4 relative.
- **Twelve ground-lit engines separate at full thrust on the pad with the plain one-dimensional wall** (k = 1) and need the branch's k: Vulcain 2.1 2.53, YF-77 2.14, LE-7A 1.85, Raptor 2 / RVac 1.35, LE-9 1.26, RD-108 (8D75PS, 8D75K) 1.21, RD-108A 1.17, RD-0213 + RD-0214 1.10, RD-107 (8D74PS) 1.10, RD-107A 1.05, RD-107 (8D74K) 1.04. With k = 1 Vulcain 2.1's sea-level thrust would be 1,144.9 kN against the catalogue's 960.0.

**Exit areas (M-PHYSICS-083).** From this machine the web could be read on 2026-12-01 (curl through the session's proxy, and a search tool):

| Engine | What was read | Exit area | Implied by today's pair | Sea-level thrust from the law with the read area |
|---|---|---|---|---|
| Raptor 2 | FAA, Appendix G, *Exhaust Plume Calculations for SpaceX Raptor Booster Engine*, report 2022-001P (31 May 2022), Table 1: "Nozzle exit radius Rj (in) 25.718" (`faa.gov/sites/faa.gov/files/2022-06/AppendixG_ExhaustPlumeCalculations.pdf`, read as text) | 1.3406 m² | 1.9738 m² (+47.2 %) | 2,364.2 kN against the catalogue's 2,300 (+2.8 %) |
| Raptor (2019) | the same appendix, report 2019-001b (18 June 2019), Table 1: exit diameter 51.226 in, throat radius 4.362 in, Pc 3,669.5 psia | 1.3297 m², area ratio 34.48 | — | — |
| F-1 | Saturn V Flight Manual SA-503 (NTRS 19750063889): "increases the thrust chamber expansion ratio to 16:1"; no throat or exit size found in its text; Wikipedia and enginehistory.org give 16:1 and 10:1 planes, no exit size | not found | 9.8692 m² | — |
| Vulcain 2.1 | Wikipedia (Vulcain): chamber pressure 120.8 bar, no exit size; ESA's 2025 nozzle-extension image page: no dimension; ArianeGroup's and ESA's engine pages tried: 404; a reseller's "2.1 m" not taken as a source | not found | 4.0464 m² | — |

### What 4j suggests (interpretation)

- The parked branch's law is what its comment says it is, to 3.5e-5: an independent evaluation from the published formulas gives the same thrusts. It can serve as Task 1's reference for M-PHYSICS-081 only if the reference author writes it again, as here, without the branch's code.
- The audit's "14–19 % high when throttled in air" (S20:109) is the comparison with the attached law alone; with flow separation the reference is higher, and today's law is 3.5 % to 13.1 % high at the minimum throttle on the pad, 26 to 43 % against the attached law for the engines that separate deeply (RD-191, the R-7's, Raptor 2 / RVac). How much of it a flight sees depends on when an engine is throttled low in thick air (max-Q buckets, landing burns): not measured here (4c).
- The `wallFactor` up to 2.5 for Vulcain 2.1 is the branch's own device, not Schmucker's: the plain criterion separates twelve qualified sea-level engines at full thrust. Task 1's reference has to say which of the two it holds the code to.
- **M-PHYSICS-083 can be done for Raptor 2** from a primary-looking document (an FAA appendix prepared for SpaceX) that this machine read: the area is 32 % smaller than today's implied area, and the law then gives 2,364 kN at sea level instead of 2,300. For the F-1 and Vulcain 2.1 no primary exit size was found in the time given; they stay "kept, with the reason" unless the owner or a later search supplies one.

---

## 4k. Launch's air against the lifetime model's

### Measured

At 2026-09-15 12:00 UTC, at positions of radius R_EARTH + h for h from 86 to 1,000 km (the radius the flight calls height h), latitudes 0°, 28.5°, 51.6°, 80° and four Earth-fixed longitudes (local solar times about 12, 18, 0 and 6 h): Launch's `atmosphere(h).rho` against the lifetime model's `airDensity` (NRLMSISE-00 at the WGS-84 place, `src/astro/propagate/density.ts`) for ECSS low, moderate and high activity. Ratio Launch / lifetime model, the range over the 16 places (geometric mean in brackets):

| h km | Launch ρ kg/m³ | low | moderate | high |
|---|---|---|---|---|
| 86 | 6.96e-6 | 0.92–40.2 (5.65) | 0.95–51.8 (6.31) | 0.99–64.8 (6.98) |
| 100 | 5.30e-7 | 0.74–28.9 (4.69) | 0.86–28.4 (5.12) | 0.99–27.7 (5.56) |
| 120 | 2.44e-8 | 1.05–8.37 (3.14) | 0.98–7.19 (2.86) | 0.91–6.30 (2.60) |
| 150 | 2.07e-9 | 1.09–3.73 (2.05) | 0.93–2.62 (1.58) | 0.77–1.99 (1.25) |
| 200 | 2.79e-10 | 1.51–3.91 (2.43) | 0.86–1.77 (1.25) | 0.53–1.06 (0.76) |
| 300 | 2.42e-11 | 2.64–7.76 (4.89) | 0.77–1.61 (1.17) | 0.31–0.64 (0.46) |
| 400 | 3.73e-12 | 4.32–18.4 (9.41) | 0.68–1.61 (1.16) | 0.19–0.48 (0.33) |
| 500 | 6.97e-13 | 6.48–33.8 (15.6) | 0.59–1.68 (1.10) | 0.12–0.35 (0.23) |
| 700 | 3.61e-14 | 6.38–14.8 (10.4) | 0.48–1.84 (0.95) | 0.06–0.27 (0.13) |
| 1,000 | 3.02e-15 | 2.64–4.89 (3.80) | 0.58–1.43 (1.02) | 0.08–0.36 (0.18) |

Most of the spread below about 150 km is the datum: at 80° latitude the point the flight calls 86 km is 106.7 km above the ellipsoid. With Launch's table read at the WGS-84 height of the same point (what the datum switch of W-L alone would do), the ratio becomes 0.92–1.57 at 86 km, 0.74–1.49 at 100 km, 0.91–1.40 at 120 km, 0.53–2.24 at 200 km, 0.31–6.05 at 300 km, 0.19–14.7 at 400 km and 0.08–4.53 at 1,000 km over the three levels.

**A derived figure (an estimate, not a model of either app):** the days a circular 51.6° orbit takes to fall to 120 km under da/dt = −√(μa)·ρ·B, B = 0.022 m²/kg (the flight's separated payload: C_D 2.2, area = mass × 0.01), with Launch's table and with the lifetime model's density averaged along such orbits (288 points), no rotating air for either:

| from h₀ | Launch | NRLMSISE-00 low | moderate | high |
|---|---|---|---|---|
| 150 km | 0.06 d | 0.11 d (×0.56) | 0.10 d (×0.65) | 0.08 d (×0.77) |
| 200 km | 0.91 d | 1.76 d (×0.52) | 1.11 d (×0.82) | 0.77 d (×1.19) |
| 250 km | 4.8 d | 12.2 d (×0.39) | 5.5 d (×0.88) | 3.1 d (×1.57) |
| 300 km | 17.6 d | 60.6 d (×0.29) | 19.4 d (×0.91) | 9.0 d (×1.95) |
| 400 km | 141 d | 885 d (×0.16) | 152 d (×0.92) | 51 d (×2.74) |

(× = Launch's days over the lifetime model's.)

**Where Launch shows a figure that depends on drag over a long span** (read in the code, not run): the flight left in orbit is stepped by `stepOrbit` with Launch's table and J2 and ends with `evt.reentry` ("Orbit decayed: re-entry at {alt} km") below 80 km (`simulation.ts:1374-1396`); debris promoted to orbit is carried by Kepler and handed back to the drag path when its perigee falls below 120 km, then counted "burned up" in the debris readout (`sim/debris.ts:722-735`, `tel.debris.piecesState`); the lifetime dialog opened from the telemetry panel (`main.ts:1132-1134`) already runs the lifetime model. How long the browser keeps stepping a flight in orbit after `done` was not traced.

### What 4k suggests (interpretation)

Question 8's premise holds: the two densities differ by more than the lifetime model's own uncertainty (about 15 % in mean conditions, `density.ts:4`) almost everywhere above 120 km, with geometric means over the 16 places of 6.2 to 16.1 (low activity) and 0.12 to 0.23 (high) at 500 to 800 km (`tables.txt`; the 600 and 800 km rows are not in the table above), and Launch's table has no solar activity at all. At moderate activity the derived decay times from 200 to 400 km are 0.82 to 0.92 of the lifetime model's, which is where the table's fixed numbers happen to sit, not an agreement. Option ก (the long-term answers come from the lifetime model, the flight keeps its table, labelled, with a check holding the two side by side) leaves the in-flight re-entry event and the debris decay on a density whose decay times from 200 to 400 km are 0.16 to 0.52 of the lifetime model's at low activity and 1.2 to 2.7 times at high; a check could hold them to the table above, but its bound would be a disagreement of up to these factors, not a tolerance. Option ข's cost is not measured here (4d, 4e).

---

## What the numbers suggest for the draft's questions (interpretation only)

- **Question 3 (one LTAN convention).** The Launch planner's true Sun is accurate (0.013° in right ascension, 4a), so the choice is purely the convention: switching Launch to the mean Sun (ก) moves a Launch node by the equation of time, −4.1° to +3.6° over 2026 and about 1.2° on the fleet's sun-synchronous date; switching the designer and the Orbit tools to the true Sun (ข) moves them by the same amounts. The fleet's 1.5° node band does not absorb or limit this, since the gate's target node moves with the convention (4a); under ก the sun-synchronous rows' launch windows and node values are re-recorded. Nothing measured here argues against ก.
- **Question 4 (gravity in the flight).** J2 is the term that matters (km and m/s in every ascent, tens to hundreds of km in coasts, 4b); terms beyond J2 are 3 to 46 m under thrust and up to about 1.2 km and 1.4 m/s at the end of a 100-minute coast; the two sets of constants are 0.2 m apart. That supports ก for the ascent outright; for coasts it supports ก if W-L's coast bounds are looser than about a kilometre at the next ignition (the GTO's 6,050 s coast is the worst case here), and ข if they are not. 4d's cost of the full field per step is the other half of the question.
- **Question 5 (the Earth's rotation).** UT1 = UTC costs 3.5 to 4.4 m at the equator on the 2026 dates measured; today's two angles are 0.25 m a day apart; the angle is already gmst82 if the frame is TEME. On other dates the cost was not measured: by UTC's definition it is at most about 420 m since 1972 (|UT1 − UTC| < 0.9 s) and about 46 m before (within about 0.1 s of UT2). On the 2026 numbers the case for ก (UT1 = UTC, stated as a limit) is strong: what loading the table would buy there is metres, against about 75 kB of size; on historical dates it would buy up to tens of metres, and between leap seconds up to hundreds, which this report did not weigh.
- **Question 8 (long-term answers).** Launch's table and the lifetime model differ above 200 km by geometric means of about 1/9 to 16 depending on the Sun (single places 0.05 to 34), and below 120 km at high latitudes by up to 40 (low activity), 52 (moderate) and 65 (high) at 86 and 90 km (the largest high-activity ratio anywhere from 86 to 1,000 km is 66.6, `tables.txt`), which the datum alone accounts for: read at the WGS-84 height the ratio is 0.92 to 1.57 at 86 km (4k). ก (lifetime answers from the lifetime model; the flight's table kept and labelled, held side by side by a check) is consistent with that, but the check can only pin a disagreement, and the in-flight re-entry event and debris decay stay on the table. Whether that matters depends on how long a flight is stepped in orbit in the browser (not traced).

## Found in passing (reported, not changed)

- **The draft's §2 item 6 overstates the drift between the flight's two angles.** `θ = gmst0 + OMEGA_EARTH·t` and `gmst(jd)` differ in rate by 4.46e-13 rad/s, 0.25 m a day at the equator (4a). The 7.5e-12 rad/s and 4.15 m a day are between `OMEGA_EARTH` and the base's `EARTH_ROTATION_RATE`, which is the rotation-angle rate and is used by the propagator with the base's frames, not as a sidereal-time rate.
- **`soyuz21a/iss/50` ends off target** (`evt.insufficientDv`, `evt.offTargetOrbit` at T+491 s); it is not a D01 row, and whether the fleet's acceptance pins it as a known failure was not checked.
- **The pads' heights are above mean sea level in the catalogue, and the comparison takes them as ellipsoidal heights**; the geoid's undulation (tens of metres) is below everything else in 4a.

## Not measured, and why

- **The Earth's angle on any date outside 2026**, among them the historical ones (Sputnik-1, Vostok-1, Mercury-Redstone 3, Apollo 11). The app's table starts in 2019. Skyfield's built-in ΔT gave UT1 − UTC of +0.27 to +0.32 s for 1961 to 1969, which the steering of that era's UTC to within 0.1 s of UT2 contradicts, so no UT1 reference for those years was trusted and no figure is given. Before 1961 there was no UTC.
- **The Sun after 2049**: DE421 ends in 2050; no second independent ephemeris was loaded.
- **4b's closed-loop effect**: the re-integration holds the guidance's commands fixed, so it gives the size of each force term along the flown path, not how far a flight's orbit moves when its guidance answers (4c).
- **4b with the six-DOF**: not flown (the budget allows the six-DOF hash file once, alone; 4c's).
- **The cost of the force models per step** (4d's): only the geodesy codes were timed, on a loaded machine.
- **4j inside a flight**: how long engines run throttled low in thick air, and so what the law changes in a flight, needs 4c.
- **4k for other dates and for the measured activity**: one instant (2026-09-15 12:00 UTC), the three ECSS levels; the app's measured daily indices were not used. The derived decay times are a one-line model for both densities, not the app's propagator.
- **F-1 and Vulcain 2.1 exit areas**: no primary source found in the time given (the documents tried are listed in 4j).
- **4a's Orbit-side consequences** (passes, eclipses, coverage under the base's Sun and frames): 4h's, not run.
