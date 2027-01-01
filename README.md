# Orbitlab

Physics-based rocket launch and orbital-insertion simulator that runs in the browser.
Pick a real launch vehicle, a payload, a launch site and a target orbit, then fly the
mission from the pad to orbit with four camera views, a scrubbable flight recording and
an engineering telemetry panel.

Built with Vite, TypeScript and Three.js. Interface in English, Russian and Thai.

The workspace is three columns on a desktop — mission setup, viewport, telemetry — two on a
tablet, and a single stack on a phone with the viewport first.

## About this project

Orbitlab is a personal educational project by a Thai Air Force cadet studying at a military
space academy, built from public sources. It is not a product of the Royal Thai Air Force or of
any academy, and no service or academy name or emblem is used without written permission.

## Features

- **Full 3D ascent physics** in an Earth-centered inertial frame: inverse-square gravity
  (J2 oblateness in orbit), US Standard Atmosphere 1976 with an exponential upper
  atmosphere, Mach-dependent drag, pressure-dependent thrust and specific impulse,
  real staging tables, Earth-rotation velocity credit, RK4 integration.
- **22 launch vehicles** from 16 launch sites, three of them historical (Sputnik's R-7, Vostok-K and
  Saturn V) — see [Fleet](#fleet) below. Parallel
  boosters (including air-lit ones), hot staging, per-motor solid thrust profiles,
  throttle buckets at max-Q, acceleration limits, first-stage recovery with entry and
  landing burns — flown back with a boostback to Landing Zones 1 and 2, to a drone ship, or
  into the Starbase tower's arms — and Starship's suborbital test flights, the ship flying
  itself home to a splashdown.
- **Orbit presets** (ISS, Starlink, sun-synchronous at 600 km, polar, GPS/GLONASS MEO,
  GTO, GEO, Molniya, Tundra) plus fully custom orbits. Launch-window computation for the ISS
  plane and for sun-synchronous local-time constraints (RAAN targeting).
- **Guidance and mission sequencing**: vertical rise, pitch-over kick, gravity turn with a
  pitch-program rate limit, explicit closed-loop steering into the parking orbit, coast and
  circularisation, apogee-raising burns split across perigee passes for low-thrust stages,
  combined plane change and circularisation at apogee, direct insertion for a single-shot
  stack close to its target, and the spacecraft's own propulsion for the final orbit
  raising. An auto-tuner searches the pitch program for the best margin.
- **Failure scenarios**: engine-out, total thrust loss, premature separation, stuck fairing,
  range-safety destruct, or a random failure.
- **A recorded, scrubbable flight**. A `FlightRecorder` stores a `VisualFrame` snapshot at
  an adaptive cadence as the mission flies — dense through ascent and any burn, sparse
  through a long coast, and always on both sides of an event — so the timeline scrubber
  under the viewport rewinds the 3-D view, the HUD, the map, the onboard overlay and the
  phase narration together, exactly to what was flown. The event bar marks staging, max Q,
  fairing jettison, burns and failures on the same timeline; clicking a marker seeks to it.
  Scrubbing never stops the live flight: it keeps recording behind the cursor, and **Live**
  jumps back to the head. The live flight and the replay cursor keep separate time-warp
  controls, so scrubbing fast through a recording never makes the live mission sprint.
- **Four views**: exterior chase camera, illustrative onboard/crew view with attitude
  indicator and g-meter, space view around the Earth, and a 2D orbital map with ground
  track, predicted and target orbits, day/night terminator and stage impact points.
- **Engineering telemetry**: live plots of altitude, speed, dynamic pressure, g-load,
  apsides, remaining Δv, pitch command and mass over the whole flight or zoomed to the
  ascent, with event markers and a playhead; Δv budget with gravity, drag and steering
  losses; event log; CSV export.
- **Pre-flight feasibility verdict**: before launch the status note says whether the mission
  is flyable — whether the payload fits the vehicle's rated capability for the orbit class
  (LEO, SSO/polar, GTO/GEO), whether the target inclination is inside the launch site's
  range-safety corridor (both ends of it), and whether the stack can actually deliver the
  orbit: the planner's own ascent-Δv margin, a direct insertion nothing can raise, and the Δv
  the planned burns need against what is left to fly them. For a configuration the budget
  already calls marginal, and always for Falcon Heavy and Angara-A5, it also flies the ascent and the insertion headlessly and asks
  whether the stack reaches an orbit at all — the one question a static budget provably
  cannot answer for a launcher whose orbit is made by a kick stage.
- **Historical missions** replayed on their own day and second — Sputnik 1, Vostok 1,
  Mercury-Redstone 3, Apollo 11, ORBCOMM-2, the first Angara-A5, H-IIA with Hayabusa2, Soyuz
  MS-16 and MS-25, Crew Dragon Demo-2 — each set beside the real flight's timeline. Apollo 11
  is flown whole, from LC-39A to the Pacific: the translunar injection under the Moon's and the
  Sun's pull, the lunar orbit, the powered descent to Tranquility Base, the ascent and the
  coelliptic rendezvous, the burn for home and the lifting entry under the parachutes, within
  minutes of the flown timeline ([docs/PHYSICS.md §13](docs/PHYSICS.md)).
- **Soyuz Anatomy models**: the owner's own 3-D models of Soyuz-2.1a (with the Soyuz MS or the
  Progress MS-26) and Soyuz-2.1b with Fregat (`public/anatomy/`). Build's Watch level opens each
  whole — tanks, engines and plumbing, to take apart and cut open, with a Thai guide — and the
  flight draws those two rockets, their spent stages and their spacecraft from the models' outside
  (`npm run anatomy` makes the flight's meshes from the pages; `npm run anatomy:terms` first puts a
  page exported again in the app's Thai words). Both are loaded on demand, not precached.
- **Structure & Assembly** (`#/structure`, owner's request 2026-11-09, a pilot in its second
  version): read a model at three depths (its main assemblies; their groups, joints and internal
  systems; every part with its id, figures and sources), with names and a scale on the picture.
  Soyuz-2.1b/Fregat ST31 from the Anatomy model: pick in 3-D, by a name on the picture or in the
  list, the page's cutaway, take apart, fifteen propellant and gas circuits followed step by
  step, the flight sequence as an optional helper; assemble its eleven main assemblies to the
  reference, by one press a part at a first look or by dragging and choosing a place deeper —
  upright by what stands on what, or in the order of the launch site (lying, the package and the
  upper composite built apart, then final integration, roll-out and erection, from the ST31
  launch kit). Choose either of two educational satellites. In the nine-part
  [CubeSat 3U](https://royin001.github.io/Orbitlab/#/structure/explore/cubesat) exercise, swap a
  beacon for a camera, compare 8 Wh and 24 Wh batteries over two light and shadow cycles and send
  the resulting mass to Orbit. EduSat-3U keeps its thirteen assemblies, camera choices, three-orbit
  power model and its own routes to Orbit and a hypothetical Launch. Each exercise keeps its own
  copy. Sources and limitations appear at the foot of each card. The section loads when first opened.
  `npm run structure` prepares ST31's on-demand model files from the Anatomy page. Open Structure
  from the top bar, the landing page or the Soyuz-2.1b links in Build and Launch.
- **A satellite builder** (Build, Phase 4): design a satellite from NAPA-2, a THEOS-2-class
  imager or a class of the catalogue, with its eclipse, power, Δv budget, attitude control, downlink
  and camera worked out as you type and held to published worked examples; test it on the satellite
  bench, work its orbit out from what a mission needs (revisit, resolution, lifetime, data), and
  send it into the Orbit section or fly it to its orbit in Launch as the mission's own satellite.
- **Instructor mode**: a teacher writes a flight or a satellite-design lesson, hands it out as a
  file or a link, and re-checks the class's results files on their own computer, each flight flown
  again with the student's commands. No accounts, and nothing about a student leaves the device; a
  `?scenario=` link carries the lesson, and like any address it reaches the server that serves the app.
- **Lesson packs** matched to curricula: IPST's science and physics courses (Thailand), a space
  flight dynamics and control lab for undergraduate aeronautical engineers and Russia's speciality 24.05.06, drafts awaiting review.
- **Phase narration and a camera sequence**: the viewport names the flight phase and
  explains it in one line, next to the mission clock and the latest callout, and the camera
  follows a per-phase programme you can set yourself — identically live and in replay.
- **My work** (the folder icon in the top bar): an experiment notebook for predictions, captured flights,
  input comparisons and conclusions; model limits with a reproducible validation report;
  offline classroom preparation; and project backups with a preview before replacement.
  Available in English, Russian and Thai. [How to use it](docs/USER-GUIDE.md#my-work).
- **Learner profiles** (the person icon in the top bar): up to 40 learners in one browser, each with their own
  mission, designs, lessons and tests, notebook, drafts, settings and launch recordings. Local
  only: no accounts, nothing leaves the device. Reset learning, tests, both or one lesson; delete
  a learner; back up one learner or all as JSON (up to 8 MB a file) and the recordings as a
  separate file (up to 128 MB). A learner the app cannot read stays listed and untouched, with
  buttons to save a copy of its stored data or delete it; Export all leaves it out and says so.
  A second tab on the same learner is read-only, and a browser without storage or Web Locks gets
  a temporary, visit-only workspace. [How to use it](docs/USER-GUIDE.md#learner-profiles).
- **About dialog** (the i in a circle in the top bar, on every page, and the footer's credit line): an About
  tab with the version, the maker, the licences and the disclaimer, and a Physics & sources tab
  with a localized summary of the model, the data sources and the credits. Its About tab links
  the [privacy statement](#privacy).
- **WebMCP tools** (see [below](#webmcp-tools)) for a page-attached agent to read the flight
  and drive the simulator programmatically.

## Fleet

Payload figures are rated kg to the orbit class from the vehicle's own reference orbit
(see [Vehicle data](#vehicle-data) below) — treat every number as approximate (±10 %) and
not directly comparable vehicle-to-vehicle, since the reference orbit differs.

| Vehicle | Country | Stages | Launch sites | Payload → LEO | → GTO | → SSO |
| --- | --- | ---: | --- | ---: | ---: | ---: |
| Soyuz-2.1a | RU | 2 | Baikonur, Plesetsk, Vostochny | 7,430 kg | – | – |
| Soyuz-2.1b / Fregat-M | RU | 3 | Baikonur, Plesetsk, Vostochny | 8,670 kg | 1,900 kg | 4,900 kg |
| Proton-M / Briz-M | RU | 4 | Baikonur | 23,000 kg | 6,920 kg | – |
| Angara-A5 / Briz-M | RU | 3 | Plesetsk, Vostochny | 24,500 kg | 5,200 kg | – |
| Angara-A5, without an upper stage | RU | 2 | Plesetsk, Vostochny | 24,500 kg | – | – |
| Falcon 9 Block 5 | US | 2 | Cape Canaveral SLC-40, Kennedy LC-39A, Vandenberg | 22,800 kg | 8,300 kg | 15,000 kg |
| Falcon Heavy | US | 2 | Cape Canaveral SLC-40, Kennedy LC-39A | 63,800 kg | 26,700 kg | – |
| Atlas V 551 | US | 2 | Cape Canaveral, Vandenberg | 18,850 kg | 8,900 kg | – |
| Vulcan Centaur VC4 | US | 2 | Cape Canaveral, Vandenberg | 21,400 kg | 11,600 kg | 18,500 kg |
| Ariane 64 | EU | 2 | Kourou | 21,600 kg | 11,500 kg | 15,000 kg |
| Vega-C | EU | 4 | Kourou | 3,300 kg | – | 2,300 kg |
| Long March 2D | CN | 2 | Jiuquan, Taiyuan, Xichang | 3,500 kg | – | 1,300 kg |
| Long March 3B/E | CN | 3 | Xichang | 11,500 kg | 5,500 kg | – |
| H-IIA 202 (historical) | JP | 2 | Tanegashima | 10,000 kg | 4,100 kg | 3,600 kg |
| Long March 5 | CN | 2 | Wenchang | 25,000 kg | 14,000 kg | 15,000 kg |
| H3-22 | JP | 2 | Tanegashima | 10,000 kg | 4,000 kg | 4,000 kg |
| PSLV-XL | IN | 4 | Sriharikota | 3,800 kg | 1,425 kg | 1,750 kg |
| Electron | NZ/US | 3 | Mahia, Wallops | 300 kg | – | 200 kg |
| Starship (Super Heavy) | US | 2 | Starbase, Cape Canaveral | 100,000 kg | 27,000 kg | – |
| Sputnik (R-7 8K71PS), 1957 | SU | 1 | Baikonur (Site 1) | 500 kg | – | – |
| Vostok-K (8K72K), 1961 | SU | 2 | Baikonur (Site 1) | 4,730 kg | – | – |
| Saturn V, 1969 | US | 3 | Kennedy LC-39A | 118,000 kg | – | – |

The vehicle list also holds five kept for the flights they really made: the R-7 of Sputnik 1, Vostok-K, the
Mercury-Redstone, Apollo 11's Saturn V and the first Ariane 5, for the accident of its flight 501.

Lessons 5.3–5.5 use the last three vehicles of the table (roadmap C01). Lesson 5.3 compares
the simulated Sputnik-1 orbit with the historical 215 × 939 km orbit. The simulation reaches
it (215 × 937 km). Lessons 5.4 and 5.5 cover Vostok-1's 181 × 327 km orbit and
Apollo 11's parking orbit and translunar injection (an apogee raise to 370 000 km in the lesson).
The Moon is modelled for Apollo 11's week only, from JPL's DE441 table, in Watch's Apollo 11 flight
and in launches of it from 13:32:00 to 13:40:45 UTC on 16 July 1969, whose missions fit in that week.

Falcon 9, Falcon Heavy and Starship also support **first-stage recovery** (reserves
propellant for an entry and landing burn); Soyuz-2.1a, Falcon 9 and Starship support
**crewed** payloads.

### Launch sites

Each site carries its own latitude, elevation and a range-safety azimuth corridor, and the
reachable inclination band is measured from that corridor rather than assumed — a site
never offers a plane no azimuth in its own window could fly.

| Site | Country | Reachable inclination |
| --- | --- | --- |
| Baikonur Cosmodrome | KZ | 51.6°–91.8° |
| Plesetsk Cosmodrome | RU | 62.8°–102.6° |
| Vostochny Cosmodrome | RU | 51.7°–100.9° |
| Cape Canaveral SLC-40 | US | 28.5°–57.6° |
| Kennedy LC-39A | US | 28.6°–57.7° |
| Vandenberg SFB | US | 56.5°–112.4° (53° with a dogleg) |
| Wallops Flight Facility | US | 38.0°–72.3° |
| Starbase (Boca Chica) | US | 26.0°–31.8° |
| Guiana Space Centre (Kourou) | FR | 5.2°–96.5° |
| Wenchang Space Launch Site | CN | 19.5°–86.9° |
| Tanegashima Space Center | JP | 30.4°–96.0° |
| Satish Dhawan Space Centre (Sriharikota) | IN | 13.7°–86.7° |
| Jiuquan Satellite Launch Center | CN | 41.0°–103.1° |
| Taiyuan Satellite Launch Center | CN | 63.0°–103.5° |
| Xichang Satellite Launch Center | CN | 28.5°–31.0° |
| Rocket Lab LC-1 (Mahia) | NZ | 39.0°–103.4° |

## Quick start

```bash
npm install
npm run dev        # http://localhost:5173
npm test           # physics, mission and tool tests (vitest)
npm run test:heavy # the delivered-orbit matrix with wind (about 15 minutes)
npm run test:browser # the build in a real browser (see Browser tests below)
npm run validate:science # record regression results and published-reference comparisons separately
npm run typecheck  # tsc --noEmit
npm run build      # typecheck, then a static site in dist/
npm run snapshots  # refresh the bundled data snapshots in public/data/ (needs the network)
npm run scatter    # then how much each object's element sets scattered (needs GITHUB_TOKEN)
```

Requires Node.js 22 (the version CI and the deploy use; Vite 8 needs 20.19+ or 22.12+) and a
browser with WebGL 2.

If the 3-D view cannot start, the page offers recovery steps and technical details.
For Edge, check `edge://gpu`: WebGL2 must be available even when the graphics
acceleration setting is already enabled. See the [startup help](docs/USER-GUIDE.md#when-the-3-d-view-cannot-start).

### Browser tests

Short journeys through the production build in a real Chromium (`tests/browser/`), served under
`/Orbitlab/` as GitHub Pages serves it. They drive the app with real mouse, keyboard and touch
input and read its state back through its WebMCP tools.

```bash
npx playwright install chromium   # once: the browser Playwright drives
npm run test:browser              # build, then every journey
npm run build && npm run test:browser:smoke   # the pull-request set, on the build in dist/
node tests/browser/run.mjs watch-controls     # one journey (file name in tests/browser/journeys/)
node tests/browser/serve.mjs                  # just serve dist/ at http://127.0.0.1:4173/Orbitlab/
```

| Journey | Smoke | Checks |
|---|---|---|
| `watch-controls` | ✓ | Watch answers play/pause, 100×, Choose a launch and Another launch by mouse, keyboard and touch while a flight runs |
| `mobile-smoke` | ✓ | At 390×844, the Thai placement test and the Russian Orbit engineer page do not scroll sideways, and every section/level link is on screen with an accessible name in the page's language |
| `launch-explore` | ✓ | Falcon 9 configured, launched and warped to its 500 km orbit; the CSV export is over 1 MB and covers the flight |
| `pwa-offline` | | The service worker precaches the app, a mission flies offline, and a new deploy is offered as a reload |
| `case-worksheet-exports` | ✓ | The three case worksheets and their keys downloaded as HTML and DOCX, in Thai and Russian, through the page's own controls |
| `workspace-navigation` | ✓ | Lazy loading, keyboard tabs and Escape, recovery after a failed module request, mobile layout and first-use offline |
| `teaching-held` | ✓ | While the teaching tools are held back: two tabs on the lessons page, the instructor pages' addresses open nothing, no packs, lesson-file or export buttons, no "Copy link", a scenario link opens no lesson, no "Prepare a class"; a self-study lesson and the placement test still open |
| `experiment-notebook` | ✓ | Real flight and replay observations, single-variable comparison, conclusions, export, keyboard restore and mobile languages |
| `project-backups` | ✓ | Download, non-mutating import preview, keep/replace choices, reload of restored state and rejected malformed/oversized files |
| `learner-profiles` | ✓ | Learner names and focus, A → B → A separation, test-only and learning-only resets that keep personal lessons, JSON and audio backups, a deleted learner's recordings removed and no other's, a new, empty learner (no chooser) after deleting the open and the last learner, Thai and Russian at phone width |
| `profile-session-safety` | ✓ | Real Web Locks in two windows (the second read-only, yet able to export and to create another learner), visit-only JSON recovery with no stored writes, newer stored bytes kept exactly, the profile window opened offline |
| `privacy-offline` | | The privacy statement is not precached; About's link opens it (not the app) from the network, then offline from its kept copy at the Thai, English and Russian section, with the held legal sentences hidden |
| `classroom-preparation` | ✓ | Offline lesson launch, missing-cache detection, exact-version repair and preservation of waiting updates |
| `structure-cubesat` | ✓ | Pick and assemble nine parts, compare battery and payload choices with the reference, check the Orbit and Lifetime inputs, and keep the two satellite designs separate. Includes touch at 320 px in all three languages. |
| `webgl-startup` | ✓ | Rejected GPU preference recovers with the same rendering settings; unavailable WebGL shows Thai recovery guidance and keyboard reload; unrelated startup errors remain distinct |
| `satellite` | ✓ | In the satellite designer, NAPA-2's cells put on wings and its array changed, the figures following, saved and reloaded; sent to Orbit, whose lifetime dialog takes the design's own mass and drag area; Fly it gives the Launch section's verdict before the click ("Not flyable as set" on Soyuz-2.1a) and offers the rockets that can fly it; Electron, picked among them, flies the design to payload separation, and the Launch panel's verdict is the one shown |
| `requirements` | | The requirements page from the bench: Bangkok at 0.5 m and 5 days, a run stopped and run again in the workers, a row the bench cannot take saying why, a row that meets every requirement opened on the bench and set beside it; then a Thai phone, the orbits as cards |
| `recheck` | ✓ | The Chromium half of the instructor's re-check: the committed results files checked in the page's re-check worker through `check_results`, held to Node's answer under the engine tolerances fixed before the first run, and each measure's largest difference printed |
| `lesson-packs` | ✓ | The five lesson packs precached and listed with their codes and draft notice; lesson 12.1 flown live from its pack and graded a pass; design lesson 13.4 failing as it starts and passing with the worked design handed in |

A failed journey leaves screenshots in `tests/browser/screenshots/` (uploaded as an artifact in CI).
Without a GPU, Chromium draws the scene in software and long flight journeys can take several
minutes. Each journey gets a fresh Chromium process to isolate GPU failures. `CHROMIUM=/path/to/chrome` uses another Chromium, `PLAYWRIGHT=/path/to/index.mjs`
another Playwright, and `BROWSER_SCALE=1` renders at full resolution (the default is 0.5, which
leaves the CSS layout unchanged). Pull requests, and CI runs started from the Actions tab, share the
smoke set out across five jobs (`--shard=1/5` to `--shard=5/5`): each journey, longest first, to the
shard with the least seconds so far by `tests/browser/shard-seconds.json` (inspect a shard with
`node tests/browser/run.mjs --list --smoke --shard=k/5`); the deploy
runs every journey on the build it publishes, after checking the freshly fetched data snapshots with
`tests/data-provider.test.ts`, `tests/satellite-catalogue.test.ts`, `tests/earth-orientation.test.ts`
and `tests/activity.test.ts`.

## Using the simulator

The app is organised on two axes (roadmap S01, [docs/ROADMAP-PART2-3.md](docs/ROADMAP-PART2-3.md)):
four **sections** — **Launch** (this simulator), **Orbit**, **Build** and, since #217,
**Structure & Assembly** (`#/structure`, under Features above) — and in each of them three
**levels**, Watch, Explore and Engineer. The top bar has a tab per section, each opening
the menu of its levels (on a phone, one button opening a scrollable list grouped by section,
with a description of each level), and the product name
leads home (`src/ui/section-nav.ts`). Every section
and level has its own address, `#/<section>/<level>` (`#/launch/watch`, `#/orbit/explore`, …)
plus `#/home` for the landing page, so it can be linked to and Back moves between them; the last
section and level are remembered. The addresses from before the sections — `#/watch`,
`#/explore`, `#/engineer` — open the launch section and are rewritten to the new form, and a
mission link (`?m=…`) always opens in the launch workspace. **Orbit** opens on its playground
(roadmap O01, `src/ui/orbit/`): an orbit by its elements, drawn in 3-D about the turning Earth,
as its ground track, and as Newton's cannon:

- **Watch** is a seven-step narrated tour.
- **Explore** sets the orbit by its perigee, apogee, i, Ω and ω, with Kepler's three laws in the
  orbit's own numbers.
- **Engineer** sets the classical elements, shows the drift of the node and the perigee, and
  designs a repeating ground track.

At Engineer level, **Lambert transfers** compares paths from A to B in a given time.
Try the same trip with two-body gravity, perturbations or finite engine burns.
The [worked example and checks](docs/development/reports/3B-OE5.md) show how a small
arrival residual can coexist with a large sensitivity to the starting velocity.

**Relative motion** shows the second craft from the reference craft's point
of view. Play the paths, switch planes and read radial, along-track and
cross-track motion over time. Try [the ellipse example](docs/development/reports/3B-OE6.md)
to see how the choice of linear model affects the predicted position.

The maneuver planner (O02, `src/orbit/maneuvers.ts`) plans Hohmann and bi-elliptic transfers,
plane changes, GTO→GEO, phasing, deorbit burns, Edelbaum's low-thrust spiral and the user's own
prograde/normal/radial burns, draws each plan and flies it. At the Engineer level it adds a
Lambert rendezvous chosen on a porkchop plot. Choose the target's inclination and
ascending node or keep the original plane. With J2 on, the planner and plot
correct for the same secular drift. **Finite burns** compares the achieved
orbit and gravity loss with the impulses. Try [three apogee burns to GEO](docs/development/reports/3B-OE4.md).
With a spacecraft (the one a flight handed on, or
one described by hand) every plan is budgeted against its own propellant by the rocket equation
(O03, `src/orbit/budget.ts`). **What satellites do** (O04, `src/orbit/applications.ts`) points a
dish at a geostationary satellite from a city or typed-in coordinates, and shows the footprint,
the delay and the link budget. For Earth observation it gives a camera's swath, detail and reach.
It also lists Thailand's satellites (THEOS, THEOS-2, the Royal Thai Air Force's NAPA-1 and NAPA-2,
and Thaicom), each from public sources with its catalogue orbit. The model is Kepler plus the
averaged drift of the Earth's bulge (J2 to the second order, the even zonal terms to degree 20),
held to the Landsat and Sentinel-2 orbits; the planner is held to Vallado's and Curtis's worked
examples ([docs/VALIDATION.md](docs/VALIDATION.md) §5). **Continue in Orbit** (under the telemetry panel,
and on the viewer's end card) puts the orbit a flight reached into the playground, with the
spacecraft in it and the orbit-lifetime analysis (roadmap S03, `src/orbit/handoff.ts`). **Real
satellites**, beside the playground, draws the satellites of a group where they are now: the space
stations, Thailand's satellites, GPS/GLONASS/Galileo/BeiDou, the weather satellites, the
Earth-imaging satellites and the debris of Fengyun-1C. Their element sets come from CelesTrak and are propagated by SGP4/SDP4, the
reference implementation of AIAA 2006-6753, held to every line of its published verification
(R01–R02, `src/orbit/sgp4.ts`, [docs/VALIDATION.md](docs/VALIDATION.md) §6). Your own TLE or OMM
file can be read in the page too. For the satellite picked, it lists the next passes over a city
or your own coordinates: rise, highest point and set, and whether it can be seen (R03, held to
Skyfield to within a second), and estimates how far off its element set may be as it ages (R04,
from the kind of orbit and the object's own earlier sets). The orbit-lifetime analysis reads the Sun's activity as
measured — GFZ's monthly record since 1947, then NOAA SWPC's latest months and forecast — and with
it brings seven satellites of known shape down within 25 % of their re-entries on record (R05).
**Close approaches** screens the catalogue against the satellite picked, with each approach's time,
miss distance, the chance of passing within 2 km and a range for the probability of collision; the
probability is held to the published figures of the Iridium 33–Cosmos 2251 collision (M01).
**Overflights** lists when the satellites of a
group — the Earth-imaging ones, say — pass over a place, how high, at what off-nadir angle and
whether in daylight; sun-synchronous imagers come over at their published local times (M02).
**When it will come down** predicts a low object's re-entry with the agencies' ±20 % window; its
case study, the four Long March 5B core stages, came down inside their windows (M03).
At the Engineer level, **Position uncertainty** carries an object's position uncertainty along its
orbit for up to a week, from sigmas you type or from the object's own history of element sets, and
draws how the radial, along-track and cross-track sigmas grow ([the checks](docs/development/reports/3B-OE7-tool.md)).
Phase 2.5 made this finer: the density is the full NRLMSISE-00 with the day's indices, the Earth
is turned by UT1 and the pole (IERS), passes carry refraction and brightness, a conjunction data
message can be read (held to NASA CARA's test cases) and a whole catalogue screened off the page's
thread, each imaging satellite's instrument judges whether it can image the place, the drag of a
re-entry can be fitted to the object's own decay and a transfer orbit is carried with the Sun and
the Moon (66 rocket stages of 2023–2025 and NAPA-2 as cases), the Watch tour goes on to the real
satellites, and three real cases come as worksheets with answer keys and as graded lessons
([docs/IMPLEMENTATION-STATUS.md](docs/IMPLEMENTATION-STATUS.md)).

**Build** (Phase 3, roadmap D01–D05, `src/design/`, `src/ui/build/`) is the rocket builder, on a
parts catalogue (`src/data/parts.ts`) from which the 22 vehicles are themselves assembled:

- **Watch** takes any of them apart, drawn to scale, with a catalogue card for each part, each
  stage's Δv, burn time and thrust-to-weight, and a five-step tour.
- **Explore** remixes a real rocket or builds one from parts, says in plain words what will not
  fly and why, computes its payload ratings by flying it, keeps designs in the browser and as
  `.orbitlab.json` files, and hands a design to Launch with **Fly it** (point-mass; six-DOF
  experimental).
- **Engineer** fires an engine on a test stand, puts the rocket in a wind tunnel, holds a flight
  readiness review with the Launch section's own verdict, finds the best split of a Δv among
  stages, and sizes a launcher from a payload and an orbit.

The figures are the launch physics' own, and estimates are labelled as such (the known gaps are
in [docs/IMPLEMENTATION-STATUS.md](docs/IMPLEMENTATION-STATUS.md)). The catalogue emits the fleet
value for value and the built-in flights are unchanged; computed ratings fall within 25 % of eight
published ones (Vega-C's LEO only just, 24 % high), and the sized launchers tried need more Δv
than the planner allows for ([docs/VALIDATION.md](docs/VALIDATION.md) §8).

**Build** designs satellites too (Phase 4, roadmap D06–D07; the cores in `src/orbit/`, the model in
`src/design/satellite-*.ts`, the screens in `src/ui/build/satellite-*.ts`), switched from the rocket
above the level:

- **Explore** designs a satellite from NAPA-2, a THEOS-2-class imager or one of five classes of the
  catalogue, and works out its eclipse, power, Δv budget, torques, downlink and camera as it is
  typed, for a design date, saying what fails and what is an estimate. **Send to Orbit** puts it in
  its orbit in the Orbit section with no launch; **Fly it** flies it there on a rocket in Launch, as
  the mission's own satellite (a version-3 mission file), with the Launch section's verdict shown
  before the click and the rockets that can fly it offered.
- **Engineer** is the satellite bench, a tab for each subsystem with its sources and a lifetime run
  against the 25-year rule; **Start from requirements** (`#/build/engineer/requirements`) works the
  orbit and the satellite out from a place, a resolution, a revisit, a lifetime and a data volume,
  one row per repeat-ground-track orbit, and opens a row on the bench.

The cores are held to published worked examples — SMAD's tables in TU Delft's reader, NASA's
attitude and end-of-mission chapters, MarCO's link budget, Sentinel-2's and Landsat 8's optics,
IADC's disposal rule — with the slips found in the sources recorded, and D07 to D06 and O04
([docs/VALIDATION.md](docs/VALIDATION.md) §9).

> **Held back for now (owner, 2026-10-17).** The site shows only the self-study lessons and the
> placement test. The teaching tools below — the worksheets, **Write a scenario**, **Check results**,
> the lesson packs, opening a lesson file, exporting results, lesson and scenario links, **Prepare a
> class** and the Orbit section's case worksheets — stay in the code but are not shown. One switch,
> `TEACHER_TOOLS` in `src/ui/held.ts`, shows them again. Their browser journeys are listed as held and
> not run until then; `teaching-held` checks that they stay hidden.

The **lessons** page (`#/lessons`, `src/lessons/`) has, beside the lessons, the placement test
and the worksheets, two pages for teachers (roadmap T01–T02). **Write a scenario** makes a flight
lesson from the mission on the setup panel, or a design lesson from the satellite in Build, with
its locks and criteria, and saves it as a lesson file or a `?scenario=` link. **Check results**
opens a class's results files and flies each flight again in a worker, with the commands the
student gave, to the moment it was graded (a design's figures are worked out again), and says which
match; Node and Chromium agree to about 1e-12 s. The **lesson packs** (T03,
`public/lessons/packs/`) group lessons by curriculum, with each lesson's codes; all five are drafts
awaiting the owner's review.

The cloud in the top bar switches the data between **offline**, the default — the snapshots bundled in `public/data/`,
each dated, so `dist/` works on a network with no internet — and **online**, which fetches from
the sources and falls back to the snapshot (roadmap S04, `src/provider/`). The snapshots are space
weather (NOAA SWPC) and the satellite catalogue (CelesTrak, asked at most once in two hours). A
baseline of each is committed; the deploy to GitHub Pages runs every day and builds with fresh
ones, which it does not commit (R02).

The launch section's levels, with the landing page:

- **Home** — the landing page over the live scene, read by scrolling (the scene behind no
  longer takes the wheel). Its first screen is the featured vehicle on its pad, one button
  that plays its launch and one that starts the lessons. Below it the program shows itself a
  face at a time over a starry sky — Watch, Explore, Engineer, Structure & Assembly, the
  lessons and the Orbit section, each beside a picture of the app's own screen in the page's
  language (`public/home/<face>.<lang>.webp`, retaken with `npm run shots`). It ends on the
  globe with the International Space Station where it is now, and when it next passes over the
  visitor's city and when it can next be seen there with the naked eye (`src/ui/home.ts`,
  `src/ui/home-stage.ts`).
- **Watch** — a launch viewer for people with no background in spaceflight: the scene
  fills the window, three big numbers (mission time, altitude in km, speed over the
  ground in km/h) and one plain-language sentence about what the rocket is doing now.
  Playback runs at an automatic pace — real time for liftoff, max-Q and every separation,
  faster through the long quiet stretches — or at a fixed speed: its own speed buttons, or a warp
  set from outside the viewer (WebMCP's `control_playback`, the `.` and `,` keys), which counts as
  picking one and stays until Auto is pressed or the next launch. The launch list holds
  ten real flights — among them Bandwagon-1 and Arabsat-6A with their boosters landing
  back at the Cape and on a drone ship, Starship Flight 5 with its tower catch and
  splashdown, the three Soyuz launch aborts (T-10-1, 18a, MS-10) flown to the crew on
  the ground, and Soyuz MS-28 at the station in three hours — each flown to its target,
  and every stage it flies home landed, by `tests/watch-missions-flights-*.test.ts`; the camera
  follows a returning stage for its landing, and the flight ends on a card that offers
  another launch or the mission builder. Under "From history" the list also holds the ten
  historical missions above.
- **Explore** — the mission builder, lighter, flying the same physics (`src/ui/explore.ts`).
  A mission is set up in three steps — the rocket (cards with what each lifts), the payload
  (against the vehicle's rating), the orbit — under a pre-flight light that offers the change
  its verdict points to: the next launch window, a site whose corridor reaches the plane, the
  heaviest payload the verdict passes. Guidance is computed, not asked for: the vehicle's own
  pitch programme, the one the fleet tests fly to every reference orbit it can reach, shown
  read-only, with anything the Engineer level changed still flown, marked and undoable. The
  failure scenarios are challenges set for their moment. In flight the set-up gives way to
  what is flying, the telemetry panel to the flight against its target orbit and one chart at
  a time, and a card at the end says what happened, where the Δv went and what to try next.
- **Engineer** — the full workspace with every guidance parameter.

The mission builder:

1. Choose the launch vehicle, payload, launch site and target orbit in the left panel.
   Editing any orbit field turns the preset into a custom orbit.
2. For ISS-plane or sun-synchronous missions, click **Next window** to move the launch
   time to the next opportunity when the ascent plane matches the target RAAN.
3. Optionally open **Guidance parameters** and press **Auto-tune pitch program**; it flies
   the ascent headlessly for a grid of kick angles and pitch-program rates and keeps
   the one with the largest Δv margin.
4. Press **Launch**. Use the time-warp control (or `,` / `.` keys) during long coasts, and
   **Skip to next event** to jump to the next planned burn.
5. Switch cameras with the tabs above the viewport or with keys `1`–`4`. Drag to rotate the
   exterior and space cameras; scroll or pinch to zoom. The buttons beside the tabs reset the
   view, toggle the glow around the plume and the city lights, and go full screen.
   **Camera sequence** in the top bar
   assigns a view to each flight phase and switches automatically as the flight moves
   through them, in live playback and in replay alike; a manual choice lasts until the next
   phase begins.
6. The band under the viewport narrates the phase — what is happening and one line of why —
   next to the mission clock and the latest callout.
7. **Scrub the flight.** The timeline under the controls covers the whole recording, with
   markers for every event; drag it, click a marker, or use `←`/`→`/`Home`/`End` to rewind
   the 3-D view, HUD, map, onboard overlay and narration together. The live flight keeps
   recording behind the cursor — **Live** (or `Shift`+`Space` to pause the live flight
   itself) brings you back to it. In Explore and Engineer, **Events ▾**, just before the warp
   selector, lists the first event of each kind recorded so far; picking one jumps to 5 s
   before it, in replay.
8. The telemetry charts cover the whole recorded flight; the **Ascent** button zooms them to
   liftoff → parking orbit. Max Q, MECO, fairing jettison, SECO and the orbital burns are
   marked, and a playhead follows the timeline cursor. In the Engineer mode, **Cards** picks
   what the panel shows; its **Flight wall** shows a system-status card and the ground track,
   read from the flight at the timeline cursor, and is not kept after a reload.
9. Export the flight data as CSV from the telemetry panel.

### Keyboard

| Key | Action |
| --- | --- |
| Space | play / pause (never while a button or a field has focus) |
| Shift + Space | play / pause the *live* flight while you are replaying |
| `1`–`4` | exterior / onboard / space / orbital map |
| `,` `.` | step the time warp down / up |
| ← → | seek ±5 s on the timeline (±30 s with shift), including while a button has focus |
| Home / End | start of the recording / back to the live head |
| `H` | cycle the telemetry card on the picture: compact → full → hidden |
| `D` | dock that card into the telemetry panel, or float it over the picture again |
| ← ↑ → ↓ *(header focused)* | move the floating card 10 px, 40 px with shift; alt+arrows resize it |
| Escape | close a dialog, or hand the focus back from the card's header |

On a phone the page becomes one column in reading order — viewport and playback first,
then mission setup with the Launch button, then the telemetry panel. There is no panel
drawer: nothing is hidden behind a topbar toggle at any width.

### Languages

The interface, every data-derived label (vehicle notes, satellite and site names, stage
names) and every event callout are available in English, Russian and Thai (`src/i18n`),
selectable from the top bar. Vehicle model names, engine names and country codes are left
untranslated on purpose — they are proper names, and the Russian and Thai press write them
the same way.

### Typography

In online mode the interface asks Google Fonts for IBM Plex Sans Thai (text and headings),
IBM Plex Sans (the Cyrillic that Plex Sans Thai lacks) and IBM Plex Mono (readouts). Offline — the default — it does not ask (the owner's choice,
2026-09-26; `src/ui/web-fonts.ts`), so a closed network sees no request leave the page. The
fonts are a progressive enhancement, not a dependency: every family is declared with a system
fallback stack (`system-ui`, `-apple-system`, `Segoe UI`, `Roboto`) and `display=swap`, so
offline, behind a firewall or with remote fonts blocked the app renders in the platform's own
UI font with the same metrics-driven layout. Nothing is measured in a way that assumes the web
fonts loaded. They are deliberately not self-hosted in `public/`: three families at four
weights each is about 900 kB of woff2 for a static-hosted demo.

## Physics

The model is documented in [docs/PHYSICS.md](docs/PHYSICS.md): frames, forces, atmosphere,
propulsion, guidance law derivation, mission sequencing, launch geometry, the orbit
propagator and the flight recorder, with the assumptions and limitations. A student-facing
walkthrough of a mission — what each phase means, how to read the telemetry, and a glossary
pointer — is in [docs/USER-GUIDE.md](docs/USER-GUIDE.md). [docs/README.md](docs/README.md) lists
every document in reading order, and [docs/IMPLEMENTATION-STATUS.md](docs/IMPLEMENTATION-STATUS.md)
says where the project stands.

### Vehicle data

Vehicle data come from public sources (manufacturer user guides, press kits, encyclopedic
summaries) and are rounded; treat every figure as approximate (about ±10 %). Structural
max-Q limits are estimates. For vehicles flown with a low-thrust orbital stage (Briz-M,
Fregat), the published LEO payload refers to the configuration without that stage.

A rated payload is a number **for a particular orbit from a particular site**, and the
simulator does not pretend otherwise: Soyuz-2.1a is rated 7,430 kg to 240 km × 51.6° from
Baikonur and 6,800 kg for the same orbit from Plesetsk, while the mission presets here are
420–600 km circular, which costs another 150–300 m/s. Where the reference orbit is known it
is recorded next to the rating in `RATING_ORBITS` (`src/data/vehicles.ts`) and the mission
setup panel prints it under the rated payload ("Rating measured to: LEO 240 km · 51.6° ·
Baikonur Cosmodrome"). Vulcan Centaur
is modelled in its **VC4** configuration — four GEM-63XL solids, 21,400 kg to the ISS orbit
and 11,600 kg to GTO; the 24,400–25,600 kg figures often quoted belong to the six-booster
VC6. Solid motors carry their thrust at ignition over the mean (P120C 1.29, SRB-A3 1.37,
GEM-63XL 1.41, …; `src/data/parts.ts` gives each one's source) on top of a mean thrust chosen so that grain mass over
mass flow reproduces the published burn time.

## WebMCP tools

When the page is opened in a browser (or an embedding surface) that exposes
`navigator.modelContext` or `document.modelContext` — [WebMCP](https://github.com/webmachinelearning/webmcp)'s
proposal for letting an on-page agent call back into the app it is looking at — Orbitlab
registers 18 tools — 13 in `src/mcp.ts` and five for the lessons in `src/lessons/mcp-tools.ts` —
so that agent can read the flight and fly a mission the same way a person at the keyboard would.
This is entirely optional: registration is best-effort, wrapped so a single failing tool or a
browser with no WebMCP support never breaks the app, and every tool that needs a mission returns
`{ ok: false }` rather than throwing when none is configured yet.

| Tool | Input | What it does |
| --- | --- | --- |
| `read_flight_state` | none | The current cursor time, live/replay mode and playback speed, and the frame on screen: altitude, speed, apsides, stage, flight phase, Δv remaining, the last and next event. |
| `list_missions` | none | Every vehicle (with its sites and rated payloads), launch site, satellite/payload and orbit preset `configure_mission` accepts. |
| `configure_mission` | all optional: `vehicleId`, `siteId`, `satelliteId`, `payloadMassKg`, `orbitId` or a custom orbit (`perigeeKm`, `apogeeKm`, `inclinationDeg`, `argPerigeeDeg`, `raanMode`/`raanDeg`/`ltanHours`, `suborbital`), `launchTimeIso`, `boosterRecovery`, `recoveryPlan`, `guidance`, `failureMode`/`failureTimeS`/`failureStageIndex`, `physicsModel`, `windScenario`/`windSeed` and the six-DOF settings `flex`, `control`, `navigation`, `controlFaults`, `explicitGuidance` | Set vehicle, site, payload, orbit, launch time and guidance overrides — validated the same way the setup panel validates them — and preview the mission paused on the pad. |
| `launch_mission` | the same fields as `configure_mission`, all optional | Configure (if arguments are given) and launch, exactly like the Launch button. |
| `control_playback` | `action` (`play`, `pause`, `warp`, `live`, `skip_next`, `skip_previous`); `warp`, the factor, with the `warp` action | The same controls as the playback bar, acting on the live flight while at the recording head and on the replay cursor while scrubbed behind it. In the launch viewer a warp set here is a speed picked there, as its own buttons are. Needs a mission. |
| `seek` | `timeS` | Move the cursor to a mission time, in seconds after liftoff. Needs a mission. |
| `set_camera` | `mode` (exterior, onboard, space, map) | Switch between the exterior, onboard, space and orbital-map views. |
| `get_events` | optional `sinceS`, `limit` | The recorded event log, optionally filtered to events at or after a given time and capped to a limit. |
| `export_csv` | none | The whole recorded flight — telemetry samples and events — as CSV text, in the same format the telemetry panel downloads. |
| `set_flight_control` | `mode` (`auto`, `manual`); optional `rollRateDegS`, `pitchRateDegS`, `yawRateDegS` (±5°/s, ISO 1151 body axes), `throttle` (0–1) | Automatic guidance, or manual body-rate commands and throttle flown through the actuators. Needs a live six-DOF flight (not a replay). |
| `run_attitude_test` | `axis` (roll, pitch, yaw), `kind` (step, doublet), `amplitudeDeg`, `holdS` | A step or doublet on the autopilot's attitude target, recorded against the linearised loop's prediction (read back in `read_flight_state.attitudeTest`). Needs a live six-DOF flight under the autopilot. |
| `inject_control_fault` | `kind` (an actuator, sensor or flight-computer failure) and its fields (`time`, `stage`, `engine`, `jet`, `units`, `axis`, `sign`, `magnitude`); optional `fdir` | Strikes the live flight with a control-system failure, now or at `time`, with or without the FDIR. Needs a live six-DOF flight. |
| `run_monte_carlo` | `action` (`start`, `status`, `stop`); with `start` optional `runs` (20–2000), `seed`, `compareLaws`, `dispersions`; with `status` optional `includeCsv` | Flies the mission in the setup panel many times in six-DOF with dispersed thrust, Isp, masses, density and wind, and reports the insertion accuracy per guidance law. It runs the Engineer level's Monte Carlo set. |
| `list_lessons` | none | The lessons with their number, track, mode, areas, whether they are written yet and the student's progress. |
| `start_lesson` | `id` (from `list_lessons`) | Opens a lesson for the student — its mission, its mode and its locked settings — without launching; returns the task and the criteria. |
| `get_lesson_result` | none | How the open lesson's flight is graded so far: each criterion's state and value, broken locks, awaited answers and hints shown (never an answer's expected value). Needs an open lesson; safe without one. |
| `get_assessment_result` | none | The latest finished placement test or post-test: the score and level in each area, the misconceptions, the advice per lesson and the lesson to start at. Safe when no test has been taken. |
| `check_results` | `results` (results files as JSON); optional `lessons` (the teacher's lesson files), `names` | The **Check results** page's re-check (T02): each flight record flown again with its journaled commands to the time it was graded, each design record's figures worked out again, and each record and criterion said to match, be borderline, differ or be impossible to re-fly, with the reason and whether each file's checksum holds. Nothing is sent anywhere. |

No tool checks or changes the level (Watch, Explore, Engineer) the page is on.
`set_flight_control`, `run_attitude_test` and `inject_control_fault` need a live six-DOF flight
and answer `{ ok: false }` with a reason without one. `run_monte_carlo` runs the set of the
Engineer level's Monte Carlo window, whichever level the page shows; leaving the Engineer level
closes the window and the set flies on. Of the five lesson tools, `get_lesson_result` needs an
open lesson and answers `{ active: false }` without one.

Every tool declares a JSON Schema for its input, MCP annotations (`readOnlyHint`,
`destructiveHint`, `idempotentHint`), and validates the way the setup panel does: an unknown
vehicle id, a site the chosen vehicle does not fly from, a guidance override outside the
panel's own range, or a malformed date raises a descriptive error rather than doing something
unexpected. A mission that is well-formed but *infeasible* — an over-capacity payload, an
unreachable inclination, and so on — is **not** rejected: `configure_mission` and
`launch_mission` apply and preview (or fly) it exactly as they would if a person set the same
numbers on the panel, and return `ok: true` with the verdict in the result's `feasibility`
field, so check `feasibility.level` before treating `ok: true` as "this mission will fly."
`createMcpTools` (the handlers) is pure and DOM-free, and is unit-tested against a minimal
fake of the app shell in `tests/mcp.test.ts`; `registerMcpTools` (the `document`/`navigator`
lookup) is the thin part that actually touches the browser.

## Project layout

```
src/physics/    atmosphere, orbital mechanics, integrator, vehicle model, guidance,
                mission planner, simulation loop, auto-tuner, flight recorder frames
src/data/       launch vehicles, sites, orbit presets, satellites
src/render/     Three.js scene (floating origin, Earth shaders), rocket, debris,
                trails, launch pad, cameras
src/replay/     flight recorder, replay player, frame-backed simulation view, explosions
src/ui/         setup panel, HUD, phase narration, telemetry charts, orbital map,
                onboard overlay, timeline/event bar, dialogs, app modes, landing
                page and launch viewer; src/ui/orbit/ the orbit playground
src/i18n/       English, Russian and Thai dictionaries
src/orbit/      the Orbit section's physics: Kepler and the bulge (O01), the playground's presets,
                rules and tour, maneuvers, Lambert and Edelbaum (O02), the propellant budget
                (O03), what satellites do (O04), the hand-off (S03); SGP4/SDP4 and the
                two-line element format for real satellites (R01); a satellite's eclipse,
                power, attitude, link, camera and propellant (D06); revisit, contact and the
                lowest altitude that lasts (D07)
src/data/thai-satellites.ts  Thailand's satellites, each fact with its source (O04)
src/provider/   offline and online data: the providers, datasets, snapshots (S04)
src/data/parts.ts  the parts catalogue the vehicles are assembled from (D01)
src/workspace/  learner profiles (R1.1): one stored record per learner, the tab's owner lock,
                the first learner's migration, reset, JSON backups and the audio archive;
                their window is in src/ui/profiles/
src/design/     the rocket builder's logic, no DOM: remix, assembly, warnings, budgets,
                optimal staging, sizing, test stand, wind tunnel, readiness review, ratings
                (D02–D05); the satellite model, its hand-offs to Orbit and Launch, and the
                requirements' inverses and trade table (D06, D07); the user's designs, kept
                locally and as files (S05)
src/ui/build/   the Build section's screens (Watch, Explore, Engineer; rockets and satellites)
src/lessons/    the lessons, their grading, the placement test, the scenario writer's logic,
                the re-check (T01, T02) and the lesson packs (T03)
public/lessons/ the placement test's vehicle photographs, the lesson packs and an example
                design lesson
src/mcp.ts      WebMCP tools
public/data/    bundled data snapshots, each dated
scripts/        snapshot refresh (npm run snapshots, npm run scatter)
tests/          vitest suites (unit tests and full missions to orbit)
tests/browser/  browser journeys on the production build (Playwright)
```

## Deployment

The `Deploy to GitHub Pages` workflow builds and publishes the site on every push to
`main`. Enable Pages in the repository settings with **GitHub Actions** as the source.
The Vite base path is relative, so the build also works from any sub-folder.
It also runs every day at 17:43 UTC (00:43 Bangkok) to publish fresh data snapshots; that
scheduled run runs the default suite in its three shards too (since #71), checks the fresh
snapshots, builds and runs every browser journey. A run whose commit is no longer the tip of
`main` (an old run re-run) stops before publishing; use **Run workflow** instead.

CI on pull requests, and runs started from the Actions tab, runs the typecheck, the default suite in three shards, the
build and the browser smoke set; a change to Markdown files only skips it, except
`docs/ROADMAP-PART2-3.md` and `docs/SIXDOF-VEHICLE-DATA.md`, which the tests and the app read.
The slow suites run in the `Heavy suites` workflow instead: `tests/heavy` every Sunday, one job per
file, and the six-DOF fleet matrix on the 1st of each month, or either on demand from **Run workflow**.

From the next release the launch soundtrack (`public/audio/soyuz-ms-27-nasa.mp3`) is no longer
part of what the service worker installs on the first visit: the public site's first-visit install
shrinks by about 3.5 MB, and the soundtrack is cached after it is first played. A build for an
intranet or a classroom with no internet can set `ORBITLAB_PRECACHE_AUDIO=1` to precache it with
the rest of the app, so it plays offline from the start.

## Privacy

What Orbitlab keeps on the device and where it connects, in Thai, English and Russian:
[public/privacy.html](public/privacy.html), served as `privacy.html` next to the app and linked from
the About tab. It is not precached (owner, 2026-10-16): it loads from the network like any page, and
the copy kept once seen opens it offline. In short: no accounts, cookies, analytics or
telemetry; every learner's name, work and scores stay in this browser (learner profiles have no
password, so anyone using the same browser can open them); online mode, off by default, contacts
only NOAA SWPC, CelesTrak and Google Fonts; problem reports go by GitHub or email, sent by the user;
data leaves the device only as a file the user exports or a link the user copies.
`tests/privacy-inventory.test.ts` fails when the code gains a storage key, store, cache, host or
sending API that the page does not name. The owner held back the page's legal sentences (PDPA
rights, age, host logs, Safari's 7-day rule) until the site is finished: they stay in the file,
hidden.

## Licence and credits

Copyright © 2026 Royin (ROYIN001). All rights reserved ([LICENSE](LICENSE)). The website may be used
free of charge to learn and to teach; copying, changing, republishing or selling the code, lessons,
worksheets, documentation or models needs written permission. Versions published earlier under
Apache-2.0 and CC BY 4.0 stay under those licences. Third-party data, pictures, audio and
software keep their own terms, all collected in [NOTICE.md](NOTICE.md). To cite Orbitlab, use
[CITATION.cff](CITATION.cff).

## Acknowledgements

Earth textures: NASA Blue Marble imagery, from NASA Visible Earth and the three.js examples; night
map by Solar System Scope (CC BY 4.0, colours changed). Details in [NOTICE.md](NOTICE.md). Atmosphere: US Standard Atmosphere 1976 and the exponential model tabulated in
Vallado, *Fundamentals of Astrodynamics and Applications*.
