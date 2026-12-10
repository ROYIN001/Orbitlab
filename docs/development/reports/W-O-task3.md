# W-O Task 3: the callers

Report on Task 3 of [S20-WO](../plan/S20-WO.md) (section 7). Branch `claude/s20-wo`, on top of Task 2's `0d6947ca`. Written 2026-11-30 from the six Task 3 commits, the run outputs kept with them, and the size and time runs made for this report. The two commits by other seats in that range (`4e6cc811`, the checks added after the independent review; and the Task 2 fix-round commits) are not described here.

**In short.**
- The callers of the Orbit section now call `src/astro/propagate`; the old folder `src/physics/propagator/` is deleted.
- The size budget **fails** on three groups (section 8): `other chunks` (+38.0 kB, ceiling 2241.0), `precache code` (+42.5 kB, ceiling 11177.0) and `th-*.js` (+0.4 kB, ceiling 764.0). `budgets.json` is not changed; the raise is the owner's decision under D-38.
- Case C02 in the lifetime worker takes a median of 3.38 s on the base and 8.45 s on the head (three runs each, section 9).
- The mechanical run of the 28 touched test files left 6 test files with failures, listed by name and figure in section 3. After item 4, two further tests moved (section 4). None of these was edited; they go to Task 4's table.
- The full unit sweep was stopped by the orchestrating session after 7 batches (section 10).

## Commits

| Commit | What |
|---|---|
| `264a18e4` | Callers switched; loaders to `src/orbit/solar-activity.ts`; `spacecraft.ts` to `src/orbit/spacecraft.ts`; `src/physics/propagator/` deleted |
| `8c4bcc8b` | Tests moved by group; group (c) proposals in the tree; boundary guard rewritten |
| `0e705c8d` | Change map: new rule `astro-propagate`, `orbit` rule widened, `astro` text; one new drift test |
| `aa6c9357` | `NOTICE.md`, `docs/PHYSICS.md`, `docs/VALIDATION.md` paths |
| `16ff45b5` | `tests/fixtures/astro/evidence/wo-time/time-c02.mjs` |
| `60c8f687` | Item 4: `src/orbit/ground-point.ts`, four sites, label drafts |
| `8f840773` | The time outputs `base.txt` and `head.txt` (this report's section 9) |
| this commit | This report |

## 1. What changed, item by item (commit `264a18e4`, 33 files, +85 / -1,620 lines)

### Item 1: every caller calls the front

The epoch is passed as `jd2(jd)` (from `src/astro/base/time.ts`) at the call. The request types keep their Julian dates as numbers. No `eop` is passed anywhere, and no request, worker message or pure function gained a field.

| File | Change |
|---|---|
| `src/orbit/ballistic.ts` | imports from `../astro/propagate`; `dragRates(..., jd2(s.jd), ...)` and `propagate(..., jd2(s.jd), ...)` |
| `src/orbit/disposal.ts` | imports from the front; `dragRates(el, jd2(o.jd0), ...)`; comment path |
| `src/orbit/lifetime-altitude.ts` | imports and `ECSS_LEVELS` / `EcssLevel` re-export from the front; `propagate(..., jd2(s.jd0), ...)`; comment path |
| `src/orbit/lifetime-now.ts` | `propagate(req.r0, req.v0, jd2(req.jd0), req.options)` |
| `src/orbit/reentry.ts` | imports from the front; `propagate(..., jd2(run.jd0), ...)`; the Cowell request no longer sends `tolerance: 1e-9` |
| `src/orbit/reentry-job.ts` | imports from the front; `propagate(..., jd2(run.jd0), ...)` |
| `src/orbit/satellite-air.ts` | `airDensity([r.x, r.y, r.z], jd2(o.jd0), ...)`; imports; comment path |
| `src/physics/lifetime-job.ts` | imports from the front (`V3` from there too); `jd2(req.jd0)` |
| `src/physics/lifetime.worker.ts` | `propagate(r0, v0, jd2(jd0), ...)` |
| `src/ui/lifetime.ts` | imports split: front types and `ECSS_LEVELS`, loaders from `../orbit/solar-activity`; the Cowell request (`samples: 600`) no longer sends `tolerance: 1e-9` |
| `src/orbit/power.ts` | `AU` and `sunPosition` from `../physics/ephemeris-series`; the comment on `P_SUN` is rewritten (it said the figure is left so that no lifetime changes; it now says the propagator's pressure is `DEFAULT_CONSTANTS.radiationPressure`, 1361 W/m2 over c, and that the old one held 1367 W/m2 over c, 4.56e-6 N/m2) |
| `src/orbit/mean-state.ts`, `src/orbit/handoff.ts` | `V3` from the front; `handoff.ts` also takes `spacecraftFor` from `./spacecraft` |

Both requests that sent `tolerance: 1e-9` (`src/orbit/reentry.ts`, `src/ui/lifetime.ts`) now send none, as the plan asks. The head therefore runs at the front's default.

### Item 2: the loaders and `spacecraft.ts`; the old folder removed

- `src/physics/propagator/activity.ts` is split. Its types, `ECSS_LEVELS`, `indicesAt` and `indicesOver` were already in `src/astro/propagate/activity.ts` (Task 2). Its loaders (`kpToAp`, `dailyAp`, `loadSolarDaily`, `SolarDaily`, `CYCLE_MINIMA`, `CYCLE_MONTHS`, `MeanCycle`, `meanCycle`, `measuredActivity`, `MeasuredActivity`, `ForecastSide`) are now `src/orbit/solar-activity.ts` (255 lines, added in the commit). Its header comment says the readers are in the front and that the loaders read files, so they stay outside `src/astro`.
- `src/orbit/spacecraft.ts` is the old `spacecraft.ts` moved; its import of `Spacecraft` now comes from `../astro/propagate`.
- `loadSolarDaily` and `measuredActivity` are imported from the new place by `src/ui/lifetime.ts`, `src/ui/orbit/sky-panel.ts`; `kpToAp` by `src/worksheets/cases.ts`.
- `src/lessons/progress.ts`: type import from the front. `src/ui/build/satellite-bench.ts`: type import from the front. `src/orbit/satellite-cores.ts`, `src/orbit/playground-model.ts`: imports changed.
- Deleted: `src/physics/propagator/{density,ephemeris,forces,msis-data,msis,propagate}.ts` (and, by the moves above, `activity.ts` and `spacecraft.ts`). `grep -rn "propagator/" src` after the commit finds only the comments listed next.
- Comment-only path changes: `src/data/satellite-templates.ts`, `src/design/{requirements,satellite-area,satellite-handoff,satellite-spec}.ts`, `src/provider/space-weather.ts`.
- **Files that keep the old path in a comment**, because the flight imports them and the plan says they are not edited: `src/physics/ephemeris-series.ts:4`, `src/physics/geodesy.ts:12`, `src/types.ts:530` and `:532`. **Also left, not named in the plan:** `src/config/satellite-spec.ts:65`, `:69` and `:93`. (That file is in the Orbit rule's paths, not the flight's import graph as far as this report checked, so these three comments are a miss, not a rule; they can be changed in a later commit.) The new files' own comments name the old path on purpose, as history: `src/astro/propagate/front.ts:3`, `activity.ts:9`, `msis-data.ts:2`.
- `tests/fixtures/` scripts that name the old path (`astro/evidence/*`, `msis/convert.py`, `msis/header.txt`, `t1/build-requests.ts.txt`) were not touched. `docs/ROADMAP-PART2-3.md` was not touched.

### Item 3: the ballistic fit (M17)

`tests/ballistic.test.ts` passes with its import path changed only (`8c4bcc8b`, 2 lines). The fit's coefficient on the Starshine sets: B = 0.009366075852 now against 0.009366074979 on the base, a relative difference of 9.3e-8 (the bound is 1e-4). The M17 run (`tests/ballistic.test.ts` with `tests/astro-propagate-mean.test.ts`: 26 tests, 2 files) passed.

### Item 4: see section 5.

### Item 5: the change map (`0e705c8d`), see section 6.

### Item 6: the size and the time, see sections 8 and 9.

### Documents (`aa6c9357`)

- `NOTICE.md`: two table rows. The solar-cycle minima row now names `src/orbit/solar-activity.ts`; the NRLMSISE-00 row names `src/astro/propagate/msis.ts` and `msis-data.ts`. The lines are **214 and 216**, not 185 and 187 as the plan says.
- `docs/PHYSICS.md`: four paths (`src/astro/propagate/`, `msis.ts`, `activity.ts` with `src/orbit/solar-activity.ts` for the measured series, `src/orbit/spacecraft.ts`).
- `docs/VALIDATION.md`: three path lines.

## 2. The test files by group (commit `8c4bcc8b`, 31 files, +174 / -261)

The 28 touched test files ran in 7 batches of 4 before item 4, with no test edited after its first failure. Result per file below; "passes" means the file had no failing test in that run.

### Group (a): the import path only

| File | Result |
|---|---|
| `tests/ballistic.test.ts` | passes |
| `tests/case-lessons.test.ts` | passes |
| `tests/case-worksheets.test.ts` | **1 fails**: 'the Long March 5B stage through a storm: the days' own flux, the quiet run within 5 % of the measured Sun's, the storm's sooner': 1.7057e-6 expected less than 1e-6 |
| `tests/d06-build-orbit-handoff.test.ts` | passes |
| `tests/d06-custom-satellite.test.ts` | passes |
| `tests/d06-satellite-area.test.ts` | passes |
| `tests/lesson-packs.test.ts` | passes |
| `tests/reentry.test.ts` | passes |
| `tests/result-slot.test.ts` | passes |
| `tests/phase4-contracts.test.ts` | passes |
| `tests/msis.test.ts` | passes |
| `tests/lunar-ephemeris.test.ts` | passes |
| `tests/fixtures/reentry/agencies.ts`, `tests/eo-sto/da67341/handoff.ts` | helpers, one import line each; used by files above |

`case-worksheets` is a group (a) file in the plan (one import line changed); its failure is a figure of the new propagator, not of the import.

### Group (b): calls adapted, nothing asserted changed

| File | Result |
|---|---|
| `tests/d06-disposal.test.ts` | passes |
| `tests/d06-satellite-model.test.ts` | passes |
| `tests/design-lessons.test.ts` | passes |
| `tests/integrator-convergence.test.ts` | **1 fails**: 'Dormand-Prince answers to its tolerance': the ratio error(1e-8) / error(1e-10) is 9.0067; the test needs at least 30 |
| `tests/lifetime-job.test.ts` | passes |
| `tests/orbit-handoff.test.ts` | passes |
| `tests/eo-phy-6/msis-order.test.ts` | **1 fails**: 'airDensity from ECI (density.ts's shared scratch input): the same': hex 3e22724b343a009b against the record's 3e22724b3440d8d1 |
| `tests/activity.test.ts` | **1 fails**: 'asks the model about the right place and time': 100.00000002390556 expected close to 100; difference 2.39e-8, bound 5e-10 |
| `tests/power.test.ts` | **1 fails**: 'is 0.4 % below the older 1367 W/m2 ...': 6 W/m2 against a bound of 1.5 (the plan expected this: lines 51-56, 1361 against 1367) |
| `tests/eclipse.test.ts` | passes |
| `tests/propagator.test.ts` | passes |
| `tests/eo-phy-6/propagator.test.ts` | **9 of 10 cases fail** bitwise, below |

`tests/eo-phy-6/propagator.test.ts`, case by case (steps are those the new core reports against the record's):
- `leo400-all-30d`: 31,192 steps against 78,649.
- `gto-sun-moon-srp-10d`: 2,569 against 5,117.
- `eccentric-untilDown`: count 144 against 143; steps 14,668 against 35,707.
- `leo400-tol1e-12-1d`: 798 against 6,578.
- `leo400-onProgress-abort`: 3,101 against 7,860.
- `inc0-plus-zero`, `inc0-minus-zero`: 971 against 2,623 each.
- `nonfinite-mass0`: count 1, steps 2; the other fields differ.
- `mean-leo300-drag-2y`: steps 542, equal; the hex differs.
- The tenth case passes.

Per the plan, group (b) failures were not edited; they go to Task 4's table.

### Group (c): tests of functions the core replaces. Proposals for the owner's signature in Task 4

Each is in the tree as committed. The old assertion, the new one, the reason:

| Test | Old | New | Reason |
|---|---|---|---|
| `tests/astro-gravity.test.ts` | imports `J3_EARTH`, `J4_EARTH`, `gravityAcceleration` from `src/physics/propagator/forces` | imports them from `tests/fixtures/astro/legacy-zonal.ts` (new, 42 lines: the two literals and the function copied unchanged); assertions unchanged | the test uses the old zonal field as an outside reference; the function is removed from `src/` |
| `tests/propagator.test.ts`, 'draws gravity from the J2-J4 potential at %j' (3 cases) and its helper `potentialGradient` | gravity against a potential by central differences | removed | `gravityAcceleration` is removed; rows B to D of `cowell: PF-16 levels A to D` in `tests/astro-propagate-cowell.test.ts` cover it |
| `tests/propagator.test.ts`, 'puts the Earth's shadow behind it' | `inShadow` cases | removed | `inShadow` is removed; `cowell: the shadow is the reference's` covers the shadow |
| `tests/propagator.test.ts`, 'drags with NRLMSISE-00's air turning with the Earth ...' | `acceleration` with drag against -1/2 rho CD (A/m)\|v_r\| v_r, to 6 places | removed | `acceleration` is removed; rows G of `cowell: PF-16 levels E and G` cover drag |
| `tests/eo-phy-6/propagator.test.ts`, 'acceleration() at z = +-0, vz = +-0' and 'acceleration() force by force ...' | hex records of `acceleration()` and `gravityAcceleration()` | both removed, with `equatorialAccelerations()` and `forceByForce()`; `ref.acceleration` and `ref.forceByForce` unused | the functions are removed; the references are re-recorded in Task 4 |
| `tests/eo-phy-6/propagator.test.ts`, (c) 'counts every case's force-model calls' | count of `acceleration()` calls through a `vi.mock` of `forces.ts` | 'counts every case's steps': the core's `steps`; `derivCalls` dropped from the record | the function and the module are gone; the count is a measure, gated on nothing |
| `tests/eclipse.test.ts`, 'agrees within 2 s a revolution in low orbit, with inShadow asserted alongside' | two checks of `inShadow` (0 disagreeing samples on one Sun; within 2 s on its own Sun) | title loses 'with inShadow asserted alongside'; `inShadow` half removed, `inSunlight` half kept; comment says where the shadow is held now | `inShadow` is removed |
| `tests/power.test.ts` | `P_SUN` from `forces.ts` | `const P_SUN = DEFAULT_CONSTANTS.radiationPressure`; lines 51-56 left failing (6 W/m2 against 1.5) | the plan says to leave them for Task 4's re-record |
| `tests/satellite-attitude.test.ts:253` | comment names `src/physics/propagator/forces.ts` | comment says the figure is the old propagator's `P_SUN` before W-O moved it to 1361 W/m2 over c; no literal changed | path only |
| `tests/activity.test.ts` | `geodetic` of the old density in the loop | `geodeticFromEcef` of the base | `geodetic` removed from `src/` |
| `tests/vostok-descent.test.ts:63`, 'is shared with the long-term propagator' | `densityGeodetic` is `geodetic` of the flight | removed; a comment says why | the new density reads the base's geodesy, not the flight's |
| `tests/i18n-worker-path.test.ts:65` | lists `src/physics/propagator/activity.ts: import('../../data/solar-daily.json')` | line removed | no worker reaches the loader after the move |

The `j3j4` label is in section 5.

### The boundary guard (`tests/propagator.test.ts`, 'imports the propagator from nothing that flies the ascent or judges the orbit')

- **The change.** The detector `source.value.includes('propagator/')` became `ASTRO_PROPAGATE.test(source.value)`, with `const ASTRO_PROPAGATE = /(^|\/)astro\/propagate(\/|$)/` (the module named with or without a trailing slash or file). The exclusion of the module's own files `!path.includes('/propagator/')` became `!path.includes('/astro/propagate/')`. The eleven classification rows now use `../astro/propagate`, `.../activity` and `.../front` paths with the same expectations (type-only and comment rows false; runtime import, `import "..."`, `export {..} from`, `export * from "../astro/propagate/"` and dynamic `import()` rows true).
- **The break, as the earlier seat reported it.** A runtime import of `'../astro/propagate'` appended to `src/physics/simulation.ts` made the test fail ("expected ['physics/simulation.ts'] to deeply equal []"). After `git checkout` it passed again. This report did not repeat the break.

## 3. Failing tests, in one list

From the mechanical run of the touched files (before item 4) and the full sweep:

1. `tests/activity.test.ts` 'asks the model about the right place and time': 100.00000002390556 close to 100; difference 2.39e-8, bound 5e-10.
2. `tests/case-worksheets.test.ts` 'the Long March 5B stage through a storm ...': 1.7057e-6 not less than 1e-6.
3. `tests/eo-phy-6/msis-order.test.ts` 'airDensity from ECI ... the same': hex 3e22724b343a009b against 3e22724b3440d8d1.
4. `tests/integrator-convergence.test.ts` 'Dormand-Prince answers to its tolerance': ratio 9.0067, needs at least 30.
5. `tests/eo-phy-6/propagator.test.ts`: 9 of 10 cases, figures in section 2.
6. `tests/power.test.ts` 'is 0.4 % below the older 1367 W/m2 ...': 6 against a bound of 1.5.

From item 4 (section 5): `tests/maneuvers.test.ts:192` and `tests/real-sky.test.ts` (one test each).

## 4. Tests that pin the readouts, before item 4

The files that pin the readouts, as the earlier seat grouped them (`tests/{applications,d07-coverage,d07-lifetime-altitude,kepler-boundary,kepler,lambert-j2,lesson-packs-design,maneuver-setup,maneuvers,orbit-playground,passes,real-sky,satellite-catalogue,budget}.test.ts`; its message says 15, the list holds 14 names), ran before the change in four batches: 44, 31, 69 and 29 tests, all 173 passing. After the change, the first batch had one failure, `tests/d07-coverage.test.ts` 'finds each approach where a slower brute force with no refinement finds it' (2.0663 not less than 1). The choice in section 5 fixed it: the five coverage-side files (applications, d07-coverage, d07-lifetime-altitude, kepler-boundary, kepler) then passed 60 of 60. The other batches ran 31 of 31, 29 of 29, and 67 of 69 with two failures that remain:
- `tests/maneuvers.test.ts:192` 'brings the perigee down to 50 km with a retrograde burn and says when it reaches 100 km': `stateOnPlan(plan, plan.entry!).alt` against `ENTRY_ALTITUDE` is 4.1296 km off (bound 0.0005). The plan predicted this: the place where the two kinds of height meet.
- `tests/real-sky.test.ts` 'writes the points of every satellite SGP4 can place, and leaves out the rest': latitude -0.24594 against -0.24743 rad, a difference of 0.0014921 rad (0.085 degrees; bound 5e-7). `skyPositions` was left spherical as the plan says, so it now differs from `skyState`'s geodetic latitude.

## 5. Item 4: heights and latitudes on the WGS-84 ellipsoid (commit `60c8f687`)

**The helper `src/orbit/ground-point.ts`** (23 lines). `groundPoint(x, y, z, theta)` turns the inertial position about z by the sidereal angle the caller has (`gmst`, `earthAngle`, or the `theta` the state carries), calls the base's `geodeticFromEcef`, and returns the geodetic latitude and height. `GEODETIC_LIMIT` = 40,000e3 m: above it (the base's stated limit) it returns today's geocentric latitude and `rm - R_EARTH`. Longitude and `theta` are untouched; no Earth orientation enters.

**Sites changed:**
- `src/orbit/kepler.ts` `stateAt`, both of its return statements (the plan's `:205` and `:214`): `lat` and `alt` from `groundPoint`.
- `src/orbit/real-sky.ts` `skyState`: from `groundPoint` with `earthAngle(jd)`; the `R_EARTH` import is dropped; the comment says "above the WGS-84 ellipsoid (above the equatorial radius beyond 40,000 km)".
- `src/orbit/maneuvers.ts` the state at the plan's entry (the lines of 488-492 in the plan): `groundPoint(st.r.x, st.r.y, st.r.z, gm)`.
- `src/orbit/applications.ts` `subSatellite`: `lat` from `groundPoint(r.x, r.y, r.z, theta)`; `lon` as before; comment updated.

**Sites left, as the plan says:** heights that describe the orbit's shape (perigee, apogee, `OrbitSample`, the re-entry lines, `lifetime-altitude.ts:97`, `kepler.ts:257`, `playground-model.ts:83` and `:262`, `maneuver-setup.ts:75` and `:93`, `maneuver-panel.ts:332`, `dom.ts:114`, `playground.ts:1024-1030` and `:1126`); the spherical geometry of `ground-track.ts`, `overflights.ts:71`, `sensors.ts:81-88`, `applications.ts:186`, `:208`, `:215`, `disposal.ts:16`; the subsolar latitude of `ground-track.ts:157`; `real-sky.ts` `skyPositions` (`:114-123`). These line numbers are the plan's, not re-checked here.

**Readers of the moved latitude and height** (from the earlier seat's grep):
- `src/orbit/applications-setup.ts:121` `eoReport`: `h = max(1, s.alt)` (swath and ground sample distance).
- the ground-track UI, `src/ui/orbit/ground-track.ts:214`, `:218`, `:234`, `:271`, `:288`, through the sky panel's and the playground's states.
- `src/ui/orbit/sky-panel.ts:463`, `:474` (`reachEdges(top.alt)`), `:487`, `:1481`, `:1655`, `:1657`.
- `src/ui/orbit/playground.ts:1375`, `:1402`, `:1406`.
- `src/orbit/coverage.ts`, through `groundTrack()` (below).

**The choice for the orchestrating session to confirm.** `groundTrack()` in `src/orbit/kepler.ts` returned `s.lat` of each state. Its one reader is `src/orbit/coverage.ts`, which treats each point as a direction from the Earth's centre in spherical geometry. With `stateAt`'s latitude geodetic, `d07-coverage` failed (2.0663 not less than 1). The change makes `groundTrack()` return the geocentric latitude, `asin(r.z / |r|)`, and its comment says so (the height stays the state's, WGS-84). `coverage.ts` is unchanged and its pinned figures do not move: applications, d07-coverage, d07-lifetime-altitude, kepler-boundary and kepler pass, 60 of 60. The alternative is to convert in `coverage.ts` and re-pin. **This is a choice the plan did not state; the orchestrating session confirms or reverses it.**

**The label drafts** (keys unchanged; `pg.f.altNow`, `pg.f.latlon`, `life.f.j3j4`; `src/i18n/{en,ru,th}.ts`). The owner's wording replaces them before the merge.

| Key | Language | Old | Draft |
|---|---|---|---|
| `pg.f.altNow` | en | Altitude | Altitude above the WGS-84 ellipsoid (above 40,000 km: above the equatorial radius) |
| `pg.f.altNow` | ru | Высота | Высота над эллипсоидом WGS-84 (выше 40 000 км: над экваториальным радиусом) |
| `pg.f.altNow` | th | ความสูง | ความสูงเหนือทรงรี WGS-84 (เกิน 40,000 กม.: เหนือรัศมีศูนย์สูตร) |
| `pg.f.latlon` | en | Under the satellite | Under the satellite (WGS-84 latitude; above 40,000 km: geocentric) |
| `pg.f.latlon` | ru | Подспутниковая точка | Подспутниковая точка (широта WGS-84; выше 40 000 км: геоцентрическая) |
| `pg.f.latlon` | th | จุดใต้ดาวเทียม | จุดใต้ดาวเทียม (ละติจูด WGS-84; เกิน 40,000 กม.: ละติจูดจากศูนย์กลางโลก) |
| `life.f.j3j4` | en | Pear shape and beyond (J3, J4) | Pear shape and beyond (the field beyond J2, to degree and order 20) |
| `life.f.j3j4` | ru | Грушевидность и выше (J3, J4) | Грушевидность и выше (поле сверх J2, до степени и порядка 20) |
| `life.f.j3j4` | th | รูปทรงลูกแพร์และพจน์สูงกว่า (J3, J4) | รูปทรงลูกแพร์และพจน์สูงกว่า (สนามโน้มถ่วงเหนือ J2 ถึงดีกรีและออร์เดอร์ 20) |

The Thai drafts say: altitude above the WGS-84 ellipsoid (beyond 40,000 km: above the equatorial radius); the point under the satellite (WGS-84 latitude; beyond 40,000 km: latitude from the Earth's centre); pear shape and higher terms (the gravity field beyond J2 up to degree and order 20).

## 6. The change map (commit `0e705c8d`)

The diff to `scripts/verification/change-map.json`:
- **New rule `astro-propagate`.** Paths: `src/astro/propagate/**` and eight base files the propagator imports, followed through the base: `src/astro/base/{egm2008-20,frames,geodesy,gravity,nutation-2000b,sun-moon-tables,sun-moon,time}.ts`. Checks: `@app-build`, and the `orbit` rule's `unit` list (46 entries) and `heavy` list (`tests/heavy/screening-filter.test.ts`, `custom-satellite-sixdof.test.ts`, `reentry-agencies.test.ts`), equal to the orbit rule's.
- **The `orbit` rule's unit list is widened** with `tests/eo-phy-6/*.test.ts`, `tests/integrator-convergence.test.ts`, `tests/lifetime-job.test.ts`, `tests/design-lessons.test.ts`, `tests/recheck*.test.ts`, `tests/lunar-ephemeris.test.ts` and the four lesson-pack files (`lesson-pack-format`, `lesson-pack-names`, `lesson-packs-design`, `lesson-packs`). Ten entries are added in all.
- **The `astro` rule's text** changed from "the new physics base, not yet called by the app ... Its own tests only; the pull request that switches a caller widens this rule" to say it is the physics base (`src/astro/base`) and the long-term propagator built on it (`src/astro/propagate`), called by the Orbit section since W-O, whose changes also select the Orbit checks.

One new test in `tests/verification/change-map.test.mjs` ('the propagator and the base files it imports select the Orbit rule's unit and heavy files (S20 5.3)') holds the two lists equal, requires the named base files to be tracked, and selects five named checks from a change to `src/astro/propagate/core.ts` and `src/astro/base/geodesy.ts`. `node --test tests/verification/change-map.test.mjs`: 15 pass, 0 fail (rerun for this report).

**`select-checks` on this branch selects the full set** (`0d6947ca..HEAD`, 80 changed paths; 383 unit files, 54 browser, 34 heavy, 6 sixdof-fleet). Two causes:
1. `src/data/satellite-templates.ts` and `src/physics/lifetime*.ts` (`lifetime-job.ts`) match the `physics-shared` rule.
2. `tests/eo-sto/da67341/handoff.ts` matches no rule, so the fallback selects the full set (`fallbackFiles: 1`).

## 7. Checks run at the end of the earlier seat's work

- `tsc --noEmit -p .`: clean.
- `tests/repo-hygiene`, `tests/architecture`, `tests/i18n`: 35 of 35 pass.
- `node --test tests/verification/change-map.test.mjs`: 15 of 15 (and again for this report).

## 8. The size (`npx vite build`, then `npm run budget`; base `6121b044`, head `bf1b900f` before this report's commits)

`budgets.json` is not changed. Sizes are in kB of 1,000 bytes, as the script prints them. **The budget fails on the head: three groups are over their ceilings.**

| Group | Base kB | Head kB | Difference kB | Ceiling kB | Head status |
|---|---:|---:|---:|---:|---|
| `index-*.js` | 2109.1 | 2113.0 | +3.9 | 2151.5 | ok |
| `index-*.css` | 182.0 | 182.0 | +0.0 | 182.5 | ok |
| `flight.worker-*.js` | 4.5 | 4.5 | +0.0 | 5.0 | ok |
| `tune.worker-*.js` | 0.3 | 0.3 | +0.0 | 1.0 | ok |
| `monte-carlo.worker-*.js` | 0.3 | 0.3 | +0.0 | 1.0 | ok |
| `ratings.worker-*.js` | 0.3 | 0.3 | +0.0 | 1.0 | ok |
| `readiness.worker-*.js` | 0.3 | 0.3 | +0.0 | 1.0 | ok |
| `reentry.worker-*.js` | 0.2 | 0.2 | +0.0 | 1.0 | ok |
| `lifetime.worker-*.js` | 0.3 | 0.3 | +0.0 | 1.0 | ok |
| `screening.worker-*.js` | 0.3 | 0.3 | +0.0 | 1.0 | ok |
| `attitude-tune.worker-*.js` | 0.3 | 0.3 | +0.0 | 1.0 | ok |
| `recheck.worker-*.js` | 0.3 | 0.3 | +0.0 | 1.0 | ok |
| `lifetime-altitude.worker-*.js` | 0.3 | 0.3 | +0.0 | 1.0 | ok |
| `requirement-trades.worker-*.js` | 0.3 | 0.3 | +0.0 | 1.0 | ok |
| `other chunks` | 2240.0 | 2278.0 | +38.0 | 2241.0 | FAIL |
| `precache` | 12294.8 | 12337.4 | +42.6 | 12576.0 | ok |
| `precache code` | 11176.1 | 11218.6 | +42.5 | 11177.0 | FAIL: code ceiling |
| `precache data/` | 1118.8 | 1118.8 | +0.0 | 1399.0 | ok |
| `author-view-*.js` | 26.4 | 26.4 | +0.0 | 26.5 | ok |
| `check-view-*.js` | 11.5 | 11.5 | +0.0 | 12.0 | ok |
| `workspace-content-*.js` | 33.9 | 33.9 | +0.0 | 35.0 | ok |
| `workspace-content-*.css` | 4.8 | 4.8 | +0.0 | 5.0 | ok |
| `structure-*.js` | 292.9 | 292.9 | +0.0 | 293.0 | ok |
| `structure-*.css` | 27.0 | 27.0 | +0.0 | 27.0 | ok |
| `structure-en-*.js` | 66.5 | 66.5 | +0.0 | 67.0 | ok |
| `structure-ru-*.js` | 106.2 | 106.2 | +0.0 | 107.0 | ok |
| `ru-*.js` | 598.0 | 598.3 | +0.3 | 599.0 | ok |
| `th-*.js` | 764.0 | 764.4 | +0.4 | 764.0 | FAIL |

Over the ceiling on the head: `other chunks` by 37.0 kB, `precache code` by 41.6 kB (the script's 'code ceiling' failure), `th-*.js` by 0.4 kB. `index-*.js` grows by 3.9 kB and stays 38.5 kB under its ceiling. `ru-*.js` grows by 0.3 kB and stays under. `precache` as a whole stays 238.6 kB under, because the data part has 280.2 kB of room.

### The chunks that hold `src/astro/propagate/`

Found by building the head once more with source maps (outside `dist`, not kept). Exactly one chunk holds the module:

| Chunk | Bytes on the head | Holds | Bytes on the base |
|---|---:|---|---:|
| `assets/propagate-DKcI6iY4.js` | 77,520 | `activity`, `msis-data`, `msis`, `density`, `dop853`, `environment`, `shadow`, `core`, `front` (`index.ts` is a re-export and holds no code) | `propagate-CbQO5pLA.js`, 41,963 |

It is a shared chunk of the initial load (it is in the script's initial-load list). Its growth is +35,557 bytes.

### What shrank because the old folder was deleted

The base's `propagate-CbQO5pLA.js` (41,963 bytes) held `src/physics/propagator/{msis-data,msis,density,activity,forces,propagate}.ts`; the base's `disposal-amcBs6dy.js` held `src/physics/propagator/spacecraft.ts`. On the head those six files are gone and `propagate-DKcI6iY4.js` holds the module above, so the +35,557 bytes is already net of the deletion. The new core files `dop853`, `environment`, `shadow`, `core` and `front` replace the old `forces` and `propagate`; `msis` and `msis-data` are byte-for-byte copies and move unchanged. The loaders (`solar-activity.ts`) and `spacecraft.ts` now sit in `src/orbit/`; this report did not trace which chunk holds them on the head.

### All chunk differences of the build (by name without the hash, bytes)

| Chunk | Base | Head | Difference |
|---|---:|---:|---:|
| `propagate` | 41,963 | 77,520 | +35,557 |
| `ephemeris-series` (new chunk) | 0 | 1,355 | +1,355 |
| `coverage` | 21,073 | 22,306 | +1,233 |
| `geodesy` | 1,882 | 583 | -1,299 |
| `simulation` | 427,232 | 427,758 | +526 |
| `recheck` | 707,877 | 708,173 | +296 |
| `kepler` | 5,525 | 5,764 | +239 |
| `profile-menu` | 48,540 | 48,582 | +42 |
| `disposal` | 12,841 | 12,872 | +31 |
| `real-sky` | 2,344 | 2,328 | -16 |
| `reentry-job` | 2,314 | 2,330 | +16 |
| `reentry` | 1,296 | 1,286 | -10 |
| `lifetime-altitude` | 9,889 | 9,898 | +9 |
| `recorder` | 13,176 | 13,171 | -5 |
| `requirement-trades` | 7,794 | 7,795 | +1 |
| `index` (own group) | 2,109,138 | 2,112,980 | +3,842 |
| `ru` (own group) | 598,002 | 598,250 | +248 |
| `th` (own group) | 763,986 | 764,352 | +366 |
| `lifetime.worker` (own group) | 300 | 310 | +10 |

The chunks in the `other chunks` group (every row above except `index`, `ru`, `th`, `lifetime.worker`) sum to +37,975 bytes, which is the group's +38.0 kB. The precache lists 101 files on the head against 100 on the base (the new `ephemeris-series` chunk).

### `npm run budget`, base (`6121b044`)

```

> orbitlab@0.1.0 budget
> node scripts/bundle-budget.mjs

group                           size kB  budget kB  overrun kB
------------------------------  -------  ---------  ----------  --
index-*.js                       2109.1     2151.5       -42.4  ok
index-*.css                       182.0      182.5        -0.5  ok
flight.worker-*.js                  4.5        5.0        -0.5  ok
tune.worker-*.js                    0.3        1.0        -0.7  ok
monte-carlo.worker-*.js             0.3        1.0        -0.7  ok
ratings.worker-*.js                 0.3        1.0        -0.7  ok
readiness.worker-*.js               0.3        1.0        -0.7  ok
reentry.worker-*.js                 0.2        1.0        -0.8  ok
lifetime.worker-*.js                0.3        1.0        -0.7  ok
screening.worker-*.js               0.3        1.0        -0.7  ok
attitude-tune.worker-*.js           0.3        1.0        -0.7  ok
recheck.worker-*.js                 0.3        1.0        -0.7  ok
lifetime-altitude.worker-*.js       0.3        1.0        -0.7  ok
requirement-trades.worker-*.js      0.3        1.0        -0.7  ok
other chunks                     2240.0     2241.0        -1.0  ok
precache                        12294.8    12576.0      -281.2  ok
precache code                   11176.1    11177.0        -0.9  ok
precache data/                   1118.8     1399.0      -280.2  ok
author-view-*.js                   26.4       26.5        -0.1  ok
check-view-*.js                    11.5       12.0        -0.5  ok
workspace-content-*.js             33.9       35.0        -1.1  ok
workspace-content-*.css             4.8        5.0        -0.2  ok
structure-*.js                    292.9      293.0        -0.1  ok
structure-*.css                    27.0       27.0        -0.0  ok
structure-en-*.js                  66.5       67.0        -0.5  ok
structure-ru-*.js                 106.2      107.0        -0.8  ok
ru-*.js                           598.0      599.0        -1.0  ok
th-*.js                           764.0      764.0        -0.0  ok
(100 files precached, manifest 0a5a220edd86fc; 11176.1 kB code + 1118.8 kB under data/, data baseline 1126.9 kB)
report only, no ceilings (M-PLAN-020): each file compressed alone, gzip -9 and brotli q11; JPEG, PNG and other compressed media at raw size
group                           files   raw kB  gzip kB  brotli kB
------------------------------  -----  -------  -------  ---------
index-*.js                          1   2109.1    627.7      507.2
index-*.css                         1    182.0     35.5       30.1
flight.worker-*.js                  1      4.5      1.7        1.6
tune.worker-*.js                    1      0.3      0.2        0.2
monte-carlo.worker-*.js             1      0.3      0.2        0.2
ratings.worker-*.js                 1      0.3      0.2        0.2
readiness.worker-*.js               1      0.3      0.2        0.2
reentry.worker-*.js                 1      0.2      0.2        0.2
lifetime.worker-*.js                1      0.3      0.2        0.2
screening.worker-*.js               1      0.3      0.2        0.2
attitude-tune.worker-*.js           1      0.3      0.2        0.2
recheck.worker-*.js                 1      0.3      0.2        0.2
lifetime-altitude.worker-*.js       1      0.3      0.2        0.2
requirement-trades.worker-*.js      1      0.3      0.2        0.2
other chunks                       42   2240.0    717.4      601.7
precache                          100  12294.8   6471.6     6077.3
precache code                      97  11176.1   6294.1     5944.4
precache data/                      3   1118.8    177.5      132.9
author-view-*.js                    1     26.4      7.3        6.5
check-view-*.js                     1     11.5      4.0        3.6
workspace-content-*.js              1     33.9     10.7        9.6
workspace-content-*.css             1      4.8      1.4        1.2
structure-*.js                      1    292.9     81.3       69.6
structure-*.css                     1     27.0      5.9        5.3
structure-en-*.js                   1     66.5     20.7       17.8
structure-ru-*.js                   1    106.2     26.5       22.3
ru-*.js                             1    598.0    153.2      118.0
th-*.js                             1    764.0    146.6      112.3
initial load                       33   3779.6   1154.1      952.5
textures                            6   3789.4   3789.4     3789.4
(initial load: index.html, assets/index-CSN0ZrOf.js, assets/vec3-CdTqhL5o.js, assets/orbital-D7cQhzAg.js, assets/geodesy-w8kyl8zV.js, assets/propagate-CbQO5pLA.js, assets/mission-C2EdtGF2.js, assets/linear-CrzKLCII.js, assets/simulation-Bcfdz_PB.js, assets/orbits-Cu5l1aF8.js, assets/kepler-DrGOi3jV.js, assets/disposal-amcBs6dy.js, assets/sgp4-BOyiors1.js, assets/reentry-Uwv6lLMC.js, assets/real-sky-SQ7LxW2S.js, assets/coverage-Cvmwmt5I.js, assets/vehicle-spec-C5yxX8Td.js, assets/csv-text-BGw4PdEG.js, assets/recheck-XW3Pf7Aw.js, assets/download-zwPkOCMk.js, assets/verdict-core-CT-rg2GO.js, assets/lifetime-altitude-CUz_tjMp.js, assets/autotune-Yu9XOqwA.js, assets/attitude-tune-job-hvlstZZs.js, assets/monte-carlo-DJaYlO_W.js, assets/readiness-core-c9RLKDRo.js, assets/ratings-budget-C2FbB5dk.js, assets/requirement-trades-E4Z-X71E.js, assets/screening-job-uMJMjVgS.js, assets/reentry-job-uZgg_B2m.js, assets/text-Cd2A2lmS.js, assets/recorder-Br92cwzR.js, assets/index-AVUtvM6b.css)
bundle budget: ok
```

### `npm run budget`, head (`bf1b900f`)

```

> orbitlab@0.1.0 budget
> node scripts/bundle-budget.mjs

group                           size kB  budget kB  overrun kB
------------------------------  -------  ---------  ----------  ------------------
index-*.js                       2113.0     2151.5       -38.5  ok
index-*.css                       182.0      182.5        -0.5  ok
flight.worker-*.js                  4.5        5.0        -0.5  ok
tune.worker-*.js                    0.3        1.0        -0.7  ok
monte-carlo.worker-*.js             0.3        1.0        -0.7  ok
ratings.worker-*.js                 0.3        1.0        -0.7  ok
readiness.worker-*.js               0.3        1.0        -0.7  ok
reentry.worker-*.js                 0.2        1.0        -0.8  ok
lifetime.worker-*.js                0.3        1.0        -0.7  ok
screening.worker-*.js               0.3        1.0        -0.7  ok
attitude-tune.worker-*.js           0.3        1.0        -0.7  ok
recheck.worker-*.js                 0.3        1.0        -0.7  ok
lifetime-altitude.worker-*.js       0.3        1.0        -0.7  ok
requirement-trades.worker-*.js      0.3        1.0        -0.7  ok
other chunks                     2278.0     2241.0       +37.0  FAIL
precache                        12337.4    12576.0      -238.6  ok
precache code                   11218.6    11177.0       +41.6  FAIL: code ceiling
precache data/                   1118.8     1399.0      -280.2  ok
author-view-*.js                   26.4       26.5        -0.1  ok
check-view-*.js                    11.5       12.0        -0.5  ok
workspace-content-*.js             33.9       35.0        -1.1  ok
workspace-content-*.css             4.8        5.0        -0.2  ok
structure-*.js                    292.9      293.0        -0.1  ok
structure-*.css                    27.0       27.0        -0.0  ok
structure-en-*.js                  66.5       67.0        -0.5  ok
structure-ru-*.js                 106.2      107.0        -0.8  ok
ru-*.js                           598.3      599.0        -0.8  ok
th-*.js                           764.4      764.0        +0.4  FAIL
(101 files precached, manifest 0f750d3f4b4e56; 11218.6 kB code + 1118.8 kB under data/, data baseline 1126.9 kB)
bundle budget: precache code is 11218.6 kB, over its code ceiling of 11177.0 kB by 41.6 kB: code may not raise it without a named offset (D-38, budgets.json _notes)
report only, no ceilings (M-PLAN-020): each file compressed alone, gzip -9 and brotli q11; JPEG, PNG and other compressed media at raw size
group                           files   raw kB  gzip kB  brotli kB
------------------------------  -----  -------  -------  ---------
index-*.js                          1   2113.0    629.3      508.7
index-*.css                         1    182.0     35.5       30.1
flight.worker-*.js                  1      4.5      1.7        1.6
tune.worker-*.js                    1      0.3      0.2        0.2
monte-carlo.worker-*.js             1      0.3      0.2        0.2
ratings.worker-*.js                 1      0.3      0.2        0.2
readiness.worker-*.js               1      0.3      0.2        0.2
reentry.worker-*.js                 1      0.2      0.2        0.2
lifetime.worker-*.js                1      0.3      0.2        0.2
screening.worker-*.js               1      0.3      0.2        0.2
attitude-tune.worker-*.js           1      0.3      0.2        0.2
recheck.worker-*.js                 1      0.3      0.2        0.2
lifetime-altitude.worker-*.js       1      0.3      0.2        0.2
requirement-trades.worker-*.js      1      0.3      0.2        0.2
other chunks                       43   2278.0    734.5      615.9
precache                          101  12337.4   6490.5     6093.1
precache code                      98  11218.6   6313.0     5960.2
precache data/                      3   1118.8    177.5      132.9
author-view-*.js                    1     26.4      7.3        6.5
check-view-*.js                     1     11.5      4.0        3.6
workspace-content-*.js              1     33.9     10.7        9.6
workspace-content-*.css             1      4.8      1.4        1.2
structure-*.js                      1    292.9     81.3       69.6
structure-*.css                     1     27.0      5.9        5.3
structure-en-*.js                   1     66.5     20.7       17.8
structure-ru-*.js                   1    106.2     26.5       22.3
ru-*.js                             1    598.3    153.2      118.1
th-*.js                             1    764.4    146.7      112.3
initial load                       34   3821.5   1172.8      968.2
textures                            6   3789.4   3789.4     3789.4
(initial load: index.html, assets/index-c3n7gLbq.js, assets/vec3-CdTqhL5o.js, assets/orbital-D7cQhzAg.js, assets/ephemeris-series-DL8NVxFV.js, assets/mission-C2EdtGF2.js, assets/geodesy-DVUQ1FMN.js, assets/propagate-DKcI6iY4.js, assets/orbits-Cu5l1aF8.js, assets/kepler-BST_kcNY.js, assets/disposal-D9jKe2Wx.js, assets/sgp4-BOyiors1.js, assets/reentry-BUkQZ6hU.js, assets/real-sky-DDDdHWVZ.js, assets/coverage-ZyQtjYhx.js, assets/linear-CrzKLCII.js, assets/simulation-B-SPfcJL.js, assets/vehicle-spec-nSya8lVT.js, assets/csv-text-BGw4PdEG.js, assets/recheck-U6qLXt6M.js, assets/download-LR7Fo5-6.js, assets/verdict-core-CytHONIb.js, assets/lifetime-altitude-JWrU5dTD.js, assets/autotune-c2QTVItr.js, assets/attitude-tune-job-hvlstZZs.js, assets/monte-carlo-DbZti6WK.js, assets/readiness-core-CsxF-IF-.js, assets/ratings-budget-DklUR2B2.js, assets/requirement-trades-DUGgHwRm.js, assets/screening-job-CP7BFJtN.js, assets/reentry-job-C0aZNy9L.js, assets/text-C-7TflER.js, assets/recorder-BxUsevu1.js, assets/index-AVUtvM6b.css)
bundle budget: FAILED. A ceiling is raised only with the reason written in budgets.json _notes.
```

## 9. The time

`tests/fixtures/astro/evidence/wo-time/time-c02.mjs` ran without a fix. It posts case C02 (circular 300 km orbit at 51.6 degrees, 2026-09-21, all six forces, the NAPA-2 craft, the measured Sun, Cowell, 25 years, 600 samples requested) to `src/physics/lifetime.worker.ts` served by the development server, in one page, three runs, each in a new worker after a one-day warm-up. The time is from the post to the answer. The base was served from a detached checkout of `6121b044` with `--tolerance 1e-9`; the head from the branch with no tolerance (so 1e-13). Each server was stopped after its run. Both runs were on the same machine, one after the other, with nothing else running. The outputs are `tests/fixtures/astro/evidence/wo-time/base.txt` and `head.txt` (commit `8f840773`).

| Run | Base, time from post to answer | Base lifetime, steps | Head, time from post to answer | Head lifetime, steps |
|---|---:|---|---:|---|
| 1 | 3.42 s | 33.283 d, 56,676 steps | 8.23 s | 33.242 d, 35,758 steps |
| 2 | 3.32 s | 33.283 d, 56,676 steps | 8.45 s | 33.242 d, 35,758 steps |
| 3 | 3.38 s | 33.283 d, 56,676 steps | 8.58 s | 33.242 d, 35,758 steps |
| **Median** | **3.38 s** | | **8.45 s** | |

- The head takes 2.5 times the base's time (8.45 / 3.38), with 63 % of its steps (35,758 / 56,676): about 236 microseconds a step against 60.
- The cold start (worker start to the one-day answer) was 0.15 to 0.20 s on the base and 0.32 s on the head.
- Both runs ended at re-entry after 33 days, so each returned 4 samples, not 600.
- The base's page logged one console error, a 404 for a resource (not identified); the head's logged none.
- No bound is set on the time and no digest is checked. The figures go to the owner with the re-record table.

## 10. The full unit sweep

The sweep was stopped by the orchestrating session after 7 batches. Those batches ran 7,116 tests by the sum of their summary lines (123, 83, 69, 100, 6,496, 95 and 150; the brief said 7,117), of which 2 failed: `tests/activity.test.ts` 'asks the model about the right place and time' (batch 1) and `tests/case-worksheets.test.ts` 'the Long March 5B stage through a storm ...' (batch 6), both listed in section 3. An eighth batch had begun and was not finished. CI runs the full set.

## 11. Untrue in the plan, or not as written

- `NOTICE.md`'s lines are 214 and 216, not 185 and 187.
- `tests/case-worksheets.test.ts` is a group (a) file in the plan (import path only); it has a failing test, which is a figure of the new propagator.
- Plan item 2 expects the old folder to go "when nothing in `src/` imports it"; so it did. The plan's list of comments to leave did not include `src/config/satellite-spec.ts:65`, `:69` and `:93`, which still name the old path (section 1).
- `groundTrack()` was not in the plan's item 4; it had to return the geocentric latitude to keep `coverage.ts` and its pinned figures where they are (section 5).
- The plan expects one pinned failure in item 4 (`maneuvers.test.ts:192`); there are two, the second being `real-sky.test.ts` 'writes the points of every satellite SGP4 can place ...' (section 4).
- The plan says any growth of a size group fails the budget; it does, in three groups (section 8), including `th-*.js` by 0.4 kB, which is the label drafts' Thai text (366 bytes in `th`), not the propagator.

## The orchestrating session's notes after the independent review (2026-11-30)

An independent review of Task 3 and of Task 2's fix rounds, at `c40b2ebe`, found nothing blocking. It found no wrong result, no unplanned change of behaviour, no assertion loosened or removed outside the plan's list, and no edited flight or base file. It ran the boundary guard's break again with a file import (`../astro/propagate/front`) in place of the folder, and the guard caught it. These notes correct or complete this report where the review found it short:

- **`NOTICE.md`'s line numbers.** The plan's `NOTICE.md:185` and `:187` were right on the base commit. Task 2's new entry moved them to 214 and 216. The plan was not untrue.
- **"+35,557 B net of the deletion".** The base's `propagate` chunk also held the activity loaders, which now sit in another chunk not traced here. So the module's own growth against the old propagator is not exactly 35,557 B. The group totals in the budget output are right as given.
- **Step counts in the browser.** The head's C02 run in the lifetime worker took 35,758 steps (`wo-time/head.txt`), and Task 2's run of the same case in Node took 35,756. The lifetime is 33.242 d in both. The cause is not established. A likely one is that the browser's and Node's `Math` functions differ in their last bits, so a step's error estimate can fall on the other side of 1. The new propagator's figures are therefore not identical between the browser and Node. Today's were not checked for this either.
- **Not covered here, and found by the review:**
  - **The height readout jumps** by up to about 21 km × sin²(latitude), and the latitude by a few hundredths of a degree, where it crosses 40,000 km (`src/orbit/ground-point.ts:20`). This goes to the owner with the labels' wording.
  - **A cost not measured:** `groundTrack()` now runs the geodetic iteration in `stateAt` and then replaces its latitude with the geocentric one.
  - **More readers of the geodetic latitude:** `src/ui/orbit/ground-track.ts:65` and `:207-209` (the swath edges) read it too.
  - **Not run in the stopped sweep:** `tests/recheck.test.ts`. CI runs it.
  - **No per-file diffs:** this report does not give one for each file of groups (a) and (b). `git show 264a18e4 8c4bcc8b` gives them.
- **The review's small code points.** Task 2's third round fixed them (see `W-O-task2.md`): `msis-data.ts` is byte-for-byte again, an ignored `onState` at a start below the line is honoured, and the "J2–J4" comments are corrected.
- **`docs/PHYSICS.md`.** It now gives the new paths with the old model's description. It is rewritten before the merge, as part of Task 4.
