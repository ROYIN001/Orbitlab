# W-L deletions: every importer of what S20-WL §5 deletes, and what each needs

> **What this is.** A read-only sweep for [S20-WL](../plan/S20-WL.md) §5 ("Deletions") and Task 3, "Then", item 1, made on 2026-12-01 in the worktree of `claude/s20-wl-plan` at `26563031` (its `src/` and `tests/` are main's `d61d9654`; main's `d2c015aa` differs from them in three files no row here cites: `src/lazy-chunk.ts`, `src/orbit/solar-activity.ts` and `src/ui/lessons/lesson-mode.ts`). It edits no tracked file. It answers the first reader's point 4 (S20-WL §8); the plan's §6, "Deletions" rules on each row from it.
>
> **Which plan text.** Plan line numbers are those of `26563031` ("`HEAD`" below) unless marked "rev.", which is the plan as revised after the first reader (the commit after `26563031` on the same branch; its line numbers were those of the working copy during the sweep and may have shifted). Two things settle points that `HEAD`'s plan left open: the owner's 18.ข (`DECISIONS.md`, committed at `HEAD`: guidance, the navigation filter and the gates' measure take the full field) and rev.'s site table. The gravity rows use them.
>
> **How it was made.**
> - An import graph from a regular-expression parse (a scratch script, not committed). It covers every `.ts`, `.mjs` and `.js` file under `src/`, `tests/`, `scripts/` and `public/`, and reads static `import`/`export … from`, `import()`, `new URL(…, import.meta.url)` and `vi.mock`. Relative specifiers are resolved to files.
>   - The repository has no path aliases (`tsconfig.json` has no `paths`; `vite.config.ts` has no `alias`).
>   - `public/` holds no script or worker; the twelve workers are under `src/` and none imports a deleted module directly.
>   - No deleted module or function is re-exported by any file (no `export … from` of them, no `export *`). Where a surviving function wraps a deleted one, the wrapper is named in §1.12.
> - `grep -w` of every exported name, to catch uses outside imports. The only extra hits are in comments.
> - Four probes, each bundled with main's `rolldown` and run with Node (a Lambert probe, an LTAN probe and a probe of the other figures), plus one vitest file, all in a scratch directory and not committed.
> - No test of the repository was run.
>
> **"Moves?"** in the test rows means what happens to the asserted quantity if the test's import points at the base's equivalent (§2):
> - **"swap alone"**: the app is unchanged;
> - **"after (x)"**: once Task 3's group (x) has switched the app.
>
> Estimates are marked "est."; "unknown" means it would have to be run.

**Handling labels used below**

- **frozen**: copy the deleted function unchanged into `tests/fixtures/…` (precedent: `tests/fixtures/astro/legacy-zonal.ts`). The reference author changes the import line only, and the assertion is unchanged.
- **follow**: the helper mirrors the app's own model. After the group switches, a frozen copy would fail, so the reference author points the helper at the app's new function.
- **retire**: the test's subject is the deleted function. It goes with the module as a row "retired" in Task 4's table, naming what checks the replacement.
- **re-record**: a pinned value moves. It needs a row in Task 4's table.

Rows marked **(plan)** are already in `HEAD`'s Task 4 list (S20-WL.md:351-358; rev. :530-537). Rows marked **NEW** are not. §5's deletion list is `HEAD` :199.

---

## 0. What §5 deletes, pinned down

| Deleted item | Where | Exports deleted | Ambiguity (see §4) |
|---|---|---|---|
| `physics/gravity.ts` (whole) | `src/physics/gravity.ts` | `gravity` (:5), `gravityJ2` (:12) | settled by 18.ข and rev.'s site table: every site takes the field; `ui/equations-model.ts` is in no group |
| `physics/geodesy.ts` (whole) | `src/physics/geodesy.ts` | `WGS84_A` (:22), `WGS84_F` (:23), `geodetic` (:33), `geodeticHeight` (:49), `geodeticLatitude` (:54, no importer) | — |
| the WGS-84 copy in `orbit/applications.ts` | `src/orbit/applications.ts` | `WGS84` (:30), `geodeticToEcef` (:44) (private `E2` :31) | `lookAngles` (:73), which stays, calls it at :74 |
| sphere functions of `orbital.ts` (inv. §1.2) | `src/physics/orbital.ts` | `groundPositionEci` (:240), `eciToLatLon` (:252), `enuFrame` (:260) | `groundVelocityEci` (:247) not named; `enuFrame` also serves radial and Moon frames |
| `gmst`, `sunDirectionEci` of `orbital.ts` | `src/physics/orbital.ts` | `gmst` (:233), `sunDirectionEci` (:270) | `sunRightAscension` (:280) calls `sunDirectionEci` (:281) but is not named |
| the `e >= 1` fallback | `src/physics/orbital.ts:192-205`, inside `propagateKepler` (:190) | none (a branch) | whether `propagateKepler` survives once (c) moves coasts to RK4 |
| superseded part of `orbit/earth-orientation.ts` | `src/orbit/earth-orientation.ts` | `eopAt` (:53), `earthAngle` (:68), `temeToItrf` (:77) (the plan's §1.2 row) | `setEarthOrientation` (:36), `earthOrientation` (:42), `Eop` (:44) not named |
| `ephemeris-series.ts` (whole) | `src/physics/ephemeris-series.ts` (the only file of that name) | `V3` (:13), `AU` (:19), `sunPosition` (:29), `moonPosition` (:38) | no group switches `lunar/ephemeris.ts:18` |
| mean-Sun functions of `orbit/kepler.ts` | `src/orbit/kepler.ts` | `meanSunRightAscension` (:275), `nodeLocalTime` (:287), `raanForLocalTime` (:293) | `SUN_RATE` (:248, "the mean Sun's motion"); whether the last two are deleted or rewritten under the same names |
| Launch's `raanFromLtan` | `src/physics/mission.ts:189` | `raanFromLtan` | — |

---

## 1. Importers

Line numbers: "file:N" is the import statement; uses follow in brackets.

### 1.1 `src/physics/gravity.ts` (`gravity`, `gravityJ2`)

| deleted item | importer file:line | what it uses it for | kind | proposed handling |
|---|---|---|---|---|
| `gravity`, `gravityJ2` | `src/physics/sim/forces.ts:6` [:25] | point-mass acceleration: central in ascent, J2 when `useJ2` (orbit) | src-flight (c) | the full field by the flight's turn |
| `gravity`, `gravityJ2` | `src/physics/simulation.ts:49` [:1211] | the EOM record's `gravityAccel` when not six-DOF | src-flight (c) | record the field the step used |
| `gravityJ2` | `src/physics/rigid/runtime.ts:6` [:565, :581] | six-DOF gravity | src-flight (c) | full field (author's call: same field) |
| `gravityJ2` | `src/physics/rigid/escape.ts:34` [:1129] | escape and capsule return | src-flight (c) | full field |
| `gravityJ2` | `src/physics/sim/module-entry.ts:27` [:255] | module entry | src-flight (c) | full field |
| `gravityJ2` | `src/physics/sim/fall.ts:11` [:37] | falling bodies | src-flight (c) | full field (debris) |
| `gravity` | `src/physics/sim/ship-descent.ts:35` [:435] | ship descent's point-mass field, central | src-flight (c) | full field |
| `gravityJ2` | `src/physics/sim/rigid-link.ts:8` [:48] | `progradeRate`: the held attitude's turn rate | src-flight (c) | field (rev. site table). `HEAD`'s plan does not name it |
| `gravityJ2` | `src/physics/sim/rendezvous.ts:18` [:226, :234, :327, :367, :372, :549] | the rendezvous spacecraft's coast, burn and RCS steps | src-flight (c) | field via `propagateCoast`, no drag (rev. site table) |
| `gravityJ2` | `src/physics/rendezvous/station.ts:15` [:49] | the station's orbit, "under the same J2 gravity as the spacecraft" (:2-3) | src-flight (c) | field (rev. site table); its header text then changes |
| `gravityJ2` | `src/physics/rendezvous/plan.ts:18` [:80] | the planner's backward RK4 | src-flight (c) | field (rev. site table) |
| `gravityJ2` | `src/physics/rendezvous/targeting.ts:12` [:26] | the targeting predictor | src-flight (c) | field (rev. site table) |
| `gravityJ2` | `src/physics/explicit-guidance.ts:41` [:239-245, :275, :279] | PEG/IGM's internal predictor | src-flight (c) | field (18.ข). `HEAD`'s plan's call "keeps J2" is superseded |
| `gravityJ2` | `src/physics/nav/navigation.ts:29` [:98-101] | the navigation filter's propagation | src-flight (c) | field (18.ข) |
| `gravity`, `gravityJ2` | `src/physics/sim/return-guidance.ts:28` [:168] | `predictDescent`'s field (`model.j2`) | src-flight (c) | field (18.ข; rev. site table) |
| `gravityJ2` | `src/physics/rigid/orbit-prediction.ts:10` [:38, :84] | `propagateJ2Coast` (the planner's forecast, `sim/burns.ts:81`, `:392`) and `nextJ2Apsis`/`physicalApsides` (the gates' measure) | src-flight (c) | field for both (18.ข; rev.: `physicalApsides(earth, …)`). Its own test is indirect (§1.13) |
| `gravityJ2` | `src/physics/sim/tli-guidance.ts:16` [:108] | TLI guidance's predictor | src-flight (c) | field (rev. site table) |
| `gravityJ2` | `src/physics/lunar/cislunar.ts:9` [:44] | the Earth term of a cislunar coast | src-flight (c) | "Apollo's Earth term" |
| `gravityJ2` | `src/physics/sim/apollo.ts:32` [:730, :847, :1001, :1100, :1235, :1240, :1274] | Apollo's Earth term (plus lunisolar) | src-flight (c) | same |
| `gravityJ2` | `src/physics/sim/apollo-entry.ts:18` [:133, :308] | Apollo entry, predictor and flight | src-flight (c) | same |
| `gravity`, `gravityJ2` | `src/ui/equations-model.ts:14` [:155] | Equations panel: shows central + J2 and checks the step's gravity against them at 1e-9 (:160) | **src-other (UI; no group)** | rewrite to the field the step used. **NEW:** `tests/equations.test.ts:101` asserts every check is `ok` without importing gravity.ts, so it fails after (c) |
| `gravityJ2` | `tests/abort-replay-arc.test.ts:30` [:67] | synthetic escape arcs for the replay's cubic | test-reference | frozen. Moves: no. Base zonal J2 equals within 1e-13 relative (`astro-gravity.test.ts:130`); bounds ≥ 0.05 m |
| `gravityJ2` | `tests/astro-gravity.test.ts:13` [:130] | the base's `zonalField` J2 against the app's closed form, 1e-13 | test-reference (base's own reference test) | frozen, as `legacy-zonal.ts` for `:133`. Moves: pointed at the base it compares the base with itself |
| `gravityJ2` | `tests/explicit-guidance.test.ts:7` [:91] | the test's truth for PEG/IGM flights | test-reference | frozen. After 18.ข the predictor flies the field against a J2 truth; est. errors of tens of metres against bounds of ±1.6 km periapsis and 5 km apoapsis (:111-112). Moves: no (est.) |
| `gravityJ2` | `tests/navigation.test.ts:7` [:29, :66-68, :111-113] | the truth the filter follows | test-reference, **must follow** (mirror of `navigation.ts:98-101`) | after 18.ข the filter's gravity is the field. A frozen J2 truth then differs from it by the terms beyond J2 (est. about 1e-4 m/s² at 100 km, probe at 1 km: 1.2e-4). :54's "under 1e-3 m/s in 120 s of thrust" would see about 1e-2 m/s, so the truth must be the flight's field. Swap alone: no. :75 and the statistical cases (:121-194) unknown |
| `gravity` | `tests/physics-core.test.ts:10` [:103] | the field for RK4's energy check | test-reference | frozen, or `fieldAcceleration(zonalField(MU_EARTH, R_EARTH, []), r, 0)`. Moves: no (probe: relative difference 0 at the point tried) |
| `gravityJ2` | `tests/physics-core.test.ts:10` [:114] | J2 regresses the node as `nodalPrecessionRate` says (2 digits) | test-of-old (also the only integration check of `nodalPrecessionRate`, which stays) | frozen to keep the rate check. Moves: no |
| `gravityJ2` | `tests/rendezvous-fuel.test.ts:10` [:87, :97, :187] | expected state of `sim/rendezvous.ts`'s step, 1e-8 m and 1e-10 m/s | test-reference, **must follow** | frozen J2 fails once (c) gives `sim/rendezvous.ts` the full field (est. terms beyond J2 at 400 km about 2e-5 m/s², 2.5e-6 m in 0.5 s, 250× the bound). Point the helper at the flight's field; **NEW** row. Moves: swap alone no |
| `gravityJ2` | `tests/rigid-fleet.test.ts:13` [:254] | a fixture's steady prograde turn rate | test-reference | frozen. Moves: no |
| `gravityJ2` | `tests/rigid-replay-arc.test.ts:27` [:55] | synthetic coast "the way a six-DOF coast is" | test-reference | frozen; its comment becomes untrue after (c). Moves: no |
| `gravityJ2` | `tests/rigid-runtime.test.ts:7` [:183] | `accelerationsStart.gravityECI` `toEqual(gravityJ2(r))` | **test-app-value** | **NEW** re-record. After (c) the six-DOF's gravity is the field (probe: 1.2e-4 m/s² from J2 at 1 km over the equator). Swap alone also fails: the base's zonal J2 gives `y: 0, z: 0` where `gravityJ2` gives `-0`, and vitest's `toEqual` tells them apart (`vt/zero.test.mjs`) |
| `gravityJ2` | `tests/rigid-staging-integration.test.ts:8` [:134] | removes gravity from Δv/dt to see drag's sign (< −0.01) | test-reference | frozen. Moves: no |
| `gravityJ2` | `tests/vostok-descent.test.ts:12` [:50-53] | "a coast on the same gravity" for the retro Δv (0.5 m/s, 0.05°) | test-reference (mirror of `escape.ts:1129`) | frozen holds (est. beyond-J2 over 44 s about 1e-3 m/s). Moves: no |

### 1.2 `src/physics/geodesy.ts` (`geodetic`, `geodeticHeight`, `WGS84_A`, `WGS84_F`)

| deleted item | importer file:line | what it uses it for | kind | proposed handling |
|---|---|---|---|---|
| `geodetic` | `src/physics/simulation.ts:30` [:1512] | `updateDerived` height when `escape.geodetic` | src-flight (b) | `geodeticFromEcef` |
| `geodetic` | `src/physics/measured-wind.ts:27` [:112] | latitude and height to look up a measured wind | src-flight (b) | same |
| `geodetic`, `geodeticHeight` | `src/physics/sim/fall.ts:10` [:27, :37, :65] | a falling body's height and impact latitude | src-flight (b) | same |
| `geodeticHeight` | `src/physics/sim/crew-descent.ts:25` [:146, :155] | the crew's height and air | src-flight (b) | same |
| `geodeticHeight` | `src/physics/sim/module-entry.ts:26` [:173, :245, :249, :260, :307] | module entry heights | src-flight (b) | same |
| `geodeticHeight` | `src/physics/rigid/escape.ts:35` [:699] | capsule height on the WGS-84 datum | src-flight (b) | same |
| `geodeticHeight` | `src/main.ts:110` [:2484] | debris readout height of a Vostok return | **src-other (display)** | `geodeticFromEcef(r).h`; no group names it |
| `geodeticHeight` | `src/render/datum.ts:19` [:35] | draws a return's body at its WGS-84 height over the drawn sphere | **src-other (render)** | same; the parked `f96d39f` retired this mapping, which the plan does not take up |
| `geodeticHeight` | `src/ui/telemetry.ts:40` [:74, :812] | WGS-84 height rows | **src-other (UI)** | same |
| `geodeticHeight` | `src/ui/watch-logic.ts:20` [:457] | height over the ground in the watch | **src-other (UI)** | same |
| `geodetic` | `tests/astro-geodesy.test.ts:9` [:63] | base `geodeticFromEcef` against today's two Bowring passes (1e-9 rad, 1e-3 m) | test-reference (base reference) | frozen. Moves: pointed at the base, vacuous |
| `geodeticHeight` | `tests/crew-descent.test.ts:14` [:46, :132] | the track's height; impact at the ground < 0.01 m | test-reference (mirror of crew-descent's ground) | frozen or base. Moves: no (probe: old against base height ≤ 2.8e-9 m) |
| `geodeticHeight` | `tests/entry-heating.test.ts:15` [:159] | impacts on the ground < 1 m | test-reference | either. Moves: no |
| `geodetic`, `WGS84_A`, `WGS84_F` | `tests/measured-wind.test.ts:11` [:83, :88-91] | builds a point 3 km over the ellipsoid; height to 3 decimals | test-reference | base constants (same values). Moves: no |
| `geodeticHeight`, `WGS84_A`, `WGS84_F` | `tests/vostok-descent.test.ts:11` [:64-69] | the ellipsoid's own shape (equator, pole, 51° N) | test-of-old | retire, or point at the base. Moves: no (6 digits) |
| `geodeticHeight` | `tests/vostok-descent.test.ts:11` [:73] | `f.altitude` equals `geodeticHeight` to `toBeCloseTo(…, 9)` (5e-10 m) | test-reference, **must follow** | frozen fails once `escape.ts:699` is on the base (probe: up to 2.8e-9 m apart). The helper must read the same function as the app; then equal |
| `geodeticHeight`, `WGS84_A`, `WGS84_F` | `tests/vostok-render.test.ts:20` [:177-179, :187, :207-208, :430-431] | builds WGS-84 points for the datum drawing; height 2,500 m to 0.01 m | test-reference | base constants. Moves: no |
| `WGS84_A` | `tests/vostok-viewer.test.ts:15` [:23] | fixture: the pilot over the equator | test-reference | base `WGS84_A` (same). Moves: no |
| `WGS84_A` | `tests/watch-logic.test.ts:4` [:321] | same fixture | test-reference | same. Moves: no |

### 1.3 The WGS-84 copy in `src/orbit/applications.ts` (`WGS84`, `geodeticToEcef`)

| deleted item | importer file:line | what it uses it for | kind | proposed handling |
|---|---|---|---|---|
| `geodeticToEcef` | `src/orbit/applications.ts:74` (same file, in `lookAngles`, which stays) | the station's Earth-fixed point | **src-other (Orbit; no group)** | `ecefFromGeodetic`, bit-identical (refs 4f) |
| `geodeticToEcef` | `src/orbit/coverage.ts:39` [:160] | a target's Earth-fixed direction | **src-other (Orbit; neither (b) nor (h) names it)** | same |
| `geodeticToEcef` | `src/orbit/overflights.ts:24` [:60] | the station's point | **src-other (same)** | same |
| `geodeticToEcef` | `src/orbit/passes.ts:36` [:237] | the station's point for the shadow test | **src-other (same)** | same |
| `geodeticToEcef` | `tests/activity.test.ts:27` [:83, :115] | builds exact WGS-84 points for `msisInput` and `heightKm` | test-reference | base. Moves: no (bit-identical) |
| `geodeticToEcef` | `tests/applications.test.ts:23` [:221] | `geodeticToEcef({0,0,0}).x` is 6,378,137 | test-of-old | retire, or `ecefFromGeodetic(0,0,0).x`. Moves: no |
| `WGS84` | `tests/d07-coverage.test.ts:33` [:55-56, :77] | a and f to place ground points | test-reference | `WGS84_A`, `WGS84_F`. Moves: no |

### 1.4 The sphere functions of `orbital.ts` (`groundPositionEci`, `eciToLatLon`, `enuFrame`)

| deleted item | importer file:line | what it uses it for | kind | proposed handling |
|---|---|---|---|---|
| `groundPositionEci` | `src/physics/simulation.ts:53` [:288, :874] | the pad at T−10 s and each prelaunch step | src-flight (b) | `ecefFromGeodetic` turned by the flight's angle |
| `eciToLatLon` | `src/physics/simulation.ts:53` [:1528] | latitude and longitude in `updateDerived` | src-flight (b) | `geodeticFromEcef` |
| `groundPositionEci` | `src/physics/sim/rigid-link.ts:19` [:61, :74] | `rigidSide`'s pad "up" (:61); `holdRigidOnPad` (:74) | src-flight (b), and (e) for :61 | same |
| `groundPositionEci` | `src/physics/sim/debris.ts:12` [:343, :355] | ground elevation under debris | src-flight (b) | same |
| `eciToLatLon` | `src/physics/sim/debris.ts:23` [:354, :587, :604, :685, :825] | debris impact place | src-flight (b) | same |
| `eciToLatLon` | `src/physics/rigid/debris-runtime.ts:15` [:435] | six-DOF debris impact place | src-flight (b) | same |
| `eciToLatLon` | `src/physics/sim/fall.ts:13` [:65] | impact longitude only | src-flight (b) | same |
| `eciToLatLon` | `src/physics/sim/ship-descent.ts:36` [:455] | landing place | src-flight (b) | same |
| `groundPositionEci` | `src/physics/sim/return-guidance.ts:29` [:283] | the landing target's position | src-flight (b) | same |
| `enuFrame` | `src/physics/sim/return-guidance.ts:29` [:292, :320] | east and north for boostback and divert | src-flight (e) by inv. §1.3 | not on 2.ก's list: geodetic or radial? |
| `enuFrame` | `src/physics/guidance.ts:35` [:231] | ascent guidance's vertical | src-flight (e) | `ellipsoidNormal`/`enuBasis` |
| `enuFrame` | `src/physics/sim/abort.ts:18` [:170, :211, :251] | abort and escape directions | src-flight (e) by inv. §1.3 | not on 2.ก's list |
| `enuFrame` | `src/physics/reference-frames.ts:34` [:113, :127] | ISO/ГОСТ angle readouts (only `render/frames.ts` imports it) | **src-other?** inv. §1.3 lists it with the vertical; it is outside the flight's closure (inv. §2.1) | not stated whether (e) covers it |
| `enuFrame` | `src/main.ts:96` [:2591, :2751, :2775] | the stack's side; a stage's ground frame; **the Moon's** ground frame (:2775, `enuFrame(lunar)`) | **src-other (display)** | :2775 needs a radial frame about the Moon; the base has none |
| `enuFrame` | `src/render/debris.ts:21` [:54] | debris drawing orientation | **src-other (render)** | — |
| `enuFrame` | `src/render/launchpad.ts:12` [:251] | the pad's drawing frame. Not imports: `:200` inlines `groundPositionEci`, `:95` `siteRadius = R_EARTH + altitude` | **src-other (render)** | — |
| `enuFrame` | `src/render/recovery.ts:21` [:68] | the recovery drawing's frame | **src-other (render)** | — |
| `eciToLatLon` | `src/ui/map.ts:6` [:140, :181, :199] | the 2-D map's predicted tracks and debris dots | **src-other (UI)** | — |
| `enuFrame` | `tests/anatomy.test.ts:384`, `:405` (dynamic) [:396, :408] | the stack's side "as main.ts squares it", at (0, ORBIT, 0) | test-reference (mirror of `main.ts`) | base `enuBasis(0, π/2)`. Moves: no (probe: 6e-17; bound 1e-9) |
| `eciToLatLon` | `tests/debris-impact-longitude.test.ts:27` [:88, :109, :143] | expected impact longitude (:108, :142, 1e-6°) and latitude (:109, :143, 9 digits) | **test-app-value** | **NEW**. After (b) the app's impact latitude is geodetic (up to 0.19°, refs 4f), so the latitude rows move. The longitude moves only with (a)'s angle (`lonAt` hard-codes `gmst0 + OMEGA_EARTH·t`). The helper must follow (a) and (b) |
| `groundPositionEci`, `enuFrame` | `tests/launch-abort.test.ts:18` [:73] | the start of a descent module at 25 km | test-reference | frozen. Moves: est. no (behavioural); the base's point is up to about 21 km elsewhere |
| `groundPositionEci`, `enuFrame` | `tests/recovery-return.test.ts:27` [:37-38, :74, :95, :249] | builds stage states over LZ-1; the pad for a range of 700–1,200 km | test-reference | frozen. Moves: no (est.) |
| `groundPositionEci` | `tests/recovery-return.test.ts:27` [:100] | `targetPosition(CAPE)` equals `groundPositionEci(CAPE…)` within 1e-6 m | **test-app-value** | **NEW**. After (b) the target is on the ellipsoid (km away): re-record or rewrite |
| `enuFrame` | `tests/reference-frames.test.ts:14` [:33] | a synthetic frame on the equator | test-reference | either. Moves: no (radial = normal at lat 0) |
| `enuFrame` | `tests/reference-frames.test.ts:14` [:179] | the bearing of nose and track, to 9 digits, against the yaw and track readouts | test-reference, **must follow** if `reference-frames.ts` switches | frozen fails if (e) moves `reference-frames.ts` to the geodetic frame |
| `groundPositionEci` | `tests/rigid-event-boundary.test.ts:7` [:37] | the hold-down datum equals the sphere's pad within 1e-8 m (:39) | **test-app-value** | **NEW**. After (b) the pad is on the ellipsoid; the helper must follow, re-record row |

### 1.5 `gmst` (`orbital.ts:233`)

| deleted item | importer file:line | what it uses it for | kind | proposed handling |
|---|---|---|---|---|
| `gmst` | `src/physics/mission.ts:12` [:1036] | `gmst0` at launch, the flight's angle origin | src-flight (a) | `gmst1982(utcToUt1(jd2(jd), dut1))` |
| `gmst` | `src/physics/mission.ts:12` [:1220, :1229] | `launchWindows`' sidereal angle | src-flight (a) | same |
| `gmst` | `src/physics/simulation.ts:53` [:1600] | `siderealAngle()` | src-flight (a) | same |
| `gmst` | `src/physics/sim/apollo-entry.ts:20` [:93, :106, :232] | Apollo entry's Earth-fixed longitude and target | src-flight (a) | same |
| `gmst` | `src/orbit/kepler.ts:17` [:205, :214] | every Kepler state's `theta` (`stateAt`) | src-flight (h) (Orbit) | `gmst1982(jd2(…))` |
| `gmst` | `src/orbit/maneuvers.ts:20` [:487] | the shown angle of a manoeuvre's track | src-flight (h) (Orbit) | same |
| `gmst` | `src/orbit/coverage.ts:37` [:111] | turns the Sun to Earth-fixed | src-flight (h) (Orbit) | same |
| `gmst` | `src/orbit/earth-orientation.ts:25` [:69, :79] | inside `earthAngle`/`temeToItrf` (deleted too) | src-flight (h) | goes with them |
| `gmst` | `src/ui/orbit/ground-track.ts:14` [:158] | the sub-solar longitude for the terminator | src-flight (h) (orbit 4h swapped it) | same |
| `gmst` | `src/render/orbit-view.ts:23` [:443] | turns the drawn Earth in the bare view | **src-other (render; no group)** | — |
| `gmst` | `src/replay/reference.ts:17` [:85] | `alignTrajectory`: turns a reference path to a launch day | **src-other (replay; no group)** | — |
| `gmst` | `src/lessons/pack-sources/common.ts:16` [:85] | `geoRaan`, the one stored number from `gmst` in the packs (`ipst-basic.ts:31`) | **src-other (lessons; no group)** | rounds to the same 129.243° (orbit 4h) |
| `gmst` | `tests/physics-core.test.ts:4` [:127] | GMST at J2000 ≈ 280.46° | test-of-old | retire. Moves: no (1 decimal) |
| `gmst` | `tests/earth-orientation.test.ts:14` [:46, :48] | `earthAngle` against `gmst(jd − dut1)`, 12 digits; `toBe(gmst(jd))` | test-of-old | **(plan)** `:46`. Swap alone moves :46 by −8.61e-10 rad (orbit 4h); retire with `earthAngle` |
| `gmst` | `tests/real-sky.test.ts:13` [:33] | `skyState(o, jd).theta` `toBe(gmst(jd))` | test-app-value | **(plan)**. Swap alone: −5.4e-10 rad (probe), fails `toBe`. After (h), equal bit for bit if the app forms `gmst1982(utcToUt1(jd2(jd), 0))` (probe: identical to `gmst1982(jd2(jd))`), so the row could be "import changed, value unchanged" |
| `gmst` | `tests/passes.test.ts:16` [:187] | puts a designed orbit's node over the station | test-reference (mirror of `kepler.ts` `stateAt`) | either. Moves: no (≤ 2.75e-4″) |
| `gmst` | `tests/activity.test.ts:25` [:75, :84] | builds inertial points from Earth-fixed ones | test-reference | base. Moves: no; with `gmst1982` the 2.39e-8° gap to `framesAt` (:89-98) closes |
| `gmst` | `tests/compare.test.ts:10` [:126] | expected turn of `alignTrajectory` (6 digits) | test-reference (mirror of `replay/reference.ts`) | either. Moves: no |
| `gmst` | `tests/historical-vehicles.test.ts:14` [:132] | expected Vostok-1 node from pad and time (3 decimals) | test-reference | either. Moves: no |
| `gmst` | `tests/historical-vehicles.test.ts:14` [:634] | the Apollo injection's longitude, an input | test-reference | either. Moves: est. about 5 mm (1.6e-4″ in 1969); the asserted values come from the Apollo chain (a)/(c) move |

### 1.6 `sunDirectionEci` (`orbital.ts:270`) and its dependent `sunRightAscension` (`:280`)

| deleted item | importer file:line | what it uses it for | kind | proposed handling |
|---|---|---|---|---|
| `sunDirectionEci` | `src/main.ts:96` [:2568] | the scene's Sun (sky, exposure, shading) from the frame's epoch | **src-other (display; no group)** | the cheap Sun of date (Task 2, item 4) |
| `sunDirectionEci` | `src/ui/map.ts:6` [:93] | the map's terminator | **src-other (UI; no group)** | same |
| `sunDirectionEci` | `src/render/orbit-view.ts:23` [:498] | the Earth shader's Sun | **src-other (render; no group)** | same |
| `sunDirectionEci` | `src/orbit/passes.ts:34` [:70, :79, :238] | sunlit and Sun elevation in passes | src-flight (h) (Orbit) | same |
| `sunDirectionEci` | `src/orbit/eclipse.ts:46` [:68] | β angle | src-flight (h) (Orbit) | same |
| `sunDirectionEci` | `src/orbit/coverage.ts:37` [:111] | Sun elevation at a target | src-flight (h) (Orbit) | same |
| `sunDirectionEci` | `src/ui/orbit/ground-track.ts:14` [:156] | terminator | src-flight (h) (Orbit) | same |
| `sunRightAscension` | `src/physics/mission.ts:12` [:190] | `raanFromLtan`'s true Sun | src-flight (f) | the one true-Sun function |
| `sunDirectionEci` | `tests/physics-core.test.ts:4` [:157] | a unit vector; solstice declination 23.4° | test-of-old | retire. Moves: no |
| `sunDirectionEci` | `tests/eclipse.test.ts:31` [:40] | `noonStart` places orbit noon | test-reference (mirror of `eclipse.ts`) | frozen holds: orbit 4h ran the app on the base's Sun with this helper old, and the 18 other cases pass. Moves: noon by ≤ 0.013° |
| `sunDirectionEci` (+ `sunPosition`) | `tests/eclipse.test.ts:30-31` [:218] | the 0.45° gap between the two old Suns | test-of-old | **(plan)** `:209-223`, retired or rewritten |
| `sunRightAscension` | `tests/eclipse.test.ts:31` [:235, :295, :318] | the Sun's right-ascension rate in the GEO expected duration | test-reference | **(plan)** `:296`. The failure is the unwrapped rate near RA 0 when the app's worst instant moves (orbit 4h), whichever Sun the helper reads, so it needs `wrapPi`, not a swap. :237 and :320 unknown |
| `sunRightAscension` | `tests/eclipse.test.ts:31` [:253] | anti-Sun direction for Kepler's second law | test-reference | either. Moves: no (qualitative) |
| `sunRightAscension` | `tests/d06-satellite-launch.test.ts:52` [:316] | adds the mean − true Sun gap to the design's node | test-app-value | **(plan)** `:314`. After (f) the gap is 0; rewrite to `node = want.raan` |
| `sunRightAscension` | `scripts/audit-stage1/satellite.test.ts:14` [:60, :126] | records the mean/true offset (a findings record outside `npm test`; run by `scripts/validation-report.mjs:64`) | test-of-old (audit record) | retire or rewrite the record; the plan does not mention `scripts/` |

### 1.7 The `e >= 1` branch (`orbital.ts:192-205`): callers of `propagateKepler`, no import changes

The branch is internal to `propagateKepler`, which the plan keeps for the elliptic path (PF-15). No import changes. A caller changes only for a state with e ≥ 1.

| deleted item | importer file:line | what it uses it for | kind | proposed handling |
|---|---|---|---|---|
| e ≥ 1 branch | `src/physics/simulation.ts:53` [:1140] | point-mass coast above 140 km | src-flight (c) | (c) moves coasts to RK4 anyway |
| e ≥ 1 branch | `src/physics/frame.ts:36` [:899] | replay interpolation of a point-mass coast | src-flight (c) (display use inside the flight closure) | `keplerUniversal` via the branch |
| e ≥ 1 branch | `src/physics/sim/burns.ts:10` [:392, :561, :973] | the planner's coast forecasts in point mass | src-flight (c) | full field per (c) |
| e ≥ 1 branch | `src/physics/sim/debris.ts:23` [:730] | orbital debris coast | src-flight (c) | — |
| e ≥ 1 branch | `src/physics/sim/apollo-entry.ts:20` [:238] | Apollo entry's prediction | src-flight (c) | — |
| e ≥ 1 branch | `src/ui/map.ts:6` [:139, :178] | the map's predicted track | **src-other (UI)** | via the branch |
| e ≥ 1 branch | `tests/kepler-elliptic-pin.test.ts:10` [:17] | today's elliptic path, bit for bit | must-not-move pin | unchanged |
| e ≥ 1 branch | `tests/astro-kepler.test.ts:10` [:132] | base reference: e ≤ 0.99 only | test-reference | unaffected |
| e ≥ 1 branch | `tests/maneuvers.test.ts:19` [:288] | Lambert end-state check | — | unaffected: e = 0.19, 0.63, 0.34, 0.49 (probe) |
| e ≥ 1 branch | `tests/debris-replay.test.ts:15`, `tests/physics-core.test.ts:4` [:83], `tests/rigid-orbit-prediction.test.ts:5` [:34], `tests/rigid-replay-arc.test.ts:26` | elliptic LEO states | — | unaffected (as read) |

### 1.8 The superseded part of `orbit/earth-orientation.ts` (`eopAt`, `earthAngle`, `temeToItrf`)

| deleted item | importer file:line | what it uses it for | kind | proposed handling |
|---|---|---|---|---|
| `temeToItrf` | `src/orbit/passes.ts:37` [:82, :89, :97, :237, :240] | SGP4 states and the Sun to Earth-fixed for look angles | src-flight (h) (Orbit) | `matVec(framesAt(utc, eop).temeToItrf, r)` |
| `temeToItrf` | `src/orbit/overflights.ts:25` [:59, :63] | the same for overflights | src-flight (h) (Orbit) | same |
| `earthAngle` | `src/orbit/real-sky.ts:18` [:67, :115] | the angle of a real satellite's sky state | src-flight (h) (Orbit) | `gmst1982(utcToUt1(…))` |
| `setEarthOrientation` (not named) | `src/ui/orbit/sky-panel.ts:64` [:221] | gives the page's table to the module | src-other (UI) | ambiguous: kept as the page's holder? |
| `temeToItrf` | `tests/astro-frames.test.ts:18` [:188] | base `framesAt.temeToItrf` against today's within 3e-2 m | test-reference (base reference) | frozen |
| `eopAt` | `tests/astro-time.test.ts:12` [:148, :164] | base `eopAt` against today's, bit for bit, NaN and ∞ included | test-reference (base reference) | frozen |
| `temeToItrf` | `tests/earth-orientation.test.ts:11` [:33, :38, :45] | Vallado et al. 2006's example within 1 m; 200–300 m without EOP | test-of-old (outside reference) | rewrite on `framesAt`. Moves: no (≤ 1.07e-2 m with the table, orbit 4h) |
| `earthAngle` | `tests/earth-orientation.test.ts:11` [:46, :48] | the angle with and without a table | test-of-old | **(plan)** `:46` |
| `eopAt` | `tests/earth-orientation.test.ts:11` [:56-64] | between days, the ends, a leap second; `:64` `toEqual({dut1:0,xp:0,yp:0})` | test-of-old | retire (`astro-time.test.ts:146-170` holds the base's copy). Swap alone: arguments reversed, and `:64` fails on the base's extra `quality: 'none'` |
| `setEarthOrientation` (not named) | `tests/earth-orientation.test.ts:11` [:22, :44, :47]; `tests/passes.test.ts:20` [:24-25] | sets the page's table | test-reference | ambiguous (as above) |
| `temeToItrf` | `tests/sensors.test.ts:22` [:205] | which side of the track a place lies on (a sign) | test-reference (mirror of `overflights.ts`) | either. Moves: no (≤ 3e-3 m without a table) |

### 1.9 `src/physics/ephemeris-series.ts` (`sunPosition`, `moonPosition`, `AU`, `V3`)

| deleted item | importer file:line | what it uses it for | kind | proposed handling |
|---|---|---|---|---|
| `sunPosition`, `AU` | `src/orbit/power.ts:34` [:71, :73] | the Sun's distance for the solar flux | src-flight (h) (Orbit) | `sunState(tt).r` length, base `AU` |
| `moonPosition`, `sunPosition` | `src/physics/lunar/ephemeris.ts:18` [:91, :96] | the series fallback outside the DE441 week (Apollo; the Moon drawn by `main.ts:91`) | **src-other: no group switches it** (PF-14 supersedes it; (h)'s list is the Orbit tools) | the base's `moonState`/`sunState`, then turned to the mean equator of date, as `lunar/ephemeris.ts:39` does; the base has no mean-of-date turn |
| `sunPosition` | `tests/eclipse.test.ts:30` [:218] | the 0.45° case | test-of-old | **(plan)** |
| `moonPosition` | `tests/lunar-ephemeris.test.ts:13` [:53, :128] | the series within 1,500 km and 500 km of DE441 | test-of-old | retire with the fallback, or rewrite on the base's Moon. Moves: est. the base's Moon passes (0.0051° of DE421, about 35 km) |
| `AU` | `tests/power.test.ts:36` [:66] | 1 AU in the reference flux | test-reference | base `AU` (same number). Moves: no |
| `moonPosition`, `sunPosition`, `AU` | `tests/propagator.test.ts:10` [:25-31] | "places the Sun and the Moon": the series against Meeus and J2000 | test-of-old | retire (the base's Sun and Moon have `astro-sun-moon` tests). The file's guard `:186` must not move |
| `V3` (type) | `tests/propagator.test.ts:10` [:18, :54] | a tuple type for its own drag sampling | test-reference | a local type. Moves: no |

### 1.10 The mean-Sun functions of `orbit/kepler.ts`

| deleted item | importer file:line | what it uses it for | kind | proposed handling |
|---|---|---|---|---|
| `raanForLocalTime` | `src/orbit/presets.ts:13` [:27] | the SSO preset's node | src-flight (f) | one true-Sun function |
| `raanForLocalTime` | `src/orbit/lifetime-altitude.ts:39` [:100] | the lifetime search's node | src-flight (f) | same |
| `raanForLocalTime` | `src/orbit/applications-setup.ts:19` [:154] | Thai satellites' node from LTDN | src-flight (f) | same |
| `raanForLocalTime` | `src/design/satellite-handoff.ts:33` [:54] | the design orbit's node | src-flight (f) | same |
| `raanForLocalTime` | `src/design/requirement-trades.ts:85` [:237] | a trade plane's node | src-flight (f) | same |
| `nodeLocalTime` | `src/ui/orbit/playground.ts:28` [:812, :1408] | the LTAN readout | src-flight (f) | same; a running SSO's readout will then swing with the equation of time (next rows) |
| `meanSunRightAscension` | `src/orbit/kepler.ts:288`, `:294` (same file) | inside `nodeLocalTime`/`raanForLocalTime` | — | goes with them |
| `nodeLocalTime` | `tests/d06-build-orbit-handoff.test.ts:19` [:193] | the handoff's node reads back 22.5 h within 1e-9 h | test-reference (identity of the pair) | Moves: no while the pair is one convention (Task 1 `wl: one LTAN`) |
| `meanSunRightAscension` | `tests/d06-satellite-launch.test.ts:53` [:316] | the mean − true gap | test-app-value | **(plan)** `:314` |
| `raanForLocalTime` | `tests/d07-coverage.test.ts:35` [:49] | places SSO repeat orbits | test-reference | Moves: the node by the equation of time; the assertions compare two app methods on one orbit, plus daylight booleans. Est. verdicts hold; not run |
| `raanForLocalTime` | `tests/d07-inverses.test.ts:27` [:41] | places THEOS-2's orbit | test-reference | same; self-consistent minima. Est. no |
| `meanSunRightAscension` | `tests/orbit-playground.test.ts:18` [:66, :68] | the mean Sun's 280.46° at J2000 and after a tropical year | test-of-old | retire |
| `nodeLocalTime`, `raanForLocalTime` | `tests/orbit-playground.test.ts:18` [:57, :69, :275] | presets and the pair read back 10.5 h (9 digits); the identity | test-reference (identity) | Moves: no |
| `nodeLocalTime` + `raanFromLtan` | `tests/orbit-playground.test.ts:16-18` [:77] | "agrees with the launch planner to within the equation of time" (worst > 10 min) | test-app-value | **(plan)** `:72-80`. After (f) the worst is 0 |
| `nodeLocalTime` | `tests/orbit-playground.test.ts:18` [:88] | an SSO's node "stays put" within 1 min after 30, 90, 180 days | **test-app-value** | **NEW, not in the plan's 3.ข rows.** Read against the true Sun, the node's local time drifts +7.36, −8.74, −14.73 min (probe `probe-ltan.ts`, the almanac true Sun from 2026-09-26). It fails 1 min, so it needs a re-record row or a rewrite with the equation of time (:92, the ISS drift > 1 h, holds) |
| `SUN_RATE` (not named) | `tests/orbit-playground.test.ts:18` [:273]; `tests/kepler.test.ts:23` [:196] | sun-synchronous rate against `raanDot` | test-reference | ambiguous whether deleted; no move if kept |
| `meanSunRightAscension`, `nodeLocalTime`, `raanForLocalTime` | `scripts/audit-stage1/satellite.test.ts:15` [:60, :85, :110, :118, :126] | records the LTAN finding | test-of-old (audit record) | retire or rewrite the record |

### 1.11 `raanFromLtan` (`src/physics/mission.ts:189`)

| deleted item | importer file:line | what it uses it for | kind | proposed handling |
|---|---|---|---|---|
| `raanFromLtan` | `src/physics/mission.ts:460` (same file, `resolveTarget` :448) | `raanMode 'ltan'` (default 10.5 h): every flight's target plane | src-flight (f) | the one true-Sun function |
| `raanFromLtan` | `tests/orbit-playground.test.ts:16` [:77] | see §1.10 | test-app-value | **(plan)** |
| `raanFromLtan` | `scripts/audit-stage1/satellite.test.ts:16` [:111] | the audit record | test-of-old | as §1.10 |

Comments naming it, not code: `src/design/satellite-launch.ts:49-50`, `src/orbit/kepler.ts:284`, `tests/d06-satellite-launch.test.ts:41-42`, lesson text `src/lessons/pack-sources/ipst-earth-space.ts:108` (inv. §1.7).

### 1.12 Wrappers that carry a deleted function to further users (no re-exports exist)

- `orbit/kepler.ts` `stateAt` (:205, :214) wraps `gmst`. Every Kepler state's `theta` reaches the ground track, the overflights' Kepler path and passes of designed orbits.
- `orbit/applications.ts` `lookAngles` (:74) wraps `geodeticToEcef`.
- `orbit/power.ts` `solarFlux` (:71-73) wraps `sunPosition`.
- `physics/lunar/ephemeris.ts` `moonState`/`sunState` (:90, :95) wrap the series. Their users are `sim/apollo.ts:28`, `sim/tli-target.ts:45` and `main.ts:91`.
- `physics/mission.ts` `resolveTarget` (:448) wraps `raanFromLtan`, which wraps `sunRightAscension`, which wraps `sunDirectionEci`.
- `rigid/orbit-prediction.ts` `propagateJ2Coast`, `nextJ2Apsis`, `physicalApsides` and the `shootJ2*` functions wrap `gravityJ2`. Users include `sim/burns.ts:9`, `lessons/measures.ts:19`, `:63`.

### 1.13 Tied to a deleted function without importing it

- `tests/eclipse.test.ts:119-127` (`rickmanBeta`): an inline copy of the almanac Sun. **(plan)** `:140`.
- `tests/equations.test.ts:101`: through `ui/equations-model.ts:155` (§1.1). **NEW**.
- `tests/rigid-orbit-prediction.test.ts` (whole file) tests `propagateJ2Coast`, `nextJ2Apsis`, `physicalApsides` and `shootJ2*` against an analytic J2 solution and pinned apsides (e.g. 488,000–488,040 m at :37-38). Under 18.ข those wrappers take the field, so it becomes a test of the old J2 behaviour, or its values move. It is not an importer of gravity.ts. **NEW**.
- Comments only: `tests/kepler.test.ts:76`, `src/orbit/satellite-cores.ts:34`, `:68`, `:168`, `src/design/requirement-inverses.ts:25`, `src/orbit/ground-point.ts:3`. The file `tests/fx3-thai-moon-labels.test.ts:208` only scans source text for the name.
- Evidence scripts under `tests/fixtures/astro/evidence/` (the `wl-orbit`, `wl-refs`, `wl-flights` and `wl-air` folders, and others) bundle or patch the deleted modules. They are records at a named commit, run by no suite, and will not re-run after the deletion.
- `tests/fixtures/astro/kepler/make_elliptic_pin.mjs` bundles `orbital.ts`. It is unaffected while `propagateKepler` stays.

---

## 2. The base's replacement for each deleted item

The base has no index file; each import names its module under `src/astro/base/`. Types:
- `V3 = {x, y, z}` (`geodesy.ts:6`);
- `Jd2 = {a, b}` (`time.ts:24`);
- `State = {r: V3; v: V3}` (`frames.ts:45`).

The flight's `Vec3` has the same shape as `V3`.

| Deleted item | Base replacement (module: export, signature) | Note |
|---|---|---|
| `gravity(r, mu)` | `gravity.ts`: `fieldAcceleration(f: GravityField, r: V3, degree?: number, order?: number): V3` (:83) at degree 0, with `zonalField(gm: number, radius: number, j: readonly number[]): GravityField` (:27) | probe: relative difference 0 with `zonalField(MU_EARTH, R_EARTH, [])`. `EGM2008_20` (`egm2008-20.ts:101`) carries GM 3.986004415e14, not `MU_EARTH` |
| `gravityJ2(r, mu)` | the same with `zonalField(MU_EARTH, R_EARTH, [J2_EARTH])` (1e-13, `astro-gravity.test.ts:128-131`). Truth after (c): `fieldAcceleration(EGM2008_20, rEarthFixed, 20, 20)` with the flight's turn | signed zeros differ (−0 against 0). `HEAD`'s plan's onboard "J2 with the field's constants" has no base export, but 18.ข removes the need |
| `geodetic(x, y, z)` | `geodesy.ts`: `geodeticFromEcef(r: V3): Geodetic` (:25) → `{lat, lon, h}` | ≤ 2.8e-9 m in h (probe); refs 4f |
| `geodeticHeight(r)` / `geodeticLatitude(r)` | `geodeticFromEcef(r).h` / `.lat` | — |
| `WGS84_A`, `WGS84_F` | `geodesy.ts`: `WGS84_A`, `WGS84_F` (:10-11); also `WGS84_B`, `WGS84_E2` | same values |
| `WGS84` (applications) | none as an object: `{ a: WGS84_A, f: WGS84_F }` | — |
| `geodeticToEcef(s)` | `geodesy.ts`: `ecefFromGeodetic(lat: number, lon: number, h: number): V3` (:46) | bit-identical (refs 4f) |
| `groundPositionEci(lat, lon, alt, θ)` | **none on a sphere.** On WGS-84: `ecefFromGeodetic(lat, lon, h)`, then turned by the flight's angle. No base export turns a vector by a bare angle; `matVec(matT(framesAt(utc, eop).temeToItrf), p)` (`frames.ts:270`, `:114-115`) adds UT1 and the pole | — |
| `eciToLatLon(r, θ)` | `geodeticFromEcef(r)` for lat and h (independent of the turn); lon from the Earth-fixed point. **No base export takes θ** | alt becomes the ellipsoidal height, not the radius less `R_EARTH` |
| `enuFrame(r)` | `geodesy.ts`: `enuBasis(lat: number, lon: number): {east, north, up}` (:64), or `ellipsoidNormal(lat, lon): V3` (:58), with lat from `geodeticFromEcef(r)` and lon `atan2(r.y, r.x)` (works for an inertial r) | geodetic, not radial; **no radial ENU and nothing for the Moon** (`main.ts:2775`) |
| `gmst(jd)` | `frames.ts`: `gmst1982(ut1: Jd2): number` (:250) with `time.ts`: `jd2(jd: number): Jd2` (:36), or `utcToUt1(utc: Jd2, dut1: number): Jd2` (:137) | ≤ 2.75e-4″ 1990–2060 (orbit 4h). `greenwichSiderealTime` (:244) is the apparent time, another quantity |
| `sunDirectionEci(jd)` | **none yet.** Ingredients: `sun-moon.ts`: `sunState(tt: Jd2): State` (:418, GCRF), `time.ts`: `utcToTt` (:122), `frames.ts`: `framesAt(…).gcrfToTeme` or `biasPrecessionNutation(tt: Jd2): Mat3` (:178) | Task 2 item 4's `sunOfDate(utc, eop)` and its cheap route are to add it |
| `sunRightAscension(jd)` | none (atan2 of the above) | — |
| the `e >= 1` branch | `kepler.ts`: `keplerUniversal(s: State, dt: number, mu: number): State` (:52) | — |
| `eopAt(jd, e)` | `time.ts`: `eopAt(table: EopTable \| null, utc: Jd2): Eop` (:161) | arguments reversed; adds `quality`. Bit for bit given `{a: jd, b: 0}` (orbit 4h; a `jd2` split gave a NaN artefact at ∞) |
| `Eop` (type) | `time.ts`: `Eop` (:151), `EopTable` (:149) | — |
| `earthAngle(jd, e)` | `gmst1982(utcToUt1(jd2(jd), eopAt(e, …).dut1))`, or `framesAt(utc, eop).gmst82` | −8.61e-10 rad against today (orbit 4h) |
| `temeToItrf(r, jd, e)` | `matVec(framesAt(utc, eop).temeToItrf, r)` (`frames.ts:270`, `:115`); `polarMotion(xp, yp): Mat3` (:260) | ≤ 1.07e-2 m at 6,990 km with the table |
| `setEarthOrientation`, `earthOrientation` | none (the base takes the table as an argument) | ambiguous whether deleted |
| `sunPosition(jd)` | `sun-moon.ts`: `sunState(tt: Jd2).r` (:418) | GCRF {x,y,z}, TT; ≤ 0.197° and 8.4e-5 in distance from the series (orbit 4h) |
| `moonPosition(jd)` | `sun-moon.ts`: `moonState(tt: Jd2).r` (:406) | — |
| `AU` | `sun-moon.ts`: `AU = 149597870700` (:29) | same number |
| `V3` (tuple) | none (the base's `V3` is `{x, y, z}`) | — |
| `meanSunRightAscension`, `nodeLocalTime`, `raanForLocalTime`, `raanFromLtan` | **none in the base**: Task 3 (f)'s one true-Sun function, on Task 2's `sunOfDate` | — |
| `SUN_RATE` | none | — |

---

## 3. What the plan does not yet cover (from the tables)

1. **Callers no group of `HEAD`'s Task 3 covers (src-other).** Rev.'s group (j) (`:487`) takes "the display callers of `gmst` and `sunDirectionEci` and the series fallback of `lunar/ephemeris.ts:18`". Even with (j), these stay uncovered:
   - the display callers of the sphere functions and of `geodeticHeight`;
   - `ui/equations-model.ts:155`;
   - `lessons/pack-sources/common.ts:85` (a lesson source, not a display);
   - `setEarthOrientation`'s caller;
   - the Orbit callers of `geodeticToEcef`.

   The full list:
   - Display:
     - `main.ts:2568` (Sun), `:2591`, `:2751`, `:2775` (`enuFrame`), `:2484` (`geodeticHeight`);
     - `render/orbit-view.ts:443` (`gmst`), `:498` (Sun);
     - `render/datum.ts:35`, `render/debris.ts:54`, `render/launchpad.ts:251`, `render/recovery.ts:68`.
   - UI:
     - `ui/map.ts:93` (Sun), `:140`, `:181`, `:199` (`eciToLatLon`), `:139`, `:178` (the branch);
     - `ui/telemetry.ts:74`, `:812`; `ui/watch-logic.ts:457`; `ui/equations-model.ts:155`;
     - `ui/orbit/sky-panel.ts:221` if `setEarthOrientation` goes.
   - Replay: `replay/reference.ts:85`.
   - Lessons: `lessons/pack-sources/common.ts:85`.
   - Lunar: `physics/lunar/ephemeris.ts:18`.
   - Readouts: `physics/reference-frames.ts:113`, `:127` (inv. §1.3 lists them, but the file is outside the flight closure).
   - Orbit tools for the WGS-84 copy: `orbit/applications.ts:74`, `orbit/coverage.ts:160`, `orbit/overflights.ts:60`, `orbit/passes.ts:237` ((h)'s list does not name `geodeticToEcef`).
2. **Moved values not in Task 4's list.**
   - `tests/rigid-runtime.test.ts:183`;
   - `tests/rigid-event-boundary.test.ts:39`;
   - `tests/debris-impact-longitude.test.ts:108-109`, `:142-143`;
   - `tests/recovery-return.test.ts:100`;
   - `tests/orbit-playground.test.ts:88` (3.ข: the probe gives up to 14.7 min against a 1 min bound);
   - `tests/equations.test.ts:101` (indirect);
   - `tests/rigid-orbit-prediction.test.ts` (indirect, 18.ข);
   - the reference function of `tests/rendezvous-fuel.test.ts:87`, `:97`, `:187` (1e-8 m) after (c);
   - the truth of `tests/navigation.test.ts` after 18.ข.
3. **Mirrors a frozen copy cannot keep.** The helper must read the app's new function:
   - `tests/rendezvous-fuel.test.ts`;
   - `tests/navigation.test.ts` (18.ข);
   - `tests/vostok-descent.test.ts:73` (5e-10 m against up to 2.8e-9 m);
   - `tests/reference-frames.test.ts:179`, if (e) covers `reference-frames.ts`;
   - `tests/debris-impact-longitude.test.ts`'s `lonAt` after (a).
4. **The base's own reference tests** need frozen copies, or they compare the base with itself:
   - `tests/astro-gravity.test.ts:13`;
   - `tests/astro-geodesy.test.ts:9`;
   - `tests/astro-frames.test.ts:18`;
   - `tests/astro-time.test.ts:12`.

   `tests/astro-kepler.test.ts:10` imports `propagateKepler`, which stays.
5. **Retirements** that need a row naming the replacement check:
   - `physics-core.test.ts:127`, `:157` (and `:114`, unless frozen);
   - `applications.test.ts:221`;
   - `vostok-descent.test.ts:63-70`;
   - `earth-orientation.test.ts:33-64`;
   - `lunar-ephemeris.test.ts:51-58`, `:128-131`;
   - `propagator.test.ts:24-33`;
   - `orbit-playground.test.ts:65-68`;
   - `eclipse.test.ts:209-223` (plan);
   - `scripts/audit-stage1/satellite.test.ts` (outside `npm test`).

## 4. Ambiguities in the deletion list

1. **"The sphere functions"**: inv. §1.2 names `groundPositionEci`, `eciToLatLon` and `enuFrame`.
   - `groundVelocityEci` (:247) uses only `OMEGA_EARTH`; it is not named, though (a)'s "one rate" touches it.
   - `enuFrame` also serves the radial and Moon-centred frames: abort, return guidance, render, `main.ts:2775`. These callers are not on 2.ก's list, and the base has no radial or lunar ENU. Deleting it forces each caller to choose, and the plan does not say which.
2. **`sunRightAscension`** (:280) calls `sunDirectionEci` and cannot survive it. The plan does not name it.
3. **"The superseded part" of `orbit/earth-orientation.ts`**: §1.2 names `eopAt`, `earthAngle` and `temeToItrf`. The page's table holder (`setEarthOrientation`, `earthOrientation`) and `Eop` are not named. The base has no holder.
4. **The mean-Sun functions.**
   - Task 3 (f) says the three and `raanFromLtan` "become one true-Sun function", while Task 1's `wl: one LTAN` keeps the names `raanForLocalTime` and `nodeLocalTime`. If they are rewritten in place, only `meanSunRightAscension` and `raanFromLtan` are deleted, and the six (f) callers keep their imports.
   - `SUN_RATE` (:248) is described as "the mean Sun's motion" but is the sun-synchronous condition (`orbitFacts`, :265). Not named.
5. **The `e >= 1` branch** is `orbital.ts:192-205` only. (c) also moves the flight's coasts to RK4. Whether `propagateKepler` itself stays for its display callers (`ui/map.ts`, `frame.ts:899`) and the elliptic pin is not stated.
6. **`gravity.ts`.** In `HEAD`'s plan, the call kept onboard J2 "with the field's constants" without naming a module, and five callers were unclassed:
   - `rendezvous/plan.ts`, `rendezvous/targeting.ts`, `rendezvous/station.ts`;
   - `sim/tli-guidance.ts`;
   - `sim/rigid-link.ts:48`.

   18.ข and rev.'s site table settle all of this: every site takes the field. What remains is `ui/equations-model.ts:155`, which is in no group and whose 1e-9 check names J2.
7. **`ephemeris-series.ts`** goes whole. Only `orbit/power.ts` is in a group ((h)); the Apollo fallback in `lunar/ephemeris.ts:18` is in none.

## 5. Counts

- **src:** 57 files import a deleted item (89 file × name pairs), plus 4 uses inside surviving functions of the deleted items' own files:
  - `applications.ts:74`;
  - `kepler.ts:288`, `:294`;
  - `mission.ts:460`;
  - `orbital.ts:281`.

  The `e >= 1` branch adds 6 callers with no import change.

  By deleted item (files):

  | Deleted item | Files | src-flight | src-other |
  |---|---|---|---|
  | gravity.ts | 21 | 20 (c) | 1 |
  | geodesy.ts | 10 | 6 (b) | 4 |
  | applications copy | 3 | — | 3 |
  | sphere functions | 15 | 9 ((b), (e)) | 6 |
  | `gmst` | 11 | 3 (a), 5 (h) | 3 |
  | `sunDirectionEci` | 7 | 4 (h) | 3 |
  | `sunRightAscension` | 1 | 1 (f) | — |
  | earth-orientation | 3 | 3 (h) | — (+1 if `setEarthOrientation` goes) |
  | ephemeris-series | 2 | 1 (h) | 1 |
  | mean-Sun | 6 | 6 (f) | — |
  | `raanFromLtan` | 0 external | internal (f) | — |

  - Files with at least one import no group covers: **17**. 14 are wholly src-other; `orbit/coverage.ts`, `overflights.ts` and `passes.ts` count for `geodeticToEcef`.
  - "src-flight" here means "switched by a named group", which includes the Orbit and design callers of (f) and (h).
- **tests:** **43 files** under `tests/` import a deleted item, not 27. Add `scripts/audit-stage1/satellite.test.ts`. Another 7 files import only `propagateKepler`, none affected, and 1 imports only `SUN_RATE`.

  By kind (a file with several kinds is counted in each):

  | Kind | Files | Which |
  |---|---|---|
  | test-of-old | 8 | applications, earth-orientation, eclipse, lunar-ephemeris, orbit-playground, physics-core, propagator, vostok-descent; plus the audit script |
  | test-reference | 35 | 4 of them the base's own reference tests. 4 are mirrors a frozen copy cannot keep: rendezvous-fuel, navigation, vostok-descent:73, and reference-frames:179 if (e) covers its module. Debris-impact-longitude's `lonAt`, in §3 item 3, is test-app-value |
  | test-app-value | 7 | d06-satellite-launch, debris-impact-longitude, orbit-playground, real-sky, recovery-return, rigid-event-boundary, rigid-runtime |

  - Moved values already in `HEAD`'s Task 4 list: earth-orientation:46, real-sky:33, eclipse:140 (indirect), :209-223, :296, d06-satellite-launch:314, orbit-playground:72-80.
  - NEW:
    - rigid-runtime:183;
    - rigid-event-boundary:39;
    - debris-impact-longitude:108-109, :142-143;
    - recovery-return:100;
    - orbit-playground:88;
    - equations:101 (indirect);
    - rigid-orbit-prediction (indirect, 18.ข);
    - the references of rendezvous-fuel and navigation.
