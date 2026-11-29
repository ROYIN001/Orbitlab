# W-O inventory: today's Orbit-side code, read before the switch is planned

> **What this is.** A read-only inventory made on 2026-11-28 for the work plan of W-O (plan [S20](../plan/S20-physics-foundation.md) §5.3), on main at `61c2947`. Nothing was edited, built or tested to make it. One reader with no part in the track wrote it from a list of twelve questions; the orchestrating session then checked eleven of its statements against the code (the re-export of `ephemeris-series.ts` and Apollo's import of it, both values of the Moon's GM, the radiation pressure, every call of `propagateKepler`, the imports of `tests/eclipse.test.ts`, the pin of 1367 W/m² in `tests/power.test.ts`, the three imports of `src/lessons/recheck.ts`, the import guard of `tests/propagator.test.ts`, the condition of the `e >= 1` branch) and found each as written. It has not had an independent review, and its last section lists what it did not establish. The draft plan that uses it is [S20-WO](../plan/S20-WO.md).
>
> **Since it was written:** PF-13 (the gravity field) was published on the owner's ruling of 2026-11-28; where the text below says its files are on the branch `claude/p-pf13-s1` only, they have since been put up as a pull request.
>
> **The import graph** it cites ("graph") came from a script that was not committed: a parse by regular expressions of every `import`, `export … from`, `import()` and `new URL(…, import.meta.url)` in `src/**/*.ts`, with type-only imports dropped. Its limits are in "Not established".
---

## 1. The numerical propagator today

### 1.1 Files of `src/physics/propagator/` (1,817 lines)

| File | Lines | Exports (line) |
|---|---|---|
| `propagate.ts` | 296 | `REENTRY_ALTITUDE = 120e3` (:31); `OrbitSample` (:42); `PropagationResult` (:57); `PropagationOptions` (:65); `Elements` (:87); `elementsOf` (:89); `stateAt` (:114); `dragRates` (:213); `propagate` (:294). Private: `STEP_MAX = 5*86400` (:40), `cowell` (:152, Dormand–Prince 5(4) :138-150), `meanElements` (:251), `PERIGEE_ARC_HEIGHT = 300e3` (:211) |
| `forces.ts` | 136 | `J3_EARTH` (:28), `J4_EARTH` (:29), `MU_SUN` (:30), `MU_MOON` (:31), `P_SUN` (:33), `ForceModel` (:35), `ALL_FORCES` (:47), `Spacecraft` (:49), `gravityAcceleration` (:60), `thirdBody` (:90), `inShadow` (:98), `acceleration` (:107) |
| `density.ts` | 79 | re-export `geodetic` (:34), `TOP_OF_ATMOSPHERE = 2_500_000` (:37), `heightKm` (:40), `msisInput` (:51), `airDensity` (:75) |
| `ephemeris.ts` | 8 | one line: `export { AU, moonPosition, sunPosition, type V3 } from '../ephemeris-series';` (:8) |
| `activity.ts` | 310 | `Indices` (:33), `DailyActivity` (:43), `Activity` (:46), `ECSS_LEVELS` (:54), `EcssLevel` (:59), `indicesAt` (:62), `indicesOver` (:70), `kpToAp` (:87), `dailyAp` (:92), `SolarDaily` (:105), `loadSolarDaily` (:109), `CYCLE_MINIMA` (:118), `CYCLE_MONTHS` (:121), `MeanCycle` (:123), `meanCycle` (:164), `ForecastSide` (:184), `MeasuredActivity` (:186), `measuredActivity` (:203) |
| `msis.ts` | 885 | `MsisInput` (:29), `MsisOutput` (:53), `MSIS_DEFAULT_SWITCHES` (:64), `gtd7` (:794), `gtd7d` (:872), `msisDensity` (:883) |
| `msis-data.ts` | 71 | coefficient tables `pt, pd, ps, pdl, ptm, pdm, ptl, pma, pavgm` (:17-71) |
| `spacecraft.ts` | 32 | `spacecraftFor(kind, mass)` (:30): `{ mass, area: AREA[kind] ?? 10, cd: 2.2, cr: 1.3 }` |

### 1.2 Parts of the propagator outside its folder

| File | Lines | What | Note |
|---|---|---|---|
| `src/physics/ephemeris-series.ts` | 59 | `AU` (:19), `sunPosition` (:29), `moonPosition` (:38), type `V3` (:14) | The propagator's Sun and Moon. Header :1-11: "Kept apart from both so the flight never imports the propagator". Also imported by `src/physics/lunar/ephemeris.ts:18` (Apollo), see §9 |
| `src/physics/lifetime-job.ts` | — | `runLifetimeJob` (:12), `LifetimeRequest`, `LifetimeReply`; imports `propagate` (:6) | Worker wrapper with inline fallback (:18-27) |
| `src/physics/lifetime.worker.ts` | 13 | worker entry; `import { propagate } from './propagator/propagate';` (:1) | |

### 1.3 Imports from outside the folder

| Importing file:line | Import (exact) | Class |
|---|---|---|
| `forces.ts:23` | `import { MU_EARTH, OMEGA_EARTH, R_EARTH, J2_EARTH } from '../constants';` | (a) constants; the same file is read by the flight (see §4) |
| `propagate.ts:25` | `import { MU_EARTH, R_EARTH, J2_EARTH, OMEGA_EARTH } from '../constants';` | (a) same |
| `density.ts:27` | `import { gmst } from '../orbital';` | (b) function shared with the flight (`src/physics/simulation.ts:53` imports `gmst`) |
| `density.ts:31` | `import { geodetic } from '../geodesy';` | (b) shared with the flight: `simulation.ts:30`, `sim/fall.ts:10`, `sim/crew-descent.ts:25`, `sim/module-entry.ts:26`, `rigid/escape.ts:35`, `measured-wind.ts:27` |
| `ephemeris.ts:8` | `export { AU, moonPosition, sunPosition, type V3 } from '../ephemeris-series';` | (b) functions shared with the flight's Apollo module through `lunar/ephemeris.ts:18`; `AU` (a) |
| `activity.ts:30` | `import type { SpaceWeather } from '../../provider/space-weather';` | (a) type |
| `activity.ts:110` | `import('../../data/solar-daily.json')` (dynamic) | (c) data file under `src/data` |
| `spacecraft.ts:11` | `import type { SatelliteKind } from '../../types';` | (a) type |

`msis.ts` and `msis-data.ts` import only each other (`msis.ts:27`).

`tests/architecture.test.ts:159-168` ("keeps src/astro free of imports from the rest of src") checks every
specifier, type-only and dynamic ones included (`specifiers`, :97-102; `targetDir`, :105-113). Moved as they are,
`activity.ts` (:30, :110), `spacecraft.ts` (:11), `density.ts` (:27, :31), `forces.ts` (:23), `propagate.ts` (:25)
and `ephemeris.ts` (:8) would each fail it. A root file such as `src/types.ts` resolves to the directory name
`types`, which is not `astro`.

---

## 2. Who calls it

### 2.1 Direct importers in `src/` (runtime and type)

| Caller:line | Names | Side |
|---|---|---|
| `src/physics/lifetime-job.ts:6-7` | `propagate`, type `PropagationOptions`, `PropagationResult`, `V3` | Both: `runLifetimeJob` is used by `src/ui/lifetime.ts:17` (dialog opened from Launch after a flight, `main.ts:1130` `this.lifetime.openFor(this.orbitHandoffNow(), …)`, and from the Orbit playground, `ui/orbit/playground.ts:897-903` via `main.ts:688`), `src/ui/build/satellite-bench.ts:32` (Build), `src/ui/lessons/design-key.ts:9` (lessons) |
| `src/physics/lifetime.worker.ts:1` | `propagate` | Worker of the above |
| `src/orbit/lifetime-now.ts:11` | `propagate` | Orbit/design; used by `src/lessons/recheck.ts:66` |
| `src/orbit/reentry.ts:25,27,28` | `propagate`, types `OrbitSample`, `PropagationResult`, `Activity`, `Spacecraft` | Orbit (re-entry tool); also `design/satellite-area.ts` (graph) |
| `src/orbit/reentry-job.ts:11-13` | `propagate`; types | Orbit |
| `src/orbit/ballistic.ts:27-29` | `dragRates`, `elementsOf`, `propagate`; types | Orbit |
| `src/orbit/lifetime-altitude.ts:36-38,43` | `propagate`, `ECSS_LEVELS`, types; re-exports type `EcssLevel` | Orbit / requirements page |
| `src/orbit/disposal.ts:23-25` | `dragRates`, `indicesOver`, types | Orbit / Build (design) |
| `src/orbit/satellite-air.ts:23-24,27` | `airDensity`, `ECSS_LEVELS`, types | Orbit / Build (drag make-up) |
| `src/orbit/power.ts:34` | `AU`, `sunPosition` (from `propagator/ephemeris`) | Build power sizing (`design/`, `structure-host/power-env.ts`) |
| `src/orbit/handoff.ts:18-20` | `spacecraftFor`; types `Spacecraft`, `V3` | Orbit (hand-off from Build/Launch) |
| `src/orbit/playground-model.ts:21` | `spacecraftFor` | Orbit |
| `src/orbit/satellite-cores.ts:39-40` | types only | — |
| `src/orbit/mean-state.ts:17` | type `V3` only | — |
| `src/ui/lifetime.ts:18-20` | `ECSS_LEVELS`, `loadSolarDaily`, `measuredActivity`; types | Both (see first row) |
| `src/ui/orbit/sky-panel.ts:63` | `loadSolarDaily`, `measuredActivity` | Orbit |
| `src/ui/build/satellite-bench.ts:33` | type `PropagationResult` | Build |
| `src/worksheets/cases.ts:20` | `kpToAp`, type `Activity` | Worksheets |
| `src/lessons/progress.ts:17` | types `Activity`, `DailyActivity` | — |

The graph finds 89 `src` files that reach `src/physics/propagator/` at runtime, transitively (among them all of
`src/ui/build/*`, `src/design/*` model files, `src/lessons/recheck.ts`, `src/lessons/pack-sources/*`, `src/mcp.ts`,
`src/main.ts`, `src/structure-host/*`).

### 2.2 Does the flight or the Apollo run reach the propagator?

- Graph from `src/physics/simulation.ts`: it reaches no file under `src/physics/propagator/` and no file under
  `src/orbit/`. It does reach `src/physics/ephemeris-series.ts` by
  `simulation.ts -> sim/apollo.ts -> lunar/ephemeris.ts -> ephemeris-series.ts`, and `constants.ts`, `geodesy.ts`,
  `orbital.ts`, `mission.ts` directly.
- So `forces.ts`, `density.ts`, `msis.ts`, `activity.ts`, `spacecraft.ts` and `propagator/ephemeris.ts` are not
  reached by the flight; the series file the propagator's `ephemeris.ts` re-exports is.
- Repository guard: `tests/propagator.test.ts:229-240` ("imports the propagator from nothing that flies the ascent
  or judges the orbit") allows runtime importers only under `ui/`, `orbit/`, `main.ts`, `physics/lifetime.worker.ts`,
  `physics/lifetime-job.ts`, `worksheets/cases.ts`, and asserts none under `physics/sim/`, `physics/rigid/` or
  `physics/simulation.ts`. It checks direct importers only and matches the string `propagator/`, so it does not see
  `ephemeris-series.ts`.
- One module flies flights and runs the propagator: `src/lessons/recheck.ts` imports `Simulation` (:47) and
  `lifetimeNow` (:66) and `designLessonStart, designValuesNow` (:65); its worker is `src/lessons/recheck.worker.ts`.

---

## 3. Its force model against the base

Base modules on main: `src/astro/base/{time,frames,geodesy,sun-moon,sun-moon-tables,nutation-2000b,kepler}.ts`;
`gravity.ts` and `egm2008-20.ts` on `claude/p-pf13-s1` only. Vector type differs throughout: the propagator uses
tuples `V3 = [number, number, number]` (`ephemeris-series.ts:14`); the base uses `{ x, y, z }`
(`astro/base/geodesy.ts:6`) and `State { r, v }` (`frames.ts:45`). Dates: the propagator takes one-number Julian
dates; the base takes `Jd2 { a, b }` (`time.ts:24`).

### 3.1 Earth gravity

- Today: `gravityAcceleration(r, j2, j3j4)` (`forces.ts:60-87`), central term plus J2, J3, J4 in closed form,
  unnormalised "EGM96" (`forces.ts:6-7`). J2 = `J2_EARTH = 1.08262668e-3` (`constants.ts:15`); `J3_EARTH =
  -2.53265649e-6` (`forces.ts:28`); `J4_EARTH = -1.61962159e-6` (`forces.ts:29`); μ = `MU_EARTH = 3.986004418e14`
  (`constants.ts:7`); R = `R_EARTH = 6378137.0` (`constants.ts:9`). Evaluated on the inertial position, i.e.
  zonal-only, which is rotation-invariant about z. J3 and J4 are switched together (`ForceModel.j3j4`, :37-38).
- Mean-element method: J2 secular rates only (`propagate.ts:258-261`), same constants.
- Base replacement (PF-13, branch only): `fieldAcceleration(f: GravityField, r: V3, degree?, order?): V3`
  (`gravity.ts:83`), "in the Earth-fixed frame r is given in" (:79); `zonalField(gm, radius, j[])` (:27) builds a
  zonal field from J2, J3, …; `EGM2008_20` (`egm2008-20.ts:101`) is `{ gm: 3.986004415e14, radius: 6378136.3,
  degree: 20 }`. Differences visible: Earth-fixed input (needs a frame rotation from `frames.ts`), the model's own
  GM and radius (not `MU_EARTH`/`R_EARTH`), fully normalised coefficients, degree/order arguments, NaN on
  non-finite input. For reference, EGM2008's C̄20, C̄30, C̄40 (`egm2008-20.ts` n = 2-4 rows) give J2 =
  1.0826261738e-3, J3 = -2.5324105e-6, J4 = -1.6198976e-6 (computed here as −C̄n0·√(2n+1); not in the repository).
- The PF-13 branch's test `tests/astro-gravity.test.ts:12-14` imports `J2_EARTH, MU_EARTH, R_EARTH` from
  `src/physics/constants` and `J3_EARTH, J4_EARTH, gravityAcceleration` from `src/physics/propagator/forces`
  (S20 amendment 14(a): "the zonal terms equal the propagator's present ones within 1e-13", 5.0e-16 measured).

### 3.2 Sun and Moon positions

- Today: `sunPosition(jd)` (`ephemeris-series.ts:29-35`) and `moonPosition(jd)` (:38-58), Montenbruck & Gill
  §3.3.2 low-precision series; "geocentric, equatorial (the ecliptic of J2000 turned by the obliquity), m" (:9-11);
  `EPS = 23.43929111°` (:17), the J2000 obliquity; no precession to date. `T = (jd − 2451545.0)/36525` with the
  caller's `jd` taken as is (:30, :39).
- "0.45° from the of-date frame": `docs/VALIDATION.md:3370-3374` — "the propagator's Sun is 0.45° from the orbit
  tools' Sun (0.4543° on 2026-09-26, 0.626° by 2036 …). `sunPosition` uses the J2000 equinox: 0.37° is the
  precession of the equinox since 2000, and the rest its series holding the perihelion at its J2000 longitude. The
  propagator's sunlight-pressure shadow edges therefore move by up to 11 s in low orbit. Recorded, not changed".
  The pinned test is `tests/eclipse.test.ts:230-243` (angle against `sunDirectionEci` within 0.01° of a formula,
  and `> 0.4`). Audit: `docs/development/reports/physics-audit-2026-11-26.md:58`, `:200`, `:235`.
- Base replacement: `sunState(tt: Jd2): State` and `moonState(tt: Jd2): State` (`astro/base/sun-moon.ts:406-429`),
  ERFA `moon98` and `plan94`, "geocentric, GCRF, m and m/s"; TT argument; positions geometric (:13-18).
  `earthMoonBarycentreState` (:412) is heliocentric, mean J2000. Differences: TT two-part date (today UTC one
  number), GCRF axes (today mean J2000 ecliptic rotated by J2000 obliquity, frame bias not applied), velocity
  returned too, `{x,y,z}`.
- `AU`: `ephemeris-series.ts:19` `1.495978707e11`; `astro/base/sun-moon.ts:29` `149597870700` (same double).

### 3.3 Third-body accelerations

- Today: `thirdBody(r, s, mu)` (`forces.ts:90-95`), direct minus indirect, `mu/|d|³·d − mu/|s|³·s`; called with
  `MU_SUN` (:122) and `MU_MOON` (:126). Sun skipped unless `f.sun`; Moon unless `f.moon` (:121-128).
- A second copy of the same formula on `Vec3` is `src/physics/lunar/ephemeris.ts:109-114` (`thirdBody`, used by
  `lunar/cislunar.ts:36`, Apollo), different arithmetic order (`Math.pow(…, 1.5)`).
- No third-body function exists in `src/astro/base/`.

### 3.4 Solar radiation pressure and shadow

- Today: `P_SUN = 4.56e-6` N/m² "at 1 AU on an absorbing surface" (`forces.ts:32-33`); acceleration
  `P_SUN · cr · (A/m) · AU² / |r − s|³ · (r − s)` (:129-134), cannonball, `cr` from `Spacecraft.cr` (`spacecraftFor`
  gives 1.3, `spacecraft.ts:31`). Shadow `inShadow(r, s)` (:98-104): cylinder of radius `R_EARTH` behind the Earth,
  binary, no penumbra.
- A second cylinder test on the Orbit side: `inSunlight(r, jd)` (`src/orbit/passes.ts:69-75`) with
  `sunDirectionEci` and `R_EARTH`; `tests/eclipse.test.ts:180-227` asserts the two agree when fed the same Sun.
- No SRP or shadow function exists in `src/astro/base/`.

### 3.5 Drag and the atmosphere

- Today: `airDensity(r, jd, indices)` (`density.ts:75-79`) → `msisInput` (:51-70) → `msisDensity` (NRLMSISE-00
  GTD7D, `msis.ts:883`); zero above `TOP_OF_ATMOSPHERE` 2,500 km (:37, :77). Air co-rotating:
  `v_r = v − ω × r` with `OMEGA_EARTH = 7.2921159e-5` (`forces.ts:115`, `propagate.ts:224`); drag
  `−½ ρ C_D (A/m) |v_r| v_r` (`forces.ts:117`). Indices from `indicesAt(f.activity, jd)` (`activity.ts:62-67`),
  `floor(jd − a.from)` day index.
- `msisInput`: rotates `r` by `gmst(jd)` about z only (`density.ts:52-54`), then `geodetic(x, y, z)` (WGS-84
  Bowring, two passes, `src/physics/geodesy.ts:33-46`); longitude `atan2(y, x)` (:59); day of year and seconds from
  `jd` as UTC through `Date` (:56-60); `lst = sec/3600 + lon/15` (:65).
- `heightKm(r)` (`density.ts:40-42`) feeds the inertial position straight to `geodetic` (no rotation; header of
  `geodesy.ts:16-17` says heights do not depend on it).
- Base: no atmosphere module. Base geodesy `geodeticFromEcef(r: V3): Geodetic { lat, lon, h }`
  (`astro/base/geodesy.ts:25`), iterated "to convergence under a fixed cap" (:20-24), against today's two passes.
- Owner decision D-10 (`docs/DECISIONS.md:83`): "Move the thermosphere model to NRLMSIS 2.1", terms of use still
  to check; registry `M-PHYSICS-021` open.

### 3.6 Time arguments

| Function | Argument | Treated as |
|---|---|---|
| `propagate(r0, v0, jd0, o)` (`propagate.ts:294`) | `jd0` + `t/86400` (:155, :262) | One-number JD; callers pass UTC (`reentry.ts:87,95` `s.jd`; `ui/lifetime.ts:283` `start.jd`; `lifetime-altitude.ts:119` `s.jd0`; `ui/orbit/playground.ts:901` `this.orbit.jd0 + this.time/86400`) |
| `sunPosition`, `moonPosition` | same `jd` (`forces.ts:110, :126`) | Used as the series' dynamical time; no UTC→TT offset (audit `:200`: "UTC as ephemeris time") |
| `gmst(jd)` in `msisInput` (`density.ts:52`) | same `jd` | As UT1 with UT1 = UTC; no `dut1`. Contrast: the Orbit tools' `earthAngle`/`temeToItrf` add `dut1` (`src/orbit/earth-orientation.ts:68-82`) |
| `msisInput` day and seconds (`density.ts:56-60`) | same `jd` | UTC |
| `indicesAt`/`indicesOver` (`activity.ts:62,70`) | same `jd` | Day index from `DailyActivity.from` |

Base: `utcToTt`, `ttToUtc` (`time.ts:122-123`), `utcToUt1(utc, dut1)` (:137), `tdbMinusTt` (:130),
`eopAt(table, utc): Eop` with a `quality` flag (:161), copying `src/orbit/earth-orientation.ts`'s arithmetic
"operation for operation" (:156-160). Today's `eopAt(jd, e = current)` reads module state set by
`setEarthOrientation` (`earth-orientation.ts:33-37, :53`); the base takes the table as an argument.

### 3.7 Inertial frame and Earth-fixed positions

- Assumed frame: "the equatorial inertial frame the rest of the simulator uses (z along the Earth's axis)"
  (`forces.ts:2-4`). Callers feed: SGP4 TEME states (`src/orbit/reentry.ts:85-87`), the playground's Kepler states
  whose Earth turns by `gmst` (`src/orbit/kepler.ts:204, :212`), the flight's ECI (described as mean equator and
  equinox of date in `src/physics/lunar/ephemeris.ts:5-9`). Sun and Moon arrive in mean J2000 (§3.2). No frame
  conversion is made anywhere in the propagator (audit `:228`: "no precession or nutation anywhere in `src/orbit`
  or `src/physics/propagator`").
- Earth-fixed only inside `msisInput`: `R3(gmst(jd))` (`density.ts:52-54`); `gmst` is the IAU-1982 polynomial on one
  JD (`src/physics/orbital.ts:233-237`, rate `360.98564736629`°/day, :235). No polar motion, no UT1.
- Base replacements: `framesAt(utc: Jd2, eop: { dut1, xp, yp }): Frames` (`frames.ts:270`) giving `gcrfToItrf`,
  `temeToItrf`, `gcrfToTeme`, `gcrfToEme2000`, `gcrfToPef`, `pole`, `gst`, `gmst82` (:39-44); `gmst1982(ut1: Jd2)`
  (:250); `greenwichSiderealTime(ut1)` (:244, IAU 2000B apparent); `polarMotion` (:260); `gcrfToItrfState`
  (:301) with `EARTH_ROTATION_RATE = 7.292115146706979e-5` (:48) for the velocity (:22-23). The rate differs from
  `OMEGA_EARTH = 7.2921159e-5` (`constants.ts:13`), which the drag's co-rotating air uses.
- S20 amendment 8 (`S20-physics-foundation.md:318`) records today's `temeToItrf` is off by up to 16.9 mm from
  the exact IAU-1982 definition (rounded sidereal rate, one-number UT1).

### 3.8 Integrator

- Cowell: Dormand–Prince 5(4), local error on position relative to |r|, `h` ≤ 3600 s, start 30 s, minimum
  0.5 s (`propagate.ts:152-195`); stops at `rn − R_EARTH < REENTRY_ALTITUDE/2` (:182) or perigee
  `a(1−e) − R_EARTH < REENTRY_ALTITUDE` (:187) unless `untilDown`.
- No base integrator; `src/astro/propagate/` does not exist yet (PF-02 names it, `S20-physics-foundation.md:150`).

---

## 4. Constants with more than one value or definition

| Constant | Site:line and value | Read by the flight? |
|---|---|---|
| Moon's GM | `src/physics/propagator/forces.ts:31` `MU_MOON = 4.9048695e12` | No |
| | `src/physics/lunar/ephemeris.ts:22` `MU_MOON = 4.902800066e12` "(DE441)" | Yes: `sim/apollo.ts:28`, `sim/tli-target.ts:45`, `sim/apollo-descent.ts:24`, `sim/apollo-rendezvous.ts:24`, `lunar/cislunar.ts:11`, `lunar/gravity.ts:11`. `docs/development/reports/R0.4-s4-physics-harness.md:109`: "+1 ulp" of this constant changes Apollo 11 |
| Sun's GM | `forces.ts:30` `MU_SUN = 1.32712440018e20` | No |
| | `lunar/ephemeris.ts:24` `MU_SUN = 1.32712440018e20` (same value) | Yes (`lunar/cislunar.ts:11, :36`) |
| Earth's GM | `src/physics/constants.ts:7` `MU_EARTH = 3.986004418e14` | Yes |
| | `claude/p-pf13-s1:src/astro/base/egm2008-20.ts:101` `gm: 3.986004415e14` | — (not on main) |
| | `src/orbit/sgp4.ts:63,66,69` WGS-72old/72/84 `398600.79964`, `398600.8`, `398600.5` km³/s² | No (SGP4's own) |
| Earth's radius | `constants.ts:9` `R_EARTH = 6378137.0` | Yes |
| | `constants.ts:11` `R_EARTH_MEAN = 6371000.0` | (not established which flight files) |
| | `src/orbit/sensors.ts:32`, `src/orbit/overflights.ts:53` `R_MEAN = 6371e3` | No |
| | `src/physics/geodesy.ts:22` `WGS84_A = 6_378_137`; `src/orbit/applications.ts:29` `WGS84 = { a: 6_378_137, … }`; `src/astro/base/geodesy.ts:10` `WGS84_A = 6378137` | `physics/geodesy.ts` yes; the other two no |
| | `egm2008-20.ts:101` `radius: 6378136.3` (branch) | — |
| | `src/render/sky.ts:108` default arg `earthRadius = 6378137` | render |
| | `src/orbit/sgp4.ts:63,66,69` `6378.135`/`6378.137` km | SGP4's own |
| J2 | `constants.ts:15` `J2_EARTH = 1.08262668e-3` | Yes (also `src/orbit/kepler.ts:16`) |
| | EGM2008 C̄20 (branch) → 1.0826262e-3 | — |
| J3, J4 | `forces.ts:28-29` only | No |
| Solar constant | `src/orbit/power.ts:59` `SOLAR_FLUX_1AU = 1361` | No |
| Radiation pressure | `forces.ts:33` `P_SUN = 4.56e-6` N/m² (1367 W/m² over c, comment `power.ts:54-58`) | No |
| | `src/orbit/attitude.ts:90` `solarTorque(flux, …)` takes the flux as argument; its comment says "1367 at 1 AU in the chapter" (:78); called with `SOLAR_FLUX_1AU` (`design/satellite-model.ts:565`) | No |
| | `src/structure/edusat.ts:263` `testFlux: 1367` (a cell's test condition, AM0) | No |
| Speed of light | `src/orbit/applications.ts:24` `C_LIGHT = 299_792_458` (only definition) | No |
| AU | `src/physics/ephemeris-series.ts:19` `1.495978707e11`; `src/astro/base/sun-moon.ts:29` `149597870700`, `:41` `DAU = 149597870.7e3` (private) | Series file is reached by the flight (§9), `AU` itself is used only by `forces.ts:132` and `power.ts:73` |
| | `src/orbit/passes.ts:81, :240` `far = 1.496e11` (a distance to place the Sun, not an AU) | No |
| Station height | `src/physics/rendezvous/station.ts:23` `altitude: 418e3` | Yes (flight rendezvous) |
| | `src/physics/mission.ts:157` `ISS_A = R_EARTH + 420e3` (used by `issRaanAt`, :180) | Yes (`mission.ts`), and Orbit presets via `src/orbit/presets.ts:12, :28` |
| | `src/data/orbits.ts:7` `'iss'` preset `perigee: 420 * km, apogee: 420 * km` | Yes (fleet harness `tests/fleet-harness.ts:157`), and Orbit presets (`src/orbit/presets.ts:10`) |
| Earth's rotation rate | `constants.ts:13` `OMEGA_EARTH = 7.2921159e-5` | Yes; Orbit: `kepler.ts:16`, `conjunction.ts:36`, `coverage.ts:36`, `overflights.ts:22`, propagator drag |
| | `src/astro/base/frames.ts:48` `EARTH_ROTATION_RATE = 7.292115146706979e-5` | No |
| | `src/orbit/sgp4.ts:369` `RPTIM`; `:1084` `w = 7.29211514670698e-5` | SGP4's own |
| | `src/lessons/assessment/diagrams.ts:189` `we = 7.2921159e-5` (local literal) | lessons |
| | `constants.ts:21` `SIDEREAL_DAY = 86164.0905`; `orbital.ts:235` GMST rate | Yes |
| Flattening | `src/physics/geodesy.ts:23`, `src/orbit/applications.ts:29`, `src/astro/base/geodesy.ts:11`: all `1 / 298.257223563` | `physics/geodesy.ts` yes |

### 4.1 D-41

`docs/DECISIONS.md:68`: "| 2026-10-05 | D-41 | Solar constant 1361 everywhere, in the model re-baseline. — "(ก) ใช้ 1361 ทุกที่ ในรอบปรับฐานความแม่นของแบบจำลอง" | Owner's answer, sheet C-K2, key C2-02-D41; as proposed. | R4.5 (M-PHYSICS-020). |"
The proposal it accepted, `docs/development/plan/S08-decisions-set-C.md:34-36`: option (ก) "use 1361 everywhere inside the R4.5 re-baseline with lifetimes before/after"; "ห้ามเปลี่ยนนอก R4.5" (not to be changed outside R4.5); follow-up "R4.5 report and literal-guard test (EQ-10)". `docs/development/plan/data/decisions.tsv:15` repeats it; registry item `M-PHYSICS-027` (open, "Owner call: solar constant 1361 … vs 1367 … P_SUN=4.56e-6").

### 4.2 M-PHYSICS-015 (EQ-10's constants part)

- `docs/development/plan/S09-eq-identical-output.md:359` (Thai): bit-identical constants in several places to be
  made one: `density.ts:44` `DEG = 180/π` (named opposite to `constants.ts`'s `DEG = π/180`; "if one day the import
  is swapped it is wrong by 3283×") → import `RAD`; `G0` in `atmosphere.ts:14` → import; `R_MEAN` in
  `orbit/sensors.ts:32` and `orbit/overflights.ts:53` → `R_EARTH_MEAN`; `WGS84` in `orbit/applications.ts:29` →
  re-export from `geodesy.ts` keeping the object; "`MU_SUN` two copies → one definition with the old literal";
  TWO_PI, six same-form clamps, `lerpVec`, … "then add a literal guard test per RA:(b) item 5 with an allowlist of
  theory-specific values (S02 §02.10)". Acceptance: typecheck and all units pass; d01, six-DOF and flex-golden
  fingerprints unchanged; no chunk grows; "the guard test fails under a sabotage that writes `6371e3` as a new
  literal". `:361`: "MU_MOON **is not equal**, so it goes to R4.5 (M-PHYSICS-020)"; "execution_authorized: false".
- Order: `docs/development/plan/data/folds.tsv:11` "strictly before the R4.5 re-baseline"; S20 §5.3
  (`S20-physics-foundation.md:185`) "goes first inside each batch".
- Guard test today: none found. `grep` of `tests/` and `scripts/` for "literal guard", "M-PHYSICS-015", "EQ-10"
  found only a comment in `tests/eo-phy-6/harness.ts:5`.
- `density.ts:44` today: `const DEG = 180 / Math.PI;` (confirmed).

---

## 5. The other Sun and Moon models

| # | Model | Where | Frame, time | Callers | Serves |
|---|---|---|---|---|---|
| 1 | Montenbruck & Gill series `sunPosition`, `moonPosition` | `src/physics/ephemeris-series.ts:29, :38` | Mean J2000 equator (J2000 ecliptic turned by J2000 obliquity), m; caller's JD as is | `propagator/forces.ts:110,126` (via `propagator/ephemeris.ts`); `src/orbit/power.ts:71` `solarFlux` (distance only); `src/physics/lunar/ephemeris.ts:18, :85` fallback outside the DE441 week, precessed to date | Propagator third body, SRP, shadow; `solarFlux`; Apollo module's out-of-table fallback and the Moon's drawing outside 1969 (`lunar/ephemeris.ts:13-15`) |
| 2 | Astronomical Almanac low precision `sunDirectionEci` (unit vector) | `src/physics/orbital.ts:270-277`; `sunRightAscension` :280 | Of date (L = 280.46° + 0.9856474°/d, obliquity of date), UTC JD | `orbit/passes.ts:70, :79, :238`; `orbit/eclipse.ts:68`; `orbit/coverage.ts:111`; `ui/orbit/ground-track.ts:156`; `render/orbit-view.ts:474`; `ui/map.ts:93`; `main.ts:2559`; `physics/mission.ts:190` (`raanFromLtan`) | Passes (sunlit, Sun elevation), eclipses (β, `inSunlight`, `worstEclipse`), power sizing's eclipse (`design/satellite-model.ts:60, :474`), lighting in the Orbit 3-D view and the flight's 3-D view, Launch map, the flight's LTAN launch planning |
| 3 | JPL DE441 table, 1969 week + series fallback, precessed (IAU 1976) to mean of date | `src/physics/lunar/ephemeris.ts:90` `moonState`, `:95` `sunState`; data `src/data/ephemeris-1969.ts` | Mean equator of date, UTC JD with `TDB_MINUS_UTC_1969 = 39.75` s (:32, :77) | `sim/apollo.ts:28`, `lunar/cislunar.ts:11` (`lunisolar`, :34-36), `sim/tli-target.ts:45`, `main.ts:89` (drawing) | Apollo run (flight) |
| 4 | Mean Sun `meanSunRightAscension` | `src/orbit/kepler.ts:273-275` | Right ascension only, 280.46° + 0.9856474°/d | `nodeLocalTime` (:285), `raanForLocalTime` (:291) → presets, lifetime-altitude (`lifetime-altitude.ts:101`), playground LTAN readout (`ui/orbit/playground.ts:1408`) | LTAN convention (kept as a named convention by PF-14's row, `S20…md:166`) |
| 5 | ERFA `moon98`/`plan94` | `src/astro/base/sun-moon.ts:406-429` | GCRF, TT | tests only | — |

- `render/sky.ts:108` `sunlitAt(r, sunDir, …)` takes the direction as an argument (no model of its own).
- `src/orbit/coverage.ts:110-113` `sunElevationAt` uses `sunDirectionEci` turned by `gmst(jd)` (no UT1), while
  `passes.ts:78-83` `sunElevation` uses `temeToItrf` (with UT1 and pole).
- `solarFlux(jd)` (`power.ts:70-74`) has no runtime caller in `src/` (only the `powerCore` object, `power.ts:280-281`,
  and its interface `satellite-cores.ts:170`); `tests/power.test.ts:60-72` exercises it. Power sizing uses the
  constant `SOLAR_FLUX_1AU` (`design/satellite-model.ts:523, :565`; `design/requirement-inverses.ts:279`;
  `structure-host/power-env.ts:16`).

---

## 6. Orbit readouts that are spherical or geocentric

| Site | Turns what into | Model |
|---|---|---|
| `src/orbit/kepler.ts:205`, `:214` (`stateAt`) | ECI → `lat: asin(r.z/rm)`, `lon: atan2(r.y,r.x) − gmst`, `alt: rm − R_EARTH` | Geocentric latitude; height over the equatorial radius sphere; `gmst(jd)` without UT1 |
| `src/orbit/real-sky.ts:72` (`skyState`) | SGP4 TEME → same three | Geocentric; `alt = rm − R_EARTH`; Earth angle `earthAngle(jd)` (with UT1, no pole) |
| `src/orbit/real-sky.ts:114-123` (`skyPositions`) | catalogue points → `latlon` | Geocentric |
| `src/orbit/maneuvers.ts:488-492` (`stateOnPlan` path) | → `lat`, `lon`, `alt` | Geocentric, `rm − R_EARTH`, `gmst` |
| `src/orbit/applications.ts:218-221` `subSatellite` | → lat, lon | Geocentric; no caller in `src` or `tests` (grep) |
| `src/ui/orbit/playground.ts:1375, :1402, :1406` | shows `now.alt`, `s.alt`, `s.lat`, `s.lon` from the above | Displays the spherical/geocentric values |
| `src/ui/orbit/sky-panel.ts:1481, :1655, :1657` | shows `s.alt`, `s.lat`, `s.lon` from `skyState` | Same |
| `src/ui/orbit/ground-track.ts:139` and the paths it draws (`:188`, `:214`, `:218`, `:234`, `:271`) | plots lat/lon given; `offset`, `alongside` (:48-68) on a sphere | Spherical great-circle geometry |
| `src/ui/orbit/ground-track.ts:157` | subsolar `asin(sun.z)` | Geocentric |
| `src/orbit/kepler.ts:257`, `src/orbit/playground-model.ts:83, :262`, `src/orbit/maneuver-setup.ts:75, :93`, `src/ui/orbit/maneuver-panel.ts:332`, `src/ui/orbit/dom.ts:114` (`altKm`), `src/ui/orbit/playground.ts:1024-1030, :1126` | perigee/apogee/altitude = radius − `R_EARTH` | Equatorial-radius sphere |
| `src/physics/propagator/propagate.ts:52-53, :131-134` (`OrbitSample.perigeeAlt/apogeeAlt` "m over the equatorial radius"), `REENTRY_ALTITUDE` tests `:182`, `:187`, `:265`, `:283` | | Sphere; the lifetime and re-entry tools show these |
| `src/orbit/lifetime-altitude.ts:97` `a = R_EARTH + h` | input altitude → radius | Sphere |
| `src/orbit/overflights.ts:71` `groundRange: angle(sat, site) * R_MEAN` | | Sphere of 6,371 km; site itself WGS-84 (`:60`) |
| `src/orbit/sensors.ts:81-88` | swath and off-nadir | Sphere of 6,371 km |
| `src/orbit/applications.ts:186`, `:208`, `:215` (`dailyTrackSpacing`, `repeatGridSpacing`) | | `R_EARTH` sphere |
| `src/orbit/disposal.ts:16` ("Closed forms on a spherical Earth of radius R_EARTH") | | Sphere |

Already WGS-84 on the Orbit side:
- `src/orbit/applications.ts:43-47` `geodeticToEcef` (stations, targets) and `:72-80` `lookAngles` ("up along
  the ellipsoid's normal"), used by `passes.ts:36, :237`, `overflights.ts:24, :60`, `coverage.ts:39, :160`.
- `src/orbit/coverage.ts:110-113` uses the geodetic vertical of the place.
- The propagator's density: `density.ts:31, :55` via `src/physics/geodesy.ts`.
- `src/orbit/earth-orientation.ts:76-82` `temeToItrf` applies UT1 and polar motion (passes, overflights).

---

## 7. `propagateKepler` and its `e ≥ 1` fallback

- `src/physics/orbital.ts:190-210`. Fallback `:192-205`: `if (!(el.e < 1) || el.a <= 0)`, a fixed chain of
  steps of at most 10 s (`steps = Math.max(1, Math.ceil(Math.abs(dt) / 10))`, :195), second order. Elliptic path
  `:206-209` via `meanFromTrue`/`trueFromMean`/`stateFromElements`.
- Callers (all in `src/`): `src/physics/simulation.ts:1140`, `src/physics/frame.ts:899`,
  `src/physics/sim/apollo-entry.ts:238`, `src/physics/sim/burns.ts:392, :561, :973`,
  `src/physics/sim/debris.ts:730`, `src/ui/map.ts:139, :178`. Every caller is Launch/flight; no file under
  `src/orbit/` or `src/ui/orbit/` calls it. The Orbit side has its own conic code: `src/orbit/kepler.ts:197-214`
  (`stateAt`, with `hyperbolicTrueFromMean` and `nearParabolicState` for `e ≥ 1`).
- Base: `keplerUniversal(s: State, dt: number, mu: number): State` (`src/astro/base/kepler.ts:52`), every conic.
- Pin of today's elliptic path: `tests/kepler-elliptic-pin.test.ts` (21 lines): 204 cases from
  `tests/fixtures/astro/kepler/today-elliptic.json` (made by `make_elliptic_pin.mjs`), each of the six numbers
  compared with `toBe` (bit for bit, :14-20). Header :1-6: "what 'elliptic results identical to today's' is checked
  against when the e >= 1 fallback is replaced by keplerUniversal (PF-15)".
- `tests/astro-kepler.test.ts:10` also imports `propagateKepler`. `tests/kepler-boundary.test.ts` tests
  `src/orbit/kepler.ts`, not `propagateKepler`.
- Change-map consequence: `orbital.ts` is under `src/physics/**`, rule `physics-shared` (all units, all heavy, all
  six-DOF fleet). S20 amendment 9(d) (`S20-physics-foundation.md:321`): "a change to `propagateKepler` itself
  would select every heavy and fleet file, and it waits for W-O".
- Findings recorded about today's paths (`S20…md:326` amendment 14(d); `docs/development/reports/PF-15-kepler.md:57`):
  fallback 5.8 km off after 10 min and 61 km after 1 h at e = 1.04; elliptic path 0.43 m at 1 − e = 1e-3, 29 m at
  1e-6, 23 km at 1e-8, 13,000 km at 1e-10, 9 cm at e = 0.6; "where the switch between the two paths should sit is
  for W-O's plan, because moving it changes elliptic outputs".

---

## 8. What is pinned on the Orbit side

### 8.1 Tests whose numbers come from the propagator or from §3-§5 models

All are in the default suite (`vite.config.ts:176, :182`: `tests/**/*.test.ts` minus `tests/heavy/**`,
`tests/sixdof-fleet/**`, `tests/probe/**`) unless marked heavy.

| Test | Pinned | Kind |
|---|---|---|
| `tests/eo-phy-6/propagator.test.ts` + `tests/eo-phy-6/ref/propagator.json` | Every Cowell/mean case's samples, `steps`, `lifetime` in hex, SHA-256; `acceleration()` force by force in hex (header :1-29) | Bitwise hash; on S20 §5.3's re-record list ("the bitwise references under `tests/eo-phy-6/ref/`") |
| `tests/eo-phy-6/msis-order.test.ts` + `ref/msis.json` | NRLMSISE-00 and `airDensity` bit for bit | Bitwise |
| `tests/propagator.test.ts` | Sun distance `0.9833` AU at J2000 (:57), Moon 368,410 km (:59); shadow (:69-71); drag form (:83, 1e-6); dragRates within 3 % (:104-105); J2 nodal rate (:119, 3 decimals); force-free a within 1 m (:130); station decay 1-6 km/month and Cowell/mean 0.75-1.25 (:139-151); CubeSat 30-365 d / < 4 yr (:161-165); GEO inclination 0.6-1.2°/yr (:172-173); SRP pumps e > 1e-5 (:180); import guard (:212-240) | Bounds |
| `tests/activity.test.ts` | Density to ECSS tables; decay against spheres' re-entry dates (`fixtures/space-weather/spheres.json`) | Bounds |
| `tests/msis.test.ts` | GTD7 against Fortran points (`fixtures/msis/fortran-points.json`) | Golden with tolerance |
| `tests/reentry.test.ts`, `tests/ballistic.test.ts` (`fixtures/reentry/stages.json`, `agencies`, `space-weather/spheres.json`) | Re-entry predictions | Bounds |
| `tests/heavy/reentry-agencies.test.ts` | 100 objects; `expect(s.inside).toBe(FOUND[lead].inside)` and counts of no-B fits (:64-70); 81/85/79 found (:22-24) | Heavy; exact counts |
| `tests/d06-disposal.test.ts` | lifetime ≤ 25 yr after disposal (:154-155), `airDensity`, `ALL_FORCES` | Bounds |
| `tests/design-lessons.test.ts:147` | `sat.lifetime` equals `propagate(...).lifetime / YEAR` (`toBe`) | Self-consistency |
| `tests/lifetime-job.test.ts:94` | worker result `toEqual` inline `propagate` | Self-consistency |
| `tests/orbit-handoff.test.ts`, `tests/d06-satellite-model.test.ts` | use `propagate` / `airDensity` | Bounds (not read case by case) |
| `tests/integrator-convergence.test.ts:83-101` | Dormand–Prince via `propagate`: error at tol 1e-10 ≤ 0.1 m, ratios 30-300 (measured 100 m, 0.94 m, 1.26e-2 m, 1.31e-4 m) | Bounds from today's code (PF-15); its last case (:103-135) flies the flight |
| `tests/eclipse.test.ts:180-227` | `inShadow` with its own `sunPosition` within 2 s of the closed form (:221); `inShadow` and `inSunlight` agree when fed the same Sun (:217) | Bound |
| `tests/eclipse.test.ts:230-243` | Propagator Sun vs `sunDirectionEci` angle within 0.01° of a formula, `> 0.4°` | Bound tied to today's series |
| `tests/power.test.ts:45-48` | `SOLAR_FLUX_1AU` `toBe(1361)` | Exact |
| `tests/power.test.ts:51-56` | `|P_SUN·c − 1367| ≤ 1.5` and `P_SUN·c > SOLAR_FLUX_1AU` | Bound on today's 1367 |
| `tests/power.test.ts:60-72` | `solarFlux` at USNO perihelion/aphelion within 0.2 % | Bound (series distance) |
| `tests/satellite-attitude.test.ts:253-254` | `solarTorque(1367, 1, 0, 0, 1)` prints `'4.56e-6'` | Literal tie to `P_SUN` (comment) |
| `tests/lunar-ephemeris.test.ts:13, :51-59` | `moonPosition` (propagator re-export) within 1,500 km of DE441; Sun distance 1.016 AU | Bounds |
| `tests/passes.test.ts` | Against Skyfield: rise/set < 2 s, top < 5 s, el/az < 0.02°, range < 1 km, Sun el < 0.05°, sunlit equal (:57-80); shadow edges (:93) | Bounds; uses `sunDirectionEci`, `temeToItrf`, `gmst` |
| `tests/fixtures/recheck/expected.json` (via `tests/recheck.test.ts:67, :109`) | Includes `sat.lifetime`, `sat.eclipseMax` ×2, `sat.powerMargin` ×2, `sat.batteryDod` ×2, `sat.disposal25y`, `sat.dataPerDay`, … (grep counts); tolerance `lifetime: { rel: 1e-3 }` (`src/lessons/recheck.ts:137`) | Recorded values; on §5.3's re-record list |
| `tests/lesson-packs-design.test.ts` | Pack design lessons graded on the model's figures; "none asks for the lifetime" (:6) and `PACK_DESIGN_LEVEL = 'moderate'` sets the drag make-up air (`src/lessons/pack-sources/common.ts:51-55`); P6 eclipse ± 1 min (:17-19) | Bounds |
| `tests/astro-*.test.ts` | `astro-frames.test.ts:18` holds the base to today's `temeToItrf`; `astro-time.test.ts:12` to today's `eopAt`; `astro-geodesy.test.ts:9` imports `physics/geodesy`; `astro-kepler.test.ts:10` `propagateKepler` | Cross-checks to today's code |

`tests/fixtures/t1/requests.json` holds requests (including the lifetime, re-entry and lifetime-altitude workers)
for the T-1 digest checks; `tests/browser/t1/README.md:3-7` says no suite runs them.

### 8.2 The change map (`scripts/verification/change-map.json`)

`orbit` rule (line 78):

```json
{ "id": "orbit", "why": "Orbit section, satellite designer and requirements (D06/D07).",
  "paths": ["src/orbit/**", "src/ui/orbit/**", "src/config/satellite-design.ts", "src/config/satellite-spec.ts", "src/provider/**"],
  "checks": {
    "commands": ["@app-build"],
    "unit": ["tests/d06-*.test.ts", "tests/d07-*.test.ts", "tests/kepler*.test.ts", "tests/lambert-boundary.test.ts",
      "tests/sgp4.test.ts", "tests/omm.test.ts", "tests/cdm.test.ts", "tests/conjunction.test.ts",
      "tests/screening-filter.test.ts", "tests/passes.test.ts", "tests/overflights.test.ts", "tests/visibility.test.ts",
      "tests/eclipse.test.ts", "tests/imaging.test.ts", "tests/power.test.ts", "tests/link.test.ts",
      "tests/applications.test.ts", "tests/orbit-*.test.ts", "tests/sky*.test.ts", "tests/real-sky.test.ts",
      "tests/maneuver*.test.ts", "tests/budget.test.ts", "tests/uncertainty.test.ts", "tests/target-plane.test.ts",
      "tests/encounter-plane-labels.test.ts", "tests/earth-orientation.test.ts", "tests/reference-frames.test.ts",
      "tests/satellite-*.test.ts", "tests/ballistic.test.ts", "tests/reentry.test.ts", "tests/propagator.test.ts",
      "tests/msis.test.ts", "tests/activity.test.ts", "tests/sensors.test.ts", "tests/data-provider.test.ts",
      "tests/frames-view.test.ts"],
    "heavy": ["tests/heavy/screening-filter.test.ts", "tests/heavy/custom-satellite-sixdof.test.ts", "tests/heavy/reentry-agencies.test.ts"],
    "browser": ["satellite", "requirements", "mobile-smoke", "fx8-context-loss"] } }
```

`astro` rule (line 93):

```json
{ "id": "astro",
  "why": "S20: the new physics base, not yet called by the app, with its reference fixtures. Its own tests only; the pull request that switches a caller widens this rule (S20 §5.3).",
  "paths": ["src/astro/**", "tests/fixtures/astro/**"],
  "checks": { "commands": ["@app-build"], "unit": ["tests/astro-*.test.ts", "tests/architecture.test.ts"] } }
```

`test-harnesses` excludes `tests/fixtures/astro/**`. The `orbit` rule's unit list does not name
`tests/eo-phy-6/*.test.ts`, `tests/integrator-convergence.test.ts`, `tests/lifetime-job.test.ts`,
`tests/design-lessons.test.ts`, `tests/recheck*.test.ts`, `tests/lunar-ephemeris.test.ts` or
`tests/lesson-packs*.test.ts`.

`node scripts/verification/select-checks.mjs --files src/physics/propagator/forces.ts --json` (run once): rules
`always-repo-hygiene`, `app-build`, `physics-shared`, `privacy-inventory`; checks: commands typecheck, build,
budget; 378 unit files; 34 heavy; 6 six-DOF fleet; 14 browser journeys (`experiment-notebook`,
`launch-explore`, `r2-chooser-late-frame`, `r2-event-jump`, `r2-flight-shell`, `r2-flight-wall`, `r2-shell-smoke`,
`r2-transport-fit`, `r2-transport-fit-clock`, `r2-transport-fit-launch`, `r3-result-setting`, `recheck`,
`satellite`, `watch-controls`). The `orbit` rule does not select it (path is `src/physics/**`). For comparison,
`--files src/astro/base/kepler.ts`: rules `astro` (+ hygiene, app-build, privacy); 9 unit files, no heavy, no
fleet, no browser.

---

## 9. The must-not-move list and what it shares with W-O

How I looked: the runtime import graph (the script described at the top) from `src/physics/simulation.ts` and from
each of the twelve `*.worker.ts`; `grep` for every import of `propagator/`, `ephemeris-series`, `lunar/ephemeris`,
`sunDirectionEci`, `gmst`, `propagateKepler`, `geodesy`, the constants of §4; the imports of each pin file.

### 9.1 Pin files

| Item | Pin files |
|---|---|
| Point-mass flight fingerprints | `tests/d01-fleet-fingerprint.test.ts` (with `tests/fleet-harness.ts`, `tests/flex-golden-harness.ts`) |
| Six-DOF fingerprints | `tests/heavy/sixdof-fingerprint.test.ts` |
| Flexible goldens | `tests/rigid-flex-golden.test.ts`, `tests/heavy/flex-golden.test.ts`, `tests/flex-golden-harness.ts` |
| Other recorded flight outputs (S20 §5.3 list) | `src/lessons/assessment/flights.json` (`tests/assessment-flights.test.ts`), `tests/fixtures/recheck/` (`tests/recheck.test.ts`), the five lesson packs (`tests/lesson-packs*.test.ts`, `tests/heavy/lesson-packs-sixdof.test.ts`), `tests/eo-phy-6/ref/` |
| Apollo run | `tests/eo-phy-6/apollo11.test.ts` + `ref/apollo11.json` (TLI to entry interface, bitwise; counts `moonState`/`sunState` calls via `vi.mock('../../src/physics/lunar/ephemeris')`, :58); `tests/historical-vehicles.test.ts`; `tests/apollo-own-launch.test.ts`; `tests/apollo-computed-guards.test.ts`; `tests/lunar-ephemeris.test.ts`; `tests/heavy/history-sixdof.test.ts` |
| Passes | `tests/passes.test.ts` (+ `tests/fixtures/passes/skyfield-passes.json`) |
| Eclipses | `tests/eclipse.test.ts` |

### 9.2 Shared dependencies found (each with the path that exercises it)

1. **`src/physics/ephemeris-series.ts` is in the flight's import graph.** The propagator's `ephemeris.ts:8`
   re-exports it; `src/physics/lunar/ephemeris.ts:18` imports `moonPosition`/`sunPosition` from it as the fallback
   outside the DE441 table (`state()`, :76-87); `sim/apollo.ts:28` imports `lunar/ephemeris`; `simulation.ts`
   imports `sim/apollo.ts`. Graph: `flight.worker.ts`, `tune.worker.ts`, `monte-carlo.worker.ts`,
   `ratings.worker.ts`, `readiness.worker.ts`, `recheck.worker.ts` all reach it. Whether any pinned flight
   executes the fallback branch: not established (see end). Any edit to the file is under `src/physics/**`.
2. **`tests/eclipse.test.ts` imports the propagator.** `:29` `inShadow` from `propagator/forces`, `:30`
   `sunPosition` from `propagator/ephemeris`; used at `:211-221` and `:239-242`. A change of the propagator's Sun
   or shadow function, or of their paths, moves or breaks these two cases.
3. **Passes and eclipses use functions the flight also uses.** `sunDirectionEci` (`orbital.ts:270`) is read by
   `passes.ts:34`, `eclipse.ts:46`, and by the flight's launch planning (`mission.ts:190` `raanFromLtan`, used for
   `raanMode: 'ltan'` at `mission.ts:460`; the fleet flies `'sso'`, `tests/fleet-harness.ts:158`) and the flight's
   3-D lighting (`main.ts:2559`). `gmst` (`orbital.ts:233`) is read by `orbit/earth-orientation.ts:25` (passes,
   overflights, real-sky), `orbit/kepler.ts:18`, `orbit/coverage.ts:37`, `orbit/maneuvers.ts:20`,
   `ui/orbit/ground-track.ts:14`, the propagator's `density.ts:27`, and by the flight (`simulation.ts:53`,
   `sim/apollo-entry.ts:20`, `mission.ts:14`). `orbit/earth-orientation.ts` itself is imported only by the Orbit
   side (`passes.ts:37`, `overflights.ts:25`, `real-sky.ts:19`, `ui/orbit/sky-panel.ts:64`). PF-11's row lists
   `earthAngle`, `temeToItrf` and `gmst` as superseded; PF-14's lists `sunDirectionEci`
   (`S20-physics-foundation.md:164, :166`).
4. **`src/physics/constants.ts`** (`MU_EARTH`, `R_EARTH`, `J2_EARTH`, `OMEGA_EARTH`) is imported by the
   propagator (`forces.ts:23`, `propagate.ts:25`), by 20+ Orbit files (§4) and by the flight.
5. **The Moon's GM.** One value for the propagator (`forces.ts:31`, 4.9048695e12) and one for Apollo
   (`lunar/ephemeris.ts:22`, 4.902800066e12, DE441). The R0.4 harness records that one ulp on Apollo's constant
   moves Apollo 11 (`docs/development/reports/R0.4-s4-physics-harness.md:109`). `MU_SUN` is the same literal in both
   (`forces.ts:30`, `lunar/ephemeris.ts:24`); M-PHYSICS-015 merges those two "with the old literal".
6. **`src/physics/geodesy.ts`** (`geodetic`) is the propagator density's height (`density.ts:31`) and the flight's
   (`simulation.ts:30`, `sim/fall.ts:10`, `sim/crew-descent.ts:25`, `sim/module-entry.ts:26`, `rigid/escape.ts:35`,
   `measured-wind.ts:27`), Launch telemetry (`ui/telemetry.ts:40`, `ui/watch-logic.ts:20`, `main.ts:108`) and
   rendering (`render/datum.ts:19`).
7. **The `e ≥ 1` fallback.** `propagateKepler` (`orbital.ts:190`) has only flight callers (§7). Whether a pinned
   flight takes its `e ≥ 1` branch: not established.
8. **Station height and ISS preset.** `data/orbits.ts:7` (420 km) and `mission.ts:157` (`ISS_A`, 420 km) are read
   by the fleet (`tests/fleet-harness.ts:157`) and by the Orbit presets (`orbit/presets.ts:10, :12, :28`).
   `physics/rendezvous/station.ts:23` (418 km) is the flight's.
9. **Lessons recheck mixes both.** `src/lessons/recheck.ts:47` (`Simulation`) and `:65-66` (`designValuesNow`,
   `lifetimeNow` → `propagate`); `tests/fixtures/recheck/expected.json` holds `sat.lifetime`, `sat.eclipseMax`,
   `sat.powerMargin`, `sat.batteryDod` beside the flight records. A propagator, eclipse or power change moves the
   design entries of a file that is on the flight re-record list.
10. **The lifetime dialog in Launch.** `main.ts:1130` opens `LifetimeDialog` on the flight's orbit; it runs the
    propagator on a copy of the flight state; the flight is not changed by it (`src/ui/lifetime.ts:1-7`).
11. **`tests/integrator-convergence.test.ts`** imports both `propagate` (:8) and `Simulation` (:12); its
    Dormand–Prince case pins the propagator (:83-101), its last case the flight (:103-135).

Not found: any runtime import from `src/physics/sim/`, `src/physics/rigid/`, `src/physics/simulation.ts` or
`src/physics/frame.ts` into `src/physics/propagator/` or `src/orbit/` (graph from `simulation.ts`; the import
guard at `tests/propagator.test.ts:229-240`).

---

## 10. Workers and size

### 10.1 Worker entries (graph, runtime imports)

| Worker | Reaches `physics/propagator/` | Reaches `ephemeris-series.ts` | Reaches Orbit tools (`orbit/power`, `eclipse`, `passes`, `kepler`) |
|---|---|---|---|
| `src/physics/lifetime.worker.ts` | yes (direct, :1) | yes | no |
| `src/orbit/reentry.worker.ts` | yes | yes | no |
| `src/orbit/lifetime-altitude.worker.ts` | yes | yes | `kepler` |
| `src/lessons/recheck.worker.ts` | yes (`recheck.ts -> orbit/lifetime-now.ts`) | yes | all four (via `design/satellite-model.ts`) |
| `src/design/requirement-trades.worker.ts` | yes (`requirement-trades.ts -> design/satellite-area.ts -> orbit/reentry.ts`) | yes | all four |
| `src/orbit/screening.worker.ts` | no | no | `kepler` (via `real-sky.ts`) |
| `src/session/flight.worker.ts`, `src/physics/tune.worker.ts`, `src/physics/monte-carlo.worker.ts`, `src/ui/build/ratings.worker.ts`, `src/ui/build/readiness.worker.ts` | no | yes (via Apollo) | no |
| `src/physics/attitude-tune.worker.ts` | no | no | no |

### 10.2 `budgets.json` (ceilings, kB of 1000 B raw)

```
"_precache_split": { "dataBaselineKB": 1126.9 },
"index-*.js": 2151.5, "index-*.css": 182.5,
"flight.worker-*.js": 5, "tune.worker-*.js": 1, "monte-carlo.worker-*.js": 1, "ratings.worker-*.js": 1,
"readiness.worker-*.js": 1, "reentry.worker-*.js": 1, "lifetime.worker-*.js": 1, "screening.worker-*.js": 1,
"attitude-tune.worker-*.js": 1, "recheck.worker-*.js": 1, "lifetime-altitude.worker-*.js": 1,
"requirement-trades.worker-*.js": 1,
"other chunks": 2241, "precache": 12576, "precache code": 11177, "precache data/": 1399,
"author-view-*.js": 26.5, "check-view-*.js": 12, "workspace-content-*.js": 35, "workspace-content-*.css": 5,
"structure-*.js": 293, "structure-*.css": 27, "structure-en-*.js": 67, "structure-ru-*.js": 107,
"ru-*.js": 599, "th-*.js": 764
```

`_notes` keys: `rule` ("Ceilings only ratchet down…"), `units`, `groups`, `set`, `removed`, `d38`. After T-1
(PR #268) each worker is an entry chunk of the main build and shared code sits in `other chunks`
(`docs/development/HANDOVER-S20.md:79`). S20's size rule: ≤ 40 kB minified added to the flight core, ≤ 60 kB to
the Orbit workers, measured in the switching pull request (`S20-physics-foundation.md:170`); HANDOVER `:243`
says the targets are still measured in each switch.

---

## 11. Earlier plan text W-O carries

- **M-PHYSICS-020** (registry `docs/development/registry.tsv:296`; same text `plan/data/assignment.tsv:296`, P2 / L /
  realism, home S14, package R4.5): "Long-term propagator realism: Sun (and Moon) on one of-date ephemeris (removes
  the 0.45 deg / up to 11 s SRP shadow-edge offset), MU_MOON = " — the title is cut at that point in both files.
  Its home section S14 is not on main (S20 §5.3 says S14 is "still a draft on the plan branch (`c2af8ae`)"; that
  object is not in this clone). Other descriptions of R4.5's content: `docs/development/plan/S01-executive-summary.md:134`
  ("R4.5 … covers Sun/Moon of-date, MU_MOON, the solar constant (D-41) and the effect of D-10 …, one re-record the
  owner approves"); `docs/DECISIONS.md:239` (D-51 authorises J2/WGS-84 only; "the rest of R4.2 and R4.5 (of-date Sun
  and Moon, MU_MOON, D-41, D-10) is not included"); `plan/data/packages.tsv:61` (R4.5 = M-PHYSICS-020, -022, -025,
  -026, -028, -078). Order: `plan/data/folds.tsv:11, :13` (M-PHYSICS-015 and M-PHYSICS-010 before M-PHYSICS-020).
- Other open items naming the propagator, the Moon's GM, the solar constant or geodetic readouts
  (registry titles, cut at ~140 characters where shown):

| Id | Package | Title (registry) |
|---|---|---|
| M-PHYSICS-015 | EQ-10 | "Identical-value constants/helpers de-duplication: TWO_PI, DEG, the six same-form clamps, lerpVec -> vec3.lerp, density.ts DEG -> import RAD," |
| M-PHYSICS-010 | EQ-9 | "Cowell propagator: FSAL reuse of the 7th Dormand-Prince stage, preallocated stage sums in the same order, msisInput year cache, exact-jd mem" |
| M-PHYSICS-002 | R0.4 | "Record bitwise characterisation harnesses at base (Cowell propagator cases, Apollo 11 point-mass fingerprint, deriv-call counter, MSIS call-" |
| M-PHYSICS-021 | DEC | "Owner decision D-10: thermosphere model (port NRLMSIS 2.1 under NRL terms, or keep NRLMSISE-00 and show the measured early bias at the numbe" |
| M-PHYSICS-022 | R4.5 (S20: W-L) | "Atmosphere above ~86-100 km differs between Launch (Vallado exponential table) and lifetime/re-entry (NRLMSISE-00): make answers consistent" |
| M-PHYSICS-026 | R4.5 (S20: PF-15/W-O) | "propagateKepler hyperbolic/parabolic fallback is a crude 2nd-order 10 s chain: replace with an analytic universal-variable solution before a" |
| M-PHYSICS-027 | DEC | "Owner call: solar constant 1361 W/m2 (power, IAU 2015) vs 1367 W/m2 (propagator SRP P_SUN=4.56e-6)" |
| M-PHYSICS-024 | R4.2 | "Launch uses a spherical equatorial-radius Earth for ground track, impact points and sites; Orbit uses WGS-84 (~0.19 deg / 21 km at Baikonur/" |
| M-ORBIT-022 | R4.6 | "Opt-in numerical (Cowell) propagation in Orbit Engineer alongside Kepler/SGP4" |
| M-ORBIT-023 | R4.6 | "Re-entry/lifetime prediction accuracy: first-set criterion missed (33/66 within 20 %), two-set 79 % vs 80 % target, spheres 8-23 % early (NR" |
| M-ORBIT-046 | R4.3 | "One satellite model contract and its known misses: D06 simplifications, D07-vs-D06 sizing disagreement, TM-113111 arcjet row, propagator Sun" |
| M-ORBIT-005 | FX-4 | "Re-entry/lifetime/altitude inline (no-worker) fallback runs synchronously: Stop impossible and a cancelled run can resolve as a truncated "f" |
| M-PLATFORM-034 | EQ-7 | "Load WebMCP tools, Monte Carlo window, lifetime dialog and report code on demand (P3, safe part)" |
| M-LAUNCH-045 | EQ-7 | (folds row `S18-execution-model.md:167`: the shared tail of `propagateKepler` before the universal-variable Kepler) |

- S20-wave2 on what W-O inherits: `plan/S20-wave2.md:215` (the e ≥ 1 replacement at W-O, elliptic kept);
  `:273` (PF-16 delivers budget and trajectories; the state-by-state comparison is W-O's); `:340` (PF-16 assumes the
  reference's own GM of Sun and Moon and its radiation pressure; "where W-O chooses another constant for the app
  (D-41), the difference is a known offset that W-O computes").

---

## 12. Things a planner should know

1. **`propagateKepler` has no Orbit-side caller.** PF-15 and HANDOVER say its fallback is replaced "when its callers
   switch at W-O", but every caller is in the flight or the Launch map (§7); the file is `src/physics/orbital.ts`
   (rule `physics-shared`). The Orbit side has a second, separate conic implementation (`src/orbit/kepler.ts:197-214`).
2. **The propagator's Sun file is in the flight's graph.** `ephemeris-series.ts` is reached by `simulation.ts`
   through Apollo's fallback (§9.2 item 1). Its header (`:3-6`) states the opposite intent.
3. **A pinned Orbit test imports the propagator directly:** `tests/eclipse.test.ts:29-30` (passes and eclipses are
   on the must-not-move list).
4. **Two `thirdBody` copies** (`forces.ts:90` on tuples, `lunar/ephemeris.ts:109` on `Vec3`), **two `MU_SUN`
   copies**, **two `MU_MOON` values**, **two cylinder-shadow tests** (`forces.ts:98`, `passes.ts:69`), **two
   geodetic inverses** (`physics/geodesy.ts:33`, `astro/base/geodesy.ts:25`), **two `geodeticToEcef`**
   (`orbit/applications.ts:43`, `astro/base/geodesy.ts:46` `ecefFromGeodetic`), **two `eopAt`**
   (`orbit/earth-orientation.ts:53`, `astro/base/time.ts:161`), **three Earth rotation rates** (§4).
5. **Two Earth angles on the Orbit side:** `earthAngle`/`temeToItrf` (with UT1, pole) in `real-sky.ts`, `passes.ts`,
   `overflights.ts`; bare `gmst(jd)` (UT1 = UTC) in `orbit/kepler.ts`, `coverage.ts`, `maneuvers.ts`,
   `ui/orbit/ground-track.ts` and the propagator's density.
6. **`subSatellite`** (`orbit/applications.ts:218`) and **`solarFlux`** (`orbit/power.ts:70`) have no runtime
   caller in `src` (grep); `solarFlux` is tested (`tests/power.test.ts:60-72`).
7. **`density.ts:44` `DEG = 180 / Math.PI`** is the inverse of `constants.ts`'s `DEG` (M-PHYSICS-015 names it).
8. **The mean-element method takes the osculating start as mean** (audit `physics-audit-2026-11-26.md:436`,
   `propagate.ts:253`), and uses J2 secular rates and drag only, no Sun/Moon/SRP (`propagate.ts:14-20`).
9. **The lifetime dialog is Launch UI too** (`main.ts:1130`), so a W-O change to the propagator changes what Launch
   shows after a flight, without changing the flight.
10. **Moving `activity.ts`** under `src/astro` would carry a dynamic import of `src/data/solar-daily.json`
    (`activity.ts:110`) and a type import from `src/provider` (`:30`), both refused by
    `tests/architecture.test.ts:159-168`; `spacecraft.ts:11` imports from `src/types.ts`.
11. **PF-13 is unpublished**; its test imports `J3_EARTH`, `J4_EARTH`, `gravityAcceleration` from
    `src/physics/propagator/forces` (`claude/p-pf13-s1:tests/astro-gravity.test.ts:14`); a move of `forces.ts`
    breaks that import when the branch lands.
12. No skipped or `todo` test in the files of §8 (grep for `.skip`, `.todo`, `skipIf`, `runIf`).

---

## Not established

- **Full text of M-PHYSICS-020** and the MU_MOON value it intends: the registry and `assignment.tsv` cut the title at
  "MU_MOON = "; S14 (its home) is not on main and `c2af8ae` is not in this clone (`git cat-file` failed). Also the
  full titles of M-ORBIT-046, M-PHYSICS-026, M-ORBIT-023 (cut in the registry).
- **Whether any pinned flight executes `ephemeris-series.ts`** (the out-of-table fallback of `lunar/ephemeris.ts:84-86`).
  By dates the Apollo 11 run lies inside the DE441 week (`lunar/ephemeris.ts:11-12`), and `sim/apollo.ts:272-280`
  turns the lunar profile off for other launches outside the table unless `flownLaunch`; I ran nothing to confirm.
  `main.ts:2637-2765` (drawing) calls `moonState` for any frame date.
- **Whether any pinned flight takes the `e ≥ 1` branch of `propagateKepler`** (`orbital.ts:192`). Not run.
- **Which flight files read `R_EARTH_MEAN`** (not grepped exhaustively).
- **Completeness of the import graph:** regex-based; it drops `import type` and all-`type` specifier lists, follows
  `import()` and `new URL(…)`, resolves only relative `.ts` paths. Its results agree with the repository's own guard
  (`tests/propagator.test.ts:229-240`) for direct propagator importers. Not verified against a bundler's module graph.
- **Exact numbers pinned inside** `tests/orbit-handoff.test.ts`, `tests/d06-satellite-model.test.ts`,
  `tests/reentry.test.ts`, `tests/ballistic.test.ts`, `tests/activity.test.ts`, `tests/lesson-packs.test.ts`,
  `tests/assessment-flights.test.ts`: read by imports and headers only, not case by case.
- **Whether `src/lessons/assessment/flights.json` or the five lesson packs read any propagator, eclipse or power
  value**: the pack sources say "None of the five asks for the lifetime" (`pack-sources/common.ts:51`), but P6 grades
  `sat.eclipseMax`, `sat.powerMargin`, `sat.batteryDod` (`pack-sources/ipst-physics.ts:210-214`); whether those
  are stored as recorded numbers or regraded live was not traced.
- **The literal-guard allowlist** M-PHYSICS-015 refers to (S02 §02.10, RA:(b) item 5): not read.
- **What "the station's height has two values" covers on the Orbit side**: the Orbit side reads only 420 km
  (`data/orbits.ts:7`, `mission.ts:157`); 418 km is the flight's rendezvous (`station.ts:23`). No Orbit-side 418
  was found.
- **How much any number moves** on switching: not estimated; the repository records only the 0.45°/11 s
  (`VALIDATION.md:3370-3374`), 0.4 % for 1361 vs 1367 (`power.ts:54-58`, audit `:59`), and the Kepler figures of §7.
