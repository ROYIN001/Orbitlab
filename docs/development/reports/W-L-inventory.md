# W-L inventory: today's Launch-side code, read before the switch is planned

> **What this is.** A read-only inventory made on 2026-12-01 for the work plan of W-L (plan [S20](../plan/S20-physics-foundation.md) §5.3, the W-L row at `:179` and "Where W-L stands" at `:192-198`), on main at `d61d9654` (W-O merged, PR #287). Nothing in the repository was edited, built or tested to make it. One reader with no part in the track wrote it from a list of seven questions. It has not had an independent review, and its last section lists what it did not establish. It is written in the form of [W-O-inventory](W-O-inventory.md).
>
> **What was run.** Reads, `grep`, and three read-only commands: `node scripts/verification/select-checks.mjs --files <path>` (it only reads `change-map.json` and lists tests), the D-64 list hash of `HANDOVER-K2.md:351-357` at `d61d9654`, and `git merge-tree --write-tree` in a throwaway bare clone outside the repository (the worktree is a shallow clone, so the merge base of the parked branch could not be found in it). The parked branches were fetched into that clone only.
>
> **The import graph** it cites ("graph") came from a script that was not committed, made as W-O's was: a parse by regular expressions of every `import … from`, `export … from`, side-effect `import '…'`, `import()` and `new URL(…, import.meta.url)` in `src/**/*.ts` (610 files), relative specifiers only, resolved to `.ts` or `index.ts`; type-only imports (`import type`, or a specifier list that is all `type`) kept apart and not followed. One specifier did not resolve (`src/ui/dialogs.ts` → `docs/SIXDOF-VEHICLE-DATA.md?url`). Its limits are in §7.

---

## 1. The Launch seams of the W-L row

### 1.0 What the base offers (`src/astro/base/`, on main)

| File | Lines | Exports a Launch seam could use (line) |
|---|---|---|
| `time.ts` | 173 | `Jd2` (:24), `jd2` (:36), `taiMinusUtc` (:90), `utcToTai`/`utcToTt` (:102, :122), `tdbMinusTt` (:130), `utcToUt1` (:137), `eopAt` (:161) |
| `frames.ts` | 361 | `State` (:45), `EARTH_ROTATION_RATE = 7.292115146706979e-5` (:48), `biasPrecessionNutation(tt)` (:178), `greenwichSiderealTime(ut1)` (IAU 2000B, :244), `gmst1982(ut1)` (:250), `polarMotion` (:260), `framesAt(utc, eop)` (:270), `gcrfToItrfState`/`itrfToGcrfState` (:301, :311), `rswBasis`, `lvlhBasis`, `azElRange` (:334-348) |
| `geodesy.ts` | 78 | `V3 {x,y,z}` (:6), `WGS84_A/F/B/E2` (:10-13), `geodeticFromEcef` (:25), `ecefFromGeodetic` (:46), `ellipsoidNormal` (the plumb line's ellipsoid normal, :58), `enuBasis` (:64), `normalGravity` (Somigliana, scalar, on the ellipsoid, :75) |
| `gravity.ts` | 130 | `GravityField` (:12), `zonalField(gm, radius, j)` (:27), `fieldAcceleration(f, r, degree?, order?)` (Earth-fixed input, :83), `fieldPotential` (:119) |
| `egm2008-20.ts` | 101 | `EGM2008_20 = { gm: 3.986004415e14, radius: 6378136.3, degree: 20 }` (:101) |
| `sun-moon.ts` | 429 | `AU = 149597870700` (:29), `moonState(tt)` (:406), `earthMoonBarycentreState` (:412), `sunState(tt)` (:418): GCRF, TT |
| `kepler.ts` | 110 | `keplerUniversal(s, dt, mu)` (:52) |

Facts that apply to every row below:

- **No file the flight simulation reaches imports `src/astro`.** The graph from `src/physics/simulation.ts` reaches 97 files (88 under `src/physics/`, 9 under `src/data/`), none under `src/astro/` (§2.2).
- **`keplerUniversal`, `fieldAcceleration`, `ecefFromGeodetic`, `ellipsoidNormal`, `enuBasis`, `normalGravity`, `greenwichSiderealTime`, `gmst1982` and `sunState` have no caller in `src/` outside `src/astro/`** (grep). Inside it, `src/astro/propagate/` calls `EGM2008_20` (`core.ts:22`, `front.ts:28`), `framesAt`/`EARTH_ROTATION_RATE` (`core.ts:23`, `front.ts:29`), `sunState`/`moonState` (`environment.ts:21`). The Orbit side calls `geodeticFromEcef` (`src/orbit/ground-point.ts:10`, added by W-O) and `jd2` (eleven files, §2.3).
- **Vectors and dates differ.** The flight uses `Vec3` of `src/physics/vec3.ts` and one-number UTC Julian dates (`orbital.ts:228` `julianDate`; `simulation.ts:1595-1597`); the base uses `{x,y,z}` and `Jd2`.
- **The base is compared with the flight's modules in its own tests:** `tests/astro-gravity.test.ts:13, :128-131` (`zonalField(MU_EARTH, R_EARTH, [J2_EARTH])` equal to `gravityJ2` within 1e-13), `tests/astro-geodesy.test.ts:9, :61-68` (`geodeticFromEcef` against `physics/geodesy.ts` `geodetic` within 1e-9 rad and 1e-3 m below 2,000 km), `tests/astro-kepler.test.ts:10, :126-138` (`keplerUniversal` against `propagateKepler` for 240 elliptic cases, 0.5 m and 5e-4 m/s). Deleting a flight module breaks the import of the matching test.
- **S20's anti-goal** (`S20-physics-foundation.md:63`): "Two physics bases remain in the code after W-L, the last switch."

### 1.1 J2 in point-mass ascent and coasts (M-PHYSICS-023; D-51)

Registry `docs/development/registry.tsv:275` (title cut at 140 characters in the file): "Point-mass ascent flies spherical gravity while six-DOF uses J2 (~0.5 % g, ~8 m/s per 500 s): state the offset in every two-model comparison". Package R4.2; D-51 in `plan/data/decisions.tsv:25`; the owner's "ทำพร้อมกัน" and, for coasts, "ใส่เข้าไปด้วยเอาให้สมจริงที่สุด" (`docs/DECISIONS.md:239`, `:250`).

The field: `src/physics/gravity.ts` (24 lines): `gravity(r, mu)` (:5, central), `gravityJ2(r, mu)` (:12, central + J2 with `J2_EARTH`, `R_EARTH`, `MU_EARTH`).

| Site | What it flies today |
|---|---|
| `src/physics/simulation.ts:1144` | point-mass powered ascent: `pointMassAcceleration(…, area, false, …)` → `gravity(r)` (`sim/forces.ts:25`) |
| `simulation.ts:1094`, `:1139-1140` | point-mass coast above 140 km with no thrust and not in `'ascent'`: `propagateKepler(s.r, s.v, dt)` |
| `simulation.ts:1374` | point-mass orbit (`stepOrbit`): `pointMassAcceleration(…, true, cd)` → `gravityJ2` |
| `simulation.ts:1211` | EOM record's `gravityAccel`: six-DOF's own, else `gravityJ2` on a held coast, else `gravity(s.r)` |
| `src/physics/sim/burns.ts:392`, `:561`, `:973` | burn forecasts: `propagateJ2Coast` with six-DOF, `propagateKepler` in point mass (`:392`); `:561`, `:973` `propagateKepler` |
| `src/physics/sim/debris.ts:547`, `:810` | point-mass debris under thrust/drag: `useJ2 = false`; `:730` orbital debris `propagateKepler`; `:310`, `:319` return-guidance model `j2: true` / `j2: !!this.sim.rigidRuntime` |
| `src/physics/sim/return-guidance.ts:168` | `model.j2 ? gravityJ2 : gravity` |
| `src/physics/sim/ship-descent.ts:435` | `gravity(r)` |
| `src/physics/frame.ts:899` | replay interpolation of a point-mass coast: `propagateKepler` |
| Already J2 | six-DOF `rigid/runtime.ts:565`, `:581`; `rigid/orbit-prediction.ts:38`; `rigid/escape.ts:1129`; `nav/navigation.ts:98-101`; `explicit-guidance.ts:239-245`, `:275`, `:279`; `rendezvous/{plan,station,targeting}.ts`; `sim/rendezvous.ts`; `sim/fall.ts:37`; `sim/module-entry.ts:255`; `sim/rigid-link.ts:48`; `sim/tli-guidance.ts:108`; Apollo (`sim/apollo.ts:730`, `:847`, `:1001`, `:1100`, `:1235-1274`; `sim/apollo-entry.ts:133`, `:308`; `lunar/cislunar.ts:44`) |

- `src/physics/gravity.ts` has 21 runtime importers (20 in `src/physics`, one outside: `src/ui/equations-model.ts`) (graph).
- Base: `src/astro/base/gravity.ts` `zonalField`/`fieldAcceleration` with `EGM2008_20` or a zonal field. PF-13's row: "`src/physics/gravity.ts` is replaced at W-L" (`S20-physics-foundation.md:165`). `fieldAcceleration` takes an Earth-fixed position (`gravity.ts:1-8`); a zonal-only field is the same in any frame whose z is the spin axis.
- A step-convergence measurement of the point-mass schedule exists: `tests/integrator-convergence.test.ts:102-133` (Falcon 9 to the ISS orbit, k = 1, 2, 4; bounds 30 m/2 m/s at T+60 s to 3,000 m/16 m/s at T+500 s). Its header (`:1-4`): "The last case measures the flight as it is today; its numbers belong to the flight's own outputs, so the batch that re-records the Launch fingerprints re-measures it."
- Kepler (PF-15): `propagateKepler` (`src/physics/orbital.ts:190`), its `e ≥ 1` branch a 10-s second-order chain (`:192-205`). W-O did not touch `orbital.ts` (W-O diff stat); `keplerUniversal` has no `src` caller. Callers of `propagateKepler`: `simulation.ts:1140`, `frame.ts:899`, `sim/burns.ts:392`, `:561`, `:973`, `sim/debris.ts:730`, `sim/apollo-entry.ts:238`, `ui/map.ts:139`, `:178` (grep).

### 1.2 Pad and air heights on WGS-84 (M-PHYSICS-024 path (b))

Registry `:276` (cut): "Launch uses a spherical equatorial-radius Earth for ground track, impact points and sites; Orbit uses WGS-84 (~0.19 deg / 21 km at Baikonur/". Path (b) is in `assignment.tsv:276` and `S13-r4-vehicle-realism.md:368`.

| Site | Today |
|---|---|
| `src/physics/orbital.ts:240-244` `groundPositionEci(lat, lon, alt, theta)` | `R = R_EARTH + altM` on a sphere, catalogue latitude taken as geocentric. Callers: `simulation.ts:288` (seed at T−10 s), `:874` (prelaunch each step), `sim/rigid-link.ts:61` (`rigidSide`'s "up"), `:74` (`holdRigidOnPad`), `sim/return-guidance.ts:283`, `sim/debris.ts:343`, `:355`. Inlined in `src/render/launchpad.ts:200` ("groundPositionEci(lat, lon, alt, theta), inlined") and `:95` (`siteRadius = R_EARTH + site.altitude`) |
| `orbital.ts:252-257` `eciToLatLon` | `lat = asin(z/r)`, `alt = |r| − R_EARTH`. Callers: `simulation.ts:1528`, `sim/fall.ts:65` (longitude only), `sim/ship-descent.ts:455`, `sim/debris.ts:354`, `:587`, `:604`, `:685`, `:825`, `rigid/debris-runtime.ts:435`, `ui/map.ts:140`, `:181`, `:199` |
| `orbital.ts:260-267` `enuFrame(r)` | `up = r/|r|` |
| `simulation.ts:640-672` `groundElevation` | `site.altitude` faded out between 50 and 250 km of great-circle distance on `R_EARTH` (`:669`); pad as an Earth-fixed unit vector `padEcef` (`:291`) |
| `simulation.ts:1511-1514` `updateDerived` | `s.altitude = geo ? geo.h : rm − R_EARTH`, `geo` only when `this.escape.geodetic` (Vostok-1's return); `altitudeAGL = altitude − groundElevation` |
| `simulation.ts:913-914` `stepFlight` | `alt = rm − R_EARTH`, `atmosphere(alt)` |
| `sim/forces.ts:23-24`, `:31-32` | `alt = |r| − R_EARTH`; `atmosphere(alt)` below 1,000 km |
| `rigid/runtime.ts:227`, `:232`, `:473` | wind and `atmosphere(norm(state.r) − R_EARTH)`; 140 km test |
| `frame.ts:400-401`, `:520`, `:804` | replay pressure from `|r| − R_EARTH`; `AIRLESS_RADIUS = R_EARTH + 140e3` |
| Already on WGS-84 heights | `sim/fall.ts:10`, `:37`, `:65`; `sim/crew-descent.ts:25`; `sim/module-entry.ts:26`; `rigid/escape.ts:35`; `measured-wind.ts:27`; `simulation.ts:30`, `:1512` (all `physics/geodesy.ts`) |

- Count of `… − R_EARTH` heights in `src/physics` (grep, comments excluded roughly): `simulation.ts` 10, `sim/apollo.ts` 8, `rigid/debris-runtime.ts` 7, `sim/debris.ts` 6, `sim/apollo-entry.ts` 6, `rigid/escape.ts` 4, `sim/return-guidance.ts` 3, `rigid/runtime.ts` 3, `orbital.ts` 3, `sim/ship-descent.ts` 2, `sim/burns.ts` 2, and one each in `sim/rendezvous.ts`, `sim/forces.ts`, `rigid/orbit-prediction.ts`, `nav/navigation.ts`, `guidance.ts`, `frame.ts`. Some are heights of an orbit's shape (apsides), not of a point; the grep does not tell them apart.
- Site data: `src/data/sites.ts`, 20 `altitude:` fields, e.g. Baikonur `:85` (45.965°, 63.305°, 90 m), Plesetsk `:93`, Vostochny `:94`.
- Two WGS-84 modules on main: `src/physics/geodesy.ts` (56 lines: `WGS84_A` :22, `WGS84_F` :23, `geodetic` :33 Bowring two passes, `geodeticHeight` :49, `geodeticLatitude` :54) and `src/astro/base/geodesy.ts`. Since W-O the Orbit side reads the base's (`src/orbit/ground-point.ts:10`), the flight reads `physics/geodesy.ts`. W-O retired the test that held them equal (`tests/vostok-descent.test.ts:61-62`, a comment now). `physics/geodesy.ts:12` still names "propagator/density.ts", which W-O deleted.
- Display: `src/render/datum.ts:1-16` draws a Vostok-1 return's bodies at their WGS-84 height over the drawn 6,378.137 km sphere (`onEllipsoid` :26, `onDrawnSphere` :32); `src/ui/telemetry.ts:74` reads `geodeticHeight` for WGS-84 rows.
- Base: `ecefFromGeodetic` (`geodesy.ts:46`) for the pad, `geodeticFromEcef` (:25) for heights and latitudes, `ellipsoidNormal`/`enuBasis` (:58, :64) for the local vertical.

### 1.3 Guidance in the geodetic frame (M-PHYSICS-082)

Registry `:443`: "The whole ascent guidance in the geodetic frame: the vertical rise on the plumb line, the kick and every stored pitch programme measured from the geodetic vertical with the across-plane lean taken out over the pitch-over, the gravity turn's floors and azimuth holds geodetic, PEG/IGM radial; a full re-measure". Owner "10.ข" (`docs/DECISIONS.md:325`, question 10). Design only, no code: `docs/development/handover/2026-10-18/guide-NOTES.md` on branch `claude/charming-archimedes-01p1h5` (`c919a57`), not on main.

| Site | Today |
|---|---|
| `src/physics/guidance.ts:231` | `const { east, north, up } = enuFrame(inp.r)`: radial up (`orbital.ts:260`) |
| `guidance.ts:239-244` | a stored programme (`p.pitchProgram`) replaces the vertical rise and the kick; `programmePitch` (:41) |
| `guidance.ts:246-260` | kick starts at `altitudeAGL > pitchOverAltitude`; angle from vertical measured on `up` |
| `explicit-guidance.ts:432` | `up = normalize(input.r)` for its reported pitch |
| `simulation.ts:876`, `:926`, `:1293`, `:1390`, `:1534` | `s.dir = normalize(s.r)` on the pad; `up = normalize(s.r)` |
| `sim/abort.ts:170`, `:211`, `:251`; `sim/return-guidance.ts:292`, `:320`; `reference-frames.ts:113`, `:127` | `enuFrame` (radial) |
| `sim/rigid-link.ts:59-66` | `rigidSide()` roll reference from the radial pad "up" |

- `AscentGuidance.update` is called only from `Simulation.stepFlight`, and the six-DOF takes the same `dirCmd` (guide-NOTES finding 1, branch only).
- Base: `ellipsoidNormal`/`enuBasis` (`astro/base/geodesy.ts:58`, `:64`) give the plumb line; the parked branch's `geodeticUp` (§3.3) is the same quantity.

### 1.4 The nozzle thrust law (M-PHYSICS-081)

Registry `:442`: "One thrust law at every thrust site, from the engine's nozzle: F = λ·F_vac − p_a·A_e with flow separation (Schmucker's criterion) in the bell; a vacuum engine lit in the air flies the thrust its nozzle really gives; the test stand fires in air; Build warns of a vacuum engine on an air-lit strap-on". Owner "ข" (`DECISIONS.md:251`) and 2026-10-18 questions 6 (keep `vacuumEngineOnPad`) and 7 (wall factor) (`DECISIONS.md:299-311`).

Today's law: `src/physics/vehicle.ts:220-224` `engineThrust(e, p) = F_vac − (F_vac − F_SL)·min(1, p/P0)`, with `engineThrustSL` (:215, vacuum figure for `vacuumOnly`), `engineMassFlow` (:237), `engineIsp` (:251). The level multiplies the whole of it: `vehicle.ts:620`, `:629` (core), `:652` (boosters), `:667` (hot stage), `:794` (`tailoffDeltaV`). S20's audit table (`S20-physics-foundation.md:109`): "Exact at full throttle, 14–19 % high when throttled in air".

Every thrust site on main (grep):

| Site | Form |
|---|---|
| `src/physics/vehicle.ts:620-667`, `:794` | `engineThrust(e, p) * level` |
| `src/physics/sim/ship-descent.ts:303`, `:404` | `engineThrust(e, atmosphere(…).p)` |
| `src/physics/rigid/debris-runtime.ts:265`, `:280`, `:352`, `:358`, `:508`, `:582`, `:599` | `engineThrust(stage.engine, atmosphere(height).p)` |
| `src/physics/rigid/mass.ts:355`, `:371`, `:451` | `engineThrust(…, pressure) * throttle` |
| `src/physics/sim/return-guidance.ts:202`, `:213`, `:239` | inline `thrustVac − (thrustVac − thrustSL)·p` |
| `src/physics/sim/debris.ts:429`, `:520`, `:771` | inline `rc.thrustVac − (rc.thrustVac − rc.thrustSL)·pressure` |
| `src/physics/dispersion.ts:144` | scales `thrustSL`, `thrustVac`, `ispSL`, `ispVac` |
| `src/design/budget.ts:218`; `src/design/test-stand.ts:193`; `src/design/static-fire.ts:73`, `:118` (`'vacuumOnlyAtPressure'` refusal) | Build |
| `src/physics/eom.ts:61-63` `engineExitArea = (F_vac − F_SL)/P0`; `:66-85` `runningEngines`; `simulation.ts:1200-1206` | the EOM record; `src/ui/equations-model.ts:138-140` checks `thrust = vac − p·Ae` |

No `src/physics/nozzle.ts` or `src/data/nozzles.ts` on main. Both are on the parked branch (§3.2). No `src/astro/base` module feeds this seam; it reads `atmosphere(h).p`, so the height it is evaluated at moves with §1.2.

### 1.5 Published exit areas (M-PHYSICS-083)

Registry `:444`: "Published nozzle exit areas where a primary source gives them (Raptor 2, Vulcain 2.1, F-1), the sea-level thrust following from the law, each source read and named". Owner "8.ใช้ขนาดตามของจริง" (`DECISIONS.md:323`). `assignment.tsv:444`: "Today the catalogue's thrust pairs imply Raptor 2's exit 47 % larger in area than FAA's, Vulcain 2.1's 17 % larger, the F-1's 7-9 % smaller; Merlin 1D agrees. The sandbox could not open web pages".

- Data on main: `src/data/parts.ts:545` Raptor 2 (2,300/2,500 kN), `:373` Vulcain 2.1 (960/1,370 kN), `:584` F-1 (6,770/7,770 kN), `:331` Merlin 1D (845/914 kN). Implied A_e = (F_vac − F_SL)/101,325 Pa: 1.974, 4.046, 9.869, 0.681 m² (computed here). `EngineSpec` (`src/types.ts:7-37`) has no exit-area field.
- No base module feeds it.

### 1.6 Sidereal time and the Sun's direction (PF-11, PF-14; PF-10 for the dates)

| Site | Today |
|---|---|
| `src/physics/orbital.ts:228-230` `julianDate(date)` | UTC JD from `Date`, one number |
| `orbital.ts:233-236` `gmst(jd)` | IAU 1982 GMST polynomial in degrees on the UTC JD (UT1 = UTC); rate 360.98564736629 °/d = 7.29211585531e-5 rad/s |
| `src/physics/mission.ts:1035-1037` | `jd0 = julianDate(launchTime)`, `gmst0 = gmst(jd0)`, `raanExpected` |
| `simulation.ts:843`, `:873`, `:288` | flight angle `theta = plan.gmst0 + OMEGA_EARTH·t` (`OMEGA_EARTH = 7.2921159e-5`, `constants.ts:13`) |
| `simulation.ts:1599-1601` `siderealAngle()` | `gmst(this.julianDate())` |
| `mission.ts:1220`, `:1229-1233` | `launchWindows`: `gmst(julianDate(…))`, `SIDEREAL_DAY` |
| `sim/apollo-entry.ts:93`, `:106`, `:232` | `gmst(jd)` |
| `sim/debris.ts:233`, `:418`; `rigid/debris-runtime.ts:47`; `sim/return-guidance.ts:282-393` | `gmst0` passed through |
| `orbital.ts:270-277` `sunDirectionEci(jd)` | Almanac low-precision Sun, of date, UTC JD; `sunRightAscension` (:280) |
| Callers of `sunDirectionEci` | flight: `mission.ts:190` (`raanFromLtan`); display: `main.ts:2568`, `ui/map.ts:93`, `render/orbit-view.ts:498`; Orbit (left by W-O): `orbit/passes.ts:70`, `:79`, `:238`, `orbit/eclipse.ts:68`, `orbit/coverage.ts:111`, `ui/orbit/ground-track.ts:156` |
| Apollo | `src/physics/lunar/ephemeris.ts`: DE441 table of the 1969 week (`src/data/ephemeris-1969.ts`), series fallback from `src/physics/ephemeris-series.ts` (`lunar/ephemeris.ts:18`), IAU 1976 precession to date (`:39`), `TDB_MINUS_UTC_1969 = 39.75` (:32, :77, :101); `moonState` (:90), `sunState` (:95) |

- Other `gmst(` callers outside the flight: `orbit/kepler.ts:205`, `:214`, `orbit/maneuvers.ts:487`, `orbit/coverage.ts:111`, `orbit/earth-orientation.ts:69`, `:79`, `ui/orbit/ground-track.ts:158`, `render/orbit-view.ts:443`, `replay/reference.ts:85`, `lessons/pack-sources/common.ts:85` (grep).
- Base: `greenwichSiderealTime(ut1)` / `gmst1982(ut1)` / `framesAt` (`frames.ts:244`, `:250`, `:270`), `utcToUt1`/`eopAt` (`time.ts:137`, `:161`), `sunState(tt)` (`sun-moon.ts:418`, GCRF) with `biasPrecessionNutation` (`frames.ts:178`) to reach a frame of date. PF-14's row (`S20…md:166`) supersedes `sunDirectionEci` and the series fallback of `lunar/ephemeris.ts`, and keeps "the DE441 table of the Apollo week" and "the mean Sun of `src/orbit/kepler.ts` … as a named convention".
- W-O's frame calls: W-O runs the propagator "with zero Earth orientation (UT1 = UTC, no polar motion)" and takes the flight's hand-off as TEME, "although its own description is the mean equator and equinox of date" (`docs/development/plan/S20-WO.md:394`, `:398`). S20 §10 (`S20…md:293`): "Historical flights keep today's behaviour (UT1 = UTC), stated as a limit".

### 1.7 One LTAN convention (M-PHYSICS-028)

Registry `:300` (cut): "LTAN convention: satellite designer aims the node at the mean Sun, Launch at the true Sun (flown node errors -2.77/-2.83 deg for NAPA-2/THEO". Package R4.5 (`packages.tsv:61`).

| Side | Code |
|---|---|
| Launch (true Sun) | `src/physics/mission.ts:189-192` `raanFromLtan` = `sunRightAscension(julianDate(date)) + (ltan − 12)·15°`; used at `mission.ts:460` (`raanMode 'ltan'`, default 10.5 h) |
| Orbit / designer (mean Sun) | `src/orbit/kepler.ts:275-277` `meanSunRightAscension` (280.46° + 0.9856474°/d); `nodeLocalTime` (:287), `raanForLocalTime` (:293); callers `orbit/presets.ts:27`, `orbit/lifetime-altitude.ts:100`, `orbit/applications-setup.ts:154`, `design/satellite-handoff.ts:54`, `design/requirement-trades.ts:237`, `ui/orbit/playground.ts:812`, `:1408` |

Tests and texts that pin the difference: `tests/d06-satellite-launch.test.ts:40`, `:314` (flown node = design's moved by the equation of time, within 0.3°); `tests/orbit-playground.test.ts:72-80` ("agrees with the launch planner to within the equation of time", `expect(worst).toBeGreaterThan(10)`); `docs/VALIDATION.md:1506`, `:3690-3697` (−0.147° NAPA-2, −0.197° THEOS-2; "Changing the Launch side would change built-in flights, so it was documented, not changed"); `src/design/satellite-launch.ts:47-52`; `src/orbit/kepler.ts:281-286`; the lesson text `src/lessons/pack-sources/ipst-earth-space.ts:108` ("The app sets this crossing by the true Sun"); lesson A2 `tests/lesson-packs.test.ts:234`.

### 1.8 Long-term answers on the lifetime model (M-PHYSICS-022)

Registry `:297` (140 characters): "Atmosphere above ~86-100 km differs between Launch (Vallado exponential table) and lifetime/re-entry (NRLMSISE-00): make answers consistent". S20 §10 (`:288`): "The ascent atmosphere stays US Standard 1976, as S14 decided; only long-term answers move to the lifetime model."

- Launch's atmosphere: `src/physics/atmosphere.ts` (138 lines): USSA-76 to 86 km (`:24-34`), Vallado exponential 86–1,000 km (`:36-60`), `atmosphere(h)` (:86), `density` (:130), `pressure` (:135). Runtime importers: 16 in `src/physics` and `design/test-stand.ts`, `design/warnings.ts`, `render/entry-glow.ts`, `ui/equations-model.ts` (graph).
- Where the flight flies the table above 86 km: `sim/forces.ts:31-42` (drag below 1,000 km in ascent, orbit and debris), `simulation.ts:1374-1392` (orbit drag; `:1362` re-entry event below 80 km), `sim/debris.ts:726-751` (debris decay hand-back).
- The lifetime model since W-O: `src/astro/propagate/` (`density.ts`, `msis.ts`), reached from Launch only through the lifetime dialog (`src/main.ts:1132-1134` `this.lifetime.openFor(this.orbitHandoffNow(), …)`; `ui/lifetime.ts:19`).
- Which Launch readouts the item calls "long-term answers" is not named in the registry or in S20 (§7).

### 1.9 The datum part of M-PHYSICS-084

Registry `:445`: "Historical vehicles re-derived from sources on the WGS-84 pad: Sputnik-1's R-7 loads and cut-off, Vostok-1's point-mass return, Mercury-Redstone 3's apogee target, lesson 5.3, Progress MS-19's insertion, VA267's P120C separation; every "as flown" check kept". S20 (`:183`): "Its datum part stays in W-L: the historical flights' checks were measured against a sphere and have to be measured on WGS-84. Its re-derivation of historical vehicles' loads and cut-offs from sources is realism work … and waits".

The checks the parked report found moved by D-51 (`argon4-fu-rebaseline.md` on the parked branch, "What fails and is not a golden", lines 375-406): `tests/historical-vehicles.test.ts` (Sputnik-1 orbit, Vostok-1 return, Mercury-Redstone 3), `tests/lessons-history.test.ts` (5.3), `tests/heavy/mercury-redstone.test.ts`, `tests/heavy/history-sixdof.test.ts`, `tests/validation/timelines.test.ts` (Progress MS-19), `tests/rigid-soyuz-programme.test.ts`, `tests/heavy/validation-timelines.test.ts` (VA267), `tests/vostok-replay.test.ts`. Measures (`assignment.tsv:445`): `docs/development/handover/2026-10-18/hist-NOTES.md` on `claude/charming-archimedes-01p1h5` (with `hist-probes/`), not on main.

### 1.10 The close-out (M-PHYSICS-085)

Registry `:446`: "test instruments on WGS-84 or the physical apsides with every bound unchanged; lesson 1.4 and the AVUM+/Electron timeline notes re-set; the thrust-law validation rows recorded as disagreements and PSLV-XL's counterfactual at a real peak factor; the 16 kept assertions retired; the lesson-file and precache ceilings raised under D-38; every golden and fingerprint re-recorded once with a VALIDATION §10 note; two independent reviewers". `assignment.tsv:446`: "Started: six sphere instruments done (branch claude/charming-archimedes-01p1h5-wip-rb-instr, d7a6fea …)". That branch is §3.4. The owner's answers it rests on: `DECISIONS.md:299-330` (questions 1, 3, 5, 9, 11).

### 1.11 M-PHYSICS-023 and -024 as items

Both are R4.2, open, K4, home S13 (`registry.tsv:275`, `:276`). `S13-r4-vehicle-realism.md:361` (023) and `:368` (024, with both paths and the four-site acceptance test "Baikonur, Plesetsk, Kourou and Cape"); D-51's second question for path (b) is `S08-decisions-set-C.md:57-58`. The parked branch's commits `e5bb419` (024 b) and `1f42ab2` (023) are §3.2.

### 1.12 Two silent fallbacks W-L owns (PF-04)

`HANDOVER-S20.md:96`: "The fixes are W-L's (the station transfer's fallback, and a second one of the same kind in the planner)". Station transfer: `src/physics/sim/rendezvous.ts:262-268` (`interceptImpulse(…, 5)`, `dv = shot ? shot.dv : guess`), pinned by `tests/rendezvous-transfer-fallback.test.ts:193` (`known defect (PF-04)`; header :11-13 "W-L … replaces its assertion with its own failing test"). Planner: `src/physics/rendezvous/plan.ts:125` (`apsisImpulse(…) ?? guess`), not reached on the 36 flights (`reports/PF-04-silent-answers.md:118`).

---

## 2. Who imports the flight simulation's physics

### 2.1 The flight closure

- `src/physics/simulation.ts` reaches 97 files at runtime: 88 under `src/physics/` and `src/data/{apollo11, engine-layout, ephemeris-1969, landing-zones, measured-winds, parts, satellites, sites, vehicles}.ts` (graph). No file under `src/astro/`, `src/orbit/`, `src/design/` or `src/ui/`.
- `src/physics/rigid/runtime.ts` (six-DOF) reaches 39 files; outside `rigid/`: `aero`, `atmosphere`, `constants`, `dispersed-flight`, `dispersion`, `eom`, `explicit-guidance`, `frame`, `gravity`, `nav/*`, `orbital`, `sim/seed`, `vec3`, `vehicle`, and `data/parts`, `data/vehicles`.
- Files of `src/physics/` outside the simulation's closure (14): `attitude-tune-job`, `attitude-tune.worker`, `autotune`, `lifetime-job`, `lifetime.worker`, `monte-carlo-job`, `monte-carlo`, `monte-carlo.worker`, `reference-frames`, `rigid/tuning`, `sim/actions`, `sim/types` (type-only), `tune-job`, `tune.worker`.
- The flight reaches `src/physics/ephemeris-series.ts` through `lunar/ephemeris.ts:18` (graph; W-O inventory §2.2 found the same).

### 2.2 Direct runtime importers of the flight's main modules (graph)

| Module | In `src/physics` | Outside `src/physics` (runtime) | Type-only importers |
|---|---|---|---|
| `simulation.ts` | `autotune`, `monte-carlo` | `lessons/assessment/record.ts`, `lessons/recheck.ts`, `main.ts`, `session/core.ts`, `session/session.ts` | 47 |
| `frame.ts` | `rigid/aero-tables`, `rigid/vehicle-data`, `sim/abort` | `design/{assemble,exploded,interstages,remix}.ts`, `main.ts`, `render/{anatomy,debris,rocket}.ts`, `replay/{player,recorder}.ts`, `session/mirror.ts` | 28 |
| `guidance.ts` | `sim/burns`, `simulation` | — | 3 |
| `explicit-guidance.ts` | `rigid/config`, `simulation` | `config/validation.ts`, `mcp.ts`, `ui/panel.ts` | 2 |
| `atmosphere.ts` | 16 files | `design/test-stand.ts`, `design/warnings.ts`, `render/entry-glow.ts`, `ui/equations-model.ts` | 0 |
| `gravity.ts` | 20 files | `ui/equations-model.ts` | 0 |
| `geodesy.ts` | `measured-wind`, `rigid/escape`, `sim/crew-descent`, `sim/fall`, `sim/module-entry`, `simulation` | `main.ts`, `render/datum.ts`, `ui/telemetry.ts`, `ui/watch-logic.ts` | 0 |
| `orbital.ts` | 20 files | 32 files: `config/verdict-core`, `design/{ratings,sizing}`, `lessons/{hooks,measures,pack-sources/common}`, `main`, `mcp`, `orbit/{applications-setup,coverage,earth-orientation,eclipse,handoff,kepler,lifetime-altitude,maneuvers,mean-state,passes,playground-model,real-sky}`, `render/{debris,launchpad,orbit-view,recovery}`, `replay/reference`, `ui/{home-globe,home-stage,loop-navigation,map}`, `ui/orbit/{ground-track,playground,sky-panel}` | 2 |
| `constants.ts` | 40 files | 95 files | 0 |
| `vehicle.ts` | 12 files | `config/verdict-core`, `design/{budget,build-tour,ratings,sizing,static-fire,test-stand,tunnel,warnings}`, `ui/panel` | 3 |
| `mission.ts` | 7 files | 18 files (`config`, `design` ×6, `lessons` ×3, `main`, `mcp`, `orbit/presets`, `ui` ×5) | 4 |
| `eom.ts` | `frame`, `simulation` | — | 2 |
| `integrator.ts` | 11 files | — | 0 |
| `aero.ts` | 8 files | `design/tunnel-view.ts` | 0 |
| `rigid/runtime.ts` | 7 files | `render/{launchpad,trails,vostok}.ts`, `session/session.ts` | 0 |
| `rigid/escape.ts` | 4 files | `render/{datum,escape,rocket,soyuz,vostok-debris,vostok}.ts`, `ui/{phase,watch-logic}.ts` | 1 |
| `lunar/ephemeris.ts` | 7 files | `main.ts` | 0 |
| `ephemeris-series.ts` | `lunar/ephemeris` | `orbit/power.ts` | 0 |
| `defaults.ts` | `simulation` | 16 files (`config`, `design`, `lessons`, `ui`) | 0 |
| `reference-frames.ts` | — | `render/frames.ts` | 1 |

- 156 files outside `src/physics` import some `src/physics/**` file at runtime (graph): `ui` 42, `orbit` 29, `design` 28, `render` 25, `lessons` 12, `replay` 5, `audio` 1, `config` 3, `session` 3, `worksheets` 3, `experiments` 1, `projects` 1, `main.ts`, `mcp.ts`, `types.ts`. 151 of them import a file of the simulation's closure. 35 more import `src/physics` types only.
- 39 files outside `src/physics` reach `simulation.ts` at runtime transitively: `design/{ratings, readiness-core, readiness, review-model, satellite-launch, satellite-verdict}`, `lessons/{assessment/record, mcp-tools, recheck-job, recheck, recheck.worker}`, `main`, `mcp`, `session/{core, flight.worker, session}`, `structure-host/handoff`, `ui/build/*` (17 files), `ui/lessons/{check-view, lesson-mode}`, `ui/{monte-carlo, panel, structure-loader}`.

### 2.3 Who imports `src/astro/` today

No file of `src/physics/` in the flight closure. All importers outside `src/astro` (grep and graph):

| File:line | Import |
|---|---|
| `src/physics/lifetime-job.ts:6-7` | `propagate`, types; `jd2` |
| `src/physics/lifetime.worker.ts:1-2` | `propagate`; `jd2` |
| `src/orbit/{ballistic:27-28, disposal:23-24, lifetime-altitude:36-37, lifetime-now:11-12, reentry:25-26, reentry-job:11-12, satellite-air:23-24}.ts` | `src/astro/propagate`; `jd2` |
| `src/orbit/ground-point.ts:10` | `geodeticFromEcef` |
| `src/ui/lifetime.ts:19` | `ECSS_LEVELS`, types |
| type-only: `lessons/progress.ts:17`, `orbit/{handoff:19, mean-state:17, satellite-cores:39, solar-activity:24, spacecraft:12}.ts`, `ui/build/satellite-bench.ts:33`, `worksheets/cases.ts:20` | types |

`src/main.ts` reaches 18 `src/astro` files (all of `base/` but `kepler.ts`; all of `propagate/`), through the Orbit and lifetime code (graph).

### 2.4 Workers (graph, runtime)

| Worker | Reaches `simulation.ts` | `rigid/runtime.ts` | `physics/geodesy.ts` | `orbital.ts` | `ephemeris-series.ts` | `src/astro` files |
|---|---|---|---|---|---|---|
| `session/flight.worker.ts` | yes | yes | yes | yes | yes | 0 |
| `physics/tune.worker.ts` | yes | yes | yes | yes | yes | 0 |
| `physics/monte-carlo.worker.ts` | yes | yes | yes | yes | yes | 0 |
| `ui/build/ratings.worker.ts` | yes | yes | yes | yes | yes | 0 |
| `ui/build/readiness.worker.ts` | yes | yes | yes | yes | yes | 0 |
| `lessons/recheck.worker.ts` | yes | yes | yes | yes | yes | 18 |
| `design/requirement-trades.worker.ts` | no | no | no | yes | yes | 18 |
| `orbit/reentry.worker.ts`, `orbit/lifetime-altitude.worker.ts` | no | no | no | yes | no | 18 |
| `physics/lifetime.worker.ts` | no | no | no | no | no | 18 |
| `orbit/screening.worker.ts` | no | no | no | yes | no | 1 |
| `physics/attitude-tune.worker.ts` | no | no | no | no | no | 0 |

### 2.5 What W-O moved or changed

- Deleted `src/physics/propagator/{density,ephemeris,forces}.ts`; moved `propagate.ts` → `src/astro/propagate/front.ts`, `msis.ts`/`msis-data.ts` → `src/astro/propagate/`, `activity.ts` → `src/orbit/solar-activity.ts`, `spacecraft.ts` → `src/orbit/spacecraft.ts` (W-O diff stat, `d61d9654`).
- Changed in `src/physics`: `lifetime-job.ts` (6 lines) and `lifetime.worker.ts` (5 lines) only. No file of the simulation's or the six-DOF runtime's closure was changed by W-O (graph against W-O's file list). Among the 39 transitive callers of the simulation, `ui/build/satellite-bench.ts` changed (a type import, `:33`).
- Left in `src/physics`: `ephemeris-series.ts`, now imported by `orbit/power.ts:34` directly and by `lunar/ephemeris.ts:18`; its header (`:2-6`) still names `propagator/ephemeris.ts`. Other comments naming the deleted folder: `physics/geodesy.ts:12`, `config/satellite-spec.ts:65`, `:69`, `:93`, `types.ts:530`, `:532` (grep).
- Orbit readouts now geodetic through `src/orbit/ground-point.ts` (`kepler.ts:205-217`, also `real-sky.ts`, `maneuvers.ts`, `applications.ts`; W-O diff). `orbit/kepler.ts:330-343` keeps `groundTrack` latitude geocentric.
- Flight-side tests W-O changed: `tests/vostok-descent.test.ts` (retired "is shared with the long-term propagator", `:61-62`), `tests/integrator-convergence.test.ts` (imports), `tests/lunar-ephemeris.test.ts:13` (import path), `tests/recheck.test.ts`, `tests/fixtures/recheck/expected.json` (§4.6), `tests/lesson-packs.test.ts` (2 lines).
- Change map: W-O added rule `astro-propagate` (§4.11).
- The propagator guard `tests/propagator.test.ts` (it at `:186`, allowed list `:193-196`) asserts no importer of `src/astro/propagate` under `physics/sim/`, `physics/rigid/` or `physics/simulation.ts`.

---

## 3. The parked branches

### 3.1 Identity (scratch bare clone; `git merge-base` there)

| Branch | Head | Merge base with `d61d9654` | Commits on branch | Main commits since base (first parent) | Diff |
|---|---|---|---|---|---|
| `claude/charming-archimedes-01p1h5-wip-rebaseline-snapshot` | `5d942b45` (as expected) | `0a7e69f6` (#164, 2026-10-18) | 30 | 124 | 84 files, +3,910/−736 |
| `claude/pd-r41-s1` | `e777aae4` | `50553703` (#133) | 2 | 165 | 3 files, +81/−25 |

S20 (`:192`) read "main has moved 82 commits since" on 2026-11-26.

### 3.2 The re-baseline snapshot: its 30 commits

| Commit | What (subject) | Files |
|---|---|---|
| `e5bb419` | D-51 (R4.5, M-PHYSICS-024 b): launch sites on WGS-84, one height datum | 22 `src/physics/**` + `render/datum.ts` (+210/−146) |
| `1f42ab2` | D-51 (R4.2, M-PHYSICS-023): J2 in the point-mass ascent | `simulation.ts`, `sim/debris.ts`, `sim/ship-descent.ts`, `ui/equations-model.ts`, i18n ×3 |
| `ba4572d` | Angara-A5's point-mass kick 4° → 3.5° | `data/vehicles.ts` |
| `73bf55e` | point-mass coasts on J2, a J2-aware planner, judged on physical apsides | `eom.ts`, `geodesy.ts`, `integrator.ts`, `orbital.ts`, `sim/burns.ts`, `sim/debris.ts`, `simulation.ts`, `ui/equations-model.ts`, `tests/fleet-harness.ts`, i18n ×3 |
| `f96d39f` | the drawn Earth is the WGS-84 ellipsoid; the datum mapping retired | `render/{datum,earth-shape (new),launchpad,orbit-view,recovery,scene,steppe,vostok-debris}.ts`, `audio/launch-audio.ts`, `main.ts`, `physics/geodesy.ts`, `ui/{telemetry,watch-logic,watch-missions}.ts`, `tests/vostok-render.test.ts` |
| `63f631f` | tests for the WGS-84 sites, J2 from pad to orbit, the drawn ellipsoid | `tests/wgs84-sites.test.ts` (new, 222 lines) |
| `e443bb3` | a replay interpolates a coast on the J2 coast | `frame.ts` |
| `c71902b` | one body for the fast geodetic height and latitude (budget) | `geodesy.ts` |
| `102eca5` | the design's hold-down replay weighs the stack as the flight does | `design/warnings.ts`, test |
| `c6191ee` | Nozzle model: one thrust law with flow separation, at every thrust site | 33 files (+1,387/−240): `physics/nozzle.ts` (new), `data/nozzles.ts` (new), `vehicle.ts`, `eom.ts`, `dispersion.ts`, `rigid/{debris-runtime,mass}.ts`, `sim/{debris,return-guidance,ship-descent,types}.ts`, `simulation.ts`, `design/{budget,build-tour,static-fire,test-stand,warning-text,warnings}.ts`, `ui/build/stand-panel.ts`, `ui/equations-model.ts`, i18n ×3, 10 test files incl. `tests/nozzle-law.test.ts` (new) |
| `a744ea7` | the landing divert works in the target's own horizontal plane | `sim/return-guidance.ts` |
| `169b687` | nozzle numbers apart from their sources | `data/nozzles.ts`, `nozzle.ts`, test |
| `93423a5` | nozzle texts shortened (i18n budget) | i18n ×3 |
| `89d57ff` | lessons' orbit and Monte Carlo final orbit on physical apsides | `lessons/measures.ts`, `monte-carlo.ts` |
| `3d9ae11`, `cf495bb`, `4e15162` | Docs | `README.md`, `IMPLEMENTATION-STATUS.md`, `PHYSICS.md`, `USER-GUIDE.md`, `VALIDATION.md` |
| `a7bb95b`, `23ef275` | Report and change fragment | `docs/development/reports/argon4-fu-rebaseline.md` (571 lines at the head), `changes/claude-charming-archimedes-01p1h5-rebaseline.md` |
| `52a2521` | the stack stands on the plumb line; ground contact on the ellipsoid | `geodesy.ts`, `guidance.ts`, `rigid/debris-runtime.ts`, `sim/rigid-link.ts`, `simulation.ts` |
| `e028158` | single burns and transfer apogees cut off on the physical apsides | `sim/{ascent,burns}.ts` |
| `11b0cbb` | RD-0109's area ratio; Raptor 2's marked uncertain | `data/nozzles.ts` |
| `7d5ef17` | Build texts: a vacuum engine on the pad separates | i18n ×3 |
| `83df8bd` | an air firing on the stand sets no figure beside a published one | test |
| `153832f` | the guidance's vertical stays the radius; only the pad is level | `guidance.ts`, `simulation.ts` |
| `8b24c6d` | the vertical rise off the level pad is flown along the plumb line | `guidance.ts`, `simulation.ts` |
| `bbb191d` | the 16 assertions the decisions changed, kept as they were beside the law's | 8 test files (+357/−12) |
| `ce314b5`, `5d942b4` | Decisions and plan tables: the owner's answers of 2026-10-18 | `DECISIONS.md`, `assignment.tsv`, `packages.tsv`, `registry.tsv` |
| `b18ce48` | Sky: haze and sky over the WGS-84 globe (rebase onto #159) | `PHYSICS.md`, `render/{atmosphere,scene}.ts`, 2 tests |

Exports the branch adds or changes (diff of `src/`): new `physics/nozzle.ts` (`schmuckerRatio`, `areaRatioAt`, `machAt`, `pressureRatioAt`, `vacuumThrustCoefficient`, `nozzleModel`, `engineExitArea`, `engineThrustAt(e, p, level)`, `nozzleFlow`, `engineLevelFor`, `separationPressure`, `FALLBACK_NOZZLE`); new `data/nozzles.ts` (`NOZZLES`, 60 engine entries, `NOZZLE_GAMMA`, `NOZZLE_SOURCES`, `NOZZLE_GAMMA_SOURCES`); `geodesy.ts` adds `geodeticFast`, `geodeticUp`, `geodeticToCartesian`, `geocentricLatitude`, `geodeticEnu`, removes `geodeticLatitude`; `gravity.ts` adds `effectiveGravityJ2` (J2 + centrifugal); `integrator.ts` adds `rk4Steps`, `COAST_MAX_STEP_S = 10`; `vehicle.ts` removes `engineThrust`, `engineIsp(e, p)` becomes `(e, p, level)`, adds `tailoffImpulse`; `eom.ts` drops `engineExitArea`, `EomIntegrator 'kepler'` → `'coast'`; `mission.ts` adds `padPlaneLatitude`; `orbital.ts` `groundPositionEci` → `geodeticToCartesian`, `eciToLatLon` → `geodeticFast` (geodetic lat, height above WGS-84); `design/static-fire.ts` drops `'vacuumOnlyAtPressure'`; `design/warnings.ts` `holdDownRelease(spec, payloadKg, site)`; `render/datum.ts` `onEllipsoid`/`onDrawnSphere` → `landReturn`; `render/earth-shape.ts` (new: `ellipsoidGeometry`, `ellipsoidRadius`).

What the branch does not have (S20 `:196`; report "Questions for the owner"): guidance in the geodetic frame (082; design only in `guide-NOTES.md`), the published exits (083), the historical vehicles (084), the close-out (085), the Monte Carlo heavy results ("running when this report was committed", report `:164-180`). On the branch "81 default-suite files and 29 heavy tests fail … by design" (S20 `:195`; report `:168-172`).

### 3.3 Dry merge into `d61d9654` (`git merge-tree --write-tree main rb`)

Conflicts, 8 files (the merge was not completed and nothing was written to the repository):

| File | Hunks | Cause, as read in the merged tree |
|---|---|---|
| `src/physics/frame.ts` | 3 | imports (`:35-46`: main `propagateKepler`, `R_EARTH`; branch `rk4Steps`, `gravityJ2`, `geodeticHeight`), the interpolation doc block (`:779`), the coast interpolation (`:893`); main has 11 commits on the file since the base |
| `src/physics/sim/debris.ts` | 1 | orbital debris: main `propagateKepler(d.r, d.v, span)` against branch `rk4Steps(…, gravityJ2)` (`:745-759`) |
| `src/i18n/th.ts` | 1 | timeline event names (`:671-682`): branch adds `tl.evt.nozzleSeparation` and changes four Thai terms |
| `docs/PHYSICS.md` | 4 | first conflicting at PF-03 (`0bcef97`, #264, 2026-11-28): the merge against each main commit on the file shows no conflict before it and one at it and after |
| `docs/DECISIONS.md`, `docs/development/plan/data/{assignment,packages}.tsv`, `docs/development/registry.tsv` | — | the branch's records of 2026-10-18; main has them as `DECISIONS.md:299-330` and the R4.2-RB rows (`packages.tsv:58`, `assignment.tsv:442-446`) |

S20 (`:197`) listed seven conflicting files on 2026-11-26; `docs/PHYSICS.md` is the eighth.

- 21 files are changed on both sides; 13 of them merged without a textual conflict (`README.md`, `IMPLEMENTATION-STATUS.md`, `USER-GUIDE.md`, `VALIDATION.md`, `i18n/en.ts`, `i18n/ru.ts`, `main.ts`, `rigid/debris-runtime.ts`, `sim/types.ts`, `render/orbit-view.ts`, `render/scene.ts`, `ui/telemetry.ts`, `tests/render-aerial.test.ts`). Main changed 665 files since the base in all.
- W-O's changed files that the branch also changes: `docs/{DECISIONS,PHYSICS,VALIDATION}.md` and `src/i18n/{en,ru,th}.ts` only. No source file of W-O's is touched by the branch.
- Names the branch removes or reshapes, searched on today's main outside the branch's own files (`grep -w`): `engineThrust` appears only in comments (`src/data/parts.ts:225`, `src/physics/rigid/vehicle-data.ts:349`, `tests/custom-vehicle-rigid.test.ts:62`); `geodeticLatitude`, `onEllipsoid`, `onDrawnSphere`, `engineExitArea`, `holdDownRelease`, `vacuumOnlyAtPressure`, `debrisRowAltitude`, `'kepler'` in no other file. A typecheck of the merged tree was not run (§7).

What PF-12, W-O and others have since put on main beside the branch's pieces:

| Branch piece | On main now |
|---|---|
| `physics/geodesy.ts` additions: `geodeticToCartesian`, `geodeticUp`, `geodeticEnu`, `geodeticFast`, `geocentricLatitude` | `astro/base/geodesy.ts` (PF-12): `ecefFromGeodetic` (:46), `ellipsoidNormal` (:58), `enuBasis` (:64), `geodeticFromEcef` (:25, iterated to convergence, −10 km to 40,000 km). No base equivalent of the branch's one-pass `geodeticFast` or of `geocentricLatitude`. S20 (`:198`): "Its own geodesy additions are replaced by PF-12, so one geodesy module remains." |
| `gravity.ts` `effectiveGravityJ2` (vector, J2 + ω² term; "normal gravity of Somigliana's formula to a few parts in a million") | `astro/base/geodesy.ts:75` `normalGravity(lat)` (scalar, Somigliana, on the ellipsoid); `astro/base/gravity.ts` (PF-13) for the field |
| `orbital.ts` `eciToLatLon` → geodetic | W-O's `src/orbit/ground-point.ts` `groundPoint` (Orbit side, base geodesy, spherical above 40,000 km); Launch's `eciToLatLon` unchanged |
| `integrator.ts` `rk4Steps` (J2 coasts) | PF-15 `keplerUniversal` (two-body only; not a J2 coast); the base has no J2 coast stepper |
| `tests/vostok-descent.test.ts` link of flight and propagator geodesy | retired by W-O (`:61-62`) |
| Propagator | not touched by the branch; W-O replaced it |

### 3.4 Related parked branches (not named in the W-L row)

- `claude/charming-archimedes-01p1h5-wip-rb-instr` (`126efba`): 2 commits on `b18ce48` (the snapshot's parent), so it is beside the snapshot, not on it. `d7a6fea` "Tests: the instruments built on the sphere measure the same quantity on WGS-84 (3.ก)" and `126efba` "WIP (parked by the owner 2026-10-18): H-IIA's trim read on the physical apsides": 7 test files (`data-consistency`, `equations`, `fleet-defaults`, `fx5-031-judged-params`, `panel-verdict`, `range-safety`, `recovery-return`), +152/−34. Named by `assignment.tsv:446`.
- `claude/charming-archimedes-01p1h5-wip-rb-guide` = `5d942b4` (the snapshot's head); `…-wip-rb-hist` = `b18ce48`; `…-wip-rebaseline` (`8e2613e`) and `…-wip-rebaseline-prerebase` (`fd7796c`) are earlier states (`8e2613e` is 12 commits off `b16b09e`, "implementation in progress, not tested").
- `claude/charming-archimedes-01p1h5` (`c919a57`) holds `docs/development/HANDOVER-ARGON4-3.md` and `docs/development/handover/2026-10-18/{guide-NOTES.md, hist-NOTES.md, hist-probes/, apollo-on-wgs84.txt}` and the probes under `handover/2026-10-17b/rebaseline-probes/` (fleet tables `fleet-base.tsv`, `fleet-ws1.tsv`, `compare_fleet.py`).

### 3.5 `claude/pd-r41-s1`

| Commit | Subject | What |
|---|---|---|
| `c9cb7e5` (2026-10-07) | "R4.1 (M-PHYSICS-041, M-PLATFORM-070): failing test, six-DOF data assumptions still call slosh and flexibility omitted" | new `tests/rigid-data-assumptions.test.ts` (55 lines) |
| `e777aae` (2026-10-08) | "WIP R4.1 …: unfinished — interrupted by the usage limit; not reviewed, not ready (handover)" | `src/physics/rigid/vehicle-data.ts`: `RIGID_DATA_ASSUMPTIONS` last string split into "Quasi-steady variable mass; internal flow omitted." and "Liquids settled; slosh and first bending mode are a runtime option (P05, rigid/flex.ts), off by default."; `src/data/vehicles.ts`: Vulcan's guidance comment rewritten (−41/+…) |

- Dry merge into `d61d9654`: no conflict. On main today `vehicle-data.ts:13-18` still holds the old text and `tests/rigid-data-assumptions.test.ts` does not exist.
- The branch is R4.1 (M-PHYSICS-041 / M-PLATFORM-070), not R4.2; `HANDOVER-K2.md:292` describes it (73 B more in each of 7 chunks then; "It touches D-64 paths"). It changes no number the flight computes as read (strings and a comment). The W-L row names it as "the two commits of `claude/pd-r41-s1`".

---

## 4. Pinned values a re-baseline must re-record

Values on main at `d61d9654`. Where the parked report gave a "Recorded" column, the values on main are equal to it, string for string, for every row compared (d01 27 rows, six-DOF 21 rows, flex 6 hashes, Apollo's event digest and entry interface): no physics change on main since `0a7e69f6` has moved them.

### 4.1 Point-mass fleet hashes

`tests/d01-fleet-fingerprint.test.ts` (116 lines): `D01_FINGERPRINTS`, **27 rows** at `:66-92` (21 `leo/50`, 3 `gto/50`, 2 `sso/50`, `angaraa5/leo/25`), flown by `flyCase` (`:98-104`), checked by `it.each` (`:113-115`) plus a coverage test (`:107-111`): 28 tests. Unit suite.

### 4.2 Six-DOF hashes

`tests/heavy/sixdof-fingerprint.test.ts` (100 lines): **21 rows** at `:68-88`, first 160 s, one per catalogue vehicle. Heavy suite.

### 4.3 Flexible goldens

`tests/flex-golden-harness.ts:111-113` `GOLDEN`: **3 vehicles × 2 = 6 hashes** (Falcon 9, Soyuz-2.1a, Angara-A5; `first160s`, `mission`). Read by `tests/rigid-flex-golden.test.ts:7-14` (unit: 3 flights + Falcon 9 with every option off = 4 tests) and `tests/heavy/flex-golden.test.ts:6-8` (heavy: 3 missions, to 30 h).

### 4.4 `tests/eo-phy-6/ref/`

| File | Side | Holds |
|---|---|---|
| `apollo11.json` | flight | `tliIgnition`, `entryInterface 41256dd35fc22510`, `samples 31011`, `stateDigest`, `firstSample`/`lastSample`, `events 45`, `eventDigest 330b5fd0…`, `targeting` (9), `measures` (`steps 43790`, `moonState 2309319`, `sunState 1770236`; "never gated", `apollo11.test.ts:18-19`). Read by `tests/eo-phy-6/apollo11.test.ts:28` |
| `propagator.json`, `msis.json` | Orbit (re-recorded by W-O) | read by `propagator.test.ts:41`, `msis-order.test.ts:24` |

The "Apollo reference" of S20 (`:195`) is this file; the parked report lists it under "The other goldens" (`argon4-fu-rebaseline.md` on the branch, "tests/eo-phy-6/apollo11.test.ts … 330b5fd071b9da23… → b561d6eaffb98da3…").

### 4.5 `src/lessons/assessment/flights.json`

17,392 bytes; **3 flights**: `f9-leo` (136 samples; series `alt, vInertial, q, gLoad, mass, thrust, pitch`; 5 events), `f9-leo-engine-out` (135; 5 series; 6 events), `soyuz-iss` (141; 6 series; 6 events). Held by `tests/assessment-flights.test.ts:10-14` as a file snapshot (`-u` rewrites it); written by `src/lessons/assessment/record.ts`; read by the app (`bank.ts:9`, `bank/rockets.ts:3`).

### 4.6 `tests/fixtures/recheck/`

`expected.json` (6 records: flight 2 `match` + 1 `borderline`; design 1 `match`, 1 `borderline`, 1 `differs`), `results.orbitlab-results.json`, `scenario.orbitlab-lesson.json`; generator `scripts/recheck-fixtures.ts`; read by `tests/recheck.test.ts`, `tests/recheck-harness.ts`, `tests/recheck-fixture-build.ts`, journeys `recheck.mjs`, `project-backups.mjs`, `fx2-design-check-focus.mjs`. W-O changed the design part of `expected.json` (a `match` → `differs`, the `life` and `dv` rechecked values; W-O diff `:384-478`). The parked report's count "4 / 2 / 0 / 0 → 2 / 1 / 2 / 1" (match/borderline/differs/cannotRefly) predates W-O.

### 4.7 The five lesson packs

`public/lessons/packs/{ipst-basic, ipst-earth-space, ipst-physics, rtaf-academy, ru-24-05-06}.orbitlab-lesson.json`: lessons 4, 2, 4, 3, 4 (flight lessons 2, 2, 2, 2, 3; design 1, 0, 2, 1, 1; case 1 in `ipst-basic`). Each file must equal what its source writes (`tests/lesson-packs.test.ts:116-126`; sources `src/lessons/pack-sources/*.ts`, writer `scripts/lesson-packs.ts`). The point-mass worked solutions are flown in `tests/lesson-packs.test.ts:194-301` (B1, B2, A1, A2, P1, P2, R1, R2), the instructor's re-check at `:347-377`, late grading at `:379-430`; six-DOF S1–S3 in `tests/heavy/lesson-packs-sixdof.test.ts`; designs in `tests/lesson-packs-design.test.ts`.

### 4.8 Recorded validation rows

- Test-pinned disagreement lists (`DISAGREEMENTS`, "the exact set of rows that disagree", `tests/validation/compare.ts:6`):

| File | Lines | Flights | Listed disagreements |
|---|---|---|---|
| `tests/validation/falcon9-webcast.test.ts` (point mass) | `:22-30` | 5 | 16 |
| `tests/validation/timelines.test.ts` (point mass) | `:13-32` | 12 | 33 |
| `tests/heavy/validation-falcon9.test.ts` (six-DOF) | `:20-28` | 5 | 11 |
| `tests/heavy/validation-timelines.test.ts` (six-DOF) | `:14-32` | 12 | 37 |

  Reference data: `tests/validation/reference-data.ts`. Also `tests/validation/pslv-first-stage.test.ts`.
- `docs/VALIDATION.md` (4,172 lines): flight-side sections §2 Falcon 9 (`:143-635`, 199 table lines), §3 Soyuz-2.1a, Electron, Ariane 64 (`:636-1166`, 108), §4 eight more flights (`:1167-1467`, 104), §8 Build (`:2640-3290`, 54), "A designed satellite in the Launch section" (`:3650-3727`). "Table lines" count header and separator lines too. §10 "Re-running" (`:4140-4172`) is where M-PHYSICS-085 puts its note.

### 4.9 Other pinned values the parked report found moved (its "The other goldens", report `:356-372`)

`tests/fleet-defaults.test.ts` `DIRECT_INSERTION_GRID`; `tests/d01-vehicles-identity.test.ts` (Angara-A5 kick); `tests/replay.test.ts` (Soyuz-2.1a max-Q instant); `tests/recheck.test.ts`; `tests/lesson-packs.test.ts`; the validation lists above. And on main since: `tests/integrator-convergence.test.ts:102-133` (§1.1); the PF-04 pin `tests/rendezvous-transfer-fallback.test.ts:193` (§1.12).

### 4.10 Which rules select them (`scripts/verification/change-map.json`, via `select-checks.mjs --files`)

| Changed path | Rules | d01 fleet | six-DOF FP | flex | Apollo (`eo-phy-6/*`) | assessment flights | recheck | packs | heavy / fleet |
|---|---|---|---|---|---|---|---|---|---|
| `src/physics/**`, `src/data/**` (rule `physics-shared`, `:60-65`) | unit `*`, heavy `*`, sixdof-fleet `*`, browser `@flight-journeys`, `satellite`, `recheck` | yes | yes | yes | yes | yes | yes | yes | 34/34, 6/6 |
| `src/astro/base/{egm2008-20,frames,geodesy,gravity,nutation-2000b,sun-moon-tables,sun-moon,time}.ts` (rules `astro` `:93-98` + `astro-propagate` `:99-104`) | 92 unit, 3 heavy (`screening-filter`, `custom-satellite-sixdof`, `reentry-agencies`) | no | no | no | yes (orbit list has `tests/eo-phy-6/*.test.ts`) | no | yes | yes | 3/34, 0/6 |
| `src/astro/base/kepler.ts` (rule `astro` only) | 17 unit (`astro-*`, `architecture`) | no | no | no | no | no | no | no | 0, 0 |
| `src/lessons/assessment/flights.json` (`lessons-worksheets`) | 41 unit, 2 heavy, 7 journeys | no | no | no | no | yes | yes | yes | 2/34, 0/6 |
| `tests/fixtures/recheck/**`, `tests/flex-golden-harness.ts` (`test-harnesses`) | unit `*`, heavy `*`, fleet `*` | yes | yes | yes | yes | yes | yes | yes | 34/34, 6/6 |
| `tests/eo-phy-6/ref/apollo11.json` | no rule but `always-repo-hygiene`: fallback, full set | yes | yes | yes | yes | yes | yes | yes | all |
| `public/lessons/packs/*.json` (`toolchain-and-public`, `all: true`) | full set | yes | yes | yes | yes | yes | yes | yes | all |

Totals in today's discovery: 389 unit files, 34 heavy, 6 six-DOF fleet, 61 journeys. S20 (`:187-190`): at W-L "every `src/astro/base/**` file the flight simulation imports selects what `physics-shared` selects". Today no `src/astro/base` path selects d01, six-DOF, flex, the six-DOF fleet or the flight journeys; `kepler.ts` is in neither `astro-propagate` nor `orbit`.

### 4.11 D-64's content hash

- Decision `docs/DECISIONS.md:60`: "A green long run may be reused when the physics files are unchanged, for heavy and fleet runs only." Not in `docs/development/VERIFICATION.md` (W-O task 1 found the same, `W-O-task1.md:24`, `:215`). No script in `scripts/` or `.github/` computes it (grep for `D-64`, `reuse`, `ls-tree`).
- The list: `reports/CO-6-physics-baseline.md:42-66` (at `5f9aa2e`); the command: `HANDOVER-K2.md:351-357`. It hashes the git object ids of `src/physics`, `src/data`, `tests/heavy`, `tests/sixdof-fleet`, `package-lock.json` and the twelve worker entries (`design/requirement-trades.worker.ts`, `lessons/recheck.worker.ts`, `orbit/{lifetime-altitude,reentry,screening}.worker.ts`, `physics/{attitude-tune,lifetime,monte-carlo,tune}.worker.ts`, `session/flight.worker.ts`, `ui/build/{ratings,readiness}.worker.ts`), plus the line `node 22.23.3` (`.github/workflows/heavy.yml:42`, `:86`, `:115`, `:145`).
- At `d61d9654` it is `ab021b971da332585184fe0f48d2de3c74f778fce8e4e761ff6dee990ca4c3a6` (computed here with that command).
- `src/astro` is not in it. `physics/lifetime.worker.ts` (in it) imports `src/astro/propagate` since W-O. S20 (`:190`): at W-L "`src/astro` joins the list of trees whose content hash D-64 compares". Since W-O, `src/physics/monte-carlo-job.ts` is the D-64 path that made W-O run heavy twice (`W-O-rerecord.md:55`).

---

## 5. Constants with two values (EQ-10, M-PHYSICS-015)

M-PHYSICS-015 (`registry.tsv:132`, cut): "Identical-value constants/helpers de-duplication: TWO_PI, DEG, the six same-form clamps, lerpVec -> vec3.lerp, density.ts DEG -> import RAD,"; S20 (`:185`): "goes first inside each batch"; `S09-eq-identical-output.md:359-361` (W-O inventory §4.2). No literal-guard test exists (`grep` of `tests/` for "literal guard", "M-PHYSICS-015": none; W-O inventory found the same).

| Quantity | Values and sites | Read by the flight? |
|---|---|---|
| Earth's GM | `src/physics/constants.ts:7` `MU_EARTH = 3.986004418e14`; `src/astro/base/egm2008-20.ts:101` `gm: 3.986004415e14` (used by `astro/propagate/core.ts:123`, `:156`, `front.ts:43`) | flight: `MU_EARTH`; relative difference 7.5e-10 |
| Earth's radius | `constants.ts:9` `R_EARTH = 6378137.0`; `physics/geodesy.ts:22`, `astro/base/geodesy.ts:10` `WGS84_A`, `orbit/applications.ts:30` (same value); `egm2008-20.ts:101` `radius: 6378136.3`; literals `astro/propagate/core.ts:104` `REENTRY_DATUM = 6378137`, `front.ts:41` `R_HEIGHT = 6378137`, `render/sky.ts:108`; `constants.ts:11` `R_EARTH_MEAN = 6371000.0` (imported by no file, grep); `orbit/sensors.ts:32`, `orbit/overflights.ts:53` `R_MEAN = 6371e3`; `physics/atmosphere.ts:15` `R_EARTH_USSA = 6356766` (USSA-76's geopotential radius) | flight: `R_EARTH`, `R_EARTH_USSA`, `physics/geodesy.ts` |
| J2 | `constants.ts:15` `J2_EARTH = 1.08262668e-3`; EGM2008 C̄20 = −0.484165143790815e-3 (`egm2008-20.ts:16`) → J2 = 1.08262617e-3 | flight: `J2_EARTH` |
| Earth's rotation | `constants.ts:13` `OMEGA_EARTH = 7.2921159e-5` (flight, and `orbit/{kepler,conjunction,coverage,overflights}.ts`); `astro/base/frames.ts:48` `EARTH_ROTATION_RATE = 7.292115146706979e-5` (propagator: `core.ts:160`, `front.ts:241`); the GMST rate in `orbital.ts:235`, 7.29211585531e-5 rad/s; `constants.ts:21` `SIDEREAL_DAY = 86164.0905` (`mission.ts:1233`, `orbit/applications.ts:34`); `lessons/assessment/diagrams.ts:189` `we = 7.2921159e-5`. 2π/`OMEGA_EARTH` = 86,164.0900 s, 2π/`EARTH_ROTATION_RATE` = 86,164.0989 s. The difference of the two rates is 7.5e-12 rad/s, 4.15 m a day at the equator (computed here) | flight: `OMEGA_EARTH` and `gmst` (two rates in one flight: `theta = gmst0 + OMEGA_EARTH·t`, `simulation.ts:843`, against `gmst(jd)` at `:1600`) |
| Solar constant | `src/orbit/power.ts:59` `SOLAR_FLUX_1AU = 1361`; `src/astro/propagate/core.ts:60` `radiationPressure: 1361 / 299792458` (a second literal 1361; W-O); `src/orbit/attitude.ts:78` comment "1367 at 1 AU in the chapter"; `src/structure/edusat.ts:263` `testFlux: 1367` (a cell's AM0 test condition) | no flight file reads a solar flux (grep of `src/physics` for flux/irradiance: only heating rates) |
| Station height | `src/physics/rendezvous/station.ts:23` `STATION.altitude: 418e3` (the flight's rendezvous target); `src/physics/mission.ts:157` `ISS_A = R_EARTH + 420e3` (`issRaanAt`'s J2 node rate, `:180`); `src/data/orbits.ts:7` `'iss'` preset 420 × 420 km; `src/lessons/pack-sources/ru-24-05-06.ts:40` apogee `420e3` | all four are flight-side (Orbit presets also read `orbits.ts`) |
| Sun's GM, Moon's GM | `src/physics/lunar/ephemeris.ts:22`, `:24` `MU_MOON = 4.902800066e12`, `MU_SUN = 1.32712440018e20`; `astro/propagate/core.ts:58-59` same values as literals ("a test holds bit for bit", `core.ts:53-55`; `tests/astro-propagate-units.test.ts:16`) | flight: `lunar/ephemeris.ts` |
| AU | `src/physics/ephemeris-series.ts:19` `1.495978707e11`; `astro/base/sun-moon.ts:29` `149597870700`, `:41` private `DAU`; `astro/propagate/core.ts:61` `referenceDistance: 149597870700` | series file reached by the flight (Apollo fallback) |
| Flattening | `physics/geodesy.ts:23`, `astro/base/geodesy.ts:11`, `orbit/applications.ts:30`: all `1 / 298.257223563` | flight: `physics/geodesy.ts` |
| Standard gravity | `constants.ts:17` `G0`; `atmosphere.ts:14` `const G0 = 9.80665`; `sim/return-guidance.ts:88` default `g0 = 9.80665`; `nav/sensors.ts:76` `MICRO_G = 9.80665e-6` | flight |
| Normal gravity | `astro/base/geodesy.ts:75-78` Somigliana constants; no flight equivalent on main (the parked `effectiveGravityJ2`, §3.3) | — |
| Sun's direction / LTAN Sun | `orbital.ts:270` true Sun; `orbit/kepler.ts:275` mean Sun; `astro/base/sun-moon.ts:418` `sunState`; `ephemeris-series.ts` `sunPosition`; `lunar/ephemeris.ts:95` `sunState` (DE441 week) | §1.6, §1.7 |
| Sidereal angle | `orbital.ts:233` `gmst` (IAU 1982, UT1 = UTC); `astro/base/frames.ts:244`, `:250`; `orbit/earth-orientation.ts:69`, `:79` (with UT1) | flight: `orbital.ts` |
| TDB − UTC | `lunar/ephemeris.ts:32` `TDB_MINUS_UTC_1969 = 39.75` s; `astro/base/time.ts:130` `tdbMinusTt` with `taiMinusUtc` (:90) | flight (Apollo) |

---

## 6. Size

### 6.1 `budgets.json` at `d61d9654` (kB of 1,000 B raw)

| Group | Ceiling | Last measured, as recorded | Margin |
|---|---|---|---|
| `index-*.js` | 2151.5 (`:47`) | 2113.0 on W-O's branch at `bf1b900f`, before main's AF-1 to AF-9 were merged in (`W-O-task3.md:236`) | 38.5 kB then; after the merge not recorded |
| `other chunks` | 2279 (`:61`) | 2278.9 on W-O's branch at `4d593e5` merged with main `3993d3a` (`_notes.set["other chunks"]`) | 0.1 kB |
| `precache code` | 11223 (`:63`) | 11,222,381 B at `4d593e5` (`_notes.set["precache code"]`) | 0.6 kB |
| `precache` | 12622 (`:62`) | 12,341,164 B (`_notes.set["precache"]`) | 280.8 kB, nearly all of it the data side's room |
| `precache data/` | 1399 | 1118.8 (`W-O-task3.md:253`) | — |
| `flight.worker-*.js` | 5 | 4.5 | 0.5 |
| the other eleven worker entries | 1 each | 0.2–0.3 | — |
| `th-*.js`, `ru-*.js` | 765, 599 | 764.4, 598.3 | 0.6, 0.7 |

- The rule (`budgets.json:3`): "Ceilings only ratchet down. A PR that raises one names the reason here". D-38: only the owner raises a ceiling (`HANDOVER-S20.md:76`). `HANDOVER-S20.md:262`: "a switch that adds code raises ceilings in `budgets.json` in its own pull request, each raise with the owner's signature (D-38)".
- S20's size rule (`:170`): "no more than 40 kB minified added to the flight core and 60 kB to the Orbit workers, measured in the switching pull request". T-1 freed 4,022.4 kB of precache code (`EQ-8-module-workers.md:388-392`).
- The parked branch's size, before T-1: "about 10 kB of nozzle code added 69.1 kB" (S20 `:153`, T-1 row); its question 1, "`lesson-file` +8.3 kB and precache code +50.7 kB over their ceilings, from the nozzle law" (`DECISIONS.md:305`), answered "1.ข" (raise by the measured sizes). `lesson-file-*.js` is no longer a group (`budgets.json:39`).

### 6.2 Where the flight physics lands

- Since T-1 (EQ-8) each worker entry is a stub of imports and the code the workers share with the page is in shared chunks counted under `other chunks` (`EQ-8-module-workers.md:381-390`).
- The initial load on W-O's head lists 34 files (`W-O-task3.md:454`): `index`, `vec3`, `orbital`, `ephemeris-series`, `mission`, `geodesy`, `propagate`, `orbits`, `kepler`, `disposal`, `sgp4`, `reentry`, `real-sky`, `coverage`, `linear`, `simulation`, `vehicle-spec`, `csv-text`, `recheck`, `download`, `verdict-core`, `lifetime-altitude`, `autotune`, `attitude-tune-job`, `monte-carlo`, `readiness-core`, `ratings-budget`, `requirement-trades`, `screening-job`, `reentry-job`, `text`, `recorder`, and the CSS. `ephemeris-series` is a chunk of its own there and not in W-O's base list (`:378`), where `geodesy` was. The chunk names are the bundler's.
- The only chunk whose module list is recorded is `propagate-*.js` (77,520 B on W-O's head: `activity`, `msis-data`, `msis`, `density`, `dop853`, `environment`, `shadow`, `core`, `front`; `W-O-task3.md:273`). Which chunk holds `src/astro/base/*` and which holds each flight module is not recorded (§7).
- Workers that run the flight (§2.4): `flight`, `tune`, `monte-carlo`, `ratings`, `readiness`, `recheck`.

---

## 7. Not established

- **Whether the parked branch merged into `d61d9654` typechecks or builds.** The dry merge is textual (§3.3). A `grep -w` for the names it removes found no new caller on main, but type changes (`EomIntegrator`, `holdDownRelease`'s signature, `debrisRowAltitude`'s return) and changed meanings (`eciToLatLon` geodetic, used by `ui/map.ts`) were not checked by a compiler. Nothing was run on the merged tree.
- **How the 13 auto-merged files read after the merge**, in particular `main.ts`, `render/scene.ts`, `ui/telemetry.ts`, `rigid/debris-runtime.ts`, `sim/types.ts`: not read hunk by hunk.
- **Which modules sit in which shared chunk**, and so where W-L's code would be counted: no build with source maps was made (`propagate-*.js` is the only chunk with a recorded module list). `index-*.js`'s size after W-O merged main is not recorded.
- **Which Launch readouts M-PHYSICS-022 means by "long-term answers".** The registry title is the only text (cut at 140 characters, as are -023, -024, -028); its home S14 is a draft not on main. §1.8 lists where the flight flies the exponential table above 86 km.
- **Full texts of M-PHYSICS-022, -023, -024, -028, -015** beyond 140 characters: `registry.tsv` and `assignment.tsv` cut them. `S13-r4-vehicle-realism.md:361`, `:368` give 023 and 024 in full (Thai).
- **The import graph's completeness:** regular expressions, relative paths only; type-only imports are not followed; `export * from` is read as an import like the others. Not checked against a bundler's graph. The six-DOF closure was taken from `rigid/runtime.ts` alone.
- **The height grep of §1.2** does not separate heights of a point (atmosphere, ground) from heights of an orbit's shape (apsides, insertion targets); each site would have to be read.
- **Whether the lesson-pack files hold any number recorded from a flight.** They are generated from `src/lessons/pack-sources/*.ts`; the tests fly the worked solutions. Not read lesson by lesson.
- **Row-by-row content of `docs/VALIDATION.md`** that the re-baseline would re-record: only table lines were counted (§4.8).
- **Whether `claude/pd-r41-s1`'s Vulcan comment is still true** of today's flights (it quotes measurements "at 5055370"). Not measured.
- **The parked report's measured numbers** (fleet 156 of 222 rows, the "Recorded → HEAD" hashes, the findings) are from `19eb5da`, 124 main commits ago; they were read, not re-measured. The equality of main's pinned values with its "Recorded" column (§4) was checked string by string.
- **Whether `rigid/vehicle-data.ts`'s `RIGID_DATA_ASSUMPTIONS` text enters any hash** (it is carried on every snapshot, `rigid-data-assumptions.test.ts:29` on the branch). Not traced.
- **The heavy and fleet run counts and times** for W-L: not estimated. `HANDOVER-S20.md:260` budgets one heavy and fleet run at W-L.
- **The rate and frame questions of §1.6** (which inertial frame the flight's state is in, and whether `gmst0 + OMEGA_EARTH·t` or `gmst(jd)` is meant): read from comments and `S20-WO.md:394` only.
