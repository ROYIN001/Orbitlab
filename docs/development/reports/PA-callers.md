# Inventory: callers of the propagator, their states, the Earth-orientation table, the tests that pin their numbers

Read-only. Nothing was edited, built, committed or run (no test suite), except `node scripts/verification/select-checks.mjs` (item 5), which only prints. The working tree is `claude/s20-audit-record` at `d3904e2`, whose only difference from main `4f8c52f7` is four docs/changes files (`git diff --stat 4f8c52f7 HEAD -- src tests scripts` is empty), so every path and line below is main's. The older inventory `docs/development/reports/W-O-callers.md` (made at `cc32731e`, when the propagator was `src/physics/propagator/`) was used as a guide only.

Rule used throughout: **osculating** = a physical state (end of a simulated flight, SGP4 output, a state after a burn); **mean** = a Kepler state made only as a container for mean or design elements (typed orbit, preset, design orbit, element set's mean elements).

Front facts (all `src/astro/propagate/front.ts`): `propagate` at 321; `PropagationOptions` 101-121 with `eop?: EopAt` at 120; the Cowell path reads `o.eop ?? zeroEop` at 188 and uses it for the TEME-to-GCRF turns (192, 196) and the environment; the mean path reads `o.eop` at 279 and passes it only to `dragRates` (the density); `dragRates(el, epoch: Jd2, f, sc, indices?, eop?)` at 239; `elementsOf` 127; `stateAt(el, E)` 152. Callers hand `jd2(jd)` as the epoch (a `Jd2`, from `src/astro/base/time`). The mean method never reads `tolerance`.

## 1. Call sites (outside src/astro/propagate and tests)

`stateAt` of the front is imported by nobody outside; every other `stateAt(` in src is `src/orbit/kepler.ts:198`. `elementsOf` is imported only by `ballistic.ts`. No scripts/ file calls any of the four. Seven `propagate(` calls, three `dragRates(` and one `elementsOf(`, as follows. `eop` is passed at **none** of them (grep of `eop` in every file below finds nothing).

| # | file:line, function | how r0/v0 are made | nature | method / forces | eop |
|---|---|---|---|---|---|
| 1 | `src/orbit/reentry.ts:118` `predictReentry`; request built by `reentryRun` :80-101. Callers of `predictReentry`: `src/ui/orbit/sky-panel.ts:1008,1009,1034` (main thread), `src/worksheets/cases.ts:181` (`cz5bWorked`, main thread) | ecco < `ECCENTRIC` (0.1, :63): `meanStart(el)` (:81, 95) = `src/orbit/mean-state.ts:30-36`: `stateFromElements(a from no_unkozai, ecco, inclo, nodeo, argpo, trueFromMean(mo))`, jd = `jdEpoch + jdEpochFrac`; TEME angles used as the simulator frame (mean-state.ts:11-13). ecco >= 0.1 (:85): `sgp4(sat, 0, r, v)` x 1e3 (:87) | near-circular: **mean** (the set's mean elements). eccentric: **osculating** (SGP4 output at the epoch) | near-circular `method:'mean'`, j2, drag true, j3j4/sun/moon/srp false, samples 400 (:94-99). eccentric `method:'cowell'`, tolerance 1e-9, untilDown, j2 j3j4 drag sun moon true, srp false (:88-91). cr 1.3 (:84) | no |
| 2 | `src/orbit/reentry-job.ts:50` `predictFromRequest` (worker `reentry.worker.ts:6`; inline fallback `reentry-job.ts:61`; main-thread user `sky-panel.ts:980-984` `runReentry`) | `reentryRun(latest, craft, activity, horizon)` (:49) | as row 1 (mean near-circular, osculating eccentric) | `{...run.options, onProgress}` = row 1 | no |
| 3a | `src/orbit/ballistic.ts:85` `ballisticFromSets` fn `g` (about 62 calls in the root search :98-109) | `meanStart(first)` (:78) | **mean** | `method:'mean'`, `forces(activity)` :41 = j2, drag only; samples 1200; cr 1; duration 4*t1 | no |
| 3b | `src/orbit/ballistic.ts:54` `ballisticFromDecayRate`: `dragRates(elementsOf(s.r, s.v), jd2(s.jd), forces(activity), {...craftOfB(bRef), cr:1})` | `meanStart(el)` (:53), taken back to elements by `elementsOf` | **mean** (round trip of the mean container) | `dragRates` only (no method); j2, drag | no |
| 4 | `src/orbit/lifetime-altitude.ts:118` `lifetimeAt` (called by `minAltitudeForLifetime`, `altitudesForLifetimes`; in a worker via `lifetime-altitude-job.ts` / `lifetime-altitude.worker.ts:7`; inline fallback job :31) | `circularOrbit(h, plane, jd0)` :96-104 then `stateFromElements(o.a, 0, o.i, o.raan, 0, 0)` :116-117 (sun-synchronous inclination and `raanForLocalTime`, or a fixed plane) | **mean** (a typed or design circular orbit) | `method:'mean'`, `meanForces(level)` :89-93 = j2, drag; samples 60 | no |
| 5 | `src/orbit/lifetime-now.ts:17` `lifetimeNow(req)` (callers: `src/lessons/recheck.ts:484`, tests) | `req` is whatever the caller built; in the app only `designLifetimeRequest` (`src/design/design-lesson-key.ts:104-114`) -> `designHandoff` -> `handoffFromDesign` -> `stateAt(designOrbit(...), 0, true)` (`src/design/satellite-handoff.ts:81`) | **mean** for every app caller (design container); the function itself is generic | `method:'mean'`, j2 j3j4 drag true, sun moon srp false, samples 600, tolerance 1e-9 (unused by mean) (`design-lesson-key.ts:108-112`) | no |
| 6 | `src/physics/lifetime-job.ts:23` `runLifetimeJob` inline fallback | request from the three builders in row 7 | see 7 | `{...req.options, onProgress}` | no |
| 7 | `src/physics/lifetime.worker.ts:9` | the same request, `w.postMessage(req)` (`lifetime-job.ts:39`) | see below | same | no |
| 8 | `src/orbit/disposal.ts:164` `dragMakeupPerYear`: `dragRates({a,e,i,raan,argp,M:o.m0}, jd2(o.jd0), forces, sc, indicesOver(...))` | an `Orbit` (kepler.ts:22) passed in: from `satellite-model.ts:541` (`designOrbit` at :501) and `requirement-trades.ts:292` via `holdDvPerYear` (`lifetime-altitude.ts:215`; orbit built at `requirement-trades.ts:238`); tests | **mean** (design / typed elements) | `dragRates` only; j2 drag :163 | no |

Builders of the request that rows 6 and 7 carry (all three `LifetimeRequest`s of the app):

- (a) **Lifetime dialog** `src/ui/lifetime.ts:282-289`: `r0: start.r, v0: start.v, jd0: start.jd` of an `OrbitHandoff`; `method: ran.method` (default 'mean', :100; 'cowell' selectable), forces default all six true (:98), tolerance 1e-9 was in the old report: today's literal at :282-289 is `method`, `duration`, `forces: {...ran.forces, activity: series}`, `spacecraft`, `samples: 600` (no `tolerance` in the object I read). **Nature: mixed/unclear**, because the handoff arrives from three origins: flight end state (osculating, see item 2), a playground state (osculating or mean depending on how the playground got its orbit, item 2), a Build or Structure design (mean). The handoff carries no field that says which. Opened from `main.ts:1130` (flight, via `orbitHandoffNow` :1109) and `playground.ts:897-904`.
- (b) **Build satellite bench** `src/ui/build/satellite-bench.ts:537` `designLifetimeRequest(d, this.ws.jd(), level, d.lifeYears + 25)`, run at :550: **mean** (as row 5).
- (c) **Design lessons** `src/ui/lessons/design-key.ts:17` `designValues(..., (req) => runLifetimeJob(req,...))` through `design-lesson-key.ts:177-196`: **mean** (as row 5).

Not callers but wrappers that hand a prepared request on: `lifetime-altitude-job.ts` (`runAltitudesJob` -> `altitudesForLifetimes` inline :31, or the worker), `reentry-job.ts` (`runReentryJob`), `lifetime-job.ts`. Callers of `runAltitudesJob`: `src/ui/build/requirements-page.ts:551`. Of `runReentryJob`: `sky-panel.ts:980`.

Change since the old report: old rows moved (`ballistic.ts` 86 -> 85, `lifetime-altitude.ts` 119 -> 118, `lifetime-now.ts` 16 -> 17, `lifetime.worker.ts` 8 -> 9, `reentry-job.ts` 51 -> 50, `disposal.ts` 165 -> 164); every call now wraps the date as `jd2(...)`; `eop` exists on the options but nobody sets it.

## 2. Request types and hand-off makers

### Types that cross a worker boundary or are kept

| type | defined | constructed at | field for the state's nature? |
|---|---|---|---|
| `LifetimeRequest { r0, v0, jd0, options: Omit<PropagationOptions,'onProgress'> }` | `src/physics/lifetime-job.ts:9` | `reentry.ts:87-92` (cowell) and `:94-100` (mean); `design-lesson-key.ts:104-114`; `ui/lifetime.ts:282-289`; tests (`tests/lifetime-job.test.ts:20`, `tests/d07-lifetime-altitude.test.ts:43`, `tests/design-lessons.test.ts:139-146`, ...) | **None.** `options` is `PropagationOptions`, so an added option would travel in it, but `PropagationOptions.eop` (a function, front.ts:120) cannot cross `postMessage` (not structured-cloneable): a table must be sent as data and the function rebuilt in the worker. |
| `OrbitHandoff` (format `orbitlab.handoff`, version 1) | `src/orbit/handoff.ts:45-71`; `HandoffSpacecraft` :38; reader `parseHandoff` ~:176 | `handoffFromFlight` :119, `handoffFromState` :151, `handoffFromDesign` `satellite-handoff.ts:79` (wraps `handoffFromState`); `parseHandoff` returns a JSON clone of its input. No literal elsewhere in src. Held in memory only (`main.ts:386`, `playground.ts:112`); not written to a file in src | **None.** `origin` has `mission`, `vehicleName`, `missionTime`, `design?` (handoff.ts:57-70). A heuristic in the playground, `fromDesign()` (`playground.ts:356-359`: `origin.mission === null && origin.vehicleName === ''`), also matches a handoff made by `handoffFromState` from the playground itself (`handoff.ts:162` gives exactly that origin), so it cannot serve as the nature. |
| `ReentryRequest { sets, from, craft, activity, horizonDays }`, `ReentryAnswer` | `src/orbit/reentry-job.ts:20-31` | `sky-panel.ts:981`; `tests/fixtures/reentry/agencies.ts:62`; `tests/ballistic.test.ts:70` | None; none needed in practice: always element sets (mean) except the SGP4 eccentric branch inside `reentryRun`. |
| `AltitudesRequest` (+ `AltitudeSearch`, `LifetimePlane`) | `src/orbit/lifetime-altitude.ts:176`, :48, :45 | `src/design/requirement-trades.ts:212` (`lifetimeRequest`), wrapped by `requirements-page.ts:328`; `lifetimeKey = JSON.stringify(request)` at `requirements-page.ts:334` is the cache key | None; always a typed/design circular orbit (mean). Note the key is the whole request JSON, so any added field changes the key. |
| `ElementSet` (reentry, ballistic) | `src/orbit/tle.ts` | `elementsFromRecord`, `parseTle` | n/a |

`tests/eo-sto/da67341/handoff.ts` is a verbatim copy of an older `parseHandoff`; `tests/workspace-legacy-readers.test.ts:127-128` asserts `oldParseHandoff(withRef)` equals `withRef` (the old reader keeps unknown fields because it returns a JSON clone of the raw object), so an added optional field is carried by the old reader as I read it (I did not run it).

### Nature of each handoff maker

- `handoffFromFlight` (`handoff.ts:119-144`, sole caller `main.ts:1117`): `r`/`v` = the shown `VisualFrame`'s ECI state (`frame.r`, `frame.v`), `jd` = `frame.jd`. **Osculating.**
- `handoffFromDesign` (`satellite-handoff.ts:79-95`; callers `satellite-model.ts:764` `designHandoff`, which is used by `design-lesson-key.ts:105`, `ui/build/satellite-level.ts:325`, `structure-host/handoff.ts:63`): `stateAt(designOrbit(design.orbit, jd), 0, true)` at the perigee. **Mean** (design container).
- `handoffFromState` (`handoff.ts:151`; callers `playground.ts:900` and `satellite-handoff.ts:83`): **generic**. From the design, mean; from the playground, whatever the playground held (below).

### How an orbit gets into the playground (`src/ui/orbit/playground.ts`, `src/orbit/playground-model.ts`, `src/orbit/real-sky.ts`)

Stored form: `private orbit: Orbit` (`playground.ts:99`), `Orbit = {a, e, i, raan, argp, m0, jd0}` (`kepler.ts:22-33`). The type's own comment says "mean classical elements" (kepler.ts:20), while `orbitFromState` (kepler.ts:48-54) says "osculating elements taken as the mean ones": the type has no nature, and the playground has no flag.

| way in | where | elements stored | nature |
|---|---|---|---|
| Default / preset | `playground.ts:99`, `choosePreset` :385-397 -> `presetOrbit(id, jd0)` (`src/orbit/presets.ts:21-31`), jd0 = now | spec perigee/apogee, inclination or SSO, raan by ltan/ISS/spec, argp, m0 = 0 | mean |
| Thai satellite | `showThai` :854-865 -> `thaiOrbit(sat, jd0)` (`applications-setup.ts:145-156`) | nominal catalogue shape, e=0 at GEO | mean |
| Tour step | :480-503, `tourSetup` (`playground-model.ts:~213`) -> `presetOrbit` | as preset | mean |
| Typed fields, sliders, apsis drag | `set(patch)` :1016, `withApsis` :1028-1030 (`playground-model.ts:~80`) | edited elements | mean (typed) |
| Repeat ground-track tool | :1131 `setOrbit({...this.orbit, a, e:0, i, m0:0, jd0})` | tool's elements | mean (design) |
| Flight hand-off ("Continue in Orbit") | `main.ts:1144` -> `setHandoff` :321-340 -> `loadHandoff` :361-373 -> `handoffOrbit` (`playground-model.ts:89-91`) = `orbitFromState(r, v, jd)` | osculating elements of the flight's end state | osculating |
| Design hand-off (Build, Structure) | `main.ts:681-683`, `:879-881` (`toOrbit` -> `setHandoff`), same `loadHandoff` | the design state read back through `orbitFromState`: elements equal the design's (to rounding) | mean (but the stored elements are labelled like an osculating set) |
| Real satellite from the sky | `sky-panel.ts:687-689` `toPlayground` -> `fromSky` :285-297 -> `skyOrbit(o, jd)` (`real-sky.ts:~101`) = `orbitFromState(SGP4 r, v, jd)` (real-sky.ts:69, 79) | osculating Kepler ellipse through SGP4's TEME point at `this.jd` | osculating |
| Manoeuvre plan adopted | `adopt` :742-764: `orbitFromState(stateNow(at), ...)`; `adoptReached` :767-787 (also a coast with `stateAt` :777) | elements of the state after the burn | osculating |
| Plan active, not adopted | `stateNow` :626-629 -> `stateOnPlan` (`maneuvers.ts`) | segments of Kepler orbits | derived from whichever was loaded |

State handed to the lifetime dialog: `openLifetime` :897-904: `s = this.stateNow(this.time)`, `handoffFromState({ r: s.r, v: s.v, jd: this.orbit.jd0 + this.time / 86400, spacecraft: playgroundLifetimeCraft(this.handoff, this.craft), label })`, `host.lifetime(...)` -> `LifetimeDialog.openFor` (`ui/lifetime.ts:123`). `stateNow` is `stateAt(this.orbit, t, this.j2)` (`kepler.ts:198-217`): a Kepler state advanced by the clock, with J2 secular drift of node, perigee and mean motion when `j2` is on (`fromSky` and the repeat tool set it true). So the playground hands a Kepler-advanced state whose nature depends on the way in above and on `time`; the handoff records none of that. **Mixed/unclear** for the dialog's default 'mean' method.

## 3. Earth orientation

- **Load.** `src/ui/orbit/sky-panel.ts:215`: `this.host.provider().load('earthOrientation').then((set) => set.data, () => null)`, awaited at :219 inside the satellites load, then `setEarthOrientation(orientation)` at :221 only if this is the latest load (`loads.isLatest`). Import :64. `host.provider()` is `SkyHost.provider(): DataProvider` (:71), given by `main.ts:694` (`data: () => this.dataProvider`) for the playground host.
- **Data type.** `EarthOrientation` (`src/provider/earth-orientation.ts:~28-38`): `{ from: 'YYYY-MM-DD', dut1: number[] (s), xp: number[], yp: number[] (arcsec), predictedFrom }`, daily values from 0 h UTC of `from`. Dataset id `earthOrientation` (`src/provider/datasets.ts:58, 81-88`): snapshot `data/earth-orientation.json` only (`online: null`, :84), so both data modes read the snapshot.
- **Holder.** `src/orbit/earth-orientation.ts`: module variable `current` (:32), `setEarthOrientation(e)` :36, `earthOrientation()` :42 (returns the table or null). It is set only when the Sky panel loads its catalogue (nothing else calls `setEarthOrientation`), so before the user opens the sky it is null (UT1 = UTC). Readers: `earthAngle` (:68, used by `real-sky.ts:67,115`) and `temeToItrf`. `eopAt(jd, e = current)` there (:53) returns `{dut1, xp, yp}` in s and rad.
- **`EopAt`** = `(utc: Jd2) => { dut1: number; xp: number; yp: number }` (`src/astro/propagate/core.ts:66`, re-exported by `index.ts:9`); `zeroEop` = `(utc) => eopAt(null, utc)` (`src/astro/propagate/density.ts:37`); front uses `o.eop ?? zeroEop` (front.ts:188; `dragRates` default through `airDensity(..., eop = zeroEop)` density.ts:90).
- **`eopAt` of the base**: `src/astro/base/time.ts:161` `eopAt(table: EopTable | null, utc: Jd2): Eop`; `EopTable = { from, dut1[], xp[], yp[] }` (:149) is structurally the provider's `EarthOrientation` without `predictedFrom`; `Eop` adds `quality: 'data' | 'held' | 'none'` (:151). Null table gives zeros (:162). Its arithmetic is "copied operation for operation" from `src/orbit/earth-orientation.ts` (:157). So `eop = (utc) => eopAt(table, utc)` is a valid `EopAt` (extra `quality` field is harmless).
- **What to send.** Nothing today sends the table or a function to a worker: no request type has a field for it (item 2), `src/orbit/earth-orientation.ts` is not imported by any worker file I read, and a worker is a separate module instance, so `earthOrientation()` there would be null. A function (`EopAt`) does not survive `postMessage`; the plain data (`EarthOrientation`, a few thousand numbers) does, to be wrapped as `(utc) => eopAt(table, utc)` inside the worker.
- **Provider in a worker.** `createDataProvider(mode, base, fetcher, recent?)` (`src/provider/data-provider.ts:255`) is documented DOM-free, "the fetch is passed in" (data-provider.ts:12), but the app builds it on the main thread with `document.baseURI` and `fetch` (`main.ts:505, 817`), and no worker creates one. Whether it is usable in a worker (base URL from `self.location`/`import.meta.url`, `CacheStorageRecent`) was not tested. A request-borne table (loaded on the main thread) avoids the question.

Per call site of item 1: what passing the table needs.

| call site | table reachable? | what is needed |
|---|---|---|
| `reentry.ts:118` `predictReentry` (main thread, from `sky-panel.ts:1008,1009,1034`, `worksheets/cases.ts:181`) | in `sky-panel`, yes: `host.provider()` and `earthOrientation()` (once `load()` has run). In `worksheets/cases.ts` no: it receives only `activity` (`cz5bNumbers(activity)` :169, memo `WeakMap<Activity,...>` :166), a pure module with no holder | a parameter or a module read of `earthOrientation()`; `reentryRun` returns the options and could set `eop` |
| `reentry-job.ts:50` + `reentry.worker.ts` | in a worker: no holder, no provider. From the main side `sky-panel.ts:981` builds the request, and could add the table to `ReentryRequest` | a `ReentryRequest` field carrying the data, rebuilt inside `predictFromRequest` (both :50 and `reentryRun`'s path) |
| `ballistic.ts:54, 85` | only through `reentry-job` (worker) and `sky-panel.ts:1006` (main, `ballisticFromDecayRate`); no parameter for it | a parameter on `ballisticFromSets` / `ballisticFromDecayRate` |
| `lifetime-altitude.ts:118` | worker `lifetime-altitude.worker.ts`; request `AltitudesRequest` (built in `requirement-trades.ts:212`, `requirements-page.ts:328`, Build screen has no provider that I saw) | a field on `AltitudesRequest`/`AltitudeSearch` (and so on the `lifetimeKey` JSON); `lifetimeAt` signature |
| `lifetime-now.ts:17` | runs in the recheck worker (`recheck-job.ts:35`) or Node; `RecheckInput` carries none; no provider there | the table in `LifetimeRequest.options` plus data in the recheck input, or a parameter |
| `lifetime-job.ts:23` / `lifetime.worker.ts:9` | request built in `ui/lifetime.ts:282` (has `deps.data()` = main's provider, `main.ts:384`), `satellite-bench.ts:537`, `design-key.ts:17` | a data field on `LifetimeRequest` (a function cannot be posted); both the worker and the inline fallback must wrap it |
| `disposal.ts:164` `dragMakeupPerYear` (called inside `designFigures`, `satellite-model.ts:541`, and `requirement-trades.ts:292`) | no: pure design code, no options object, same function runs in design lessons and the recheck | an extra parameter threaded through `designFigures` and `holdDvPerYear` |

## 4. Tests and fixtures that pin numbers

Imports found: `src/astro/propagate` (also `/msis`, `/density`, `/core`) in the files named below; `orbit/reentry`, `reentry-job`, `ballistic`, `lifetime-altitude(-job)`, `lifetime-now`, `disposal`, `design-lesson-key` as listed. Tolerances are as read in the test. "Direct" means the test calls `propagate`/`dragRates` itself rather than an Orbit caller.

| test file:line | fixture | pinned quantity, tolerance | goes through |
|---|---|---|---|
| `tests/astro-propagate-mean.test.ts:84-106` (`mean: today's lifetimes`) | `tests/fixtures/astro/propagate/lifetimes.json` (19 cases, see below) | 16 lifetimes within 0.02 % + per-case noise floor (`FLOOR_PERCENT` :64-68, `BOUND_PERCENT` 0.02 :70); M08 end `a` within 0.05 m (:104), node within 0.05 deg (:105). Runs `propagate` with no `eop`, no `tolerance` (:56-62) | direct `propagate`; requests recorded from rows 1-5 and builders (a)-(b) |
| `astro-propagate-mean.test.ts:108-119` | `spheres.json` (`tests/fixtures/space-weather/`) | M17 ballistic B = 0.009366074979 m^2/kg, relative 1e-4 | `ballisticFromSets` (row 3a) |
| `astro-propagate-mean.test.ts:122` | same fixture | C01 and C02 (Cowell) printed, not asserted | direct |
| `tests/astro-propagate-units.test.ts`, `-cowell.test.ts`, `-checks2.test.ts` (:172 `elementsOf`), `-fixes`, `-rejection` | `lifetimes.json` read in units; `pf16-cases.ts` | Cowell/frame/unit checks; no mean-method pin found by grep (not read in full) | direct |
| `tests/eo-phy-6/propagator.test.ts:87` (case `mean-leo300-drag-2y`), assert :133 `expect(runs[id]).toEqual(ref.cases[id])` | `tests/eo-phy-6/ref/propagator.json` | bit for bit: SHA-256 of all samples in hex, `steps`, `lifetime` (the only mean case of the ten) | direct `propagate`, test-built state at perigee (`atPerigee(300e3, 320e3, 51.6)`), ALL_FORCES, no eop |
| `tests/propagator.test.ts:63-71, 80-102, 105-117` | none | J2 node rate ratio to 1 at 3 decimals (:71); 420 km station mean loss 1-6 km/month and Cowell ratio 0.75-1.25 (:96-104); CubeSat from 400 km: hi < mid < lo, hi in (30, 365) days, lo < 4 years (:111-117). `dragRates` against a 20 000-point sum within 3 % (:58-59) | direct (`dragRates`, mean `propagate`) |
| `tests/activity.test.ts:249-273` | `spheres.json`, `solar-daily.json` | each sphere's lifetime within 25 % of days in orbit (:261-264); mean |log ratio| < 0.25 measured and fixed > 3x measured (:271-272) | direct `propagate` from `meanStart` (:253-255), mean, ALL_FORCES |
| `tests/lifetime-job.test.ts:20-30` | none | job plumbing; `request()` mean, 600 km circle, no number from propagation pinned | `runLifetimeJob` (rows 6, 7) |
| `tests/orbit-handoff.test.ts:112-115` | none | first sample's perigee altitude to `handoffElements` within 500 m (`toBeCloseTo(.., -3)`), last `t` = 30 d within 500 s | direct `propagate` from `handoffFromFlight` state (osculating) |
| `tests/integrator-convergence.test.ts:87` | none | Cowell only | direct |
| `tests/d06-disposal.test.ts:141-154` | none | V-V2b: five lowered orbits, `res.lifetime` not null and <= 25 y (Hull Fig 30.2-1, mean, moderate, 55 deg, 2026-01-01) | direct `propagate`, state built from vis-viva after a burn (osculating) |
| `tests/d06-disposal.test.ts:244-256, 282, 300` | none | `dragMakeupPerYear` vs the mean deceleration around a circle, relative 1e-4; vs the drag impulse within 1 % up to e 0.73; low < moderate < high | `dragMakeupPerYear` (row 8) |
| `tests/d06-satellite-model.test.ts:114-124` | none | `fig.dv.dragMakeupPerYear.value`, `margin` `toBe` (exact) the same arithmetic built from `dragMakeupPerYear` | row 8 via `designFigures` |
| `tests/d06-satellite-area.test.ts:73-86` | `NAPA2` data, `solar-daily.json` | NAPA-2 `predictReentry` within 25 % of 1 806 d (VALIDATION +8.0 %), and `|p.jd - box.jd| < 1e-9` | rows 1-2 (mean path), 3 not used |
| `tests/d06-build-orbit-handoff.test.ts:123, 230-258` | none | spacecraft figures of the handoff; the NAPA-2 lifetime check +8.0 % is mentioned in a comment (waits) | handoff makers |
| `tests/d07-lifetime-altitude.test.ts:48-110, 115-125` | none | search brackets (<= 10 km), lifetimes below/above 5 years, `lifetimeAt` equals search's run `toBe` (:69), `holdDvPerYear` `toBe` `dragMakeupPerYear` (:115), job equals direct (:125) | row 4, row 8 |
| `tests/d07-requirements-page.test.ts:305-316` | none | `altitudesForLifetimes(lifetimeRequestFor(THEOS-2))` gives `['found','found']`; the row altitude 621 +- 1 km etc. (not a propagated number) | row 4 |
| `tests/d07-trades.test.ts:388-416` | none | `lifetimeAt` agrees with `runAltitudesJob` brackets (null at lasting, not null at short/inTime) | row 4 |
| `tests/design-lessons.test.ts:134-158` | none | `sat.lifetime` `toBe` `propagate(req...).lifetime / YEAR` (:148); lifetimeCapped; `sat.disposal25y` 0; lifetime `lifetimeHorizon` | row 5 (`designValuesNow` + `lifetimeNow`) |
| `tests/design-authoring.test.ts:37`, `tests/design-lesson-example.test.ts:24`, `tests/lesson-packs-design.test.ts:59` | pack files | key built with `lifetimeNow`; packs ask no lifetime measure (:6 comment) | row 5 |
| `tests/recheck-design.test.ts:39-40, 48, 80-81, 124-148` | none | `sat.lifetime` min 3, `sat.disposal25y` min 1; engine tolerance table: lifetime rel 1e-3, flag exact (:126, :131-132) | row 5 |
| `tests/recheck.test.ts:81, 123, 195-234` (header :60-70) | `tests/fixtures/recheck/expected.json` (class-theos record: `sat.lifetime` recorded 18.050705695740717, rechecked 18.050700740143334, tol 0.01805070569574072, status match, lines 398-413; `sat.disposal25y` 1 :415; `sat.dvMargin` recorded 31.893966589910377, rechecked 31.893966642601242, tol 3.19e-8, status **differs**, :466-480), `results.orbitlab-results.json` (recorded 18.0507... at :941, :1075; dvMargin 31.8939... :934) | `misses(out, expected)` empty (:234) with the table of tolerances (`T`, `D` :92-126); the header says dvMargin moves 1.65e-9 relative against the closed kind's 1e-9 and lifetime 2.7e-7 | row 5 (lifetime) and row 8 (dvMargin through `dragMakeupPerYear`) |
| `tests/browser/journeys/recheck.mjs:114, 122` | same `expected.json` | the worker's re-check held to the same table | row 5 in the recheck worker |
| `tests/reentry.test.ts:39-55` | `src/data/cz5b.ts` | each CZ-5B stage's GCAT re-entry inside the +-20 % window of the prediction; measured Sun's mean error < moderate's | row 1 (mean) |
| `tests/ballistic.test.ts:48-55` | `spheres.json` | B within 30 % of C_D A/m (:49-53) | row 3a |
| `tests/ballistic.test.ts:69-75` | `spheres.json` | Starshine 2: `a.b` `toBeCloseTo(ballisticFromSets, 12)`; re-entry within 1 day of 2002-04-26 12:00 | `predictFromRequest` (rows 2, 3, 1) |
| `tests/ballistic.test.ts:100-127, 192-201` | `tests/fixtures/reentry/stages.json` | counts: 14 fitted, 13 predicted, 7 inside (:104-106); 66 predicted, 33 inside (:112-119); transfer 8, 4 inside, 5 within 25 % (:121-127); size arm 61/32, non-eccentric 55/28, eccentric 4 (:192-196); fit 12/12/6 (:199-201); window fraction 0.2 | rows 1-3; the eccentric ones go the Cowell/SGP4 (osculating) way |
| `tests/ballistic.test.ts:259-271` | NAPA-2 | box prediction within 25 % (:261); fitted B comes down 25-30 % early (:270-271) | rows 1, 3b |
| `tests/ballistic.test.ts:237-249` | `tests/fixtures/reentry/agencies.json` | pipeline checks only | `predictAgencyWay` (`fixtures/reentry/agencies.ts:57`) -> `predictFromRequest` |
| `tests/heavy/reentry-agencies.test.ts:54-70` | `agencies.json` (100 objects, 3 leads) | `FOUND` (:33) inside 81/85/79 and noB 7/8/8; criteria 0.7/0.8/0.8 with the 5-day one recorded as missed (:67); all `toBe` | `predictFromRequest` (rows 2, 3a, 1) |
| `tests/case-worksheets.test.ts:49-54, 72-82` | `src/worksheets/cases.ts:222` `CZ5B_STORM_DAYS = { quiet: 9.273179165553302, storm: 6.985587735660374 }` (a constant in src, re-recorded in W-O) | quiet within 5 % of `n.left` (:73); both stored days equal `predictReentry` runs within 1e-6 d (:81-82); actual within 0.8-1.2 of left (:53-54) | row 1 via `cz5bWorked` (`cases.ts:181`) |
| `tests/case-lessons.test.ts:253-338` and `tests/lesson-packs.test.ts:316-334` (grading), `tests/case-export-race.test.ts`, `tests/project-archive.test.ts`, `tests/csv-export-cells.test.ts` | frozen worksheet data | `key('cz5b').actual` etc. graded with tolerance 0.05 (case-worksheets.test.ts:186); passes/fails of `storm`, `early`, `late` rely on `cz5bNumbers`/`cz5bStormNumbers` | row 1 via `cases.ts` |
| `tests/fixtures/t1/requests.json` (`workers.lifetime`, `workers.reentry`, `workers.lifetime-altitude`, `workers.recheck`) with `tests/browser/t1/worker-digests.mjs` | no stored digest in the repo; it compares two builds | SHA-256 of each worker's reply sequence; the requests are the current request shapes (no `eop`, no nature field) | the workers of rows 2-7 |

No Orbit-side number computed with `propagate` appears in `public/lessons/packs/*.json` or `src/lessons/assessment/flights.json` (the old report's finding; I did not re-derive it, I only confirmed that no pack source asks `sat.lifetime` / `sat.disposal25y` / `sat.dvMargin`: `lesson-packs-design.test.ts:6`, and `grep` of `src/lessons` finds the measure ids only in types/authoring/recheck).

### The nineteen cases of `tests/fixtures/astro/propagate/lifetimes.json`

Built by `tests/fixtures/astro/evidence/wo-lifetimes/cases.mjs` (`buildCases`), written by `tests/fixtures/astro/propagate/make_lifetimes.mjs` from a worktree of base commit `6121b044`; M17 (ballistic fit) is checked but not stored, hence 19 stored of 20. Lifetime in days is today's stored answer.

| id | method | built by (caller) | days | nature (by the rule) |
|---|---|---|---|---|
| M01 | mean | `lifetimeAt` request (altCase): 250 km SSO 22:30, moderate, 40 y, JD0 2026-09-21 | 9.421 | mean |
| M02 | mean | altCase 400 km SSO | 265.716 | mean |
| M03 | mean | altCase 550 km SSO | 3376.886 | mean |
| M04 | mean | altCase 700 km SSO, 100 y | 28737.282 | mean |
| M05 | mean | altCase 400 km, 51.6 deg, ECSS low | 1562.838 | mean |
| M06 | mean | altCase same, moderate | 271.221 | mean |
| M07 | mean | altCase same, high | 86.350 | mean |
| M08 | mean | altCase 800 km 51.6 deg, 25 y; stays up (null), end elements pinned | up | mean |
| M09 | mean | `designLifetimeRequest`, THEOS-2 template, 2026-10-05, moderate | 6593.020 | mean (design) |
| M10 | mean | `designLifetimeRequest`, NAPA-2 template, 2026-10-05, high | 586.249 | mean (design) |
| M11 | mean | hand-written `circState(420, 51.6)` + dialog-like options (all six forces, measured Sun snapshot, 25 y, B 0.0084) standing for `ui/lifetime.ts` default | 1272.180 | mixed/unclear: the dialog's real input is a flight/playground handoff (osculating), but the fixture's state is a Kepler circular state |
| M12 | mean | `reentryRun` stage `stages.json[4]` (Soyuz-2-1v Blok-I), measured, 400 d | 51.546 | mean (`meanStart`) |
| M13 | mean | `reentryRun` `stages.json[2]` (CZ-2C Y61 stage 2) | 25.207 | mean |
| M14 | mean | `reentryRun` CZ-5B Y1 (`src/data/cz5b.ts`), 365 d | 6.126 | mean |
| M15 | mean | `reentryRun` NAPA-2 set, tumbling box, 3000 d | 1951.196 | mean |
| M16 | mean | hand-written from `meanStart` of the sphere Starshine (mirrors `tests/activity.test.ts`), ALL_FORCES, 3 y | 238.360 | mean |
| M18 | mean | hand-written V-V2b state: 800 km lowered by 80 m/s, 55 deg, 2026-01-01 (mirrors `tests/d06-disposal.test.ts`) | 5360.735 | osculating (a state after a burn) |
| C01 | cowell | `reentryRun` eccentric branch, `stages.json[7]` (GSLV-3 M4 stage 2), tol 1e-9, untilDown | 96.257 | osculating (SGP4 output) |
| C02 | cowell | hand-written `circState(300, 51.6)` + dialog Cowell options (all six forces, 600 samples, tol 1e-9, 25 y) | 33.283 | mixed/unclear as M11 |

Beyond these: `tests/fixtures/astro/evidence/wo-lifetimes/` (`tables.txt`, `pinned.mjs`, `merge.mjs`, ...) are the W-O evidence of those cases, not read in detail.

## 5. What `scripts/verification/change-map.json` selects

Output of `node scripts/verification/select-checks.mjs --files <path>`; commands for all four: `typecheck`, `build`, `budget`.

| changed file | rules matched | unit | browser | heavy | sixdof-fleet |
|---|---|---|---|---|---|
| `src/astro/propagate/front.ts` | always-repo-hygiene, app-build, astro, astro-propagate, privacy-inventory | 92 of 390 | 0 of 61 | 3 of 34: `tests/heavy/custom-satellite-sixdof.test.ts`, `reentry-agencies.test.ts`, `screening-filter.test.ts` | 0 of 6 |
| `src/orbit/reentry.ts` | always-repo-hygiene, app-build, orbit, privacy-inventory | 79 of 390 | 4: `fx8-context-loss mobile-smoke requirements satellite` | the same 3 | 0 |
| `src/orbit/lifetime-altitude.ts` (also `src/orbit/lifetime-now.ts`) | same as reentry.ts | 79 of 390 | the same 4 | the same 3 | 0 |
| `src/ui/lifetime.ts` | always-repo-hygiene, app-build, launch-ui, privacy-inventory | 62 of 390 | 26 (incl. `case-worksheet-exports`, `project-backups`, `launch-explore`, `mobile-smoke`, `workspace-navigation`, `webgl-startup`, ...) | 0 | 0 |

Selected / not selected among the tests of item 4 (checked by name in the printed unit list):

- `front.ts` and `reentry.ts` (both lists the same set): selected `tests/activity`, `ballistic`, `reentry`, `lifetime-job`, `orbit-handoff`, `orbit-playground`, `recheck`, `recheck-design`, `recheck-core`, `design-lessons`, `lesson-packs`, `lesson-packs-design`, `d06-disposal`, `d07-lifetime-altitude`, `d07-trades`, `d07-requirements-page`, `propagator`, `eo-phy-6/propagator`, `astro-propagate-mean`. **Not selected**: `tests/case-worksheets.test.ts` (pins `CZ5B_STORM_DAYS`), `tests/case-lessons.test.ts`, `tests/design-authoring.test.ts`, `tests/design-lesson-example.test.ts`, `tests/instructor-mode.test.ts`, `tests/structure-handoff.test.ts`, `tests/workspace-legacy-readers.test.ts`.
- `front.ts` selects **no browser journey** (0/61), so `tests/browser/journeys/recheck.mjs` and `tests/browser/t1/worker-digests.mjs` are not selected by the front rule; `reentry.ts`/`lifetime-altitude.ts` select `requirements` and `satellite` journeys only.
- `src/ui/lifetime.ts` selects none of: `lifetime-job`, `reentry`, `orbit-handoff`, `recheck*`, `design-lessons`, `d06-*`, `d07-*`, `case-worksheets`.
- `tests/heavy/reentry-agencies.test.ts` is the only selected heavy file that pins a propagator number (`FOUND`); I did not find `propagate`/`lifetime` use in the other two selected heavy files.

## Not established

- I ran nothing: no test, no build, no probe of `oldParseHandoff` against a handoff with an extra field (the statement that the old reader carries unknown fields is from reading `parseHandoff`, which returns a JSON clone).
- I did not read the `src/ui/lifetime.ts` object at :282-289 beyond the lines quoted: the old report said `tolerance: 1e-9` there; today's literal as I read it has `method, duration, forces, spacecraft, samples: 600` and no `tolerance`. Irrelevant for mean, relevant for Cowell's accuracy of M11/C02 stand-ins.
- Whether `createDataProvider` works inside a worker (base URL, `CacheStorageRecent`/`caches`, `fetch` there) was not tested. I did not read `src/provider/data-provider.ts` past its header, `parseSnapshot` and `createDataProvider`'s signature.
- Whether the Build screen, requirements page, satellite bench, design-lesson page or the recheck page have any data provider or holder of the table: I found none in the lines I read (`main.ts:658-695` filtered by grep) but did not read `BuildScreen`'s host in full.
- The nature of a playground handoff after a manoeuvre plan that has not been adopted (`stateOnPlan`, `maneuvers.ts`) is described only from `playground.ts:626-629`; I did not read `stateOnPlan`.
- `tests/astro-propagate-cowell/-fixes/-rejection/-checks2` and `tests/msis.test.ts`, `tests/eo-phy-6/msis-order.test.ts`, `tests/eo-phy-6/ref/msis.json`: only grepped for `mean`/`dragRates`/`elementsOf`; none found except `checks2:172` (`elementsOf`, Cowell round trip). Not read in full, so a pin that reaches `dragRates` only through `airDensity` would not show.
- `tests/browser/journeys/*` other than `recheck.mjs` (lines 9, 114, 122) were not read for pinned propagator numbers; `case-worksheet-exports`, `requirements`, `satellite` journeys may display them. Heavy tests other than `reentry-agencies` (e.g. `vostok1-return`, `soyuz-aborts`, which only matched a loose grep) were not read.
- `tests/fixtures/astro/evidence/wo-lifetimes/*` (Tables 1 and 2, `pinned.mjs`, `offsets.mjs`) were consulted only through `cases.mjs`, `make_lifetimes.mjs` and the header of the mean test; the per-case noise floors are as quoted in `astro-propagate-mean.test.ts:64-68`.
- Which of the playground's ways in can be told apart at the time of `openLifetime` (no field exists); the preset/typed/design distinction is by code path only.
- `ECSS` and activity series are not part of this inventory; `scripts/` was searched for the four function names and for the test-targeted imports only.
