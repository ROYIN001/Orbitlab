# Structure & Assembly · CubeSat 3U

## Scope and source

The owner approved adding the reviewed nine-part CubeSat to the existing site alongside
EduSat-3U and ST31 on 2026-12-15 (UTC), “อนุมัติและทำงานขั้นตอนไปตามแผนได้เลย”.
This is the Structure feature on `codex/u-structure-cubesat-s1`, based on main
`61ea7bbe1f0f1e6518b845d06aec3e578022e917`. The previously reviewed standalone
prototype was a local build (`327118f9`). The site uses the existing viewer, navigation,
learner profiles and Orbit playground. The new route is `#/structure/explore/cubesat`.
All three levels allow inspection, assembly and modification. The guide is optional.

This classroom design is separate from the OneWeb spacecraft on ST31. The existing
Soyuz-2.1b/Fregat model, both assembly orders, the thirteen EduSat assemblies and the
EduSat Launch and restore actions remain available. No flight data, flight snapshots,
Anatomy assets or package dependencies changed.

[NASA CubeSat 101](https://www.nasa.gov/wp-content/uploads/2017/03/nasa_csli_cubesat_101_508.pdf)
and [Cal Poly's CubeSat overview](https://www.cubesat.org/cubesatinfo) provide the
educational context. The dimensions, fits, mass, power, lighting, efficiency, drag
and mission choices below are assumptions of this exercise. They cannot establish
structural strength, deployer compatibility, thermal performance or service life.

## From assembly to the result

[The parts and rules](../../../src/structure/cubesat.ts) use metres and kilograms.
The 100 × 100 × 300 mm frame runs along +Y in the viewer. The camera looks along +Z.
The two fixed 90 × 280 mm side panels have centres at ±52 mm on X. They slide out
for inspection only. Neither this slide nor the exploded view changes a mount,
the physical configuration, or power production. The nine selectable units each
own their geometry, even when primitives of the same finish are batched.

| Assembly or choice | Mass (kg) | Load (W) | Effect |
|---|---:|---:|---|
| Frame | 0.50 | 0 | Supports the plate and both fixed panels |
| Mounting plate | 0.12 | 0 | Supports the internal stack |
| Computer | 0.12 | 1.5 | Required for payload data |
| Communications radio | 0.10 | 1.5 | Always present, separate from the beacon |
| Power board | 0.12 | 1 | Required before battery and payload |
| Left and right panels | 0.15 each | 0 | Together supply 18 W in light and 0 W in shadow |
| Small or large battery | 0.25 or 0.55 | 0 | 8 or 24 Wh in the same bay |
| Beacon or camera | 0.18 or 0.45 | 1 or 12 | Exactly one payload in the top bay |

The [shared integrator](../../../src/structure/power-balance.ts) uses watts and seconds
internally. The original EduSat scenario still prepares its own segments. CubeSat starts
full and repeats 60 minutes of light and 35 minutes of shadow twice. A surplus charges at
90% efficiency. A deficit draws the load shortfall divided by 0.9 from the battery.
Capacity bounds are zero and full. A full battery discards excess generation. A depleted
battery records unmet **load** energy. The chart and time slider read this same result.

| Battery | Payload | Mass (kg) | Load (W) | Minimum and final (Wh) | Unmet (Wh) |
|---:|---|---:|---:|---:|---:|
| 8 Wh | Beacon | 1.69 | 5 | 4.759259 | 0 |
| 24 Wh | Beacon | 1.99 | 5 | 20.759259 | 0 |
| 8 Wh | Camera | 1.96 | 16 | 0 | 9.846667 |
| 24 Wh | Camera | 2.26 | 16 | 5.059259 | 0 |

For example, the 8 Wh battery supplies 16 W for `8 × 0.9 / 16 = 0.45` hours in
shadow. Its outages run from minute 87 to 95 and from 161.075 to 190. The larger
battery ends the first cycle at 13.629630 Wh and the second at 5.059259 Wh. Two
successful cycles alone cannot establish continuous operation.

## Transfers and saved work

The preview names the selected options and shows mass, area, coefficients and orbit.
[The host adapter](../../../src/structure-host/handoff.ts) uses the current UTC calendar
date, a direct mean circular orbit at 500 km, 51.6° inclination, zero node, argument
and phase, 0.035 m² assumed drag area, CD 2.2, CR 1.3 and no propulsion. The name
and total mass follow the design. The fixed area is independent of panel motion.
Orbit and Lifetime receive the applicable physical inputs. The classroom battery,
load history and illumination stay in Structure. Launch receives no mission from
CubeSat. Sending changes the open orbit and leaves the learner's saved Build
designs and Launch mission intact.

Back reads the actual transfer from Orbit. Each model retains its own receipt.
An edit withdraws a transfer only if that exact hand-off is still held by the app.
A newer transfer takes precedence even if its figures match. User changes to a
trajectory can remain as a custom orbit. The existing planner may have a separate
craft override, which the receipt identifies when its mass differs.

`orbitlab.structure.v1` keeps the existing EduSat fields. The optional `cube`
field holds the independent copy and reference selection. The assembly and activity
maps have an additional `cubesat` entry. Older records open with an empty CubeSat
exercise. A read that throws blocks writes for that visit. The profile's quarantine,
version and lock checks still apply. The private prototype and the main application
have separate storage. Opening the new activity does not import prototype data.

## Review and verification

GPT-6 Astra reviewed the code delta from `61ea7bbe` through `88751f9b` independently,
**confirmed 10 of 10** review areas, and found no open P0, P1 or P2 issues. The
review covered physical accounting, geometry, consistency of model and inventory,
transfer values, stale state, profile protection, existing activities, the limits of
the claims, dictionary packing and the scope exception below. It included an
independent one-second ledger (45,604 samples for the four designs) and the six
dictionary tests. The same reviewer inspected the follow-up through `c442c531`,
including label placement, short screens, keyboard focus after redrawing the
fallback and their regression assertions. The 10 conclusions and D-25 agreement
still hold. The reviewer read the browser evidence. The implementation team ran
the browser journeys.

D-25 scope exception agreed by that reviewer. This is one visible model with a
single typed route, a profile entry, a configuration used by both its geometry and
inventory, and a checked destination. Those components must be exposed together.
Of 1,415 changed source and build lines, 1,343 are under `src/`. These include
207 lines of copy across three languages, 190 of geometry and the move of common
experiment controls. Splitting out the controls or the build representation would
still leave the main feature over the guideline and split the review of how it
behaves end to end.

The new copy fits the existing D-38 ceilings. [The build step](../../../scripts/pack-structure.mjs)
packs literal Thai text reversibly and stores translated values in Thai key order
only after proving the whole key sequence identical. Computed or unsafe inputs
fall back to the original source. Both translations remain lazy. Dev uses the
original typed dictionaries.

| Local build, decimal kB | Main `61ea7bbe` | Integration | Ceiling |
|---|---:|---:|---:|
| Structure JS | 292.9 | 288.5 | 293.0 |
| Structure CSS | 27.0 | 26.9 | 27.0 |
| English | 66.5 | 55.3 | 67.0 |
| Russian | 106.2 | 98.0 | 107.0 |
| All precached code | 11354.7 | 11332.0 | 11362.0 |

The entire precached code set grows by about 0.7 kB measured with gzip. No
ceiling changed. Both builds use Node 22.23.3 with the checked-in snapshots.

### Checks

- The earlier integration build failed two added browser assertions. **Look inside**
  left the assembled panels closed, and Orbit displayed 2 kg for a 2.26 kg design.
  On a 320 px screen with an experiment saved, English and Russian also exceeded
  the viewport (329 and 342 px respectively). The action now opens the fixed
  panels for inspection, the Orbit card shows 2.26 kg, and the activity badges
  wrap within 320 px in all three languages.
- On the first landscape sweep, model controls overlapped on short phones and
  the chart exceeded its panel at 800 × 600. A short Russian display also put
  labels over the design badge. After reserving space for the badge and scale,
  24 screen sizes in Thai, English and Russian passed 72 layout checks. A second
  probe tapped through all nine assemblies at 568 × 320 and switched the battery
  both ways at seven sizes, observing both power results.
- Redrawing the side view used to drop keyboard focus with WebGL unavailable.
  The battery now stays selected and focused on Enter (16 of 16 redraws, up
  from zero with focus). The automated journey checks both conditions.
- In an isolated Chromium profile, a build from archived `61ea7bbe` source
  saved four EduSat placements and its night camera. A service-worker update
  to `c442c531` retained those choices. Offline, a new CubeSat copy (camera,
  24 Wh) and two placements survived reload alongside the old EduSat copy.
  Adding and undoing a fifth EduSat part left the CubeSat placements intact.
  As before, undo history lasts for one visit. Placements persist.
- Each of the four designs was sent to Orbit and calculated in Lifetime with
  the fixed moderate solar activity option. The name, mass and drag area were
  read at the destination. Editing an input after calculation marked the
  Lifetime result as out of date.
- The standalone geometry and the integrated model matched at every Float32
  vertex for all four configurations. The nine rows match in identity, positions,
  dimensions, dependencies, loads and mass. A second comparison against the
  prototype's charge at every second differed by less than 10⁻¹³ Wh.
- `node scripts/verification/d64-hash.mjs` gives
  `9365853ffe01e98fb7149fd29a677659977ff5ee60defddd130a6969bbb232b7` on
  `9b02fb09`, `61ea7bbe`, `88751f9b` and `c442c531`. The successful combined
  [heavy and six-DOF fleet run 49254711891](https://github.com/ROYIN001/Orbitlab/actions/runs/49254711891)
  on `9b02fb09` is reused under D-64. The local inventory for this change
  collected 258 heavy and 164 fleet cases across 40 files. This is reuse of
  flight evidence only. The new power model and browser flows have their own tests.

### Reproducing the checks

On `c442c531` with Node 22.23.3, the repository's lockfile and a fresh Chromium
154 profile per exercise, these commands passed.

```sh
npm run build
node scripts/bundle-budget.mjs
npx vitest run tests/repo-hygiene.test.ts tests/architecture.test.ts tests/structure*.test.ts tests/app-mode.test.ts tests/i18n.test.ts tests/privacy-inventory.test.ts --maxWorkers=1
node --test tests/verification/*.test.mjs tests/browser/shard.test.mjs
BROWSER_SCALE=1 node tests/browser/run.mjs --dist dist structure-cubesat structure-failures
BROWSER_SCALE=1 node tests/browser/run.mjs --dist dist structure-assembly structure-entries pwa-offline
```

- 305 tests in 23 targeted files, 148 Node tests and all five named journeys.
  They cover real mesh picking, a 320 px tap-only assembly, fallback selection,
  existing Launch restoration, both ST31 orders, new and old profile records,
  and service-worker update and reload. The narrow viewports are emulations.
  No physical phone was used.
- A separate two-window check opened the same test profile in a second tab.
  A transient change to its battery left the original record byte-identical.
  A newly created second profile started empty and kept two placements and an
  8 Wh camera. The first kept all nine placements and a 24 Wh camera.
- Keyboard-only assembly and design changes were also tested from the Watch
  route. The supplemental probe initially issued two Enter events on the
  same assembly button before the router switched screens. With the destination
  and enabled controls confirmed before interaction, 80 consecutive Space
  presses changed the intended option and retained keyboard focus.
- During the broader local suite, the recorded H-IIA stage in
  `tests/debris-replay.test.ts` took 5,015 ms against a 5,000 ms limit while
  browser tests shared the CPU. Running the file alone on one Vitest worker
  passed all 18 cases. The same case took 2,488 ms. The flight code, assertions
  and timeouts are unchanged.

### First CI run and final check

[Run 49469462551](https://github.com/ROYIN001/Orbitlab/actions/runs/49469462551)
on `c442c531` collected every expected unit case (11,570 in 440 files) and
passed all 29 browser journeys. Two of those unit cases exceeded their clocks
in the third shard. The PEG case in `tests/explicit-guidance.test.ts` took 5,011 ms
against 5,000 ms and the Electron case in `tests/ascent.test.ts` took 31,793 ms
against 30,000 ms. With `npx vitest run tests/explicit-guidance.test.ts tests/ascent.test.ts --reporter=verbose --maxWorkers=1`
the cases passed in 2,478 ms and 14,090 ms respectively. The PR contains no
change to either flight model, test or timeout.

The fragment cites this run before the documentation update, as specified by
[the fragment instructions](../../../changes/README.md). A full green CI run
on the final head is required for merge.
