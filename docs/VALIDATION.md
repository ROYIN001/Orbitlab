# Validation against flight data

[PHYSICS.md](PHYSICS.md) §6a compares each vehicle's timeline with a published callout the model
was **calibrated** against. This document is the validation: the simulator flies real missions
as they were flown (vehicle, pad, payload, orbit and booster recovery), and its trajectory is
compared with measurements from those flights, using tolerances fixed before the comparison.
Where the model and the flight disagree, the disagreement is recorded here with its most likely
cause. It is not tuned away.

The comparison was first made with nothing in `src/` changed (main @ 844ffca). It then led to two
data changes and one bug fix, all in §2. Falcon 9's first stage now flies its published masses
("Data change applied"), and a propellant-conservation bug found along the way is fixed (F10).
Falcon 9's six-DOF pitch programme was fitted to three flights' flight-path angles and checked on
two held-out flights ("Six-DOF pitch programme fitted"); it was retired on 2026-12-24 with the
guidance it was fitted on (§10, "The ascent planned on the whole burn"). Soyuz-2.1a's stored pitch programme has
one fitted scalar for a crew and one for a Progress, each to the flown height at core separation (§3, "Soyuz-2.1a: the programme
in its own frame, and the insertion's height"). The fitted, derived and constructed values of the Soyuz-2.1
vehicles, Saturn V AS-506 and Mercury-Redstone are in one register (§1, "Fitted and derived
values"), with what the designed ascent of Falcon 9 reads from flights; it lacks Falcon 9's 22 kPa throttle bucket on its own guidance and Sputnik's core load. The kicks of the other
vehicles are chosen by calculation, not fitted to a flight ([PHYSICS.md](PHYSICS.md) §5.2).
Later, Falcon Heavy took the same published first-stage masses and Falcon 9's max-Q bucket
(§4, F11), and Proton-M its published stage propellant loads and, with Angara-A5, its operator's
fairing jettison rule (§4, F14); Angara-A5 took the published masses of its stages, its
engine programme and a pitch-over set by its third stage's drop zone and, under heavy payloads, by dispersed flights (§4, F17). None of these was fitted.

[§10](#10-re-running) records the W-L comparisons, including the rows whose agreement changed.
The dated tables in §§2–4 describe the runs on which the earlier findings were based.

Status on 2026-10-01:

| vehicle | reference | state |
| --- | --- | --- |
| Falcon 9 Block 5 | Webcast telemetry of five flights, 2018–2019 | Compared in both flight models (§2); first-stage masses corrected |
| Falcon 9's ascent, as Launch designs it | The same data set, and [flightreplay](https://github.com/egnaro9/flight-replay)'s reading of the webcasts of 2023 to 2026: six sets kept closed until the method was frozen | The last, 18 Starlink flights, 1.9 % off in height and 1.2 % in speed; seven of its eight terms hold, and the second stage's cut-off is half a second early. Heavy payloads to low circles only ([S20-LV](development/plan/S20-LV.md) §22), 2026-12-30 |
| Soyuz-2.1a | Soyuz MS-25 as flown (RussianSpaceWeb, quoting Roskosmos); Arianespace's and Starsem's user's manuals; SoyCOM | Published engines and loads, commanded cut-offs, a stored pitch programme with one fitted scalar for a crew and one for a Progress; held-out checks judged in both flight models (§3), 2026-12-25 |
| Electron, Ariane 64 | Rocket Lab press kit, Arianespace launch kit (planned timelines) | Compared in both flight models (§3) |
| Atlas V 551, PSLV-XL, H3, H-IIA 202, Vega-C, Proton-M, Falcon Heavy, Angara-A5 | ULA, ISRO, JAXA, Arianespace, ILS (primary); Spaceflight Now, RussianSpaceWeb (secondary) | Compared in both flight models (§4) |
| Soyuz-2.1b | Starsem's launch kits of two flights for OneWeb (planned times and orbits); the third stage's drawn path on five from Kourou | Compared in both flight models (§4), 2026-12-29; 14 of 16 rows agree, the first orbit's perigee does not (F22) |
| Orbit playground (O01) | Published orbits: geostationary, GPS, Landsat WRS-2, Sentinel-2; closed forms | Kepler with J2 to the second order and the even zonals to degree 20 held to them (§5), 2026-12-22 |
| Maneuver planner (O02) | Vallado's and Curtis's worked examples; closed forms | Transfers and Lambert held to them (§5), 2026-09-26 |
| Continue in orbit (O03) | A recorded Soyuz flight's hand-off; the rocket equation | The playground's orbit is the flight's; the budget is Tsiolkovsky's (§5), 2026-09-26 |
| Applications (O04) | Closed forms; THEOS and THEOS-2 as published (eoPortal); the satellite catalogue (CelesTrak) | Pointing, coverage, delay, link budget, swath held to them (§5), 2026-09-26 |
| SGP4/SDP4 (R01) | The verification of AIAA 2006-6753 (SGP4-VER.TLE, tcppver.out); CelesTrak's documented element set | Every line of the reference output reproduced (§6), 2026-09-26 |
| Uncertainty of an element set (R04) | Flohrer et al. 2008 (Tables 1–2) at the epoch; the growth judged on precise orbits of 18 low satellites and on 648 pieces of debris | Within a factor of two of the real error in 80 of 100 low-orbit checks (the estimate before: 28); still an estimate, a little too narrow there; for debris a day after the epoch the object's own later sets cannot tell (§6), 2026-12-29 |
| Passes (R03, P2.5) | Skyfield 1.55 with JPL DE421: 249 events of three satellites over two places; Skyfield's refraction | Every event found; times within 0.34 s, angles within 0.005°; refraction within 0.07′ (§6), 2026-09-27 |
| Satellite catalogue (R02) | CelesTrak's six formats of one element set; published orbits of the ISS, Thaicom 8, THEOS-2, GPS | Every format read alike; the catalogue's satellites where they are published to be (§6), 2026-09-26 |
| Re-entry prediction (M03, P2.5) | The four Long March 5B core stages' re-entries (GCAT); ESA's ±20 % window (Klinkrad 2013); seven spheres' known C_D A/m; 66 rocket stages of 2023–2025 and NAPA-2 (GCAT); 100 re-entries of 1985–2004 (GCAT) with NORAD's element sets (J. McDowell's archive) | All four Long March 5B inside the window; B fitted to two sets within 30 % for all seven spheres; the 66 stages 33 inside from their first sets, the criterion fixed before missed (a finding), 32 of 61 after a screen written after the results; the agencies' way, B fitted to two sets a week apart: 81 % inside at 30 days and 85 % at 10 (met), 79 % at 5 days (missed, 80 % fixed); NAPA-2 +8 % by its size, −28 % with B from its first set's decay (§7), 2026-09-27 |
| Overflights (M02, P2.5) | R03's passes; published local times of Landsat 8 and 9 (USGS), Sentinel-2A/B/C (ESA), THEOS-2 (eoPortal); published swaths, fields of view and revisit periods (USGS, ESA, NASA; eoPortal for those added on 2026-09-28) | The same passes; every near-overhead overflight of Bangkok in 16 days at its satellite's published local time; swaths from fields of view within 2 %, but two of the four added on 2026-09-28 missed it (+4.4 %, +5.4 %: a finding); Landsat, Sentinel-2 and Sentinel-1 can image Bangkok within their published revisit periods (§7), 2026-09-27 and 2026-09-28 |
| Close approaches (M01, P2.5) | Constructed encounters with exact answers; Rice's integral; the Iridium 33–Cosmos 2251 conjunction data and probabilities as published (Shepperd, AMOS 2023); NASA CARA's test conjunctions as messages (Alfano 2009; Omitron) | Times and misses exact; all three published probabilities reproduced within a tenth of a decade; CARA's twelve within 0.12 % (§7), 2026-09-27 |
| Space weather in the lifetime (R05, P2.5) | NRLMSISE-00's own test cases and NRL's Fortran; ECSS-E-ST-10-04C's tables of it; seven spheres of published mass and size, 1999–2010, and their re-entries (GCAT) | The port within 2 × 10⁻⁶ of the test cases and 10⁻⁴ of the Fortran; ECSS's averages within 0.3 %; all seven spheres within 25 % of their days in orbit with the daily Sun (+1.5 to −23 %); a fixed moderate Sun is off by −72 to +98 % (§6), 2026-09-27 |
| The Earth's orientation (P2.5) | Vallado et al., AIAA 2006-6753, Appendix C: TEME to ITRF with UT1 − UTC and polar motion; the IERS's finals2000A | The paper's Earth-fixed position within 71 mm (262 m before) (§6), 2026-09-27 |
| The long-term propagator's Cowell core (W-O, PF-16) | Orekit 13.1.9: six reference orbits at levels A to E and G (two-body, J2, the field to degree and order 20, the Sun and the Moon, radiation pressure, drag in an exponential atmosphere) | Levels A to D inside PF-16's bounds, at worst 0.559 of one (6.7 mm); E and G within 0.010 to 0.275 of theirs; some rows printed, not asserted ([PHYSICS.md](PHYSICS.md) §9.3; [PF-16-trajectories.md](development/reports/PF-16-trajectories.md)), with W-O, 2026-11. Orekit checks the forces over one to three days, not lifetimes |
| The propagator's NRLMSISE-00 drag (PA-R) | The NRL Fortran (pymsis) and the C release at 400 points; Orekit 13.1.9 with this drag over a day on two orbits, and five lifetimes of 28 to 49 days | Density within 1.878·10⁻⁵ of the Fortran; the Cowell core within 4.7 mm and 1.1 cm of Orekit; the five Cowell lifetimes within 0.5 s ([PA-R-drag-reference.md](development/reports/PA-R-drag-reference.md)), 2026-12-02 |
| The mean-element lifetime method (PA-P) | The app's Cowell method on 62 lifetimes; Orekit's five held-out lifetimes; a fixed-axis J2 integration; the seven spheres, the Long March 5B stages, 66 stages and 100 re-entries again | No lifetime over 3 % from the Cowell method (the largest +2.68 %, a named limit); within 0.25 % of Orekit; agreement with real objects not improved: all seven spheres early by 0.9 to 25.6 %, CZ-5B Y2 outside its window by 17 minutes, 31 of 66 stages inside; a register of the limits that remain (§6a), 2026-12-04. The figures of the two rows on re-entry prediction and space weather above, and of §6, §7 and §9 where they give a mean-method lifetime, are from before PA-P; §6a has the new ones |
| Parts catalogue (D01) | The fleet's specs and 27 point-mass and 21 six-DOF flights, recorded before the catalogue; main's literal fleet after F11 | The 21 vehicles emitted value for value and key for key; every flight bit for bit; sources missing for some of the engines, stage bodies, strap-on bodies and fairings, stated (§8), 2026-09-28 |
| The builder's figures (D02–D05) | The model's own Δv walk; the rocket equation worked by hand; published burn times; engine masses from makers, agencies, secondary sources and Wikipedia, some inferred | Exactly the walk's Δv from every state tried; the hand-worked stage figures within 1e-12; six published burn times within 10 %; a mass with its sources for every engine but the four with none published (§8), 2026-09-28 |
| Optimal staging (D05) | Closed forms; brute-force grids; NPTEL Lecture 20's worked examples (IIT Bombay); Saturn V and Falcon 9 by hand | All met; one bound widened after a result, for the slide's truncated β, and the page's Saturn V bounds set after a probe; two of the slide's figures found not to follow from its own; the real first stage takes more than the optimum on two vehicles and less on four (§8), 2026-09-28 |
| Remix, parts builder and warnings (D02, D03) | The catalogue vehicles; the published engine masses; the rocket equation; the flight's own liftoff, planner and acceleration decisions | Unchanged remixes and rebuilt vehicles equal the catalogue; `noLiftoff` agrees with 85 flights; no catalogue vehicle fails (§8), 2026-09-28 |
| Test stand, wind tunnel, readiness review (D04) | The engine data and 20 published burn times; the six-DOF tables, the point-mass drag and slender-body theory; the Launch panel's verdict | Met; the known sea-level Isp inconsistencies shown, not tuned; the verdict identical on 36 catalogue rows (§8), 2026-09-28 |
| Computed payload ratings (D03, D04) | Eight published ratings (Soyuz-2.1a, Falcon 9, Long March 2D, Vega-C, Ariane 64, Electron), ±25 % fixed before | Eight met since Vega-C carries the masses of its manual, seven before; its LEO, 24 % high (55 % before), stands on the bound and is a few kilograms over it in a finer search (§10); the method changed after its first GTO results (§8), 2026-12-24 |
| Six-DOF for a vehicle of one's own (D03) | The point-mass thrust; slender-body theory; the thick-walled tube; the 21 six-DOF fingerprints | Four fixes and two found in review, each with a test that failed first; the catalogue unchanged; still experimental (§8), 2026-09-28 |
| Sizing (D05) | The planner's own ascent cost; sanity bounds from launchers of the class; point-mass flights | The design Δv is the planner's exactly; the 1 t launcher plausible; but none of the sized launchers tried reaches orbit at its design Δv (a finding) (§8), 2026-09-28 |
| Satellite subsystems (D06) | SMAD's tables and worked examples as the TU Delft reader gives them; Rickman (TFAWS 2023); Starin & Eterno and Hull (NTRS, chapters of the New SMAD); MarCO (JPL DESCANSO 18), Palo et al. 2014, ITU-R P.525-5; ESA, NASA and eoPortal for Sentinel-2, Landsat 8 and THEOS-2; NASA TM-113111; IADC-02-01 Rev. 4 | All met but one, recorded (TM-113111's arcjet row, 0.11 kg under); five slips in Starin & Eterno, four in Palo and three in Valispace recorded; the propagator's Sun 0.45° from the orbit tools' (a finding); four bugs found in review fixed (§9), 2026-10-01 |
| The satellite model, and a designed satellite in Orbit and Launch (D06) | The cores themselves; the catalogue satellites' own flights; the design's orbit | Every figure the cores' own; copies of catalogue satellites fly their recordings exactly, point mass and six-DOF; NAPA-2 and THEOS-2 designs reach their orbits within 3.0 km and 0.001°, the node 2.6° off by the true and the mean Sun (a finding, closed by W-L: both aim at the true Sun); since S20 Phase 5 the designer starts from seven satellites that flew, one of every kind closing (§9), 2026-10-01 and 2026-12-29 |
| Requirements to an orbit and a satellite (D07) | D06 and O04; USGS's and ESA's repeat cycles; TU Delft's data-volume example | All met; D07's closed-form eclipse 0.12 % from D06's sampled one, and since S20 Phase 5 its array and battery by D06's own rule, within 0.13 %; a repeat cycle off a sun-synchronous plane found not to be whole days (fixed) (§9), 2026-10-01 |
| The instructor's re-check (T01, T02) | Node and Chromium on the same recorded inputs | W-L agrees on the six results for each dataset within the per-field tolerances, but exceeds the 2026-09-30 maxima for time and Δv. The classroom page is held. See §9 and §10. |
| Lesson packs (T03) | The owner's review, not yet done; the worked solutions flown and graded | 17 lessons in five packs, drafts; two tolerances set after a flight, said so (§9), 2026-10-01 |

## 1. Method

### What is compared

- **Event times**: max Q, first-stage cut-off (MECO), second-stage ignition (SES-1) and the
  second stage's first cut-off (SECO-1).
- **The state at those events**: altitude and speed.
- **The trace at fixed times**: altitude and speed at T+60, T+100 and T+140 s. This is the
  first-stage flight, before the missions' guidance targets begin to differ.

The speed on a SpaceX webcast is measured relative to the rotating Earth. At SECO-1 on CRS-16 it
reads 7 538 m/s at 207 km, where a circular orbit's inertial speed is 7 790 m/s. It is therefore
compared with the simulator's air-relative speed `vAir`, which in the calm atmosphere these runs
use is the same quantity.

### Tolerances

These were fixed in `tests/validation/reference-data.ts` (`TOLERANCE`) before any comparison was
flown:

| quantity | tolerance | why |
| --- | --- | --- |
| time | ±10 %, never tighter than ±3 s | The vehicle data are public figures good to about ±10 % (PHYSICS.md §10), and a burn time is a propellant mass divided by a mass flow. The events file rounds to 1 s, and the model's own event detection adds a step or two. |
| speed | ±10 % + 5 m/s | The same ±10 % in the data, plus the webcast's whole-km/h display and the frame-by-frame transcription. |
| altitude | ±15 % + 1 km | Altitude integrates vertical speed, so the same ±10 % in thrust-to-weight grows in it. The webcast shows whole kilometres. |

A row outside its tolerance is marked ✗ in the tables. A row more than three tolerances away is
marked ✗✗ ("gross"). That label shows severity only. It is not a second pass/fail limit.

### How the tests use this

`tests/validation/falcon9-webcast.test.ts` (point mass, part of `npm test`) and
`tests/heavy/validation-falcon9.test.ts` (six-DOF, `npm run test:heavy`) fly every reference
mission. Each test **lists by name** the rows that disagree, and fails if the list changes in
either direction. A row that starts to agree is as much news as one that stops. Changing the
list means updating this document with it. Every milestone also has to be reached: a missing
event is a failure, not a pass.

The code is in `tests/validation/`: `flight-harness.ts` flies a mission and samples its
telemetry, `reference-data.ts` holds the flight data with a source for every number, and
`compare.ts` turns the two into rows.

### Fitted and derived values

Every value a vehicle flies that is not a published figure used as given. *Fitted*: solved for
against a target, which then cannot be a check. *Construction*: an input chosen so that an event
lands on a published time. *Derived*: computed from published figures by stated arithmetic.
*Estimate*: no source. How a vehicle goes through this is in
[FLIGHT-PROFILE-METHOD.md](FLIGHT-PROFILE-METHOD.md).

| vehicle | value | role | targets or basis | result | date |
| --- | --- | --- | --- | --- | --- |
| Soyuz-2.1a, crewed | pitch programme: Starsem's departure from the vertical to T+118 s × 1.15; its core pitch as printed, never above the pitch at T+118 s | the scale fitted, the limit a chosen rule | 157 km at T+287.7 s (RussianSpaceWeb, MS-16 to MS-28) | 157.0 km six-DOF, 154.0 km point mass | 2026-12-25 |
| Soyuz-2.1a, cargo | the same × 1.218 | the same | 143 km at T+287.42 s (RussianSpaceWeb, Progress MS-19 to MS-34) | 143.1 km six-DOF, 138.7 km point mass | 2026-12-25 |
| Soyuz-2.1a with any other payload, 2.1b | pitch programme of the strap-ons alone: Starsem's departure × 1.06 × 1.028, 10 s early; 5° below the path from T+96 s | fitted / set by hand | 79 km at a crew's fairing, with the core's pitch of 2026-10-01 | about Starsem's own × 1.10; kept because it hands the plan the pitch it asks for (§3) | 2026-10-01 |
| Soyuz-2.1a | strap-on cut-off T+117.45 s | construction | the flown separation, 117.85 s, less Arianespace's 0.4 s delay | separation at 117.8–117.9 s | 2026-10-01 |
| Soyuz-2.1a, 2.1b | strap-on intermediate level 81 % from T+112.0 s | derived | Arianespace Fig. 3.2.1a: 3.981 → 3.367 g with the core unchanged | — | 2026-10-01 |
| Soyuz-2.1a, 2.1b | pad start, 2 s of full flow | derived (estimate) | Arianespace §A5 (about 20 s at intermediate levels); the acceleration drop at separation gives about 5.1 t per strap-on | 1.03–1.05 t left per strap-on, about 1 % in the core, 306.8 t at liftoff | 2026-10-01 |
| Soyuz-2.1a, cargo | core cut-off T+286.399 s; Blok I 0.24 s before it; separation 1.02 s after it; skirt 10.62 s after Blok I lights | input | the Progress MS-19 cyclogram (RussianSpaceWeb, from TsUP's table): 286.159 / 286.399 / 287.419 / 296.779 s | the events on those times | 2026-10-01 |
| Soyuz-2.1a, crewed | core cut-off T+286.68 s; skirt 9.68 s after Blok I lights | derived | the flown separation, 287.70 s (MS-21 to MS-29), and skirt, 296.12 s (MS-25), less the cargo cyclogram's 1.02 s and 0.24 s | the events on 286.44 / 286.68 / 287.70 / 296.12 s | 2026-10-01 |
| Soyuz-2.1b | core cut-off T+286.58 s; skirt 14.06 s after Blok I lights | derived | Arianespace's separation at 287.6 s and skirt at 300.4 s, less the 2.1a cyclogram's 1.02 s and 0.24 s; fits the manual's acceleration drop between 286.45 and 287.19 s | — | 2026-10-01 |
| Soyuz-2.1a, 2.1b | Blok I aft skirt, 430 kg | estimate | Starsem's 2 410 kg dry Blok I less Braeunig's 1 976 kg without it | — | 2026-10-01 |
| Soyuz-2.1a | fairing altitude floor 70 km | construction | below the 79 km and 91 km heights, so the published times (153.3 s crewed, 183.2 s cargo) decide | the fairing on its time in both models | 2026-10-01 |
| Soyuz-2.1a | the two payload sections' fairings, 3.0 m: 9.5 m (crewed, 11S517A3) and 10.4 m (cargo, 11S517A2) long; 1 645 and 1 100 kg | input / estimate | the 3.0 m: RKTs Progress for 11S517A2, taken for the crewed one too; the lengths, read off Arianespace's drawing (CSG User's Manual, Table A5-1), and the masses: estimates | — | 2026-10-01 |
| Soyuz-2.1a | escape tower 1 740 kg; upper fairing 1 180 kg | estimate | the escape model's head (PHYSICS.md §8.3); KTRV gives the ДУ САС 855М 1 930 kg | — | 2026-10-01 |
| Soyuz-2.1a | the four fairing motors, 135 kN for about 3 s, in pairs 0.32 s apart | input / estimate | KTRV: 56 kg, about 3 s, 2.4–4.5 tf each, flown at the middle; SoyCOM for the pairs | MS-10 92 km against 93 km | 2026-10-01 |
| Angara-A5 | propellant and dry mass of the URM-1 strap-ons and core and of the URM-2 | derived | the working load, the load spent before liftoff and the reserves of the 2023 environmental impact statement's mass tables (F17) | 23.8 t on three stages to 200 km at 63.1° against the published 24.5 | 2026-12-24 |
| Angara-A5 | the core to 30 % from T+44 to 51 s and back to 100 % from 5 to 11 s after the strap-ons part; the strap-ons and the core part 3 s after cut-off, the URM-2 lights 2 s later, the fairing goes 12 s after that | input | the plan of flight 2 (F17) | the three cut-offs within 1 % of the same plan's | 2026-12-25 |
| Angara-A5 | the RD-191's final thrust stage: 38 % reached in 8 s, held 3 s, then cut off | input / estimate | the strap-ons of flight 1 (*Novosti Kosmonavtiki* 02/2015); the core's by analogy, from bench firings (F17) | — | 2026-12-25 |
| Angara-A5 | the Briz-M's ring tank, dropped when empty: 14.6 of the 19.8 t of propellant, 1 000 kg | input | RussianSpaceWeb; GCAT's stage list (F17) | 5.1 t to the orbit published for 5.2 t (4.8 t with the tank kept; point mass) | 2026-12-25 |
| Angara-A5 | pitch-over 3.5°, 7° in six-DOF, at 0.18 to 0.41 °/s by payload | set by hand | up to 2 750 kg the URM-2's drop zone in the 2023 environmental impact statement; above that the fastest turn on which none of 100 dispersed flights is lost (F17) | flight 1's heights within 6 % and speeds within 3 %; not independent of the choice: 5.1 t to the orbit published for 5.2 t (5.0 t in six-DOF) | 2026-12-25 |
| Angara-A5 without an upper stage | pitch-over 3.5°, 7° in six-DOF, at 0.41 °/s | set by hand | F17's kick, and the fastest turn on which none of 100 dispersed flights is lost with its heavy payloads (F20) | 23.7 t (23.5 t in six-DOF) to 200 km from Plesetsk against 24.5 and 24 published; 24.55 t from Vostochny against 24.5 | 2026-12-28 |
| Proton-M | what its stages are let go with beyond their empty mass: 2 440, 760 and 317 kg | derived / estimate | half of what a Proton-K's first two fall with (the guide: "reduce residuals by 50 %"); the guide's load less its engines' flow in its burn times (F21) | with the thrusts, the mean miss of ten ratings 5 %, 8 before | 2026-12-29 |
| Proton-M | the RD-0210's thrust, 600 kN | derived | the guide's 2.4 MN for four; ILS's overviews have the stage away at T+327 s (F21) | 328.8 s; the maker's 582.1 kN gives 335.2 | 2026-12-29 |
| Proton-M | the Briz-M's auxiliary tank, dropped when empty: 14.6 of the 19.8 t of propellant, 1 000 kg | input | ILS's guide, §2.3.2 and p. A-4; GCAT for the mass (F21) | — | 2026-12-29 |
| Proton-M | pitch-over 14° in 18 s | set by hand | flights with the masses, engines and wind of a Monte Carlo run: at 18° two of 20 fell back with 7.65 t to 500 km (F21) | 98 km at T+200 s against the 118 of the guide's typical climb | 2026-12-29 |
| Soyuz-2.1b | Blok I: 22 760 kg burnt, 3 490 kg besides, 735 of them propellant left aboard | derived / fitted | the first: the engine's flow over the manual's burn. The second: the third stage's hand-over on VS05, VS06, VS16 and VS18, which cannot be a check now (F22) | −76 to +100 m/s, 1 on average | 2026-12-29 |
| Soyuz-2.1b | the Fregat's 2 500 kg for an orbit up to 2 000 km | fitted | the third stage's hand-over on ST27, ST29 and VS19 (Metop-C), which cannot be a check now; the 2 000 km a chosen rule (F22) | 2.2, 2.7 and 2.5 t | 2026-12-29 |
| Saturn V (AS-506) | S-IC tilt programme | input | FER Fig. 11-1 digitised (±0.5°); its frame turned to the local horizon with D5-15560-6's range angle (derived; the same table's flight-path angles are a check, a weak overlap: the angle is at most 1.7° by T+204 s) | OECO 65.8 km / 2,770 m/s against 66.1 / 2,764; SECO −0.9 s | 2026-10-01 |
| Saturn V (AS-506) | F-1 flow 2,654.8 kg/s (6,886.2 / 7,914.6 kN) | derived | FER Table 5-2 over Table 2-2's engine-seconds, less the GOX kept (Table 20-9); Fig. 5-3 and Table 20-9's mainstage use (0.04 % apart) are checks | liftoff thrust 34.4 MN against 34.35 | 2026-10-01 |
| Saturn V (AS-506) | S-IC load 2,102,829 kg, dry 164,995 kg | derived | FER Table 5-2, Table 20-9; the 27.9 t the model burns on the pad from its T−2.5 s start (measured: it moves if the fleet's start rule does) | liftoff 2,898.9 t against 2,899.0; the LOX out at T+161.40 s against 161.63 is by construction, not a result | 2026-10-01 |
| Saturn V (AS-506) | S-II load 439,005 kg, start T+165.72 s | input / derived | FER Table 6-2; the build-up's 593 kg at full flow (Table 20-9, Table 2-2). Its dry mass, 49,179 kg, keeps Table 20-9's gross: the two readings of the S-II (Table 6-2's flowmeter, Table 20-9's mass summary, 2.9 t apart) are a sensitivity (S-IVB cut-off +7 s) | the S-II's cut-off time is by construction too (one flowmeter record) | 2026-10-01 |
| Saturn V (AS-506) | S-IVB: 1,795 kg of the 107,095 kg load carried as dry mass | estimate | "the two burns use 105.3 t" | the TLI leftover is not yet judged against Table 20-9's 2,559 kg | 2026-09 |
| Ariane 5G | pitch-over 21.5° in 18 s; the boosters' release 8.5 s after they burn out | fitted | the boosters of Ariane 503 leave 62 km up at H0+143 s (ESA N° 40-1998), neither of which can be a check now | 60.3 km point mass, 63.6 km six-DOF; flight 501's height and speed at H0+37 s, the check, within 5 and 2 % (PHYSICS.md §13.15) | 2026-12-31 |
| Ariane 5G | the boosters' thrust history, 25 points | input | read off a graph on the MECASPA site, whose own source it does not name; flown about the published mean | its area within 0.5 % of the published 641.8 MN·s, its highest 6,716 kN for 6,709 (ESA Bulletin 104); the load factor of the User's Manual's ascent within 4 % from H0+10 to 120 s, 4.48 g at the most for 4.37 | 2026-12-31 |
| Ariane 5G | boosters' thrust at sea level, 4,273 kN of a mean of 4,984 | derived | the air on flight 501's nozzle exit, 2.99 m across (ESA Bulletin 104) | lift-off thrust 11.4 MN, 92 % of it theirs (ESA: 92 %); 5.26 MN a booster for ESA's round 5.4 | 2026-12-31 |
| Ariane 5G | its computer steers without the shared limits on rate and acceleration while the boosters burn | estimate | inferred from the inquiry board's nozzles at their "extreme position" (PHYSICS.md §13.15); the control law is not published | the accident: break-up at T+30.8 s, 3.65 km up, for about T+31.5 s and 3.7 to 4 km | 2026-12-31 |
| Ariane 5G | it breaks up at 550 kPa·°, not at the 300 of every other vehicle | derived | "more than 20 degrees" (the inquiry board), in the model's air at that point: the least it held | no other flight tests it | 2026-12-31 |
| Ariane 5G | the EPS relights | approximation | the first one burned once; the sequencer breaks a burn so long into passes (PHYSICS.md §13.15) | 6 t to a transfer orbit, the published rating | 2026-12-31 |
| Mercury-Redstone | pitch floor, 3° kick falling 0.34 °/s | fitted | both models cut off on the flown arc (PHYSICS.md, C01) | — | 2026-09 |
| Falcon 9, designed ascent | the throttle (74 to 75 % through the speed of sound, 93.5 %, 95.5 % from T+110 s; the second stage's 91 % from T+489 s and 87 % from T+513 s with a heavy payload), 3.8 g at most, 7.6 % of the load left for a drone ship, the nose 4° above the airflow, 37.7 km at T+117 s (43.4 back to land), the first cut-off at 160 or 135 km | fitted | speed and height of 13 to 44 open webcasts, by the figure ([S20-LV](development/plan/S20-LV.md) §18, §20, §21) | 1.2 and 1.9 % on 18 flights kept closed | 2026-12-30 |
| Falcon 9, designed ascent with a GPS satellite, Crew Dragon or a rideshare | a bucket, a path, an acceleration limit and a share left of their own; two burns for a rideshare | fitted | 10 open webcasts ([S20-LV](development/plan/S20-LV.md) §23) | speed and height 2.9 and 2.4 % on GPS III SV08, Axiom 4 and Crew-11, height 2.5 % on Transporter 13 and 15, all kept closed | 2026-12-31 |
| Falcon 9, designed ascent | Starlink's fairing 21 s after the second stage lights | input | SpaceX's press kits (S20-LV §18) | — | 2026-12-28 |
| crewed Soyuz | 3.57 s from a strap-on's strike to the loss of the vehicle, the core's thrust gone at the strike | input | Roscosmos's MS-10 timeline: strap-ons separated at 118 s, abort at 121.57 s; the core's tail section torn off (`COLLISION_TO_LOSS`) | abort at T+121.4 s | 2026-10-01 |

Retired 2026-10-01: Soyuz-2.1a's 87 000 kg core load, held to the published clock, and its
kick-and-turn programmes (3° / 0.3 °/s for the point mass; 6° with a T+140 s hand-over in
six-DOF, audit PHY-01); Saturn V AS-506's S-IC and S-II loads (2,053,900 and 442,530 kg, held to
the clock over an F-1 flow 2.5 % low) and its fitted kick (3° at 0.5 °/s, set so that the S-IC
handed over at the flown state). The kick programmes remain what an operator who edits the
pitch-over flies in place of the stored programme.

Retired 2026-12-24: Falcon 9's six-DOF kick of 3.5°, fitted on 2026-09-26 to three flights'
flight-path angles and checked on two held out (§2, "Six-DOF pitch programme fitted"). Both models fly
3° at 0.60 °/s, chosen for a nose that does not swing, for the flights that lose an engine and for the booster's way home (PHYSICS.md §5.2).

## 2. Falcon 9 Block 5

### Source

**Webcast telemetry transcribed from SpaceX's launch webcasts**, in
[github.com/shahar603/Telemetry-Data](https://github.com/shahar603/Telemetry-Data), read at commit
`b245d3b81aa36b7941ec10f3f4b508999d106a6d` (24 January 2020). For each flight the data set gives
the webcast's time, speed and altitude at 30 frames per second (`stage1 raw.json` /
`stage2 raw.json`) and an events file rounded to the second (`events.json`: `maxq`, `meco`,
`ses1`). Every Block 5 flight in the data set whose README gives a payload mass was used:

| flight | date | pad | payload (source) | orbit | booster |
| --- | --- | --- | --- | --- | --- |
| SpaceX CRS-16 | 2018-12-05 | SLC-40 | 2 573 kg cargo (data set README) + 4 200 kg Dragon dry mass ([Wikipedia](https://en.wikipedia.org/wiki/SpaceX_CRS-16)); Dragon's propellant is unpublished and left out | ISS, 51.6° | RTLS (LZ-1) |
| SSO-A | 2018-12-03 | SLC-4E | 4 000 kg (README) | ~575 km sun-synchronous ([Spaceflight](https://www.spaceflightservices.com/sso-a/)) | drone ship |
| Iridium NEXT 8 | 2019-01-11 | SLC-4E | 9 600 kg (README) | 625 km, 86° ([Spaceflight Now](https://spaceflightnow.com/2019/01/11/spacex-begins-2019-with-eighth-and-final-for-upgraded-iridium-network/)) | drone ship |
| Bangabandhu-1 | 2018-05-11 | LC-39A | 3 750 kg (README) | GTO, 300 × 35 706 km, 19.3° ([Spaceflight Now](https://spaceflightnow.com/2018/05/11/falcon-9-launch-timeline-with-bangabandhu-1/)) | drone ship |
| GPS III SV01 | 2018-12-23 | SLC-40 | 4 400 kg (README) | MEO | expended |

What the simulator flies in place of what was flown:

- **Payload**: modelled as a point mass in a catalogue shape. The first stage burns about 1 % of
  its lift-off mass per second, so a tonne of uncertainty in the payload moves nothing in the
  first-stage comparison.
- **Orbit plane**: free (no launch window). Only the inclination sets the ascent azimuth.
- **Bangabandhu-1**: flown to the model's standard GTO at the site's inclination. The real
  19.3° transfer orbit needs a plane change on the second burn, which does not affect the first
  stage.
- **SSO-A**: flew a single burn straight to 575 km. The model parks at 200 km first, so there is
  no SECO-1 row for it.
- **First-stage thrust**: since 2026-12-25 held to the profile SpaceX gave for 2018, 0.93 of full thrust from T+103 s on
  (§10, "The first stage's thrust in 2018"). That profile ends at T+140 s and is held level beyond it by assumption. The vehicle
  the app flies keeps its full thrust, and is compared at it as well. The tables below are older and were flown at full thrust.
- **SECO-1** is derived, not read from the events file: it is the first sample at which the
  webcast speed reaches (to within 1 m/s) its maximum before T+700 s. The CRS-16 and
  Iridium NEXT 8 traces then stay flat for 3 s and 7 s. Bangabandhu-1 and GPS III SV01 have a
  gap in the trace 2 s after it. Take the time as good to about ±3 s.

### Results

*Measured before the data change below (main @ 844ffca, first stage 395.7 t / 25.6 t); the
tables with the published masses are under "Data change applied".*

The flight value is followed by point mass and six-DOF, with the error relative to the flight in
brackets.

**SpaceX CRS-16** (RTLS)

| milestone | unit | flight | point mass | six-DOF | tolerance |
| --- | --- | ---: | ---: | ---: | ---: |
| max Q (callout) | s | 54.0 | 50.3 (−7 %) | 49.9 (−8 %) | ±5.4 |
| T+60 altitude | km | 8.8 | 9.9 (+12 %) | 10.0 (+14 %) | ±2.3 |
| T+60 speed | m/s | 318 | 325 (+2 %) | 326 (+3 %) | ±37 |
| T+100 altitude | km | 27.1 | 31.9 (+18 %) | 32.3 (+19 %) ✗ | ±5.1 |
| T+100 speed | m/s | 723 | 878 (+21 %) ✗ | 880 (+22 %) ✗ | ±77 |
| T+140 altitude | km | 61.4 | 65.2 (+6 %) | 76.1 (+24 %) ✗ | ±10.2 |
| T+140 speed | m/s | 1516 | 1459 (−4 %) | 1480 (−2 %) | ±157 |
| MECO | s | 145.0 | 128.5 (−11 %) ✗ | 128.4 (−11 %) ✗ | ±14.5 |
| MECO altitude | km | 66.9 | 56.2 (−16 %) | 62.2 (−7 %) | ±11.0 |
| MECO speed | m/s | 1624 | 1475 (−9 %) | 1556 (−4 %) | ±167 |
| SES-1 | s | 156.0 | 135.5 (−13 %) ✗ | 135.4 (−13 %) ✗ | ±15.6 |
| SECO-1 | s | 535.6 | 499.1 (−7 %) | 497.4 (−7 %) | ±53.6 |
| SECO-1 altitude | km | 207.0 | 200.0 (−3 %) | 200.0 (−3 %) | ±32.0 |
| SECO-1 speed | m/s | 7538 | 7463 (−1 %) | 7459 (−1 %) | ±759 |

**SSO-A** (drone ship)

| milestone | unit | flight | point mass | six-DOF | tolerance |
| --- | --- | ---: | ---: | ---: | ---: |
| max Q (callout) | s | 58.0 | 50.5 (−13 %) ✗ | 50.3 (−13 %) ✗ | ±5.8 |
| T+60 altitude | km | 9.3 | 10.1 (+9 %) | 10.2 (+10 %) | ±2.4 |
| T+60 speed | m/s | 355 | 330 (−7 %) | 331 (−7 %) | ±41 |
| T+100 altitude | km | 29.8 | 31.9 (+7 %) | 32.1 (+8 %) | ±5.5 |
| T+100 speed | m/s | 778 | 902 (+16 %) ✗ | 905 (+16 %) ✗ | ±83 |
| T+140 altitude | km | 70.1 | 63.9 (−9 %) | 72.4 (+3 %) | ±11.5 |
| T+140 speed | m/s | 1591 | 1702 (+7 %) | 1732 (+9 %) | ±164 |
| MECO | s | 143.0 | 133.0 (−7 %) | 133.0 (−7 %) | ±14.3 |
| MECO altitude | km | 74.2 | 58.7 (−21 %) ✗ | 64.8 (−13 %) | ±12.1 |
| MECO speed | m/s | 1642 | 1718 (+5 %) | 1764 (+7 %) | ±169 |
| SES-1 | s | 154.0 | 140.0 (−9 %) | 140.0 (−9 %) | ±15.4 |

**Iridium NEXT 8** (drone ship)

| milestone | unit | flight | point mass | six-DOF | tolerance |
| --- | --- | ---: | ---: | ---: | ---: |
| max Q (callout) | s | 61.0 | 50.4 (−17 %) ✗ | 50.3 (−18 %) ✗ | ±6.1 |
| T+60 altitude | km | 9.0 | 9.9 (+10 %) | 10.0 (+11 %) | ±2.4 |
| T+60 speed | m/s | 343 | 325 (−5 %) | 326 (−5 %) | ±39 |
| T+100 altitude | km | 27.5 | 31.2 (+13 %) | 31.4 (+14 %) | ±5.1 |
| T+100 speed | m/s | 773 | 884 (+14 %) ✗ | 886 (+15 %) ✗ | ±82 |
| T+140 altitude | km | 58.7 | 62.5 (+6 %) | 70.4 (+20 %) ✗ | ±9.8 |
| T+140 speed | m/s | 1621 | 1658 (+2 %) | 1692 (+4 %) | ±167 |
| MECO | s | 150.0 | 132.8 (−11 %) ✗ | 132.8 (−11 %) ✗ | ±15.0 |
| MECO altitude | km | 68.5 | 57.2 (−16 %) | 62.7 (−8 %) | ±11.3 |
| MECO speed | m/s | 1896 | 1676 (−12 %) ✗ | 1725 (−9 %) | ±195 |
| SECO-1 | s | 531.2 | 518.5 (−2 %) | 513.1 (−3 %) | ±53.1 |
| SECO-1 altitude | km | 183.0 | 200.2 (+9 %) | 200.0 (+9 %) | ±28.4 |
| SECO-1 speed | m/s | 7911 | 7851 (−1 %) | 7867 (−1 %) | ±796 |

**Bangabandhu-1** (drone ship)

| milestone | unit | flight | point mass | six-DOF | tolerance |
| --- | --- | ---: | ---: | ---: | ---: |
| max Q (callout) | s | 74.0 | 50.5 (−32 %) ✗✗ | 50.1 (−32 %) ✗✗ | ±7.4 |
| T+60 altitude | km | 8.9 | 10.0 (+12 %) | 10.1 (+13 %) | ±2.3 |
| T+60 speed | m/s | 337 | 328 (−3 %) | 329 (−2 %) | ±39 |
| T+100 altitude | km | 25.5 | 32.2 (+26 %) ✗ | 32.5 (+27 %) ✗ | ±4.8 |
| T+100 speed | m/s | 874 | 890 (+2 %) | 892 (+2 %) | ±92 |
| T+140 altitude | km | 53.5 | 65.8 (+23 %) ✗ | 76.3 (+43 %) ✗ | ±9.0 |
| T+140 speed | m/s | 1901 | 1632 (−14 %) ✗ | 1659 (−13 %) ✗ | ±195 |
| MECO | s | 152.0 | 133.1 (−12 %) ✗ | 133.0 (−12 %) ✗ | ±15.2 |
| MECO altitude | km | 64.5 | 60.4 (−6 %) | 67.9 (+5 %) | ±10.7 |
| MECO speed | m/s | 2259 | 1651 (−27 %) ✗ | 1698 (−25 %) ✗ | ±231 |
| SES-1 | s | 163.0 | 140.1 (−14 %) ✗ | 140.0 (−14 %) ✗ | ±16.3 |
| SECO-1 | s | 501.8 | 501.5 (0 %) | 494.6 (−1 %) | ±50.2 |
| SECO-1 altitude | km | 164.0 | 252.1 (+54 %) ✗✗ | 250.0 (+52 %) ✗✗ | ±25.6 |
| SECO-1 speed | m/s | 7490 | 7743 (+3 %) | 7756 (+4 %) | ±754 |

**GPS III SV01** (expended)

| milestone | unit | flight | point mass | six-DOF | tolerance |
| --- | --- | ---: | ---: | ---: | ---: |
| max Q (callout) | s | 63.0 | 50.2 (−20 %) ✗ | 49.9 (−21 %) ✗ | ±6.3 |
| T+60 altitude | km | 9.0 | 10.0 (+11 %) | 10.1 (+12 %) | ±2.4 |
| T+60 speed | m/s | 359 | 328 (−9 %) | 328 (−9 %) | ±41 |
| T+100 altitude | km | 27.1 | 32.2 (+19 %) ✗ | 32.6 (+20 %) ✗ | ±5.1 |
| T+100 speed | m/s | 836 | 886 (+6 %) | 888 (+6 %) | ±89 |
| T+140 altitude | km | 56.3 | 66.2 (+18 %) ✗ | 77.2 (+37 %) ✗ | ±9.4 |
| T+140 speed | m/s | 1763 | 1897 (+8 %) | 1858 (+5 %) | ±181 |
| MECO | s | 168.0 | 152.4 (−9 %) | 152.3 (−9 %) | ±16.8 |
| MECO altitude | km | 82.8 | 75.9 (−8 %) | 91.4 (+10 %) | ±13.4 |
| MECO speed | m/s | 2653 | 2395 (−10 %) | 2256 (−15 %) ✗ | ±270 |
| SES-1 | s | 179.0 | 159.4 (−11 %) ✗ | 159.3 (−11 %) ✗ | ±17.9 |
| SECO-1 | s | 500.8 | 498.6 (0 %) | 499.5 (0 %) | ±50.1 |
| SECO-1 altitude | km | 168.0 | 200.0 (+19 %) ✗ | 200.0 (+19 %) ✗ | ±26.2 |
| SECO-1 speed | m/s | 7852 | 7954 (+1 %) | 7934 (+1 %) | ±790 |

In total the point-mass model agrees on 43 of 66 rows and the six-DOF model on 41.

### What agrees

- **The first minute.** At T+60 s all ten speed and altitude rows agree, in both models, on
  every flight. Lift-off thrust-to-weight, drag through the transonic region and the early pitch
  program together produce the right state.
- **Orbit insertion.** The speed at SECO-1 is within 1–4 % on all four flights that have one,
  and the time of SECO-1 is within 0–7 %. The second stage and the parking-orbit energy match
  the flights.
- **The recovery reserve.** The real booster flown back to the pad (CRS-16) cuts off
  145/168 = 0.863 of the way through the expended burn (GPS III SV01). The model's ratio is
  128.5/152.4 = 0.843. A separate test checks this ratio (`keeps the first-stage recovery
  reserve in proportion`) to within ±0.03, which is the scatter of the three drone-ship flights'
  own ratios (143, 150 and 152 s over 168 s: 0.85–0.90) about their mean. This check was
  written after the probe flights had been seen. Its band comes from the flight data, not from
  the model.

### Findings: where it disagrees, and why

**F1. The first-stage burn is about 10 % short, on every flight and in both models.** MECO comes
7–12 % early (expended: 152.4 s against 168 s), and SES-1 comes 9–14 % early with it. The model
fixes MECO at the propellant load divided by the mass flow. With nine Merlin 1D engines at 845 kN
and a specific impulse of 282 s, 395.7 t burns at about 2.7 t/s, which takes about 146 s at full
throttle and about 152 s with the throttle bucket. The real 168 s needs either about 10 % more
propellant or about 10 % less mass flow, or a deeper and longer throttle-down than the model's.
The events file puts the real throttle-down window at 18–35 s long, between T+43 and T+78 s.
This is inside the ±10 % the data are quoted to (PHYSICS.md §10), but it is **systematic**:
all five flights agree on the sign and on the size. It is a vehicle-data finding
(`falcon9`'s first stage, now the body `s1` and the engine part `merlin1d` in `src/data/parts.ts`), not an error in the equations.
The published first-stage masses have since been applied ("Data change applied" below), which
narrows this gap by about a third (the expended burn is 157.9 s against 168 s) but does not
close it.

**F2. Speed at T+100 s is 14–22 % high on three flights, and 2–6 % high on the other two.** The
same cause as F1 seen earlier in the flight: a higher mass flow is a higher thrust-to-weight once
the throttle bucket ends. The bucket starts at 22 kPa (`maxQThrottle`), so full thrust returns
earlier in the model than in the flights. By T+140 s the lead has closed or reversed, because the
real vehicle is still at full thrust while the model is near its cut-off.

**F3. Max Q is 50 s in the model against 54–74 s on the flights.** This is already disclosed in
PHYSICS.md §6a. That section measured it and explains why raising the bucket's `qStart` does not
fix it. The spread in the flights (54–74 s) is wider than the model's error on the earliest of
them. The webcast's "Max Q" is a callout, not a measurement of the peak, and it tracks each
flight's own throttle profile.

**F4. MECO speed on the drone-ship flights varies from 1 642 to 2 259 m/s in reality. In the
model it stays between 1 651 and 1 764 m/s.** SpaceX sizes the landing reserve for each mission
from the payload and the landing distance. The model keeps a fixed 12 % of first-stage propellant
for a drone ship (`recoveryReserve`) and 15 % to return to the pad (`returnReserve`); since 2026-12-28 an ascent the app designs keeps 7.6 % for a drone ship, as 33 flights of
2025 and 2026 did (S20-LV §18). The
lightest reserve in the set, Bangabandhu-1's to GTO, is where the model is furthest off
(−27 %). This is a model assumption (a fixed reserve), stated in PHYSICS.md §8.1.

**F5 (root cause found and fixed for six-DOF below, "Six-DOF pitch programme fitted"). The six-DOF model climbs higher between T+100 and T+140 s than the point-mass model and the
flights.** At T+140 s it is 70–77 km against 53–70 km in the flights and 62–66 km in the
point-mass model. Its MECO altitude is correspondingly higher. The six-DOF first stage flies an
attitude loop with a real angle of attack and aerodynamic moments, and it comes out of the high-q
region steeper. At T+60 s the two models agree with each other to 0.2 km, so the difference
opens after max Q.

**F6. SECO-1 altitude: the model parks at 200 km (250 km for GTO). The flights parked at
164–207 km.** This comes from the model's guidance, which uses a fixed parking altitude
(PHYSICS.md §6). It says nothing about the physics. The speed and the time of SECO-1 agree.
Since 2026-12-25 Falcon 9 goes through 165 km (160 since 2026-12-28) on the way to an orbit with both ends high (§10), and GPS III SV01's height agrees; its geostationary
transfer is still entered directly at 250 km.

**Summary.** The comparison found no disagreement that points to wrong equations of motion,
gravity, atmosphere or staging logic. The model reaches the right state at T+60 s and the right
orbital energy at SECO-1, at the right time. The disagreements in between trace back to three
things: one systematic vehicle-data offset (F1, and F2 as its consequence), one model assumption
(F4), and the guidance's fixed choices (F3, F6). F5 is a difference between the two flight
models.

### Data change applied

F1 had a sourced fix. Wikipedia's "Falcon 9 Block 5" specification table (`action=raw`, read
2026-09-25) cites *Espace & Exploration* no. 39 (May 2017, "Fiche technique: Falcon-9") for the
first stage's tank capacities and empty mass:

| first stage | before (main @ 844ffca) | now (`src/data/parts.ts`, body `s1`) |
| --- | --- | --- |
| propellant | 395 700 kg | 287 400 kg LOX + 123 500 kg RP-1 = 410 900 kg |
| empty mass | 25 600 kg | 22 200 kg |

Falcon Heavy's cores took the same figures later (§4, F11). The second stage keeps its own. Its published
4 000 kg empty and 107 500 kg of propellant are within 7 % and 0.5 % of the model's
4 300 / 108 000 kg. It was not part of F1, so it was left alone. (Since 2026-12-23 it carried the
published 4 000 / 107 500 kg. Since 2026-12-29 both stages carry the FAA's propellant, 409 583 and
105 664 kg: [S20-LV](development/plan/S20-LV.md) §20.)

The values were flown in memory first and then applied. A throttle bucket at 28 kPa and 70 % was
tried at the same time and made the comparison worse (42 of 66 rows in point mass), so it was not
applied. PHYSICS.md §6a has the re-measured bucket table.

**Rows in tolerance, before → after:**

| flight | rows | point mass | six-DOF |
| --- | ---: | ---: | ---: |
| CRS-16 | 14 | 11 → 12 | 9 → 11 |
| Iridium NEXT 8 | 13 | 9 → 12 | 9 → 11 |
| GPS III SV01 | 14 | 9 → 11 | 8 → 11 |
| SSO-A (held out) | 11 | 8 → 6 | 9 → 7 |
| Bangabandhu-1 (held out) | 14 | 6 → 8 | 6 → 8 |
| **total** | 66 | **43 → 49** | **41 → 48** |

**Hold-out.** Before any change, anything that had to be fitted was to be fitted on CRS-16,
Iridium NEXT 8 and GPS III SV01 and judged on SSO-A and Bangabandhu-1. Nothing was fitted in the
end: both numbers are published values, not chosen from these flights. The split is still
reported. The three "fit" flights gained 13 rows between the two models. The two held-out
flights gained none overall: Bangabandhu-1 gained 2 and SSO-A lost 2, because with the longer
burn SSO-A's MECO speed is now above the flight's (the fixed 12 % drone-ship reserve, F4, is too
large for that mission).

### The drone-ship reserve sized for the mission

C01 (roadmap, part 3) replaced the fixed 12 % drone-ship reserve of a lone first stage (F4) with
`droneShipReserve`: the propellant its return needs for the mission's payload, never above the
vehicle's own (PHYSICS.md §13.5). The three drone-ship flights here fly with it. Re-measured on
the merge of that work with main, in point mass:

| flight | rows | point mass, before → after |
| --- | ---: | ---: |
| SSO-A (held out) | 11 | 6 → 7: the MECO altitude now agrees |
| Iridium NEXT 8 | 13 | 12 → 11: the speed at T+140 s, 1 866 m/s against 1 621 ± 167, now just outside |
| Bangabandhu-1 (held out) | 14 | 8 → 9: the second stage's start now agrees |
| **total of the 66** | | **49 → 49** (CRS-16 and GPS III SV01 fly no drone ship) |

The smaller reserve burns the first stage longer, which is what SSO-A needed (above) and what
Iridium NEXT 8's T+140 s speed did not. Nothing was fitted.

The six-DOF comparison (`tests/heavy/validation-falcon9.test.ts`, outside `npm test`) was not
re-measured with that work and was found failing on the first `npm run test:heavy` after it, on
2026-10-01. In six-DOF only Bangabandhu-1 moved: 9 → 11 of its 14 rows, the MECO speed (2 042 m/s
against 2 259 ± 231) and the second stage's start (150.2 s against 163.0 ± 16.3) now agreeing. Its
maximum dynamic pressure time, T+140 s altitude and SECO altitude still disagree. The other four
flights' six-DOF rows are unchanged.

**What is left of F1 and F2.** MECO is now 4–10 % early (it was 7–12 %). The expended flight's
first-stage burn is 157.9 s against 168 s. The speed at T+100 s is within 1–16 % (it was 2–22 %).
The first minute moved the other way: the heavier stack is 1–11 % slow at T+60 s, where it was
within 9 %, and GPS III SV01's T+60 s speed is now just outside its tolerance in point mass.
Less acceleration early and a cut-off that still comes early together point at the throttle
profile, not the loaded mass. The real Merlins throttle deeper and longer through max Q (18–35 s
between T+43 and T+78 s in the events files) and then run longer. There is no public source for
that profile, so it stays a disclosed difference.

Results with the published masses (the tables in "Results" above are the earlier ones):

**SpaceX CRS-16 (RTLS)**

| milestone | unit | flight | point mass | six-DOF | tolerance |
| --- | --- | ---: | ---: | ---: | ---: |
| max Q (callout) | s | 54.0 | 50.0 (−7 %) | 49.5 (−8 %) | ±5.4 |
| T+60 altitude | km | 8.8 | 9.5 (+8 %) | 9.5 (+8 %) | ±2.3 |
| T+60 speed | m/s | 318 | 316 (−1 %) | 317 (0 %) | ±37 |
| T+100 altitude | km | 27.1 | 30.4 (+12 %) | 30.8 (+14 %) | ±5.1 |
| T+100 speed | m/s | 723 | 841 (+16 %) ✗ | 840 (+16 %) ✗ | ±77 |
| T+140 altitude | km | 61.4 | 62.7 (+2 %) | 72.8 (+19 %) ✗ | ±10.2 |
| T+140 speed | m/s | 1516 | 1528 (+1 %) | 1552 (+2 %) | ±157 |
| MECO | s | 145.0 | 132.8 (−8 %) | 132.7 (−8 %) | ±14.5 |
| MECO altitude | km | 66.9 | 57.3 (−14 %) | 64.2 (−4 %) | ±11.0 |
| MECO speed | m/s | 1624 | 1551 (−4 %) | 1596 (−2 %) | ±167 |
| SES-1 | s | 156.0 | 139.8 (−10 %) ✗ | 139.7 (−10 %) ✗ | ±15.6 |
| SECO-1 | s | 535.6 | 501.9 (−6 %) | 499.6 (−7 %) | ±53.6 |
| SECO-1 altitude | km | 207.0 | 200.0 (−3 %) | 200.0 (−3 %) | ±32.0 |
| SECO-1 speed | m/s | 7538 | 7461 (−1 %) | 7474 (−1 %) | ±759 |

**SSO-A (drone ship)**

| milestone | unit | flight | point mass | six-DOF | tolerance |
| --- | --- | ---: | ---: | ---: | ---: |
| max Q (callout) | s | 58.0 | 50.4 (−13 %) ✗ | 50.3 (−13 %) ✗ | ±5.8 |
| T+60 altitude | km | 9.3 | 9.7 (+4 %) | 9.7 (+4 %) | ±2.4 |
| T+60 speed | m/s | 355 | 320 (−10 %) | 321 (−10 %) | ±41 |
| T+100 altitude | km | 29.8 | 30.3 (+2 %) | 30.5 (+2 %) | ±5.5 |
| T+100 speed | m/s | 778 | 865 (+11 %) ✗ | 867 (+11 %) ✗ | ±83 |
| T+140 altitude | km | 70.1 | 61.3 (−13 %) | 67.8 (−3 %) | ±11.5 |
| T+140 speed | m/s | 1591 | 1819 (+14 %) ✗ | 1838 (+16 %) ✗ | ±164 |
| MECO | s | 143.0 | 137.5 (−4 %) | 137.5 (−4 %) | ±14.3 |
| MECO altitude | km | 74.2 | 59.4 (−20 %) ✗ | 65.3 (−12 %) | ±12.1 |
| MECO speed | m/s | 1642 | 1815 (+11 %) ✗ | 1842 (+12 %) ✗ | ±169 |
| SES-1 | s | 154.0 | 144.5 (−6 %) | 144.5 (−6 %) | ±15.4 |

**Iridium NEXT 8 (drone ship)**

| milestone | unit | flight | point mass | six-DOF | tolerance |
| --- | --- | ---: | ---: | ---: | ---: |
| max Q (callout) | s | 61.0 | 50.3 (−18 %) ✗ | 50.1 (−18 %) ✗ | ±6.1 |
| T+60 altitude | km | 9.0 | 9.5 (+6 %) | 9.5 (+6 %) | ±2.4 |
| T+60 speed | m/s | 343 | 316 (−8 %) | 317 (−8 %) | ±39 |
| T+100 altitude | km | 27.5 | 29.6 (+8 %) | 29.8 (+8 %) | ±5.1 |
| T+100 speed | m/s | 773 | 847 (+10 %) | 849 (+10 %) | ±82 |
| T+140 altitude | km | 58.7 | 60.2 (+3 %) | 66.2 (+13 %) | ±9.8 |
| T+140 speed | m/s | 1621 | 1767 (+9 %) | 1793 (+11 %) ✗ | ±167 |
| MECO | s | 150.0 | 137.3 (−8 %) | 137.3 (−8 %) | ±15.0 |
| MECO altitude | km | 68.5 | 58.2 (−15 %) | 63.5 (−7 %) | ±11.3 |
| MECO speed | m/s | 1896 | 1764 (−7 %) | 1797 (−5 %) | ±195 |
| SECO-1 | s | 531.2 | 521.4 (−2 %) | 513.1 (−3 %) | ±53.1 |
| SECO-1 altitude | km | 183.0 | 200.9 (+10 %) | 200.0 (+9 %) | ±28.4 |
| SECO-1 speed | m/s | 7911 | 7858 (−1 %) | 7867 (−1 %) | ±796 |

**Bangabandhu-1 (drone ship)**

| milestone | unit | flight | point mass | six-DOF | tolerance |
| --- | --- | ---: | ---: | ---: | ---: |
| max Q (callout) | s | 74.0 | 50.3 (−32 %) ✗✗ | 49.9 (−33 %) ✗✗ | ±7.4 |
| T+60 altitude | km | 8.9 | 9.6 (+8 %) | 9.6 (+8 %) | ±2.3 |
| T+60 speed | m/s | 337 | 318 (−6 %) | 319 (−5 %) | ±39 |
| T+100 altitude | km | 25.5 | 30.6 (+20 %) ✗ | 31.0 (+22 %) ✗ | ±4.8 |
| T+100 speed | m/s | 874 | 852 (−3 %) | 853 (−2 %) | ±92 |
| T+140 altitude | km | 53.5 | 63.1 (+18 %) ✗ | 72.4 (+35 %) ✗ | ±9.0 |
| T+140 speed | m/s | 1901 | 1748 (−8 %) | 1744 (−8 %) | ±195 |
| MECO | s | 152.0 | 137.5 (−10 %) | 137.5 (−10 %) | ±15.2 |
| MECO altitude | km | 64.5 | 61.2 (−5 %) | 69.6 (+8 %) | ±10.7 |
| MECO speed | m/s | 2259 | 1745 (−23 %) ✗ | 1752 (−22 %) ✗ | ±231 |
| SES-1 | s | 163.0 | 144.5 (−11 %) ✗ | 144.5 (−11 %) ✗ | ±16.3 |
| SECO-1 | s | 501.8 | 503.5 (0 %) | 496.7 (−1 %) | ±50.2 |
| SECO-1 altitude | km | 164.0 | 254.4 (+55 %) ✗✗ | 250.0 (+52 %) ✗✗ | ±25.6 |
| SECO-1 speed | m/s | 7490 | 7736 (+3 %) | 7750 (+3 %) | ±754 |

**GPS III SV01 (expended)**

| milestone | unit | flight | point mass | six-DOF | tolerance |
| --- | --- | ---: | ---: | ---: | ---: |
| max Q (callout) | s | 63.0 | 50.1 (−20 %) ✗ | 49.6 (−21 %) ✗ | ±6.3 |
| T+60 altitude | km | 9.0 | 9.6 (+7 %) | 9.6 (+7 %) | ±2.4 |
| T+60 speed | m/s | 359 | 318 (−11 %) ✗ | 319 (−11 %) | ±41 |
| T+100 altitude | km | 27.1 | 30.7 (+13 %) | 31.1 (+15 %) | ±5.1 |
| T+100 speed | m/s | 836 | 848 (+1 %) | 848 (+1 %) | ±89 |
| T+140 altitude | km | 56.3 | 63.4 (+13 %) | 73.6 (+31 %) ✗ | ±9.4 |
| T+140 speed | m/s | 1763 | 1822 (+3 %) | 1791 (+2 %) | ±181 |
| MECO | s | 168.0 | 157.9 (−6 %) | 157.8 (−6 %) | ±16.8 |
| MECO altitude | km | 82.8 | 77.0 (−7 %) | 93.3 (+13 %) | ±13.4 |
| MECO speed | m/s | 2653 | 2547 (−4 %) | 2388 (−10 %) | ±270 |
| SES-1 | s | 179.0 | 164.9 (−8 %) | 164.8 (−8 %) | ±17.9 |
| SECO-1 | s | 500.8 | 500.5 (0 %) | 501.1 (0 %) | ±50.1 |
| SECO-1 altitude | km | 168.0 | 200.0 (+19 %) ✗ | 200.0 (+19 %) ✗ | ±26.2 |
| SECO-1 speed | m/s | 7852 | 7944 (+1 %) | 7952 (+1 %) | ±790 |

**What else the change moved** (all re-measured on 2026-09-25, full `npm test` green):

- **PHYSICS.md §6a:** Falcon 9's reference timeline has MECO at T+156.3 s (150.8 s before) and
  fairing jettison at T+221.5 s. Both are still inside their published windows. Max Q is still
  the one row outside.
- **The flexible autopilot (PHYSICS.md §2g):** the first bending mode is lower (1.61 Hz at T+25 s,
  where it was 1.72 Hz). The two PD gains can no longer hold GM ≥ 4 dB from lift-off (best about
  2.7 dB), and the default flexible autopilot is within 0.1 dB of that. The tuner now reports
  4 dB as infeasible and is exercised at 2.5 dB in `tests/control-tuning.test.ts`.
- **The equations panel:** the load relief releases at T+130.5 s (it was T+127.3 s).
- **Landing:** from the 255.9 m descent fixture the lighter stage coasts and lights once. The old
  stage braked first and relit. Bandwagon-1's return to LZ-1 still needs 13 % and lands with
  15 %.
- **Golden fingerprints:** Falcon 9's six-DOF flight was re-recorded by the P05 baseline commit
  (7834edd) with only these two numbers changed. The current code with the flexible options off
  matches it bit for bit, over the first 160 s and over the whole mission.

**F10. A propellant-conservation bug, found through the change.** In the point-mass path, a step
that ran through the tank's depletion boundary burned its full flow × dt, and `consume()` then
clamped the tank back to empty. That is impulse no propellant paid for. It showed up because
410.9 t happened to put the boundary inside a 0.5 s step in `tests/engine-transients.test.ts`:
418 kg of free propellant, specific impulse 0.3 s high. 395.7 t had missed it by luck. The
burning level is now capped at what the tank holds, in `thrust()` and `consume()`, for cores and
strap-ons alike, the way the tail-off already was (`VehicleModel.withinTank`). A new test sweeps
the propellant load so the boundary falls anywhere inside a step. The six-DOF path splits its step
at the boundary and was not affected.

### Six-DOF pitch programme fitted (F5)

*Retired on 2026-12-24 with the closed loop described here; what Falcon 9 flies now and how it compares
is in [§10](#the-ascent-planned-on-the-whole-burn-2026-12-24).*

**Root cause.** The two flight models get the same guidance. Up to about T+90 s both follow a
gravity turn that starts from a 1.5° kick. When the dynamic pressure falls below about 12 kPa,
the guidance blends into closed-loop steering, and that asks for a nearly horizontal attitude:
13° above the horizon at T+110 s, while the vehicle is still climbing at 40 km.

- **Point mass:** its angle-of-attack placard (2 100 Pa·rad / q, up to 60°) lets it fly that.
- **Six-DOF:** the structural load relief holds the command within 15° of the relative wind
  until q falls below 500 Pa, so it cannot, and the stack keeps climbing.

The webcast data settle which is closer to the real vehicle, because the data set's `analysed`
files give the flight-path angle (the angle of the Earth-relative velocity above the horizon):

| flight-path angle, ° | T+40 | T+60 | T+80 | T+100 | T+120 | T+140 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| **CRS-16, flight** | 81.6 | 73.7 | 69.1 | 61.9 | 53.8 | 45.2 |
| point mass | 85 | 81 | 76 | 68 | 43 | 29 |
| six-DOF, 1.5° kick | 86 | 83 | 79 | 72 | 58 | 47 |
| six-DOF, 3.5° kick | 80 | 73 | 66 | 59 | 44 | 34 |
| **Iridium NEXT 8, flight** | 80.2 | 73.3 | 62.9 | 51.2 | 43.3 | 35.0 |
| point mass | 84 | 77 | 69 | 61 | 39 | 24 |
| six-DOF, 1.5° kick | 84 | 77 | 69 | 61 | 46 | 34 |
| six-DOF, 3.5° kick | 79 | 71 | 65 | 59 | 43 | 31 |
| **GPS III SV01, flight** | 76.3 | 62.9 | 54.3 | 44.4 | 35.8 | 29.6 |
| point mass | 84 | 82 | 76 | 68 | 43 | 25 |
| six-DOF, 1.5° kick | 84 | 83 | 79 | 72 | 59 | 41 |
| six-DOF, 3.5° kick | 79 | 73 | 66 | 59 | 44 | 31 |
| **SSO-A, flight** (held out) | 90.0 | 82.8 | 71.4 | 65.9 | 61.6 | 57.8 |
| point mass | 83 | 77 | 70 | 61 | 38 | 24 |
| six-DOF, 1.5° kick | 82 | 77 | 70 | 61 | 46 | 33 |
| six-DOF, 3.5° kick | 78 | 72 | 65 | 58 | 43 | 31 |
| **Bangabandhu-1, flight** (held out) | 80.1 | 61.5 | 48.7 | 38.1 | 31.6 | 27.8 |
| point mass | 83 | 81 | 75 | 67 | 42 | 26 |
| six-DOF, 1.5° kick | 83 | 82 | 77 | 69 | 56 | 41 |
| six-DOF, 3.5° kick | 79 | 73 | 66 | 59 | 44 | 32 |

The model's angle is asin(climb rate / air-relative speed), measured over ±1 s. The flight's is
the data set's own, derived from whole-kilometre altitudes, so take it as good to a degree or two.

With the 1.5° kick both models are 4–20° too steep from T+40 to T+100 s. After that the point-mass
model dives through the real angle: 24–29° at T+140 s against 30–58°. So its good altitude match
(F9 in §3 notes that it tracks the published altitudes) is partly the unphysical dive cancelling a turn that
is too slow. The six-DOF model cannot dive, and it arrived too high. The flights do not dive
either: from T+100 s their path keeps coming down steadily.

**What was fitted, and how it was judged.** Only one number: Falcon 9's six-DOF kick
(`guidanceDefaultsSixDof: { kickAngle: 3.5 }` in `src/data/vehicles.ts`, the same mechanism
Soyuz-2.1a already uses). The point-mass programme is unchanged.

- **Sweep:** kick 1.5–5.5° and turn-rate limit 0.3–0.5 °/s, flown in six-DOF on the three "fit"
  flights, CRS-16, Iridium NEXT 8 and GPS III SV01.
- **Scored on:** the mean flight-path-angle error at the six times above, and the rows in
  tolerance.
- **Choice:** 3.5° with the 0.3 °/s limit unchanged was best on both scores. The mean error went
  from 10.1° to 5.3°, and rows in tolerance from 33 to 36 of 41. 4.5° and 5.5° were as good on
  rows and slightly worse on angle. A 0.5 °/s limit was worse, and one flight failed to reach
  orbit.
- **Held-out flights:** judged afterwards, and not used to choose. SSO-A and Bangabandhu-1
  improved as well, the mean angle error from 14.8° to 12.5° and rows from 15 to 17 of 25.
  Bangabandhu-1's real turn (a GTO flight) is still much faster than the model's single
  programme, and SSO-A's much slower. One pitch programme per vehicle cannot follow per-mission
  steering.

Six-DOF rows in tolerance, all five flights: **48 → 53 of 66** at the time of this change. The
disagreements left are listed in `tests/heavy/validation-falcon9.test.ts`. The point-mass rows
were unchanged by it (49 of 66 then). By the lists held on 2026-11-29, which fail when a
set changes in either direction, the counts were **55 of 66** (six-DOF, 11 disagreements) and
**50 of 66** (point mass, 16 disagreements in `tests/validation/falcon9-webcast.test.ts`);
see [§10](#10-re-running) for the later W-L comparison.

**What else the change moved** (`npm test` green; the two long suites re-run separately):

- **Golden fingerprints:** Falcon 9's six-DOF flight was re-recorded by 7834edd with only the two
  data changes applied (masses and pitch programme). The current code with the flexible options
  off still matches it bit for bit.
- **Recovery landing:** the returning first stage of the six-DOF recovery reference lands at
  T+474 s (it was T+538.7 s), so that test's convergence checkpoints moved inside the descent. The
  step-size convergence is unchanged: sub-millimetre and sub-micro-degree.
- **Load relief:** it now lets go at T+133.5 s with a swing of about 15° (it was 24°), because the
  earlier turn leaves it less to hold back. The equations-panel sample and the explicit-guidance
  test moved with it.
- **The flexible autopilot tuner:** gains tuned at GM ≥ 2.5 dB over the first 60 s leave a slowly
  growing mode from T+64 s, outside the part of the flight they were tuned on. The test now
  tunes to 2 dB, which holds through T+90 s (PHYSICS.md §2g).

### The throttle profile (F1, F2): nothing to apply

MECO is still 4–10 % early and the early speed is off. The throttle bucket was swept on the fit
flights in point mass: start and end q of 15–22 kPa, throttle 50–75 %. None beat the shipped
22 kPa / 75 % (35 of 41 rows, 6.3 % mean speed error). Below 22 kPa the early ascent is far too
slow (275 m/s at T+60 s against 318–359 m/s). The model's bucket is a q-limiter: it pins q at its
start value, so its depth barely matters. The real vehicle throttles down for a fixed window
(T+43–78 s in the events files) and then runs at full thrust. Expressing that needs a time-based
throttle schedule in the model, and a source for its depth. Neither exists, so nothing was
changed. (A source for the thrust of 2018 was found on 2026-12-25, without a max-Q throttle-down in it: §10.)

## 3. Soyuz-2.1a, Electron and Ariane 64: published timelines

### Sources

These references are event timelines, not telemetry traces: they give times, sometimes an
altitude, and for Soyuz the initial orbit. The test code is
`tests/validation/timelines.test.ts` (point mass) and `tests/heavy/validation-timelines.test.ts`
(six-DOF). The tolerances are the same as in §1.

| flight | what the source gives | source | kind |
| --- | --- | --- | --- |
| **Soyuz MS-25**, 2024-03-23, Baikonur → ISS, spacecraft ~7 152 kg | as-flown event times to 0.01 s, a 200.0 × 242.0 km initial orbit, altitudes and speeds at the fairing and core separation | [russianspaceweb.com/soyuz-ms-25.html](https://www.russianspaceweb.com/soyuz-ms-25.html) (Anatoly Zak, quoting Roskosmos) | secondary. roscosmos.ru and energia.ru refused the connection. |
| **Electron "No Time Toulouse"**, 2024-06-20, Mahia → 635 km, 98°, 150 kg (5 Kinéis satellites) | planned event times | [Rocket Lab press kit](https://rocketlabcorp.com/assets/Uploads/No-Time-Toulouse-Press-Kit.pdf); payload from [Kinéis](https://kineis.com/en/nanosatellites-kineis-size-doesnt-matter/) | primary, planned |
| **Ariane 64 VA267** (Amazon Leo LE-01), 2026-02-12, Kourou → ~465 km, "approximately 20 tons" | planned times and altitudes | [Arianespace launch kit](https://www.ariane.group/app/uploads/2026/02/LAUNCH-KIT-VA267-EN_FINAL.pdf), "Flight sequence"; 51.9° inclination from [NASASpaceflight](https://www.nasaspaceflight.com/2026/02/le-01-launch/) | primary, planned |

Three caveats about how independent these comparisons are:

- **The altitudes and speeds for Soyuz are nominal.** They are the profile RussianSpaceWeb
  repeats word for word for every crewed flight since MS-16, not a measurement of MS-25. The
  times cross-check: MS-21, -23, -24 and -26 on the same site agree with them to within 0.5 s.
- **Speeds are reported but not graded.** None of these sources says whether its speed is
  inertial or relative to the Earth. At Soyuz staging the two differ by about 0.3 km/s, which
  is more than the tolerance. Grading would mean choosing the frame after seeing the result.
  The model's speed comes out close to the source's speed in one frame at one event and in the
  other frame at the next (see the table).
- **These timelines are the same kind of number PHYSICS.md §6a calibrates against.** The Soyuz
  and Ariane 64 times in the table below are close to that section's published callouts (Soyuz:
  118 / 287 / 528 s), so their agreement is partly calibration, not independent evidence. The
  altitudes, Soyuz's initial orbit and Electron's second stage (which §6a does not list) are
  the independent part. The Soyuz and Ariane 64 fairings are flown on fixed times (`fairing.sepTime`, 153.3 s and
  191 s), so their times agree by construction. Ariane 64's altitudes are still a real comparison; of Soyuz's
  two heights, the core's has been the target of its programme's fit since 2026-10-01, and the fairing's was one until 2026-12-25.

### Results

**Soyuz MS-25** (as flown)

| milestone | flight | point mass | six-DOF | tolerance |
| --- | ---: | ---: | ---: | ---: |
| strap-on separation | 117.8 s | 117.8 s (0 %) | 117.9 s (0 %) | ±11.8 s |
| fairing jettison | 153.3 s | 153.4 s (0 %) | 153.3 s (0 %) | ±15.3 s |
| fairing altitude (nominal) | 79 km | 77.7 km (−2 %) | 79.1 km (0 %) | ±12.8 km |
| core separation | 287.7 s | 285.1 s (−1 %) | 285.0 s (−1 %) | ±28.8 s |
| core separation altitude (nominal) | 157 km | 152.0 km (−3 %) | 156.3 km (0 %) | ±24.6 km |
| third-stage cut-off | 525.9 s | 526.7 s (0 %) | 526.4 s (0 %) | ±52.6 s |
| spacecraft separation | 529.2 s | 527.9 s (0 %) | 527.6 s (0 %) | ±52.9 s |
| initial orbit, perigee | 200.0 km | 200.0 km | 200.0 km | ±31.0 km |
| initial orbit, apogee | 242.0 km | 240.0 km (−1 %) | 240.0 km (−1 %) | ±37.3 km |
| *speed at fairing (frame not stated)* | *2.2 km/s* | *1.93 relative / 2.20 inertial* | *1.92 / 2.19* | *not graded* |
| *speed at core separation (frame not stated)* | *3.8 km/s* | *3.85 relative / 4.14 inertial* | *3.83 / 4.12* | *not graded* |

Re-measured 2026-10-01 with the stored pitch programme, the published data and the commanded
sequence ("Soyuz-2.1a flies its stored pitch programme", below). The strap-on, fairing and
core-cut-off times are now inputs (construction rows), so they agree by construction; the two
heights are the programme's fit targets, so they are not evidence either. What is evidence is in
the held-out checks below. The core separates 2.65 s before the flown time because hot staging is
not modelled. Under the PHY-01 strap-on turn the six-DOF column read 101.8 km and 199.2 km, and
the point mass 89.2 km and 166.0 km, with a 197 × 200 km insertion (F8). The heights, the third stage's cut-off
and the initial orbit moved again on 2026-12-25; today's are in "Soyuz-2.1a: the programme in its own frame, and the
insertion's height", below.

**Electron "No Time Toulouse"** (planned)

| milestone | press kit | point mass | six-DOF | tolerance |
| --- | ---: | ---: | ---: | ---: |
| MECO | 144 s | 138.2 s (−4 %) | 138.3 s (−4 %) | ±14.4 s |
| stage separation | 148 s | 139.2 s (−6 %) | 139.3 s (−6 %) | ±14.8 s |
| second-stage ignition | 151 s | 141.2 s (−6 %) | 141.3 s (−6 %) | ±15.1 s |
| fairing separation | 187 s | 185.3 s (−1 %) | 158.6 s (−15 %) ✗ | ±18.7 s |
| SECO | 538 s | 439.2 s (−18 %) ✗ | 439.5 s (−18 %) ✗ | ±53.8 s |
| kick-stage separation | 542 s | 442.5 s (−18 %) ✗ | 442.8 s (−18 %) ✗ | ±54.2 s |

**Ariane 64 VA267** (planned)

| milestone | launch kit | point mass | six-DOF | tolerance |
| --- | ---: | ---: | ---: | ---: |
| P120C separation | 145 s | 137.3 s (−5 %) | 137.4 s (−5 %) | ±14.5 s |
| P120C separation altitude | 87 km | 87.1 km (0 %) | 101.0 km (+16 %) | ±14.1 km |
| fairing separation | 191 s | 200.1 s (+5 %) | 200.0 s (+5 %) | ±19.1 s |
| fairing altitude | 127 km | 128.5 km (+1 %) | 159.2 km (+25 %) ✗ | ±20.1 km |
| main-stage separation | 463 s | 447.8 s (−3 %) | 448.1 s (−3 %) | ±46.3 s |
| main-stage separation altitude | 265 km | 230.2 km (−13 %) | 298.0 km (+12 %) | ±40.8 km |
| Vinci first ignition | 472 s | 453.8 s (−4 %) | 454.1 s (−4 %) | ±47.2 s |
| Vinci ignition altitude | 269 km | 233.8 km (−13 %) | 302.2 km (+12 %) | ±41.4 km |

### Findings

**F7. Electron's second stage burns about 25 % too short.** The press kit runs it from T+151 s
to T+538 s, 387 s. The model runs it from T+141 s to T+439 s, 298 s. With the model's data
(`src/data/parts.ts`, body `e2`: 2 300 kg of propellant, one Rutherford Vacuum at 25.8 kN and 343 s,
about 7.7 kg/s), 298 s is exactly a burn to depletion. The real stage burns for longer, so it
must carry more propellant (about 3 t at the same flow) or throttle below full thrust. Nothing
reachable here says which. This is a vehicle-data finding, like F1, but unlike F1 no published
stage mass exists to correct it (Rocket Lab does not publish them), so it is not applied.
Rocket Lab's Payload User's Guide (v7.0, 2022) does not settle it either. It gives the second
stage "approximately 2,000 kg of propellant" and "a burn time of approximately five minutes",
and its own example profile runs the stage from L+162 s to L+535 s, 373 s. At the published
25.8 kN and 343 s, 2 000 kg lasts 261 s at full thrust. The figures agree with each other only if
the stage throttles to about 70 % on average, which the model does not do. The
first stage is 4 % early, as PHYSICS.md §6a already records. Update 2026-12-23: the stage carries
the guide's 2 000 kg and the first stage its 24.9 kN, so both burns are shorter still. The guide's
own profile needs a throttle it does not publish, and the finding stays open. Update 2026-12-28:
Rocket Lab's own webcasts show the throttle, on 20 flights. The mending is in
[PR #377](https://github.com/ROYIN001/Orbitlab/pull/377) and not merged
([S20-gate-phase-4](development/reports/S20-gate-phase-4.md) §3, item 5).

**F8 (closed 2026-10-01). Soyuz inserted into a 197 × 200 km orbit; the flight went to
200 × 242 km.** The model aimed the third stage at a circular 200 km parking orbit and let the
crew ship raise it; the real Soyuz is put on an ellipse with a 242 km apogee from the start
(Roscosmos: 200 ± 2 × 242 ± 5 km for every crewed flight since MS-16). A Soyuz MS or Progress MS
on Soyuz-2.1a is now inserted there whatever it does next (`soyuzShipInsertion`,
src/physics/rendezvous/profiles.ts; it used to be done only with a rendezvous planned): 200.0 ×
241.0 km in the point mass, 199.9 × 239.6 km in six-DOF. Those were heights above the equatorial radius, and the
published ones are above the surface: 187 × 229 km since 2026-12-25 (§3).

**F9. The six-DOF model climbs higher than the point-mass model on every vehicle.** Soyuz was
13–33 km higher at fairing and core separation (10–17 km before its strap-on turn below); flying
one stored pitch programme in both models it is 1.4 and 4.3 km higher (2026-10-01), which says the
gap was the two models' different turns, not their dynamics. Ariane 64 is 14–68 km higher from booster
separation onwards. Electron's six-DOF fairing leaves 27 s earlier than the point-mass one,
because it is released on the heating placard, which is reached sooner on the higher
trajectory. This is the same behaviour as F5 on Falcon 9, now seen on four vehicles: the
six-DOF ascent comes out of max Q steeper than the flights, while the point-mass ascent tracks
the published altitudes (Ariane 64: 87.1 km against 87 km at booster separation, 128.5 km
against 127 km at the fairing).

### Soyuz-2.1a flies its stored pitch programme (2026-10-01)

**The request.** Fly Soyuz-2.1a as the real one flies: its attitude, the fairing's and the core's
separation heights, the abort apogees. Never fly an attitude the real vehicle cannot. The method
is written down for the other vehicles in [FLIGHT-PROFILE-METHOD.md](FLIGHT-PROFILE-METHOD.md).

**Sources and their roles.** Each source has one role, so that none is both a target and a
check.

| source | role |
| --- | --- |
| Arianespace, Soyuz CSG User's Manual (Issue 2, 2012; Issue 2.1, 2018), Fig. 1.5.1a | input: engines and stage loads |
| the same, Fig. 2.3.1a (2.1b's sequence) | input: the strap-ons' step at T+112.0 s, the 0.4 s separation delay; 2.1b's own times |
| the same, Fig. 3.2.1a (acceleration) | derived: the step's 81 %, the pad start; the rest of the trace a check |
| the same, Fig. 2.3.1c (2.1b's altitude, speed and ground track) | check: Soyuz-2.1b, its strap-ons on 2.1a's programme and, since 2026-12-25, its core and Blok I on the ascent plan; nothing is fitted to it (§10). It is also the one published height for a Fregat flight's insertion, 177 km, from Kourou |
| Starsem, Soyuz User's Manual (2001), Fig. 2-4 | input: the programme's shape and, since 2026-12-25, the core's own pitch. Its altitude curve was not used, because it "disagrees with its own pitch"; it does not, once the pitch is read in the frame its footnote states ("The frame of Starsem's figure", below) |
| SoyCOM (the Soyuz Crew Operations Manual, Soyuz-FG) | check, loose: max Q, the state at GK-1 and GK-2 (another rocket) |
| RussianSpaceWeb, Soyuz MS-16 to MS-28 | times: inputs (tower, fairing, cut-offs, skirt); 79 km and 157 km: fit targets (since 2026-12-25 only the 157 km); impacts: checks |
| Andrienko, Tropova and Chadaev (Problemy Upravleniya 2013) | input: the strap-ons cut off by command, never at depletion |
| Khorolsky (2011) | input: the R-7 flies its first two stages on a stored pitch programme. Flown so for a crew and a Progress. Since 2026-12-25 Soyuz-2.1b, and 2.1a with any other payload, fly it only to T+118 s: the model has no published core programme for them, and the ascent plan stands for the one computed before their flight |
| RKTs Progress (via RussianSpaceWeb) | input: 7 430 kg to 200 × 240 km at 51.6° |

**What changed, in the order the method takes it.**

1. *Data* (`src/data/parts.ts`). The RD-107A and RD-108A are Arianespace's figures; the RD-108A
   was 921.9 kN in vacuum, 7 % low, which left the core 2.4 % slow. The strap-on and core loads
   close on the published gross masses, the hydrogen peroxide counted as propellant (the
   published Isp covers the whole flow; the acceleration trace gives about 1 600 kg/s for the
   whole first stage, 1 622 on this reading and 1 672 with the peroxide as extra flow) and the
   nitrogen as dry mass. The 87 000 kg core load, held to the clock, is gone.
2. *Propulsion and events* (`src/data/vehicles.ts`). The strap-ons step to 81 % at T+112.0 s
   (`BoosterGroupSpec.thrustSteps`) and are cut off by command at T+117.45 s; the core by GK-2 at
   T+285.05 s (`StageSpec.cutoffAt`); a 2 s pad start (`VehicleSpec.padBurnS`). The propellant
   left at the cut-offs is a prediction and came out inside its bands: 1.03–1.05 t per strap-on
   (0.3–1.3 t expected), 1.3 % of the core (0–2 %), 306.8 t and 1.39 g at liftoff (306–313 t,
   1.36–1.40 g). A crewed flight carries its 1 740 kg escape tower to T+113.5 s (flown
   113.45–113.70 s); Blok I drops its aft skirt 11.07 s after it lights.
3. *Guidance* (`GuidanceParams.pitchProgram`). The R-7's own structure: a stored programme for
   the strap-ons and the core, flown in both flight models, then the closed loop on Blok I from
   T+285.1 s. Pitch is above the local horizon on the launch azimuth; a plane fixed in inertial
   space was tried and left the pad's eastward speed across it (0.8° of RAAN off an ISS target,
   up to 9° of yaw on Blok I).
4. *Fit*: two scalars for two targets (the register in §1). Zero-angle iterations of the
   high-q segment were tried and lofted the trajectory away from both targets; Starsem's shape
   holds the angle at −1.4 to +0.6° and was kept.

**Flyability.** Six-DOF, Soyuz MS-25, calm: max Q 35.7 kPa at T+63 s (the R-7's 3 700 kgf/m²,
36.3 kPa, SoyCOM), at most 1.4° of angle while q > 2 kPa, q·α at most 47 kPa·deg (the steering
is allowed 120), the body turning at most 1.1 °/s (on Blok I's closed loop), the aerodynamic
table left only under 1 Pa. The same table reaches orbit in the reference crosswind and shear
(at most 1.5° while q > 2 kPa; the wind across the pad gives 8–9° at T+15 s, under 1 kPa) and at
3 t and 7.43 t (2.1° and 1.4°), each to 199.9–200.0 × 239.3–239.9 km. Held by `tests/rigid-soyuz-programme.test.ts`; the sequence by
`tests/r7-sequence.test.ts`.

**Held-out checks.** Fixed before the fit; nothing was refitted to pass them.

| check | model (six-DOF / point mass) | reference | |
| --- | --- | --- | --- |
| speed at strap-on separation | 1.70 / 1.71 km/s over the ground | 1.64–1.75 km/s | met |
| peak acceleration on stage I | 4.10 g | at most 4.3 g (Arianespace); 3.5 g at GK-1 on Soyuz-FG (SoyCOM) | met |
| max Q | T+63 s, 11.0 km | T+65 s, 11.1 km (SoyCOM) | met |
| speed at the fairing | 1.92 / 1.93 km/s over the ground | 1.90–1.93 km/s | met |
| strap-on impacts | 320–375 / 361 km | about 350 km | met |
| fairing impact | 490 / 493 km | about 500 km (loose) | met |
| core impact | 1 377 / 1 415 km | about 1 550 km | **missed**, −11 % |
| speed at core separation | 3.85 / 3.87 km/s over the ground | 3.65–3.8 km/s | **missed** by 0.05 km/s |
| third-stage cut-off | T+526.4 / 526.7 s | T+525.9 s | met |
| insertion | 199.9 × 239.6 / 199.8 × 240.6 km | 200 ± 2 × 242 ± 5 km | met |
| the rating: 7 430 kg | 200.0 × 237.5 km | to 200 × 240 km | met |
| Blok I's attitude | its closed loop lifts the nose from 10° to 35° above the horizon, then down to −3° | Starsem: smooth, 12° to −10° from the horizon at liftoff | **missed**; 3.4° of lift since 2026-12-25 (below) |
| aborts | MS-10 108 km, 18a 167 km (PHYSICS.md §8.3) | 93 km, 192 km | MS-10 met loosely, 18a **missed** |
| Soyuz-2.1b on the same programme, unfitted | T+117.9 s: 47.2 / 45.0 km, 1.66 / 1.68 km/s; T+286.4 s: 153.2 / 142.2 km, 3.61 / 3.66 km/s | 43.2 km, 1.72 km/s; 144.7 km, 3.65 km/s (Arianespace Fig. 2.3.1c, to GTO from Kourou) | met within 10 %; no test in the repository holds this check. Since 2026-12-25 its core flies the ascent plan, and the height at T+286.4 s is missed (§10) |

**Disagreements, pinned.**

- *Hot staging is not modelled.* The model separates the core as it cuts off, 2.65 s before the
  flown separation (287.70 s), so the core-separation event is that much early.
- *The core falls 11 % short.* Probably the same cause as the speed at separation and the climb
  angle of 5° there: SoyCOM's Soyuz-FG is at 168 km and about 6° at GK-2. With 79 km at the
  fairing and 157 km at separation both held, about 5° is what a monotonic turn allows.
- *Blok I's closed loop is not Starsem's smooth programme.* It flies the closed loop's own
  answer to a 200 × 242 km insertion.
- *The 18a abort* comes out 25 km low: another rocket (the 1975 11A511) and a failure the model
  does not fly (its Blok I pushing the core it could not shed).

### Soyuz-2.1a: hot staging, and a crewed and a cargo flight (2026-10-01, second pass)

**The request.** Finish Soyuz: build the hot staging as the real vehicle does it; fly the crewed
payload section's own fairing (3.0–3.7 m, not the commercial flights' 4.11 m); separate the
profiles by mission (Progress drops its fairing at T+183 s, a crew at about T+153 s); and bring
MS-10's abort apogee to about 93 km by the head's mass.

**Sources and their roles (added).**

| source | role |
| --- | --- |
| RussianSpaceWeb, Progress MS-19 (TsUP's nominal cyclogram) | input: Blok I's ignition, the core's cut-off and separation, the skirt (286.159 / 286.399 / 287.419 / 296.779 s) |
| RussianSpaceWeb, Progress MS-15 to MS-34 | input: the cargo fairing at T+183.2 s (183.06–183.52 s); 143 km at core separation: fit target; 43 and 91 km: checks; 193 × 240 km: the insertion |
| RKTs Progress (via RussianSpaceWeb) | input: the cargo payload section 11S517A2's 3.0 m fairing |
| Arianespace, Soyuz CSG User's Manual (2012), Table A5-1 | estimate: the two payload sections' lengths and the crewed head with its tower, read off the drawing |
| Arianespace, the same, Fig. 3.2.1a | check: the drag (Soyuz-2.1b's acceleration through max Q) |
| KTRV (MKB Iskra's parent) | input: the fairing motors РДГ 860М, 4 × 56 kg, about 3 s, 2.4–4.5 tf |
| Roscosmos, MS-10 timeline and briefing (1 November 2018) | input: the abort 3.57 s after the strap-ons separated; the core's tail section torn off |

**Hot staging** (`StageSpec.hotStage`, src/physics/sim/staging.ts). Blok I lights 0.24 s before
the core's commanded cut-off, on the core's integrator, while still attached; both stages thrust
through the overlap, the core tails off attached and separates 1.02 s after its cut-off; the
stored programme holds the attitude to the separation and hands Blok I the closed loop there. The
six-DOF body carries both stages' chambers. Its effect on the trajectory is small (the core's
tail-off is no longer lost with its debris, Blok I starts 1.26 s earlier); its effect on the
sequence is the 2.65 s by which the core used to separate early. Starsem's and Arianespace's
prose ("about 2 seconds before shutdown of the central core") is not borne out by any timed
sequence and is not flown. Off on every other vehicle: their fingerprints are bit-identical.

**Two payload sections, three profiles.** The vehicle is its cargo configuration (11S517A2: the
3.0 × 10.4 m fairing at T+183.2 s and the Progress MS-19 cyclogram), which every payload but a
crew flies. A crewed launch flies `crewedProfile`: the crewed fairing (11S517A3) under the
escape tower at T+153.3 s and the crewed cyclogram. A Progress MS (`progress`, 7 430 kg, put into
193 × 240 km) flies `cargoShipProfile`: its own programme. Every other payload flies the crewed
programme, which separates the core higher and leaves Blok I room for other orbits; on the cargo
one a 6.3 t, 200 km circular single burn ended 197 × 215 km and the 250 km cells 100 km off. The
owner's "11S517A2" for the crewed fairing is the cargo one in RussianSpaceWeb's flight tables;
the crewed one is A3, the same 3.0 m class in Arianespace's drawing. Soyuz-2.1b's fairing goes at
Arianespace's T+208.4 s (it was the crewed 157 s).

**Drag, checked before fitting.** Soyuz-2.1b with the 4.11 m fairing follows Arianespace's
acceleration trace within 1 % through max Q (1.839 / 1.833 / 1.855 g at T+45 / 50 / 55 s, against
1.828 / 1.841 / 1.869 g); no test in the repository holds this within-1 % check. The 3.0 m fairings take 18 % off the stack's drag area, and the stack
climbs higher for it: a zero-lift turn that keeps max Q under SoyCOM's 3 700 kgf/m² (36.3 kPa)
puts the crewed fairing at 88 km, not 79. So the refit trades the two:

- *Crewed*: the programme's head scaled by a further 1.028 and its core lifted by 1.27° reach
  79.0 and 157.0 km in six-DOF (77.8 and 153.1 km as a point mass). Max Q is 37.2 kPa at T+62 s,
  2.5 % over SoyCOM's figure, which is the Soyuz-U's, at 1.5° of angle and 55 kPa·deg. Bringing
  79 km under 36.3 kPa needed 28–38° of pitch below the path and failed.
- *Cargo*: Progress flies lower and faster (about 43 / 91 / 143 km). Reaching all three needs
  38.3–38.6 kPa, where the model's load relief throttles an R-7 that never throttles for it (its
  integrators then run 0.3 s late). So the cargo programme takes the flattest strap-on phase that
  stays under the placard in six-DOF (× 1.05 over the crewed one, set by hand) and fits only its
  core to the 143 km: 143.0 km in six-DOF, 138.6 km as a point mass.

**The MS-10 apogee and the head's mass.** The head's mass cannot bring MS-10 to 93 km. A lighter
head gets more from the motors and climbs higher; from this 2.1a's state at the abort (50.6 km,
1.72 km/s, 33°) a crew with no motors at all coasts to about 97 km. The 4.2–4.5 t sometimes
quoted is the orbital and descent modules alone; what the fairing motors pull is about 5.4 t,
the upper fairing with them. What was wrong instead, and is fixed from sources: the fairing motors
had twice KTRV's impulse (280 kN for 2.6 s; now 135 kN for about 3 s, in pairs); the core kept
thrusting for the three seconds after the strike, where its tail section had been torn off; and
the abort came 3.57 s after the strike, not 3. MS-10 comes down from 102 km (108 before), 411 km
downrange (402 flown) at 7.9 g. The 9 km left are the launcher: MS-10 flew a Soyuz-FG, whose tower
went at 42 km against this 2.1a's 45.

**Results, both flights (calm, six-DOF / point mass).**

| | crewed (Soyuz MS-25) | flown | cargo (Progress MS-19) | flown |
| --- | --- | --- | --- | --- |
| strap-on separation | 117.9 / 117.8 s; 47.2 / 46.5 km | 117.85 s; about 45 km | 117.9 / 118.0 s; 46.7 / 45.8 km | 117.85 s; about 43 km |
| fairing | 153.3 s; 79.0 / 77.8 km | 153.3 s; 79 km | 183.2 s; 98.0 / 95.9 km | 183.2 s; about 91 km |
| Blok I lights; core cut-off; separation | 286.44 / 286.68 / 287.70 s | — / — / 287.70 s | 286.16 / 286.40 / 287.42 s | 286.159 / 286.399 / 287.419 s |
| core separation height | 157.0 / 153.1 km | 157 km | 143.0 / 138.6 km | 143 km |
| aft skirt | 296.12 s | 296.12 s | 296.78 s | 296.78 s |
| insertion | 199.9 × 239.8 / 199.9 × 240.4 km | 200 ± 2 × 242 ± 5 km | 192.8 × 238.1 / 191.9 × 237.4 km | 193 ± 2 × 240 ± 7 km |
| max Q; largest angle in high q | 37.2 kPa; 1.5° | under 36.3 kPa (SoyCOM, Soyuz-U) | 37.9 kPa; 1.8° | — |

**Blok I's attitude, re-judged.** The comparison with Starsem's smooth 12° → −10° was wrong:
Starsem's Fig. 2-4 is its suborbital profile, whose Blok I falls back short of orbit with the
Fregat on it (Starsem User's Manual, §2.3.1). A Blok I that inserts directly has to climb: the
crewed one pitches up from 10° to 28° in the 15 s after separation and comes down to −1° at its
cut-off, and the cargo one, from a lower separation, holds the guidance's 35° limit for 90 s and
comes down to −12°. No published Blok I attitude for a direct insertion is known to check them.

**Disagreements, pinned (this pass).**

- *Max Q 2.5 % over SoyCOM's* on the crewed flight (above).
- *Progress's strap-on and fairing heights*, 3.7 and 7 km high (above).
- *MS-10 9 km high* (above); *18a 23 km low* (169 km against 192; the 1975 rocket, PHYSICS.md §8.3).
- *The tower's motor* is still the Soyuz-T system T-10-1 flew (1.05 MN for 1.55 s, for its
  14–17 g); KTRV gives today's ДУ САС 855М 1 930 kg, about 4 s, 45–73 tf. Not flown yet: it would
  move the T-10-1 scenario off its own rocket.
- *The jet's push on the core's dome* during the overlap is not modelled: Blok I's full thrust
  acts on the attached stack (Arianespace's 2.1b trace shows Blok I's acceleration before the
  separation; Starsem's shows a plateau), worth under 5 m/s either way.

### Soyuz-2.1a: the programme in its own frame, and the insertion's height (2026-12-25)

**The finding.** Blok I still lifted the nose after the core had gone: by 23.9° on Soyuz MS-25 and 26.0° on Progress
MS-19 in six-DOF, up to the 35° limit. Starsem's own Blok I lifts it by 2 to 3°. The core left Blok I too little climb, 368 and
236 m/s, and two readings of the sources were behind it.

**The frame of Starsem's figure.** The footnote of Fig. 2-4 says that its pitch "is measured relative to inertial coordinate
system at liftoff". It had been read as pitch above the local horizon, and its altitude curve set aside because the two did
not agree. They do. The figure's own acceleration, flown along its own pitch from Baikonur:

| Reading of the figure's pitch | Its height at T+118, 210, 287, 400, 528 s, against its altitude curve | Its speed, against its speed curve |
| --- | --- | --- |
| from the horizon at liftoff, 8.9 s earlier | −0.3, +0.5, +1.6, +4.5, +12.3 km | within 20 m/s |
| from the local horizon, 8.9 s earlier | −0.4, −1.4, −5.4, −21.6, −71 km | up to 186 m/s fast |
| from the horizon at liftoff, as drawn | +2.7, +12.6, +22, —, +56 km | 160 to 204 m/s slow |
| from the local horizon, as drawn | +2.6, +11, +15.9, —, −21 km | 132 m/s slow |

The pitch curve is drawn 8.9 s late against the speed and acceleration curves of the same figure: it ends at 537.6 s, they at 528.7 s. That is
what the "advance of 10 s" of 2026-10-01 stood for. The altitude curve is drawn late too, by 3.4 s (it runs from 3.4 to 532.2 s), and the table reads it that much earlier. Against it as drawn the two readings
at 8.9 s earlier miss at T+287 s by +3.6 and −3.4 km; what tells them apart then is the speed, and the height after T+400 s. Turned to the local horizon the core's pitch is 31.3, 22.6, 16.2 and 16.5° at
T+130, 210, 280 and 290 s, where the fitted one was 26.5, 17.3, 11.7 and 11.3°. To T+118 s the figure's nose stays within
0.3° of its path: the strap-ons fly a turn without lift, as the first pass found by hand.

**The insertion's height.** The published 200 × 242 km (a crew) and 193 × 240 km (a Progress) are heights above the Earth's surface, in RussianSpaceWeb's words.
The model's orbits are measured from the equatorial radius, and at 51.6° the surface is 13 km below that. So it inserted both 13 km high: the crew was at
213 km at the cut-off, where the flights are at 200 to 204. The published periods say the same: 88.63 to 88.65 min for a crew and 88.54 for a Progress, against 88.92 and
88.83 min as it was read and 88.66 and 88.57 now. So do the orbits measured for Soyuz MS-16 and MS-25, 192 × 218 and 193 × 218 km: 205 km high on average, where 187 × 229 is
208 and 200 × 242 is 221. The ascent now aims at 187 × 229 and 180 × 227 km.

**The programme.** Starsem's strap-on phase with its departure from the vertical scaled, then its core pitch as printed, never above the
pitch at T+118 s. The scale is the one fitted number, on the height at the core's separation: 1.15 for a crew and 1.218 for a
Progress, which fly flatter than Starsem's Fregat flight. The core's two pitches, the 5° and 7° set by hand and the 10 s advance
are gone.

The limit on the core's pitch is a rule chosen here, not one of the source's. The scale turns only the strap-on phase, which so ends at 28.8° for a crew and 25.2° for
a Progress, below the 31.3° at which Starsem's core is at T+130 s. As printed, the core would bring the nose back up just after the strap-ons have gone, where the
figure's own pitch falls all the way to T+280 s; the rule holds the pitch level instead, to about T+149 s and T+184 s. Its effect, in six-DOF and calm air:

| | Crew, 1.15, without the rule | with it | Progress, 1.218, without the rule | with it | Progress, 1.24, without the rule | Published for a Progress |
| --- | --- | --- | --- | --- | --- | --- |
| Nose back up between T+118 and T+132 s | 2.2° | 0.0° | 5.6° | 0.0° | 6.8° | — |
| Height at the strap-ons' separation | 46.0 km | 46.0 | 45.4 | 45.4 | 44.8 | 43 |
| at the fairing | 75.7 km | 75.6 | 93.3 | 92.1 | 91.1 | 91 |
| at the core's separation | 158.0 km | 157.0 | 147.9 | 143.1 | 143.1 | 143 |
| Blok I's rise of the nose after it | 2.5° | 3.4° | 8.4° | 13.3° | 12.6° | — |
| Max Q | 37.1 kPa | 37.1 | 37.8 | 37.8 | 37.99 | — |

So a crew's flight hardly feels the rule and a Progress's does: at the same scale it takes 4.8 km off the separation and adds 5° to Blok I's rise. The scales were fitted with the rule on.
Without it a Progress's scale is 1.24, and that one number then gives both of its published heights, 91 km at the fairing and 143 km at the separation, so the two agree
in one model without the rule. Its max Q comes to within 10 Pa of the 38 kPa where the model's load relief would throttle an R-7 that never throttles.

| Six-DOF, calm | Crewed, before | Now | Flown | Progress, before | Now | Flown |
| --- | --- | --- | --- | --- | --- | --- |
| Nose's rise after T+130 s | 23.9° | 3.4° | — | 26.0° | 13.3° | — |
| Climb rate at the core's separation | 368 m/s | 502 | — | 236 | 420 | — |
| Speed over the ground there | 3.92 km/s | 3.91 | 3.8 | 4.00 | 3.98 | about 4 |
| Height at the strap-ons' separation | 47.0 km | 46.0 | 45 | 46.4 | 45.4 | 43 |
| at the fairing | 78.7 km | **75.6** | 79 | 97.3 | 92.1 | 91 |
| at the core's separation | 155.6 km | 157.0 | 157 | 141.5 | 143.1 | 143 |
| at the cut-off | 213 km | 200 | 200–204 | 206 | 193 | 192–194 |
| Cut-off | T+526.4 s | **523.0** | 525.9 | 531.7 | 524.4 | 525.5 |
| Core's impact | — | 1 520 km | about 1 550 | — | 1 461 | — |
| MS-10's abort: apogee; where it lands | 102 km; 411 km out | 92; 397 | 93; 402 | — | — | — |
| 18a's abort: apogee; where it lands | 169 km; 1 535 km out | 178; 1 621 | 192; 1 574 | — | — | — |
| Max Q; largest angle in high q | 37.2 kPa; 1.4° | 37.1; **2.0°** | — | 37.9; 1.7° | 37.8; **2.9°** | — |

The core's impact, 11 % short before, is 2 % short. A frame of the flight's television animation (Soyuz-FG, T+285 s: 154 km up, 455 km out, 3 830 m/s) agrees with
the crewed flight here: 155.6 km, 450 km, 3 862 m/s. Neither abort, impact nor frame had a part in the fit. The 9 km that MS-10 came out high, put down to its Soyuz-FG above, were this programme.

*What got worse, in bold.* The crewed fairing goes 3.4 km under its 79 km, and the third stage cuts off 2.9 s early instead of 0.5 s late. The angle of attack grows, because
the scaled turn no longer follows the path exactly: q·α is 69 and 76 kPa·deg against 55, of the 120 the steering is allowed. Holding both 79 and 157 km
takes a core pitched 4 to 5° under the source's, and that is what made Blok I lift the nose. With the frame right and the old pair of scales, fitted to 79 and 157 km again,
the rise was still 23°. In the reference crosswind and shear the crew's nose rises by 3.2 and 2.1° and a Progress's by 12.7 and 10.0°, the heights at the core's separation come within
4 km of the calm ones, q·α stays under 89 kPa·deg and nothing is throttled.

*The flights to the station* start 13 km lower, and the three profiles need 127.0, 117.8 and 116.7 m/s where they needed 120.8, 110.0 and 112.2. The flown ones took 115.4, 114.5 and 115.2: the two-orbit
flight is further off, the other two nearer ([PHYSICS.md](PHYSICS.md) §9.2). The contact comes within 91 s of the flown time on all three.

*A Progress still lifts its nose by 13°,* to 29.5°, inside the limit: Blok I starts 14 km lower and 80 m/s slower in climb than under a crew, for an orbit 7 km lower. In the
point mass, which flies 3 to 4 km lower, the two rises are 6.1 and 17.1°. No published attitude of a Blok I that inserts directly is known to check them.

**Every other payload on Soyuz-2.1a** flew the crew's programme, and Blok I lifted the nose by 4.7° with 50 % of the rated payload and by 21.5° with 90 %. It now flies
the strap-on phase alone and the ascent plan from T+118 s, as Soyuz-2.1b does (§10), and the rise is 0.0° at 25, 50 and 90 % in the point mass and at 25 and 90 % in six-DOF. The Δv left at 90 % goes from 340 to
389 m/s. A single burn straight to a circle of 250 or 300 km now closes with 1.8, 3.5 and 6.3 t, where only the two lighter did, at 250 km ([PHYSICS.md](PHYSICS.md) §6). These payloads and Soyuz-2.1b keep the strap-on table of 2026-10-01. The crew's scale of 1.15 would end it at 28.8°, below the pitch the plan asks for, and the nose would come
back up: a swing of 5.9° on Soyuz-2.1b's transfer flight in six-DOF, against 1.1°.

**Found in passing: Soyuz-2.1b to sun-synchronous orbit ended off target** (2026-10-01). 4 t to the 600 km SSO
preset from Plesetsk ended `off target` in both flight models. It was not the
ascent. In six-DOF it was the burn planner, which now flies the mission to its orbit (next
section); in the point mass it was the launch time. 2.1b's ascent reaches orbit in six-DOF on the
cases it used to fail (5 t to the ISS plane fell back on the kick; it reaches 412 × 424 km), and its
seven six-DOF matrix rows (LEO and the ISS plane at 25 and 50 %, GTO at 25, 50 and 90 %) all reach
their targets on the stored programme
(`tests/sixdof-fleet/vulcan-soyuz21b-falconheavy-longmarch3be.test.ts`, flown 2026-10-01).

### Soyuz-2.1b to sun-synchronous orbit: the burn order (six-DOF, 2026-10-01)

**The case.** Soyuz-2.1b/Fregat-M with 4 t (the `weather` satellite) to the 600 km SSO preset
(LTAN 10:30) from Plesetsk: six-DOF, calm, seed 20260919, launched in the LTAN window. The fleet
matrix has no row for it, because it flies 2.1b from Baikonur, and no Baikonur azimuth reaches the
orbit. The case is now `tests/sixdof-fleet/dedicated.test.ts`.

The account below was measured on the stored programme before hot staging (5a81e6d). With hot
staging (c109f98) the numbers move by a few kilometres and seconds, and the mechanism is the same.
Without this change the Fregat parks on 197 × 597 km (cut-off T+1 045.2 s, 151 s past the
perigee), and its apex reaches 619.0 km. The trim waits 5 396 s, a re-planned 7 m/s trim follows,
and `evt.burnAlignmentTimeout` ends it off target at T+12 234 s on 197.5 × 599.9 km. Both sets of
results are in the table below.

**What was wrong.** Three things, each set up by the one before.

1. *The parking orbit was high, not short.* The Fregat's first burn cuts off at T+1 062.8 s on an
   osculating 187 × 597 km. The 3 km under 600 km comes from the cut-off gate. An ascent to an
   elliptical insertion stops as soon as the apoapsis is within 3 km of the insertion apoapsis
   (`checkAscent`, `src/physics/sim/ascent.ts`). The apoapsis is still rising by several kilometres
   a second when it gets there, so the cut-off lands on that edge. That happens in both models, and
   inside the 12 km band. In the point mass that is the orbit. A six-DOF coast is flown under J2,
   and at 97.8°, 236 s past the perigee, the osculating apoapsis reads 20 km under the highest point
   the stage reaches. That point is 617.6 km, above the planner's 609.6 km.
2. *The planner lowered that apex before circularising.* It planned a 5 m/s retrograde trim at the
   next J2 perigee, then the 115 m/s circularisation at the apex. The perigee had passed 236 s before
   the cut-off, so the trim waited a revolution (5 307 s). It also turned the stage retrograde and
   back.
3. *The Fregat ran out of attitude gas.* The model gives it 60 kg (an estimate, `STAGE_RCS`). The
   first burn, which the Fregat steers on its jets (its engine is fixed), and the settling after it
   took about 30 kg. A held coast costs nothing: the tank stayed at the same mass through 4 900 s of
   coast. The two turns took the other 30 kg, 23 kg of it before the first had finished. The coast
   loop turns the 7.1 t stack (42 000 kg·m² across) at up to 4.6 °/s, overshoots retrograde by 49°,
   and swings back and forth for two more minutes before it settles. A turn paced to the 240 s
   pre-orientation would cost about 2 kg or less. With the Fregat's tank empty, its component left
   the configuration, and the coast took that for a new planning context. It re-planned from the
   osculating apoapsis of the moment: 583 km, on an orbit whose apex the trim had just put at
   600 km. The result was an 8 m/s trim another revolution later. The stage could not turn for it:
   `evt.burnAlignmentTimeout` came after 240 s (the floor, since an empty tank has no stopping time
   to allow for), and the mission ended off target at T+12 157 s on 188 × 600 km.

The point mass's `off target` came from the launch time. The finding was measured at the fixed epoch
2026-09-15 12:00 UTC, and the plane reached from there is 81.5° of RAAN away from the LTAN plane.
The RAAN was its only miss, and in the window it reaches its orbit (below).

**What changed** (`src/physics/sim/burns.ts`; six-DOF only, the point mass is untouched).

- *The last shaping burn goes before the trim of an apex outside the band.* This applies when the
  apex is outside the band the orbit is judged on (Soyuz's 617.6 km, 619.0 km with hot staging,
  against 612 km), and the
  shaping burn is the last one and one aimed impulse can fly it: no plane change left, and one pass
  (`aimableShape`, the test the aimed circularisation already used). It is then flown first, at the
  apex, aimed at the target perigee as the lowest altitude of the next revolution. The
  end-of-mission correction (`finalPhysicalCorrection`), which flies for an orbit outside that
  band, then brings the apex down at the perigee. That is one turn to retrograde and none back. The
  conic planner already puts a high apoapsis in this order (`planBurns`). In every other case the
  apex is lowered first, as before. That includes a plane change or a multi-pass burn still to
  fly, and an apex above the planner's band but inside the judged one. In that last case the
  circularisation would leave the apex where it came out, with nothing left to correct it. A
  first version of this change did it anyway, and the Soyuz-2.1b Monte Carlo set at 500 km
  (`tests/heavy/monte-carlo-soyuz21b.test.ts`) ended its runs 500.0 × 508.1–508.9 km instead of
  498.4 × 501.5 km, which widened the perigee's 3σ to 9.1 km against the set's 8 km.
- *The attitude gas is not a planning context* (`rigidOrbitContext`). A tank that runs dry no
  longer makes the coast re-plan.

**Results.** Soyuz-2.1b, 4 t:

| flown | point mass | six-DOF before | six-DOF after |
| --- | --- | --- | --- |
| hot staging (c109f98), in the LTAN window | target orbit, 597.0 × 597.1 km, T+3 631 s | off target, 197.5 × 599.9 km, T+12 234 s (`evt.burnAlignmentTimeout`) | **target orbit, 597.8 × 602.3 km, T+6 448 s**, 1 172 m/s left |
| before hot staging (5a81e6d), in the LTAN window | target orbit, 597.1 × 597.1 km, T+3 563 s | off target, 188.0 × 599.9 km, T+12 157 s (`evt.burnAlignmentTimeout`) | target orbit, 597.9 × 602.2 km, T+6 436 s, 1 119 m/s left |
| before hot staging, at 2026-09-15 12:00 UTC | off target on RAAN only (232.3° against 150.8°), 597.1 × 597.1 km | not re-flown | off target on RAAN only (232.5°), 597.9 × 602.2 km |

Electron to the same orbit takes the same branch (apex 612–625 km). In the six-DOF fleet matrix it
now reaches the orbit 39–45 minutes sooner, and nearer its middle:

| six-DOF fleet row | before | after |
| --- | --- | --- |
| electron/sso/25 | 595.3 × 603.3 km, T+8 847 s | 597.2 × 602.8 km, T+6 517 s |
| electron/sso/50 | 594.9 × 603.1 km, T+8 876 s | 597.3 × 602.7 km, T+6 513 s |
| electron/sso/90 | 595.3 × 601.9 km, T+9 344 s | 598.1 × 601.9 km, T+6 653 s |

The six-DOF fleet matrix and its dedicated missions (`npm run test:sixdof-fleet`, 164 tests, flown
2026-10-01) pass with this change. Nine flights reach the high-apex branch:

- *Six circularise first*, with the apex outside the band: Electron's three SSO rows (619–625 km)
  and its ISS-plane row at 25 % (430.3 km), Long March 2D's 650 kg SSO mission (621.9 km) and this
  mission (619.0 km with hot staging, 618.0 km before it).
- *Three still lower first*, with the apex inside the band: Soyuz-2.1b's LEO and ISS-plane rows
  at 25 % (508.5 and 428.3 km) and Electron's ISS-plane row at 50 % (429.9 km).

The matrix was first flown with all nine circularising first. Re-flown with the final rule, the
three that lower first end as they did before this change: 498.4 × 501.6, 418.4 × 421.6 and
417.4 × 422.1 km. So do the heavy tests that fly Soyuz-2.1b's 25 % LEO row:

- its Monte Carlo set: 25 of 30 runs on target, perigee and apogee 3σ 7.2 and 7.6 km, the same as
  without the change;
- its flexible flight;
- its PEG and IGM flights.

The flexible Long March 2D and Electron flights and Electron's PEG and IGM flights pass with the
final rule too.

Re-flown after hot staging (c109f98), with the final rule, the matrix passes again: 164 tests, the
same nine flights in the same two groups, and the apexes within 0.1 km of the above except this
mission's. The four heavy cases just above pass on that tree too.

None of the others reached that branch; the rows that raise a low apex first fly as they did. No
tank ran dry on a coast with a burn ahead.

**What remains.**

- *The margin is the Fregat's attitude gas.* It reaches its orbit with 0.8 kg of its 60 kg left
  with hot staging, and 0.16 kg before it; the 10 kg aboard after that are the spacecraft's. The
  one turn left costs 24–25 kg. This change
  leaves alone how the coast loop turns a stage this weak, and the 60 kg is an estimate. Either one
  moving could take the mission back off target.
- *The six-DOF ascent still cuts off on the osculating apoapsis.* Under J2 that puts a near-polar
  parking orbit's apex up to 20 km from the insertion apoapsis, and the planner absorbs it with an
  apex correction. Cutting off on the physical apex would change every six-DOF row with an
  elliptical insertion. It is not done here.
- *Both models cut off 3 km under the insertion apoapsis*, by construction of the gate. That is
  inside the band and is not changed.
- *A six-DOF re-plan still reads the osculating apsides* (`replanRemainingBurns`). A coast that an
  operator's command, a separation or an engine failure re-plans starts from the orbit of that
  instant. Only the empty tank, which changes none of those, no longer triggers a re-plan.

Held by `tests/rigid-orbit-planning.test.ts` (the order, and the empty tank) and
`tests/sixdof-fleet/dedicated.test.ts` (the mission).

### Soyuz-2.1a's strap-ons fly a zero-lift turn (six-DOF, audit PHY-01)

*Superseded on 2026-10-01 by the stored programme above. This is what an operator who edits the
six-DOF pitch-over flies in its place.*

**What was wrong.** Soyuz MS-25 in six-DOF handed its steering over to the closed loop in the
usual way, blended in from 12 kPa and complete at 4 kPa. From T+90 s that loop asked for a nose
that ran down to 7° above the horizon while the stack, strap-ons still on, climbed at 45–60°.
The load relief held the command at the edge of the aerodynamic table, 15° from the relative
wind, and the stack pitched down from 59° at T+90 s to 26° at T+120 s, at up to 3.0 °/s, with a
flow angle of 11–14° at 4–6 kPa. At 500 Pa the relief lets go, and after the strap-ons left the stack swung to
25° while the dynamic pressure was still 130–400 Pa. `evt.aeroEnvelopeExceeded` was recorded at
T+123.5 s and 374 Pa, on a crewed flight. PHYSICS.md and IMPLEMENTATION-STATUS had carried it as
"the late first-stage pitch-down" for the guidance work (G01).

**What changed.** Data only, in `guidanceDefaultsSixDof` of `soyuz21a`
(`src/data/vehicles.ts`): the strap-ons fly their pitch programme as a zero-lift gravity turn
from a 6° kick (it was 4°), and the steering closes the loop at a fixed T+140 s
(`closedLoopStart`, the mechanism the Saturn V uses), twenty seconds after the strap-ons leave,
where the air is under 100 Pa and the command turns at the 1 °/s the model allows above the
atmosphere. Until the hand-over the turn holds the launch azimuth (`src/physics/guidance.ts`,
six-DOF only), as the R-7's lateral stabilisation held the stack in its firing plane. The
point-mass programme is unchanged.

**Why the azimuth is held.** Following its own ground track for 140 s, the six-DOF stack let the
wind and its attitude loop turn its plane, and the closed loop, which steers into the plane with
the target inclination through wherever the vehicle is, cannot take that back. Soyuz-2.1a to the
ISS (the quick-start mission, `tests/heavy/delivered-soyuz-wind.test.ts`), RAAN off the target at
spacecraft separation:

| | calm | crosswind | shear |
| --- | ---: | ---: | ---: |
| before (kick 4°, closed loop from ~4 kPa) | 0.32° | 1.05° | 0.96° |
| kick 6°, closed loop at T+140 s, following the ground track | 0.76° | 2.05° | 1.87° |
| **the same, holding the launch azimuth (chosen)** | **0.13°** | **0.14°** | **0.14°** |

The band is 1.5°; the middle row missed it in both winds at the end of the mission (1.9° and
1.7°). Holding the azimuth leaves the flow angle at most 0.7° and moves the other figures below by
under 1 km and 1 s.

**How it was chosen.** Soyuz MS-25 flown in six-DOF, calm, from the pad to spacecraft
separation. Flow angle: from T+20 s until the dynamic pressure is under 100 Pa after max Q.
Altitudes at T+153.3 s (the flown fairing time) and at core separation.

| six-DOF programme | largest flow angle | peak pitch rate after T+60 s | left the aero table | altitudes, km | orbit |
| --- | ---: | ---: | --- | ---: | --- |
| kick 4°, closed loop from ~4 kPa (before) | 14.3° with strap-ons; 24.9° after, at 132 Pa | 3.0 °/s at T+92 s | T+123.5 s, 374 Pa | 94.6 / 182.8 | reached |
| kick 5–7°, closed loop from ~4 kPa | 14.3°; 14.6° | 3.0 °/s | T+306 s, in vacuum | 87.4–83.2 / 172.3–166.5 | reached |
| kick 4°, closed loop at T+122 s | 0.4°; 28.8° | 5.2 °/s | T+127.6 s, 97 Pa | 107.6 / 207.2 | **missed** (perigee −190 km) |
| kick 6°, closed loop at T+122 s | 0.6°; 31.8° | 5.1 °/s | T+127.5 s, 265 Pa | 95.7 / 188.2 | reached |
| kick 6°, closed loop at T+140 s | 0.6°; 0.3° | 1.0 °/s at T+158 s | T+161 s, under 1 Pa | 97.1 / 199.7 | reached |
| **the same, holding the launch azimuth (chosen)** | **0.6°; 0.5°** | **1.0 °/s at T+158 s** | **T+162 s, under 1 Pa** | **97.1 / 199.1** | reached |
| kick 7°, closed loop at T+140 s | 0.6° (1.9° at max Q); 0.3° | 1.0 °/s | T+161 s, under 1 Pa | 95.8 / 196.6 | reached |
| kick 7.5°, closed loop at T+140 s | — | — | — | — | **broke up** at max Q (T+58 s) |
| kick 6°, turn limit 1 °/s, closed loop at T+140 s | calm 0.6°; crosswind 31.6°, shear 35.0° at hand-over | 4.0–4.7 °/s in wind | | calm 93.1 / 190.5 | reached |

- **The second row** is why the altitudes do not decide it. A larger kick with the old
  hand-over brings both nominal altitudes to about the edge of tolerance, by flying the same 14° at 5–10 kPa
  and the same 3 °/s pitch-down. That is F5's point-mass dive again: a good altitude from an
  attitude the vehicle cannot fly.
- **The kick.** 4° with the late hand-over lofts the core out of reach of its orbit. Above 7°
  the programme's 0.5 °/s turn limit holds the nose above a turn that wants to fall faster, the
  flow angle grows through max Q, and at 7.5° the stack diverges at 36.6 kPa. 6° keeps 1.5° of
  margin to that and 1.2° of flow angle at max Q (36.7 kPa, under the 40 kPa placard). Lifting the
  turn limit instead (last row) lowers the calm trajectory but lets a crosswind or shear flatten it
  until the air is still thick at the hand-over.
- **The hand-over.** At T+122 s, just after the strap-ons, the air is still a few hundred
  pascals and the closed loop swings the stack 30° at 5 °/s. By T+135–140 s it is under 100 Pa.
- **The chosen programme, elsewhere.** Crosswind and shear (the reference winds): at most 0.6°
  with the strap-ons and 0.5° after, 1.0 °/s, 93.7–94.7 / 190.9–193.3 km. Payloads of 3 t and
  7.43 t (the rating) from Baikonur, 4 t to SSO from Plesetsk, 6 t to 240 km from Vostochny: at
  most 0.7°, 1.0 °/s, the table left at T+161.7–162.1 s under 1 Pa, every orbit reached.

The criteria were the flow angle, the pitch rate, the table and reaching orbit; the altitudes
were looked at and did not decide it. So this is a choice of programme on physical grounds, not a
value fitted to the flight.

**What it costs.** The six-DOF core now separates 199.2 km up against the nominal 157 km, 16 km
further out than before (the table above, §3 Results). Both altitudes were outside tolerance
before and are now, so `tests/heavy/validation-timelines.test.ts` lists the same rows. A flatter
zero-lift turn would need more authority at max Q than the model's R-7 has; the real strap-ons
also steer with an air vane each, which the model does not have, so that is one place to look.
It was held by `tests/rigid-soyuz-strapon-turn.test.ts` (flow angle under 2°, pitch rate under
1.5 °/s, the table left only under 10 Pa, the strap-ons on the flown clock), which became
`tests/rigid-soyuz-programme.test.ts` with the stored programme; the plane by the delivered-orbit
matrix in the reference winds.

**Found in passing, not changed.** In the crosswind and shear reference winds every Soyuz
programme, old and new, records `evt.aeroEnvelopeExceeded` at T+0: the wind across the pad
before the stack has any speed gives a flow angle near 90° at 33 Pa.

## 4. Ten more flights: published timelines

Found 2026-09-26. Primary sources were used where one exists. Where the timeline was planned
before flight, the table says so; only H-IIA F50's is as flown. The same tolerances apply. Speeds
are graded only where the source states the frame, which here is PSLV's "inertial velocity".
Long March 2D, 3B/E and 5, Vulcan and Starship are not included. Either nothing
reachable gave a flight-specific timeline with its payload, or the only source was third-hand.
Soyuz-2.1b was left out too until 2026-12-28, although one of its launch kits, with the times and the payload, had been read in November for the Structure section.

| flight | source | kind |
| --- | --- | --- |
| **Atlas V 551, Juno**, 2011-08-05, SLC-41, 3 625 kg | [ULA mission booklet](https://www.ulalaunch.com/docs/default-source/news-items/av_juno_mob.pdf); payload mass from Wikipedia | primary, planned. Juno went to Earth escape; the model flies its standard GTO from SLC-40, which does not change the first stage. |
| **PSLV-XL C52 / EOS-04**, 2022-02-14, FLP, 1 735.6 kg to 529 km, 97.5° | [ISRO mission brochure](https://www.isro.gov.in/media_isro/pdf/Missions/pslv-c52-eos-04-v4.pdf), with altitudes and inertial velocities | primary, planned |
| **H3-22S F3 / ALOS-4**, 2024-07-01, LP2, ~3 t to 613 km, 97.9° | [JAXA launch plan](https://www.jaxa.jp/press/2024/04/files/20240426-1_01.pdf), with altitudes; its speeds do not state a frame | primary, planned |
| **H-IIA 202 F50 / GOSAT-GW**, 2025-06-29, ~2.6 t to 666 km, 97.03° | [JAXA/MHI flight results to MEXT](https://www.mext.go.jp/content/20250703-mxt_uchukai01-000043486_000002.pdf) | primary, **as flown** |
| **Vega-C VV25 / Sentinel-1C**, 2024-12-05, Kourou, 2 286 kg to ~700 km, 98.19° | Arianespace/Avio launch kit (newsroom.arianespace.com, VV25) | primary, planned |
| **Proton-M / Briz-M, Telstar 14R**, 2011-05-20, Baikonur 39, ~5 000 kg to GTO | [ILS mission overview](https://www.ilslaunch.com/wp-content/uploads/2018/09/T-14R-Mission-Overview-final.pdf) | primary, planned |
| **Falcon Heavy, Arabsat-6A**, 2019-04-11, LC-39A, 6 465 kg | SpaceX timeline via [Spaceflight Now](https://spaceflightnow.com/2019/04/10/launch-timeline-for-falcon-heavys-second-flight/) | secondary, planned |
| **Angara-A5 flight 2**, 2020-12-14, Plesetsk 35, 2 406 kg | [RussianSpaceWeb](http://www.russianspaceweb.com/angara5-flight2.html), cross-checked by Spaceflight Now | secondary, planned |
| **Soyuz-2.1b / Fregat ST27** (OneWeb), 2020-02-06, Baikonur 31, 5 689 kg to about 450 km, 87.4° | [Starsem launch kit](https://www.starsem.com/news/images/ST27-launch-kit_EN.pdf), pp. 9 and 10 (times) and p. 11 (orbits, in a drawing) | primary, planned |
| **Soyuz-2.1b / Fregat ST29** (OneWeb), 2020-12-18, Vostochny, 5 810 kg to the same orbit | [Starsem launch kit](https://www.starsem.com/news/images/ST29-launchkit-EN.pdf), the same pages | primary, planned |

The code is in `tests/validation/reference-data.ts`. The pinned disagreements are in
`tests/validation/timelines.test.ts` (point mass) and `tests/heavy/validation-timelines.test.ts`
(six-DOF). The point-mass model agrees on 60 of these 87 rows, the six-DOF model on 58 (2026-12-31; 53 and 51 before F21 and F22). Without
Soyuz-2.1b's sixteen, which came last, that is 46 and 44 of 71, where it was 41 and 39 when F14's fairing rule was made, and 39 and 37 before it.
The counts are of the two tests as they stand. The tables of Atlas V, PSLV-XL, H3, H-IIA and Falcon Heavy below are older than the model that the tests fly. On the first three some rows agree or miss otherwise now (§10), so that the tables alone would count 58 and 56; on the last two the same rows agree and miss but Falcon Heavy's second-stage ignition, which agrees since 2026-12-31 (§10), with times up to 12 s off those below.

### Results

**Atlas V 551 Juno (planned)**

| milestone | unit | published | point mass | six-DOF | tolerance |
| --- | --- | ---: | ---: | ---: | ---: |
| maxQ time | s | 46.4 | 41.8 (−10 %) | 42.1 (−9 %) | ±4.6 |
| srbSep time | s | 104.0 | 97.1 (−7 %) | 97.2 (−7 %) | ±10.4 |
| fairing time | s | 204.9 | 156.7 (−24 %) ✗ | 151.2 (−26 %) ✗ | ±20.5 |
| beco time | s | 267.2 | 250.2 (−6 %) | 250.7 (−6 %) | ±26.7 |
| sep time | s | 273.2 | 253.2 (−7 %) | 253.7 (−7 %) | ±27.3 |
| mes1 time | s | 283.2 | 263.2 (−7 %) | 263.7 (−7 %) | ±28.3 |

**PSLV-XL C52 / EOS-04 (planned; speeds inertial)**

| milestone | unit | published | point mass | six-DOF | tolerance |
| --- | --- | ---: | ---: | ---: | ---: |
| glSep time | s | 69.9 | 69.2 (−1 %) | 69.3 (−1 %) | ±7.0 |
| glSep altitude | km | 26.9 | 35.0 (+30 %) ✗ | 35.1 (+30 %) ✗ | ±5.0 |
| glSep speed | m/s | 1304 | 1234 (−5 %) | 1234 (−5 %) | ±135 |
| alSep time | s | 92.0 | 94.2 (+2 %) | 94.3 (+2 %) | ±9.2 |
| alSep altitude | km | 48.0 | 66.7 (+39 %) ✗ | 68.7 (+43 %) ✗ | ±8.2 |
| alSep speed | m/s | 1866 | 1433 (−23 %) ✗ | 1581 (−15 %) ✗ | ±192 |
| ps1Sep time | s | 109.7 | 107.3 (−2 %) | 107.4 (−2 %) | ±11.0 |
| ps1Sep altitude | km | 68.9 | 83.0 (+20 %) ✗ | 87.9 (+28 %) ✗ | ±11.3 |
| ps1Sep speed | m/s | 2143 | 1512 (−29 %) ✗ | 1604 (−25 %) ✗ | ±219 |
| ps2Ign time | s | 109.9 | 108.3 (−1 %) | 108.4 (−1 %) | ±11.0 |
| heatShield time | s | 150.3 | 121.6 (−19 %) ✗ | 115.8 (−23 %) ✗ | ±15.0 |
| heatShield altitude | km | 115.5 | 99.7 (−14 %) | 99.7 (−14 %) | ±18.3 |
| heatShield speed | m/s | 2381 | 1543 (−35 %) ✗✗ | 1586 (−33 %) ✗✗ | ±243 |
| ps2Sep time | s | 262.5 | 257.1 (−2 %) | 257.3 (−2 %) | ±26.2 |
| ps2Sep altitude | km | 237.0 | 208.7 (−12 %) | 235.5 (−1 %) | ±36.6 |
| ps2Sep speed | m/s | 4033 | 4066 (+1 %) | 3902 (−3 %) | ±408 |
| ps3Sep time | s | 493.6 | 386.4 (−22 %) ✗ | 386.8 (−22 %) ✗ | ±49.4 |
| ps3Sep altitude | km | 450.7 | 245.9 (−45 %) ✗ | 280.7 (−38 %) ✗ | ±68.6 |
| ps3Sep speed | m/s | 5815 | 6289 (+8 %) | 6033 (+4 %) | ±587 |
| ps4Cutoff time | s | 1020.4 | 846.2 (−17 %) ✗ | 870.8 (−15 %) ✗ | ±102.0 |
| ps4Cutoff altitude | km | 534.0 | 198.0 (−63 %) ✗✗ | 256.1 (−52 %) ✗✗ | ±81.1 |
| ps4Cutoff speed | m/s | 7592 | 7878 (+4 %) | 7805 (+3 %) | ±764 |

**H3-22S F3 / ALOS-4 (planned)**

| milestone | unit | published | point mass | six-DOF | tolerance |
| --- | --- | ---: | ---: | ---: | ---: |
| srbSep time | s | 116.0 | 109.4 (−6 %) | 109.5 (−6 %) | ±11.6 |
| srbSep altitude | km | 44.0 | 44.9 (+2 %) | 46.3 (+5 %) | ±7.6 |
| fairing time | s | 210.0 | 201.6 (−4 %) | 176.1 (−16 %) ✗ | ±21.0 |
| fairing altitude | km | 120.0 | 105.3 (−12 %) | 100.4 (−16 %) ✗ | ±19.0 |
| meco time | s | 303.0 | 319.3 (+5 %) | 319.6 (+5 %) | ±30.3 |
| meco altitude | km | 278.0 | 156.6 (−44 %) ✗ | 171.7 (−38 %) ✗ | ±42.7 |
| stageSep time | s | 311.0 | 322.3 (+4 %) | 322.6 (+4 %) | ±31.1 |
| stageSep altitude | km | 296.0 | 157.6 (−47 %) ✗✗ | 172.6 (−42 %) ✗ | ±45.4 |
| seli1 time | s | 324.0 | 327.3 (+1 %) | 327.6 (+1 %) | ±32.4 |
| seli1 altitude | km | 324.0 | 159.2 (−51 %) ✗✗ | 174.1 (−46 %) ✗✗ | ±49.6 |
| seco1 time | s | 985.0 | 690.9 (−30 %) ✗ | 698.6 (−29 %) ✗ | ±98.5 |
| seco1 altitude | km | 613.0 | 200.0 (−67 %) ✗✗ | 200.0 (−67 %) ✗✗ | ±93.0 |

**H-IIA 202 F50 / GOSAT-GW (as flown)**

| milestone | unit | published | point mass | six-DOF | tolerance |
| --- | --- | ---: | ---: | ---: | ---: |
| srbSep time | s | 124.0 | 107.1 (−14 %) ✗ | 107.1 (−14 %) ✗ | ±12.4 |
| fairing time | s | 266.0 | 250.1 (−6 %) | 250.0 (−6 %) | ±26.6 |
| meco time | s | 400.0 | 390.6 (−2 %) | 390.7 (−2 %) | ±40.0 |
| stageSep time | s | 408.0 | 396.6 (−3 %) | 396.7 (−3 %) | ±40.8 |
| seli time | s | 417.0 | 402.6 (−3 %) | 402.7 (−3 %) | ±41.7 |
| seco time | s | 916.0 | 760.4 (−17 %) ✗ | 762.2 (−17 %) ✗ | ±91.6 |

**Vega-C VV25 / Sentinel-1C (planned)**

| milestone | unit | published | point mass | six-DOF | tolerance |
| --- | --- | ---: | ---: | ---: | ---: |
| p120Sep time | s | 142.0 | 136.1 (−4 %) | 136.1 (−4 %) | ±14.2 |
| z40Sep time | s | 272.0 | 254.1 (−7 %) | 254.1 (−7 %) | ±27.2 |
| fairing time | s | 304.0 | 267.1 (−12 %) ✗ | 267.1 (−12 %) ✗ | ±30.4 |
| z9Sep time | s | 428.0 | 418.8 (−2 %) | 418.9 (−2 %) | ±42.8 |

**Proton-M / Briz-M Telstar 14R (planned)**

| milestone | unit | published | point mass | six-DOF | tolerance |
| --- | --- | ---: | ---: | ---: | ---: |
| maxQ time | s | 62.0 | 56.4 (−9 %) | 56.6 (−9 %) | ±6.2 |
| sep12 time | s | 120.0 | 119.0 (−1 %) | 118.8 (−1 %) | ±12.0 |
| sep23 time | s | 327.0 | 328.8 (+1 %) | 328.6 (0 %) | ±32.7 |
| fairing time | s | 347.0 | 341.2 (−2 %) | 341.0 (−2 %) | ±34.7 |
| sep3b time | s | 582.0 | 573.6 (−1 %) | 573.4 (−1 %) | ±58.2 |

**Falcon Heavy Arabsat-6A (planned)**

| milestone | unit | published | point mass | six-DOF | tolerance |
| --- | --- | ---: | ---: | ---: | ---: |
| maxQ time | s | 69.0 | 48.1 (−30 %) ✗✗ | 47.9 (−31 %) ✗✗ | ±6.9 |
| beco time | s | 150.0 | 134.0 (−11 %) ✗ | 134.0 (−11 %) ✗ | ±15.0 |
| boosterSep time | s | 154.0 | 136.0 (−12 %) ✗ | 136.0 (−12 %) ✗ | ±15.4 |
| meco time | s | 211.0 | 184.2 (−13 %) ✗ | 184.2 (−13 %) ✗ | ±21.1 |
| stageSep time | s | 215.0 | 187.2 (−13 %) ✗ | 187.2 (−13 %) ✗ | ±21.5 |
| ses1 time | s | 222.0 | 191.2 (−14 %) ✗ | 191.2 (−14 %) ✗ | ±22.2 |
| fairing time | s | 247.0 | 204.7 (−17 %) ✗ | 164.9 (−33 %) ✗✗ | ±24.7 |
| seco1 time | s | 528.0 | 513.0 (−3 %) | 517.9 (−2 %) | ±52.8 |

Measured with the data change of F11 below. Before it, side-booster cut-off came at T+122.7 s,
MECO at T+174.0 s (six-DOF 174.2 s), max Q at T+51.3 s and fairing jettison at T+180.2 s
(six-DOF 147.3 s).

**Angara-A5 flight 2 (planned)**

| milestone | unit | published | point mass | six-DOF | tolerance |
| --- | --- | ---: | ---: | ---: | ---: |
| stage1Cutoff time | s | 206.0 | 206.6 (0 %) | 206.6 (0 %) | ±20.6 |
| stage1Sep time | s | 209.0 | 209.6 (0 %) | 209.6 (0 %) | ±20.9 |
| stage2Cutoff time | s | 323.0 | 325.2 (+1 %) | 325.4 (+1 %) | ±32.3 |
| stage2Sep time | s | 326.0 | 328.2 (+1 %) | 328.4 (+1 %) | ±32.6 |
| stage3Ign time | s | 328.0 | 330.2 (+1 %) | 330.4 (+1 %) | ±32.8 |
| fairing time | s | 340.0 | 342.2 (+1 %) | 342.4 (+1 %) | ±34.0 |
| stage3Cutoff time | s | 746.0 | 747.0 (0 %) | 747.1 (0 %) | ±74.6 |
| brizSep time | s | 748.0 | 749.0 (0 %) | 749.1 (0 %) | ±74.8 |

Measured on 2026-12-25 with the published masses, engine programme and separations (F17). The programme and the delays between
the events are taken from this same plan, so only the three cut-offs are a check: they say when the tanks run dry. On the masses
alone the core had cut off at 310.6 s, and on the round figures before them at 330.6 / 330.8 s.

The Proton-M and Angara-A5 fairing rows are measured with the jettison rule of F14, and Proton-M
with the thrusts and masses of F21 (2026-12-29). Before F21 its rows were max Q 52.2 / 52.4 s, which missed, sep12 113.7 / 113.6 s, sep23 331.6 / 331.5 s,
fairing 342.6 / 342.5 s and sep3b 576.6 / 576.7 s. On the heating placard and the earlier loads the
Proton rows were max Q 50.4 / 50.5 s, sep12 111.6 / 111.4 s, sep23 327.6 / 327.7 s, fairing
174.6 / 151.0 s and sep3b 572.6 / 572.9 s; Angara's fairing was 301.6 / 256.2 s, and its
third-stage cut-off and Briz-M separation 727.3 / 743.1 s and 730.6 / 746.3 s before the fairing
rule and its six-DOF kick (F14).

**Soyuz-2.1b / Fregat ST27, from Baikonur (planned)**

| milestone | unit | published | point mass | six-DOF | tolerance |
| --- | --- | ---: | ---: | ---: | ---: |
| boosterSep time | s | 118.0 | 118.1 (0 %) | 118.1 (0 %) | ±11.8 |
| fairing time | s | 290.0 | 290.0 (0 %) | 290.0 (0 %) | ±29.0 |
| coreSep time | s | 288.0 | 287.6 (0 %) | 287.6 (0 %) | ±28.8 |
| blokISep time | s | 563.0 | 562.2 (0 %) | 562.2 (0 %) | ±56.3 |
| fregatIgn time | s | 623.0 | 622.2 (0 %) | 622.2 (0 %) | ±62.3 |
| fregatCutoff time | s | 874.0 | 933.5 (+7 %) | 944.4 (+8 %) | ±87.4 |
| insertion perigee | km | 132.9 | 200 (+50 %) ✗✗ | 200 (+50 %) ✗✗ | ±20.9 |
| insertion apogee | km | 417.9 | 440 (+5 %) | 440 (+5 %) | ±63.7 |

**Soyuz-2.1b / Fregat ST29, from Vostochny (planned)**

| milestone | unit | published | point mass | six-DOF | tolerance |
| --- | --- | ---: | ---: | ---: | ---: |
| boosterSep time | s | 118.0 | 118.1 (0 %) | 118.1 (0 %) | ±11.8 |
| fairing time | s | 215.0 | 215.0 (0 %) | 215.0 (0 %) | ±21.5 |
| coreSep time | s | 288.0 | 287.6 (0 %) | 287.6 (0 %) | ±28.8 |
| blokISep time | s | 562.0 | 562.2 (0 %) | 562.2 (0 %) | ±56.2 |
| fregatIgn time | s | 622.0 | 622.2 (0 %) | 622.2 (0 %) | ±62.2 |
| fregatCutoff time | s | 929.0 | 924.1 (−1 %) | 935.6 (+1 %) | ±92.9 |
| insertion perigee | km | 142.9 | 200 (+40 %) ✗ | 200 (+40 %) ✗ | ±22.4 |
| insertion apogee | km | 419.9 | 440 (+5 %) | 440 (+5 %) | ±64.0 |

Measured on 2026-12-29, with what F22 changed. Both are plans and not measurements. Five rows of each check the sequence only: the strap-ons', the core's, the third stage's and the fairing's times and the Fregat's lighting are the
model's own inputs, from Arianespace's manual for launches from Kourou and, for the fairing, from these two kits. "Insertion" is the first orbit after the ascent. The kits do not say what their heights are
counted from. They are taken as above 6 371 km, since ST27's drawing has a = 6 821 km for "approx. 450 km", and are given here above the equatorial radius, 7 km less; counted from there the same rows would miss. What misses, and what these rows were before, is in F22.

### Findings

**What agrees.**

- **Soyuz-2.1b:** the end of the Fregat's first burn, 1 % early to 8 % late, and the apogee it leaves, 5 % high, are inside the tolerances on both plans and are not inputs, though the Fregat's 2 500 kg was chosen on these two flights and Metop-C's. The perigee misses, and the rest is an input (F22).
- **Angara-A5:** the three cut-offs are within 1 % of flight 2's plan. The other times follow from them by the plan's own delays (F17).
- **Atlas V 551, Proton-M and H-IIA 202:** the staging times are within 7 % (Atlas V and Proton)
  and 3 % (H-IIA, as flown).
- **PSLV-XL:** the second-stage separation agrees in time, altitude and inertial speed.
- **Falcon Heavy:** SECO-1 is within 4 %.

**F11. Falcon Heavy's first stages cut off 11–13 % early.** Side-booster cut-off comes at
T+134.0 s against 150 s, and the core at T+184.2 s against 211 s, with everything after shifted
the same way. It was 18 % (T+122.7 s and T+174 s) before two data changes, applied 2026-09-27:

- *Published masses.* The side boosters are Falcon 9 first stages (Wikipedia's "Falcon Heavy":
  "three Falcon 9 derived cores"; SpaceX builds "a Falcon 9 first stage or Falcon Heavy side
  booster" on one line), and the core's tanks are a Falcon 9 first stage's. All three now carry
  F1's published 410.9 t (409.0 t, the FAA's, since 2026-12-29: S20-LV §20), and the side boosters its 22.2 t empty mass. The core keeps its 28 t
  empty mass as an estimate, since none is published for the reinforced core. The lift-off
  stack comes to 1 420.3 t against the published 1 420 t; it was 1 381.5 t.
- *Falcon 9's max-Q bucket* (22 kPa, 75 %). The model's Falcon Heavy had none and peaked at
  34 kPa. Falcon Heavy Demo 1's webcast telemetry (the same dataset as §2, Block 3 hardware, so
  used for this and nothing else) shows the vehicle throttled down from T+38 to T+72 s and the
  dynamic pressure on a 20–23 kPa plateau, peak 22.9 kPa. With the bucket the model peaks at
  23.7 kPa.

The masses alone moved cut-off by 5 s (T+127.6 s), the bucket another 6 s. The pitch kick was
measured too (1.5° to 7°) and moves these times by about a second. What is left is the throttle
schedule of each core: burning 410.9 t at full thrust takes about 150 s, so a side booster that
cuts off at 150 s and still flies home, and a core that burns to 211 s and lands on a drone
ship, must both throttle deeper and longer than the model's (the core to 55 % from T+20 s; 50 % since 2026-12-31, §10).
SpaceX does not publish that schedule, and Arabsat-6A is the only Block 5 Falcon Heavy flight
here, so it is not fitted. NASA's cut-off times of four other flights give levels for it; tried on 2026-12-25 and not entered, because the heaviest
payloads lose a landing or their orbit with them (§10). The disagreement list is unchanged, and max Q moved 3 s earlier
(T+48 s against 69 s): a q-limited plateau puts the peak where the plateau starts.

**F12. PSLV-XL's first stage flies too steep.** The following comparison is historical.
The W-L run in [§10](#10-re-running) lost the factor-2 vehicle before separation.
In the original run, at first-stage separation the model was at
1 512 m/s inertial against 2 143 m/s (−29 %), and 14 km higher. The stage and strap-on masses
agree with ISRO's brochure (139 t, 6 × 12.2 t), and so do the burn times. The second stage makes
up the speed (4 066 m/s against 4 033 at its separation). The real flight then climbs to 451 km
before the fourth stage lights; the model parks at 200 km, as in F6.

This was first put down to the thrust curve: the model flies every solid motor as a linear
taper about its published mean (PHYSICS.md §10). Measured on 2026-09-28, the curve is not the
cause:

- *The shape moves the impulse, not the total.* Flown with the S139's and the PSOM-XLs' peak
  factor at 1 (flat), at the shipped 1.43 / 1.53 and at 2, the stack gets the same ideal delta-v
  to T+107 s, 2 882–2 894 m/s. It reaches PS1 separation at 1 578, 1 515 and 1 494 m/s: all
  about 600 m/s short, and within 84 m/s of each other
  (`tests/validation/pslv-first-stage.test.ts`). The shipped peak also agrees with the published
  one: 3 400 kN × 1.43 = 4 862 kN against the S139's 4 847 kN maximum (Wikipedia, "S139
  Booster"). No published thrust-time curve was found for either motor. (Since 2026-12-23 both fly
  1.2, an estimate: at ignition the peak put C54 and C61 1.2 km too high at T+25 s.)
- *The loss is in the trajectory.* The real flight gains 1 691 m/s by PS1 separation, so its
  losses are about 1 200 m/s; the model's are about 1 800 m/s. It climbs almost vertically
  (pitch 86–87° up to T+60 s) and is at 35 km by T+70 s, where the real vehicle was at 27 km.
  Once the dynamic pressure falls below 12 kPa, closed-loop guidance takes over and pitches the
  thrust down to 10–20° while the velocity still points about 70° up. Between T+70 and T+92 s
  the thrust turns the velocity rather than adding to it: 180 m/s gained for 600 m/s of ideal
  delta-v.
- *The pitch programme moves it.* A 25–30° kick instead of 1.5° puts the first-stage rows inside
  tolerance: 1 899–1 934 m/s at PS1 separation, 63–66 km. But the second stage then flies far too
  flat, 155–161 km at PS2 separation against 237 km. The real PSLV lofts through its second and
  third stages, as H3 does (F13). Matching it means reshaping the ascent profile as a whole,
  fitted on several PSLV-XL flights and checked on others, not on C52 alone. That is not done
  here. (Since 2026-12-24 the kick is 24° and the closed loop plans on every stage left: the model
  is at 67 km and 1 889 m/s at PS1 separation, and the pitch-down to 10–20° described above is
  gone. The later stages still park at 200 km. See [§10](#the-ascent-planned-on-the-whole-burn-2026-12-24).)

**F13. H3 flies a far flatter first stage than JAXA's plan.** JAXA's plan reaches MECO at 278 km
and 3.6 km/s (frame not stated). The model reaches 157 km and 5.9 km/s. The gap is much larger
than any frame difference (about 0.4 km/s). The stage data agree with JAXA's table: 224.5 t,
2 942 kN, SRB-3 134.4 t. The real first stage lofts steeply and spends the difference on
gravity, and its second stage then burns for 661 s where the model's burns for 364 s. This is
guidance, not propulsion. (The ascent the app searches for since 2026-12-23 flies the loft: on
2026-12-24 it reaches MECO at 248 km and T+300 s, and SECO at 613 km and T+947 s for 985.)

**F14. Fairing jettison: two operators' rules applied, two placard vehicles still early.** On a
heating placard the model drops the fairing where the free-molecular heating falls to
1 135 W/m². At first it did that on these flights:

| vehicle | model, point mass / six-DOF | published |
| --- | --- | --- |
| Atlas V | 157 s / 151 s | 205 s |
| Proton-M | 175 s / 151 s | 347 s (after second-stage separation) |
| Angara-A5 | 302 s / 256 s | 340 s |
| Falcon Heavy | 205 s / 165 s | 247 s |
| H3, six-DOF only | 176 s | 210 s |

Measured on 2026-09-28, the heating the model has at each published time spans 25 to 950 W/m²
(Electron 950, H3 638, Angara 342, Falcon Heavy 146, Atlas V 58, Proton 31, PSLV-XL 25). No single
lower threshold fits all of them, so the placard itself was not changed. What the operators'
documents say instead:

- *Proton-M and Angara-A5 are timed to the sequence, not to heating.* ILS's Proton Mission
  Planner's Guide (Rev. 7, 2009, §2.3.1) has the third stage lighting at 338 s and "PLF jettison
  typically at 348 s", and says jettison times "are constrained to occur so that fairing
  hardware will impact in designated areas" (§2.4.2); the 1 135 W/m² figure is only a ceiling.
  ILS describes Angara-A5's as "at the initial phase of Stage III operation", ten seconds after
  the core separated on the first flight (23 December 2014). Both now fly that rule,
  `fairing.sepAfterIgnition`: ten seconds after the Proton third stage lights, nine after the
  URM-2 did (it lit a second after separation; since F17 it is flight 2's own 12 s after it lights). The rule comes from the operator's guide and
  from Angara's first flight; Telstar 14R and Angara flight 2 are the check. Proton comes off at
  T+342.6 / 342.5 s against 347 s (−1 %; T+341.2 / 341.0 s since F21), Angara at T+341.6 / 341.8 s against 340 s (T+342.2 / 342.4 s since F17, whose plan is that flight's). The Proton
  row is not fully independent of the guide's 348 s, since the model's third stage lights at
  332.6 s, near the flight's 327 s, but it is timed by the model's own staging.
- *The early jettison had been hiding a Proton shortfall.* Carrying the 2 t fairing to T+339 s
  instead of T+175 s costs about 110 m/s, and on its earlier stage data Proton-M no longer took
  90 % of its GTO rating (6.2 t) to orbit. Those data were short: the first and second stages
  carried 419.4 t and 156.1 t of propellant, with no source, against the published 428.3 t and
  157.3 t (Wikipedia, "Proton-M"). With the published loads the row flies again, with 425 m/s
  to spare, and every Telstar 14R row moves towards the flight (table above). The crew-ship
  flight (7.15 t, beyond the stack on the guidance of then) showed that the insertion floor did not cover a
  stack that never reaches SECO: it broke up at T+1 448 s instead of ending as an abandoned
  insertion. The floor now applies during the ascent once the first stage has gone (PHYSICS.md
  §6, "The insertion floor"); it ends at T+1 458 s.
- *And a six-DOF coast that could not reach its apex.* Angara-A5 to low orbit (6.1 t, six-DOF
  with PEG or IGM) now cuts its URM-2 off at 200.5 km, a kilometre past a 201.6 km apex, with a
  −602 km perigee. The next apoapsis is a revolution away through the Earth, the J2 coast
  prediction reported the impact and the mission ended there with the Briz-M full. With the
  placard the same cut-off came before the apex. The sequencer now burns at once when that
  prediction fails on a suborbital state, and the flight reaches its orbit at T+4 251 s.
- *And a six-DOF ascent that was already short.* Angara-A5 to the sun-synchronous preset (6.1 t,
  six-DOF) stopped reaching orbit: the Briz-M, burning from a suborbital cut-off, sank into the
  air during its first burn and the insertion was abandoned at 76 km with 3.1 km/s aboard. The
  sequencer was not the cause (keeping its thrust at or above the horizon changed nothing): the
  six-DOF ascent handed the Briz-M 257 m/s less than the point mass does (7 094 m/s at 250 km
  against 7 351 m/s at 190 km), which the placard's earlier jettison had been covering. As for
  Atlas V, the rigid body cannot hold the angle of attack the point mass pitches over at. A
  six-DOF kick (`guidanceDefaultsSixDof`) of 4–8° was swept on that case and 8° chosen, as the
  one leaving the most delta-v; it brings the held-out cases, low orbit at 25 % and the transfer
  orbit at 25, 50 and 90 %, to within 20 m/s of the point mass's remaining delta-v, where they
  had been up to 255 m/s short. No flight data was fitted: Angara's published timelines give
  times only, and every flight-2 row stays inside its tolerance.
- *Atlas V's criterion is a 3-sigma one.* ULA jettisons "when the 3-sigma free molecular heat flux
  falls below 1,135 W/m²" (Atlas V Launch Services User's Guide, Rev. 11, 2010, §2.3), on a
  dispersed atmosphere and trajectory. The model evaluates the same number on the nominal
  atmosphere, so it jettisons earlier. The guide's typical 500-series timelines put it at 206–212
  s, but for the 521, not the 551, so no time was applied. Falcon Heavy is in the same position.
  H3 agrees in point mass and is early only in six-DOF, where the trajectory differs.

One fixed jettison time (`fairing.sepTime`) also does not match these flights: H-IIA's 245 s against F50's 266 s
(inside tolerance). Vega-C's 220 s, against VV25's 304 s, had no source; it is a rule of the manual's now, five seconds after the
Zefiro 9 lights, and comes at T+267 s. VV26, VV27 and VV28 had theirs at T+283, 279 and 286 s, 11 to 12 s after the Zefiro 40's separation;
VV25 waited 32 s.

**F15, closed on 2026-12-25. Vega-C's second and third stages separated 15–17 % early**, at T+231 s against 272 s and
T+357 s against 428 s. VV25's kit gives only separation times, and could not say whether the real stages burn longer or coast. Avio's
manual (Issue 1, September 2025) gives the burn times too, which are the app's: they coast, 25 s and 38 s with the spent motor on, and 8 s before the
Zefiro 9. With those coasts the two are 7 and 2 % early (§10).

**F16. H-IIA's SRB-A separation comes at T+107 s against 124 s as flown (−14 %), and SECO at
T+760 s against 916 s (−17 %).** MECO agrees within 2 %.

**F17. Angara-A5's stages were 1.2 to 3.1 t too light at cut-off, and its URM-2 carried 1 t too much propellant.** The app
flew round figures without a source. The environmental impact statement of a launch on Angara-A5 (2023, in Russian; its
tables 1.1 to 1.7, [PDF pages 24 to 31](https://mirniy.ru/engine/download.php?id=15257)) prints the launcher's mass tables,
and they close to the kilogram. Applied on 2026-12-24 at the owner's word:

| each, kg | propellant before | now | of it, working + the rest that is burnt | left at cut-off before | now | of it, structure + the rest |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| strap-on URM-1 (four) | 128 800 | 128 777 | 127 861.5 + 916 before liftoff | 9 000 | 11 184 | 9 800 + 1 383.5 |
| core URM-1 | 128 800 | 128 564 | 127 455 + 1 109 before liftoff | 9 000 | 12 143 | 10 640 + 1 503 |
| URM-2 | 35 800 | 34 819 | 33 707 + 1 112 beyond the guarantee reserve | 4 000 | 5 202 | 4 390 + 812 |

"The rest" of what is left is the guarantee reserve, the residuals, the engine's fill and the gas in the tanks. A stage in this
model burns from its ignition to its last usable kilogram, so what it spends before liftoff counts as propellant and what it
cannot use counts as dry mass. The statement keeps the URM-2's 1 112 kg in its mass at cut-off, as a load beyond the guarantee
reserve, and gives no reason. Counting it as propellant, to burn when a launch needs it, is this project's reading.

The same tables give the RD-191 pair (196 and 212.6 tf, 310.7 and 337.4 s), the RD-0124A (30 tf, 359 s), and 5.2 t to a transfer
orbit with a Briz-M (the app had 5.4 t).

*The engines and separations.* On the masses alone the strap-ons parted 10 s before flight 1's and the core 19 s before it. The
RD-191s were cut off at full thrust, the core went to 30 % and back in a step, and the stages parted a second after cut-off. All of
that is published, and since 2026-12-25 it is flown (`StageSpec.finalThrust`, `throttleWithBoostersRamp`, `throttleUpAfterBoosters`):

| from liftoff | published | where |
| --- | --- | --- |
| core from 100 to 30 % | T+44 to 51 s | the plan of flight 2; *Novosti Kosmonavtiki* 02/2015 has T+47 s on flight 1 |
| strap-ons down to 38 % in 8 s, held 3 s, cut off | T+200 to 211 s on flight 1 | *Novosti Kosmonavtiki* 02/2015 |
| strap-ons part 3 s after cut-off; core back to 100 % | T+209 s; T+214 to 220 s | the plan of flight 2 |
| core parts 3 s after cut-off, the URM-2 lights 2 s later, the fairing goes 12 s after that | T+326, 328 and 340 s | the plan of flight 2 |

The core is given the strap-ons' final thrust stage: it is the same module, but only its bench firings are published with one
(in a thesis on this engine's control, Moscow Aviation Institute, 2015), and without it the core cuts off 4 s earlier. The times are inputs now, so what is left to
compare is when the tanks run dry: T+206.6 s for the strap-ons, 325.2 s for the core and 747.0 s for the URM-2, where the plan
of flight 2 has 206, 323 and 746.

The closed loop has to know it too. Its plan of the burn ahead ([PHYSICS.md](PHYSICS.md) §5.1) first took the core as back at full thrust the moment the
strap-ons ran dry, and the Briz-M's tank as kept: until T+210 s it had the core dry at T+310 s, and it put the Briz-M 390 m/s short with 2.6 t on top.
The plan, and the one PEG and IGM fly, now count the programme, the final thrust stage and the tank, and have the core dry within a second of when it is, from
the first time they are asked. The climb is a little steeper for it: with one turn for every payload flight 1's core cut-off was 6 % too high where it had been 3 %, 0.2 t more reached each of the
app's three orbits and 0.1 t less the high transfer orbit below. It was not taken back for that: a flight checks the model here, it does not choose it.

*The pitch-over, from the drop zones.* The statement's table 1.8 draws the area each spent stage falls in: 870 and 2 318 km from the
pad and, by the centre it gives, 8 257 km; 120, 160 and 400 km long. A stage may fall end-on or tumbling, and both were flown, with the vehicle on the statement's own
launch (180.9 × 196.9 km at 63.4°, the 1 112 kg left in the URM-2, and the 24.0 t head of its table 1.2, which is 1 830 kg of payload on the app's Briz-M). Distance past the zone's centre along its length, km:

| turn | strap-ons, ±60 | core, ±80 | URM-2, ±200 |
| --- | ---: | ---: | ---: |
| 0.30 °/s | +49 to +83 | +13 to +67 | −321 to −227 |
| 0.32 °/s | +52 to +86 | +27 to +82 | −121 to −20 |
| **0.33 °/s, flown** | +53 to +88 | +34 to +89 | −9 to +97 |
| 0.34 °/s | +55 to +90 | +41 to +96 | +114 to +224 |
| 0.45 °/s, as it was | +54 to +95 | +110 to +170 | +2 109 to +2 292 |
| 0.33 °/s in six-DOF, kick of 7° | +53 to +88 | +34 to +89 | −24 to +81 |

The shorter distance of each pair is the tumbling stage's. 0.33 °/s is the fastest turn that puts the URM-2 inside its zone both ways; slower turns
leave less propellant. The core and the strap-ons are inside theirs tumbling; end-on they come down 9 and 28 km past the edge. The strap-ons
hardly tell the turns apart: no kick from 2.5 to 5° at 0.30 to 0.36 °/s brings them in end-on. Across the track the strap-ons and the URM-2 are inside,
and the core is 3 to 7 km outside (28 to 32 km from the axis, where the zone is 50 km wide).

*The turn goes by the payload.* The first version of this change flew that one rate with every payload, and the model then took 4.7 t to the orbit for which 5.2 t is published (below).
Looking for the rest led here; how much each rate takes is given with it, so that it shows what was chosen and why. The zones do not change with the payload: the statement sends
launches to geostationary orbit down the same route into the same zones (PDF p. 31), and the launch to a transfer orbit that it describes too (p. 67). Every 100 kg
more on top brings the URM-2 down about 100 km shorter, so a heavier payload may turn faster and a lighter one has to turn slower. It also means that the second decimal of a rate is
only as good as the head mass. The same launch was flown with other payloads, in steps of 0.01 °/s (`VehicleSpec.turnRateByPayload`; URM-2 along its zone, ±200 km):

| payload | fastest turn that keeps the URM-2 inside both ways | flown | URM-2 on the turn flown |
| ---: | ---: | ---: | ---: |
| 10 kg | 0.19 °/s | 0.18 °/s | −117 to −8 |
| 100 kg | 0.19 °/s | 0.19 °/s | −52 to +58 |
| 300 kg | 0.21 °/s | 0.21 °/s | +14 to +127 |
| 500 kg | 0.23 °/s | 0.22 °/s | −65 to +44 |
| 1 000 kg | 0.27 °/s | 0.26 °/s | −54 to +53 |
| 1 500 kg | 0.31 °/s | 0.31 °/s | +78 to +187 |
| 1 830 kg | 0.33 °/s | 0.33 °/s | −9 to +97 |
| 2 000 kg | 0.35 °/s | 0.35 °/s | +63 to +170 |
| 2 500 kg | 0.39 °/s | 0.39 °/s | +47 to +152 |
| 2 750 kg | 0.41 °/s | 0.41 °/s | +17 to +120 |
| 3 000 kg | 0.44 °/s | 0.41 °/s | −207 to −113 |
| 5 200 kg, to the high transfer orbit below, the URM-2 burnt dry | 0.51 °/s (0.52 drops it 1 100 km short, 0.53 loses the vehicle) | 0.41 °/s | −107 to −47 |

All rows but the last keep the statement's 1 112 kg in the URM-2, as the launch behind the zones does. The app burns them, and with 0.3 to 3 t on top the stage then flies on to 1 250 to 3 700 km past the
centre: the zones say how fast the launcher turns, not where the app's own URM-2 falls.

The app flies a straight line that is at most 0.01 °/s under the fastest turn: 0.18 °/s with nothing on top, 0.41 °/s from 2 750 kg. It stops there because of dispersed flights, not the
zone. A stack that turns fast is nearly level while it still has the strap-ons on, and one a little short of thrust then falls back into the air. 5.2 t
was flown to the high transfer orbit as a point mass, with the engines, the masses and the air density of a Monte Carlo run ([PHYSICS.md](PHYSICS.md) §2l; a point mass has no wind), one set of 100 flights at each rate to T+3 000 s (the two late ones at 0.41 °/s on to 9 000):

| turn | the dispersed flights with 5.2 t | the most that reaches the high transfer orbit undispersed, in steps of 0.1 t |
| ---: | --- | ---: |
| 0.33 °/s | one sinks slowly and gives its insertion up at T+1 738 s; 23 more have no parking orbit by T+3 000 s | 4.8 t |
| 0.40 °/s | none lost; one takes over 3 000 s | 5.1 t |
| **0.41 °/s, flown** | none lost; two take over 3 000 s, and one of them is still on its way after 9 000 s | 5.1 t |
| 0.42 °/s | none breaks up; one falls back to 75 km and gives its insertion up at T+922 s; two take over 3 000 s | 5.1 t |
| 0.43 °/s | two break up | 5.2 t |
| 0.45 °/s | of 48, two break up and one gives up | 5.3 t |

At 0.48 °/s seven of 48 are lost. A hundred flights do not settle the last hundredth: with two more sets, flown by the review, none of 300 is lost at 0.40 °/s, one at 0.41 and three at 0.42. So the rate flown is
one on which about one flight in 300 is lost, on the edge of where more are. That margin is this project's, not a limit of the vehicle that anyone has published; it was not taken for the payload, which would
have asked for 0.43 °/s. The strap-ons and the core fall as they do in the first table, end-on up to
31 and 42 km past the edges of their zones with 2 to 3 t. The six-DOF flies the same rates with its kick of 7°: its URM-2 falls 120 to 20 km short of the centre
with 2.5 t. From 3 t on the stage falls short of its zone at the rate flown, and from about 4 t at any rate; nothing is published for such a launch.

*The Briz-M's tank.* The Briz-M carries 14.6 of its 19.8 t of propellant in a ring tank that it drops when it is empty
([RussianSpaceWeb](http://www.russianspaceweb.com/briz.html); the statement names the tank too), 1 000 kg
(GCAT's stage list, "Briz-M DTB"). The app kept it aboard to the end. `StageSpec.dropTank` lets it go, on Angara-A5; Proton-M's Briz-M has the same tank
and drops it since F21.

*What it was checked with.* No figure was chosen to meet these; the drop zones above were not used again. The 5.2 t are no independent check all the same: missing them is what led to the turn by payload, and the dispersed flights
carry that payload to that orbit. "Masses only" is the same vehicle before the programme, the pitch-over and the tank. The payloads are the point mass's, in steps of 0.1 t, and in all three columns with F18 mended, a fault of the
app's transfer burns that came up here (with the fault, "masses only" took 4.7 t to the high transfer orbit, and nothing reached the geostationary one).

| check | published | before F17 | masses only | now |
| --- | ---: | ---: | ---: | ---: |
| flight 1 at T+211.3 s, its strap-ons' cut-off: height and speed | 90.4 km, 3 049 m/s | −16 %, +4 % | −10 %, +7 % | +1 %, +1 % |
| the same at T+327.9 s, its core's cut-off | 161.7 km, 4 807 m/s | −7 %, +8 % | −1 %, +5 % | +5 %, +1 % |
| the same at T+738.4 s, its URM-2's separation | 215.9 km, 7 144 m/s | −1 %, +6 % | −1 %, +6 % | 0 %, +3 % |
| Briz-M to 5 500 × 35 786 km at 25°, payload | 5.2 t | 6.2 t | 5.1 t | 5.1 t (4.8 t with the tank kept); 5.0 t in six-DOF |
| Briz-M to geostationary orbit, payload | 2.8 t | 2.3 t | 2.2 t | 2.7 t; 2.6 t in six-DOF |
| the three stages alone to 200 km at 63.1° from Plesetsk, payload | 24.5 t | 27.5 t | 24.4 t | 23.8 t |
| table 1.2's head of 24.0 t, flown to page 67's parking orbit (180.9 × 196.9 km at 63.4°; that the two belong to one launch is our reading): left in the URM-2 beyond its reserves | 1 112 kg | 3 750 kg | 516 kg | 21 kg |

The heights and speeds of flight 1 (six-DOF, read at the flight's own clock times) are
[RussianSpaceWeb's](http://www.russianspaceweb.com/angara5_flight1.html), taken from the broadcast's animation, not telemetry.
Its list has two more heights, at T+332.9 s (164.8 km) and as the fairing goes at T+345.1 s (170.7 km): the model is 5 and 6 % above them, its widest miss.
The last speed is the flight's own: its URM-2 burnt 400.5 s where the plan of flight 2 has 418 and the model 417, and stopped short of an orbit
with propellant aboard. How much is not published, so it is not flown.

The orbit behind the 5.2 t (perigee 5 500 km, 25°, 1 499 m/s from the geostationary orbit) is
[RussianSpaceWeb's](http://www.russianspaceweb.com/angara5.html); the app's own transfer orbit, 250 km up and at the launch's plane, takes
much less, and 6.4 t reach it. The point mass puts 5.1 t on it with 82 kg of propellant left, and 5.15 t with 7 kg; 5.2 t end 210 km below the perigee as the Briz-M runs dry. In six-DOF 5.0 t arrive with 42 m/s left; 5.1 t end 160 km below the perigee and 0.4° off the plane.
With 0.33 °/s for every payload it takes 4.8 t (4.7 before F18): the climb is too steep for so heavy a payload, and the weak Briz-M has to make that good. The 2.8 t is table 1.1's, and flight 2 carried 2.4 t there. The two three-stage rows fly an ascent the app searches for them ([PHYSICS.md](PHYSICS.md) §5.3), so the pitch-over does not
touch them; throttling down before the cut-off and the later separations cost them 0.6 t.

*Where the rest of the payload is.* The same vehicle was flown on the best ascent that an optimiser found (written for this, outside the
app, on the app's air, drag and thrust; it repeats the app's flights within 1.3 m/s and 0.41 km at the URM-2's cut-off). No figure of the vehicle was moved:

| | published | the app | the best ascent within the app's load limit (q·α of 2 100 Pa·rad) |
| --- | ---: | ---: | ---: |
| three stages to 200 km at 63.1°, the orbit the app's flight ends on (177 × 200 km) | 24.5 t | 23.8 t | 24.45 t |
| the same, to a circle of 200 km | 24.5 t | 23.7 t (reckoned) | 24.3 t |
| Briz-M to 5 500 × 35 786 km at 25° | 5.2 t | 5.1 t (point mass) | 5.5 t (reckoned) |

So the figures of F17 carry the 5.2 t with room and fall 0.05 to 0.2 t short of the 24.5 t; the rest is the app's steering. How much of it a real vehicle takes is
open: that ascent sits on the load limit for 100 s, with nothing left for wind or a weak engine, and with the angle of attack held to 3° above 1 kPa three stages take 23.7 t. Nor is there one published figure:
the statement has 24.5 t to 200 km at 63° (table 1.1); the maker's page in 2017 gave 24 t from Plesetsk and 24.5 from Vostochny; and the head of the maker, Khrunichev, gave the
rocket as it is 22.3 t the same year, without the orbit or the site ([kosmolenta.com, 25 August 2017](https://kosmolenta.com/index.php/1097-2017-08-25-angara-payload-revealed), which quotes both).
The model's 23.8 t lies between them. From Vostochny, at 51.7°, it takes the 24.5 t.

*What does not close, or was not taken.*

- The RD-191's "main mode" of 185 and 201.6 tf in the same tables, 5 % under its rating: when it is used is not published, so
  the model keeps the rating.
- The 1 112 kg themselves: on the statement's launch the model has 21 kg left where the statement has 1 112 (last row above), and the best ascent the optimiser found leaves about 370. The
  same page has the third stage fall in its usual zone and, a sentence on, leave the orbit and burn up; its table 1.8 has the zone 8 257 km out, and that is what was used.
- The model burns 6.3 t before liftoff where the statement has 4.8, and does not carry the 0.6 t that is vented in flight or run
  through the URM-2 before it lights: it leaves the pad 2.2 t lighter (760.3 t for 762.4). On three stages the 1.5 t burnt too early costs about
  0.03 t of payload and the 0.6 t not carried gains about 0.09.
- The URM-2's published 421 s of burn does not follow from its load at 30 tf and 359 s: that is 403 s for the working load and
  417 s for what the model burns.
- Table 1.1 prints 212.6 tf as the RD-191's thrust on the ground; table 1.6 has it in vacuum, with 196 on the ground, and that
  pair closes by mass flow, so it is the one flown. The text's launch mass, 773 t (p. 22), is not the tables' either: 762.4 t at
  liftoff, 767.2 t filled.
- The fairing is 2 000 kg in the mass table and 2 280 kg, 17.7 m long, in the statement's section 1.2.3 (the 14S746). The app
  keeps 2 000 kg and 15 m, shared with Proton-M; the 280 kg are worth about 0.1 t of payload to 200 km.
- The Briz-M keeps the app's 19 800 kg of propellant, the figure of ILS's Proton guide too. The statement has the same mass
  filled (22.16 t) but at most 18.8 t in the tanks, and the burns published for flights 1 and 2 add up to about 18.8 and 18.5 t. It moves little: with 18.8 t in the
  app's Briz-M the model takes 5.3 t to the high transfer orbit, being lighter under the URM-2, and 2.6 t to geostationary orbit. Both figures of the statement together would make the stage a ton heavier empty, and then
  neither flight's payload (2.0 and 2.4 t) reaches geostationary orbit, as both did. Proton-M's Briz-M has its own figures since F21 (2 500 kg empty, for 2 370 here).
- The final thrust stage: *Novosti Kosmonavtiki* 02/2015 names none for flight 1's core, and gives the URM-2 one of 2.5 s at T+730.9 s without its level. The core
  keeps the strap-ons', which costs 65 kg on three stages; the URM-2 has none.
- The app launches to the lowest plane the pad gives (62.98° for a transfer orbit), 0.2 to 0.4° under the statement's, so there its stages
  fall beside the published zones, not in them.
- The statement's mixture ratios (2.75 for the RD-191; 2.50 by the URM-2's tanks) and the RD-0124A's ±4.5° stay at the six-DOF
  model's estimates, 2.6 and 4°; so do the drawn lengths (the statement has 28.2 m along the strap-ons and 8.1 m for the URM-2).

*What it moves.* A Briz-M sits on the three stages in every flight of the app, and they carry less under it: at most 6.4 t to
the 500 km preset (10.0 t before F17, on the same ascent plan with the pitch-over it had then) and 3.5 t to the sun-synchronous one
(7.0 t), by the fleet's own rule of a first orbit by T+1 900 s.
Six-DOF takes 6.2 t to 500 km and loses 6.3; to the other it takes 3.4 t and loses 3.5. Nothing is published for either orbit, so these are the model's alone. The fleet's row of 6.1 t
to the sun-synchronous orbit is lost in both flight models (`angaraa5/sso/25`, tests/fleet-harness.ts); the one to 500 km is delivered as before. The transfer orbit flies as before to 90 % of its
rating, and to 6.4 t (§10 has every row, before and after). The six-DOF keeps a kick of its own ([PHYSICS.md](PHYSICS.md) §5.2).

**F18. Burns that turn the plane were not flown at the node.** The burn at the apoapsis turns the plane only where the apoapsis lies on the equator, so a transfer that needs it has
to start at a node. The planner asks for that, [PHYSICS.md](PHYSICS.md) §6 says so, and since the ascent plan a slightly elliptic parking orbit is flown so
([S20-LV](development/plan/S20-LV.md) §15). On a round one, below an eccentricity of 0.001, the wait was dropped along with the apsides, which are the part that is not defined there: the burn was lit at once. A review of F17 found it on
2026-12-25. Four things are changed in `src/physics/sim/burns.ts`:

1. A transfer from a round orbit waits for the node too (`scheduleNextBurn`). A trim that leaves the orbit round, to an eccentricity of 0.001, does not: its plane change goes to a node whatever it does. Made to wait as well,
   Soyuz-2.1b with 3 100 and 3 150 kg from Plesetsk to the 550 km shell at 53° leaves a round 541 km and comes to the node with an osculating apoapsis of 566 km. Its trim cuts off at once, and the mission ends 10° off the plane.
2. When the node ahead is too near to centre the burn on it, the burn goes to the other one, half a revolution on. Within a minute of a node it used to be lit at once, and further out it waited a whole revolution.
3. The change of the plane itself goes to the node beside the apoapsis when the orbit is nearly round: an eccentricity up to 0.02, the apoapsis within 30° of the node, and more of the plane to turn than of the
   orbit to round. A trim of 3 or 4 m/s at 35 700 km leaves the apoapsis 2 to 15° from the node. With the first change alone the plane was then turned there: Long March 3B/E kept 5.3 of its 23° in six-DOF, and a third
   burn six hours later ran dry on them. The review of the first change found that.
4. A burn that cuts off at once no longer ends a mission whose plane is still to be turned (`replanRemainingBurns`). The rule is there for a trim that is planned again and again and moves nothing; the plane change after it
   was dropped with it. Angara-A5 with 5.1 t to the orbit of the ISS stopped 1° off its plane by it, with 2 280 m/s left.

It bears on three kinds of flight:

- Angara-A5 and Proton-M park at 200 km, on a round orbit, and left it wherever the ascent had ended, Angara-A5 at 45 to 47° north.
- Atlas V, Vulcan, Long March 3B/E and 5, H3 and H-IIA have propellant to spare and park at 200 or 250 × 2 000 km. They leave at the perigee, as planned, 19 to 26° north, and their burn at the apoapsis
  turns the plane by 1.5 to 8° only; the rest is left to a second change at 35 700 km. The trim of 3 or 4 m/s before that one was lit at once, cut off at once, and ended the point-mass flight there with 1 600 to 3 400 m/s
  left. The trim is now flown at the node, and the second change at the next one. The detour itself is as it was: Atlas V spends 1 585 and then about 1 300 m/s where one burn takes 1 833
  from an apoapsis over the equator (§5). It is the planner's choice for every vehicle that parks so high and is left open here.
- Flights to a low orbit whose plane is not the launch's, from Plesetsk, Vostochny and Vandenberg to the ISS and to the 53° shell: the plane is turned at the node beside the apoapsis.

Point mass, from each vehicle's first site to geostationary orbit, with an inert payload:

| vehicle, payload | before | now |
| --- | --- | --- |
| Angara-A5, 2 042 kg (flight 1, in Watch) | 35 602 × 35 715 km at 30.9° | 35 695 × 35 697 km at 0.0° |
| Angara-A5, 2 600 kg | 32 780 × 35 660 km at 25.5° | 35 715 × 35 716 km at 0.0° |
| Proton-M, 1 730 kg | 23 598 × 35 813 km at 20.3° | 35 714 × 35 715 km at 0.0° |
| Atlas V 551, 2 230 kg | 35 603 × 35 719 km at 24.7° | 35 716 × 35 724 km at 0.0° |
| Vulcan, 2 900 kg | 35 584 × 35 719 km at 21.0° | 35 715 × 35 724 km at 0.0° |
| Long March 3B/E, 1 380 kg | 35 597 × 35 718 km at 22.8° | 35 717 × 35 733 km at 0.0° |
| Long March 5, 3 500 kg | 35 578 × 35 716 km at 18.2° | 35 712 × 35 718 km at 0.0° |
| H3, 1 000 and 2 000 kg | 24.1 and 23.7° off the plane | 0.0° |

With half of their transfer-orbit rating Proton-M, Atlas V and Long March 3B/E and 5 still miss: they run dry on the way now, the last three on that detour, where those three used to stop 18 to 24° off the plane with
propellant left. Vulcan arrives with half of its rating and 23 m/s left. H-IIA 202 does not arrive with 1 230 kg either: it runs dry at 13.8°, and used to stop at 24.2° with propellant left. Ariane 64, whose pad is 5° from the equator, moves by minutes.
Angara-A5 to the orbit of GPS arrives as before, with 2.6 t an hour sooner and with 150 m/s more left, with 5.2 t 48 minutes later.

Flown from every pad of every vehicle but Starship to ten orbits with six payloads each (1 980 flights, point mass), 78 flights move: to geostationary orbit those of the vehicles above, from Vostochny and Vandenberg too;
Angara-A5's to the orbit of GPS, to the ISS and to the 53° shell; Soyuz-2.1b's heaviest from Plesetsk to these two and from Vostochny to the ISS; and those of Atlas V and Vulcan, and Falcon 9's heaviest, from Vandenberg to the ISS,
whose plane is 1.4° below the lowest one flown from there. 24 of them reach an orbit now that they missed, and none misses one that it reached. All 222 rows of the fleet matrix and every
other flight in Watch fly the same as a point mass; in six-DOF only the flights named below were flown.

Of the lessons' flights one moves, 13.1 (Proton-M with 1 t to geostationary orbit): it arrived before too, with propellant to spare, at 35 693 × 35 696 km after 22 h, and arrives now at 35 677 × 35 679 km after 16. Its period is 1 430.65 min, so the lesson takes an
answer within 7 min instead of 5, which is what keeps the sidereal day (1 436.07) right and the solar day (1 440) wrong. (Since F21 it arrives at 35 664 × 35 666 km, 1 429.98 min, and the lesson holds with 0.9 min to spare.)

A Monte Carlo run, always six-DOF, was given up as lost after 30 h, where Proton-M needs 37 h to geostationary orbit with 2 t and 76 h with the catalogue's communications satellite, which finishes on its own engine. It is followed
for 96 h now (110 h since F21), and so is the mission in the check behind "the rocket's standard ascent misses this orbit", which stopped after 6 h.

In six-DOF, which is what the app opens on, it cost Angara-A5 and Proton-M their orbit. The other five trimmed at once there too, but their flights went on to the second change and arrived, and they arrive as before:

| vehicle, payload, six-DOF | before | now |
| --- | --- | --- |
| Angara-A5, 2 042 kg (flight 1) | 31 264 × 35 712 km at 15.9°, the Briz-M dry | 35 681 × 35 681 km at 0.0°, 484 m/s left |
| Proton-M, 2 000 kg | 23 386 × 35 841 km at 23.7°, the Briz-M dry | 35 713 × 35 713 km at 0.0°, 489 m/s left |
| Atlas V 551, 3 000 kg | 35 714 × 35 717 km at 0.0°, 378 m/s left | 35 715 × 35 719 km at 0.0°, 385 m/s left |
| Vulcan, 2 900 kg | 35 715 × 35 718 km at 0.0°, 1 340 m/s left | 35 712 × 35 715 km at 0.0°, 1 346 m/s left |
| Long March 3B/E, 1 380 kg | 35 716 × 35 724 km at 0.0°, 406 m/s left | 35 716 × 35 724 km at 0.0°, 411 m/s left |
| Long March 3B/E, 1 700 kg | 35 718 × 35 724 km at 0.0°, 122 m/s left | 35 717 × 35 724 km at 0.0°, 126 m/s left |
| Long March 5, 3 000 kg | 35 716 × 35 718 km at 0.0°, 1 130 m/s left | 35 715 × 35 717 km at 0.0°, 1 133 m/s left |
| H3, 2 000 kg | 35 717 × 35 719 km at 0.0°, 1 348 m/s left | 35 712 × 35 715 km at 0.0°, 1 350 m/s left |

The heaviest that Angara-A5 takes there in six-DOF is 2.6 t, with 63 m/s left; 2.7 t run dry 0.2° off the plane.

*Left open.* A transfer that has no plane to turn and an argument of the perigee to meet has the same fault, and keeps it: from a round orbit it is lit at once. Angara-A5 with 1 t and Proton-M with 1.5 t reach the Molniya
preset with their perigee at 140 and 91° where it asks for 270. The app does not judge the argument and says that the orbit is reached. Waiting for it would move every flight of these two to a transfer orbit.

Two more kinds of flight ended off their plane with propellant left, before and after this change, because the burn that turns it is not flown at a node; the first is mended since (F22), the second is not. Soyuz-2.1b from Plesetsk ended 7 to 10° off the plane of the 53° shell with 1.3 to 1.5 t
and with 4.15 to 4.7 t, and 10 to 11° off the plane of the ISS with 2.8 to 2.9 t and 3.25 to 4.1 t, with as much as 3.6 km/s left (steps of 50 kg from 1.3 to 4.9 t; from 4.15 t up it ran dry on the way to the ISS, but for 4.75 and 4.8 t); in six-DOF with 3 t to the ISS. Either the apoapsis of its nearly round orbit lay
80 to 90° from the node, beyond the 30° of the third change, or the trim of the apex ahead of the plane change found no solution and the mission ended there. And a launcher that parks at 200 × 2 000 km and goes on to an
elliptic orbit has its apoapsis away from the equator, and turns its plane there by a few tenths of a degree at a time: Falcon Heavy from the Cape with 6.3 t to 318 × 26 932 km at 15.7° ends at 27.8° with 3.2 km/s left. The review of this change found both.

**F19. The setup panel called payloads that fly beyond the rocket.** Before a launch the panel flies a mission that looks marginal as far as its first orbit, as a point mass in either flight model
because a rigid flight takes the page many seconds. With a mission set to six-DOF it flew the point mass on the rigid body's guidance: a body swings into its kick and has a wider one, 7° against
3.5° for Angara-A5, and a point mass on 7° breaks up. So the panel, which opens on six-DOF for this vehicle, refused every payload above 1.3 t to a transfer orbit and offered to lighten it, where the
rocket delivers 5 t and more. The review of F17 found it; the release before this change refused every payload. The builder's review and the satellite designer's list of rockets asked the same way. The probe now
flies the point mass's own guidance (`probeForVerdict`, `src/physics/autotune.ts`). An operator's kick keeps its share of the vehicle's, and takes the time that a kick of that size takes: with 2.6 t the six-DOF flight at kicks of 3.5, 4.5, 5.5 and 6.5° makes its
first orbit at T+1 029, 1 008, 989 and 969 s, and the probe at T+1 017, 997, 974 and 948 s. No flight changes, only what the panel says of it. Of the vehicles in the fleet's matrix the only other one with a kick
of its own for six-DOF is Soyuz-2.1a, whose probe now follows its stored pitch programme. On all nine of its rows the probe reaches an orbit as before,
0.3 to 2.8 s sooner, and the verdicts are the same.

What the probe cannot see is a body that its own kick breaks up. On Angara-A5 it happens to agree: with 2.6 t kicks of 14, 16 and 20° break up in either model, and 12 and 13° are refused though the six-DOF flight survives them.
On Soyuz-2.1a it does not: a kick of 8° or more with 3.5 t, 7° with 6.9 t, against its own 6°, loses the six-DOF flight, and the panel calls it flyable, as it did before. An operator's value that puts Soyuz's stored programme
aside puts it aside in the probe as well, also where it is the point mass's own (0.3 °/s with a crew of 7 150 kg: both run dry). A launch whose crew escapes on the way up counts as in no orbit; it counted as in one.

**F20. Angara-A5 without an upper stage (S20-LV, LV-4), and a Δv that ran a throttled core dry.** `angaraa5leo` is the three stages of F17 with nothing on top: the
same masses, engines, engine programme, separations and fairing (`tests/angara-a5-three-stages.test.ts` holds them equal). Its URM-2 burns once, as on every flight published, and its
payload stays where that burn ends or goes on by itself. **It has not flown so.** The five Angara-A5 launched to the end of 2026 had a Briz-M (three), a Persei or an Orion on top, and no flight plan, no heights and no
drop zones of the three stages alone were found. So no flight of it can be compared; its payload can:

| to a circle of 200 km | published | the app, point mass | six-DOF |
| --- | ---: | ---: | ---: |
| from Plesetsk at 63° | 24.5 t (the statement of F17, table 1.1); 24 t (the maker's page, 2017, without an inclination) | 23.7 t | 23.5 t |
| from Vostochny at 51.9° | 24.5 t (the maker's page, 2017, without an inclination) | 24.55 t | 24.5 t |
| no orbit or site given | 22.3 t (the head of the maker, 2017) | | |

The heaviest payload that ends on target in calm air, in steps of 0.05 t (0.25 t in six-DOF). The sources are F17's. No figure was moved to meet them: what is short from Plesetsk is
the 0.05 to 0.2 t that F17 has open, and the turn below.

*The turn.* With a Briz-M the rate goes by the payload, to drop the URM-2 in its zone. Here the URM-2 reaches orbit, and what is left of F17's rule is its other half, the fastest turn on which no dispersed flight is lost: 0.41 °/s.
It holds here too. Of 100 flights with dispersed engines, masses and air density (point mass, one seed) all 100 end on target with 10, 22 and 23 t from Plesetsk and with 23 t from
Vostochny; 87 do with 23.5 t from Plesetsk (7 miss, 6 fall back) and 98 with 24 t from Vostochny. At 0.33 °/s 43 of 100 did with 23 t from Plesetsk, most of the others running dry; at 0.45 one of 100 was lost with 22 and with 23 t, and at 0.50, 11 and
16 were (measured before the Δv below was mended, which moves no flight to 200 km). The kick is F17's, 3.5° and 7° in six-DOF. The zones published for the core and the fairing were
not used: they are those of a launch with 24 t of Briz-M and satellite on the three stages, on a plane of 63.4°. On that launch's own orbit and with that mass on top the core stays in them up to 0.32 °/s, or 0.39 if it tumbles,
so this vehicle's core falls beyond them. Where it would fall in truth is not published.

*What it does not reach.* The app's 500 km, sun-synchronous and, from Vostochny, station orbits lie above what one burn ends on ([PHYSICS.md](PHYSICS.md) §6), so a payload without an engine is left on 200 × 497 km or 200 × 597 km with 0.1 to 2.9 km/s
in the URM-2, and the panel says so. Circles of 200 to 300 km are reached; 300 km from Vostochny only with 0.7 t or more, because the engine's tail-off carries a lighter stack to 288 × 319 km. These rows of the fleet are excluded with that reason, and 22.1 t to the sun-synchronous orbit because the tanks run dry. The communications satellite (5.5 t) and the crew ship
(7.15 t) go on by themselves and reach 500 km. A page on the engine says that the Angara study of 1998 had it start twice ([lpre.de](http://www.lpre.de/kbkha/RD-0124/)); no published flight has a second burn.

*The Δv.* The model's own sum of what is left (`deltaVRemaining`: the readout in flight, the panel's verdict, the planner's choice of a first orbit, the Build section's table) burnt a core at full thrust beside its
strap-ons, also one that is throttled back there. Two launchers have such a core, Angara-A5 (down to 30 % from T+44 to T+51 s) and Falcon Heavy (55 % from T+17.5 s). In the sum it ran dry with the strap-ons and their empty casings were carried
on nothing; in flight Angara's has half its propellant left when they go, and Falcon Heavy's a third (four tenths with its boosters coming home). On the three stages the sum was short by 610 m/s with 24.5 t and by 960 with nothing on top (18 t: 680), so the panel called 18 t to 200 km beyond the rocket, where the flight takes 23.7 t. It now counts
the seconds of full flow under the throttle (`coreTimeBeside`, `src/physics/vehicle.ts`), which gives Angara-A5 / Briz-M 440 to 630 m/s more and Falcon Heavy 250 to 410, or 410 to 610 with its boosters coming home, and so do the Build section's figures and its warning of a high acceleration. With 22 t it leaves the core 67.9 t at the
strap-ons' cut-off, and the flight leaves 67.3 t. §10 has what moved.

*The panel's verdict.* It refused a stack that burns once as soon as its margin on paper fell under the reserve of 150 m/s, which is where the last tenths of a tonne that do fly stand. Its check flight now decides: a stack that it brings
to the orbit asked for gets a caution, with what it has left. A caution also says when a check flight ends in an orbit that is not this one, with no burn to come, and when it has too little left to get there. The least way from where it ends is worked out (`orbitGap`), and a flight spends more: of 1,269 flights of 16 rockets that had it in their tanks,
907 spent up to 25 m/s more, 350 up to 94, where a kick stage goes far, and three light payloads of Angara-A5 / Briz-M up to 247, with more than 3,000 to spare; the nine that missed had 13 m/s or less over it. So the caution comes with less than 100 m/s over the least way, and names both figures. What the check flight says goes before a shortfall on paper.

Where the payload's own engine has to finish the way, the caution says that it can miss.
That is so where the rocket's last stage runs dry before the orbit: of 261 such missions, on twelve rockets, 171 arrive, and no share of burning time tells them from the others. It is also so behind a stage that burns once, when the payload has more than a fifth of a revolution of burning
ahead: such a burn is flown in passes, and the plane and the perigee move between them. Of 186 such missions of `angaraa5leo` with the catalogue's satellites, to 310 to 17,000 km, 65 of the 66 under that share arrive, 68 of the 86 between it and a whole revolution and 11 of the 34 above. To the geostationary orbit
the panel speaks of the plane instead, from every pad off the equator.

And a rocket whose core is held back beside its strap-ons is always check-flown, whatever its margin on paper: the sum that was too low had by chance sent most of Falcon Heavy's lost missions to that check, and the right one would have
called 32 to 36 t to 500 km ready with its boosters coming home, where the flight is lost. `angaraa5leo` to 200 km from Plesetsk is ready to 22 t, a caution to 23.7 t and refused from 23.75 t.

Checked on 601 missions of the three vehicles flown to their end (circles of 200 to 800 km, 200 × 1,000 km, the app's presets, an inert payload, the crew ship and four satellites with engines, both pads, Falcon Heavy with and without its boosters
coming home): all 255 called ready arrive, and of the 146 refused none does but three over the published rating. On a grid of 0.8 % of the rating, 15,488 missions of Angara-A5 / Briz-M and Falcon Heavy, the 80 called ready with less than 220 m/s over the least way were flown, and all arrive; of 1,148 of `angaraa5leo` called ready,
inert and with the catalogue's spacecraft, 1,145 do, and three with a satellite's own engine end a few kilometres off. Beside these, two were found that are called ready and do not arrive: `angaraa5leo` from Plesetsk to 500 km with 4 t under the weather satellite's engine, 2 km under the band, and Falcon Heavy with its boosters
coming home and 21.7 t to 200 km, on 190 × 211 km with 1,235 m/s left. And Soyuz-2.1a is not check-flown under 90 % of its rating, so the panel calls the Earth-observation satellite to the sun-synchronous orbit ready on it, and it misses, as before. (Since 2026-12-31 the rocket that cannot burn again is check-flown there, and the panel says that the satellite's own engine has to finish the way and can miss it, or that it is too weak for it: §9, *The verdict on a satellite's own engine*, and §10, *A low circle is corrected after the cut-off, and what the setup panel calls ready*.)

*Seen on the way.* Angara's kerosene engines had the plume of Proton's hypergolic ones, because the drawing told them apart by a specific impulse under 340 s and the RD-191 has 337. The line is at 330 s now, between Proton's 327 and Angara's 337.
In six-DOF the URM-2 has jets for roll only, as before, so after its cut-off nothing holds its nose. Left as it was, on eight of the fifteen vehicles with strap-ons: for the last 0.7 to 3 s before they
separate, empty, the Δv readout has the core carry them to its end, and shows 2,000 to 4,000 m/s too little at half the rated payload (from 1,300 near the full one to 8,200 with next to nothing on top).

**F21. Proton-M was too strong below its Briz-M, which kept its empty tank. Mended on 2026-12-29.** Two errors that hid each other. 14.6 of the Briz-M's 19.8 t of propellant are in an auxiliary tank around the core, and ILS's guide for Proton-M
([Rev. 7, 2009](https://www.ilslaunch.com/wp-content/uploads/pdf/Proton-Mission-Planners-Guide-Revision-7-LKEB-9812-1990.pdf), §2.3.2 and p. A-4) has it jettisoned "following depletion". The app dropped it on Angara-A5 (F17) and kept it here, so the 3.25 t that the guide rates
to geostationary orbit ran dry. Dropped, and nothing else changed, it takes 3.50 t there; but the two transfer orbits, where the model was 7 and 8 % over the guide already, go to 14 and 13 %. What made it too strong was below:

- *The first stage's thrust.* The RD-276 was flown at 1 745 and 1 915 kN, with no source. It is 1 671 and 1 832 ([lpre.de](https://www.lpre.de/energomash/RD-253/index.htm), 170.4 and 186.8 tf); the guide has 10.0 and 11.0 MN for the six (p. A-2). 4.3 % less.
- *The propellant that is never burnt* was burnt. A Proton-K's first and second stage fall with 4 876 and 1 520 kg aboard ([Tomsk Polytechnic University, 2015](https://earchive.tpu.ru/jspui/bitstream/11683/16475/1/conference_tpu-2015-C105-024.pdf), p. 61), and the guide says that
  Proton-M's are made to "reduce residuals by 50 %": half of each, 2 440 and 760 kg, counts as dry mass now. (The first stage falls with some 3.3 t: it is let go in the instant its engines are cut off, and what their tail-off would have burnt goes with it.) For the third stage it is 317 kg, what the guide's load has over the flow of its engines, at the guide's 583 and 31 kN, in the guide's burn times.
- *The other engines and the Briz-M.* The second stage has the guide's 2.4 MN (p. A-3), for 2.33: the maker prints 582.1 kN an engine, and with that the stage is away at T+335.2 s where ILS's mission overviews have 327; now it is at 328.8. The guide is not of one mind here: its table of a typical ascent (2.3.1-1) has the stage cut off at T+334.5 s, which is just what 582.1 kN gives, and its drawing of the acceleration (Fig. 2.3.1-3) comes to some 593 kN, read with the third stage's thrust as the scale. The overviews are of the flights themselves, so theirs is taken; with 582.1 the model takes 6 350 and 7 000 kg to the first two orbits below. The third has its maker's 613 kN at 324.6 s, for 613.8 at 325, and lights
  2.4 s after it is free (the guide's table 2.3.1-1). The Briz-M weighs the guide's 2 500 kg empty here, for the 2 370 of the operator's page, which Angara-A5 keeps. That includes a lower spacer which the real one leaves on the third stage; the guide does not print its mass, and the model takes it along.
- *The pitch-over.* With the first stage at its real thrust, the kick of 18° laid the climb down at 77 km (T+200 s). The nominal flight still arrived, but of 20 flights with the masses, the engines and the wind of a Monte Carlo run two fell back into the air with 7.65 t to 500 km, and as many with 3.5 to 4 t to
  the sun-synchronous orbit. It is 14° now, and the climb is at 98 km there; the guide's typical one (Fig. 2.3.1-3) at 118.

The heaviest payload that arrives, in kg (point mass, inert, steps of 50 kg):

| Orbit | Guide | Before | The tank alone | Now |
| --- | --- | --- | --- | --- |
| 4 120 × 35 786 km at 23.2° | 6 150 | 6 600 | 7 000 | 6 450 |
| 2 175 × 35 786 km at 31.1° | 6 920 | 7 500 | 7 850 | 7 150 |
| Geostationary | 3 250 | 2 900 | 3 500 | 3 200 |
| Circle of 15 000 km at 15° | 4 049 | 3 900 | 4 400 | 4 050 |
| Circle of 15 000 km at 51.5° | 6 580 | 7 250 | 7 600 | 6 950 |
| Circle of 20 000 km at 28.6° | 4 908 | 5 100 | 5 550 | 5 100 |
| Circle of 20 000 km at 51.5° | 5 843 | 6 350 | 6 750 | 6 200 |
| Circle of 20 000 km at 63.4° | 5 575 | 6 050 | 6 450 | 5 850 |
| 27 000 × 44 572 km at 45° | 5 055 | 5 600 | 6 050 | 5 600 |
| 27 000 × 44 572 km at 55° | 5 150 | 5 600 | 6 050 | 5 550 |
| Mean miss | | 8 % | 14 % | 5 % |

(Tables 2.2-1, F.2-1 and F.3-1.) None was used to choose a figure but the pitch-over, whose last degrees they agree with. The guide's ratings hold back propellant for a 2.33 sigma flight, some 140 kg of payload to a transfer orbit, and the model's do not, so it should come out a little over.

*What it costs.* The low orbits, which nobody rates with a Briz-M on top: 8.0 t to 500 km for 9.4, 6.3 t to 1 000 km at 72.6° for 7.6, 5.3 t to the polar and 4.7 t to the sun-synchronous orbit for 6.45 and 5.8. The guide has a Briz-M carry 7.65 t at most (p. F-1), so the first of these was never flown either.
With the masses, engines and wind of a Monte Carlo run 20 of 20 arrive with 2.9 t to geostationary orbit, 40 of 40 with 6.15 t and 39 of 40 with 6.92 t to the two transfer orbits, and 56 of 60 with 7.65 t to 500 km, which is 96 % of what the model takes there. In six-DOF seven payloads to five orbits
arrive in crosswind and in shear.

*Still open.* The climb is lower than the guide's typical one, by 20 km at T+200 s and 32 km at 400 (179 for 211 in the drawing, which reads to some 5 km). The two highest elliptical orbits stay 8 and 11 % over. Max Q comes at T+56 s for the planned 62.

**F22. Soyuz-2.1b's Fregat burnt twice as long as planned, under a third stage that carried too much. Mended on 2026-12-29, but for the first orbit.** The two launch kits above are the first timelines of flights of its own. The Fregat's first burn ended at T+1 182 s where the plan has 874 (ST27) and at 1 201 where it
has 929 (ST29). Three things were wrong, and the first hid part of the second:

- *The third stage burns less than it holds, and weighs more.* Arianespace's manual (Soyuz CSG User's Manual, 2018) prints 25 400 kg of propellant and 2 355 kg empty (Fig. 1.5.1a), and the model burnt all of the first, to T+590 s. The same manual cuts the stage off at T+558.6 s (Fig. 2.3.1a), and the kits have it away at 562 and 563 s.
  At its engine's flow that is 22 760 kg. The stage weighs 3 490 kg besides: the 2 355, the 400 kg interstage under the Fregat, and 735 kg of propellant that is left aboard. (It is let go at 3 060, its 430 kg skirt having gone at T+300 s.) The 735 kg is fitted, and does not add up with the printed load, which would leave 2 640 kg: with that much the stage is 380 to 560 m/s slow. So the model lifts off some 1.9 t lighter than the printed stage, and which of the printed figures is not what flies is not known. It is set on the four flights from Kourou with a full Fregat whose kits draw the path the third
  stage leaves it on (VS05, VS06, VS16 and VS18), where the model is −76 to +100 m/s off, 1 on average; before it was 250 to 470 m/s fast. Under the overfilled Fregat of the next point the same stage came out 0.4 to 0.5 km/s slow. The manual's own drawing of the acceleration (Fig. 3.2.1a) ends at a mass some 330 kg higher, and taken alone would leave the stage about 80 m/s slow.
- *The Fregat is not filled for a low orbit.* The three burns of its main engine that the kits print use 2.0 and 2.2 t, and the model always lifted 5 250 kg. The third stage leaves the drawn path at the drawn speed with 2.2 t in it on ST27, 2.7 on ST29 and 2.5 on Metop-C (VS19). So it has 2 500 kg now for every orbit up to 2 000 km that the site launches into with no more than half a degree of its plane left to turn,
  and is full for the others, where it turns the plane as well (`VehicleSpec.lowOrbitLoad`). An estimate, like the 2 000 km: from 1.8 to 3.6 t the heaviest payload to that height is nearly the same, and above it a full stage carries more.
- *The sequence.* The Fregat is off 3.3 s after the third stage's cut-off and lights 60 s later (the manual's sequence), for 2 and 3 s. The fairing goes at T+290 s from Baikonur, after the core, and at 215 s from Vostochny (the kits; `FairingSpec.sepTimeBySite`), and at Arianespace's 208.4 s from Plesetsk, for which nothing was found.

| | ST27, plan | before | now | ST29, plan | before | now |
| --- | --- | --- | --- | --- | --- | --- |
| Fairing | 290 s | 208 | 290 | 215 s | 208 | 215 |
| Third stage away | 563 s | 592 | 562 | 562 s | 592 | 562 |
| Fregat's first ignition | 623 s | 595 | 622 | 622 s | 595 | 622 |
| Fregat's first cut-off | 874 s | 1 182 | 934 | 929 s | 1 201 | 924 |
| Third stage's path, above 6 371 km | −1 390 × 191 km | −2 487 × 221 | −1 668 × 210 | −1 709 × 249 km | −2 529 × 224 | −1 589 × 210 |
| First orbit, perigee (above 6 378 km) | 133 km | 200 | 200 | 143 km | 200 | 200 |
| First orbit, apogee | 418 km | 200 | 440 | 420 km | 200 | 440 |

(Point mass; six-DOF ends the burn 11 s later on both.) 14 of the 16 rows agree in either model, 9 before. Most of them are the model's own inputs now and check the sequence only; what it works out is the Fregat's cut-off and the orbit after it. *The perigee stays open:* the plans go straight to 140 × 425 and 150 × 427 km and round
the orbit off at the top, and the app does not leave a perigee under 200 km (F6).

With the 6 638 kg and 902 kg of the Fregat flown from Kourou the same rocket takes 3 400 kg to the manual's transfer orbit (rated 3 250; 3 850 before), 4 400 to 820 km sun-synchronous (4 400; 5 150) and 1 800 to a circle of 23 222 km (1 645; 2 150). None of the three was used to choose a figure.

*What it costs, and what was found on the way.* 407 missions of the two rockets were flown before and after. 27 of them are lost, which are at or over what the real ones lift or go to low orbits that nobody rates, and 2 are gained: Soyuz-2.1b takes 7.0 t to 500 km at 51.6° for 7.4. Every one of 200 dispersed flights of it still arrives. Four things came up, all of them there before:

- *A plane change was given up half way, in two ways.* From Plesetsk to the station's inclination or the 53° shell the Fregat burns, trims the top of its orbit and then turns the plane. On an orbit all but round no speed at the trim's point puts the next top on the target, because the field moves it by more than the trim does. The burn was then given up, and the plane change behind it with it: on the new masses 2 950 kg to 550 km at 53° stopped at 61.6° with 1 728 m/s left. The trim is left out now and the plan goes on, also when the solution is lost on the way to the trim's ignition (`BurnSequencer.apexAdrift`). Or the plane change is flown at the top of that orbit, which lies far from a node, where it hardly turns the plane; after two tries the rest was dropped, and 1 210 kg stopped at 62.8° with 3 689 m/s left. It goes to a node now, for as long as there is a plane to turn and if the stage has what the rest costs, with what the satellite's own engine adds in ten passes (`planeToNode`). Of 80 payloads from 260 to 3 640 kg to the two orbits, with the node left free, 63 arrived before; on the new masses alone it would be 45, and with the two mends 76 do. The last four, 3.4 t and more to the station, run dry.
- *A mission that needed no burn after the ascent got no correction either.* A cut-off is made on the conic of its instant, and the orbit is judged on its real top and bottom. After a last burn the difference is flown out (`finalPhysicalCorrection`); after a cut-off that leaves no burn to fly the mission ended there. Soyuz-2.1b's third stage does the whole insertion of a light payload to a circle under 300 km, and ended with 3 t to 240 km over Plesetsk on 240 × 255 km, 5 km outside the tolerance, with 1.6 km/s in the Fregat. The correction is flown now for this rocket, the one whose upper stage is loaded so that it may have nothing to do: to 200, 240 and 280 km at 62.8 and 90° with 0.5 to 4.5 t all 48 payloads arrive, where 18 did. The same cut-off left other rockets beside a circle this low, until the correction was given to every rocket with an engine left to light on 2026-12-31 (§10, "A low circle is corrected after the cut-off, and what the setup panel calls ready"). Tried here first on all 22 vehicles from each of their pads, to 200, 250 and 300 km at the pad's lowest inclination and at 90° with 25, 50 and 80 % of their ratings, the correction would bring in 198 more of 666 flights, on 14 other rockets, and lose none.
- *The last correction did nothing for a circle that was out of round about the right height.* It aims at the mean of the lowest and highest point. After a plane change with no trim before it that mean can be the target's with the two points up to 3 km outside the band of 10, and no burn was flown for it. The two corrections that a mission gets start over now where the burn for the mean would do nothing: the first takes the point that misses half way back into the band, the second the mean (`outOfRound`). Under the lowest inclination of Baikonur and Vostochny, to five circles of 380 to 620 km at 40 to 50.5° with 0.9 to 3.3 t, all 160 payloads tried arrive with this mend and the first one, where 64 did.
- *The setup panel called payloads ready that fall back.* The planner's allowance for losses is some 800 m/s short for a last stage that has the end of the ascent to fly at 0.06 to 0.5 g. A Fregat with 2 500 kg is one, and with 7.1 to 7.4 t to 500 km was called ready with 700 to 800 m/s to spare, and misses; so is a full one with 5.4 t to 2 001 km, and so is the Briz-M on the weaker Proton-M, which falls back with 8.5 t to 3 000 km, 37 % of its rating. The panel flies its quick check for every mission of Soyuz-2.1b now, and for each one that leaves its kick stage the end of the ascent (`marginalMission`), as it does for Falcon Heavy and Angara-A5. And where the plane is turned on the way it compares what the check flight has left with the burns to come: 3.4 t to geostationary orbit runs dry on Proton-M and is refused, where only the latitude was remarked on. (A rocket whose own ascent Launch searches for is not refused for less than 100 m/s: the search found an ascent that arrives for the three tried that were 3 to 21 m/s short, and none for the eleven short by 187 and more.) Of 1 208 missions of the two (the eleven orbits and nine circles of 300 to 12 000 km, 15 to 88 % of the ratings, inert and with the communications satellite) flown to their end, 244 that the old gate called ready did not arrive; now all 457 called ready do, and none that arrives is refused but for the launch corridor.

*Other flights do not change*, because the mends of the sequence are taken only where the mission used to end off its target, and the second of them on this rocket alone: of 1 615 point-mass flights, all 22 vehicles from each of their pads to eleven orbits with 10 to 90 % of their ratings, flown with and without them on the vehicles as they were before, 1 612 are the same to the last bit. The other three had missed: 870 kg from Plesetsk to 53° arrives now, 4 340 kg goes from 61.2 to 53.1° on the 1 083 m/s it had left, and Electron with 80 kg to 550 km at 53°, 0.2 km outside the band before, arrives.

*Still open.* From Plesetsk to the station's own plane, node and all, most payloads miss the node by 1.6 to 7.3° (2 of 14 arrive, 2 did before): the launch time puts the node of the ascent's plane on the station's, and the turn of 11° moves it. No rocket flies that.

Max Q is early on Falcon Heavy (−30 %), the same pattern as Falcon 9 (F3); on Proton-M it was, by 16 %, and is 9 % early since F21.
Atlas V's max Q is inside its tolerance.

None of these was fitted. Each is a single flight, so there is nothing to hold out, and fitting
to one flight would turn the comparison into calibration.

## 5. The Orbit section (O01–O04): orbits, maneuvers and applications against published data

The Orbit section's playground (roadmap O01, [ROADMAP-PART2-3.md](ROADMAP-PART2-3.md)) carries
an orbit by Kepler's equation and, when asked, by the secular drift the Earth's oblateness gives
the node, the perigee and the mean motion: J2 to the second order (Brouwer 1959) and the other
even zonals to degree 20, averaged (`src/astro/tools/drift.ts`, OE-9 step 2; until then J2 to the
first order). That is the whole model: no drag, no Sun or Moon, no odd zonals and no tesserals.
The long-term propagator of P07 is the tool for those. The model is held to
closed forms and to the published figures of real orbits, in `tests/kepler.test.ts` and
`tests/orbit-playground.test.ts`. The tolerances were fixed before the comparison.

| quantity | reference | model | tolerance |
| --- | --- | --- | --- |
| geostationary radius, one turn per sidereal day | 42 164.2 km (closed form) | 42 164.2 km | 0.1 km |
| drift of that radius with the bulge | — | 0.0269°/day east | — |
| mean semi-major axis that stands still with the bulge | 42 166 km, a geostationary element set's | 42 166.3 km | 0.1 km |
| GPS period at 26 560 km | 11 h 58 min, half a sidereal day | 717.9 min | 20 s of half a sidereal day |
| Landsat WRS-2, 233 revolutions in 16 days: mean semi-major axis | 7 077.44 and 7 077.95 km, measured either side of Landsat 5's 1995 orbit correction (NASA, *Landsat Program Chronology*) | 7 077.73 km | ±0.5 km of that range |
| Landsat WRS-2: inclination | 98.2096° (USGS calibration parameter file LT05CPF_19900101_19900331) | 98.2096° | 0.05° |
| Landsat WRS-2: nodal period | 5 933.0472 s (the same file) | 5 933.047 s | 0.1 s |
| Sentinel-2, 143 revolutions in 10 days: mean altitude | 786 km (ESA, SentiWiki "S2 Mission") | 786.1 km | 3 km |
| Sentinel-2: inclination | 98.62° (the same page) | 98.57° | 0.1° |
| sun-synchronous inclination at 600 km | 97.8° | 97.81° | 0.05° |
| Molniya, 600 × 39 750 km at 63.4°: perigee drift | 0 at the critical inclination | < 0.01°/day | 0.01°/day |
| first and second cosmic velocities at the surface | 7.905 and 11.18 km/s | 7.905, 11.18 km/s | 1 m/s, 10 m/s |
| a slow cannon shot (100 m/s from 1 km) | range v√(2h/g), time √(2h/g) | both | 1 % |
| a 45° lob at 300 m/s from the ground | range v²/g | — | 1 % |

**Findings.**

- Landsat's "705 km" is a nominal altitude. It is not a height above the equatorial radius:
  the measured mean semi-major axis puts the orbit 699.6 km above it. The repeat condition
  gives the measured axis, not 705 km, and the test holds it to the measured one.
- With J2 to the second order and the zonals, Landsat's inclination comes out as the published
  98.2096°. Sentinel-2's is 0.05° below its published figure and THEOS-2's 0.02° below. To the
  first order in J2, which the playground used until OE-9 step 2, the three were 0.02° to 0.08°
  below. The track drawn for a repeating orbit closes within 0.25 m a day. The same orbit flown in
  the zonal field misses by at most 0.20 km a cycle on the sun-synchronous cycles of up to 16 days that were flown,
  by 0.66 and 0.72 km on 26 and 30 days, and by at most 0.50 km on cycles of 1 to 9 days at inclinations
  from 5° to 165° (the largest at 140°; until OE-9 step 2 up to 16 km there). That remainder comes from the conversion between mean
  and osculating elements, which is of the first order. In the full field a repeating track misses
  by kilometres unless the satellite is steered.
- The local time of the ascending node is taken against the mean Sun (the Astronomical
  Almanac's 280.460° + 0.9856474°/day), which is how a mission's LTAN is specified. The launch
  planner's `raanForLtan` (src/astro/base/ltan.ts) aims at the true Sun instead. Over a year
  the two differ by the equation of time, never more than 17 minutes
  (`tests/orbit-playground.test.ts`). The built-in flights were left as they are.
- The Watch tour's plain-language claims are each checked against the orbit the step shows, in
  `tests/orbit-playground.test.ts`:
  - the ISS "about an hour and a half, more than fifteen times a day, 7.7 km/s";
  - Molniya "under an hour of its twelve in the south" (0.9 h);
  - the geostationary satellite "over 78.5° E", holding within 0.05° for three days;
  - the sun-synchronous orbit "10:30 heading north", holding within a minute for 180 days.

### The maneuver planner (O02)

The planner (`src/orbit/maneuvers.ts`) builds every plan the way it would be flown. The orbit
is carried to the burn, the burn is added to the velocity there, and the new orbit is read off
the state. The closed forms sit beside the plans. The tests hold each plan to its closed form,
and both to worked examples. The default uses instantaneous burns.
`tests/maneuvers.test.ts` and `tests/maneuver-setup.test.ts` hold them.

| case | reference | model | tolerance |
| --- | --- | --- | --- |
| Hohmann, 191.344 11 → 35 781.348 57 km | Vallado Example 6-1: Δv 2.457 038 + 1.478 187 = 3.935 224 km/s, 5.256 713 h | same, as closed form and as a plan flown | 10⁻⁵ km/s, 10⁻⁴ h |
| bi-elliptic, 191.344 11 km via 503 873 km to 376 310 km | Vallado Example 6-2: Δv_a 3.156 233, Δv_b 0.677 358 km/s, 593.919 h | same | 10⁻⁵ km/s, 0.1 h |
| where bi-elliptic beats Hohmann | radius ratio 11.94 with the far point at infinity; 15.58 for any far point | the crossings fall between 11.8 and 12.1, and between 15 and 16 | — |
| Lambert, universal variables | Vallado Example 7-5; Curtis Example 5.2 | both velocities of each | 10⁻⁴ km/s, 10⁻³ km/s |
| Lambert round trip, short and long way | Kepler propagation of the solution | lands on r₂ | 1 m, 1 mm/s |
| plane change at a node | 2v sin(Δi/2) | same; burn at the equator, shape unchanged | 10⁻⁹ relative |
| GTO 250 × 35 786 km at 28.5° → GEO, one burn | law of cosines: 1.833 km/s | same | 10⁻⁹ relative |
| the same in three apogee burns | adds up to the one burn | same; perigee rising burn by burn, a revolution apart | 10⁻⁹ relative |
| phasing 20° in 3 revolutions | meets a target 20° ahead | within 1 m and 1 mm/s | — |
| deorbit from 400 km to a 50 km perigee | vis-viva | Δv; reaches 100 km at the time given | 10⁻⁶ m/s, 1 m |
| Edelbaum's spiral | Δv = √(v₀² + v₁² − 2v₀v₁ cos(πΔi/2)); coplanar |v₀ − v₁| | reaches v₁ and Δi exactly as the Δv runs out | 10⁻⁹ relative |
| a low-thrust plane change at constant radius | π/2 times the impulsive one | ratio π/2 | 10⁻³ |
| porkchop between coplanar circles, 400 and 800 km | Hohmann is the cheapest two-burn transfer | grid minimum ≥ Hohmann, within 25 % of it | — |
| a hyperbola (a transfer fast enough to escape) | two-body RK4, half-second steps | position, velocity | 1 m, 1 mm/s |

**Findings.**

- `propagateKepler` in src/physics/orbital.ts carries a hyperbola with a coarse fixed-step
  integration: 5 km off after ten minutes. The playground carries hyperbolas with hyperbolic
  Kepler instead, held to RK4. The launch simulator's function is left as it is: it does not
  meet hyperbolas in flight.
- `elementsFromState` leaves ω at 0 for an equatorial ellipse and measures ν from the perigee,
  so the elements do not give the state back. The playground's `orbitFromState` puts the
  body's longitude less that ν into ω instead, which the GTO→GEO plan needs after its plane
  change. Until OE-9 step 2 it read the perigee's longitude by itself, and the body came out up to 128 m
  from its place on a nearly circular orbit of geostationary size. **Still open:** on an orbit that is not
  equatorial, with an eccentricity just above 1e-10, the perigee and the anomaly are two arccosines, and the
  body can come out some 100 m from its place.
- A rendezvous defaults to the chaser's plane. Engineer can change the
  target's inclination and node. With J2 on, OE-4 uses the playground's
  secular rates for the search, correction and replay. The three
  [PF-04](development/reports/PF-04-silent-answers.md) misses changed
  from 15–60 km to less than 8 mm including a 1 µs time offset.

**Finite burns (OE-4).** The optional calculation uses the shared Cowell
engine, with mass flow and an inertially fixed thrust vector per arc.
Compare the [registered inputs, scope and measurements](development/reports/3B-OE4.md)
and [independent reference generator](../tests/fixtures/astro/tools/finite/make_oe4.py).

| Case | Reference | Acceptance |
| --- | --- | --- |
| PF-04 and a target in a different plane | Independent rotating triad and actual planner replay | 0.1 m and 0.1 mm/s |
| Short transverse burns of 6, 60 and 120 s | Robbins approximation reproduced by Singleton | 10% of signed loss |
| Coasts and burns including J2 | Orekit 13.1.9 | 0.02 m, 0.02 mm/s and 10⁻⁷ kg |
| Curtis companion, example 6.15 part one from 480 km | Independent integration with velocity steering | 1% Δv and 0.01% cutoff speed |
| Comsat from GTO to GEO in two or three burns | SciPy integration and shooting with free final longitude | 1% Δv, 0.1 m/s per command and replay within 1 m and 1 mm/s |

The comsat problem is a separate benchmark. The tests use no published
GTO figure attributed to Curtis. These bounds measure agreement between
calculations under stated models. They do not predict flight accuracy.

### Continue in orbit (O03)

| case | reference | model | tolerance |
| --- | --- | --- | --- |
| the orbit a recorded Soyuz flight hands on | the flight's own state and elements at the hand-off | the playground's orbit gives back the state; perigee and apogee equal the flight's | 1 mm, 1 µm/s; 1 m |
| 1 000 kg, Isp 300 s, Δv 1 km/s | rocket equation: 288.2 kg; a 400 N engine runs 2 119 s | same | 0.05 kg, 1 s |
| three burns against one of their sum | Tsiolkovsky: the same propellant | same | 10⁻⁹ kg |
| tanks that run dry | the plan short by its Δv beyond what the tanks hold | the burn where they run dry, and the shortfall | 10⁻⁶ m/s |

`tests/budget.test.ts` and `tests/orbit-handoff.test.ts` hold them. A burn that lasts more
than a tenth of an orbit is flagged. The plan treats it as an instant kick, which a burn that
long only roughly is.

### What satellites are for (O04)

`src/orbit/applications.ts`, `tests/applications.test.ts`. The textbook formulas are those of
Maral & Bousquet's *Satellite Communications Systems* and of *Space Mission Engineering: The New
SMAD*. A dish's look angles are worked on the WGS-84 ellipsoid, "up" along its normal.

| case | reference | model | tolerance |
| --- | --- | --- | --- |
| a dish under a geostationary satellite | straight up; range 35 786 km | same | 10⁻⁶°; 1 m |
| a dish on the satellite's meridian | due south (due north below the equator) | same | 10⁻⁶° |
| look angles anywhere, west and east | spherical closed form tan el = (cos γ − R/r)/sin γ | elevation within the ellipsoid's difference | 0.2° |
| Bangkok (13.7563° N, 100.5018° E) to Thaicom 8 at 78.5° E | spherical closed form: el 59.88°, az 239.5° | 59.9°, 239.5° (south-west) | shown |
| the edge of a geostationary satellite's view | 81.3° of arc; 42.4 % of the Earth | same; the footprint's edge is at the minimum elevation | 0.1°; 0.3° |
| up and down beneath GEO | 238.7 ms; a question and its answer 477.5 ms | same | 0.1 ms |
| free-space loss, 36 000 km at 4 GHz | 195.6 dB | same | 0.1 dB |
| Boltzmann's constant | −228.6 dBW/(K·Hz) | same | 0.1 dB |
| a 1.2 m dish at 12 GHz, 65 % | 41.7 dBi | same | 0.1 dB |
| a camera's swath | 2h·tan(fov/2) for a narrow view; wider on a curved Earth; none past the horizon | same; inverts | 10⁻³ relative |
| THEOS: 26-day repeat, 14 5/26 revolutions a day (eoPortal) | 822 km, 98.7° | 369/26 revolutions: 822.4 km, 98.72° | 1 km, 0.05° |
| THEOS-2: 26-day repeat (eoPortal) | 621 km (eoPortal); 97.91° (CelesTrak) | 385/26 revolutions: 621.1 km, 97.89° | 1 km, 0.1° |

**Findings.**

- Both Thai Earth-observation satellites' published heights follow from their published 26-day
  repeat cycles, by the drift of the Earth's bulge alone. THEOS's 369 revolutions are also
  published; THEOS-2's 385 are the one whole number that puts a 26-day repeat near 621 km.
- THEOS-2's 10.3 km swath covers 0.4 % of the 2 630 km between the day's tracks over Bangkok,
  and a tenth of its 104 km repeat grid. Tilting 45° reaches 658 km to each side. That is why
  it tilts, and why the playground shows the track spacing and the reach rather than a "days to
  cover" figure, which would mislead for a repeating orbit.
- Thailand's satellites (`src/data/thai-satellites.ts`) are taken from public sources only, each
  fact with its source; the orbits are CelesTrak's catalogue as read on 2026-09-26. Where sources
  differ the value is left out: THEOS-2's mass is 417 kg in one report and 425 kg in another.
  NAPA-2 re-entered on 2026-07-05, by the catalogue.

## 6. Real satellites (R01–R05): SGP4 against its reference, the catalogue, passes, uncertainty, the Sun's activity

Real satellites are propagated from their element sets by SGP4 and SDP4
(`src/orbit/sgp4.ts`, roadmap R01), the theory those element sets are fitted to. It is the
reference implementation of Vallado, Crawford, Hujsak and Kelso, "Revisiting Spacetrack Report
#3" (AIAA 2006-6753, [CelesTrak](https://celestrak.org/publications/AIAA/2006-6753/)), carried
over to TypeScript procedure for procedure. The paper verifies its code with 33 element sets
chosen to exercise every branch: near-Earth drag, perigees under 156 and 98 km, the deep-space
lunar–solar terms, the 12-hour and 24-hour resonances, the Lyddane choice at low inclination,
integration backwards, and seven sets that must fail. `tests/sgp4.test.ts` runs them the way
the paper's test driver does and compares the result with the paper's published output line by
line. The fixtures and where they come from are in `tests/fixtures/sgp4/README.md`.

| quantity | reference | model | tolerance |
| --- | --- | --- | --- |
| lines of output, set by set | tcppver.out: 33 sets, 700 lines | the same sets, the same number of lines each | exact |
| errors | seven sets stop: codes 1, 1, 6, 6, 4, 3, 6 | the same sets stop at the same time with the same codes | exact |
| position, 666 lines | printed to 10⁻⁸ km | worst 1.2 × 10⁻⁷ km (satellite 20413, 3½ years from its epoch); every other line under 3 × 10⁻⁸ km | 2 × 10⁻⁷ km |
| velocity, 666 lines | printed to 10⁻⁹ km/s | worst 5 × 10⁻¹⁰ km/s | 2 × 10⁻⁷ km/s |
| calendar date of each line | printed to 1 µs | within 21 µs (the reference dates from one Julian date in a double, which resolves 40 µs) | 0.1 ms |
| the element-set format | CelesTrak's documented ISS set (checksums 7 and 7, every field) | every field; Alpha-5 numbers both ways | exact |
| Greenwich mean sidereal time | Vallado Example 3-5: 152.578 787 810° at 1992-08-20 12:14 UT1 | same | 10⁻⁶° |

The tolerance is the one the widely used Python port of the same code (`sgp4` on PyPI) holds
itself to against the same file. It is twenty times the output's printed precision.

**Findings.**

- The deep-space resonance keeps its last integration step, as the reference does, so moving
  forward in time costs one step, not all of them from the epoch. Stepped forward or run once,
  it gives the same bits; going back before the last step restarts it from the epoch.
- The two operation modes differ only in the sidereal time at the epoch and in angle handling
  for deep-space orbits. A near-Earth set gives the same answer in both. The improved mode ('i')
  is the default, as in the paper.
- A Julian date held in one double resolves about 40 µs, which is a few millimetres of flight.
  The element set's epoch is kept as a whole day and a fraction, as the reference keeps it.
- TEME is turned to the Earth-fixed frame by the Greenwich mean sidereal time of UT1, then the
  pole's wander, from the IERS (P2.5, below). Until P2.5 UTC stood in for UT1 and the pole was left
  alone: that moved a point by up to about 400 m, less than an element set's own error, which is
  kilometres (R04), but for no reason the data could not remove.

### The Earth's orientation (P2.5)

SGP4's TEME turns into the Earth-fixed frame by the sidereal time of UT1 and then by the polar
motion (Vallado et al., AIAA 2006-6753, Appendix C). UT1 − UTC and the pole's x_p, y_p are the
IERS's, day by day from 2019 with Bulletin A's predictions a year ahead (`finals2000A`,
[IERS data centre](https://datacenter.iers.org/)), bundled as a snapshot
(`public/data/earth-orientation.json`) that the scheduled build refreshes. The IERS sends no
cross-origin header, so a browser cannot fetch it: the snapshot is used in both data modes
(`src/provider/earth-orientation.ts`, `src/orbit/earth-orientation.ts`,
`tests/earth-orientation.test.ts`). The tolerance, a metre, was fixed before the comparison.

| case | reference | model | tolerance |
| --- | --- | --- | --- |
| the paper's example: 2004-04-06 07:51:28.386 UTC, ΔUT1 −0.439 961 s, x_p −0.140 682″, y_p 0.333 309″ | r_ITRF = (−1033.479 383 00, 7901.295 275 40, 6380.356 595 80) km from r_TEME = (5094.180 107 20, 6127.644 705 20, 6380.344 532 70) km | 71 mm from it | 1 m |
| the same without the pole's wander | — | 16.4 m off | — |
| the same with UTC for UT1 as well, as before P2.5 | — | 262 m off | — |
| a leap second between two days | the day keeps its own UT1 − UTC to midnight | so | exact |

**Findings.**

- In 2026 UT1 − UTC is small (−0.018 s at the end of September), so the change moves today's
  satellites by only some 8 m over the ground; it was 0.44 s in the paper's example and has been up
  to 0.9 s.
- Skyfield's built-in timescale (1.55) predicts UT1 − UTC for the R03 fixtures' dates from its own
  release, +0.095 s against the IERS's measured −0.018 s. With the IERS values the model moves
  some 55 m from Skyfield: the R03 comparison below is now within 0.34 s and 0.005° rather than
  0.35 s and 0.004°. Skyfield is the one extrapolating there.

### The satellite catalogue and its formats (R02)

The Orbit section's real satellites come from a dataset of CelesTrak's element sets
(`src/provider/satellites.ts`): the space stations, Thailand's satellites, the four navigation
constellations, the weather satellites, the Earth-imaging satellites (CelesTrak's Earth Resources
group, added for M02) and the debris of Fengyun-1C. It is bundled as a snapshot
(`public/data/satellites.json`, fetched 2026-09-26) and, online, fetched from CelesTrak at most
once in two hours. Element sets come in two families of formats: the two-line format, and the
Orbit Mean-Elements Message (CCSDS 502.0-B-3) as JSON, CSV, XML and KVN. The OMM is the only one
that holds the six-digit catalogue numbers given since 2026-07-11. Both are read, and so is a file
the user brings (`src/orbit/omm.ts`, `src/orbit/tle.ts`). `tests/omm.test.ts`,
`tests/satellite-catalogue.test.ts` and `tests/real-sky.test.ts` hold them.

| case | reference | model | tolerance |
| --- | --- | --- | --- |
| the ISS's element set in CelesTrak's six formats (TLE, 2LE, JSON, CSV, XML, KVN), served 2026-09-26 | one element set | the four OMM forms give the same elements to the bit; the two-line forms agree to their printed digits | exact; 10⁻¹⁴ |
| the same, propagated a day | one position | the OMM forms identical; the two-line forms within 10 m (their epoch is printed to 10⁻⁸ day, 0.86 ms) | 0; 10 m |
| Space-Track's JSON (numbers as text) | CelesTrak's JSON | the same elements | exact |
| a six-digit catalogue number | CelesTrak: TLEs cannot carry it | read from the OMM and propagated | — |
| an SGP4-XP element set (ephemeris type 4) | a different theory | refused, and the reason named | — |
| the ISS in the snapshot | 51.6°, about 420 km | 51.63°, 416 × 426 km | 0.5°; 380–440 km |
| Thaicom 8 | 78.5° E (Thaicom) | over 78.5° E, on the equator, deep-space theory | 0.2° |
| THEOS-2 | 621 km, 97.9° (eoPortal, §5) | 620 × 622 km, 97.91° | 610–635 km; 0.5° |
| every GPS satellite in the snapshot | two revolutions a sidereal day | 717.9 ± 2 min | 2 min |
| the point below a satellite | SGP4's own TEME to Earth-fixed turn | the playground's sidereal time gives the same point | 5 m |

**Findings.**

- CelesTrak's TLE queries return nothing for objects numbered 100 000 and above (its GP data
  documentation, updated 2026-06-23). The snapshot and the online source therefore use the OMM
  JSON, and the file import reads every OMM form.
- CelesTrak refreshes its element sets every two hours and blocks addresses that fetch the same
  file more often. Online, the answers (or a refusal) are kept for two hours, in the browser's
  Cache Storage where it has one. A refusal is not asked again in that time. The bundled snapshot
  is refreshed by the scheduled deploy, once a day.
- Thaicom 7 is catalogued as AsiaSat 6, so a search by name misses it. The Thai group is asked for
  by name and by that one number, then kept to the seven catalogue numbers of §5's list.

### Passes over a place (R03)

A pass is found by sampling the elevation (every 1/60 of a revolution, at most a minute),
refining each highest point by golden section and each rise and set by bisection
(`src/orbit/passes.ts`). The look angles are O04's, on WGS-84. The Earth's shadow is a cylinder,
and the sky counts as dark with the Sun 6° below the horizon. `tests/passes.test.ts` holds it to
Skyfield 1.55 (JPL DE421, its own TEME-to-Earth transformation with UT1, its own event search). The
comparison uses the same element sets: the ISS, THEOS-2 and a GPS satellite, over Bangkok and
Saint Petersburg, three days each, 249 events (`tests/fixtures/passes/`, with the script that
made them). The tolerances were set before the comparison.

| quantity | model against Skyfield | tolerance |
| --- | --- | --- |
| the events, in order: rise, highest point(s), set | the same, all six cases | exact |
| rise and set times | within 0.34 s | 2 s |
| time of the highest point | within 0.11 s | 5 s |
| elevation at every event | within 0.005° | 0.02° |
| azimuth, as arc across the sky | within 0.004° | 0.02° |
| range | within 53 m | 1 km |
| the Sun's elevation at the place | within 0.005° | 0.05° |
| the satellite sunlit or not, at every event | the same, 249 of 249 | exact |
| the ISS into and out of the Earth's shadow (31 edges in a day) | on the same side 3 s either side of each | 3 s |

**Findings.**

- The figures are with the IERS's UT1 and pole (P2.5); with UTC for UT1, as first compared, they
  were 0.35 s, 0.11 s, 0.004°, 0.003° and 43 m. The small change is Skyfield's own prediction of
  UT1 for these dates (above).
- The comparison is of geometric elevations, as Skyfield's fixture has them; the page shows them as
  seen, with the air's refraction (P2.5, below).
- A pass of half a day or more belongs to a high orbit (GPS, a geostationary satellite). Its
  visibility is not worked out: such a satellite is too faint to see with the eye.

### Passes as they are seen (P2.5)

The page lists passes as an observer sees them (`src/orbit/visibility.ts`, `findPasses` with
refraction): the air lifts a satellite by Sæmundsson's refraction, R = 1.02′ / tan(h + 10.3/(h +
5.11)) at 1010 hPa and 10 °C (J. Meeus, *Astronomical Algorithms*, 2nd ed., eq. 16.4), so a pass
rises and sets at the horizon one sees. Its brightness is estimated from the satellite's standard
magnitude, fully lit at 1000 km, in M. McCants's Quicksat table of observers' estimates
(`src/data/standard-magnitudes.json`, the file of 2020-09-14, 3166 satellites), with the lit
fraction of a sphere as the phase law: m = m₀ + 5 log₁₀(d / 1000 km) − 2.5 log₁₀((1 + cos φ)/2).
`tests/visibility.test.ts` holds them. The refraction's tolerance, 0.005°, was fixed before the
comparison.

| check | reference | model | tolerance |
| --- | --- | --- | --- |
| the apparent elevation of 17 true ones, −0.5° to 89°, at 10 °C, 1010 hPa | Skyfield 1.55 (`earthlib.refract`: Bennett's formula solved for the apparent altitude) | within 0.066′, at the horizon | 0.005° (0.3′) |
| half lit against fully lit | the 0.8 magnitude between Molczan's and McCants's conventions | 0.753 | — |
| the ISS's rises and sets over Bangkok, three days | geometric ones | 1 to 39 s sooner and later, a grazing pass the most | 1–120 s |

**Findings.** McCants's table has not been updated since 2020, so satellites launched since have no
standard magnitude, and the page gives them none rather than a guess. The phase law is the
observers' simple one; a satellite's panels catching the Sun flare brighter than any of it.

### How far off an element set may be (R04)

An element set says nothing of its own accuracy (Kelso, "Validation of SGP4 and IS-GPS-200D
Against GPS Precision Ephemerides", AAS 07-127, 2007). The page therefore shows an estimate
(`src/orbit/uncertainty.ts`), labelled as such, that takes the error at the epoch from a study and
its growth from a comparison made for this app:

- **At the epoch**, the standard deviations radial, along-track and cross-track that Flohrer, Krag
  and Klinkrad found for the whole catalogue of 2008 January 1
  ([AMOS 2008](https://amostech.com/TechnicalPapers/2008/Orbital_Debris/Flohrer.pdf)). They are
  taken from Table 2, by eccentricity, perigee height and inclination: for the ISS 107, 308 and
  169 m; for a sun-synchronous orbit like THEOS-2 115, 517 and 137 m; for GPS 71, 228 and 95 m;
  for a geostationary orbit 357, 432 and 83 m. Where Table 2 has no entry, Table 1's average for
  the regime is used.
- **After the epoch**, a growth in all three directions, added as squares. Below 2,000 km it is
  38, 120 and 38 m a day (88, 276 and 34 m above), and along the track also 0.23 of the
  displacement that the set's own drag terms make by then, with the height that goes with it. These
  figures were fitted on debris of Fengyun-1C against its own later sets, of October to December
  2026 (those above 2,000 km on navigation satellites against ESA's precise orbits), and then
  judged on other objects.
- **The object's own history** scales that growth, one factor for each axis: how far its own sets
  of the last 30 days, carried to the epochs of later ones, scattered against it
  (`src/orbit/set-scatter.ts`); 30 days of history and nine sets in them are asked for. The factors are made when the site is published
  (`npm run scatter`), from the element sets that the site itself published in the last 64 days.
- **Navigation satellites** (near-circular, 2,000 to 25,000 km) start from 264, 1,707 and 160 m,
  measured against ESA's precise orbits.
- **Where nothing was judged** (geostationary, eccentric, perigee above 25,000 km) the growth
  stays at 1.5 km a day, the typical figure Levit and Marshall measured on four satellites from
  800 to 19 100 km ([Advances in Space Research 47, 2011](https://arxiv.org/abs/1002.2277)). It is
  put along the track, where Kelso found the error dominant. For the inclined ones among BeiDou's
  satellites at 36,000 km the estimate is mostly two to ten times too narrow in height and across
  the track (three were compared), and the page says so for them.

The estimate used before (Flohrer's table and 1.5 km a day for every orbit) and this one were
judged once, by a rule written beforehand, on objects kept closed until then:

| | the 68 % error within a factor of two of the estimate: before, now | errors within two standard deviations (95 % would be right): before, now |
|---|---|---|
| 18 low satellites with precise orbits | 28 %, 80 % | 64 %, 79 % |
| of these, 4 with sets of 2026 | 47 %, 100 % | 84 %, 92 % |
| of these, 14 with sets of 2012–13 | 23 %, 75 % | 63 %, 78 % |
| 648 pieces of debris at 3 and 7 days, against their own newer sets | 48 %, 73 % | 87 %, 99 % |
| 28 navigation satellites below 25,000 km (reported, not part of the rule) | 29 %, 89 % | 69 %, 97 % |

With one day counted too, as the rule first had it, no estimate passed for the debris (within a
factor of two in 54 of 100, where 67 were asked), and by that rule the old estimate would have
stayed. The report gives the reason it did not, the data and what was not checked:
[S20-P5-uncertainty](development/reports/S20-P5-uncertainty.md). `tests/uncertainty.test.ts` and
`tests/set-scatter.test.ts` hold the code to Flohrer's tables, cell by cell, and to an independent
Python program with the public `sgp4` package.

**Findings and limits.**

- Kelso found TLE errors biased, and not the same before and after the epoch; the band is
  symmetric and unbiased. It shows how the error grows, not where the satellite really is.
- Levit and Marshall report an instantaneous range error of 0.8 ± 0.3 km for their four
  satellites, above Flohrer's standard deviations for such orbits (0.26 to 0.45 km). On sets of
  2012–13 the real error at the epoch was about twice the table's; on the four satellites of 2026
  the table was right.
- The estimate is nearer to the real error than the one before, not more cautious: along the
  track, 22 % of the low-orbit errors were beyond twice the estimate, 12 % with the old, wider one.
- Satellites that manoeuvre (the ISS reboosts) break the estimate altogether. The page says so.
- Sets with a negative drag term (3 % of the objects in the site's catalogue) are off along the
  track by more than twice the estimate in a third of the cases at 7 days. For an object within
  weeks of re-entry the estimate is rough: its error is thousands of kilometres along a bent path,
  which a box with straight sides does not follow.
- Converted to time along the track, the errors are small for passes: a day-old ISS set is early
  or late by about an eighth of a second.

### The Sun's activity in the lifetime (R05, P2.5)

The lifetime model's density is NRLMSISE-00 itself (P2.5), at the satellite's place and time and
for each day's solar and geomagnetic indices:

- **The model** (`src/astro/propagate/msis.ts`) is a line-by-line port of the C release of
  NRLMSISE-00 (D. Brodowski, 2004, in the public domain; U.S. Government material from NRL's
  Fortran): GTD7, and GTD7D, whose mass density counts the anomalous oxygen, for the drag. It is
  the model ECSS-E-ST-10-04C names for orbit decay, and ECSS puts its uncertainty in mean
  conditions at about 15 % (Annex G.5). Until P2.5 the density was its day-and-season average at
  the height (ECSS's Tables G-1 to G-3), interpolated between the three activity levels by the IPS
  relation and spread through the day by Harris–Priester's bulge.
- **The indices** (`src/astro/propagate/activity.ts`, `src/orbit/solar-activity.ts`) are what the model reads for a day: the
  previous day's observed F10.7, its 81-day mean centred on the day, and the day's Ap. They are
  GFZ's daily values since 1954 (`src/data/solar-daily.json`,
  [doi:10.5880/Kp.0001](https://doi.org/10.5880/Kp.0001), CC BY 4.0), then NOAA SWPC's monthly
  flux, the last thirty days' flux and the last week's Ap from Kp (Bartels's table), then SWPC's
  monthly forecast (expected, or the high or low side of its range) to its end. Beyond it the Sun
  is the mean of solar cycles 19 to 24, month by month from their minima
  ([SILSO](https://www.sidc.be/SILSO/cyclesminmax)), with its spread across the six cycles for
  the high and low sides, taken to repeat from cycle 25's minimum (2019-12). Where no Ap is
  measured it is the same mean cycle's. Until P2.5 the series was monthly, the Sun beyond the
  forecast repeated its last eleven years, and the Ap was a constant 13.
- **The average over a revolution** (`src/astro/propagate/front.ts`) splits an eccentric
  orbit's revolution where the height is 300 km above the perigee's, with 24 points about the
  perigee and 12 over the rest, and takes the drag's rates over steps of up to five days (each
  losing at most 0.5 % of the height left), reading the indices' mean over a step longer than a
  day.

`tests/msis.test.ts` holds the port to the model's own reference: the seventeen test cases of the
distribution (the C release's DOCUMENTATION, §7, the same as NRL's Fortran package) within
2 × 10⁻⁶ of every printed output, and 400 random points from the ground to 1000 km run through NRL's
Fortran itself (pymsis 0.13.0, `tests/fixtures/msis/`) within 10⁻⁴, the Fortran working in
single precision. The tolerances were fixed before the comparison.

| check | reference | model | tolerance |
| --- | --- | --- | --- |
| the distribution's 17 test cases: nine densities and two temperatures each | printed to seven figures | every one within 2 × 10⁻⁶ | 2 × 10⁻⁶ |
| 400 random points, 0–1000 km, quiet to stormy, a quarter with the 3-hour ap history | NRL's Fortran (single precision) | mass density within 1.3 × 10⁻⁵; every species within 8 × 10⁻⁵ | 10⁻⁴ |
| the equatorial mean over the day and the months, at ECSS's three levels, 200, 400 and 700 km | ECSS-E-ST-10-04C Tables G-1 to G-3 ("at equatorial latitude … averaged over diurnal and seasonal variations") | within 0.3 %, all nine | 10 % |
| the drag average over a revolution of a transfer orbit, perigee 200 km | 20 000 even points of eccentric anomaly | within 0.1 % | 3 % |

The first run against the Fortran broke its bound only for species at densities below one particle
per cubic metre: anomalous oxygen under 115 km (10⁻³² to 10⁻²⁸ m⁻³, up to 5 %) and hydrogen at 74
km (4 × 10⁻⁵ m⁻³, 1.2 × 10⁻⁴), where single precision runs out. Those are held only to staying
below one; the finding is the test's comment.

The validation of the decay takes spheres, whose drag area does not depend on how they tumble.
Each starts from its first element set (CelesTrak) as mean elements (`src/orbit/mean-state.ts`),
with its published mass and diameter and C_D 2.2, and is carried by the mean-element method with
the series the app builds until its perigee is below 120 km. The tolerance, ±25 % of the days it
actually spent in orbit, was fixed before R05's comparison and kept. Sources are in
`tests/fixtures/space-weather/README.md`.

| sphere | mass, diameter | first set → re-entry (GCAT) | days in orbit | P2.5: NRLMSISE-00, daily indices | R05: ECSS's averages, monthly indices | fixed moderate Sun (P2.5) |
| --- | --- | --- | --- | --- | --- | --- |
| Starshine | 39 kg, 0.48 m | 1999-06-05 → 2000-02-18 | 258.2 | 238.4 (−7.7 %) | 223.9 (−13.3 %) | 306.2 (+18.6 %) |
| Starshine 2 | 39 kg, 0.48 m | 2001-12-16 → 2002-04-26 | 130.8 | 132.8 (+1.5 %) | 131.2 (+0.3 %) | 258.7 (+97.7 %) |
| Starshine 3 | 91 kg, 0.94 m | 2001-09-30 → 2003-01-21 | 478.2 | 385.7 (−19.4 %) | 386.0 (−19.3 %) | 774.6 (+62.0 %) |
| ANDE MAA | 52.04 kg, 0.4826 m | 2006-12-22 → 2007-12-25 | 367.6 | 286.9 (−22.0 %) | 286.5 (−22.1 %) | 109.5 (−70.2 %) |
| ANDE FCal | 62.70 kg, 0.4445 m | 2006-12-22 → 2008-05-25 | 519.5 | 399.2 (−23.2 %) | 412.2 (−20.7 %) | 152.7 (−70.6 %) |
| ANDE-2 Pollux | 27.442 kg, 0.4826 m | 2009-07-31 → 2010-03-29 | 241.4 | 186.4 (−22.8 %) | 192.6 (−20.2 %) | 68.3 (−71.7 %) |
| ANDE-2 Castor | 47.45 kg, 0.4826 m | 2009-07-31 → 2010-08-18 | 383.4 | 300.1 (−21.7 %) | 317.6 (−17.2 %) | 111.3 (−71.0 %) |

`tests/activity.test.ts` holds each sphere to the tolerance, the density to ECSS's tables, the place
and time the model is asked about, and the series to the data it is built from.

**Findings.**

- **All seven are within 25 % with the Sun as measured**, from the solar maximum of 2000–2002 to
  the deep minimum of 2008–2009; a fixed moderate Sun gets the maximum's spheres down 1.2 to 2 times
  too late and the minimum's 3.4 times too early.
- **The full model did not remove the early bias.** Six of the seven are still early, by 8 to
  23 % (−16 % on average, as with R05's averages): the day-to-day indices, the season and the
  latitude move single spheres by a few per cent either way, not the whole. The bias is the
  model's own in those years. NRLMSISE-00 puts too much air in the thermosphere of the 2008
  minimum (Emmert, Lean and Picone, "Record-low thermospheric density during the 2008 solar
  minimum", GRL 37, L12102, 2010), which fits the four ANDE spheres of 2007–2010, and 15 % is the
  uncertainty ECSS itself gives the model. A density some 20 % too high, or a drag coefficient that
  high, would do it; the two are not separated here, and nothing was fitted to remove it. (The
  P2.5 fix-up's diagnosis puts it on the density: see §7, M03, "The model's early bias is
  NRLMSISE-00's own".)
- **The model's averages are ECSS's to 0.3 %.** Averaged at the equator over the hours and the
  months, the port gives ECSS's tabulated densities at all three levels and heights: the tables
  were made from this model that way, and so R05's first-order model was sound.
- **An eccentric orbit's drag was undersampled before P2.5.** R05 averaged the drag over 36 even
  points of eccentric anomaly: for a transfer orbit with a 200 km perigee that finds 57 % of the
  decay rate, the air being met over a few degrees about the perigee, so a transfer orbit's
  lifetime came out nearly twice too long. The split average finds it within 0.1 %.
- **The two methods agree to 7 %.** Starshine 2 carried by the full equations of motion, every
  force on and NRLMSISE-00 at every point, comes down after 142.6 days against the mean method's
  132.8 (and 130.8 on record); the full equations start from the mean elements taken as
  osculating ones. No test in the repository holds this run. R05's density gave 140.3 and 131.2.
- **Steps.** Up to a day, the spheres come down within 0.4 % of their six-hour-step days; up to five
  days (with the indices' mean over the step) within 0.8 %, and a century at 700 km takes some 3 s
  instead of 7.
- **Beyond NOAA's forecast the Sun is the mean cycle.** A lifetime of decades is an estimate; the
  dialog offers the forecast's high and low sides, and beyond it the mean cycle's spread across
  the six cycles, to show how far it can move.

## 6a. The mean-element lifetime method after PA-P (S20 audit follow-up, 2026-12)

The mean-element method is what answers "how long will it stay up?" in the lifetime window, the
re-entry prediction, the ballistic fit, the lifetime-to-altitude search, the satellite bench and
the drag make-up budget ([PHYSICS.md](PHYSICS.md) §9.3, "Mean elements"). The physics audit of
2026-12-02 found that it took osculating elements as mean (finding C1 of
[physics-audit-2026-12-02.md](development/reports/physics-audit-2026-12-02.md)): one 400 km orbit
at 51.6° gave 145 to 184 days by where in its revolution the state was handed over, against 161
days by the Cowell method. Package PA-P rebuilt the method. This section is what it was compared
with, the result, and the register of what is still a limit. The figures are those of the package
report ([PA-P-propagator.md](development/reports/PA-P-propagator.md)), of the re-record table the
owner signed on 2026-12-04 ([PA-P-rerecord-2.md](development/reports/PA-P-rerecord-2.md), measured
once on the frozen source `8fbfc50`; the first edition, [PA-P-rerecord.md](development/reports/PA-P-rerecord.md),
describes each row) and of the independent reviewer's own measurements, which are named as "the
independent review" where they are used. Nothing in the method was fitted to any of them.

### What is compared

| Reference | What it judges | Where it is held |
| --- | --- | --- |
| The app's Cowell method from the same state (the field to degree and order 20, NRLMSISE-00 drag, no Sun, Moon or sunlight), to its own stop | lifetimes: the check families P4, P6, P12, Z1, Z8, Z12 (a) and the independent review's 62 | `tests/astro-propagate-nature.test.ts`; fixtures under `tests/fixtures/astro/propagate/`, made with the Cowell core before each term existed |
| Orekit 13.1.9: five lifetimes of 28 to 49 days (PA-R; the field to 20 × 20, the Sun and the Moon, NRLMSISE-00 at F10.7 140, Ap 15), held out and opened once after the freeze | lifetimes in the ordinary regime, independently of the app's Cowell method (check P8) | the same test file; `tests/fixtures/astro/drag/orekit-drag.json` |
| The Cowell core without drag, by differences over 30 and 60 days | the zonals' rates (Z2), J2's second-order rates (Z7), drag's rates of the plane and of the perigee (Z9, Z11) | the same test file |
| A fixed-axis J2 integration written by the checks' author (fourth-order Runge–Kutta about z of TEME of the epoch) | J2's second-order rates where the pole's motion would hide them (Z7's inclinations, Z10) | `make_j2second.mjs`, `j2second.json` |
| An independent quadrature of Gauss's equations | `zonalRates` itself (Z6, within 10⁻⁶ of the largest rate) | `tests/astro-propagate-short-period.test.ts` |
| One drag-free revolution of the Cowell core under J2 alone, on 342 orbits | the conversion between osculating and mean elements and the radius term (P1, P2, P3, P11) | the same file |
| The method before PA-P (main), judged by the Cowell method on 17 short-lived cases | whether each large difference from main is in the new method's favour | the independent review of Task 9; no test |
| Real objects: seven spheres of known mass and size, the four Long March 5B core stages, 66 rocket stages of 2023–2025, NAPA-2, 100 re-entries of 1985–2004 | the whole chain, density model and drag coefficient included | `tests/activity.test.ts`, `tests/reentry.test.ts`, `tests/ballistic.test.ts`, `tests/heavy/reentry-agencies.test.ts` (§6, §7) |

The Cowell method shares the density and nothing else with the mean method's dynamics, so the
first row cannot see an error of the density. PA-R ties the density to two implementations that
share no code with the app's port: the NRL Fortran, within 1.878·10⁻⁵ (0.333 of its bound), and
Orekit along a day of two orbits, within 4.7 mm and 1.1 cm; the app's five Cowell lifetimes are
within 0.5 s of Orekit's ([PA-R-drag-reference.md](development/reports/PA-R-drag-reference.md)).

### Tolerances

Fixed before the comparison: 3 % for each lifetime against the Cowell method; 1.0 % for the
spread of the lifetime over eight instants of the first revolution (P5; the plan's 0.5 % was
amended before any module existed, on the tesseral terms' measured 109 to 279 m in the
semi-major axis, which no J2 theory removes); 0.2 % between the default step and a quarter of it
on five circular orbits (P10); 3 % plus PA-R's bound for the Cowell method (5,508 to 5,522 s) for
P8, and 1.0 % for its spread; for a rate judged by differences, the larger of 10 % of the change
and three times the reference's noise. A bound that could not be met stopped the package; none
was loosened to pass. The amendments are listed under "How the checks were made".

### Results

**Against the Cowell method.** Per cent of the Cowell lifetime, mean method less Cowell. "Before"
is main for P4, P6 and P12, and for the other rows the package's own head before the zonals, J2's
second order and drag's rates of the plane were built (`0d6ed6a`: the conversion, the radius term,
the midpoint step and J3 alone), because that is where the independent review measured them.

| Family | Orbits | Before | Now |
| --- | --- | --- | --- |
| P4 | 400 km circles at 0.5°, 28.5°, 51.6°, 98°; 300 and 550 km at 51.6°; 400 km at 51.6° with the Sun as measured from 2024-05-01 | +10.6 to +24.5 % (main) | +0.44, +0.27, +0.18, −0.16, −0.00, +0.08, +0.88 % |
| P5, the spread over the first revolution | the same seven | 1.6 to 40.8 % (main) | under 1.0 % (0.29 to 0.69 % when the zonals were built) |
| P6, both methods from a mean state | the same seven | +10.6 to +24.5 % (main) | −0.02 to +0.46 % (when the zonals were built) |
| P12 (a) | perigee 350 km, e = 0.02, 51.6°, perigee argument 0°, 90°, 270° | +7.72, −10.81, +1.29 % (main) | −0.28 to +0.08 % |
| Z1 | perigee 300 km, e = 0.05 at 60°, 62°, 63.4°, 65°, 67°, two perigee arguments (ten) | −30.05 to +33.81 % | −0.61 to +0.50 % |
| Z8 | e = 0.1 and 0.2 at 62° to 65°, up to four years (twelve) | −45.57 to +38.72 % | −0.59 to +0.50 % |
| Z8, the first long case | 63.4°, e = 0.2, seven years (Cowell 2,559.5 d) | −54.29 % | +2.68 % against the whole field; +0.15 % against the zonals alone (the named limit, register R-04) |
| Z8, the second long case | 63.4°, e = 0.05, six years (Cowell 2,148.2 d) | −46.28 % | −0.16 % |
| Z12 (a) | 600 km circles at four inclinations and 0.3, 1 and 3 m²/kg, and two cases that stalled (fourteen) | before the repair of the run's end: two stalled, four ended on a state that is no orbit | all within 0.41 % |
| The independent review's 62 lifetimes, 2 days to 10.6 years | the families above with 27 orbits of its own: e to 0.2, 0.5° to 145°, retrograde critical, sun-synchronous | worst −54.29 % | none over 3 %: the largest +2.68 % (the named limit), then +1.19 % |

**Against Orekit (P8).** The mean method at its default step from each object's stored state,
with J2, the zonals and drag; Orekit's runs also carry the Sun, the Moon and the tesserals.

| Object | Orekit | Mean method | Difference | Spread over the first revolution |
| --- | --- | --- | --- | --- |
| L05, 350 km, 5° | 28.0897 d | 28.1094 d | +0.070 % | 0.473 % |
| L28, 28.5° | 32.9517 d | 32.9155 d | −0.110 % | 0.398 % |
| L52, 51.6° | 43.4400 d | 43.3326 d | −0.247 % | 0.300 % |
| L98, 98° | 49.0137 d | 48.9874 d | −0.054 % | 0.240 % |
| E02, e = 0.02, 51.6° | 31.2049 d | 31.1389 d | −0.212 % | 0.309 % |

All five are within 0.25 % against a bound of about 3.2 %. The set was opened once, on the source
frozen at `287c81f` (+0.070, −0.108, −0.246, −0.053, −0.210 %); the figures above are after the
repair of the run's end, which shortened each lifetime by under a minute.

**Against main, on the cases where the two differ most** (the independent review's follow-up of
Task 9; its figures, measured by no one else). On the 712 orbits of a scan of 1,032 that come down
in both, the new method differs from main by −61 % to +52 % (median −3.2 %). The fifteen largest differences each way fall into groups; 17
short-lived cases of those groups were run with the Cowell method:

| Group | What main lacks | Cases | New method against Cowell | Main against Cowell |
| --- | --- | --- | --- | --- |
| near the equator, 28.5° and 145° | the drag sampled where the orbit is under J2 (about 10 km lower than the mean ellipse) | six, 3 to 69 d | −0.80 to +0.20 % | +12 to +50 % |
| 98°, and 51.6° eccentric | the same term with the other sign | seven, 7 to 315 d | −0.66 to +0.76 % | −13 to −34 % |
| the critical inclination | the zonals' and J2's second-order forcing of the eccentricity | one, 1,253.0 d | +0.16 % | +66 % |
| very strong drag, lives over a day | several | three, 6.5 to 55 d | −0.41 to −0.11 % | −1.6 to +24 % |

The new method is within 0.80 % of the Cowell method in all 17; main is 1.6 to 66 % off. Not run
with the Cowell method: the −61 % row itself (600 km, 63.4°, 2,274 d against main's 5,860 d) and
the other multi-year rows.

**The app's own pinned answers** moved accordingly: the sixteen mean-method lifetimes of
`lifetimes.json` by −21.65 % (the lifetime window's hand-off at 420 km and 51.6°, whose state is
now read as osculating) to +13.75 % (250 km sun-synchronous); the drag make-up by +16.05 % on an
equatorial 500 km circle (15.14 against 13.05 m/s a year); the stored design's `sat.lifetime` by
+7.853 % and its `sat.dvMargin` by +4.168 %. All 43 rows are in the re-record table.

**Against real objects: agreement did not improve.** The propagation is now right against direct
integration, and an early bias against real objects that the old method's own error partly hid is
seen whole.

| Sphere (`tests/activity.test.ts`, the Sun as measured) | Days in orbit | Main | Now |
| --- | --- | --- | --- |
| Starshine | 258.2 | 238.4 d, −7.67 % | 232.47 d, −9.95 % |
| Starshine 2 | 130.8 | 132.8 d, +1.52 % | 129.62 d, −0.94 % |
| Starshine 3 | 478.2 | 385.7 d, −19.35 % | 400.47 d, −16.26 % |
| ANDE MAA | 367.6 | 286.9 d, −21.96 % | 277.81 d, −24.42 % |
| ANDE FCal | 519.5 | 399.2 d, −23.17 % | 388.21 d, **−25.28 %** |
| ANDE-2 Castor | 383.4 | 300.1 d, −21.74 % | 288.98 d, −24.63 % |
| ANDE-2 Pollux | 241.4 | 186.4 d, −22.79 % | 179.60 d, **−25.60 %** |

All seven come down early, by 0.9 to 25.6 % (before: six early and one 1.5 % late). The mean
absolute log ratio is 0.2059 with the Sun as measured (0.1893 before) and 0.9073 with a fixed
moderate Sun (0.8956).

- **The four Long March 5B core stages** (`tests/reentry.test.ts`; days after the first element
  set). Y2, the stage of the worksheet and the case lesson: predicted 8.084 d (9.318 d before),
  window 6.467 to 9.700 d, actual 9.712 d: **outside the window by 0.0118 d, 17.0 minutes**; the
  error is −16.8 % (−4.1 % before). The other three stay inside: Y1 5.243 d (−13.4 %), Y3 6.306 d
  (+3.6 %), Y4 3.672 d (−5.2 %). The mean absolute error is 9.76 % with the Sun as measured
  (7.16 % before) and 24.97 % with a moderate Sun (16.64 %).
- **The 66 rocket stages from their first element set** (`tests/ballistic.test.ts`): 31 of 66
  inside the ±20 % window (33 before); 27 of 58 near-circular orbits (29); 4 of 8 transfer orbits
  (unchanged); after the screen 30 of 61 (32) and 26 of 55 (28); by whether the mass is an
  estimate [43, 25] and [23, 6] (were [43, 26] and [23, 7]). Twelve stages changed side, seven out
  and five in. The arm fitted from the decay rate is unchanged: 14 fitted, 13 predicted, 7 inside.
- **The coefficient fitted from two element sets** against the spheres' known C_D A/m: −10.0,
  −0.4, −12.2, −24.7, −25.3, −28.4, −22.0 % (Starshine 1 to 3, ANDE MAA, ANDE FCal, ANDE-2 Pollux,
  ANDE-2 Castor; before: −8.3, +1.6, −15.0, −23.0, −23.5, −26.3, −19.8 %). All seven are now under.
- **NAPA-2**: +18.41 % as a tumbling box of its size (2,138.4 d against 1,806 d in orbit; +8.05 %
  before), 6.59 points inside its 25 %; −28.99 % with the coefficient fitted from its first set's
  decay (−27.85 %).
- **The agencies' way, 100 objects** (`tests/heavy/reentry-agencies.test.ts`, the coefficient
  fitted from each object's own decay): 80, 85 and 79 inside at 30, 10 and 5 days (81, 85, 79
  before); the median error +1.8, −0.5, +0.5 % and the median absolute error 7.3, 6.1, 8.1 %. The
  criteria at 30 and 10 days are met (80.0 % against 70 %; 85.0 % against 80 %); **the 5-day
  criterion is missed, 79.0 % against 80 %**, as it was before. Where the coefficient is fitted
  from the object's own decay the result holds.

**Misses pinned by name**, with the owner's approval (S20 Appendix A, step 5): CZ-5B Y2 outside
its window by 17.0 minutes; ANDE FCal 25.28 % and ANDE-2 Pollux 25.60 % beyond the 25 % bound
(ANDE-2 Castor passes by 0.37 point and ANDE MAA by 0.58); the size arm's counts 31 of 66, 27 of
58, 30 of 61, 26 of 55, [43, 25] and [23, 6]; the heavy file's 30-day count of 80.

**Figures elsewhere in this document that these supersede.** The sections below were written
before PA-P and are left as the record of what was measured then.

| Where | It says | Since PA-P |
| --- | --- | --- |
| §6, "The Sun's activity in the lifetime" | the seven spheres +1.5 to −23 %, all within 25 % | −0.9 to −25.6 %; two beyond 25 %, pinned by name |
| §6, the same, "The two methods agree to 7 %" (Starshine 2) | Cowell 142.6 d against the mean method's 132.8 d, the Cowell run started from mean elements taken as osculating | the mean method gives 129.6 d; the Cowell run was not made again |
| §7, "Re-entry prediction" | all four Long March 5B stages inside the window | three inside; Y2 outside by 17.0 minutes |
| §7, "The drag fitted to the tracking" | the coefficient fitted to two sets, for example ANDE-2 Pollux −26.3 % | −28.4 %; all seven under, by 0.4 to 28.4 % |
| §7, the same | 33 of 66 stages inside (29 of 58 near-circular); 32 of 61 after the screen | 31 of 66 (27 of 58); 30 of 61 |
| §7, the agencies' way | 81 of 100 inside at 30 days | 80 of 100; 85 and 79 at 10 and 5 days unchanged |
| §7 and §9, NAPA-2 | +8.0 % as a box of its size; −28 % with the fitted coefficient | +18.4 %; −29.0 % |
| §9, lifetimes of the satellite bench and of the requirements page at a fixed level | the figures printed there | not measured again in this section; the design request of THEOS-2 moved by +7.85 % and that of NAPA-2 by +5.70 % |

### What agrees

- Against the Cowell method no lifetime that was measured is over 3 % off, from 2 days to 10.6
  years, from 0.5° to 145°, to e = 0.2, with the largest on an orbit whose whole-field reference
  itself moves by +1.5 % and +6.1 % when the area is changed by 1 %.
- Against Orekit, which shares no code with the app, the ordinary regime is within 0.25 %.
- The spread of the lifetime over one revolution, the audit's finding, is under 1 % where it was
  1.6 to 40.8 %; what is left is the tesseral terms in the starting state.
- The rates were each pinned by differences against an integration, not only through lifetimes:
  the zonals' within 1.25 % of the Cowell change on all twelve (the independent review), J2's
  second-order node and perigee rates within 0.062 of their bounds, drag's turning of the
  eccentricity vector within 0.127 of its bounds at a fine step.
- What must not move did not: every Cowell answer from an osculating state without the table is
  bit for bit what it was (P7), and the flights, passes, eclipses and SGP4 are untouched.

### Findings

- **Four defects, not one.** Converting the state was not enough. The method also sampled the
  drag on the mean ellipse, which under J2 is not where the orbit is (−9.7 km on the equator to
  +4.6 km at 98°, at 400 km); its step was of the first order (+0.9 % at 51.6°); and it had no
  term of the field beyond J2 (±6.5 % at e = 0.02, by the perigee's direction).
- **The critical inclination took three terms.** With J3 alone an eccentric orbit between 60° and
  67° was off by up to +34 and −30 %. The zonals to degree 20 closed it at e = 0.05; the
  independent review then found it open at e = 0.1 and 0.2 (to −12.6 %), from J2's second-order
  long-period rate; with that built, a seven-year case stood at +17.0 %, from drag's rate of the
  inclination in air that turns with the Earth. Each was built before the merge under the owner's
  answer "6.ข" as the session read it, and the owner accepted the three with the table.
- **The stall was the package's own defect.** The independent reviewer found that under very
  strong drag the method could sit just above the re-entry line for ever: a 600 km circle at 0.5°
  with 100 m² on 100 kg gave 71.8 days in 54,048 steps (34.5 days at a half step) and a last sample
  with a semi-major axis of −868,814 km. The step's floor of 60 s carried the midpoint under the
  ground, where the density is nil. It was first reported as older than the package; the reviewer
  then showed that main does not stall and that it came in with the package's midpoint step. It
  was repaired before the merge (the run ends at the re-entry line, PHYSICS.md §9.3) and is held
  by Z12. On the reviewer's scan of 1,032 orbits, 15 runs were cut or stalled and 205 had a sample
  that is no orbit before the repair; none after it.
- **The bias against real objects is not the propagation.** It is the open class-C question
  (register R-01).
- **Lives under about a day are outside the method's ground** (register R-02), and the step's
  error is larger on multi-year lifetimes than the checks' orbits show (register R-03).
- **The fitted coefficient is sensitive to its last sample** (register R-13): the repair of the
  run's end moved it on five of the seven spheres, by up to 3.3·10⁻⁴.

### How the checks were made

- **Checks first, by a separate author.** For every task the checks, their fixtures and their
  bounds were written by a reference author before the implementer's code existed, from
  references that do not use the code under test (the Cowell core alone, a fixed-axis integration,
  closed forms). The implementer edited no test. A third seat, the independent reviewer, measured
  each task again with its own scripts and made deliberate breaks. Fifteen of the sixteen
  lifetimes and the EO-PHY-6 case were predicted before the run, and all are within the plan's
  1.5 % of their prediction (the sixteenth, with e = 0.021 and the field beyond J2 on, was outside
  what the prototype could predict and was measured once as a finding); the held-out sets (PA-R's lifetimes, the
  seven spheres) were opened once, after the freeze. Everything was measured once on the frozen
  source: 11,206 tests, the same 18 failing in 12 files as the table's 43 rows, none outside them.
- **Amendments made before any module existed** (2026-12-02, from the reference author's stops):
  P1's along-track part judged less a drift proportional to the time; P3 judged under J2 alone,
  and under the whole field at 1.5 times what the field beyond J2 puts in the semi-major axis;
  P5 at 1.0 %; P10 at 0.2 % on five orbits.
- **Amendments made after a result was seen.** Each is recorded in the package report with what
  was seen, and each was ruled on by the independent reviewer. The report numbers four:
  1. *Z2 compares changes* (Task 5). One of twelve increments failed, the inclination on a
     near-frozen orbit, by 31 times its bound; it held an offset at the epoch (the zonals' own
     short-period term, 3.95·10⁻⁷ rad), not a rate. All twelve are judged as the change from the
     first revolution to the last. The review: the right quantity, nothing loosened that matters.
  2. *Z7's inclinations against a fixed axis* (Task 6). The five inclination changes failed at
     1.5 to 24.8 times their bounds because the Cowell core's field acts about the pole of date,
     whose motion under the orbit (4·10⁻⁶ to 1.1·10⁻⁵ rad in 60 days) is as large as the
     second-order change. They are judged against a fixed-axis J2 integration whose right to
     stand is asserted on the changes that do not depend on the frame. The review: it stands. A
     first proposal was tested and withdrawn.
  3. *The averaging window* (Task 7). A revolution-averaged element is averaged over one
     revolution of the track, and its noise is the spread over eight window starts. Two changes of
     Z10 that had failed at 1.073 of their bounds sit at 0.005 and 0.034. The review: sound, the
     rule followed, and nothing loosened that the rule does not give (two bounds widened, both by
     the eight-start noise and not by the window; Z7's all tightened).
  4. *Z11 at a fine step* (Task 8). A rate is pinned at a step fine enough that the step's own
     error is under a third of the tightest bound (`meanStepLoss` 0.00125); the default step's
     error is a separate, named thing (register R-06). The review: sound.

  Two more changes of a bound or a reference followed a result and carry the same record. *The
  local scale of P1's and P11's bounds* (Task 2, ruling (f)): one orbit-part of 1,013 missed at an
  e = 0.7 perigee, where three valid first-order forms differ from each other by more than the
  bound; the first review called it "a sound correction of an ill-posed bound, not a loosening to
  pass, though generous at the perigee". *Z8's long cases by a stated principle* (Task 7, made on
  the reviewer's recommendation): a lifetime whose Cowell reference moves by more than 3 % for 1 %
  of area is judged against the zonals alone, and its whole-field figure is printed as a named
  limit. The review: sound, and not written blind (the scratch builds had already given +2.68 %
  and +0.15 %); nothing was gained by it, since the case is inside 3 % against either reference.
- **The deliberate breaks.** The implementer's five breaks of Task 2 were each caught. The
  reviewers' breaks that passed every check each led to a new pin: `j2` ignored and J3's node part
  (first review; one more, the date of the midpoint's activity, is held by reading only); 24
  quadrature points and degrees 17 to 20 dropped (Task 5's review; now Z6); the second-order
  perigee rate, the second-order node rate, the term applied with J2 off and the cos 2ω part of the
  forcing (Task 6's review; now Z10); drag's node rate zeroed, its turning zeroed and its turning's
  sign flipped (Task 7's review; now Z11, which catches them at 1.8 to 85 times its bounds); the
  60 s floor removed (Task 9's review; Z12 (a)'s ceiling on steps is now 700, the runs taking 246
  to 461).

### Limits that remain, and what could be made better

The owner asked for this register on 2026-12-04: "record the points that are still limits, or
could be made better, so that they can be come back to and improved later". The decision is
recorded in [DECISIONS.md](DECISIONS.md), "Decided 2026-12-02", the row of 2026-12-04 (the second
edition of the re-record table). Each entry can be picked up without the package report.

How to read an entry. *Measured by* says whose figure it is, because their weight differs: **a
check in the suite** (named; it runs in CI), **the independent review** (the reviewer's own
scripts, kept outside the repository; measured by no one else unless said), or **a scratch
estimate** of an implementing seat (one variant, not a derivation). *Held today* says whether a
test would fail if it got worse. *Ordinary use* means satellites and stages of 0.01 to 0.3 m²/kg
between 300 and 800 km that live for days to some ten years.

**What any change of the method costs.** `src/astro/propagate/` is part of main's D-64 content
hash (`node scripts/verification/d64-hash.mjs`), so a change there moves the hash and the heavy
and fleet evidence for main has to be made again on the new one. A change of the mean method's
arithmetic also moves every pinned mean-method answer: the sixteen lifetimes and M08 of
`tests/fixtures/astro/propagate/lifetimes.json`, the mean case of `tests/eo-phy-6/ref/propagator.json`,
M17 and every fitted coefficient, `CZ5B_STORM_DAYS`, `sat.lifetime` and `sat.dvMargin` of
`tests/fixtures/recheck/expected.json`, and the counts of `tests/ballistic.test.ts` and
`tests/heavy/reentry-agencies.test.ts`. That is a re-baseline under S20 Appendix A: pre-register,
predict, measure once, and a before-and-after table for the owner. Below, "the full cost" means
this; "tests only" means no file under `src/` changes and nothing a reader of the site sees moves.

**R-01. Agreement with real objects (the open class-C question).**
- *What.* With the propagation right, every one of the seven reference spheres comes down early;
  the Long March 5B stage of the worksheet is outside its window; half the stages predicted from
  a first element set are outside theirs; the agencies' 5-day criterion is missed.
- *Measured.* Spheres 0.9 to 25.6 % early, ANDE FCal 25.28 % and ANDE-2 Pollux 25.60 % beyond the
  25 % bound; CZ-5B Y2 outside by 17.0 minutes (a prediction 0.12 % longer would keep it inside);
  31 of 66 stages inside; 79.0 % against 80 % at 5 days on 100 objects; the coefficient fitted
  from two sets 0.4 to 28.4 % under the spheres' known C_D A/m.
- *Measured by.* Checks in the suite: `tests/activity.test.ts` ("decay against re-entries on
  record"), `tests/reentry.test.ts` ("known miss (PA-P): CZ-5B Y2 came down 17.0 minutes after
  the end of the window predicted from its first element set"), `tests/ballistic.test.ts`,
  `tests/heavy/reentry-agencies.test.ts`.
- *Held today.* Yes, as misses pinned by name with their figures.
- *To improve.* An investigation, not a change of the propagator: one candidate at a time, each
  against a reference and none by fitting, judged on held-out objects opened once (the audit's
  §3). Two candidates are now excluded: the density port (PA-R: 1.9·10⁻⁵ from the NRL Fortran)
  and the propagation (this section). What is left, as the re-record table names it: NRLMSISE-00
  itself at low solar activity; the drag coefficient 2.2 assumed; the area; and, from the audit,
  the activity inputs and their dates. It would start from
  `tests/fixtures/space-weather/spheres.json` (the four ANDE spheres are the most early, 24.4 to
  25.6 %) and from the coefficients fitted from two sets above, which are under the known
  C_D A/m by about as much as the lifetimes are early: the fit takes in the same error.
- *Cost.* What it finds decides. A change of the density model or of a default coefficient is the
  full cost and changes every lifetime on the site.
- *Ordinary use.* The largest thing in this register: a lifetime from size and mass is 1 to 26 %
  early on the objects that can be checked, and the page's fixed texts say so (they are drafted
  for the owner in [PA-P-texts.md](development/reports/PA-P-texts.md)).

**R-02. Lives under about a day.**
- *What.* Where an orbit comes down within some ten revolutions the averaged method is outside
  its ground, and it is short of the Cowell method.
- *Measured.* −4.1 % (600 km, 0.5°, 10 m²/kg, a life of 16 h), −4.75 % (400 km, 15 h), −8.9 % and
  −18 % (200 km, 0.1 m²/kg, 6 h and 2.6 h); −2.7 % at 24 h. Above about a day the method is
  within 0.8 %. Under one revolution both methods are meaningless (Cowell 1,399 s, the mean method
  104 s, main 240 s). Main is farther from Cowell in all four (+7 to +32 %, and −25 %). It is not
  the step (a half step gives the same) and not the end rule.
- *Measured by.* The independent review (follow-up of Task 9). The cause as stated (the orbit
  changes by a large part of a scale height within one revolution) is the orchestrating session's
  reading, not a measured decomposition.
- *Held today.* No.
- *To improve.* First decompose the cause against the Cowell method. The likely remedy is in the
  callers, not the method: the lifetime window (`src/ui/lifetime.ts`, `src/ui/lifetime-request.ts`)
  and the re-entry prediction (`src/orbit/reentry.ts`) would send a case whose mean-method answer
  is under about a day to the Cowell method.
- *Cost.* A caller's change, not the propagator's: a pinned re-entry prediction moves only if it
  is that short. Text for the page would be the owner's.
- *Ordinary use.* Rare: it needs 10 m²/kg, or a start at 200 km. It does reach the re-entry tool
  in an object's last hours.

**R-03. The step's error, in three tiers, and the five-day cap.**
- *What.* The step is a midpoint step that loses at most 0.5 % of the height left, capped at five
  days and floored at 60 s. Its error is small where the loss rule sets the step and larger where
  the cap does, and it does not fall steadily with the step.
- *Measured.* (1) On the 34 lifetimes of the checks (P4, P12, Z1, Z8): 0.16 % at most against a
  quarter step. (2) On multi-year lifetimes of ordinary satellites about 0.7 %: sun-synchronous
  600 km, 10.6 years, −0.74 %; 500 km at 98°, 3.5 years, −0.68 %, each against a sixteenth of the
  step (at a sixty-fourth the second is 0.02 % from Cowell). (3) At extreme area-to-mass up to
  about 2.2 %: 1,000 km, 63.4°, 10 m²/kg, high activity, +2.22 % against a half step and +1.19 %
  against an eighth; of 653 orbits, 19 differ by over 0.5 % between the default and a half step, 9
  by over 1 % and 1 by over 2 %. One of the nine is an ordinary orbit and is the worst found in
  that range: 600 × 967 km, 98°, 0.1 m²/kg, high activity, +1.16 % (+0.66 % against an eighth);
  the next there are −0.47 % and −0.41 %. Not covered by the scan: 300, 500 and 700 km, and the
  149 ordinary orbits that stay up 20 years. Tiers 2 and 3 are older than PA-P.
- *Measured by.* Tier 1: the independent review and the reference author (0.160 %, both). Tier 2:
  the independent review; the reference author confirmed the 500 km figure (−0.676 %). Tier 3: the
  independent review alone.
- *Held today.* Partly: "P10: the mean method at its default step against a quarter of it" holds
  0.2 % on five circles at 300 and 400 km; "Z12 (c)" holds 2 % between the default and a half step
  on 180 strong-drag orbits near the equator. Nothing holds tier 2 or the ordinary worst case.
- *To improve.* `src/astro/propagate/front.ts`: `STEP_MAX` (the five-day cap) and the step rule in
  `meanElements`. A shorter cap or a step that also bounds the turn of the perigee would be the
  first things to try, each measured against a sixteenth of the step on the tier-2 orbits.
- *Cost.* The full cost; and time, since multi-year runs are the ones the cap makes fast (a 100
  year run at 700 km takes 6,739 steps today).
- *Ordinary use.* Under 1 % on everything ordinary that was measured but one orbit; small beside
  R-01 and beside the 15 % of the density model.

**R-04. Multi-year lifetimes at the critical inclination against the whole field.**
- *What.* The method carries no tesseral term. On an eccentric orbit within about a degree of
  63.4° that lives for years, tesseral resonance crossings kick the inclination, and the lifetime
  under the whole field becomes ill-conditioned.
- *Measured.* The one case judged so (63.4°, e = 0.2, perigee argument 225°, 4 m² on 100 kg,
  2,559.5 d): the mean method is +2.68 % from the Cowell method with the whole field and +0.15 %
  from it with the zonals alone; the tesserals move the Cowell lifetime by −2.46 %, and 1 % of
  area moves it by +1.5 % and +6.1 %. On the second long case the tesserals' share is 0.015 %
  (2,148.526 d with the zonals alone against 2,148.200 d with the whole field: the independent
  review's figures of Task 7; an earlier text of this entry said 0.1 %, which that review could
  not trace).
- *Measured by.* A check in the suite, "Z8: the mean method near the critical inclination at
  e = 0.1 and 0.2", which asserts 3 % against the zonals alone on this case by the stated
  principle and prints the whole-field figure; the independent review reproduced every figure.
- *Held today.* The +0.15 % is asserted (3 %); the +2.68 % is printed, not asserted, on purpose.
  The other thirteen rows' sensitivity to the area was not measured. Not known: the tesserals'
  share on other multi-year critical cases; 116.6° beyond 3.5 years.
- *To improve.* Resonant tesseral terms averaged into the method (`src/astro/propagate/`, a new
  module beside `zonal-rates.ts`), or, cheaper, the lifetime window saying that such an orbit's
  lifetime depends on the field's fine structure and offering the Cowell method.
- *Cost.* The first: the full cost and a new theory with its own checks. The second: text, the
  owner's.
- *Ordinary use.* None for near-circular orbits (within 0.05 % at 63.4°); it concerns eccentric
  orbits at Molniya-like inclinations with a low perigee.

**R-05. The drag is taken on the mean ellipse moved by J2's radius term, not at the osculating
place and velocity of each sample.**
- *What.* `dragRates` moves each sample along its radius by the short-period term and keeps the
  mean ellipse's velocity and weights. The short-period change of the velocity, of the same order,
  is left out.
- *Measured.* A scratch variant that took the drag at the osculating state of each sample moved
  lifetimes by −0.44 % at 400 km and 0.5°, −0.23 % at 28.5°, −0.05 % at 51.6°, +0.13 % at 98°,
  −0.02 to −0.08 % on the e = 0.02 orbits; P4's six rows against Cowell would go from +0.44,
  +0.27, +0.18, −0.16, −0.00, +0.08 % to about 0.00, +0.04, +0.13, −0.03, −0.04, +0.02 %.
- *Measured by.* A scratch estimate of the implementing seat (the examination of Z11), not a
  derivation: a consistent first-order treatment also needs Gauss's equations at the osculating
  elements and the conversion's own derivative.
- *Held today.* No (P4's 3 % holds the sum).
- *To improve.* `src/astro/propagate/front.ts`, `dragRates`: the sample's state from `oscFromMean`
  and the consistent first-order terms, derived first and checked against the Cowell core by
  differences as Z9 and Z11 are.
- *Cost.* The full cost; it also moves `dragMakeupPerYear` and the fit from a decay rate, which
  call `dragRates`. No extra call of the atmosphere, so little time.
- *Ordinary use.* Up to 0.4 % near the equator, less elsewhere. It is the largest known part of
  what is left against the Cowell method on circular orbits.

**R-06. `advance` lays drag's change of the eccentricity along the direction at the step's start.**
- *What.* Within a step the eccentricity vector's length changes along the direction the vector
  had at the start, turned by the perigee's rate, while the rate was taken along its direction at
  the middle. On a near-circle under strong drag the forcing itself turns the vector by tenths of
  a radian in a step, so the vector's error is of the first power of the step.
- *Measured.* 550 km circle, 20 m² on 100 kg, 60 days: e cos ω off by +3.19·10⁻⁵ at the default
  step, halving with the step; e sin ω by −2.94·10⁻⁵ (1.31 times Z11's bound at the default step).
  Lifetimes barely see it: a quarter step moves them by 0.26 % at most on 85 orbits, and a variant
  with the change given as a vector forcing by 0.14 % at most.
- *Measured by.* The independent review and the implementing seat, to the same digits.
- *Held today.* "Z11: drag's turning of the eccentricity vector and its direct node rate" judges
  the rate at a fine step; its default-step form is a regression guard that allows 10 % of the
  vector's change where the method delivers 0.9 to 2.7 %.
- *To improve.* `advance` in `front.ts`: drag's change as a vector forcing where the orbit is
  near-circular. It is not a one-line change: tried on all orbits it made the e = 0.02 orbits of
  P12 worse by 0.05 to 0.13 % at five-day steps, so the form would have to depend on e.
- *Cost.* The full cost.
- *Ordinary use.* Negligible for a lifetime; it matters only to someone reading the eccentricity
  vector of a decaying near-circle.

**R-07. The number of points of the drag quadrature.**
- *What.* 24 points on a circle, 24 and 12 on an eccentric orbit, older than PA-P.
- *Measured.* With four times the points the lifetime is 0.07 to 0.39 % shorter at e = 0.1 to 0.3
  and 0.78 % on the first long case. Drag's turning of the eccentricity vector is 21 % off on that
  orbit, relative to a rate that is 1 % of the rate of e (its absolute error is a third of the
  rate of e's own). On circles nothing is left.
- *Measured by.* The independent review (Task 7, finding 5); the 21 % also by the implementer.
- *Held today.* No: the number of points is pinned by nothing.
- *To improve.* `dragRates`: more points in the perigee arc, or a rule matched to the density's
  scale height. The zonals' 48 points show the way of choosing a count from the integrand.
- *Cost.* The full cost, and time in proportion: the drag average is nearly all of a step's time
  (about 100 µs a call against 3 µs for the zonals).
- *Ordinary use.* Nothing on near-circular orbits; up to 0.4 % on eccentric ones.

**R-08. The pole's motion under the orbit.**
- *What.* The method works about one fixed axis. The equator of date moves under the orbit, which
  swings the inclination with the node's period.
- *Measured.* 4·10⁻⁶ to 1.1·10⁻⁵ rad over 60 days on the critical orbits; with −17.7 % of lifetime
  per 10⁻³ rad on the most sensitive case that bounds a lifetime at about 0.2 %.
- *Measured by.* The reference author (the size) and the implementer (the sensitivity); the
  independent review argued the same bound from the precession rate and checked it on one run.
- *Held today.* No; Z7 and Z10 use a fixed-axis reference so as not to see it.
- *To improve.* A kinematic rate of the inclination and the node from the precession of the pole
  (`front.ts`, `meanRates`).
- *Cost.* The full cost.
- *Ordinary use.* None to speak of: a bounded swing, about 0.2 % at most on the most sensitive
  orbit found.

**R-09. The starting state is converted without the short-period terms of the zonals beyond J2.**
- *What.* `meanFromOsc` is a J2 theory. An osculating state under the whole field also carries
  the other zonals' short-period terms, which stay in the mean elements as an offset.
- *Measured.* On 32 low orbits (250 to 400 km; polar, 98°, equatorial, 51.6°; circular and
  e = 0.02; four places on the revolution): the semi-major axis off by up to 56 m, the perigee
  radius by up to 88 m, the lifetime by 0.18 % at most.
- *Measured by.* The independent review (Task 5).
- *Held today.* No. P5 and P8 hold the spread over a revolution at 1.0 %, most of which is the
  tesserals (109 to 279 m), not this.
- *To improve.* `src/astro/propagate/short-period.ts`: the first-order short-period terms of the
  zonals in the conversion. The independent review's judgement: the design need not be extended
  for the lifetime.
- *Cost.* The full cost for requests that start from an osculating state.
- *Ordinary use.* Under 0.2 %.

**R-10. No conversion of the second order, and no J2 × Jₙ coupling.**
- *What.* The conversion is of the first order in J2; the rates are J2's to the second order and
  the other zonals' to the first. No second-order short-period terms and no mixed terms.
- *Measured.* Not measured apart. What it leaves is inside the figures of the results above
  (under 1 % against Cowell on ordinary orbits).
- *Measured by.* Stated by the implementer as not done (Task 6); no figure.
- *Held today.* No.
- *To improve.* A measurement first: the mean method against the Cowell core under J2 alone,
  drag-free, over years, by differences.
- *Cost.* Tests only for the measurement.
- *Ordinary use.* Not known to matter.

**R-11. The Sun, the Moon and sunlight are not in the mean method.**
- *What.* The method does not read their boxes. High orbits and light objects need the Cowell
  method, as the window's note says.
- *Measured.* Indirectly: P8's Orekit runs carry the Sun and the Moon and agree within 0.25 % on
  lifetimes of 28 to 49 days at 350 km. Nothing was measured for years, for high orbits or for
  high area-to-mass.
- *Measured by.* A check in the suite (P8), for that regime only.
- *Held today.* No.
- *To improve.* Averaged third-body and radiation-pressure rates (a new module under
  `src/astro/propagate/`), after a measurement with the Cowell method of where they change a
  lifetime by more than 1 %.
- *Cost.* The full cost; a new theory.
- *Ordinary use.* Small below about 800 km at ordinary area-to-mass; not measured.

**R-12. Lifetimes of 11 to 25 years are not checked against the Cowell method.**
- *What.* The longest lifetime held against the Cowell method is 10.6 years. The 25-year rule is
  what the satellite bench and the lifetime-to-altitude search answer.
- *Measured.* Sun-synchronous 600 km, 1.5 m² on 100 kg, 3,867.0 d: +0.97 % from Cowell, and each
  of Tasks 5 to 7 moved it away (+0.22, +0.68, +0.90, +0.97 %). At a sixteenth of the step the same
  orbit gives 3,875.4 d, which is +0.22 % from that Cowell figure, so most of the +0.97 % is the
  step (R-03). 500 km at 98°, 3.5 years: +0.75 %. Perigee 500 km, e = 0.1, six years: +0.34 %.
- *Measured by.* The independent review (Tasks 7 and 8); the +0.22 % is this section's division
  of two of its figures.
- *Held today.* No test holds a lifetime over seven years against the Cowell method (M04, 100
  years, is pinned to its own value).
- *To improve.* Tests only: two or three Cowell lifetimes of 15 to 25 years as a fixture. A
  25-year Cowell run takes minutes to hours, so it belongs in the heavy suite.
- *Cost.* Machine time; nothing on the site moves.
- *Ordinary use.* High: it is the regime of the design tools, and it is the least checked.

**R-13. The ballistic fit: the last sample interval, and a search that runs out of iterations.**
- *What.* `ballisticFromSets` (`src/orbit/ballistic.ts`) finds the coefficient for which the run
  reaches the latest set's semi-major axis at the latest set's time. That time is interpolated
  linearly between two samples; when the latest set is from the object's last days the
  interpolation ends on the re-entry sample, where the axis falls steeply (the interval is 0.86 d
  on Starshine). And on two spheres (Starshine 3, ANDE-2 Castor) the search uses all 60 of its
  iterations without reaching its tolerance.
- *Measured.* The repair of the run's end moved the fitted coefficient on five of seven spheres
  by up to 3.3·10⁻⁴ relative (ANDE MAA), about 1.5 of the search's tolerances (10⁻⁴ in log time).
- *Measured by.* The implementing seat, from a replay of the fit's own search that reproduces
  both fitted values on all seven spheres to the last digit; the moves themselves by the probes
  of the re-record table.
- *Held today.* The fitted values are pinned (M17; `tests/ballistic.test.ts`); neither weakness
  is.
- *To improve.* `src/orbit/ballistic.ts`: more samples near the end or an interpolation in a
  variable that is smooth there; and a search that reports when it stops on its iteration limit.
- *Cost.* Not under `src/astro/propagate/`. It moves every coefficient fitted from two sets (in
  the fourth digit) and could move a count of `tests/heavy/reentry-agencies.test.ts`.
- *Ordinary use.* Small: the fourth digit of a coefficient known to 20 %.

**R-14. Checks that are easier or blunter than they look.**
- *What and measured.* (1) P8 is an easy set for what Tasks 5 to 7 repaired: five near-circular
  orbits at 350 km; the method before those tasks already gave −0.03, −0.02, −0.32, +0.04,
  −0.74 %. It says nothing of the critical inclination or of years. (2) Z9 (drag's rate of the
  inclination) is blunt against the whole field: its bounds are 10 to 38 % of the change, the
  rates times 0.8 are caught on one orbit only; the 8 to 12 % by which the method stands off is
  the tesserals, and posed with the zonals on both sides it would hold 2 %. (3) Z2's 10 % is loose
  against the 1.25 % the method delivers: all zonals times 0.95 passes Z2 and is caught by one
  orbit of Z1. (4) Z8's long case cannot validate a term by itself (0.8 times the second-order
  term gave a better figure than the right term). (5) Z12's guard against a stall acts at the
  first progress call after 2 s, which is weak for long durations. (6) The bisection's second way
  out is exercised by Z12 (d); the third by nothing, and no input was found that reaches it.
  (7) `tests/propagator.test.ts`, "turns the plane at J2's secular rate": its bound, 5e-4, is
  65 % of the second-order part of the node rate it now carries (7.75e-4 of the first-order
  rate). It catches the term's absence or its sign, not a term wrong by half; the test reads
  0.9999993. (Z10 (a) holds the term elsewhere.) (8) `tests/d06-disposal.test.ts`, the drag
  make-up on four eccentric orbits: the test's own sum takes the place of each sample from
  `radiusShortPeriod`, the function the method itself calls, so on J2's radius term the test is
  a circle: a wrong term at e > 0 moves both sides alike. It still catches the term's absence
  (7.4 to 16.0 %) and tests what it was written for (the drag's impulse against the burn at
  perigee). The equatorial circle of the same file is not a circle of this kind: there the
  shift is held to the closed form −(3/2)·J2·R²/a within 1 m. (9) The re-check's tolerance for
  `sat.dvMargin`, 1e-4, is relative to the margin, while what the Earth-orientation table moves
  is the Δv kept for drag: a design whose margin is near zero keeps a tolerance near the 1e-12
  floor and would still read "differs" between two builds. Not met by the stored record
  (margin 33.2 m/s). (10) The margins of the misses pinned by name (3 minutes about the 17.0 of
  CZ-5B Y2; 0.1 point about the two spheres' per cent) are the re-record seat's, not figures the
  owner signed. By the review's own probes they are 0.021 % of the prediction and 0.13 % of a
  lifetime, the whole Earth-orientation table moves the CZ-5B pin by 0.11 s, and the sphere
  pins read no refreshed data.
- *Measured by.* The independent review (Tasks 5 to 9) for (1) to (6); the independent review of
  the re-record (2026-12-04, on `77aafcf`) for (7) to (10).
- *Held today.* These are statements about the tests.
- *To improve.* Tests only: Z9 with the zonals alone on both sides; Z2 at a bound nearer what the
  noise allows; a held-out Orekit set at the critical inclination and over years (PA-R's
  generator, `tests/fixtures/astro/drag/make_drag_trajectories.py`). For (7), a bound of 1e-5
  would hold on what the test reads today (the review's figure). For (8), an independent form:
  at zero inclination J2's pull in the plane is central, −μ/r² − (3/2)·μ·J2·R²/r⁴, so the test
  can integrate that planar orbit itself; or hold the term at i = 0, e > 0 to Brouwer's S1, of
  which the circle's closed form is the e = 0 case (both the review's proposals, neither
  built). For (9), not designed: the tolerance would have to follow the Δv kept for drag, not
  the margin (`src/lessons/recheck.ts`), and the table it changes is one the owner signed. For
  (10), the owner's word on the two margins, or none: they are stated in the tests.
- *Cost.* Tests only, but for (9), which is a file under `src/` and a signed tolerance.
- *Ordinary use.* None directly; it decides how much a later change can break unseen.

**R-15. The measured-activity path.**
- *What.* With the Sun as measured the indices change from day to day, and a step reads one set
  of them (the middle's day, or the mean over a step of more than a day).
- *Measured.* P4's measured row is +0.88 % from Cowell and step-sensitive (P10 prints 0.81 %
  between the default and a quarter step; the storm of 10 and 11 May 2024 falls inside a step).
  Under a synthetic series that flips daily between 65 and 250 (not data) the default and a half
  step differ by up to 56 % (31 of 72 orbits over 2 %), and the method is +23 % from Cowell where
  main is −12 % and −2.4 %; with a milder synthetic series it is −0.5 and −0.7 %.
- *Measured by.* A check in the suite for the one row; the independent review for the rest.
- *Held today.* Only by P4's measured row (3 %) and through the callers' tests with real data
  (the spheres, the Long March 5B stages). P10 prints the row and does not bound it.
- *To improve.* Tests first: three or four Cowell lifetimes under measured activity at other
  epochs. Then, if needed, `meanElements`: a step that does not span a jump of the indices.
- *Cost.* Tests only for the first; the full cost for the second.
- *Ordinary use.* Real: the re-entry prediction and the spheres run on measured activity. On
  plausible data the method is within 1 %.

**R-16. Things that nothing pins.**
- *What.* The date of the midpoint's activity (held by reading; a break moved P4's measured row
  from +0.21 to +0.11 %); the number of points of the drag quadrature (R-07); the edges with drag
  on (i = 0, 180°, e = 0: scratch runs only); the edges through the second-order term (scratch
  run); `handoffNature` and the playground's set and clear places of its entry state (read, and a
  guard that reads the source text, which is brittle); P1's along-track part on ten orbits at
  26,560 km and e = 0.7; P11 holds `radiusShortPeriod` to `oscFromMean`, not to a reference; the
  first-order theory under the zonals above e = 0.2 with drag.
- *Measured by.* Named as not checked by the implementer, the reference author or the independent
  review, each in its own section of the package report.
- *To improve.* Tests only, one case each.
- *Ordinary use.* None directly.

**R-17. The pages at the edges of the method.**
- *What.* A hand-off is accepted from a perigee of 100 km (`HANDOFF_MIN_PERIGEE`), and the method
  calls an orbit down at 120 km. A start between the two reaches the lifetime window and reads a
  re-entry in "0.0 days" with a chart of one point. A start that is no ellipse (e ≥ 1, or a
  semi-major axis under the Earth's radius) returns one sample and no lifetime; a start under the
  line returns lifetime 0, where before the repair it returned the length of one step.
- *Measured by.* The independent review (Task 9, notes 4 and 5), by reading the callers and by
  runs of the method; not run in a browser.
- *Held today.* "Z12 (e): the mean method at the edges (a record of today's contract)" holds what
  the method returns. Nothing holds what the pages show.
- *To improve.* `src/ui/lifetime.ts`: a sentence for an orbit that is already at the re-entry
  line, and for a state that is no orbit; or the hand-off's floor raised to 120 km
  (`src/orbit/handoff.ts`). Wording is the owner's.
- *Cost.* A page change and a browser journey; no propagator change.
- *Ordinary use.* An edge a student can reach by ending a flight just above the atmosphere.

**R-18. Orbits that take thousands of steps.**
- *What.* On an eccentric orbit with a low perigee the step rule (0.5 % of the perigee's margin
  at the present rate of the semi-major axis) gives very many short steps.
- *Measured.* 46 of 1,032 scanned orbits take over 2,000 steps (the most 7,031; e = 0.05 to 0.2
  over a perigee of 200 to 400 km); the same 46 before the repair, 40 on main. With e ≥ 0.7 over
  a perigee of 121 to 150 km a run takes 6,000 to 10,500 steps and was not down within the
  reviewer's time guard.
- *Measured by.* The independent review (Task 9, finding 6). Older than PA-P.
- *Held today.* No: Z12's ceiling on steps covers circular orbits under strong drag only.
- *To improve.* The step rule in `meanElements`: a margin that follows the perigee's own rate,
  (1 − e) da/dt − a de/dt, instead of the semi-major axis's.
- *Cost.* The full cost.
- *Ordinary use.* Slow, not wrong: transfer-orbit stages in the re-entry tool take longer.

**R-19. The time.**
- *What.* The midpoint step takes the drag average twice a step, and three times for a step over
  a day.
- *Measured.* On a quiet machine, against main: the lifetime search 184 → 464 ms at 400 km and
  558 → 1,322 ms at 600 km; the re-entry prediction 245 → 556 ms; 2.3 to 2.5 times. The ballistic
  fit is 2.8 times faster (11.4 → 4.1 s). Nearly all of it is the midpoint step: the zonals added
  1 to 6 % on one case, drag's rates of the plane 1 to 2.3 %, the repair of the run's end nothing
  that a paired timing shows (312.6 against 312.0 ms).
- *Measured by.* The timing probe of the re-record table, twice.
- *Held today.* No time is asserted.
- *To improve.* The owner was offered a larger step and chose to accept the time (option ก; the
  other was "ขยายก้าว", enlarge the step). A larger step is R-03 made worse, so it would have to be
  bought with a better step first. Nothing else was examined in the package; where the time
  could be won without a larger step (the drag average is nearly all of it, R-07) is an open
  question, not a measured one.
- *Cost.* The full cost for anything that changes the arithmetic.
- *Ordinary use.* Half a second where it was a fifth; the lifetime-to-altitude search runs the
  method many times and is the place a user would notice.

**R-20. The browser journey for the playground's entry state.**
- *What.* An orbit that comes into the playground from a flight or from the sky is osculating; the
  playground keeps that entry state, converts it once and hands mean elements to the lifetime
  window. The function is tested (`tests/playground-lifetime-handoff.test.ts`); where the page
  sets and clears the kept state is checked by reading and by a guard on the source text only.
  With a plan active and not adopted the orbit is handed over as the plan's Kepler state, not
  converted (an error of up to the short-period amplitude, some kilometres in the semi-major
  axis). The playground's drift takes the field's own constants since OE-9 step 2. The GM and the
  radius it uses elsewhere differ from the field's by 7.5·10⁻¹⁰ and 1.1·10⁻⁷.
- *Measured by.* The reference author and the implementer of Task 3 (not run in a browser).
- *Held today.* The function, yes; the page's wiring, no.
- *To improve.* A journey under `tests/browser/journeys/`: a flight handed to the playground,
  the lifetime window opened, the request's state compared.
- *Cost.* Tests only.
- *Ordinary use.* It is the path of "Continue in orbit", then "Orbit lifetime": common.

**R-21. A single copy of the Earth-orientation table (the size offset), and answers that depend
on its content.**
- *What.* The propagator's callers import the table in code; the Sky panel and the data dialog
  still fetch `public/data/earth-orientation.json`. The import is why two bundle ceilings were
  raised (`other chunks` 2,279 → 2,363 kB, `precache code` 11,223 → 11,307 kB; 76 kB of the
  increase is the table). And since the file is refreshed with each deploy, an answer stored in
  one build and computed in a later one differs by up to 6.8·10⁻³ % of a lifetime.
- *Measured by.* The bundle-budget script on the frozen source; the audit for the 6.8·10⁻³ %.
- *Held today.* The ceilings are in `budgets.json`. `sat.dvMargin`'s re-check tolerance becomes
  10⁻⁴ relative for that one measure, by the owner's answer.
- *To improve.* The Sky panel and the data dialog reading the imported table, which takes about
  75 kB off the precache's data: a package of its own, named as the offset when the ceilings were
  raised.
- *Cost.* A page change; no propagator change.
- *Ordinary use.* None seen by a user; it is the bundle's size.

**R-22. The `stage2-preflight` renderer crash on Pages.**
- *What.* The Pages run of PA-R's merge failed in this browser journey with "Target crashed",
  the fourth occurrence (K1-83 / M-PLATFORM-061). PA-R changed no file of the app.
- *Measured.* 4 failures in 162 Pages runs of the journey, 0 in 370 CI runs, 0 in 46 local runs.
  The cause is not established; the runner, the browser's software GL, the app and the journey
  are each not excluded.
- *Measured by.* The session's investigation,
  [stage2-preflight-crash-2026-12.md](development/reports/stage2-preflight-crash-2026-12.md).
- *Held today.* Recorded; the owner chose to change nothing (option (a)).
- *To improve.* Option (b) of that report, waiting for the next occurrence: a tests-only change of
  `tests/browser/harness.mjs` so that the next crash records the renderer's exit, memory and a
  crash dump.
- *Cost.* About a day of test code and a review.
- *Ordinary use.* None in the app; it can stop a publish.

**R-23. What the plan and the audit leave for W-L or after it.**
- The flags of `src/astro/base/time.ts` (M3: the leap-second table ends at 2017-01-01 with no
  expiry flag; forecast Earth-orientation values are not flagged; before 1960 TT is about 1.3 s
  off with no flag) and any change of code for the velocity of `gcrfToItrfState` (M4: 7.3·10⁻⁵ m/s
  at 7,000 km and 4.4·10⁻⁴ m/s at geostationary height from a constant rotation rate) wait until
  W-L has merged, because W-L's plan cites that file line by line.
- The duplicated constants (M7: J2 and the rotation rate in `src/physics/constants.ts` against the
  field's and the base's; a third ellipsoid in `src/orbit/applications.ts`), which S20-WL leaves
  for later.
- The point-mass step schedule (PF-15). The original halving changed position by 1.27 km at
  500 s. [W-L Task 3 (k)](development/plan/S20-WL.md) corrected the timing of known changes,
  depletion and delayed separation, hold-down release, the fairing decision, rounding at the
  tail-off reserve and the strap-on throttle step. It also exposed a separate RK4 sub-step
  count. [§10](#10-re-running) records the remaining non-monotone result at 500 s.
  The follow-up after W-L must decide how often guidance is sampled, how to handle max-Q
  hysteresis and solid propellant, and how to locate switches, cut-off and burn completion
  ([step study](development/reports/W-L-measure-steps.md)).
- The re-entry default (the audit's §3): make the fitted coefficient the default where the data
  allow, give the eccentric Cowell path a bound, and have the tool say whether the coefficient
  comes from the object's own tracking.
- The Cowell tolerance (M8): 10⁻¹³ takes 3.3 times the steps of 10⁻⁹ for a lifetime change of at
  most 2·10⁻⁵ relative.
- Documents owed by the plan's PA-D and PA-P, written by PA-D after PA-P merged:
  - the section saying step by step what W-O's re-baseline did and did not do against Appendix A
    (I5): the last section of
    [PA-P-propagator.md](development/reports/PA-P-propagator.md);
  - one page for the owner, row by row from W-O's re-record table (I6):
    [W-O-rerecord-summary.md](development/reports/W-O-rerecord-summary.md). Whether a row is
    reopened is the owner's decision;
  - the statements in PHYSICS.md §9.3 of M4's limit and dates, of the tide-free field with no tide
    modelled (M5) and of the three height definitions (M6);
  - W-O's changelog line, corrected in its fragment so that it no longer reads as if Orekit checked
    lifetimes.
- Not measured with the re-record table: the browser halves (`tests/browser/journeys/recheck.mjs`,
  `tests/browser/t1/worker-digests.mjs`). The rest of the heavy suite and the fleet suite were run
  once on PA-P's last code head (run 47344839300 on `ae1be30`: heavy 258 of 258 cases, fleet 164
  of 164); the final head, `7ecc25d`, changed only the change fragment.
- The fixed texts on the page that state figures or describe the method, whose wording is the
  owner's ([PA-P-texts.md](development/reports/PA-P-texts.md)): of the six drafted, five changed as
  approved on 2026-12-04, and `life.f.j3j4` left as it is.

**The entries by how much they matter for ordinary use.** This ordering is a judgement, made by
the seat that wrote this section from the figures above; it is not a measurement.

| Rank | Entry | Why there |
| --- | --- | --- |
| 1 | R-01 agreement with real objects | 1 to 26 % early on every object that can be checked |
| 2 | R-12 lifetimes of 11 to 25 years unchecked | the design tools' regime, and the least evidence |
| 3 | R-03 the step and the five-day cap | about 0.7 % on multi-year lifetimes, 1.16 % on one ordinary orbit |
| 4 | R-15 the measured-activity path | every real-object prediction uses it; one row holds it |
| 5 | R-02 lives under about a day | 4 to 18 % short, but only in an object's last hours or at extreme area-to-mass |
| 6 | R-05 drag at the osculating place and velocity | up to 0.4 % near the equator |
| 7 | R-17 the pages at the edges | a wrong-looking "0.0 days" a student can reach |
| 8 | R-20 the playground's entry state in a browser | a common path, checked only as a function |
| 9 | R-19 the time | 2.3 to 2.5 times; noticed in the altitude search |
| 10 | R-07 the drag quadrature's points | up to 0.4 % on eccentric orbits |
| 11 | R-04 the critical inclination against the whole field | +2.68 % on rare orbits |
| 12 | R-18 orbits that take thousands of steps | slow, not wrong |
| 13 | R-09 the zonals' short-period terms in the conversion | under 0.2 % |
| 14 | R-08 the pole's motion | about 0.2 % at most |
| 15 | R-13 the ballistic fit's last interval | the fourth digit of a coefficient |
| 16 | R-11 Sun, Moon and sunlight | by design; the Cowell method is offered |
| 17 | R-06 drag's change of the eccentricity in `advance` | not seen in a lifetime |
| 18 | R-10 no second-order conversion | not known to matter |
| — | R-14, R-16 (the checks), R-21 (size), R-22 (the Pages crash), R-23 (the plan's list) | not about a number a user reads |

## 7. The military track (M01–M03): close approaches, overflights, re-entry

### Close approaches (M01)

**Real satellites** can screen the catalogue for close approaches to the satellite picked, as
CelesTrak's SOCRATES does with the same public element sets (`src/orbit/screening.ts`). Every
object whose band of heights overlaps the satellite's is carried beside it by SGP4. Each approach
nearer than the limit is reported with its time, its miss distance (radial, along-track and
cross-track at Engineer), the relative speed, the chance that the two pass within 2 km of each
other, and a range for the probability of collision.

- **The search** (`src/orbit/conjunction.ts`) samples the range and refines each local minimum
  by golden section to 0.1 ms. A sampled minimum farther than the limit plus v·step/2 cannot hide
  an approach within the limit, and is not refined. Pairs whose bands of heights are farther apart
  than the limit are not searched (Hoots, Crawford and Roehrich, 1984). Since P2.5 a near-Earth
  object's band is the one SGP4's radius stays in over the window. The band used before, perigee
  to apogee at the epoch with 30 km either way, misses an object that is coming down: SGP4 takes
  the fastest-decaying objects of a catalogue up to 346 km below their perigee within a week. An
  object that SGP4 brings down within the window is taken from the ground up. A near-Earth object
  whose band cannot be bounded over the window is taken to be at any height (neither catalogue
  below has one). Deep-space objects keep the old band.
- **The time filter** (P2.5, `src/orbit/screening-filter.ts`) says, for each pair, when the two
  can come within the limit at all. Only those stretches are searched.
  - It is Hoots' time filter written on SGP4's own terms. It follows SGP4's secular and drag
    polynomials: the mean argument of latitude, the node, a and e.
  - It bounds every periodic term SGP4 adds, from SGP4's own formula (Spacetrack Report #3;
    Vallado et al., AIAA 2006-6753): the radius, the angle along the track and the tilt of the
    plane. Nothing is fitted to a catalogue. The published filters reach zero misses only with
    pads fitted to their test catalogues: 30 km and 10 s (Woodburn et al., AAS 09-372), 10.7 km
    (Rivero et al., arXiv 2309.02379).
  - At each pass of the primary through the line where the planes cross, the other object's pass
    is found. A window is kept only if the two radii at that pass can meet.
  - The search then takes the same samples the whole search takes there, so an approach found in
    a window is the whole search's own, to the last bit.
  - Deep-space objects, pairs whose planes are within 3° of each other, and objects that SGP4
    brings down within the window go to the whole search.
  - The whole search stays callable as the reference.
- **The probability** is the two-dimensional one used in operations (Foster and Estes 1992;
  Chan 2008): the combined position uncertainty, projected on the plane square to the relative
  velocity, integrated over a circle of the pair's combined radius. It is summed in logarithms,
  so that 10⁻⁵¹ is still a number. Each covariance is given in its object's radial, transverse and
  normal axes, the normal along the angular momentum of the *inertial* orbit (CCSDS 508.0-B-1).
- **The uncertainty** in the page is R04's estimate for each element set, and the combined radius
  is the user's. The result is labelled as an estimate.
- **What the list says** (`src/orbit/pass-odds.ts`, S20 Phase 5) is first the chance of passing
  within 2 km, the same integral over a circle of that size. Of 3,142 past approaches of 25
  November to 20 December 2026 predicted nearer than 10 km, 99 came within 2 km. In the 5,580 predictions of them made 1, 3 and
  7 days ahead the chances added up to 209 such passes, and 200 were seen; between two satellites
  the predictions said more than was seen (13 against 5, from 5 to 80 %). This check was made after
  the registered one, on satellites at 550 to 1,000 km, most of it with debris. The probability of
  a collision follows as a range, the lowest and the highest over half to twice the estimated
  uncertainty. Two that meet more slowly than 500 m/s get no odds, because such pairs were left out
  of that check: satellites that fly together, whose errors are not independent, and nearly every
  pair of geostationary satellites, whose own uncertainty was not checked.
  Element sets do not carry it any finer: worked out 7 and 3 days ahead, it differed more than
  tenfold for 84 % of 44 approaches. The range is not a bound
  ([the report](development/reports/S20-P5-uncertainty.md)).
- **Objects that fly together** (`fliesAlong`, 29 December 2026). A craft docked to a station has an
  element set of its own, and on the bundled snapshot the sets of the five ships at the ISS and the two at
  Tiangong are up to 0.4 days older than the stations'. The screening then listed 35 and 54 approaches
  within 10 km in three days, with probabilities up to about 10⁻⁴, for craft that were bolted on. A pair
  that keeps within 0.2° of each other, seen from the Earth's centre, over the whole revolution about the
  later of the two sets' epochs is now marked as flying together: it is named apart, whether or not its sets come
  within the limit in the window, and gets no probability, because the short straight pass of the
  two-dimensional model does not happen. (An object is first asked whether its heights over the window come within
  the limit of the satellite's. Craft docked to the ISS pass that for about half a year from their epochs, and later
  the sets are too old to say.) 0.2° is the width of a
  geostationary slot, ±0.1° (ITU-R S.484-3). Measured over all pairs of the catalogues of 26 September and 28
  December (2,405 and 2,408 objects): the docked craft, TerraSAR-X with TanDEM-X, Himawari-8 with -9 and
  Thaicom 6 with 8 keep within 0.003° to 0.132° (craft whose sets are the same, 0), and the nearest of all
  other pairs, Meteosat-12 with MTG-S1, 0.534°. The revolution about the approach would not part the two kinds:
  CYGNSS 1 and 5, 17.6° apart at the epoch, keep within 0.12° over the revolution in which one overtakes the
  other at 2.5 km, and craft docked to the ISS reach 0.22° late in the window. Nor would the relative speed: 27
  m/s for a docked craft late in the window, 8 m/s for the CYGNSS pair. A pass is set aside too when the newer
  set was fitted close enough to it: within some 40 minutes for the CYGNSS pair, and within days for a satellite
  that drifts through a geostationary slot at 0.05° a day (three days before the pass, not five).

`tests/conjunction.test.ts` holds it to:

| check | reference | result | tolerance |
| --- | --- | --- | --- |
| two straight lines, 250 m apart at 7 km/s | closed form | TCA and miss exact | 0.01 s, 1 mm |
| two circular orbits crossing at their nodes, 100 m apart | closed form | every node found; miss 100 m, all radial | 0.01 m; 1 m along/across |
| a direct hit through a round uncertainty | 1 − exp(−R²/2σ²) | exact | 10⁻⁹ |
| a round uncertainty off to one side, down to beyond 10⁻¹⁰⁰⁰ | Rice's integral, by Simpson's rule | agrees | 10⁻³ in log₁₀ |
| the screening's coarse steps against a 10 s brute force | the same pairs (a DMSP satellite and 40 Fengyun-1C fragments, one day) | every approach found | 0.01 s, 0.1 m |
| the time filter's bounds: every near-Earth object of the bundled catalogue at 40 times across a week (88 450 states) | SGP4's own radius, argument of latitude and plane | none outside; the largest along-track and tilt 0.80 of the bounds | none outside |
| the radius at a pass: the same objects, stretches of 10 s to 10 min (132 675 states) | SGP4's own radius | none outside | none outside |
| the filtered screening: 12 primaries × 1, 3, 7 days × 1, 5, 25 km (108 runs; no test pins the number of approaches) | the full search | the same approaches, none dropped, none added | same objects; TCA 1 ms, miss 1 mm |
| Iridium 33–Cosmos 2251: relative speed, crossing angle | 11.6 km/s, "nearly right angles" (Shepperd; Kelso) | 11.6 km/s, 102° | 0.05 km/s; 95–110° |
| the same: TCA of the conjunction message | 16:55:59.798 UTC | found again by straight-line motion; miss 226.3 m | 2 ms |
| the same: probability, the military's covariances | 2.6 × 10⁻⁵¹ (Shepperd, Table 2, 9 February) | 2.66 × 10⁻⁵¹ | 0.1 in log₁₀ |
| the same: Iridium's orbit estimate and covariance | 1.0 × 10⁻³ | 9.28 × 10⁻⁴ | 0.1 in log₁₀ |
| the same: Iridium's conservative covariance | 3.3 × 10⁻² | 3.23 × 10⁻² | 0.1 in log₁₀ |

**The time filter (P2.5): its test, fixed before it ran.** A time filter
(`src/orbit/screening-filter.ts`) is to choose the stretches of the window in which each pair is
searched. It must not change the answer. Its test is recorded here before the filter is compared
with anything:

- **Primaries**, each screened against the bundled catalogue (every group, 2 409 sets):
  - the ISS;
  - a 700 km sun-synchronous satellite (Landsat 8);
  - a 1 200 km orbit (Yaogan-22);
  - a geostationary satellite (Thaicom 8);
  - a decaying object (the snapshot's lowest, at 270 km);
  - a Fengyun-1C fragment on an eccentric orbit with heavy drag (786 × 3 105 km).
  - Constructed element sets, because the snapshot has none of these: a Molniya orbit, a
    geostationary transfer orbit, a transfer from 400 to 1 200 km, and an object that re-enters
    within the window.
- **Runs:** windows of 1, 3 and 7 days, limits of 1, 5 and 25 km, each screened with the filter
  and with the full search it replaces. The full search stays callable as the reference.
- **Passing** means the same approaches: the same objects, each TCA within 1 ms and each miss
  within 1 mm. None may be dropped and none added. A failure is recorded as a failure.
- **The bounds** the filter rests on are held to SGP4 itself. Take every near-Earth object of
  the catalogue at 40 times across a week. Its radius, its argument of latitude and its distance
  from its mean plane must all stay inside what the filter assumes, with none outside.

Every `npm test` runs part of it: every primary for one day, and three primaries over a week.
`npm run test:heavy` runs the whole sweep.

**Result.** The criterion held in every run: no approach was dropped and none added. The filter
was changed after the first runs (the radial test at each pass, and the handling of objects that
come down), and two primaries were added; the whole sweep was then run again on the final code,
in review, with the same result.

- **The sweep.** All 108 runs gave the full search's approaches, with none dropped and none added
  (`tests/heavy/screening-filter.test.ts` asserts that equality; no test pins the count of 591). The criterion allows 1 ms and 1 mm. Where they were compared exactly, the times and
  misses were equal to the last bit: in one run of the regular suite and in the 30 000-object runs
  below. The filtered search takes the very samples the full search takes, so this is expected.
- **Primaries added.** Two constructed primaries were added to the ten above: a second object that
  comes down within the window (156 × 701 km, with SGP4's simplified drag), and an object at
  481 × 495 km that SGP4 brings below 400 km within the week.
- **Pairs sent to the whole search.** Over the sweep's near-Earth primaries, 2 764 of 66 106
  pairs went to the whole search: pairs whose planes are within 3° of each other, or that failed
  another of the filter's checks. This leaves out the object that comes down within a week
  (constructed, B* 0.05): over that week all its pairs are searched whole.
  - Deep-space primaries have every pair searched whole: the geostationary one, the Molniya and
    the geostationary transfer orbit. For them the filter changes nothing.
- **The bounds.** Every state stayed inside them. They are tight, which is why Δu and ε are
  taken 1.25 times: the suite's own check (the table above) reaches 0.80 of the scaled bounds,
  that is, the unscaled ones. A one-off check, not part of the suite, took 2.8 million states of
  the 28 000 near-Earth objects of the 30 000-object load below, at random times across a week:
  - the along-track angle and the tilt reached 0.999 and 1.000 of the unscaled bounds;
  - SGP4's radius came within 0.06 km of the whole-orbit bound and within 0.1 m of a pass's bound.
- **A guard that failed.** One check written before the first run, that more than half the pairs
  of a 700 km satellite need no search at all, failed on that run (46 % over three days). It was
  left as written. It passes since the radial test at each pass was added.
- **A wider check, in review.** Two sweeps beyond the test above, run once and not part of the
  suite, found no difference either:
  - 60 near-Earth primaries drawn at random from the bundled catalogue, two days at 25 km, against
    a search of every pair with no band test at all (so the new band is checked too): the same
    1 404 approaches;
  - 15 near-Earth primaries drawn at random from the 30 000-object load, two days at 25 km, with
    and without the filter: the same 4 552 approaches, to the last bit.

The conjunction data are the appendix of R. W. Shepperd, "Subsequent Assessment of the Collision
between Iridium 33 and COSMOS 2251"
([AMOS 2023](https://amostech.com/TechnicalPapers/2023/Conjunction-RPO/Shepperd.pdf)): both
objects' states at the time of closest approach in the conjunction message of 9 February 2009,
Iridium's own orbit estimate, the three covariances, and the hard-body radii (3.942 m and 16 m).
The paper's Table 2 gives the probability each yields. The fixture is
`src/data/iridium33-cosmos2251.json` (the case worksheet reads it too).

**Findings.**

- **The frame decides a tail probability.** With each object's axes taken from its Earth-fixed
  velocity instead of its inertial one, the first case gives 10⁻⁵¹·⁹, more than a decade off; with
  the inertial velocity, as CCSDS defines the axes, it gives 10⁻⁵⁰·⁶. The other two cases barely
  move (their uncertainty is large).
- **Two states must be at one time.** Iridium's estimate is at 16:55:59.8155 and the message's
  secondary at 16:55:59.798. Left as they are, the 17.5 ms between them puts 128 m of Cosmos's own
  motion into the miss, and the probability comes out two decades low. Carried to one time along
  straight lines, as the paper does, they give the published values.
- **Screening with element sets shows traffic, not collisions.** SOCRATES predicted this pair's
  approach every day of the week before, at 117 m to 1.8 km (584 m on the day), and ranked it
  152nd when they hit (Kelso, [AAS 09-368](https://celestrak.org/publications/AAS/09-368/)). The
  page says so. The same data with the operator's covariance gave a probability of 1 in 30 on
  the 9th.
- SOCRATES's own 584 m cannot be reproduced here: it used the element sets of 10 February 2009,
  which are Space-Track data and are not redistributed.

### Conjunction data messages (P2.5)

An operator is warned of a close approach by a conjunction data message (CCSDS 508.0-B-1): the
time of closest approach, both objects' states at it and each one's position covariance from the
orbit determination behind it. **Close approaches** reads one in KVN from a file the user brings
(`src/orbit/cdm.ts`; nothing leaves the page) and computes the two-dimensional probability from the
message's own covariances, each object's axes from its inertial velocity (an ITRF state has the
Earth's turning added back). The combined radius comes from a `COMMENT HBR` line where there is one,
otherwise from the user. `tests/cdm.test.ts` holds it to NASA CARA's test conjunctions
([CARA Analysis Tools](https://github.com/nasa/CARA_Analysis_Tools), NASA Open Source Agreement;
the numbers only, in `tests/fixtures/conjunction/cara-cases.json`, with the script that read them):

| case | reference | model | tolerance |
| --- | --- | --- | --- |
| Alfano's eleven test conjunctions (Alfano, AAS 09-233, 2009), each written as a message and read back | the probabilities CARA's unit test holds its Pc2D_Foster to, 1.58 × 10⁻⁴ to 0.29 | ten within 0.03 %; case 4 within 0.12 % | 0.5 % |
| Omitron's case 1 (states and covariances inertial, 20 m) | 2.706 × 10⁻⁵ | 2.706 × 10⁻⁵ (0.0003 %) | 0.1 % |
| the same encounter written in ITRF | the EME2000 probability | the same to 10⁻³ in log₁₀ | 10⁻³ |

**Findings.** CARA's own test holds its method to 0.1 %. Ten of the eleven are well inside that; case
4, a miss of 134 m that is nine standard deviations of the smaller axis, is 0.12 % off, where the
last digits of the quadrature count. The bound of 0.5 % was set after that first run, and so this
says. With a message the probability is the operators' own; with public element sets (above) it is
an estimate from the sets' rough uncertainty.

Below 10⁻¹⁰ the page gives no number but "below 10⁻¹⁰": such a value is the tail of a Gaussian
many standard deviations out (a 25 km miss against a 157 m standard deviation gives 10⁻⁶¹⁸), and
neither element sets' nor tracking errors are Gaussian that far out. The tests still check the
computed logarithm itself.

**A whole catalogue, timed (P2.5).** Before the time filter: screened in a Web Worker, measured
in Chromium at a phone's size (375 × 812) on this build machine, with a catalogue of 30 000
objects read from a file: the
3 104 real element sets at hand (the bundled groups and CelesTrak's Cosmos 2251, Iridium 33 and
Cosmos 1408 debris) and copies of them turned to other nodes and places in their orbits, a
synthetic load labelled as such. Reading the file took 2 s (4 s with the page's CPU slowed four
times). Against the ISS, whose height band few objects share, the screening took 3 s (4 s slowed);
against a satellite at 700 km, in the crowded band, 27 s either way. The page kept drawing
throughout: its frames came every 117 ms at the median (183 ms slowed), against 83 ms (133 ms)
at rest — software WebGL in this machine sets that pace, not the screening. Chromium's CPU
slow-down does not reach a worker (the 700 km run took 27 s at both speeds), so a phone, whose
cores are slower than this machine's, would take longer.

With the time filter it was timed in Node 22 on this build machine: one core of a 4-vCPU Intel
Xeon at 2.1 GHz, each figure the best of three runs. The machine was shared (a load of about four),
so two such sets of runs differ by up to 15 %; the table is the later one. The load is the same
30 000-object file as above. It is synthetic: 3 104 real element sets, and copies of them turned
to other nodes and other places in their orbits. The start is 2026-09-27 12:00 UTC and the limit
5 km. Every run with the filter gave the same approaches as the full search, to the last bit.

| primary | window | pairs searched | full search | with the filter | faster | worker's whole job |
| --- | --- | --- | --- | --- | --- | --- |
| ISS, 416 × 426 km | 1 day | 581 | 0.23 s | 0.03 s | 7× | 0.17 s |
| ISS | 3 days | 590 | 0.83 s | 0.05 s | 17× | 0.16 s |
| Landsat 8, 699 × 701 km | 1 day | 10 412 | 5.6 s | 0.23 s | 25× | 0.34 s |
| Landsat 8 | 3 days | 10 422 | 18.5 s | 0.55 s | 34× | 0.69 s |

- **Pairs searched** are those whose SGP4 bands overlap.
- **The worker's whole job** is `screenSets`: it makes the 30 000 sets ready for SGP4 again, then
  screens them with the filter. It does not include the browser's copy of the sets to the worker.
- **Where the rest of the time goes** (Landsat 8, three days, timed stage by stage):
  - the filter's own work, pass by pass, about 0.3 s;
  - the 132 pairs whose planes are within 3° of each other, searched whole, 0.13 to 0.23 s.

**In Chromium, with the worker slowed (P2.5).** Chromium's own CPU slow-down reaches only the
page's thread. So the worker's threads were put in a Linux control group limited to a quarter of
one core (cgroup v1, `cpu.cfs_quota_us` 25 000 of 100 000), and the page's thread was slowed four
times with DevTools. This stands in for a slow phone; it is not a phone. It slows the arithmetic
but not the memory or the caches, and no phone was measured. The page was 375 × 812, the file the
same 30 000 objects, the window three days and the limit 5 km. Each figure is one run, on
28 September, timed from the button to the answer. It includes copying the sets to the worker,
which runs on the page's slowed thread.

| primary | worker at full speed | worker at a quarter core | before the filter, at a quarter core |
| --- | --- | --- | --- |
| ISS | 2.0 s | 2.7 s | — |
| SCD 1, 708 × 768 km at 25°, the page's first in the imaging group | 2.7 s | 5.3 s | 80.5 s (27 s at full speed) |
| Landsat 8 | 2.5 s | 4.7 s | — |

- With the filter, most of the time is the page's own work, which the DevTools slow-down governs:
  the quarter-core worker adds 0.7 to 2.6 s.
- The page drew throughout, at a median of 133 to 183 ms a frame (117 to 133 ms at rest). Software
  WebGL on this machine sets that pace, not the screening.
- The before-the-filter figures are from the same script and page on 27 September.

### Overflights of a place (M02)

**Overflights of** a place (`src/orbit/overflights.ts`) lists every pass of a group's satellites
over it whose highest point is above a chosen elevation, and for each the view from the satellite
at that point: the off-nadir angle a camera must look at, the distance from the ground track,
whether the place is in daylight, the local mean solar time and the heading. For it the catalogue
gained a group, CelesTrak's Earth Resources set (167 satellites on 2026-09-26: civil and
commercial imagers, radar satellites, and military ones whose element sets are published, such as
China's Yaogan, "government remote sensing … likely also used as a military reconnaissance
satellite", [Gunter's Space Page](https://space.skyrocket.de/doc_sdat/yaogan-1.htm)).

`tests/overflights.test.ts` holds it to R03 and to published orbit design:

- **The passes are R03's**: the Earth-imaging group over Bangkok for a day gives exactly the passes
  R03 finds for each satellite, in time order (497 above 10°).
- **The off-nadir angle** agrees with the triangle the satellite, the place and the Earth's centre
  make, sin η = (|site| / |sat|) cos ε, to the rounding of a degree (the elevation is geodetic,
  the triangle geocentric).
- **Local times.** A sun-synchronous imager crosses the equator southbound at a fixed local time;
  over a place off the equator and off the track the time moves by up to about 25 minutes at 60°
  of elevation. The tolerance, 30 minutes either side of the published time, was fixed before the
  comparison. Every overflight of Bangkok above 60° in 16 days from 2026-09-26 12:00 UTC:

| satellite | published local time, descending node | by day, southbound | by night, northbound |
| --- | --- | --- | --- |
| Landsat 8 | 10:12 ± 5 min ([USGS](https://www.usgs.gov/landsat-missions/landsat-8-and-9-maneuvers)) | 5, at 10:08–10:32 | 4, at 21:54–22:12 |
| Landsat 9 | 10:12 ± 5 min (USGS) | 5, at 10:08–10:32 | 4, at 21:54–22:12 |
| Sentinel-2A, 2B, 2C | 10:30 ([ESA SentiWiki](https://sentiwiki.copernicus.eu/web/s2-mission)) | 5 each, at 10:26–10:47 | 5 each, at 22:09–22:29 |
| THEOS-2 | 10:00–10:30 ([eoPortal](https://www.eoportal.org/satellite-missions/theos-2)) | 3, at 10:18–10:26 | 4, at 21:58–22:16 |

Every one is by day when southbound and in the dark when northbound, as a morning orbit must be.
THEOS-2 was added to the test after the first run, at the same tolerance. Landsat's reference was
first written as 10:00 ± 15 minutes (Landsat 7's requirement) and corrected to the USGS figure for
Landsat 8 and 9 before this was committed; the results are within the tolerance either way.

#### What the instrument can image (P2.5)

An overflight is not an image: that depends on the instrument. `src/data/sensors.ts` holds the
published geometry of the instruments on 95 of the catalogue's satellites (64 entries, satellites of one design sharing one), each
with its sources: a fixed camera's swath (Landsat's OLI, Sentinel-2's MSI, MODIS, Sentinel-3's
OLCI), an agile camera's largest off-nadir angle (Pléiades, WorldView, THEOS and THEOS-2, the
Gaofen, …), a radar's incidence angles and, where a source says so, the side it looks to
(Sentinel-1 to the right, ESA's
[instrument description](https://sentinel.esa.int/web/sentinel/technical-guides/sentinel-1-sar/sar-instrument/description)).
`src/orbit/sensors.ts` judges each overflight at its highest point: a camera needs daylight and the
place inside its swath or within its off-nadir limit; a radar needs the place on its side and the
incidence (90° less the elevation there) within its band. Where an agile satellite's limit is not
published it would not be judged (the path is kept and tested with a made-up entry), but every
agile satellite in the table now has one; the 15 the operators have retired but the catalogue
still lists (SPOT 7, COSMO-SkyMed 1 and 3, and 12 of those added on 2026-09-28, below) are marked
so. Where sources disagree the operator's figure is used and the other noted in the table (the
Maxar angles, for one, are the tasking limits, not what the satellites can turn to). Cartosat-2C to
2F take the 0.6 m of NRSC's
[product sheet](https://bhoonidhi.nrsc.gov.in/bhoonidhi_resources/help/sampleprods/Cartosat-2S/C2S-Specs.pdf)
for the series over eoPortal's 0.65 m, as Cartosat-3 takes NRSC's 0.28 m.

Three agile satellites were first entered unjudged and were given limits in the P2.5 fix-up
(2026-09-27). Where the along- and across-track limits differ the across-track one is used: a pass
is judged at its highest point, where the place is square to the track and the satellite rolls to
see it.

- **Cartosat-3**: its operator's figures, from NRSC's
  [brochure](https://www.nrsc.gov.in/nrscnew/assets/pdf/announcements/C3_BROCHURE_JAN2021_modified.pdf):
  "The satellite is capable of steering up to +45° and +26 ° along and across the track
  respectively", so 26°; and 0.28 m and a ~17 km swath, as distributed, where the table had the
  design figures of eoPortal and Gunter's Space Page (0.25 m, 16 km).
- **Cartosat-2C**: ISRO gives no angle for it, only that it "is similar to the earlier Cartosat-2, 2A
  and 2B". The series' figure is ISRO's for
  [Cartosat-2B](https://www.isro.gov.in/CARTOSAT_2B.html), "steerable up to ± 26o along as well as
  across track", so 26°. The sources disagree: eoPortal's Cartosat-2D page says "off-nadir angles of
  up to 45 degrees", as eoPortal and a Department of Space paper (Radhadevi et al.) say for the first
  Cartosat-2 and eoPortal for 2B itself ("up to ±45° along-track and cross-track", against ISRO's
  ±26°), and eoPortal's 2E page gives ±45° along the track and ±26° across; the operator's figure is
  used, and ISRO's 2B page is the entry's first source, the one the Engineer level's "source" link
  opens. The "field of regard of 400 km" the table used to cite is WMO OSCAR's text, which
  OSCAR gives for Cartosat-3's camera too. Since 2026-09-28 Cartosat-2D, 2E and 2F share the entry
  (below).
- **CO3D**: no operator publishes how far it can turn. The one angle published is a planning limit,
  in CNES's paper written before launch (Lebègue, Cazala-Hourcade, Languille, Artigues, Melet,
  ["CO3D, a worldwide one-meter accuracy DEM for 2025"](https://doi.org/10.5194/isprs-archives-XLIII-B1-2020-299-2020),
  ISPRS Archives XLIII-B1-2020, 299–304): "the CO3D acquisition plan limits roll angles to 15° and
  pitch angles to 20° for each satellite of a stereo pair". It is used as 15°, labelled a planning
  limit as the Maxar and SkySat tasking limits are: the 3D mission's, not what the satellites can
  turn to.

**Added on 2026-09-28: 44 satellites, in 25 new entries and 4 joined to existing ones.** Joined:
Cartosat-2D, 2E and 2F to 2C, ISRO calling each "similar to the earlier" satellites "of the
Cartosat-2 series" ([PSLV-C37](https://www.isro.gov.in/CARTOSAT_2_PSLVC37.html)); SkySat-C2 to C11 to C1,
Planet's figures being for the whole C generation ([Planet](https://docs.planet.com/data/imagery/skysat/));
WorldView Legion 2 to 4 to Legion 1, on the operator's one
[datasheet](https://pacgeo.com/wp-content/uploads/2025/12/Vantor_WorldView-Legion_25AUG2025_Datasheet_PacGeo.pdf)
for the fleet; CSG-3 to the CSG ([ESA](https://earth.esa.int/eogateway/missions/cosmo-skymed-second-generation)).
New agile cameras: Cartosat-1, 2A and 2B, Resourcesat-2 and 2A (LISS-4, on its steering motor),
KOMPSAT-2, KazEOSat-1 and 2, KazSTSAT, DubaiSat-1 and 2, RASAT, Göktürk-1A, ASNARO-1, LAPAN-A3,
Resurs-DK1, Resurs-P No.4, CBERS-4 (PAN, by its mirror) and ZY-1 02C (HR). New fixed ones:
Oceansat-2's OCM-2, which tilts only along the track ([eoPortal](https://www.eoportal.org/satellite-missions/oceansat-2)),
Deimos-1, HJ-1A and 1B, HY-1B's CZI, GOSAT's TANSO-CAI and TechSat-1B. HJ-1's and HY-1B's are
fixed by inference: no source describes a way to turn them, and none says they cannot. SWOT's
KaRIn, a water-height interferometer, is entered as a radar looking to both sides, its band of
incidence (0.73° to 4.39°) worked out on a sphere from the "two 50 km swaths from 10 to 60 km on
each side of the nadir ground track" of JPL's
[handbook](https://www.earthdata.nasa.gov/s3fs-public/2024-06/D-109532_SWOT_UserHandbook_20240502.pdf),
not a published angle. Some retirements are known to the month or the year only (Oceansat-2,
TechSat-1B, Cartosat-2A), and DubaiSat-1's is the date of the report that it had stopped imaging.
Each entry's comment in the table gives its sources and their disagreements. Of the imaging group's
73 satellites not in the table, 72 were examined and left out; the 73rd, PRSC-E03, launched in
2026, was not examined.

- **Not imagers in this sense**: altimeters, radiometers, sounders, a scatterometer and receivers,
  which measure a line under the track or kilometres to a pixel, or make no picture at all.
  SCATSAT-1, a wind scatterometer ([ISRO](https://www.isro.gov.in/SCATSAT_1.html)); SMOS, "a
  spatial resolution of 35 - 50 km" ([eoPortal](https://www.eoportal.org/satellite-missions/smos));
  SMAP, whose radar "stopped transmitting" in 2015
  ([eoPortal](https://www.eoportal.org/satellite-missions/smap)); GPM Core
  ([eoPortal](https://www.eoportal.org/satellite-missions/gpm)), Jason-3
  ([eoPortal](https://www.eoportal.org/satellite-missions/jason-3)), Sentinel-5P ("spatial sampling
  of 7 km x 7 km", [eoPortal](https://www.eoportal.org/satellite-missions/copernicus-sentinel-5p)),
  Sentinel-6A and 6B ([eoPortal](https://www.eoportal.org/satellite-missions/copernicus-sentinel-6)),
  ICESat-2 ("split into 6 beams", [eoPortal](https://www.eoportal.org/satellite-missions/icesat-2)),
  SARAL ([eoPortal](https://www.eoportal.org/satellite-missions/saral)), HY-2A
  ([eoPortal](https://www.eoportal.org/satellite-missions/hy-2a)), MicroCarb
  ([eoPortal](https://www.eoportal.org/satellite-missions/microcarb)), Aura
  ([eoPortal](https://www.eoportal.org/satellite-missions/aura)), GOSAT-GW
  ([eoPortal](https://www.eoportal.org/satellite-missions/gosat-gw)), Ionosfera-M 1 to 4
  ([eoPortal](https://www.eoportal.org/satellite-missions/ionosphera-m-ionosfera-m)), SCD 1 and 2,
  data relays ([Gunter's Space Page](https://space.skyrocket.de/doc_sdat/scd-1.htm)), SRMSAT, a
  spectrometer ([eoPortal](https://www.eoportal.org/satellite-missions/srmsat)), ExactView-1, an AIS
  receiver ([eoPortal](https://www.eoportal.org/satellite-missions/ev-1)), and CAS500-3, which "is
  not an Earth observation mission" ([eoPortal](https://www.eoportal.org/satellite-missions/cas500)).
- **No published pointing limit**, or for a few no geometry at all. Cameras for which no source
  gives how far they turn, or says that they are fixed: HySIS (neither ISRO's
  [page](https://www.isro.gov.in/HysIS.html) nor [eoPortal](https://www.eoportal.org/satellite-missions/hysis)
  gives a range); SkySat-A and B
  (Planet's [documents](https://docs.planet.com/data/imagery/skysat/) cover the C generation only);
  CAS500-1 and 2 ([KARI](https://www.kari.re.kr/eng/contents/170),
  [eoPortal](https://www.eoportal.org/satellite-missions/cas500)); NEMO-HD
  ([eoPortal](https://www.eoportal.org/satellite-missions/nemo-hd)); AlSat-1B, which images "en
  pointage Nadir et en roulis" ([ASAL](https://asal.dz/?page_id=76)); Göktürk-2
  ([eoPortal](https://www.eoportal.org/satellite-missions/gokturk-2)); Gaofen-1 02 to 04, which
  roll ("重访周期（侧摆时） 4天", [operator](https://www.sasclouds.com/satellite/chinese/gf1bcd)) on a
  smaller bus than Gaofen-1's ([Gunter's](https://space.skyrocket.de/doc_sdat/gf-1-02.htm)), so its
  ±35° is not carried over; Gaofen-5 01, whose AHSI has a
  pointing mirror of no published range ([operator](https://www.sasclouds.com/satellite/chinese/gf5));
  Gaofen-6 ([operator](https://www.sasclouds.com/satellite/chinese/gf6)); DLR-TUBSAT, Maroc-TUBSAT
  and LAPAN-TUBSAT ([eoPortal](https://www.eoportal.org/satellite-missions/tubsat)); HODOYOSHI-3
  and 4 ([eoPortal](https://www.eoportal.org/satellite-missions/hodoyoshi-3-4)); Kent Ridge 1
  ([eoPortal](https://www.eoportal.org/satellite-missions/kent-ridge-1)); Pathfinder 1
  ([eoPortal](https://www.eoportal.org/satellite-missions/blacksky-constellation)). ZY-3 02 was
  proposed at 32° and rejected: that is eoPortal's figure for ZY-3 01
  ([eoPortal](https://www.eoportal.org/satellite-missions/zy-3a)), and no source gives one for 02.
  Gaofen-4 is geostationary ([operator](https://www.sasclouds.com/satellite/chinese/gf4)), outside
  a low orbit's pass judgement, and no pointing limit is published for it either. Carbonite-1 has
  no published swath and is retired ([eoPortal](https://www.eoportal.org/satellite-missions/carbonite)).
  No geometry is published for SaudiSat 5A and 5B, PARS 1, PRSC-EO1, Shiyan-1, Sinah-1, Gaofen-8
  ([Gunter's Space Page](https://space.skyrocket.de/doc_sdat/gf-8.htm)), Gaofen-9 01 ("sub-meter
  class", [Gunter's](https://space.skyrocket.de/doc_sdat/gf-9.htm)), Gaofen-10R ("The exact nature
  of the GF 10 satellite is not known", [Gunter's](https://space.skyrocket.de/doc_sdat/gf-10.htm)),
  or the radars Gaofen-12 01 to 04 ([Gunter's](https://space.skyrocket.de/doc_sdat/gf-12.htm)) and
  PRSC-S1 ([Gunter's](https://space.skyrocket.de/doc_sdat/prsc-s1.htm)).
- **Military, with no public figures**: Gaofen-11 01, "believed to be in fact a military
  satellite" ([Gunter's](https://space.skyrocket.de/doc_sdat/gf-11.htm)); the radars Yaogan-3 and
  10, of which "It is not known which band the JB-5's radar is working, and what kind of resolution
  the radar image can achieve" ([Gunter's](https://space.skyrocket.de/doc_sdat/yaogan-1.htm)), and
  Yaogan-29, likely their successor ([Gunter's](https://space.skyrocket.de/doc_sdat/yaogan-29.htm));
  and the optical reconnaissance satellites Yaogan-4, 7 and 24
  ([Gunter's](https://space.skyrocket.de/doc_sdat/yaogan-2.htm)), 21
  ([Gunter's](https://space.skyrocket.de/doc_sdat/yaogan-5.htm)), 22 and 27
  ([Gunter's](https://space.skyrocket.de/doc_sdat/yaogan-8.htm)), 26
  ([Gunter's](https://space.skyrocket.de/doc_sdat/yaogan-26.htm)) and 28
  ([Gunter's](https://space.skyrocket.de/doc_sdat/yaogan-14.htm)).

`tests/sensors.test.ts`:

- **The swaths follow from the fields of view**: 2 × the ground reach of half the field of view at
  the orbit's height, asin((R + h)/R · sin η) − η on a sphere, gives MODIS's 2 330 km (±55° at
  705 km), OLI's 185 km (15° at 705 km) and MSI's 290 km (20.6° at 786 km, 286 km) within 2 %;
  OLCI's 68.5° field turned 12.6° from the Sun gives 1 274 km for its published 1 270 km, reaching
  947 km to one side and 327 km to the other. The 2 % was set after Sentinel-2's figure had been
  worked out while the table was built.
  The fixed cameras added on 2026-09-28 whose source gives the field of view, the altitude and
  the swath together were held to the same 2 %, fixed before any of them was worked out:
  Oceansat-2's OCM-2 (±43° at ~720 km, eoPortal) gives 1 419.4 km for 1 420 and GOSAT's TANSO-CAI
  (72° at 666 km, eoPortal's GOSAT-2 article) 997.1 km for 1 002, both inside; HY-1B's CZI (36° at
  798 km) gives 522.2 km for 500 (+4.4 %) and Deimos-1's SLIM6 (52° at ~661 km) 653.2 km for
  ~620 (+5.4 %), both outside. That is a finding: those published figures do not agree with each
  other on a sphere, and the test records it (the bounds that do so were set after the run). The
  table keeps the published swaths, the operator's 600 km for Deimos-1. HJ-1's WVC (its "aspect
  angle" not called a field of view) and TechSat-1B's ERIP (no field of view published) were not
  held to it.
- **The side and incidence of each overflight**: for the near-polar imagers over Bangkok the side
  the place is on agrees with its longitude against the point below the satellite and the heading
  (every pass more than 100 km off the track), and the incidence agrees with the off-nadir angle by
  the sine rule on a sphere, within 0.5°.
- **The ground an instrument reaches**, drawn on the map (`reachEdges`): Sentinel-1's band of
  incidence, 29.1° to 46.0° from 693 km, reaches 344 to 617 km to the right of the track on a
  sphere, 273 km across for its published 250 km (held to 10 %, worked out before the test was
  written); a fixed camera's edges are its swath's, an agile one's its pointing reach either side.
- **The three limits found later**: Cartosat-3 and Cartosat-2C are judged against 26° and the four
  CO3D against 15°, and their reach either side from 505 and 502 km (the altitudes NRSC and ISRO
  give for the Cartosats, CNES for CO3D) is 248.7 and 134.9 km, worked out on a sphere before the
  test was written and held to 1 km.
- **Revisits as the missions publish them.** The tolerance — at least one image possible in the
  published period, from 2026-09-26 12:00 UTC — was fixed before the run:

| satellite | published | images of Bangkok possible |
| --- | --- | --- |
| Landsat 8 | "crossing every point on Earth once every 16 days" ([USGS](https://www.usgs.gov/landsat-missions/landsat-8)) | 1 in 16 days: 2026-10-01 03:37 UTC, 10 km from the track |
| Landsat 9 | the same | 1 in 16 days: 2026-10-09 03:38 UTC, eight days after Landsat 8, as the pair is phased |
| Sentinel-2A, 2B, 2C | "The revisit frequency of each single satellite is 10 days" ([ESA](https://sentiwiki.copernicus.eu/web/s2-mission)) | 1 each in 10 days: 09-29, 10-02 and 09-27, at 03:54 UTC, 52 km from the track |
| Sentinel-1A | "a 12 day repeat cycle" (ESA) | 2 in 12 days, both before dawn going south with Bangkok to the right, at incidences of 41° and 32° |

The tests say nothing of tasking or cloud: an image possible is not an image taken.

### Re-entry prediction (M03)

For a satellite in a low orbit (perigee under 700 km), **When it will come down**
(`src/orbit/reentry.ts`) carries its element set's mean orbit (`src/orbit/mean-state.ts`) down by
the long-term propagator's mean elements, J2 and drag in the R05 density with the Sun as
measured and forecast, until the perigee is under 120 km. The user gives the mass and mean
cross-section, which an element set does not carry. The window is ±20 % of the time left, the
convention of the agencies that make these predictions: ESA takes it as about two standard
deviations and found its own predictions outside it in about 5 % of 15 campaigns
([Klinkrad, "Methods and procedures for re-entry predictions at ESA", 2013](https://conference.sdo.esoc.esa.int/proceedings/sdc6/paper/148/SDC6-paper148.pdf)).
It narrows as the time left does, with each later element set.

The case study is the four Long March 5B core stages, 21.6 t each, left in orbit by their
launches and fallen uncontrolled days later. Each is predicted from its first element set
(CelesTrak) as a tumbling cylinder of GCAT's 31.7 × 5.0 m, whose mean cross-section is a quarter
of its surface (Cauchy: 134.3 m²), C_D 2.2, the Sun as measured, against its re-entry as GCAT
records it. The tolerance, the re-entry inside the ±20 % window, was fixed before the comparison.

| stage (payload) | first element set | predicted | re-entry (GCAT) | error of the time left | ±20 % window | fixed moderate Sun |
| --- | --- | --- | --- | --- | --- | --- |
| Y1 (crew spacecraft test) | 2020-05-05 14:12 | 2020-05-11 17:13 | 2020-05-11 15:34 | +1.1 % | inside | −28.5 % |
| Y2 (Tianhe) | 2021-04-29 09:08 | 2021-05-08 16:45 | 2021-05-09 02:14 | −4.1 % | inside | −35.5 % |
| Y3 (Wentian) | 2022-07-24 14:45 | 2022-07-31 17:08 | 2022-07-30 16:51 | +16.6 % | inside, 9.8 h from its edge | +0.2 % |
| Y4 (Mengtian) | 2022-10-31 13:01 | 2022-11-04 16:20 | 2022-11-04 10:01 | +6.8 % | inside | +2.3 % |

Times are UTC, with P2.5's density (NRLMSISE-00, daily indices). With R05's day-averaged density and
monthly indices they were −1.4, −3.2, −7.0 and +18.9 % (mean 7.6 %). `tests/reentry.test.ts` holds
each inside its window, the cross-section to Cauchy's formula, and the measured Sun's mean error
(7.2 %) below the fixed Sun's (16.6 %).

**Findings.**

- **All four came down inside the window**, three of them within 7 % of the time left. That is
  as good as ESA reports for half its own predictions (within ±6 %), with a size taken from a
  catalogue rather than fitted to the tracking. Four cases are not a statistic.
- **The daily indices moved the stages both ways.** Y4, which flew in the most active Sun of the
  four and was predicted 18.9 % late with monthly means, is now 6.8 % late; Y3 went from 7.0 %
  early to 16.6 % late, 9.8 hours from its window's edge. Averaged, the error is the same (7.2 % against
  7.6 %). The fixed moderate Sun happens to do well for the two stages of 2022, whose Sun was
  moderate, and badly for the two of the quiet Sun.
- **The stages tumble, and their area is a guess.** A stage flying broadside (158.5 m²) would
  come down about 15 % sooner than the tumbling average; one end-on (19.6 m²), far later. With the
  area fitted to the stage's own decay, as the agencies do, the window can be trusted; with a
  catalogue's size, it is an estimate, and the page says so.
- **A storm is its day's Ap.** The indices are daily since P2.5; within a day the peak of a storm's
  3-hour ap is averaged in (NRLMSISE-00's storm mode, which reads the ap history, is not used), which
  can move a re-entry by an hour or two.

#### The drag fitted to the tracking, and 66 more stages (P2.5)

The agencies do not guess the area: they fit the ballistic coefficient B = C_D A/m to the
object's own decay in the tracking, which takes in the density model's error along with the
object's shape and attitude (Klinkrad 2013). `src/orbit/ballistic.ts` fits it two ways, and
**When it will come down** offers whichever the element sets allow, beside the mass and size
given by hand:

- **to a history of element sets** read from a file (Space-Track's history of an object, say, which
  the user downloads; nothing is fetched): B such that the orbit carried from the earliest set falls
  to the latest set's mean semi-major axis by its epoch, found by regula falsi on log B on the time
  to fall, which shortens steadily as B grows. The prediction then starts from the latest set.
- **to one set's decay rate**: the set carries ṅ, its maker's fit of the decay; the semi-major axis
  falls as ȧ = −(2/3)(a/n)ṅ, the mean-element drag rate at the epoch is proportional to B, and so B
  follows at once. A set with ṅ ≤ 0 gives nothing.

A prediction with a fitted B, or an eccentric one (below), runs in a Web Worker
(`src/orbit/reentry-job.ts`). `tests/ballistic.test.ts`; the sources of its data are in
`tests/fixtures/space-weather/README.md` and `tests/fixtures/reentry/make_stages.py`.

**Two sets of each sphere.** Each sphere's first and last element sets (CelesTrak, the last within
hours of its re-entry): B within 30 % of its known C_D A/m, fixed before. Met:

| sphere | known C_D A/m, m²/kg | fitted to first and last sets |
| --- | --- | --- |
| Starshine | 0.01021 | 0.00937 (−8.2 %) |
| Starshine 2 | 0.01021 | 0.01037 (+1.6 %) |
| Starshine 3 | 0.01678 | 0.01426 (−15.0 %) |
| ANDE MAA | 0.00773 | 0.00596 (−23.0 %) |
| ANDE FCal | 0.00545 | 0.00416 (−23.5 %) |
| ANDE-2 Pollux | 0.01466 | 0.01081 (−26.3 %) |
| ANDE-2 Castor | 0.00848 | 0.00680 (−19.8 %) |

The fitted B is short by what the model's air is too thick (§6: the same spheres come down 8 to
23 % early with their true B), which is the point of fitting it: carried with it, each comes down on
its day. Starshine 2 from its last set, with B fitted to both, comes down within a day of GCAT's
date (fixed before, met).

**The rocket stages of 2023–2025.** The selection, fixed before any prediction: every rocket stage
in GCAT (satcat of 2026-09-24) re-entered uncontrolled (status R), dated to the minute, between
2023-01-01 and 2025-12-31, 5 to 150 days after its launch — 66, each with its first element set
(CelesTrak, one request per launch). Fixed before: at least 20 predicted with B from the first
set's decay rate, 70 % of them inside the ±20 % window.

| predicted from the first element set | inside the ±20 % window |
| --- | --- |
| B fitted to the set's decay rate | 7 inside of 13 predicted (only 14 of 66 first sets give a B) |
| GCAT's dry mass and size, a tumbling cylinder, C_D 2.2 | 33 of 66: 29 of 58 near-circular orbits, 4 of 8 transfer orbits |
| the same, before P2.5 (mean elements for every orbit) | 29 of 66: none of the 8 transfer orbits |

**A screen, written after the results (P2.5 fix-up).** Some misses are not natural decays from the
orbit of the first set. Excluding them one by one, after seeing them, would be choosing the data;
so three general rules, computed from the fixture for all 66 (GCAT's catalogued orbit, bus and
motor against the first set's mean elements), are applied, and their counts are reported beside
the unscreened ones, which stay the result of record. The rules were made after the results, and
the thresholds (25 km, 3 days, 30 km) were set with the worst misses in view.

- **(a) The first set is not the stage's**: its mean perigee differs from GCAT's catalogued perigee
  by more than 25 km while GCAT's orbit is dated within 3 days of the set's epoch. Drag cannot move
  a perigee of 150–350 km by 25 km in 3 days without bringing the stage down, and the two
  conventions (a set's mean elements, GCAT's heights) differ by a few kilometres. Prompted by
  Electron 43 stage 2, whose first set (515 × 537 km) is the payload stack's; GCAT puts the stage at
  179 × 527 km. It also catches Electron 77 stage 2 (first set 177 km, GCAT 263 km), whose first set
  (rev 13) decays as its perigee should and which both arms bring down inside: there GCAT's orbit
  looks the odd one, and the rule excludes a good case. The rule is kept as written.
- **(b) A stage built to fire after deploying its payloads**, so that its orbit can change after the
  first set, by GCAT's `Motor`: Electron's kick stage (Curie), whose sequence ends with a "Final
  engine burn to lower Kick Stage altitude and accelerate deorbiting" ([Rocket Lab, Electron Payload
  User Guide 8.0](https://rocketlabcorp.com/assets/Rocket-Lab-Electron-Payload-User-Guide-8.0.pdf),
  pp. 17–19). It catches the Electron 67 kick stage, 647 % late: down in 5 days from 235 × 605 km,
  which its published 40 kg and 1.2 m cannot do even flying flat-face-on. Other upper stages lowered
  their perigee after deployment (the Long March 4B third stages, Gushenxing-1, Kuaizhou-1A,
  Jielong-3: GCAT's orbits against their payloads'), but before their first set, whose perigee
  already agrees with GCAT's; their decay from it is natural, and they stay.
- **(c) An eccentric orbit (e ≥ 0.1) whose GCAT orbit, dated after the set, has its perigee more
  than 30 km below the first set's.** On such an orbit drag takes the apogee down far faster than the
  perigee, which hardly moves until the orbit is nearly circular (D. King-Hele, *Satellite Orbits in
  an Atmosphere*, 1987), so a perigee lowered that far was a burn or venting, not decay. The Sun and
  the Moon move such a perigee too, and the model carries them: Cowell with J2–J4, the Sun and the
  Moon keeps both stages the rule catches within some 10 km of their first sets' perigees over those
  weeks, and SGP4/SDP4's analytic terms within 20 km (the P2.5 fix-up's diagnosis). It catches H3 F4 stage 2 (first set 351 km; GCAT 135 × 33 801 km
  62 days later) and the Long March 7A Y13 third stage (174 km; GCAT 104 × 6 127 km 9 days later).
  Neither burn nor venting is published: JAXA says F4 made no third ignition, and the first set was
  taken during its five-hour coast experiment; nothing was found for the Long March 7A Y13.

| predicted from the first element set | unscreened | screened (61 of 66) |
| --- | --- | --- |
| B fitted to the set's decay rate | 7 inside of 13 predicted (14 fitted) | 6 inside of 12 predicted (12 fitted) |
| GCAT's dry mass and size | 33 of 66 | 32 of 61 |
| — near-circular orbits | 29 of 58 | 28 of 55 |
| — transfer orbits | 4 of 8 | 4 of 6 |

Split by GCAT's mass flag (nothing refitted): 26 of the 43 stages whose dry mass is GCAT's own
estimate ("?", "hopefully good to about 20 percent") come down inside, and 7 of the 23 whose mass is
not flagged — the Soyuz Blok-I and Long March 2F second stages, whose masses agree with published
dry masses, are among the latter.

**Findings.**

- **The fixed criterion was missed, and could not have been met.** It asked for at least 20
  predictions with B from the first set's decay rate, 70 % of them inside. A first element set is
  made from the first days of tracking, often 0 to 10 revolutions after launch: 52 of the 66 carry
  no decay that gives a B, so only 14 could be fitted — fewer than the 20 asked for, whatever the
  model — and 7 of the 13 predicted (54 %) came down inside. The fits range from 0.06 to 7.6 times
  the B of the stage's catalogued size (for a transfer orbit the mean drag rate at the epoch is a
  poor measure of B). It stays recorded as missed on both counts; nothing was changed to meet it.
  Predicted from their first sets, half the stages come down inside the window, whichever way the
  drag is had; the median error of the time left is 19 %. No published hit rate exists for
  predictions from a single first set with a catalogued size to set this against: the agencies'
  90–95 % inside ±20 % (Klinkrad 2013; Pardini and Anselmo, J. Space Safety Eng. 5, 2018) are
  campaign predictions in the last one to two weeks, with the drag refitted to every new set from
  several sources. The test that asks what they ask, with the drag fitted to later sets, is the
  agencies'-way test below, fixed before it ran.
- **The stages of one kind err one way.** The Soyuz Blok-I stages come down 18 to 65 % early, the
  Long March 2F second stages 10 to 46 % early and the Long March 4B third stages 66 to 71 % early,
  as if they flew heavier (or with less area) than GCAT's figures. For the first two GCAT's dry mass
  mostly agrees with the published one (four of the six Blok-I at 2 350 kg against 2 355 kg in
  Arianespace's Soyuz CSG User's Manual, 2012, the other two, of Soyuz-2-1b No. 067, at 2 710 kg;
  Long March 2F stage 2, 5 500 kg against 5 500 kg empty in
  [Wikipedia](https://en.wikipedia.org/wiki/Long_March_2F)); the Long March 4B's 1 000 kg is GCAT's own
  estimate ("?"), and no published dry mass was found. Propellant left in a stage would do it, but no
  source says so, and the Long March 4B third stage has a system to vent what is left (Chinese
  Wikipedia, "长征四号乙运载火箭"). The Long March 7 second stages, in the same orbits as the 2F's,
  come down inside every time. Nothing was fitted to them.
- **A transfer orbit is the Sun's and the Moon's.** Eight stages were left in transfer orbits
  (eccentricity 0.36 to 0.82; the first sets' mean perigees 114 to 174 km for six of them, 213 km
  for Falcon 9-402 and 351 km for H3 F4 — until the P2.5 fix-up this said "112 to 171 km" for all
  eight, which was wrong). With the mean elements, which leave out the
  Sun and the Moon, five stayed up past 400 days, one came down three times too late, and the two
  whose first perigee was already under 120 km were declared down at once; carried by Cowell
  without the Sun and the Moon, all eight stayed up. Their pull moves such a perigee by tens of
  kilometres in weeks, and that sets the day. Since P2.5 an orbit of eccentricity 0.1 or more is
  carried by Cowell from SGP4's state at the epoch, with J2–J4, the Sun and the Moon, until it is
  down: five of the eight come down within 25 % of the day (Falcon 9's two within 2 %, the Long
  March 3C's within 5 %), four inside the window; H3 F4's stays up past 400 days and the Long
  March 7A Y13's comes down nine times too late. This change was made after the first run showed
  the failure; the circular orbits' predictions are unchanged by it. Those two are not natural
  decays from their first sets' orbits (the screen's rule (c) above): GCAT's later orbits put their
  perigees 216 and 70 km lower within 62 and 9 days, where Cowell with J2–J4, the Sun and the Moon,
  and SGP4/SDP4 too, hold them within some 20 km of the first sets'. A burn, venting or a bad first
  set would do it; no source for either stage was found (JAXA says F4 made no third ignition; its
  first set was taken during the five-hour coast experiment after separation). Lowering the
  perigee to some 160 km (H3 F4, about 20 m/s at apogee) or 130 km (Long March 7A Y13, about
  11 m/s) at the first apogee brings each down within 8 % of its day and puts the Long March 7A
  Y13's apogee on GCAT's mid-life orbit within 25 km — a diagnosis run, not a fit adopted.
- **The model's early bias is NRLMSISE-00's own.** Six of the seven spheres of §6 come down 8 to
  23 % early and Starshine 2 1.5 % late (−16 % on average); to land on their days each needs NRLMSISE-00's density times 0.92, 1.02, 0.85, 0.78, 0.77,
  0.74 and 0.80, which is what the B fitted to two sets gives (above), so the whole bias acts as one
  factor on density × C_D. The literature finds the same: densities 10–30 % below expectation in
  2007–2009 (Emmert, Lean and Picone, GRL 37, L12102, 2010), mean NRLMSISE-00 scale factors of 0.74
  to 0.95 for 2006–2010 (Zeitler et al., 2021). A physical C_D cannot explain it (Sentman's sphere
  formula gives 2.11–2.13 with full accommodation, which would lengthen the lifetimes by only 3–4 %,
  and more with less accommodation, which would shorten them). With NRL's Fortran run from pymsis in
  a scratch diagnosis (not the app), NRLMSIS 2.0/2.1 would bring the spheres from −16 % to about −5 %
  on average — an estimate — and would not help the stages (by a simplified model, inside the
  window would fall from about 30 of 57 near-circular stages to about 24). The only better model
  that could legally be ported is NRLMSIS 2.1: JB2008's licence forbids translating the code or
  adapting its index files (Space Environment Technologies), DTM2020's forbids modifying or passing
  on the code (CNES). NRLMSIS 2.1's licence, in NRL's download, allows a translation for research,
  academic and non-profit use, on conditions: the port published as open source and marked as
  changed, sent to NRL (Code 7630), shipped with the licence file, never sold. Whether to accept them
  was the owner's decision: on 2026-12-23, after a trial on the objects of this section and more, the
  owner kept NRLMSISE-00 and had the conditions for opening the question again written down
  ([S20-3B-OE9](development/plan/S20-3B-OE9.md) §10, with the figures).
  NRLMSISE-00 stays the model (ECSS-E-ST-10-04C Rev.1 says it "shall" be used), and a B fitted to
  the tracking takes its bias in.
- **The mass column was corrected (P2.5 fix-up).** Until 2026-09-27 the fixture read GCAT's `Mass`,
  which for a stage is its mass at orbital insertion; GCAT gives `DryMass` as "a reasonable proxy for
  the mass of the object after its active lifetime" ([GCAT's columns](https://planet4589.org/space/gcat/web/cat/cols.html)),
  which is what a spent stage falls with. `make_stages.py` now takes `DryMass` where GCAT gives one,
  else `Mass`, and keeps both with their flags. They differ for four stages, the Long March third
  stages in transfer orbits (8 400 kg against 2 800 kg, both flagged "?", an estimate); the published
  empty mass of the Long March 7A third stage is 2 800 kg ([Wikipedia](https://en.wikipedia.org/wiki/Long_March_7A)).
  The counts inside the window are unchanged (33 of 66; 4 of 8 transfer orbits); within 25 % of
  the day the transfer orbits went from 6 of 8 to 5 (the Long March 7A Y6 from −22 % to −27 %, the
  Long March 3C from 0 % to −5 %), and the Long March 7A Y13, which stayed up past 400 days at
  8 400 kg, comes down at 2 800 kg 858 % late.

**Re-entries predicted the agencies' way: the test fixed before it runs (P2.5, 2026-09-27).**
A first element set is made from days of tracking, and the test above asks more of it than the
agencies do: they refit the drag with every new set. This test does as they do, on element-set
histories from J. McDowell's archive ([planet4589.org/space/elements](https://planet4589.org/space/ele.html)),
whose sets of NORAD origin before 2004 were distributed without restriction; the owner agreed on
2026-09-27 that the sets used be bundled, with attribution. Fixed before any prediction:

- **The objects.** From GCAT, payloads and rocket stages (not debris) that re-entered uncontrolled
  (status R) between 1985-01-01 and 2004-06-30 and whose history holds sets of NORAD origin at every
  lead time below; sorted by catalogue number, 100 taken at even steps (all, if fewer).
- **The predictions.** For each lead time L of 30, 10 and 5 days: the set of NORAD origin nearest
  to L days before re-entry (within a day of it), and a second set nearest to 7 days before that one
  (4 to 12 days before); B fitted to the two (`ballisticFromSets`), the prediction carried from the
  later set with the Sun as measured (GFZ), by the mean elements, or by Cowell with the Sun and the
  Moon for an eccentric orbit, as the app does. The re-entry is GCAT's `DDate`, noon for a day.
- **The criteria.** Inside the ±20 % window: at least 80 % of the objects at 5 and at 10 days,
  at least 70 % at 30 days.

**The result (first run, 2026-09-27).** `tests/fixtures/reentry/make_agencies.py` applied the
selection: of the 1 893 objects GCAT has re-entering in those dates (and 13 more dated only to the
month or year, which give no lead time), 12 have no file in the archive and 1 314 lack a NORAD set
at some lead time; 567 qualify, and 100 were taken. 53 are payloads and 47 rocket stages, 1985 to
2004; 97 re-entries are dated to the day, 3 to the minute; none of the 600 sets used carries a
problem flag. The fixture and `tests/heavy/reentry-agencies.test.ts` were committed before the
test first ran. The error is that of the time left, (predicted − from)/(actual − from) − 1, over the
objects predicted; the window is ±20 % of the predicted time left, so an object is inside when its
error lies between −16.7 % and +25 %.

| lead time | inside the ±20 % window | criterion | median error | interquartile range | median \|error\| | no B fitted |
| --- | --- | --- | --- | --- | --- | --- |
| 30 days | 81 of 100 | ≥ 70 %: **met** | +0.4 % | −6.2 to +7.2 % | 6.6 % | 7 |
| 10 days | 85 of 100 | ≥ 80 %: **met** | −1.5 % | −7.2 to +6.9 % | 7.2 % | 8 |
| 5 days | 79 of 100 | ≥ 80 %: **missed** | −0.8 % | −9.2 to +8.4 % | 8.9 % | 8 |

**Findings.**

- **Two criteria met, one missed by one object.** At 5 days 79 of 100 came down inside, against the
  80 fixed. The selection, the method and the criteria are as fixed; the test records the counts.
- **Why the 5-day one fell short.** Two things, both found after the run and neither changed:
  - *The method fits no B to an eccentric orbit in its last weeks.* 7 or 8 objects at each lead
    time get no B and count as outside: all in eccentric orbits (Molniya, Blok-L and Blok-ML, Blok
    DM-2, H-II, Ariane H10 and Centaur upper stages; e ≥ 0.1) but Kosmos-2244 at 30 days. A
    diagnosis run after the result shows why: of the 22 eccentric cases with no B (over the three
    lead times), in all but one (the Ariane H10 at 10 days, 187 km) the earlier set's mean perigee
    is already at or under 120 km — the height at which the mean-element propagator counts an
    orbit as down — while the object keeps flying for weeks, losing apogee at each pass; so
    `ballisticFromSets`, which carries the orbit by the mean elements, ends its own run at its start
    and no B brackets the fall. (Kosmos-2244's two sets at 30 days put its perigee 167 km lower in
    seven days, which no B up to 1 m²/kg does.) Of the objects in eccentric orbits none came down
    inside at 5 or 10 days (0 of 9) and 2 of 11 at 30 days; of the near-circular ones, 79 of 91
    (87 %) at 5 days, 85 of 91 (93 %) at 10 days and 79 of 89 (89 %) at 30 days — a breakdown made
    after the run, not a criterion.
  - *The re-entry is known to a day.* 97 of the 100 dates are GCAT's day, taken at noon; half a day
    is 10 % of a 5-day lead, half the window, against 1.7 % of a 30-day one; the interquartile
    range of the error widens from 13 points at 30 days to 18 at 5.
- **Where it works, it is near the agencies'.** The median error is under 2 % at every lead time,
  and half of the predictions are within 6.6 to 8.9 % of the time left; ESA's campaign predictions
  were "within ±6 % … for about 50 %" and "±10 % for about 75 %" of cases (Klinkrad 2013), with
  many orbit states from several agencies. Here the drag is fitted to two NORAD sets a week apart,
  with the Sun as measured.

**NAPA-2** (`src/data/napa2.ts`), the Royal Thai Air Force's 6U CubeSat of 10 kg, launched
2021-06-30 and re-entered 2026-07-05 (GCAT; 20 × 10 × 34.05 cm, Janes). From its first element set
(2021-07-25), 1 806 days before, fixed before: within 25 %.

| drag | C_D A/m, m²/kg | predicted | error of the time |
| --- | --- | --- | --- |
| a tumbling box of its size, C_D 2.2 | 0.0134 | 2026-11-27 | +8.0 % (met); +18.4 % since PA-P (§6a) |
| fitted to the first set's decay rate | 0.0197 | 2025-02-17 | −27.9 % (missed) |

The first set's decay rate came from its first week of tracking, in the quiet Sun of mid-2021;
over five years any error in it is multiplied. The test records the −28 %.

## 8. The Build section (D01–D05): the parts catalogue, the builder's figures, testing, sizing

The Build section (roadmap D01–D05, [ROADMAP-PART2-3.md](ROADMAP-PART2-3.md)) adds little physics
of its own. It builds vehicles from a parts catalogue and hands them to the models the launches
already fly: the Δv walk, the engine model, the aerodynamic tables, the mission planner, the
pre-flight verdict and the flight itself. So most of its checks are identities: a figure the
builder shows must be the flight model's own, or the rocket equation worked by hand in the test.
The rest are closed forms, a published worked example, published figures, and flights. The code
is in `src/data/parts.ts`, `src/design/` (no DOM) and `src/ui/build/`; the tests are
`tests/d01-*.test.ts`, `tests/parts*.test.ts`, `tests/design-*.test.ts` and
`tests/heavy/sixdof-fingerprint.test.ts`.

The bounds were fixed before each comparison unless the text says otherwise. Several cores went
in as one commit each, so for them git cannot show that the bound came first; the reviewers said
so, and it is repeated below where it matters.

### The parts catalogue (D01)

`src/data/parts.ts` holds the fleet's hardware as parts: engines, stage bodies, strap-on bodies
and fairings. The 22 vehicles of `src/data/vehicles.ts` are assembled from it. Interstages are
derived for the drawing only (`src/design/interstages.ts`) and have no mass. The catalogue must
emit exactly the fleet that flew before it, and that fleet must fly exactly as before.

**Spec identity** (`tests/d01-vehicles-identity.test.ts`). Before `vehicles.ts` was touched, the
whole `VEHICLES` value was written to `tests/fixtures/vehicles-pre-d01.json` (keys sorted,
42 929 bytes, at eedd035). In review a SHA-256 of the unsorted JSON at eedd035 was added, for the
key order.
The 21 vehicles the catalogue emits equal the fixture exactly (`256.4 * kN` is pinned as
`256399.99999999997`) and give the same hash, so even the key order is unchanged. A recursive
walk finds no value JSON cannot show (an undefined key, −0, NaN, ±Infinity, a function). **Met.**
In review the test was changed from a file snapshot to a read and compare: with Blok A's mass
changed to 87 001 kg, `vitest -u`, which the repository uses for another file, passed and
rewrote the fixture. Now an update run fails and leaves the file alone.

**Main's F11, re-recorded once, with its reason.** On 2026-09-28 main changed Falcon Heavy on
purpose (§4, F11): its side boosters and core carry Falcon 9 Block 5's published first-stage
masses, and it flies Falcon 9's max-Q bucket. When main was merged, the catalogue took the same
figures (the `side` and `core` bodies, and the bucket in the vehicle's installation). The fixture
and the key-order hash were then written again from main's own literal `vehicles.ts` (at
3d713b5, before the catalogue), not from the catalogue, so the test still proves that the
catalogue emits the fleet main flies. Only Falcon Heavy changed: the fixture is now 43 012 bytes
and the unsorted JSON 30 987 characters (30 926 at eedd035). Falcon Heavy's point-mass and
six-DOF fingerprints were re-recorded, each with the reason written beside it and the old hash
kept in the comment. The other vehicles' were not touched.

**Soyuz-2, re-recorded with its reasons (2026-10-01).** The Soyuz realism work (§3: the
published engines and loads, the commanded sequence, the stored pitch programme, then the hot
staging and the crewed and cargo payload sections) changed Soyuz-2.1a and Soyuz-2.1b on purpose,
in two passes. Each pass re-recorded `soyuz21a/leo/50`, `soyuz21b/leo/50` and `soyuz21b/gto/50`
(point mass), `soyuz21a` and `soyuz21b` (six-DOF, 160 s; in the second pass Soyuz-2.1b's fairing
moved from T+157 s to Arianespace's T+208.4 s, out of the window) and the Soyuz-2.1a whole-mission
golden, each with the reason and the old hash beside it, and wrote the identity fixture again
(32 830 characters with main's F14). Every other vehicle's hash is unchanged, which is what shows
that the hot staging (`StageSpec.hotStage`) and the payload profiles reach no other vehicle. The
T02 re-check fixtures were written again with `--force` for the same reason: the crewed Soyuz
aborted at T+60 s (`class-abort`) now peaks at 17.48 g instead of 15.27 g, and every other record
came out bit for bit (tests/recheck-fixture-build.ts).

**Proton-M and Soyuz-2.1b, re-recorded with their reasons (2026-12-29).** F21 and F22 changed both on purpose: `protonm/leo/50`, `protonm/gto/50`,
`soyuz21b/leo/50` and `soyuz21b/gto/50` (point mass) and the two vehicles' six-DOF hashes, with the old hash beside each, and the identity fixture (33 142
characters). Every other vehicle's hash is unchanged.

**Point-mass flights** (`tests/d01-fleet-fingerprint.test.ts`, part of `npm test`). 29 fleet
cases, flown as the fleet matrix flies them, each hashed (SHA-256, first 16 hex digits) over the
state `[t, r, v]` once a second from T−10 s, the recorded telemetry and the event log:

- every vehicle's `leo` row at 50 % (22);
- five kick-stage and restart rows: `protonm/gto/50`, `soyuz21b/gto/50`, `ariane64/gto/50`,
  `vegac/sso/50`, `pslvxl/sso/50`;
- `angaraa5/leo/25`, because `angaraa5/leo/50` was a break-up at T+179 s when they were
  recorded, before its upper stages lit, and `angaraa5/gto/50`.

The 27 there were at eedd035 all matched the hashes recorded there (Falcon Heavy's, since F11, main's). **Met.** The
fleet matrix (`tests/fleet-defaults.test.ts`) passes. The test notices small changes: 1 g added to
Electron's fairing fails `electron/leo/50` and nothing else.

**Six-DOF flights** (`tests/heavy/sixdof-fingerprint.test.ts`, `npm run test:heavy`). Each of the
22 vehicles flies its `leo` row at 50 % as a rigid body, in crosswind, for 160 s. The hash covers
every second of state and rigid-body telemetry, the telemetry and the events. The hashes were
recorded before any of the six-DOF changes below, and recomputed in two separate processes, in
reverse order, with the same result. After every change all 21 match (Falcon Heavy's since F11),
and so do the whole-mission goldens of Falcon 9, Soyuz-2.1a and Angara-A5. The bound is bit
identity. **Met.** The 160 s do not reach most upper-stage burns. Those are covered by the three
whole-mission goldens and by a one-off comparison of every catalogue stage's six-DOF inputs
before and after the changes (below).

Both kinds of hash are exact hashes of floating-point flights. A new Node or V8 could break them
with no change to the code, as it could the older six-DOF goldens.

**The catalogue held to itself** (`tests/parts.test.ts`, every comparison exact):

- 22 vehicles; 55 engine parts (49 single engines, 2 clusters, 4 lumped entries), 50 stage
  bodies, 14 strap-on bodies, 18 fairings.
- Every stage, strap-on group and fairing of every vehicle is emitted, field for field, by exactly
  one part, and every part is used. This is found by value, not by asking the catalogue.
- The propellant family agrees with the six-DOF model's `PROPELLANT_LOADS` for the 51 of 64
  bodies that have an entry. The other 13 (the R-7's and Falcon's) were not checked at first; in
  review they were held to kerolox, stated by hand.
- `solid` is set exactly where the family is solid (10 motors), and `historical` exactly on the
  10 engines that only retired vehicles fly.
- The lumped and cluster entries keep the counts they flew with: RD-0210/0211 ×4, YF-21C ×4,
  RD-0213 + RD-0214 ×1, YF-24C ×1, YF-75 ×1, Raptor 2 / RVac ×6.
- The custom-vehicle validator passes all 21. The parts are frozen, so an edit in the builder
  cannot reach the catalogue.

**Interstages** (`tests/design-interstages.test.ts`). 26 massless display parts over the 21
vehicles, each |Δd| × 1.1 + 0.6 m high, the drawing's own rule, restated by hand: Falcon 9's is
(5.2 − 3.66) × 1.1 + 0.6 = 2.294 m. The stack heights were first rebuilt with the same calls the
layout makes, which the review found circular. They are now also held to totals added by hand:
Falcon 9 59.294 m, Soyuz-2.1a 35.419 m (46.849 m with its fairing, the 46.85 m the data says is
drawn), Saturn V 90.15 m. Bound 1e-12 m, fixed before the first comparison. **Met.**

**Findings, not filled in.** The old file recorded no source for many figures, and the parts say
so (`UNCITED`) rather than borrow one. Counted again on 2026-12-29, after LV-1 (below) and F21.
`tests/sources.test.ts` holds the lists by name, and they may only shrink:

- 14 of 55 engine parts (29 at first, 27 after the RD-107A and RD-108A took Arianespace's figures
  on 2026-10-01, §3, 17 before F21), and 5 more solid motors that cite only their peak-to-mean thrust ratio;
- 10 of 50 stage bodies; Falcon Heavy's 28 000 kg dry mass is still an estimate;
- 3 of 14 strap-on bodies (7 before F11, 6 before Soyuz-2's strap-ons took Arianespace's figures);
- 7 of 18 fairings.

Four engine entries are not one real engine: RD-0213 + RD-0214, YF-24C, YF-75 and Raptor 2 /
RVac are lumped, and the builder refuses to re-count them (below). Some propellant families are
estimates copied from the six-DOF data (Curie as hypergolic, for one) and are not labelled as
estimates. The six-DOF model still reads the family by stage id, not from the part.

### The source ledger of five vehicles (LV-1)

`src/design/part-sources.json` has one row for each number of the 33 parts that make Soyuz-2.1a,
Soyuz-2.1b, Angara-A5, Falcon 9 and Electron: 139 numbers (thrusts, specific impulses, lowest
throttles, masses, sizes; not the engine counts, nor the engines' own masses, which carry their
sources in `EngineMass`). For 96 of them the row has the document, the page and its words, and each
was checked against its document twice, by separate readers. The row also has what other documents
print. The 51 documents carry the date and the SHA-256 of the copy that was read. **No number
changed** then. Since 2026-12-29 the two masses of Soyuz-2.1b's third stage are estimates of what it burns and of what
it is let go with, where they were the manual's filled and empty masses (F22); the counts are of today.

| Mark | Numbers | |
|---|---|---|
| published | 61 | the maker, the operator, an agency or an official document prints it |
| secondary | 20 | only somebody else does: Wikipedia, GCAT, russianspaceweb |
| derived | 15 | arithmetic on printed numbers gives it, and the row has the arithmetic |
| estimate | 27 | no document that could be opened prints it for this part, and the part's own source says so |
| placeholder | 16 | the sea-level pair of an engine that only lights in vacuum; never used |

`tests/sources.test.ts` finds the parts from the vehicles themselves and holds: one row for every
number; the row's number equal to the catalogue's; what the document prints, in its own unit, equal
to it when rounded to the last digit the catalogue keeps; each of the document's numbers found in the
quoted words; a mark that fits (a printed number is one number, a derived one is arithmetic,
"published" needs a first-hand document); every document a row leans on named where the part's card
shows it; and a number called an estimate there exactly when its row is one. Edits that each make it
fail: a mass changed, a source removed, a document deleted, an estimate no longer named, a printed
number edited, a link to another article, a derived number called published.

**Findings, not changed here.** The main cases where the catalogue's number stands beside a better
document's; the rest are in the rows, under `others`:

| Part | Catalogue | Printed |
|---|---|---|
| Soyuz-2 core, length | 27.8 m | 27.10 m (Arianespace 2018) |
| Soyuz-2.1a third stage, propellant | 22 900 kg | 22 790 to 22 830 kg, gross less empty (Starsem 2001) |
| Angara-A5 side blocks, length | 25.7 m | 28.154 m (environmental statement 2023) |
| Angara-A5 third stage (URM-2), length | 6.9 m | 8.148 m (the same statement) |
| Angara-A5 fairing | 15 m and 2 000 kg | 17.705 m and 2 280 kg (the same statement, whose mass table has 2 000 kg; F17) |
| Briz-M, propellant | 19 800 kg (the operator's page, ILS) | 18 797 kg at most, the statement's four tank loads added up; its start mass of 22.16 t fits 19 800 kg (F17) |
| Briz-M engine, specific impulse | 326 s (325.5 in the statement) | 328.1 s (its maker, 2010) |
| Falcon 9 stages, lengths | 42 and 15 m | 42.6 and 12.6 m (FAA 2018) |
| Merlin 1D and Merlin Vacuum, lowest throttle | 40 % | 57 and 64 %, from the printed thrust ranges (SpaceX 2025) |
| Electron first stage, empty and propellant | 850 and 9 700 kg | 950 and 9 250 kg (a TU Delft thesis, GCAT) |
| Electron second stage, empty | 220 kg | 250 kg (the same two) |
| Rutherford, 311 s | at sea level | the maker does not say at what pressure |

Which of them to take is a change of flights, with its own runs.

### Engine masses (D02, D03)

A remix or a design from parts needs what an engine weighs, which no flight did. Every engine part
now carries a mass per unit of its count (one engine, or the whole of a lumped entry), with its
sources as links, what the figure includes and a note (`EnginePart.mass`;
`tests/parts-engine-masses.test.ts`, all exact):

- **Coverage:** all 55. Four are null because no source publishes one, each with its reason:
  Curie, PS4's L-2-5, PSOM-XL and Raptor 2 / RVac.
- **Basis:** 32 published, 6 from a secondary source, 5 from Wikipedia only, 8 inferred,
  4 unpublished. Three are marked low confidence, and are estimates even where a source prints
  them: Merlin Vacuum, BE-4 and Vinci.
- **Solids:** a solid motor's figure is its inert mass, which belongs to its own body.
- **A sanity bound:** for every liquid body, count × engine mass is below the body's dry mass. The
  tightest is Vulcan's first stage: two BE-4 at the low-confidence 5 400 kg are 38 % of its
  28 600 kg. That it is the tightest was recorded after the run (the test had guessed another
  stage).
- **Never flown:** no emitted engine carries a mass. The identity fixture and the 27 fingerprints
  are unchanged. **Met.**

**Findings, recorded, not acted on.** Each solid body's dry mass beside its motor's published inert
mass: equal for Vega-C's P120C, Z40 and Z9 and PSLV's PS1 and PS3; GEM 63 5 100 against 5 035 kg;
GEM 63XL 5 177 against 5 352 kg; Ariane 6's P120C strap-ons 13 000 against 11 200 kg; H-IIA's
SRB-A 8 700 against 10 600 kg (the body carries SRB-3's planning value); H3's SRB-3 8 700 against
9 000 kg; PSOM-XL 2 010 kg against none published. The flown data were not changed then; since
2026-12-23 H-IIA's strap-on carries 10 600 kg and H3's 9 000 kg, and since 2026-12-25 Vega-C's three stages
carry their manual's 13 393, 4 238 and 1 433 kg, which hold more than the motor (§10). The
8D74K/8D75K index labels may be wrong, and the engine named RD-869 is really the RD-843.

### The budget core (D02–D05)

`src/design/budget.ts` splits the model's own Δv walk (`deltaVRemaining`) into phases: each stage,
and for a stage with strap-ons one phase with them and one of the core alone. Every figure the
builder shows (Δv, burn time, thrust-to-weight, structural ratio ε, propellant fraction) comes
from it. `tests/design-budget.test.ts`:

| check | reference | bound, fixed first | result |
| --- | --- | --- | --- |
| the phases' Δv added up, 22 vehicles at half the LEO rating | `idealDeltaV`, the model's own walk | exact (the phases are added in the walk's order) | met: 0 difference for all 22 |
| the same from other states: recovery reserves, part-burned tanks, strap-ons gone, first stage gone; in review also one engine out, each first-stage engine out, the fairing gone, a spacecraft stage on top | `deltaVRemaining()` | exact | met, every state, every vehicle |
| every serial stage: m0, mf, ve, Δv = g0·Isp_vac·ln(m0/mf), burn time mp/ṁ, the fairing dropped at the first boundary | worked by hand in the test | 1e-12 relative | met; largest Δv difference 3.9e-15 |
| 15 strap-on first stages, the phase with strap-ons: ve = ΣF/Σṁ, masses, burn time | worked by hand | 1e-12 relative | met |
| the same 15, the core alone | worked by hand | 1e-12 relative and 1e-9 m/s | met |
| liftoff T/W | the setup panel's own T0/(m0·g0) | exact | met, all 22 |
| second stage's T/W | `nextStageAccel()` × the solid head factor | 1e-12 relative | met |
| full-throttle burn times | published: Vega-C Z40 92.9 s, Z9 119.6 s; Long March 3B third stage 478 s; H-IIA second stage 534 s; GEM 63 94 s; Long March 3B strap-on 140 s (sources as in `tests/data-consistency.test.ts`) | 10 %, the fleet's | met: 92.9, 119.6, 467.6 (−2.2 %), 531.1 (−0.5 %), 93.0 (−1.1 %), 141.9 s (+1.4 %) |

- The exact equality holds by construction: the review compared the module with the walk line by
  line (the same mass bookkeeping, flow floor, fairing drop and order of addition). The
  hand-worked checks are separate code.
- The 1e-9 m/s part of the core-alone bound was probably added after Falcon Heavy's and
  Angara-A5's cores gave 0/0 on the relative bound (they ran dry with their strap-ons in the sum of then, so their
  core phase was 0 m/s), although the test's comment says it was fixed first. The history cannot
  tell.
- The strap-on check works ve with each group's own Isp; the model uses the first group's Isp for
  every group. Every fleet vehicle's groups have equal Isp, so the test cannot see the difference,
  but a design with unlike groups gets a wrong Δv. The model's other simplifications are copied
  on purpose, so that the builder's figures stay the flight model's: PSLV's two air-lit
  strap-ons are counted from liftoff.

Until 2026-12-28 Falcon Heavy's and Angara-A5's cores were counted at full throttle beside their strap-ons as well, and
the Watch level's table showed them at "0 m/s, 0 s" alone. The walk now counts the throttle (§4, F20): at half the rated payload the cores
burn 60 s (2,000 m/s) and 108 s (1,882 m/s with the Briz-M on top, 2,330 without) alone, in seconds of full thrust, and a note says that they are throttled to 55 % and 30 %
while the strap-ons burn (`tests/design-stage-table.test.ts` finds exactly those rows, from the data).

### Optimal staging (D05)

`src/design/optimal-staging.ts` divides a Δv among serial stages of given Isp and structural ratio
ε for the largest payload ratio, by Lagrange multipliers: n_i = (c_i η − 1)/(c_i ε_i η), solved by
bisection. The method is the textbook one (Curtis, *Orbital Mechanics for Engineering Students*);
no figure is taken from the book. One correction to the plan: Δv < Σ c ln(1/ε) is not enough, since
every stage also needs n_i > 1. For a small Δv on unlike stages the formula gives a stage a
negative mass, and the true optimum drops that stage. That case is reported (`stageWithoutDv`),
not solved. `tests/design-optimal-staging.test.ts`:

| check | reference | bound, fixed first | result |
| --- | --- | --- | --- |
| equal stages, N = 1–5, Isp 350 s, ε 0.1, 7 000 m/s | closed form: equal shares, n = exp(Δv/(Nc)) | 1e-12 relative | met (largest 6.9e-16). The first Δv tried, 9 000 m/s, is past one stage's limit (7 903 m/s), so it was lowered; the bound was not changed |
| two stages with Falcon 9's Isp and ε, 9 500 m/s | brute-force grid, 1 m/s | one grid step | met: 3 247.7 / 6 252.3 m/s; grid 3 248 |
| three stages with Saturn V's, 12 000 m/s | brute-force grid, 5 m/s | one step per free share | met: 1 669.8 / 5 983.1 / 4 347.0 m/s; grid 1 670 / 5 985 |
| δ = 1, 10 and 100 m/s moved between every pair of stages, both ways | the payload ratio worked by hand | strictly lower | met |
| the feasibility limit Σ c ln(1/ε) | by hand | 1e-15 | met |
| a stage the optimum drops (200 s under 450 s, 3 km/s) | brute force puts 0 m/s on it | reported, not solved | met; in review the switch falls between 7 907 and 7 908 m/s, whichever way round the stages are listed |
| the stack rebuilt from the answer | ε, n = m0/mf, Σ c ln n = Δv, scaling with the payload | 1e-12 | met |

**A published worked example.** "Introduction to Launch Vehicle Analysis and Design",
Prof. Ashok Joshi, IIT Bombay, Lecture 20, "Lagrange Solution"
([NPTEL course 101101086](https://nptel.ac.in/courses/101101086)). The slides were read from
[a mirror](http://elearn.psgcas.ac.in/nptel/courses/video/101101086/lec20.pdf), whose checksum
the test records. The lecture's g0 = 9.81 is passed in.

- **Two equal stages** (ε 0.15, Isp 240 s, 4 000 m/s, 10 kg): the slide's β 0.8494, e^−β 0.428,
  π 0.3267, π* 0.1067 and m0 93.7 kg; here 0.84947, 0.42764, 0.32664, 0.10669 and 93.73 kg.
  **Finding, and a bound changed after the result:** π was held to 5e-5 like the others and missed
  by 1.4e-5, because the slide truncates β to 0.8494 and works π from the truncated value. The
  bound was widened to 1.0e-4, what that truncation is worth. The test says so, and checks that
  the truncated β gives the slide's 0.3267.
- **The payload-constrained example** (π* 0.15, V* 3 466.4 m/s): π 0.38700 and π* 0.14977 here.
  Met. The slide's middle factor, −1.4482, is a misprint for −1.4723; recorded, not relied on.
- **Unequal stages** (Angara 1.2: 310 s and ε 0.072, 342.5 s and ε 0.089, π* 0.025): the slide's
  root λ = −2 055.9 against −2 056.81 here (bound 2.5, from the slide's three-figure
  coefficient); π 0.162 / 0.154 against 0.16213 / 0.15420. Met. **Finding:** the slide's
  π* = 0.029 and V* = 8 337.8 m/s do not follow from its own π1 and π2, which by its own formula
  give π* 0.0249 and V* 9 520.8 m/s. Here V* is 9 516.5 m/s. The lecturer says π* "will be close
  to 0.025".

**Two real vehicles by hand.** In review, at each vehicle's own ideal Δv and half its LEO rating,
with n_i = (c_i − x)/(c_i ε_i) and bisection: Saturn V 1 747 / 6 006 / 4 370 m/s (payload ratio
2.2166 %) and Falcon 9 4 209 / 6 891 m/s. Both equal the page to 0.1 m/s. The real splits, from
the rocket equation on the data: Saturn V 3.88 / 4.51 / 3.73 km/s (2.00 %), Falcon 9 4 056 /
7 045 m/s (2.04 %, against the optimum's 2.07 %). The optimum always carries at least as much as
the real split. The page's Saturn V bounds (1.70–1.80 and 3.83–3.93 km/s on the first stage) were
set after a probe printed 1 747 and 3 882 m/s (`tests/design-staging-model.test.ts`).

**Finding: the real first stage against the optimum.** For each vehicle with no strap-ons, at half
its LEO rating (recorded after a probe, not tuned):

| vehicle | the real first stage's Δv against the loss-free optimum's |
| --- | --- |
| Saturn V | +2.13 km/s |
| Falcon 9 | −0.04 km/s |
| Electron | −0.79 km/s |
| Long March 2D | −1.62 km/s |
| Starship | −2.44 km/s |
| Vega-C | no optimum at its own Δv |

The page first said that real first stages "usually" take more, because they pay the gravity and
drag losses. Both halves were wrong. The catalogue goes the other way four times out of five (Proton-M, with +0.02 km/s, was a sixth
until its Briz-M dropped its tank, F21), and the two splits are compared at the same total ideal Δv, where the payload ratio depends only on
each stage's ideal Δv: a loss of fixed size cannot move the optimum, whichever stage pays it.
Only losses that depend on the split, or structural ratios that change with a stage's size, can.
The page now gives split-dependent gravity loss as one possible reason, and claims no reason
where the first stage takes less.

### Remix (D02)

`src/design/remix.ts` turns a catalogue vehicle into one of the user's own: stretch or shrink a
stage or strap-on, swap or re-count its engines, add or remove strap-on groups, fit another
fairing. `tests/design-remix.test.ts`, bounds fixed first:

- **Identity:** with no changes, the remix equals the S02 copy for all 21 vehicles, with nothing
  estimated. H3's unchanged remix flies point mass to the 500 km preset with 5 t and records the
  catalogue H3's flight, strap-on separation included. **Met.**
- **Swap arithmetic:** the dry mass changes by count × the engines' published masses, exactly:
  Falcon 9's first stage with one RD-180 for nine Merlin 1D is 22 200 + 5 480 − 9 × 467 kg; Atlas
  V's Centaur III takes two RL10C-1-1, Angara-A5's URM-1 strap-ons two YF-100 each. Fregat's
  engine swapped for Curie, whose mass is unpublished, leaves the dry mass and says so. **Met.**
- **Stretch:** Falcon 9's second stage × 1.25 grows by exactly the extra propellant's volume at
  3.66 m (kerolox at a mixture ratio of 2.6), within 1e-12 m. Proton-M's first stage falls back to
  a proportional length (its load does not fit the core's diameter); a Zefiro 9 scales its whole
  inert mass. The Δv change equals the rocket equation on the budget core's phases within 1e-12
  relative for Falcon 9's second stage × 1.25, Saturn V's S-II × 0.8, Electron's first stage
  × 1.1, Angara-A5's URM-2 × 1.5 and H3's second stage × 1.3. **Met.** The test re-derives the
  stretch's mass rule itself, so it only partly tests it, and the rule (tank structure scales with
  the propellant) is an estimate.
- **Refusals**, each with its own code: re-counting a lumped or cluster entry (YF-75 ×2, RD-0210
  ×3, Raptor 2 / RVac ×1), swapping a solid motor, an engine of another propellant family on the
  tanks, a vacuum engine on the pad, bad counts and factors, a fifth strap-on group, anything past
  the validator's limits, unknown parts and edits. **Met.** The propellant-family refusal was added
  in review: Falcon 9's second stage had taken a YF-75 and kept 108 t of kerolox tankage, flown as
  hydrolox (about three times the volume), with no refusal and no estimate.
- **Fuzz** (seeded, 630 lists of edits over the 21 vehicles): 278 accepted, every one clean under
  the validator; every refusal a coded one; the catalogue unchanged. The floor of 25 % accepted was
  fixed before the first run, lowered from 50 % on an estimate. **Met.**

### Building from parts, and the warnings (D03)

`src/design/assemble.ts` builds a vehicle from catalogue bodies or bodies of one's own
(`tests/design-assemble.test.ts`):

- **The catalogue from its own parts:** all 21 vehicles, parts found by value, assemble to the
  same stages, strap-ons and fairing (`toStrictEqual`), with identical ideal Δv at 0 and at half
  the LEO rating, identical liftoff thrust, and a clean validator. **Met.**
- **Defaults, each reported as a default or an estimate:** a max-Q limit of 40 kPa and an
  acceleration limit of 50 m/s² (the fleet's medians), fairing jettison at 115 km (the median),
  ratings of 0 flagged until computed, and the country taken from the first launch site (flagged
  since the review; a Baikonur design gets KZ).
- **Fuzz:** 600 designs. The floor of 25 % accepted was fixed before the first run. After the
  propellant-family refusal the fuzz accepted 139, under the floor; the floor was kept and the draw
  changed to pick a catalogue body's other engine as it already picked one for a body of one's own:
  from the body's propellant family, with a 10 % chance of any. It now accepts 162, all clean
  under the validator with unique, valid ids. **Met.**
- **Heights, recorded:** the drawn height (the stages and adapters as the flight stacks them)
  differs from the typed one: Soyuz-2.1a 46.85 against 46.3 m, Vega-C 41.85 against 34.8 m,
  PSLV-XL 52.84 against 44 m, Atlas V 551 70.52 against 62.2 m, Saturn V 90.15 against 110.6 m
  (the Apollo spacecraft and its tower are not drawn). The builder states the drawn height.

`src/design/warnings.ts` gives a design's warnings as codes (`tests/design-warnings.test.ts`).
Each code is shown on one constructed design and on its negation. Those that restate a decision
the flight or the planner makes are held to that decision:

- **`noLiftoff` is not "T/W ≤ 1".** The flight burns propellant on the hold-down from T−2.5 s and
  releases at T+3 s, so it lifts off designs whose static T/W is below 1: Falcon 9 from 0.982,
  Soyuz-2.1a from 0.978, Electron from 0.983, H3 from 0.992. The warning replays the hold-down
  instead. Against the flight's own `evt.noLiftoff`: 85 point-mass flights over static T/W 0.90 to
  1.06 on five vehicles (Falcon 9, Soyuz-2.1a, Vega-C, H3, Electron). A band of ±0.5 % about a
  release T/W of 1 was fixed before the run for the one-step difference in where the two put T+0.
  75 flights fell outside it with no disagreement; the 10 inside it agreed too. The replay's
  release T/W is within 0.0041 of the one the flight logs (bound 0.01). **Met.** The replay
  mirrors the point-mass 0.1 s step; six-DOF flies the prelaunch at 0.01 s, so its release can
  differ by one step's burn.
- **`weakUpperStage`** gives the planner's own `weakFinalStage` at 1.5, 1.59, 1.61 and 1.7 m/s²
  (1.6 m/s² with a 1 500 kg margin). **Met.** It is also applied to middle stages, which the
  planner never does.
- **`fixedThrustOverAccel`** against the peak thrust acceleration of every stage of the fleet,
  flown point mass to LEO at half the rating: it names exactly the stages the flight takes more
  than 2 % over the vehicle's limit. **The 2 % was set after a probe** had shown every unwarned
  stage at most 0.5 % over and every warned one at least 5.8 % over; the test says so. Warned,
  flight peak against limit in m/s²: Long March 2D's first stage (63.5 against 60) and second
  (113.9 against 60), Long March 5's strap-on phase (54.4 against 45; the warning predicts 54.6),
  Sputnik's (111.5 against 70) and Saturn V's first stage (48.3 against 45). At zero payload it
  predicts more warnings (the upper stages of Falcon 9 and Soyuz-2.1a) that no flight has
  confirmed.
- **The catalogue** at half its LEO rating: no vehicle fails. It raises nine warnings, recorded:
  four kick stages under the planner's 1.6 m/s² (Proton-M, Angara-A5, Vega-C, Electron) and the
  five places above. The propellant-fraction band, 0.51–0.97 against the catalogue's 0.516–0.962,
  is an estimate of what is plausible, not a physical limit. (Since 2026-12-25 it begins at 0.50: the lowest is Vega-C's AVUM+, 0.5005 with its hydrazine and helium in its dry mass, §10; the highest is Falcon 9's second stage, 0.964.)
- **Not checked:** a body of one's own may state a dry mass below its engines' mass (100 kg with
  an RD-180 is accepted without a flag).

The warnings, refusals and estimates in words (`tests/design-warning-text.test.ts`): every code
has a sentence in English, Russian and Thai, and every sentence gets exactly the numbers its
placeholders need. Checked on constructed warnings, on every warning the fleet raises at half its
rating, and on a Falcon 9 that cannot lift off. **Met.**

### The test stand, the wind tunnel and the readiness review (D04)

**The test stand** (`src/design/static-fire.ts`, `src/design/test-stand.ts`;
`tests/design-static-fire.test.ts`, `tests/design-test-stand.test.ts`) fires an engine with the
engine model every flight runs.

**W-L update.** The stand now evaluates the nozzle at each sample's own level and ambient
pressure ([PHYSICS §4](PHYSICS.md#4-propulsion-and-mass)). The revised Raptor 2 catalogue
entry gives 328.1 s at sea level against a quoted 327 s. Only Vulcain 2.1 (5.0 %) and
Rutherford (2.6 %) remain above 2 %. The 8 % limit stays in force. The following measurements
describe the original stand, including its constant-Isp assumption during transients.

- **Steady state:** for every liquid installation in the fleet (more than 60 firings), thrust is
  count × thrustVac at zero pressure and count × thrustSL at 101 325 Pa exactly, and Isp in
  vacuum is ispVac within 1e-12. **Met.**
- **Delivered sea-level Isp against the quoted one**, bound 8 % (from `physics-core.test.ts`):
  the engines that both tests pin above 2 % off are three: Vulcain 2.1, Rutherford and Raptor 2
  (`tests/physics-core.test.ts`, `tests/design-static-fire.test.ts`). **Met.** In review the expected
  value was worked from the data in the test, not from the model the stand runs on. These are
  inconsistencies in the data (the model derives sea-level Isp from the thrust ratio), shown on
  screen and not tuned: Merlin 1D 287.52 s against 282 s (+1.96 %), Vulcain 2.1 302.0 s against
  318 s (−5.0 %).
- **Impulse = propellant × g0 × Isp(p)** within 1e-9, on Merlin 1D, P120C and RL10C-1, at steps of
  0.01, 0.1 and 0.5 s with the tank emptied; in review also at 40 kPa. **Met.**
- **Transients:** the start-up deficit F·T/2 and the tail-off impulse F·τ·(1 − e⁻⁵), within 1e-9, on
  Merlin 1D and a test engine with its own transients, at four step sizes. **Met.** The stand's Isp
  stays constant through both, the model's own simplification, and both are estimates.
- **Burn times:** all 20 published burn times of `tests/data-consistency.test.ts` within 10 %.
  Worst: Long March 2D's first stage, 158.0 s against 170 s (−7.1 %); then Ariane 6's P120C
  +4.2 %, PSOM-XL −3.9 %, S139 −3.3 %. **Met.** Each is also within one step plus 0.01 s of the
  closed form m/ṁ + T/2 − τ(1 − e⁻⁵); the 0.01 s is an estimate.
- **Solid peaks,** all ten solids: the data's peak within 0.5 % of the published table (worst S139,
  4 862.0 against 4 846.9 kN, +0.31 %) and the stand's within 1 % (worst ±0.24 %). **Met.** On
  screen, P120C in vacuum peaks at 4 321 kN against the published 4 323 kN (Vega C).
- **Bounds corrected after a first run,** and the test says so: the firing's length (the end of the
  tail-off, rounded up to the step), and the count of the burn-time table (20, not 21).
- **Finding:** a solid's mean thrust on the stand reads high, P120C +0.63 % and GEM 63 +0.92 %. The
  mean is the impulse over the burn time; the impulse includes the tail-off and the burn time
  does not. Recorded, not adjusted.
- **At a launch site:** every site's pressure is within 0.1 % of the barometric formula
  P0·(1 − 2.25577e-5·h)^5.25588 (the bound covers geometric against geopotential height), and
  thrust is linear in pressure within 1e-12. At Xichang (1 825 m) it is 81.2 kPa. A vacuum-only
  engine is refused in air, and a solid's shutdown is refused.

**The wind tunnel** (`src/design/tunnel.ts`, `src/design/tunnel-view.ts`;
`tests/design-tunnel.test.ts`, `tests/design-tunnel-view.test.ts`) sweeps the aerodynamic tables
the six-DOF flight flies over Mach and angle of attack. The tables are the model's estimates
(slender-body theory plus crossflow), not measured data.

- **Against the flight's tables:** as the angle goes to 0, C_Nα and the centre of pressure equal the
  table's slope and x_cp at 25 Mach numbers on 8 configurations of 6 vehicles (bound 1e-6; worst
  1.3e-10 and 1.2e-8). **Met.**
- **Drag:** C_A at zero angle equals the point-mass flight's `dragCoefficient(M)` at all 13 table
  Mach numbers (bound 1e-12, worst 4.4e-16) and at the 201 drawn from Mach 0 to 10 on Falcon 9,
  Ariane 6, Soyuz-2.1a and Saturn V; the reference area is `frontalArea()` exactly. **Met.**
- **Slender-body theory:** a nose on a cylinder gives C_Nα = 2 per radian for 1.2, 3.7 and 5.4 m
  at Mach 0.8 and below, and a stack under a wider fairing 2·(d_base/d_max)², 1.125 for 3 m under
  4 m (table within 1e-12, tunnel within 1e-6). **Met.**
- **Through 90°:** continuous, bounds 1e-4 on C_N and C_A and 1 mm on x_cp; worst 2.5e-6, 5.6e-12
  and 0.03 mm. **Met.**
- **The moment's sign,** which the page's "above zero is unstable" rests on: C_m = −C_N × margin
  within 1e-9 on all 21 vehicles at Mach 0.6, 1.2 and 3, at 2°, 5° and 10°. **Met.**
- **A probe, not a test:** with full tanks and half the rated payload every catalogue stack has a
  negative static margin at small angles at Mach 0 and 1.5, from about −0.95 calibres (Sputnik) to
  −8.0 (Falcon 9 subsonic; −6.3 supersonic). The steering keeps them pointed.
- The tables were cached by vehicle id, so a design edited under one id got its old table. The
  six-DOF work below keys them per design; the tunnel's comment was corrected to say so.

**The flight readiness review** (`src/design/readiness.ts`, `src/design/review-model.ts`;
`tests/design-readiness.test.ts`, `tests/design-review-model.test.ts`) runs the Launch panel's own
verdict, and always flies the insertion probe for a vehicle of one's own.

- **The catalogue:** on 36 rows (every vehicle's LEO row at half its rating, the 12 rows the panel's
  verdict test names, and 3 added in review) the verdict and the probe are identical to the Launch
  panel's, and the rows reach nine of its causes: ready, margin, corridor, burnBudget, noRestart,
  noInsertion, overCapacity, noRating and inclination. Three causes cannot be reached from the
  catalogue. **Met.** In Chromium, "Fly it" from the review gives Launch's verdict text for
  Falcon 9 to the station orbit (11.4 t), Proton-M to GTO (6 t, "2,830 m/s short") and Electron to
  SSO (200 kg); Falcon 9 at 21 t, Soyuz-2.1a at 7 t to the station orbit and Long March 2D at
  1.2 t to SSO are refused by both.
- **A vehicle of one's own:** Falcon 9 with its sea-level thrust halved and a typed rating passes
  the static verdict; the review fails it and blocks the flight. Falcon 9 typed at 1.5 × its LEO
  rating and flying 90 % of the real one would not be probed by the static verdict; the review's
  probe runs out of propellant and fails it. **Met.**
- **Bugs found in review, each fixed:** the review could fly the wrong vehicle when the mission
  still carried another vehicle's spec (Falcon 9 at 90 %, which the probe fails, came out as a
  tight margin that may fly; reproduced by a test that failed before the fix); the test flight's
  row said "reached orbit −1 s after liftoff" for a rocket still flying, never lost, at the
  probe's 2 400 s limit (unchanged Vulcan and Angara-A5 remixes coasting on a 137 km perigee;
  Long March 2D to GTO), which the verdict counts as orbit and the row now says as a note;
  computing ratings in the review reset the typed payload (900 kg re-reviewed at 1 000 kg) and
  kept an SSO rating never computed (a saved Vega-C remix kept the published 2 300 kg); and the
  reached-orbit sentence claimed the perigee had just risen past 140 km and promised later burns
  that a stack with no restart cannot make.

### Computed payload ratings (D03, D04)

`src/design/ratings.ts` finds the heaviest payload a design delivers by flying it: point mass, calm
air, the guidance programme the design carries (a remix keeps its origin's), 6 to 9 probe flights a
rating. The rating orbits are the
vehicle's (or its origin's) published reference orbit, else 200 km at the site's lowest
inclination for LEO, and the fleet's `gto` preset. The ±25 % bound against the published
figure in `tests/design-ratings.test.ts` was fixed before the first run.

With W-L (`8669c5ce`, [CI run 48849168548](https://github.com/ROYIN001/Orbitlab/actions/runs/48849168548)),
all eight searches converged using the Build budget of up to 40 flights per call, with no
wall-clock limit on the search. On the ascent planned on the whole burn (§10, 2026-12-24) they
converge again and every rating but one rises; the same seven meet the bound. All the ratios use
the same published figure.

| Vehicle and rating | Published (kg) | Before W-L (kg, ratio) | W-L (kg, ratio) | 2026-12-24 (kg, ratio) | Result in all three |
| --- | ---: | ---: | ---: | ---: | --- |
| Soyuz-2.1a LEO (200 × 240 km × 51.6°, Baikonur) | 7 430 | 7 021, 0.945 | 7 988, 1.075 | 7 911, 1.065 (8 216, 1.106 since the plan flies its core, 2026-12-25) | met |
| Falcon 9 LEO | 22 800 | 20 031, 0.879 | 20 031, 0.879 | 24 862, 1.090 | met |
| Long March 2D LEO (200 km × 41°, Jiuquan) | 3 500 | 3 165, 0.904 | 3 121, 0.892 | 3 522, 1.006 | met |
| Vega-C LEO | 3 300 | 4 330, 1.312 | 4 371, 1.325 | 5 188, 1.572 (2026-12-25: 5 106, 1.547 with its coasts; 4 095, 1.241 with its manual's masses too) | **missed** (on the bound since 2026-12-25) |
| Ariane 64 LEO | 21 600 | 26 274, 1.216 | 26 274, 1.216 | 26 416, 1.223 | met |
| Electron LEO | 300 | 315, 1.050 | 311, 1.037 | 346, 1.153 | met |
| Falcon 9 GTO | 8 300 | 6 832, 0.823 | 6 756, 0.814 | 9 306, 1.121 | met |
| Ariane 64 GTO | 11 500 | 13 328, 1.159 | 13 328, 1.159 | 13 500, 1.174 | met |

- **Vega-C's miss was mostly its masses:** on its manual's stages and fairing the rating is 4 095 kg, 1.241 times the published one, which meets the bound; a finer search ends at 4 127 kg, 1.251, a hair over it (§10). The ascent flown before the plan lost it 800 kg, which had hidden
  part of the miss. A separate measurement before W-L for its published
  reference orbit (700 km × 98.2° from Kourou) gave 2 906 kg against 2 300 kg (1.26); it is 2 557 kg (1.112) now.
  The burns after insertion limited the rating in that check, so
  the 200 km convention does not explain the LEO miss on its own. What is left may come from AVUM+'s burns,
  counted as instantaneous (2.42 kN under a 4 t payload burns for minutes), and from the solid stages.
- **The method was changed after its first result.** The first method judged a payload delivered by
  the verdict and the probe alone. It gave Falcon 9 17 005 kg to GTO (2.05 × published) and
  Ariane 64 26 303 kg (2.29 ×), about what each lifts to LEO, because the probe stops at the
  parking orbit and the verdict's burn budget counts the last stage as full. The method now also
  requires the Δv left at the probe's stop to cover the planned burns. The ±25 % bound was not
  changed. Both results are in the test's comment.
- **A bug found in review:** a typed rating capped a computed one when the verdict filed the rating
  orbit under another class (an orbit at 95° or more is SSO to it): Vega-C to 700 km × 98.2° came
  out 2 297 kg, its own typed 2 300 kg. That fix left the eight pre-W-L ratings unchanged.
- GTO ratings count the burns after the insertion as instantaneous, so a low-thrust kick stage is
  rated generously, and the search assumes that a vehicle that delivers a payload delivers any
  lighter one.
- **A stretched stage costs far less than it did.** Falcon 9 with its second stage stretched to 110 % and
  130 % rates 22 524 and 21 776 kg to LEO, against 24 862 kg unchanged; before 2026-12-24 it was
  18 130 and 8 870 against 20 031. Most of that loss was the ascent's, then. What is left goes with the
  thrust: the first stage lifts a heavier stack on the same engines.

### Six-DOF for a vehicle of one's own (D03)

Before Phase 3, six-DOF built a custom vehicle's rigid-body data from the spec, but several things
were keyed by the catalogue's stage ids ([ROADMAP-PART2-3.md](ROADMAP-PART2-3.md), "S02: what keys
off a vehicle id"). Four were fixed (`src/physics/rigid/vehicle-data.ts`, `mass.ts`;
`tests/custom-vehicle-rigid.test.ts`, `tests/rigid-fleet.test.ts`), each with a test that failed
before the fix:

1. **Every engine's thrust reaches the chambers.** The chambers' thrust must add up to the thrust
   the point-mass model flies (1e-9 relative), on all 21 vehicles and three constructed ones (new
   ids: a 12-Merlin core with RD-191 and GEM 63 strap-ons, a four-RL10 second stage and a Zefiro 9
   third stage; a Falcon 9 with 5 engines on its first stage; a Soyuz with 2/2/3 engines). Before,
   the chambers carried 0.368, 0.200 and 0.500 of it; after, 1. The chambers sit on the bells the
   drawing draws (1e-12 m), with generic ±5° steering, an estimate.
2. **Aerodynamic tables follow the design, not the id.** A first stage stretched 6.5 m under the
   same id keeps C_Nα at every Mach (slender-body theory: lengths do not enter it), moves the
   centre of pressure up 6.5 m (1e-9 m) and adds d × 6.5 of side area; before, the centre of
   pressure moved 0 m. Widened to 4.2 m, its subsonic C_Nα is 2·A_base/S within 1e-12; before, it
   read 0.759 of that, (3.66/4.2)², the old table's.
3. **A solid stage with an id of its own burns as a grain.** A renamed Zefiro 9 gives exactly the
   catalogue Zefiro 9's mass components at 100, 50, 10 and 0 % fill (before, four liquid tanks),
   and the full grain's axial inertia is the thick-walled tube's within 1e-12. Its radii, 0.95 and
   0.3 of the stage's, are estimates.
4. **An upper stage with an id of its own gets three-axis thrusters:** Falcon 9's second-stage
   installation, 50 N pairs at 60 s of Isp with the lesser of 10 % of the dry mass and 30 kg of gas
   (estimates, not scaled to the stage). Roll authority equals the couple F·d within 1e-9; before,
   the renamed solid third stage had none.

What keys off an origin stays with it: a Soyuz-2.1a copy keeps its 65 % trim share (a 2.28° limit
at 30 kPa and Mach 1.2), the same hardware with no origin gets 35 % (1.25°, Soyuz-2.1b's), and only
a Falcon 9 copy's first stage flies home in six-DOF.

**Two defects found in review, fixed:**

- **Engine out.** Where a stage has more engines than drawn bells (the generic ring draws at most
  8) or bells that do not divide evenly (3 engines on the R-7's 4 chambers, 5 on the octaweb), an
  engine out zeroed whole bells: six-DOF thrust was 0.979, 0.972 and 0.75 of the point-mass
  model's on the three constructed vehicles. Each such chamber now records which engines it holds,
  and one engine out, or each engine shut down in turn, keeps the chambers' thrust equal to the
  flight's within 1e-9, on all 21 vehicles and the three constructed ones. No catalogue chamber
  gets a span.
- **Falcon 9's second stage on a vehicle with no origin** kept its catalogue id, so it was passed
  over by the new rule, and Falcon's thrusters are keyed by the vehicle's id: it flew with none, no
  roll and nothing to hold attitude in a coast. It now gets the generic set.

**The catalogue is unchanged:** the 21 fingerprints and the three whole-mission goldens match.
Beyond them, the review compared the base source with the branch for every catalogue stage and
strap-on: chamber geometry, thrusters, mass components at four fills, and the whole rigid vehicle
with its aerodynamic table in every burning configuration, with no failure, a random engine out,
and each engine shut down in turn. All deep-equal. A vehicle with new ids flies 180 s in six-DOF on
Falcon 9's guidance, through both strap-on separations, staging and second-stage ignition, without
loss.

**What is still wrong or missing**, which is why six-DOF stays experimental for a vehicle of one's
own:

- A single-engine first stage with an id of its own has no roll control. PSLV, H-IIA, Ariane 6 and
  Vega-C flown with the first stage renamed and no origin were not lost, but PSLV rolled at
  2.2°/s against the catalogue vehicle's 0.075°/s.
- Where bells share engines, the fault system names a bell by its first engine, so shutting that
  engine leaves the rest of a failed bell burning, and its "a quarter of the stage's engines" limit
  counts bells.
- A single-engine stage or strap-on with an id of its own gets 5° steering even when copied from a
  fixed-nozzle motor such as the GEM 63.
- R-7 blocks with more than one engine fly generic 5° steering on their four main chambers, and
  their verniers stay in the list with no thrust.
- The generic thrusters do not scale with the stage.
- The drawing still draws the nine-engine octaweb for a kept Falcon 9 first stage with another
  engine count, and at most 8 bells in a generic ring.

### Sizing a launcher (D05)

`src/design/sizing.ts` sizes serial liquid stages from a payload, an orbit, a site and, for each
stage, an engine, a structural ratio, a diameter and a thrust-to-weight. The design Δv is the
planner's ascent cost to that orbit plus its required margin (and any extra Δv asked for); it is
split optimally, and the stages' masses, engine counts and lengths follow.
`tests/design-sizing.test.ts`, bounds fixed first:

- **The design Δv is the planner's own:** for three requests (1 t to LEO from Kourou; 8 t to the
  station's plane from Baikonur, RD-191 then RL10C-1-1; 3 t to SSO from Vandenberg on three
  stages), the sized vehicle's ideal Δv is the design Δv within 1e-9 relative, the planner's
  ascent margin is exactly its required margin (1e-6 m/s), each stage's Δv is its optimal share
  (1e-9), every T/W at ignition meets its target, the validator is clean, and nothing fails.
  **Met.**
- **Sanity bounds** for 1 t to the 500 km preset from Kourou (Rutherford and Rutherford Vacuum,
  ε 0.08 and 0.09, 1.8 m), taken from launchers of that class (Firefly Alpha, 54 t for about
  1 030 kg; Electron, 13 t for 300 kg; Vega-C, 210 t for 3.3 t). They say "plausible", not "right":

| figure | bound | result |
| --- | --- | --- |
| design Δv | — | 9 049 m/s |
| split | — | 4 723 / 4 327 m/s |
| liftoff mass | 20–80 t | 31.6 t |
| payload fraction | 1–5 % | 3.17 % |
| engines | first stage ≤ 33 | 17 + 2 |
| T/W at ignition | 1.3–2.6; upper stage 0.7–2.6 | 1.317; 0.926 |
| height | 15–60 m | 22.25 m |

  All **met**. Whole engines overshoot the T/W target (0.926 against 0.7 on the upper stage). The
  lengths come from the propellant's volume plus the catalogue's median length beyond the tanks,
  a recorded value: 1.466 diameters when it was written, 1.4648 since F11 filled Falcon Heavy's
  core fuller, 1.4445 since the Soyuz-2 cores and strap-ons took their published loads (§3), 1.4434 since F21 and F22.

**Finding: the design Δv is not enough.** The plan expected a sized launcher to pass the readiness
review at its design Δv. It does not. Flown point mass, the 1 t launcher runs out of propellant
short of orbit; with +200 m/s it reaches
orbit (at T+424 s, 166 km up at its perigee). Half of the shortfall is the fairing:
"the narrowest that fits" gives the 1.8 m stage Vostok's 800 kg shroud, which the design Δv drops
at the first staging (as the planner counts it) but the flight carries to 115 km, well into the
second burn. In review, the extra Δv each launcher needs to reach orbit, in steps of 100 m/s, on
the review's mission:

| launcher | extra Δv to reach orbit |
| --- | --- |
| 1 t, Rutherford, fairing chosen by the sizing | +200 m/s (+500 before the ascent was planned on the whole burn, §10) |
| 1 t, Rutherford, no fairing | +100 m/s |
| 10 t, Merlin 1D and Merlin Vacuum, Cape, fairing chosen | +300 m/s (measured before that) |
| 10 t, Merlin 1D and Merlin Vacuum, Cape, no fairing | +200 m/s (before that) |
| 5 t, RD-180 and RL10C-1, Baikonur, the station's orbit | before that, not reached up to +1 000 m/s (lost in flight up to +700, then out of propellant) |

Nothing was tuned: `extraDvMps` lets the user ask for more, and the
page says why. Charging the fairing to the second stage, or choosing fairings otherwise, is a
design decision left to the owner. With +500 m/s the 1 t launcher's computed ratings are 1 171 kg
to LEO and 275 kg to GTO (18 flights), and the review then says ready, with one
warning.

### The screens (Watch, Explore, Engineer)

The screens format the cores' output; none re-derives physics. What they show was checked in tests
where it is logic, and in Chromium (Playwright, software rendering) where it is layout.

- **Watch** (`tests/design-exploded.test.ts`, `design-stack-drawing`, `design-part-card`,
  `design-stage-table`, `design-build-tour`): every stage, strap-on group and fairing of the 21
  vehicles is found as the one part that emits it, and five vehicles also against part lists
  written by hand. Every drawn part keeps the spec's length and diameter exactly and stands where
  the flight's own stack layout puts it; taken apart, no two parts overlap. At a phone's
  343 × 440 px and at 700 × 600 px, labels stay inside the drawing, clear of it and of each other.
  A card's numbers are the flown spec's (ε plus the propellant fraction is 1 within 1e-15). The
  stage table is the budget core's phases, adding up to the total within 1e-9. The tour's figures
  mean what each step says: Falcon 9's Δv with nothing dropped (an estimate) 8 533 m/s against
  11 100 staged; Soyuz-2.1a's liftoff T/W 1.42 against the core alone's 0.27 (an estimate); Atlas
  V's Centaur lights at a T/W of 0.29, its liftoff 1.96; Ariane 64's fairing 2 900 kg, 20 m, off at
  T+200 s as published. **Finding:** the first run failed on −0 in the geometry; the code now emits
  +0, no bound changed.
- **Explore** (`tests/design-explore-model.test.ts`, `design-handoff`, `design-explore-drafts`,
  `design-stage-names`): an unchanged remix equals the catalogue vehicle, with the same stage table,
  for all 21; designs survive a round trip (to JSON, through the design store and as a file) field
  for field; the engines offered never include a lumped or cluster entry other than the one
  installed, another propellant, or a vacuum engine on the first stage. "Fly it" hands a mission
  document that the Launch panel's own parser takes, point mass unless six-DOF is ticked, and a
  stretched Falcon 9 remix so handed climbs more than 3 km in 60 s (bound fixed first).
- **Engineer** (`tests/design-review-model.test.ts`, `design-staging-model`, `design-sizing-model`):
  the checklist passes exactly when the review allows the flight, and every sentence can be said in
  the three languages; the staging curve is the optimiser's own score and peaks within one sample
  of the optimum; for three requests the sized launcher opens in the parts builder and is rebuilt
  field for field.
- **Number entry in three languages** (`tests/design-number-entry.test.ts`, 9 tests, cases fixed
  before the first run). **Found in review:** every Build number box was a browser number field,
  and under a Russian locale "0,08" became 008 with nothing on screen to show it: a structural
  ratio of 8, or a payload a hundred times too heavy. The boxes now read a comma or a point as the
  decimal mark and spaces as thousands. In English, Russian and Thai "0,08" and "0.08" read 0.08;
  "11,400" is 11 400 in English and Thai and 11.4 in Russian; "", "abc", "0x10", "1,2,3",
  "1.234,5", "12kg" and "Infinity" read as no number; every value written back reads back exactly.
  **Met.** In Chromium with a Russian locale, "0,1" was taken as 0.1 and "12kg" marked invalid.
- **Chromium,** not part of the suite: each level was walked in English, Russian and Thai at
  widths of 1440, 1280, 375 and 360 px. The last pass, 96 views, had no sideways scroll of
  the page and no page errors. The walks found and fixed, among others: clicks on parts swallowed
  by the launch camera's pointer capture (which had also broken the Orbit playground's drag and its
  porkchop plot), a tour's figures covered by its own buttons, and the phone layouts of the
  drawing, the sizing and staging tables and the tunnel's labels.

## 9. The satellite builder and instructor mode (D06, D07, T01–T03)

Phase 4 ([ROADMAP-PART2-3.md](ROADMAP-PART2-3.md), D06, D07, T01–T03) adds a satellite builder to
the Build section and an instructor's mode to the lessons. Unlike the rocket builder, the satellite
needs physics of its own: the eclipse, the power, the attitude, the radio link, the camera and the
propellant budget are cores of their own (`src/orbit/eclipse.ts`, `power.ts`, `attitude.ts`,
`link.ts`, `imaging.ts`, `disposal.ts`; the drag area in `src/design/satellite-area.ts`), each held
to published worked examples. The satellite model (`src/design/satellite-model.ts`) only calls them.
D07 (`src/orbit/coverage.ts`, `lifetime-altitude.ts`, `src/design/requirement-*.ts`) is held to
D06 and O04, and the instructor's re-check (T02, `src/lessons/recheck.ts`) to the same flight on
another JavaScript engine.

The roadmap named *Space Mission Engineering: The New SMAD* for D06's checks. It is not free, so by
the owner's default (2026-09-29) open sources stand in: B.T.C. Zandbergen's TU Delft course reader,
*Spacecraft bus design and sizing* (2020, [PDF](https://repository.tudelft.nl/file/File_124a068a-158f-4b40-a44f-9ba407a14845)),
which reproduces SMAD's tables, and two NASA manuscripts on NTRS that appear to be chapters of the
New SMAD itself: S.R. Starin and J. Eterno's "Attitude Determination and Control Systems", §19.1
([NTRS 20110007070](https://ntrs.nasa.gov/api/citations/20110007070/downloads/20110007070.pdf)), and
S.M. Hull's "End of Mission Considerations", chapter 30
([NTRS 20130000278](https://ntrs.nasa.gov/api/citations/20130000278/downloads/20130000278.pdf)). Every
other source is linked where it is used.

The bounds were fixed before each comparison unless the text says otherwise. Most cores went in as
one commit with their tests, so git cannot show that a bound came before its first run; the
reviewers said so each time. Where a bound or a test's premise was written after a result, it says
so here and in the test.

### What did not change

- **The satellites the launches fly.** Before any satellite code was written, `SATELLITES`
  (`src/data/satellites.ts`, 11 entries) was written to `tests/fixtures/satellites-pre-d06.json` at
  c5e2437 with its keys sorted. `tests/d06-satellites-identity.test.ts` reads it as text and
  compares, as the D01 test does, so `vitest -u` cannot rewrite it. A second test rejects anything
  JSON would hide, and a third holds the key order by a SHA-256 of the unsorted JSON (3 295
  characters). Until then no test pinned `SATELLITES` directly: the D01 fingerprints fly only the
  CubeSat dispenser, and a change to a satellite's size showed only in the six-DOF heavy suite.
- **The built-in flights.** The D01 identity test, its 27 point-mass fingerprints and the
  satellites' fixture passed untouched at every stage of Phase 4, and the 21 six-DOF fingerprints
  (`npm run test:heavy`) on the tracks that changed the flight's code for a satellite or the live
  stepping (C2, E1). No fingerprint or golden was re-recorded. When events came to carry the
  flight's state (below, "Grading the orbit at the flight's end"), nothing moved: both kinds of
  fingerprint hash an event's key and time only (`tests/flex-golden-harness.ts`), and a saved
  reference flight drops the state. The six-DOF fingerprints were run again for this section at
  120a4f0, after that change: the 21 fingerprints and the test that every catalogue vehicle has one,
  22 of 22, passed in 343.6 s, and again in review in 306.5 s.
- **A copied satellite flies as the original** (`tests/d06-custom-satellite.test.ts`,
  `tests/heavy/custom-satellite-sixdof.test.ts`). A mission may carry its satellite inline
  (`MissionConfig.satelliteSpec`, the owner's option B), as S02's missions carry a rocket. A deep
  copy of the communications satellite under a new id, on Falcon 9 from the Cape to GEO for a day
  (its three apogee burns on its own 490 N engine included), and of the crewed Soyuz MS, on
  Soyuz-2.1a from Baikonur to docking, fly the same frames, events, telemetry, plan and elements as
  the originals, point mass and six-DOF, and through the flight worker's structured clone. The
  criterion, exact equality, was fixed before the first run. The one thing set apart is the events'
  `satId`, the designer's label, which the code showed and a probe confirmed before the test was
  written. **Met.** A copy given 980 N shows 980 N in its telemetry against the original's 490 N,
  so the spec's own figures fly. The heavy pair took 1 292 s and, in review, 1 379 s, on a shared
  machine.

### Eclipses and the β angle (D06)

`src/orbit/eclipse.ts` takes the Sun from `sunDirectionEci` and the shadow as `inSunlight`'s
cylinder of radius `R_EARTH`, the pair held to Skyfield's shadow edges of the ISS (§6). The closed
form uses the same cylinder. `tests/eclipse.test.ts`:

| check | reference | bound, fixed first | result |
| --- | --- | --- | --- |
| V-E1: period and maximum eclipse at β = 0, all 41 rows of the table | SMAD's "Earth Satellite Parameters", TU Delft reader App. H, p. 274 | ±0.01 min | met: worst 0.0049 min (the period at 250 km), 0.0046 min (the eclipse at 1 000 km) |
| V-E2: eclipse fraction at 408 km, β 0–65° | S.L. Rickman, "Introduction to On-Orbit Thermal Environments", TFAWS 2023, slide 118 ([PDF](https://tfaws.nasa.gov/wp-content/uploads/16.On-Orbit-Thermal-Environments-TFAWS-2023_SRickman.pdf)), read off the chart by pixel (1 px = 0.0019) | ±0.005 | met: worst 0.0010, at 30° |
| V-E2: the β where the eclipse ends at 408 km | the same curve, 70.1° | ±0.3° | met: 70.03° |
| β against Rickman's closed form (slide 96), the node held and drifting under J2 | identity | 1e-12 rad | met |
| V-E3: `inSunlight` sampled against the closed form, 16 low orbits at 408 and 700 km | the closed form at the β in the middle of the revolution | 2 s a revolution | met: worst 0.47 s |
| GEO at the 2027 March equinox (USNO, 20 March 20:25 UTC) | SMAD's 69.41 min lengthened by the Sun's own motion, ÷ (1 − ṡ/n) | 2 s | met; the real eclipse is about 10 s longer than SMAD's |
| the worst eclipse at the ISS's orbit over 70 days, J2 on | the closed form at β = 0 | 5 s, at \|β\| ≤ 3° | met: 0.18 s short, at β −0.013° |
| the worst eclipse at GEO near the equinox | as the GEO row | 2 s, at \|β\| ≤ 0.3° | met: 69.569 min, at β 0.15° |
| GEO around the June solstice | no eclipse | exact | met |

- **Changed after the first run.** The first run also held the propagator's own shadow test
  (`inShadow`, with its own Sun) to at most four samples of disagreement a revolution, and to the
  closed form at `sunDirectionEci`'s β. Both assumed, as the plan did, that the two Suns differ by
  arc-minutes. The run found up to 22 samples and 12.8 s. They were replaced by two checks the
  first run's numbers already met: fed the same Sun, `inShadow` and `inSunlight` agree on every
  sample; with its own Sun, `inShadow` is within 2 s of the closed form at that Sun's β (worst
  1.1 s). The J2 β row first missed 1e-12 by 8.5e-12 rad because the test drifted its node over a
  differently rounded time; the reference was corrected, the bound kept.
- **Finding: the propagator's Sun is 0.45° from the orbit tools' Sun** (0.4543° on 2026-09-26,
  0.626° by 2036; a test explains it to 0.01°). `sunPosition` uses the J2000 equinox: 0.37° is the
  precession of the equinox since 2000, and the rest its series holding the perihelion at its
  J2000 longitude. The propagator's sunlight-pressure shadow edges therefore move by up to 11 s in
  low orbit. Recorded then; closed by W-O (2026-12): the propagator and the tools read one Sun, the
  astro base's.
- **A bug found in review, fixed.** `worstEclipse` joined the tail of one eclipse to the head of
  the next when a revolution began in the shadow. At GEO, where the revolution is locked to the
  day, it gave 3 951.7 s where the eclipse is 4 175 s: 5 % short, the unsafe side for sizing a
  battery (up to 4 s in low orbit). A revolution now begins on the day side. The test, eleven GEO
  phases within 2 s, was written before the fix ran; the old code fails it by 168 s.
- **Source defect:** slide 96 writes β = φ − π/2, then uses sin⁻¹(ô·ŝ), which is π/2 − φ. Its
  final formula is right.
- `cyclesPerYear` assumes an eclipse every revolution, an upper bound: GEO has about 90 eclipses a
  year, and a dawn–dusk orbit has months without one. The builder shows it as "at most".

### Power (D06)

`src/orbit/power.ts`. The solar flux is 1 361 W/m², the nominal total solar irradiance of IAU 2015
Resolution B3 ([Prša et al. 2016](https://arxiv.org/abs/1510.07674), p. 3) and the
[NASA Earth fact sheet](https://nssdc.gsfc.nasa.gov/planetary/factsheet/earthfact.html)'s, scaled by
1/r² from `sunPosition`. The defaults are SMAD's, as MIT OCW 16.851's Problem Set 4 tabulates them
(Table 1, [PDF](https://ocw.mit.edu/courses/16-851-satellite-engineering-fall-2003/81f80cdc5f01208a496a412a52b00a71_ps4_cg_solution.pdf)).
`tests/power.test.ts`, every bound met on the first run:

| check | reference | bound, fixed first | result |
| --- | --- | --- | --- |
| V-P1: array power | TU Delft p. 120: 734.5 W, 4 003.1 Wh an orbit | ±0.1 W, ±0.1 Wh | met: 734.518 W, 4 003.125 Wh |
| V-P2: array power | TU Delft p. 134, problem 5: 408 W | ±0.5 W | met: 408.47 W |
| V-P3: array area, tracking, body-mounted, spinning | TU Delft p. 133: 10, 10.9 and 34.26 m² | ±0.01 m² | met: 10.000, 10.904, 34.257 m² |
| V-P4: array power | Valispace, *EPS sizing tutorial* ([PDF](https://www.valispace.com/wp-content/uploads/2018/12/EPS-sizing-tutorial-1.pdf)), a commercial, secondary source: 1 218.2 W | ±0.1 W | met: 1 218.182 W |
| its area chain: P_BOL, P_EOL, the area | 347.758 and 332.053 W/m², 3.669 m² | ±0.01 W/m², ±0.001 m² | met, with inputs inferred (below) |
| the flux at USNO's 2027 perihelion and aphelion ([USNO](https://aa.usno.navy.mil/api/seasons?year=2027)) | 1 361 × (AU/r)², r 147.095 and 152.100 million km | 0.2 % | met: worst 0.006 % |
| the dates of the year's extremes | USNO | ±3 days | met: within 0.9 day |
| charge cycles at a 90-minute orbit | NASA/TM—2007-215044 ([PDF](https://ntrs.nasa.gov/api/citations/20080006656/downloads/20080006656.pdf)): "more than 5,000 cycles per year", a 55 + 35 min profile | exact | 5 844 |
| flown batteries' cycle limits (Britton & Miller, NASA Glenn 2000, as TU Delft Table 42) | Landsat-7 and Terra fewer than 30 000 in 5 years; Aqua fewer than 35 000 in 6; HST fewer than 32 000 in 5 | bound | 26 595; 31 914; 29 220 |
| `P_SUN` × c, the propagator's sunlight pressure | 1 367 W/m², 0.44 % above 1 361 | ±1.5 W/m² | met; recorded, not changed |

**Source defects, recorded:** Valispace's text gives the eclipse load as 810 W, but every number it
works uses 688.5 W; it divides by a battery "efficiency" of 1.045, above 1, which
`batteryCapacity` refuses (at 90 % the battery would be 596.5 Wh, not its 513.8 Wh); and it prints
the inherent degradation as 0.9548 and the Sun angle as "1.0 h", where its own numbers imply 0.77
and 23.5°, which the test uses and labels inferred. MIT's battery code turns the eclipse into
minutes and calls the result watt-hours: it is watt-minutes, 60 times too large. TU Delft p. 133
rounds 1/cos 23.5° to 1.09. The two solar constants, 1 361 here and the propagator's 1 367, were a
question for the owner, who chose 1 361 everywhere (D-41); W-O did it.

### The solar array of a real satellite (S20 Phase 5)

The rule is [PHYSICS.md §9.4](PHYSICS.md)'s; the brief, its bounds and the order of the work are in
[S20-P5-satellite.md](development/plan/S20-P5-satellite.md). Until 2026-12-29 the designer took
SMAD's 0.77, 0.5 % a year and the full Sun, and gave 16 to 57 % more power than six of seven real
arrays make.

**Held to its sources** (`tests/satellite-array.test.ts`, 40 tests by an author who did not write
the rule, bounds written first): the parts of the loss, the cells' data sheets, the fluence, each
mount against a sampled revolution, the day of the year that asks the most, and the energy that a
face looking straight up leaves to the battery. That battery is held to a year walked a quarter of a
degree at a time as well (`tests/d06-satellite-model.test.ts`, 1e-4). All met.

**The open set** was seen while the rule was made, so it is no validation. One grade a satellite,
six satellites (GOES-R, Galileo, Sentinel-2, SMAP, Sentinel-3, Pleiades): mean −4.7 %, root mean
square 9.3 %, the largest −18.9 % (`scripts/satellite-array-exam.ts --open`; the brief's own program
gives −4.6, 9.3 and −18.8 %). The examination's readers read these satellites too. Their table could
not be graded: the files they were given print no launch or orbit for Sentinel-3 and Pleiades. They
read Sentinel-2's cells at the default 28 % where its paper prints 27.5 %, which would make the mean
−4.3 % and the root mean square 9.5 %.

**The first examination: outside class C.** 26 satellites were collected by a reader who did not
know the rule. The rule was frozen in code first (`8ba5850b`), two readers then read the published
figures alone, a third settled the 6 of 888 cells that differed, and the grader ran once on the
committed tables ([verdict.md](../tests/fixtures/satellites/array-exam/verdict.md) has every row).
Class C asked for a mean within ±10 %, four fifths of the satellites within ±20 % and none beyond
±35 %, a root mean square of at most 20 %, and published packings of 0.67 to 0.81 on average.

| satellites counted | n | mean error | within ±20 % | largest | root mean square | the rule before it |
| --- | --- | --- | --- | --- | --- | --- |
| all | 19 | +23.6 % | 11 | +136.5 % | 54.3 % | +84.4 %, 112.7 % |
| read as triple-junction | 10 | +48.4 % | 4 | +136.5 % | 71.7 % | +116.2 %, 140.9 % |
| of these, the cells' type published | 3 | −6.3 % | 3 | −17.1 % | 10.2 % | +28.5 %, 33.2 % |

Five of the 26 were left out for a reason written before the file was opened, one satellite had been
seen, and one is a second array of a satellite already counted. The published packings came to 0.849
on average, which failed too; the batteries could not be examined. Nothing in the rule was changed
for this result, and `tests/satellite-array-exam-result.test.ts` grades the settled table again on
every run, so a later change of the rule shows against it.

- **The nine satellites with older cells were graded kindly.** Silicon and gallium arsenide lose more
  than triple-junction cells, so the brief had fixed yearly losses and a temperature figure for them
  beforehand. The designer has neither: with its own rule on every row the nineteen give +30.3 % and
  a root mean square of 56.0 %, nine of them within ±20 %.
- **Seen after the grade, on three satellites, so it is evidence of nothing:** seven of the ten had no
  published cell type and were read as triple-junction from their launch year, and the four errors
  above +80 % are among them. The three whose type is published had the default 28 % for their
  efficiency. A published type is no promise either: GIOVE-A, published as silicon, came out 47.3 %
  too low. Worked out again on 2026-12-31: those guessed cells hold two thirds of all the squared error
  of this set and the next one together. Both official results stay as they are, since the cleaned
  figures were made after the answers were seen.

**The second examination, 2026-12-30: outside class C again, by the spread and no longer by the
mean.** The first had left a narrower question open, how far off the array is when the cells are
known, so section 4.6 of the brief fixed one more set, the same rule and the same bounds, before
anything was collected, and said that there would be no third. Forty-two satellites collected as
printing the array's area, its labelled power and the kind of its cells (thirteen did not, by the
sheet), closed under a digest committed before anyone read them; two readers, a third seat for the 23
of 1 456 cells that differed, the tables committed (`45880cb3`), one run of the grader
([verdict.md](../tests/fixtures/satellites/array-exam-2/verdict.md)).

| satellites counted | n | mean error | within ±20 % | largest | root mean square | the rule before it |
| --- | --- | --- | --- | --- | --- | --- |
| all, the cells published | 26 | −1.7 % | 14 | +94.9 % | 28.8 % | +53.5 %, 70.4 % |
| triple-junction cells | 10 | −2.3 % | 6 | +34.1 % | 19.2 % | +42.5 %, 48.0 % |

- **What passed and what did not.** For triple-junction cells the mean (±10 %), the largest error
  (±35 %) and the root mean square (20 %) are inside their bounds, and the count is not: eight of the
  ten had to come within ±20 % and six did. A bound is a bound, so the class is not claimed, for
  these cells or for all. Only two satellites print a packing and none a battery that can be graded,
  so those two bounds were not tested.
- **Who was left out:** thirteen for reasons in the sheet (no labelled power, no area, no mount of
  the list, cells known only by their age), and KOMPSAT-6, whose source says it had not been launched:
  the admission asks for a launched satellite. That was the one ruling the rule's author made, before
  the grade. GOCE and TerraSAR-X had been seen and are printed, not counted (+4.1 % and −10.7 %).
- **No single reading decides it.** Of the doubts the readers left open, 25 were listed before the
  grader was run, and the grade was made with each of them read the other way, one at a time
  ([other-readings.md](../tests/fixtures/satellites/array-exam-2/other-readings.md)): every one is
  outside class C, with a mean between −5.4 and +1.6 % for all the cells and between −6.6 and +0.2 %
  for the triple-junction ones. The largest error, Jason-1's, is a doubt of this kind: +94.9 %
  against the 450 W its encyclopedia page labels, −2.6 % against the 900 W of its press kit. Worked
  out in review, after the grade, so it binds nothing: any two of SAOCOM-1A's, KOMPSAT-5's and
  ASTRO-H's read the other way would bring the triple-junction ones to eight of ten, and class C for
  those cells only.
- **The sixteen with older cells were graded kindly here too,** fifteen on silicon and one on
  dual-junction cells: the brief's own yearly losses and temperature figure stood for them, and the
  designer has neither. With its own rule on every row the 26 give +9.0 %, a root mean square of 34.9 %,
  fourteen within ±20 % and the largest +131.6 %; the sixteen alone +16.1 % and 41.8 %. The page says
  that it gives silicon cells too much.
- **What it says for the designer:** with triple-junction cells, the kind the page assumes, the array is
  right on average and may be a third off for one satellite; among all 26 five were beyond 35 %, the
  largest +94.9 %. The page gives both results beside the array, and says that both missed the mark set
  beforehand.
- **Changed after this grade:** when the page says that a mount does not suit an orbit. It now looks
  at every day of the year, not only at the day the array is sized on (the review's finding, held
  back until the rule had been graded). No area and no power moved.


**The seven satellites a design starts from** (`src/data/flown-satellites.ts`,
`tests/flown-satellites.test.ts`), each figure published, worked out from published ones, or marked
an estimate; where the published figures give no load that the array carries, the load is the
estimate, never the array. On the design date 2026-10-01 at ECSS moderate:

| satellite | array, its hardest day | battery drawn to | Δv margin | link margin |
| --- | --- | --- | --- | --- |
| NAPA-2 | +9.1 %, 2027-05-25 | 8.6 % | no engine | 22.0 dB |
| THEOS-2 | +1.7 %, 2027-06-27 | 13.2 % | −35.6 m/s | 22.6 dB |
| Thaicom 8 | +1.2 %, 2027-06-23 | 67.9 % | +574.2 m/s | 3.1 dB |
| Sentinel-2 | +1.8 %, 2027-06-27 | 17.2 % | +52.5 m/s | 10.2 dB |
| GOES-16 | +5.3 %, 2027-06-23 | 39.3 % | +161.4 m/s | 14.7 dB |
| Galileo | +24.2 %, 2027-09-07 | 36.3 % | +192.0 m/s | 27.2 dB |
| SMAP | −3.3 %, 2027-06-23 | 16.9 % | −12.6 m/s | 10.1 dB |

- **One of every kind closes (D-47),** whatever month of the year it starts in: Earth observation by
  Sentinel-2, science by NAPA-2, and the others by the one satellite of their kind. NAPA-2 and
  Sentinel-2 close on loads chosen to fit their arrays: NAPA-2 on 4.5 W where its builder's paper has
  7.8 W, Sentinel-2 on 0.93 kW where ESA's SP-1322/2 prints 1.4 kW at work, and so does Thaicom 8, on
  5.1 kW of which the payload has 4.1 kW, where its maker prints about 5 kW for the payload; the text
  beside each says so. THEOS-2 and SMAP
  are short of the Δv of a controlled re-entry, which their sources do not say is planned, and SMAP
  of 3 % of its array; the text beside each says so.
- **The reasons beside the estimates were written after the numbers, and no number moved**
  (`tests/satellite-kept-figures.test.ts`). Each of the 189 was held against the history of the file:
  41 are figures of an earlier design of this site, most of them of its teaching designs, and say that
  they are kept from it or the same as in it; what another satellite has stands beside them for
  comparison, and is not where they came from.
- **A check compares what it prints.** The checks on the link's margin, the battery's depth, the array,
  the Δv, the wheel and the camera's aperture read both figures with the decimals the page shows, halves
  rounded as the page rounds them. Before, a design opened from the requirements page, whose transmitter is sized to a margin
  of 3 dB, could come back 1.4e-14 dB under it and be warned of, and one brought a kilometre lower was
  told in red that its array gives 1,829 W where the loads need 1,829 W, or that its lens cannot reach the
  9.99 m of its pixels because it blurs what is finer than 9.99 m. What is really short stays so, word for
  word: SMAP's array, 1,541 W of 1,593 W, the Δv of SMAP and THEOS-2, and THEOS-2's lens, 0.83 m of 0.50 m. The design lessons
  still hold the unrounded figure to their bounds, and show as many decimals as tell the two apart: read
  as printed, a power margin of 9.96 % would pass a floor of 10 % that it has failed until now
  (`tests/design-lessons.test.ts`), and a record handed in with it would no longer agree with its re-check.
- **NAPA-2's mass:** the template has the 7.6 kg of its builder's paper; GCAT's catalogue has 10 kg,
  which the case study and the earlier template keep. With the Sun as measured, 7.6 kg comes down
  16 % before the date it did and 10 kg 18 % after (±25 % allowed, both met).
- **Its power against its builder's paper:** 25 W at the peak gives 6.85 W round the orbit at its
  node of 2021-07-25, 14 % under the paper's 8.0 W (bound ±20 %). **Met.** It assumes the cells look
  straight up, which the paper does not say.
- **Fuel against a published figure (B8),** asked of every template whose sources print a Δv or a
  burn in the mass it flew with, the burn within ±5 %:

  | satellite | published | by the template's engine | result |
  | --- | --- | --- | --- |
  | GOES-16 | 1 426 kg burnt to the ring; 1 005 m/s from the orbits before and after | 1 407 kg at 324 s | met, −1.3 %. The data book's own plan, 1 169 m/s from another transfer orbit, would take 1 598 kg (+12 %) |
  | SMAP | 112.6 m/s | not compared: it is of a design of 1 160 kg in 2012, not of the 944 kg flown | not tested |
  | the other five | no total and no burn | | not tested |

  GSAT-10 stood in Thaicom 8's place until 2026-12-31, when the owner chose Thaicom 8. It had **missed
  this bound as written**: 362 kg is printed for its first burn, where the thrust and the time printed
  beside it give 983 kg and the orbits before and after it 928 kg. That was set aside as a misprint,
  since 362 kg would need an engine of 855 s.
- **Thaicom 8 is the least published of the seven.** Of it are published its life, its mass at
  lift-off, about 5 kW for the payload, two wings of four panels and the kind of their cells, the
  orbit it was left in, and a signal it sends. The rest is estimated by a rule written before the
  design was on the bench ([brief §5.1](development/plan/S20-P5-satellite.md)): first from its sister
  satellites on the same bus, then from the maker's figures for the bus or the part, and last from this
  site's own earlier designs of a satellite of this kind (the wheels, the magnetic dipole, the centre of
  pressure, the regulator).
  - **The packing of its cells, 0.89,** was not in that rule's table. It had stood at the array rule's
    default, 0.74, and the payload then came out at 3.2 kW. It is counted on the drawing of the
    satellite in its maker's sheet, by two seats apart and by a third who checked them: 24 rows of about
    52 cells on a panel, less about 25, are 3.25 m² of the panel's 3.64 m² if each is the smaller cell of
    Spectrolab's sheet, 26.62 cm². The range is 0.87 to 0.92. The count uses no power figure, but it was
    made after the shortfall had been seen, so it is no blind estimate. It is this satellite's own:
    Galaxy XII and 14, Horizons-2 and Telkom 2, with fewer panels a wing, fit less.
  - **Power.** The launch kits of seven sisters with four panels a wing print 6.0 to 7.0 kW at the end
    of life. Four more print 4.0 to 5.1 kW and were not used: Optus D2's 4.0 kW is the power of its
    transmitters' tubes on its maker's sheet, and the others look like a payload's or a battery's
    figure. This calculation gives 6.07 kW at the array on the hardest day, from 1 % more to 13 % less,
    and 5.16 kW at the loads, 14 to 26 % less; the kits do not say which of the two they print, nor for
    which season. Square to the Sun after 15 years it is 6.84 kW, 5 % over the seven's mean of 6.50 kW,
    where the default packing gave 12 % under it. Galaxy XII, whose drawing gave the panels' size and
    whose cells its maker calls only multi-junction, is printed with 2.64 kW on four of them, 660 W each,
    where this calculation gives 855 W square to the Sun and 759 W on the hardest day, 30 and 15 % more.
    The seven sisters above print 750 to 875 W each.
  - **The payload's 4.1 kW** is the rule's round figure and no measure of precision: the most is 4.16 kW,
    and on the published 5 kW the array is 14 % short and would need 33.8 m². With the 27.6 % of the cell
    maker's larger cells it would be 4.0 kW; 3.6 kW with the mean of the four sisters' bus loads,
    1.56 kW; 3.8 kW with peak-power tracking; 4.0 to 4.3 kW over the packing's range; and 3.5 to 4.4 kW
    over the panels' range of 25.6 to 31 m². Its maker offers the bus for payloads of up to 5.55 kW after
    15 years.
  - **Fuel.** The Δv margin counts all of it at 326 s. If all that is left once it is in the ring is
    burnt in hydrazine thrusters of 223 s (NASA TM-113111, Table III), for the 15 years in place, the
    last raise and the margin itself, the margin is about 170 m/s.
  - **Link.** The EIRP of 55 dBW is a judgement, good to about 3 dB: one sister's map gives 55.9 dBW and
    another's 52.5 (its tubes of 140 W brought to 120 W), if the outline that Thaicom draws is the same kind of line. The margin of 3.1 dB is
    0.1 dB above the line at which the page warns. That is with no loss counted for the receiver
    itself, at the 10° elevation at which the page reads every link; at Bangkok, which sees the
    satellite 59.9° up, it is 4.0 dB. The real link may be under the line or well over it.

### Attitude (D06)

`src/orbit/attitude.ts`, held to Starin and Eterno's Tables 19-4 (PDF pp. 9–10), 19-11 (p. 20) and
19-12 (p. 21) and the thruster example on p. 19, with the chapter's printed inputs.
`tests/satellite-attitude.test.ts`, bound ±½ unit in the last printed digit, written in the test's
header before the first run; every comparison passed on it:

| quantity | published | model |
| --- | --- | --- |
| period and circular speed at 7 078 km and 27 378 km | 5 926 s, 45 083 s; 7 504, 3 816 m/s | 5 926.2 s, 45 083.1 s; 7 504.4, 3 815.6 m/s |
| gravity gradient, FireSat (I_z 90, I_y 60 kg·m²) at 1° and 30°; SCS at 10° | 1.8e-6, 4.4e-5; 5.0e-7 N·m | 1.7654e-6, 4.3808e-5; 4.9825e-7 N·m |
| SCS solar and aerodynamic torques | 1.2e-5; 2.2e-11 N·m | 1.1628e-5; 2.1843e-11 N·m |
| the field over the poles at 7 078 km; the magnetic torque at 1 A·m²; SCS's at λ = 1.2 | 4.4e-5 T; 4.4e-5 N·m; 4.6e-7 N·m | 4.3994e-5; 4.3994e-5; 4.5611e-7 |
| slew torque, 30° in 600 s at 90 kg·m² | 5.2e-4 N·m | 5.2360e-4 N·m |
| wheel momentum: FireSat, SCS, all four torques aligned | 0.046, 0.1, ≈0.1 N·m·s | 0.046093, 0.095635, 0.10476 |
| bias momentum at 1° | 3.8 N·m·s | 3.8345 |
| slew thruster force (α as printed); momentum dump; the p. 19 example | 0.72, 2.0, 50 N | 0.72000, 2.0000, 50.000 |

**Source defects, recorded, not tuned away.** Each equation is held to the corrected figure, and
the test shows that the printed one does not follow from its own inputs:

| | row | printed | the equation gives | the slip |
| --- | --- | --- | --- | --- |
| D1 | FireSat's aerodynamic torque | 1.7e-5 N·m | 3.3786e-6 | the 0.2 m arm left out |
| D2 | FireSat's solar torque | 3.3e-6 N·m | 6.5661e-6 | an extra factor of 0.5 |
| D3 | bias momentum at 0.1° | 37.7 N·m·s | 38.345 at 0.0017 rad; 37.349 at 0.1° exactly | neither gives the printed figure |
| D4 | SCS thruster force against the disturbance | 6e-6 N | 2.4e-5 N | T·L where T/L is meant |
| D5 | the margin of a 0.4 N·m·s wheel | "above 9" | 8.678 | arithmetic |

D4 and D5 were found here; the plan's references had listed the first three. Smaller slips change
no result ("2.5 m × 2.0 m = 3 m²", worked as 5 m²; B and T_D printed in the wrong units).

- **A bug found in review, fixed.** The solar and aerodynamic torques were multiplied by the arm as
  given, and the chapter writes the arm as the offset cp − cm, so a negative offset gave a negative
  torque (−3.4e-6 N·m for FireSat's drag), which a sum of worst cases would cancel. Both now take
  its magnitude; the new test fails on the old code.
- **A cross-check, not a bound:** IGRF-14's 2025.0 dipole terms
  ([NOAA](https://www.ngdc.noaa.gov/IAGA/vmod/coeffs/igrf14coeffs.txt)) give 7.6897e15 T·m³; the
  chapter's 7.8e15 is 1.43 % higher. No geomagnetic model is in the code.
- **No published worked number:** the pointing loss 12(e/θ₃dB)² (MIT OCW 16.851 lecture 21,
  slide 23, [PDF](https://ocw.mit.edu/courses/16-851-satellite-engineering-fall-2003/818606568cbb5f2e4116783f6eb0573e_l21satelitecomm2_done.pdf))
  is held only to analytic checks: exactly 3 dB at half the beamwidth, and 0.34 % under a Gaussian
  lobe (bound 0.35 %). The wheel rule T·P·0.707/4 is π/(2√2), 11 %, above the momentum a sine
  builds in a quarter orbit, a margin in its favour.
- The torques are worst-case magnitudes and sizing estimates, labelled as such: the gravity
  gradient at a 45° tilt, the field at the pole (the strongest, so the smallest torquer).

### The radio link (D06)

`src/orbit/link.ts`, built on O04's free-space loss and Boltzmann's constant; losses are positive
decibels, subtracted. `tests/link.test.ts`:

| check | reference | bound, fixed first | result |
| --- | --- | --- | --- |
| V-L1: MarCO's X-band downlink, four columns (low-, medium- and high-gain antennas to a 34 m dish, the high-gain to 70 m), every line from EIRP to the margin over threshold | Kobayashi, Shihabi and Taylor, *Mars Cube One Telecommunications Subsystem Design*, JPL DESCANSO 18 (2021), Table 5-4 ([PDF](https://descanso.jpl.nasa.gov/DPSummary/DESCANSO18_MarCO.pdf)) | ±0.1 dB a line | met: largest difference 0.070 dB (the low-gain free-space loss, 254.47 against 254.4); the high-gain margin to 34 m 7.296 dB against 7.3 |
| V-L2: a low-orbit X-band CubeSat, 2 566 km, 12.5 Mbit/s | S. Palo et al., 28th AIAA/USU SmallSat Conference (2014), Table 1 ([NTRS 20150000169](https://ntrs.nasa.gov/api/citations/20150000169/downloads/20150000169.pdf)): margin 4.79 dB | 0.6 dB, the source's own inconsistency | met: 5.310 dB |
| V-L3: free-space loss | ITU-R P.525-5 ([ITU](https://www.itu.int/rec/R-REC-P.525/en)), Eq. (5) exact, Eq. (6) and O04's 195.6 dB at 36 000 km and 4 GHz | 1e-9 dB; 0.05 dB | met: 195.615 dB |
| slant range at 0° elevation | SMAD's "range to horizon", TU Delft App. H, all 41 rows | 0.5 km | met: worst −0.488 km, at 15 000 km |
| the table against O04's `linkBudget`; the highest rate as its inverse | identity; Palo's 12.5 Mbit/s from its printed C/N₀ | 1e-9 dB; 0.02 dB | met: 12.503 Mbit/s |
| the longest overhead pass, (P/π)·λ_max | `findPassesOf` on a 500 km polar orbit | 1 % | met: −0.206 % at 0°, −0.213 % at 10° (the Earth's turning) |

The commit that added V-L1 called its largest difference 0.063 dB; it is 0.070 dB, and the
high-gain P_t/N₀ to 34 m is 0.066 dB off. The test was right; the history was not rewritten.

**Source defects in Palo et al., recorded:** its "Space Loss −119.1 dB" is the loss over 2 566 m,
not km (179.10 dB), 60 dB short; its received power, −94.53 dBm, does not follow from its own flux
and dish (−94.02 dBm), and its C/N₀ and margin carry the same 0.52 dB; its text gives E_b/N₀ as
10.23 dB where the table has 10.32; it prints no atmospheric loss or system temperature, so
1.993 dB and 189.7 K are worked back from its other lines. In MarCO's table the carrier suppression
belongs to the residual carrier, not the data. Only two required E_b/N₀ are sourced, MarCO's turbo
code (−0.10 dB) and Palo's convolutional code (5.52 dB): CCSDS 130.1-G could not be fetched. The
3 dB margin is MarCO's deep-space figure.

### The camera (D06)

`src/orbit/imaging.ts`, beside O04's `applications.ts`, which did not change. `tests/imaging.test.ts`:

| check | reference | bound, fixed first | result |
| --- | --- | --- | --- |
| V-G1: Sentinel-2's sample, 786 km, 7.5 and 15 µm pitch, f ≈ 0.600 m | 10 and 20 m (ESA's [slides](https://seom.esa.int/S2forScience2014/files/03_S2forScience-Opening_SPOTO_MARTIMORT.pdf); [eoPortal](https://www.eoportal.org/satellite-missions/copernicus-sentinel-2)); the focal length from an SPIE ICSO paper, not ESA | 3 % | met: 9.825 and 19.65 m |
| V-G1: Sentinel-2's swath | 290 km, at ESA's 21° and eoPortal's 20.6° | 2 % | met: 292.0 and 286.3 km |
| V-G2: Landsat 8 OLI's swath, 705 km, 15° | 185 km ([NASA](https://science.nasa.gov/mission/landsat/oli); [eoPortal](https://www.eoportal.org/satellite-missions/landsat-8-ldcm)) | 1 % | met: 185.8 km |
| V-G2b: Landsat 8 TIRS, 25 µm, 142 µrad | 100 m (eoPortal) | 0.35 %, half a unit of the printed 142 µrad (the 100.1 m had been worked out while reading the source; the bound is the printing, not a fit) | met: 100.11 m |
| V-G3: the example camera, 16.1 m, 13 µm, 621 km | THEOS-2's 0.5 m ([eoPortal](https://www.eoportal.org/satellite-missions/theos-2)) | three decimals | met: 0.501 m |
| V-G4: the image data rate, 500 km | TU Delft p. 183: 338.4 kbit/s, from an orbital speed rounded to 7.6 km/s | 0.7 %, half a unit of the 7.6 | met: 338.84 kbit/s (+0.13 %) |

- **Self-consistency only, and labelled so in the code:** the off-nadir sample (a ray traced to the
  sphere; the slope of O04's `sideReach` within 1e-6) and the diffraction limit (the Airy pattern's
  first zero, 1.2197; every Sentinel-2 band coarser than its 150 mm pupil allows). No free worked
  example of either was found. The 1.22 check's 0.03 % confirms the rounding of a known number; it
  is not an independent bound.
- **A bug found in review, fixed.** Pointed away from the Earth, the off-nadir sample came out
  negative (−4.43 m at 120°, −10.80 m at 180°, from 621 km): the horizon check looked only at
  |sin|. It is now infinite beyond 90°, as past the horizon; the test was written before the fix.
- **A finding on the ground speed:** `groundSpeed` leaves the Earth's rotation out, as TU Delft
  Eq. [140] does. On a sun-synchronous track that understates it by about 1 % (0.92 % at 500 km,
  1.05 % at 786 km); on a prograde orbit it overstates it, by 4.1 % at 51.6° and 6.6 % on the
  equator at 500 km, and at GEO wholly.
- **Not made a test:** ESA's slides give Sentinel-2's raw rate as 1.4 Gbit/s; the pixel counts on
  the same slides give about 1.38 Gbit/s if the 60 m bands are binned 3 to 1, which is not
  published.

### Propellant and the drag area (D06)

`src/orbit/disposal.ts` and `src/design/satellite-area.ts`; `tests/d06-disposal.test.ts` and
`tests/d06-satellite-area.test.ts`, whose bounds were committed before each file's first run:

| check | reference | bound | result |
| --- | --- | --- | --- |
| V-V1: propellant for 450 m/s on 430 kg, hydrazine at 223 s | M.J. Patterson and S.R. Oleson, NASA TM-113111 (1997), Table III ([NTRS 19980017819](https://ntrs.nasa.gov/api/citations/19980017819/downloads/19980017819.pdf)): 79.9 kg | ±0.1 kg | met: 79.972 kg |
| the same table, xenon ion at 2 960 s and a 30° cant | 7.6 kg | ±0.1 kg | met: 7.629 kg |
| the same table, arcjet at 450 s and a 17° cant | 43.6 kg | ±0.1 kg | **missed: 43.491 kg, 0.109 under** (17.5° of cant would give 43.60). Recorded, unexplained |
| V-V2: Hohmann to a 2 000 km circle | Hull, Fig. 30.2-1: 658.9 and 83.8 m/s worked, the plot read 660 and 85 | ±0.1 m/s; the plot ±10 | met: 658.935 and 83.829 m/s |
| V-V2b: Hull's "lower to under 25 years" curve, from 600–1 800 km | the plot read as 0, 70, 130, 250 and 335 m/s, lowered by 10 m/s more; P07's mean method at ECSS moderate | down within 25 years | met: 9.6, 14.7, 17.4, 8.5 and 12.7 years |
| V-V3: GEO disposal | IADC-02-01 Rev. 4 §5.3.1.1 ([UNOOSA](https://www.unoosa.org/res/oosadoc/data/documents/2025/aac_105c_12025crp/aac_105c_12025crp_9_0_html/AC105_C1_2025_CRP09E.pdf)): C_R 1.2, A/m 0.01 → 247 km, 8.97 m/s; 1.5 and 0.02 → 265 km, 9.62 m/s | ±0.01 | met: 8.9664 and 9.6167 m/s |
| V-V4: north–south station keeping at 0.85°/yr | TU Delft Fig. 11, p. 26: 45.5 m/s a year | ±0.5 m/s a year | met: 45.613 |
| the perigee lowered to Hull's 50 km from 600, 700, 800 km | the closed form; O02's `deorbit` | ±0.1 m/s; 1e-6 m/s | met: 156.656, 182.801, 208.290 m/s |
| a 15-year GEO budget | TU Delft Fig. 11: 2 549.3 m/s | ±0.1 m/s | met: 2 549.270 |
| drag on 5 m² at 500 km | TU Delft p. 138: 142 µN | ±1 µN | met: 141.707 µN |
| NAPA-2's ballistic coefficient and re-entry, the 6U built as the satellite model builds it | §7: B = 0.0134 m²/kg, lifetime +8.0 % against its re-entry of 2026-07-05 | ±0.00005; 25 % | met: 0.013437; +8.046 % (+18.41 % since PA-P, still within 25 %: §6a) |

- **Changed after the first run:** NAPA-2's lifetime was first held to +8.0 ± 0.05 points (met,
  0.004 inside). Because a refresh of the committed solar baseline could move that digit, it is now
  held to the same re-entry as `tests/ballistic.test.ts`'s box (1e-9 day). The 25 % criterion is
  unchanged. The arcjet row was recorded as missed after its run; its bound did not move.
- **The graveyard raise is the exact Hohmann transfer.** The plan's v·ΔH/(2a) is its first-order
  term: 9.006 m/s, 0.44 % high, where IADC's own worked 8.97 m/s is the Hohmann figure.
- **A bug found in review, fixed.** The drag make-up per year used the circle's speed on every
  orbit. On an eccentric one the burn belongs at perigee, so it was too high by v_p/v: 1 %, 11 %,
  56 % and 2.5 times at e = 0.014, 0.11, 0.42 and 0.73. It now uses μ|ȧ|/(2a²v_p), the same on a
  circle; against the drag's own sampled impulse on four eccentric orbits it is 0.44–0.54 % under.
  That test's 1 % bound was set after a probe, and says so. Open orbits, a perigee under the ground,
  a zero mass and a negative area are now refused.
- **Source defects:** Hull gives C_R as "typically 1 – 2 kg/m²" (C_R has no unit; IADC gives
  1.2–1.5); TM-113111's arcjet row, above.
- **Weak by construction:** V-V2b only adds to the Δv read, so too dense an air can never fail it.
  At the Δv read itself the 1 000 km case lasts 27.5 years at moderate activity; at ECSS's low
  level every case lasts 56 to more than 200 years, at its high level 2.0 to 6.0.
- **Estimates, labelled:** the drag area is a tumbling mean, a quarter of the bus's surface
  (Cauchy) plus half the one-sided area of Sun-tracking wings; one area serves drag and sunlight
  pressure. The drag make-up holds the Sun and the season at the epoch (moving it about ±30 % over
  a year, the epoch's value within 6 % of the year's mean) and averages the year's indices, not the
  density.

### The satellite model and its templates (D06)

`src/design/satellite-model.ts` works out every figure the designer and the bench show;
`src/data/satellite-templates.ts` holds the places a design starts from: since S20 Phase 5 the seven
satellites that flew of the next section, while the seven designs this section measured on 2026-10-01
are kept for the lessons and drafts that started from them (`EARLIER_TEMPLATES`).
`tests/d06-satellite-model.test.ts`, `d06-satellite-templates.test.ts`, `d06-satellite-design.test.ts`
and `d06-satellite-spec.test.ts`, every bound written before the first run:

- **One number, one way.** For all the templates (seven at first; the seven flown satellites and the
  seven earlier designs since S20 Phase 5), every figure `designFigures` returns is the
  core's own answer for the design's inputs, identical (`toBe`), for the eclipse, power, Δv,
  attitude, link and camera cores and the drag area. This shows that the model calls the cores, not
  that the cores are right; the sections above do that.
- **Published figures through the model:** the communications template at GEO, SMAD's 69.41 min at
  β = 0 (±0.01 min); THEOS-2's 0.501 m and 10.33 km from 621 km (eoPortal's 0.5 m and 10.3 km;
  three decimals and ±0.05 km); NAPA-2's B = 0.013437 (±0.00005) and its re-entry flown through the
  template equal to the box's (1e-9 day); the communications template's tanks (1 882 m/s) cover
  TU Delft's 1 836.49 m/s apogee kick but not fifteen years in the box: margin −667.8 m/s, inside
  the bound of 0 to −712.8 m/s, which is loose, and the builder says so.
- **The templates.** The five class templates take their mass, engine and size from `SATELLITES`
  (1e-9 kg) and their orbits from `presetOrbit` (1e-9). NAPA-2 takes GCAT's 10 kg and Janes's
  20 × 10 × 34.05 cm (`src/data/napa2.ts`); its camera, an estimate, gives 5 m from 530 km
  (±5 %). The THEOS-2-class imager carries eoPortal's 425 kg labelled an estimate (another report
  gives 417 kg), by the owner's default. The sourced defaults equal the cores' own: a 29.5 % cell
  (NASA, *State-of-the-Art of Small Spacecraft Technology* 2026, ch. 3, Table 3-1,
  [page](https://www.nasa.gov/smallsat-institute/sst-soa/power-subsystems)); SMAD's degradation and
  path efficiencies (MIT 16.851); 30 % depth of discharge in low orbit (Terra and Aqua, TU Delft
  Table 42) and 80 % in GEO (TU Delft p. 125); E_b/N₀ 5.52 dB (Palo); the 1 836.5 m/s apogee kick.
  Every power, attitude, radio and payload figure has a source or is an estimate, and the designer
  marks each one.
- **By hand, in review,** independently of the cores: NAPA-2's array needs 0.0637 m² (+6.7 %
  margin), its battery is drawn 13 % and its link closes with 8.4 dB; THEOS-2 samples 0.5014 m over
  a 10.33 km swath; NAPA-2's magnetic torque is 9.5e-7 N·m. 250 random designs the checker accepts
  never made the model throw, each worked out in under 3 s.

**Findings, recorded, not tuned away** (the earlier templates on 2026-10-01 at ECSS moderate, as the
model gave them; under the array rule of S20 Phase 5 NAPA-2's margin is +3.8 % on that date, +7.2 %
just before it, and the Δv's are as they were):

| template | finding |
| --- | --- |
| communications (GEO) | Δv 667.8 m/s short of fifteen years in the box (1 882 available, 2 549.8 needed) |
| weather (GEO) | Δv 632.4 m/s short |
| science (800 km polar) | Δv 25.6 m/s short of a controlled re-entry, the perigee lowered to 50 km |
| NAPA-2 | power margin +6.8 % on 0.068 m² of body cells, with 4 + 4 W of estimated loads; battery drawn 13 %; longest eclipse of the year 35.14 min; link margin 8.43 dB at 12.5 Mbit/s |
| NAPA-2 | 6.8 years in orbit from the design orbit on the bench, at ECSS moderate (7.3 years since PA-P). Not a validation: it came down after 1 806 days, and the run with the Sun as measured gives +8.0 % (§7; +18.4 % since PA-P, §6a) |

- **A rule corrected in review: the 25-year rule for a satellite with an engine.** The Δv budget
  holds such a satellite's orbit through its mission, so its 25 years start when the mission ends:
  from the design orbit it must come down within 25 years, not within its life plus 25. The old
  test was too lenient by the whole design life. Without an engine the rule stays life + 25.
- **Model choices, labelled estimates:** the GEO inclination drift of 0.85°/yr (it reproduces
  TU Delft's 45.5 m/s a year; no free source gives a default), east–west keeping 1.33 m/s a year;
  the receiving station is Palo's 11.28 m NASA dish at 57 %, far larger than a school's; the
  satellite's dish 55 % efficient; the beamwidth 21/(f·D)° (MIT lecture 21); the sunlit
  reflectance 0.6 (Starin and Eterno); the same loads in sunlight and shadow (since S20 Phase 5 a
  payload may rest in the shadow); a low orbit's end of
  life always budgeted as a controlled re-entry, the cautious case.
- **The design date.** The figures are worked out for the design's date, not the Launch section's
  clock (a finding in review: the bench's lifetime ran from 2026-10-17 after Launch's time moved).
  The same date gives identical figures on a later day; a new date moves β and the figures
  (`tests/d06-satellite-date.test.ts`). "Today" is the student's own calendar day, checked in UTC,
  Bangkok, Vladivostok, Los Angeles and Kiritimati: in Bangkok before 07:00 the UTC day is still
  yesterday.

### From the designer to the Orbit section (D06, S03)

`src/design/satellite-handoff.ts` hands a design to the Orbit section as an S03 hand-off, with no
launch; `tests/d06-build-orbit-handoff.test.ts`. No published figure applies, so every check is
analytic, bound fixed first:

| check | bound | result |
| --- | --- | --- |
| the hand-off read back through `parseHandoff` after a JSON round trip | exact | equal, for an SSO imager with an engine and a 6U CubeSat without one |
| the spacecraft: wet mass, area, C_D, C_R, kind, the engine with full tanks | exact | equal |
| r, v from `stateAt(designOrbit(…))`; the orbit back as the playground reads it | exact; 1 mm and 1e-9 rad | equal; worst 4.7e-9 m on the apsides, 0 on the angles and the local time |
| the lifetime dialog's inputs, opened on the hand-off and through the playground | exact | the design's |
| the planner's Δv against Isp·g₀·ln(m/(m − m_p)) | 1e-12 relative | met |
| a perigee at or under 100 km, a zero area, C_D or thrust, a negative C_R, a mass that is not a number, a dry mass not above zero | refused | refused |
| every catalogue satellite handed on from a flight, against the hand-off before D06 | byte for byte | identical |

The review added a GEO orbit, a 500 × 39 000 km orbit (e ≈ 0.74), an engine with no propellant and
propellant of −5 kg or NaN, with the existing bounds, looked at before they were written. The
Chromium walk saw NAPA-2's 0.061075 m² in the Orbit section's lifetime dialog; the dialog showed it
as "0.061075000000000004", and now shows twelve significant figures (the run keeps the exact
number). The design's apsides become a state as if osculating, as the rest of the Orbit section
does; in Cowell mode the semi-major axis then differs from the mean one by a few km.

### A designed satellite in the Launch section (D06)

`src/config/satellite-spec.ts` checks a satellite a mission carries, `src/design/satellite-launch.ts`
turns a design into one, and `src/design/satellite-verdict.ts` gives the Launch section's verdict
before **Fly it**. A mission file is version 3 only when it carries such a satellite (the owner,
2026-09-29); otherwise it stays version 2.

- **The checker.** Every catalogue satellite, copied under a new id, passes; each kind of slip is
  refused by its path. Added in integration: C_D·A/m held to the lifetime model's range,
  0.0001–1 m²/kg, when the satellite gives its own area (both ends accepted, 1 % outside refused);
  `crewed` only on the crewed origin's own kind (a literal "crew" would refuse copies of Crew
  Dragon, Vostok, Mercury and Apollo 11). **Found in review:** a 0.25 kg satellite passed the
  checker but not the payload field's 1 kg minimum, and made the whole mission file unreadable; the
  floor is now 1 kg, held equal to the field's, and only the satellite is refused.
- **Does it fit the fairing: an estimate.** The usable space is taken as 85 % of the fairing's
  diameter and 80 % of its length, round shares, neither published nor fitted. The criterion fixed
  before: no pairing a built-in mission flies may come out too big. **Met.** Recorded after a
  probe: every pairing fits but Vostok's, "tight", and Saturn V and Starship have no fairing to
  check. The AIAA vehicle guide gives Falcon's largest payload diameter as 4.6 m
  ([AIAA](https://aiaa.org/vehicle-guide/vehicles/falcon/payload-accommodations)), 88 % of its
  5.2 m shell, so 85 % is on the small side. A designed bus is a box, so its width is the diagonal
  of its body: a 4 × 4 × 5 m box on Falcon 9 went from "fits" to "too big" (5.657 m against
  5.2 m). The note warns; it does not stop a launch.
- **Flown** (`tests/d06-satellite-launch.test.ts`), headless and point mass, as the Launch section
  flies a designed satellite. The criteria were fixed before the first run: the spec's figures the
  design's exactly; the apsides within 30 km (the Explore journey's bound), the inclination within
  0.3°; the mass after separation the design's wet mass within 1e-6 kg.

  | flight | separation | orbit flown | the design's |
  | --- | --- | --- | --- |
  | NAPA-2 on Electron from Mahia | T+3 321 s | 519.4 × 537.0 km, 97.516° | 520 × 540 km, 97.516° |
  | THEOS-2 class on Vega-C from Kourou | T+3 189 s | 620.6 × 623.1 km, 97.870° | 621 km, 97.871° |

  (Both designs' inclinations are 0.023° to 0.024° higher since OE-9 step 2: 97.540° and 97.894°.)

  Each flight ends at the separation, and the orbit is the last frame's, measured again for this
  section at 120a4f0 (the integration's report had given the perigees as 519.9 and 620.9 km); the
  inclinations are 0.00045° and 0.00021° below the designs' (97.51559° against 97.51604°, 97.87032°
  against 97.87052°). The mission file is version 3 and reads
  back equal with no issue, and the flight records the spec. Of 300 random sound designs, those
  inside the drag range pass the spec's checker and the rest are refused only on their area. The
  browser journey separates at the same T+3 321 s (again on 2026-10-01 for this section).
- **The node: a finding, and a bound written in review.** The Launch section aims a node's local
  time at the true Sun; the designer, like the rest of the Orbit tools, at the mean Sun. A 22:30
  design is therefore flown to a node 10.5 minutes (2.62°) earlier by its own reckoning on
  1 October, up to about 16 minutes through the year. The test holds the flown node to the design's
  moved by the equation of time, within 0.3°: −0.147° for NAPA-2 (offset 2.622°) and −0.197° for
  THEOS-2 (2.633°). The bound was written after NAPA-2's residual had been seen and before
  THEOS-2's was run. Changing the Launch side would change built-in flights, so it was documented,
  not changed. Closed by W-L (M-PHYSICS-028, the owner's "3.ข" of 2026-12-01): every part of the app
  aims at the true Sun.
- **The launch site** (found in review): **Fly it** took the Launch section's site without its
  range-safety corridor, so every sun-synchronous design on the default Soyuz-2.1a opened with a
  failing corridor, and on Falcon 9 flew from the Cape. A site whose corridor reaches the plane is
  now chosen by the Launch section's own `inclinationCorridor`: NAPA-2 on Soyuz-2.1a asked from
  Baikonur flies from Plesetsk, on Falcon 9 from Vandenberg; a geostationary design stays at the
  Cape. Tested for every template on every fleet rocket from each of its sites.
- **A design flies as the catalogue satellite does:** a designed communications satellite on
  Falcon 9 to GEO and the catalogue one give identical flights (separation at T+17 628 s, then
  their propellant runs out off target at T+177 204 s); so do the weather satellite on Ariane 64
  and a sun-synchronous custom target on Electron.
- **The verdict before the click** (`tests/d06-satellite-verdict.test.ts`): for every template on
  Soyuz-2.1a from Baikonur, Electron and Falcon 9, `designVerdict` equals, exactly (level, cause,
  off-window flag, text), the Launch panel's recipe applied to the mission document read back
  through its own parser. The states below were read from a probe (launch 2026-10-01 12:00 UTC)
  before the test was written; they are a record, not a tolerance (the earlier templates'; the test
  now pins the seven satellites that flew as well). The Soyuz-2.1a column of THEOS-2, Earth observation
  and science read "ready" until 2027-01-01, and the flights miss (the next section). Since #378 was joined the first two
  are a caution there, and on #378's flight, which trims the highest point up to three times, Earth observation arrives and THEOS-2 ends on 556 × 606 km of 621
  ([The two verdicts joined](#the-two-verdicts-joined-s20-phase-5-2027-01-01)):

  | template | Soyuz-2.1a | Electron | Falcon 9 |
  | --- | --- | --- | --- |
  | NAPA-2 | fails: no restart (from Plesetsk) | ready | ready |
  | THEOS-2 class, Earth observation | caution: its own engine has to finish and can miss | fails: over capacity | ready |
  | science | fails: its own engine too weak | fails: over capacity | ready |
  | communications, weather | fails: no rating | fails: no rating | caution: inclination |
  | navigation | fails: burn budget | fails: over capacity | ready |

  In Chromium the verdict shown before the click and the Launch panel's after it were equal, level
  and sentence, for five cases (NAPA-2 on Soyuz-2.1a, Earth observation on Vega-C with its probe
  flown, communications on Falcon 9, THEOS-2 on Electron, navigation on Soyuz-2.1a); the satellite
  journey checks it on Electron. A verdict took under 2 ms a rocket unless the insertion probe
  flew (30–565 ms); the whole fleet 0.1–1.1 s a design in Node (what it takes now is below). 17 designs on 21 rockets in review:
  nothing threw, and no rocket offered was one the mission checks refuse.

### The verdict on a satellite's own engine (S20 Phase 5, 2027-01-01)

Called "Ready to fly" on the page's first rocket, Soyuz-2.1a, THEOS-2 ended on 196 × 610 km and Sentinel-2 on 197 × 787 km; an
independent reader found it and these are that reader's figures. Causes, rule and bounds were written before the code ([brief §7](development/plan/S20-P5-satellite.md)).
The figures of this subsection and the next are of this change before Phase 5's fix set was under it; [the two joined](#the-two-verdicts-joined-s20-phase-5-2027-01-01) come after them.
521 pairs were flown whole, as a point mass and to the app's own limit of 110 hours: the seven satellites that flew and the seven
teaching designs by the page's "Fly it", and the seven satellites of the catalogue with an engine of their own, on the 22 rockets on
offer and the 4 historical ones.

| verdict | before: arrive | before: miss | now: arrive | now: miss |
| --- | --- | --- | --- | --- |
| Ready to fly | 133 | 18 | 130 | 0 |
| With a caution | 63 | 25 | 66 | 24 |
| Not flyable as set | 103 | 179 | 103 | 198 |

The 103 that are refused and would arrive are refused for the site's corridor, for a rating that is not published or for a payload
over it, as before. Of the 43 that were not refused and miss, in 18 nothing in the rocket lights again and the satellite's first burn,
a trim of the highest point, needs longer than the burn sequencer gives one burn (THEOS-2's 4 N: 717 s for 6 m/s, and 556 s allowed);
in 2 the sequencer's 17 burns run out; 9 are turns of the plane toward the equator, on which it gives up; in 12 the satellite runs out
of propellant because the last stage had less left than the plan asks; 1 is not over after 110 hours; and 1 (SMAP on Soyuz-2.1a) ends
17 km high. For none of the 18 called ready did the budget on paper show a shortage, so no check flight was flown for them.

The check flight is now also flown where the payload's own engine has to finish the way or may have to, and the verdict holds what that
engine has to do against what the sequencer lets it do, with the sequencer's own limits (`src/config/own-engine.ts`). No flight changed:
`src/physics/sim` is untouched.

| bound, written before the code | result on the 521 pairs |
| --- | --- |
| V1: nothing called ready misses | met: 0 of 130 |
| V2: nothing refused by the new rule arrives | met: 0 of 19 |
| V3: nothing that arrives is newly refused, and at most 5 % of the arrivals called ready turn to a caution | met: 0, and 3 of 133 (2.3 %): SMAP on Long March 2D, the science satellite on PSLV-XL (the teaching design and the catalogue's) |
| V4: the first rocket offered for each of the seven arrives, or the page says to choose | met: Falcon 9 (NAPA-2, Thaicom 8), Vega-C (THEOS-2 on 613 × 624 km for 621, Sentinel-2 on 782 × 789 km for 786) and Soyuz-2.1b (Galileo) arrive; for GOES-16 and SMAP the page says to choose |
| V5: the Launch section's default missions keep their level unless they miss | **missed by one of 344**: the science satellite on PSLV-XL, 796 × 805 km, arrives and has a caution now. Of the other seven whose level changed all miss, and of the eight whose text alone grew six do |

The passing of V1 to V4 is no blind test, because the set was flown to find the causes. Three sets that the rule had not seen were flown after it was frozen:

| set | ready | miss | refused by the new rule | arrive |
| --- | --- | --- | --- | --- |
| the same pairs, launched from 2027-03-20 | 130 | 0 | 19 | 0 |
| 148 made-up satellites of 2 to 600 mm/s² on the five rockets that cannot light again | 45 | **1** | 37 | 0 |
| made-up satellites of 20 and 200 mm/s², 615 missions each, on every rocket and orbit on offer | 542 | 0 | 21 | 0 |

The one is 76 kg for 678 × 953 km on Long March 2D: 349 m/s aboard for a way of 131, and a second burn that ran the tank dry ends it at
694 × 901 km. The rule was not changed for it. In the third set 151 more missions miss under the sentence that they leave outside the
launch window of their plane, which is another matter.

*Payloads with no engine* gain too. On 615 missions at 25, 50 and 75 % of the rating, to every orbit of the menu, 39 of the 297 called ready missed, among them
half of Falcon 9's rating to GPS, which ends at 160 × 16,181 km. Each of the 39 has a caution now, and so do two of the 258 that arrive.

*What this rule does not say.* Where the plane is turned it cannot tell which missions arrive: GOES-16 on Atlas V 551 ends
at 33,810 × 35,695 km. And of the cautions "can miss it", 21 of 35 on the 521 pairs do, and 14 arrive. The turns are settled by a
flight since the same day ([below](#a-turn-of-the-plane-flown-before-it-is-spoken-of-s20-phase-5-2027-01-01)), 24 of the 35 among them; of the other 11, 5 arrive, 5 miss and 1 is not over after 110 hours.

*Read again by another author* (2027-01-01, the rule as in `728144bc`, the same flights and the same limit of 110 hours). Another 829 missions called
ready were flown whole, made-up satellites with engines from 1 N up and the page's own at other masses, heights and thrusts:

| target and rocket | ready | miss |
| --- | --- | --- |
| any orbit, a rocket whose last stage lights again | 262 | 0 |
| highest and lowest point within 100 km, one of the three on offer that cannot (Soyuz-2.1a, Long March 2D, Angara-A5 for low orbit) | 209 | 0 |
| 100 to 500 km between them, on the same three | 358 | **18** |

The 76 kg above is of that last kind. The 18 run dry in the burn that lifts the lowest point. The point mass ends such a burn when the Δv to go grows by 2 % from
one step to the next (`checkBurn`, `src/physics/sim/burns.ts`), and under 40 m/s to go nothing else ends it. Where the burn is long, 7 to 19 % of a revolution
in the cases with a set length, its Δv to go creeps past the least, and the engine burns on, past the time the sequencer gave it, and takes the highest point down.
The six-DOF flight compares with the least since ignition; with that one test in the point mass, on a scratch copy, 14 of the 18 arrive, and of the 521 pairs 17
end on other figures and none changes from arriving to missing or back. No flight code was changed. All 71 missions of the same sets that the rule calls too weak miss.

A turn of the plane to the equator costs the flight more than the plan has for it. On 57 missions of payloads with no engine to geostationary orbit,
12 rockets at 15 to 75 % of their transfer rating, 35 arrive, and their last stages spend 104 to 221 m/s over the plan with a Briz-M, 236 to 246 from Kourou and 824 to
1,165 on the others. The verdict adds "can miss it" to that caution only where the last stage has under 100 m/s to spare over the plan, and only for a payload with an engine:
GOES-16 on Atlas V 551 has 148, and the 22 that miss here have 19 to 1,070 and, by this rule alone, a caution that named only the turn.

All of these flights are on the standard ascent. On seven rockets the Launch section looks for an ascent of the mission's own first, and 90 missions
were flown on the ones it finds, in Node: all 62 called ready arrive, and so do six with a caution that miss on the standard ascent, among them
GOES-16 on Falcon 9 and the science satellite on Vega-C. That flights did not change was looked at again on 155 pairs, 34 of the 521 and 121 at the edges of the rule:
orbit, time, mass and number of events are those of `8e4f9968` on all of them.

*Main with [#381](https://github.com/ROYIN001/Orbitlab/pull/381) under it* (2027-01-01). #381 gives Falcon 9 and Falcon Heavy the propellant that the FAA prints. Every set of this section that flies one of the two was
flown again on the merged tree with the same scripts, and the figures above are the merged tree's. Of the 521 pairs 40 end on other figures, 20 on each of the two rockets, and none changes between
arriving and missing; the other 481 are the same to the last bit. On the page's first rocket NAPA-2 ends at 517 × 537 km (519 × 535 before) and Thaicom 8 at 35,650 × 35,653 km (35,658 × 35,661).
V3 and V5 ask what the verdict was before this change, on the same flights: the code of `8e4f9968`, with the same main merged into it, was asked about the merged flights, and it flies all 521 as the merged tree does,
to the last bit. No count in the tables and the text above moved, V5's one miss included.

*Cost*, on the merged tree, in Node on the shared 4-core machine, warm, median of three rounds (the quieter of two runs), 14 templates on 22 rockets: a verdict takes under 2 ms, and 99 to
636 ms where the check flight is flown. The rule asks for that flight on 163 of the 308 pairs (103 before). On 94 of them the mission is refused before the flight is read, for no rating, a payload over it, a plane outside the corridor
or burns that nothing can make, and since the last reading the page and the Launch section leave it out there, with the same verdict. So it flies for 69 pairs, and looking the whole fleet through for one design takes
0.7 to 2.4 s (1.3 to 5.2 with all 163, the same day); the page does that a rocket at a time between frames.

### A turn of the plane, flown before it is spoken of (S20 Phase 5, 2027-01-01)

"A plane change is scheduled at apogee" stood over missions that arrive and over missions that miss alike. Where the plane has to be
turned, the verdict is no failure and no fault is armed, the page and the Launch panel now have the whole mission flown in a worker (`src/config/mission-ahead.ts`,
`src/ui/build/missions-ahead.ts`) and the caution says what it came to. Rule and bounds were written before the code
([brief §7.4](development/plan/S20-P5-satellite.md)). Each caution was held against a flight that the harness made with the options of the Launch section's own, to 110 hours:

| set | cautions for a turn | arrive | miss | wrongly said |
| --- | --- | --- | --- | --- |
| the 521 pairs above | 66 | 50 | 16 | 0 |
| 57 payloads with no engine to geostationary orbit (12 rockets at 15 to 75 % of their transfer rating), and Thaicom 8 on Falcon 9 with 1, 20 and 400 N | 60 | 36 | 24 | 0 |
| 100 missions drawn for this (seed 20270101, 17 rockets), half to geostationary orbit, half to 400 to 36,000 km at 2° to 25° below the site's lowest inclination | 100 | 50 | 50 | 0 |

Of the 50 drawn that miss 9 are not over after 110 hours, which the sentence says, and 5 have the height and the inclination but not the node asked for. Before this change 15 of the 16
in the first row said "can miss it", and so did 9 of the 50 that arrive; in the second row all 60 said only that the plane is turned. Thaicom 8 with 1 N ends at 31,070 × 35,684 km and 15.6°,
with 20 N at 31,036 × 35,682 km and 14.7°, and with 400 N it arrives.

| bound, written before the code | result |
| --- | --- |
| T1: no caution that says "arrives" belongs to a mission that misses | met: 0 of 136 |
| T2: no caution that says "misses" belongs to a mission that arrives | met: 0 of 90 |
| T3: the result moves no level, and lets nothing through that was refused | met: on the 521 pairs every level and cause is the one before, and all 226 stay cautions |
| T4: at most 2.5 s a mission in Node and 4 s in Chromium over the 44 pairs of the satellites that flew and the catalogue's; the picked rocket's result within 5 s, GOES-16's list within 30 s, no task over 50 ms from it | met: 0.24 to 1.83 s in Node (median 0.56), 0.17 to 1.72 s in the built worker in Chromium (median 0.43); 0.6 to 1.9 s after the verdict; 10.3 to 11.6 s after the list stands; no long task once the list stands |
| T5: in the list those that miss stand last, and page and panel say the same | met: GOES-16 in Chromium has Proton-M, Angara-A5, Falcon Heavy, Vulcan, Ariane 64 and Long March 5, which arrive, before Falcon 9, Atlas V 551, Long March 3B/E and Starship, which miss; the journey `satellite-answers` reads it, and the same words in the Launch section. So it stood on that day; the three whose fairing is smaller than the satellite stand last since (*Which rockets stand last*, below) |

T1 and T2 are as good as the flight is the app's own: what the worker flies is the mission as Launch flies it, and the orbits of the two are equal to the last bit on all 226. They would break if a mission
were changed on its way to the worker or kept under another one's name. Chromium's arithmetic is not Node's to the last digit: over the 44 pairs the ends agree in every outcome, and the orbits
to within 64 m. The times were taken on the shared 4-core machine while another program used two of its cores.

*Read again by another author* (2027-01-01, on `21db9de2`, and once more after that reading's mends, with the same verdicts and the same flights). Another 347 missions, 107 chosen at the edges of both rules and 240 drawn (seed 424242):
the seven satellites lighter and heavier, with their own engine, with 1, 20 and 400 N and with none, on the 22 rockets from 16 sites, 251 to 35,786 km high and at other inclinations, 8 of them with settings of the Launch panel's (wind, a booster that comes back, another payload mass, a kick of
one's own, a node asked for). The page's code and the panel's say the same on the other 339. Each mission was then flown as Launch flies it. 107 have a caution for a turn: 81 arrive and 26 miss, and each caution says which. None that is refused for what the rocket or the payload's engine can do arrives.
Of the 85 called ready 84 arrive. The one is NAPA-2 without its engine, 2.3 kg, to 520 × 540 km at 27.7° on PSLV-XL, which ends at 510 × 528 km, 1.2 km outside the app's band of 10.8 km. So 80 more were flown on that rocket, NAPA-2 at 2.3 to 1,000 kg with and without its engine, at 20° to 70°, to 520 × 540 and to 600 × 600 km: all are
called ready, and 4 miss, all to 520 × 540 km at 20° or 27.7° with 30 kg or less. Main `a9fd3989` says and flies the same on all 80: it is no matter of these two rules, and nothing was changed for it.

*For which flight it speaks.* On seven rockets a computer or a tablet first searches for an ascent of the mission's own. That takes half a minute to minutes and is not done here, and the sentence says
that it speaks for the standard ascent. Of the 90 missions flown on searched ascents (above) 21 turn the plane: all 21 arrive, and 5 of them miss on the standard ascent, GOES-16 and the communications satellite on
Falcon 9 among them. So where the standard ascent misses, the page adds that Launch looks for another that may arrive. A rigid body flies a little differently from the point mass that is flown ahead. Six missions were flown as both, and each ends the same way: GOES-16 on
Atlas V 551 (33,648 × 35,693 km and 4.5° as a rigid body, 33,810 × 35,695 km and 4.1° as a point mass) and the communications satellite on Falcon 9 (9.4° and 10.4°) miss, Thaicom 8 on Falcon 9 and on H-IIA, and GOES-16 on
Vulcan and on Proton-M arrive. Six are no proof for the rest, and the sentence says that it was a point mass.

*What is still only an estimate.* "Can miss it" from the margin stays where no plane is turned, on 11 of the 521 pairs. The flight readiness review (D04) gives the verdict without this flight, so for a turn of the plane it says that such a flight
can miss. Without a worker in the browser nothing is flown ahead, and the page and the panel say the same. The word "arrives" is the flight's own, by the acceptance bands that end it.

*Which rockets stand last* (2027-01-01, [brief §7.5](development/plan/S20-P5-satellite.md), its bounds written before the code). The verdict does not ask whether the satellite goes into the
fairing. A rocket whose fairing is smaller than the satellite by the page's own estimate (`fairingFit`'s "too big", not its "tight") now stands last in "Fly it"'s list, whatever its verdict, under a line that says so.
The page was asked in Node with the Launch section as it opens and with each of the 22 rockets picked, for each of the fourteen designs: 322 boxes and 366 drawings, 177 of the boxes with a list, each held against the page of `06276443`
on the same results. No rocket too small stands before one that is large enough, at the first drawing, after any result or at the end; no rocket left or joined a list, and no verdict, word or mission flown ahead differs.
The order differs for one design: GOES-16, whose Proton-M, Angara-A5 and Long March 3B/E (shells of 4.35, 4.35 and 4.2 m, for a box 4.72 m across) now stand after Starship. The science design has Vega-C and PSLV-XL last, where they stood, under the new line; the other twelve have none
in their lists. In Chromium the buttons of GOES-16's list change place 10 times instead of 24 at 1440 px until all its missions are flown, and 15 times instead of 30 at 390 px. The estimate costs 0.01 to 0.02 ms for a list. It is a round share of the shell and no published envelope, so it orders the list and refuses nothing. `tests/fairing-in-the-list.test.ts`, written from the brief by another author (an AI review), holds the order on the fourteen designs with every rocket picked.

### The two verdicts joined (S20 Phase 5, 2027-01-01)

The two subsections above were measured on the satellite designer's branch before Phase 5's fix set ([#378](https://github.com/ROYIN001/Orbitlab/pull/378)) was under it, and what [§10](#a-low-circle-is-corrected-after-the-cut-off-and-what-the-setup-panel-calls-ready-2026-12-31)
says of the setup panel is of #378 alone. Both changed the same verdict, and #378 changes the flight as well: a burn that runs out of its time no longer ends the mission, a trim of the highest point
is made up to three times and a last correction twice, and every engine left corrects the orbit after a cut-off. The flights of this subsection are #378's (head `1c947c81`), with nothing added. The joined rule, place by place, and its bounds J1 to J6
were written and committed before the merge ([brief §7.6](development/plan/S20-P5-satellite.md)). "Before" is the verdict of #378's head on the same flights, as a point mass and to 110 hours.

The 521 pairs of the first table above, flown again:

| verdict | before: arrive | before: miss | joined: arrive | joined: miss |
| --- | --- | --- | --- | --- |
| Ready to fly | 130 | 0 | 130 | 0 |
| With a caution | 74 | 35 | 74 | 24 |
| Not flyable as set | 112 | 170 | 112 | 181 |

316 of them arrive, 17 more than on the flights of this branch alone and none fewer. The 112 that are refused and would arrive are refused for the corridor (91), for a rating that is not published (12) or for a payload over it (9).

| bound, written before the merge | result |
| --- | --- |
| J1: of the app's own missions (3,207, the set of §10) none that is called ready misses | met: 0 of 1,484, every one flown to its end. 549 are cautions and 1,174 refused (1,482, 595 and 1,130 before) |
| J2: V1 to V4 on the 521 pairs | met: 0 of 130 ready miss; 0 of 11 refused as too weak arrive; none that arrives is newly refused, and 0 of 130 turn to a caution; the first rocket of each of the seven arrives or the page asks to choose |
| J3: V5, the Launch section's default missions | met: of 344 four changed their level, the science satellite on Soyuz-2.1a, Angara-A5 for low orbit, Vostok 8K72K and Vostok-K, from a caution to refused, and all four miss (508 × 800 to 806 km). The one that V5 missed above, PSLV-XL's, has its caution on #378 too |
| J4: T1, T2, T3 and T5 where the plane is turned | met: 66 missions, 50 said to arrive do, 16 said to miss do, and no level or cause moves; the order of the list and the words by `tests/turn-flown-ahead.test.ts` |
| J5: the page and the Launch panel say the same | met by the tests that hold them together (`tests/d06-satellite-verdict.test.ts`, `tests/verdict-own-engine-rule.test.ts`, `tests/turn-flown-ahead.test.ts`) |
| J6: nothing that #378 calls ready and that arrives is refused, and at most 5 % of it turns to a caution | met: 0 and 0 of 1,482 |

*What moved against #378.* On the app's own missions 44 cautions are refusals: 23 that turn the plane and cannot pay for it, and 21 whose own engine is too weak. All 44 were flown, and none arrives. Two cautions are ready, the communications satellite on Soyuz-2.1a from Baikonur and from Vostochny to the Starlink shell,
which ends on 542 × 556 km.

*What moved against the subsections above.* THEOS-2 on Soyuz-2.1a was refused, because its first burn, 717 s of trim, was over what one burn may last and the mission ended there. With three trims it reaches 594 × 620 km of 621 with its propellant gone, so it is a caution that says it can miss, and so are the two Earth-observation satellites
of the teaching designs and the catalogue, which arrive there. Sentinel-2 on it stays refused: its twelve hours of burning do not fit into the burns that a flight gives it, and it ends on 215 × 796 km. Without a turn of the plane 19 of the 521 pairs "can miss it" now: 13 arrive, 5 miss and 1 is not over after 110 hours.
The burn that ran the tank dry, which the other author found above, is mended by #378 in two cases of three (`tests/last-burn.test.ts`; flown again below).

*Satellites that the joined rule had not seen*, made up for it, 2 to 600 mm/s² on the five rockets that cannot light again (seed 20270102): of 224 missions 57 are ready and arrive, 54 are refused as too weak and miss, and of 113 cautions 100 arrive.
Drawn again at the weak end, 2 to 30 mm/s² (seed 20270103): of 338 missions 162 are refused as too weak and miss, none is ready, and of 176 cautions 130 arrive.

*The check flights.* On the 521 pairs the joined rule asks for 128, #378's alone for 207 and this branch's alone for 104; on the app's own missions for 1,149, where #378's asks for 1,275. The gate itself holds on 317 and 1,673. The rest are left out because nothing that they can show would change a word:
they were flown all the same, and no verdict changed. All verdicts of the 3,207 took 338 s in Node, 356 s with #378's rule; one with its check flight takes 0.27 s (a median) and about 1 s at the most. None of this was timed in a browser.

*Measured a second time* (2027-01-01, on `69922d92`, whose code is the merge's, with a harness written anew from the texts of this section and of §10). Every rocket, each of its own pads, the eleven preset orbits and the satellites of the catalogue that the rocket may carry, inside the rating for the orbit,
give 3,207 missions again, and #378's head calls 1,482 of them ready, 595 a caution and 1,130 refused, as it says. All 3,207 were flown to their end on the joined tree, those that are refused or carry a caution too:

| verdict | before: arrive | before: miss | joined: arrive | joined: miss |
| --- | --- | --- | --- | --- |
| Ready to fly | 1,482 | 0 | 1,484 | 0 |
| With a caution | 406 | 189 | 404 | 145 |
| Not flyable as set | 570 | 560 | 570 | 604 |

The 570 that are refused and would arrive lie outside the corridor of their pad, all of them. None of the 22 whose engine is called too weak arrives. Of the 262 whose plane is turned, and which the app flies ahead, 197 are said to arrive and do and 65 are said to miss and do; no level moved. "Can miss it" without a turn stands over 145, and 57 of them miss.
No caution is silent about a miss: each of the 145 that miss says that it can, that it does, or that the standard ascent ends beside this orbit or in none. J1, J2, J3, J4 and J6 came out as in the table above, J2 and J4 on 541 pairs as well, with Ariane 5G's 20 among them.

*Whose flights these are.* 160 of the app's own missions and 54 of the pairs, every twentieth and every tenth, were flown on #378's head too: the state, the time and the events are the same to the last bit on all 214. Against this branch alone (`06276443`) 462 of the 521 pairs are the same to the last bit and 59 end on other figures, 50 of them by more than 1 km.

*The sets that the earlier rule had not seen*, flown again:

| set | ready, before the join: miss | ready, joined: miss |
| --- | --- | --- |
| the 521 pairs, launched from 2027-03-20 | 0 of 130 | 0 of 130 |
| 148 made-up satellites of 2 to 600 mm/s² on the five rockets that cannot light again | 1 of 45 | 0 of 45 |
| made-up satellites of 20 and 200 mm/s², 615 missions each | 0 of 542 | 0 of 542 |
| payloads with no engine, 615 missions at 25, 50 and 75 % of the rating | 0 of 256 | 0 of 256 |
| the other author's: a rocket whose last stage lights again | 0 of 262 | 0 of 261 |
| highest and lowest point within 100 km, on one of the three rockets on offer that cannot | 0 of 209 | 0 of 210 |
| 100 to 500 km between them, on the same three | 18 of 358 | **6 of 359** |

Of the missions of these sets that are refused as too weak 135 were flown, and none arrives. The cautions for a turn of the plane are right on all 160 of the two other sets of T1 and T2, 86 that arrive and 74 that miss, 11 of them not over after 110 hours. Of the two draws for the joined rule (seeds 20270102 and 20270103) 168 and 252 missions were drawn and flown again: no ready one misses and no refused one arrives.
The 76 kg satellite on Long March 2D arrives, on 650 × 947 km. Not flown again on the joined tree are the 347 missions of the third reader and that reader's 80 on PSLV-XL, the 90 on ascents that Launch looks for, and the six flown as a rigid body too.

*What is left of the burn that runs dry.* Six missions are still called ready and miss, on the figures they had before the join: one of 227 kg and two of 300 and 800 kg on Soyuz-2.1a, one of 300 kg on Long March 2D and two of 800 kg on Angara-A5 for low orbit, to orbits 180 to 500 km out of round, with engines of 88 to 264 mm/s². Each runs its tank dry in the burn that lifts the lowest point and ends with the highest 30 to 59 km low.
#378 ends such a burn once its Δv to go has risen by a tenth and 0.5 m/s over the least since ignition. In five of these it passes a least of 31 to 37 m/s, rises by 0.1 to 1.7 m/s, where 3.6 to 4.2 are asked, and falls again while the burn takes the highest point down; in the sixth it never rises. The time that the sequencer gives the burn, 11 to 12 minutes here,
is only asked for above 40 m/s to go (`checkBurn`), and the burn is under that after 4 to 10 minutes, so it goes on for 21 to 47. That is flight code, which this join does not touch, and no check flight sees it, because the check flight stops before the satellite's own burn. None of the app's own missions, of the 521 pairs or of the default missions is of that kind.

*What it costs in Node*, one process alone on the 4-core machine, each mission's median of three warm rounds after a first that is not counted (one round for the default missions), each tree asked two or three times; the range is that of the runs. The one run of the joined tree beside which other work ran, 29.1 s in place of the 21.8 and 22.8, is left out:

| asked | #378's rule | this branch alone | joined |
| --- | --- | --- | --- |
| the page's 14 designs on 22 rockets, 308 pairs | 121 check flights, 28.7 to 31.8 s | 69, 19.3 to 20.0 s | 87, 21.8 to 22.8 s |
| GOES-16's list, 22 rockets | 11, 3.6 to 4.1 s | 7, 1.9 to 2.0 s | 9, 2.4 to 2.5 s |
| one design, the whole fleet | 1.5 to 4.2 s | 0.7 to 2.7 s | 0.9 to 2.6 s |
| the Launch panel's 344 default missions | 172, 47.0 to 52.8 s | 58, 16.6 to 18.4 s | 68, 21.4 to 21.8 s |

A verdict takes under 2 ms, and 0.1 to 0.8 s where the check flight is flown (a median of 0.2 to 0.3); the panel's opening mission, which has it on all three, 0.2 to 0.3 s. In Chromium none of this was timed on the joined tree: its steps are the same check flights, 9 for GOES-16's list where this branch alone has 7.

*Read by an independent reader (an AI review)*, 2027-01-01, on `6140c156`, with a harness and a draw of its own (seed 20270717): 640 satellites designed on the page, 220 of them with engines of 0.3 to 50 mm/s² on the rockets that cannot light again, and 1,060 missions of the Launch section, circles of 160 to 300 km, 80 to 100 % of the rating, kick stages, the historical rockets, orbits under the pad's latitude, and transfer and high orbits. Each was judged by #378's head, by this branch alone and by the joined tree, and flown to its end on the joined tree:

| verdict | #378: arrive | #378: miss | joined: arrive | joined: miss |
| --- | --- | --- | --- | --- |
| Ready to fly | 580 | 0 | 586 | 0 |
| With a caution | 360 | 235 | 354 | 128 |
| Not flyable as set | 34 | 491 | 34 | 598 |

The 34 that are refused and arrive are refused for the corridor. For each of the 640 satellites the Launch section's own code, from the document that Fly it hands over, gave the page's verdict, word for word.

*At the edges*, found by halving the payload or the thrust: the heaviest payload that is ready, with and without a check flight, 258 missions, and all arrive; the strongest engine that is refused as too weak, and nine tenths of it, 340 missions, and none arrives; the weakest engine that is ready, and a stronger one, 120 missions, and **one missed**; the lightest payload that is refused where the plane is turned, and 4 % more, 180 missions, and **one arrives**.

*The one that missed* is 769 kg with 4 N on Soyuz-2.1a from Plesetsk to 235 km at 65.6°. It ended at 234 × 255 km, called ready on all three trees. The plan of a mission to such an orbit has no burn, and the check flight was to go on through the correction. But where the cut-off leaves the orbit far enough off, the flight plans new burns at once, and the check flight took those for burns of the plan and stopped. It reads the plan as it is before the launch now (brief §7.6, the second addition, with its bounds and committed before the code). Held against those bounds, on the 1,700 missions, 598 of those at the edges and 400 more without a burn in their plan that were drawn after them (seed 20270718):

| bound | result |
| --- | --- |
| none that is called ready misses | met: 0 of 1,298 (2 before, the one above and 48 kg on Sputnik's 8K71PS to 273 km) |
| none that arrives is newly refused | met: 0 |
| of those that were ready and arrive at most 5 % turn to a caution | met: 0 of 1,295 |
| no verdict moves of a mission whose plan has a burn | met: 0 of 1,601 |

Three cautions became ready, and the three arrive. Of the 146 missions of the two draws whose check flight used to stop there, 114 are followed to the end of their correction now, and 32 as far as 16,200 s after the insertion, as before. The check flight of such a mission took 0.3 to 0.4 s in place of 0.1 to 0.3 (medians of the two draws, with other runs on the machine), and 2 s at the most. None of the app's own missions and none of the page's 14 designs on a rocket has a plan without a burn, so the tables above stand.

*The one that arrives* is Saturn V with 59.9 t to 9,966 km at 28.2°, refused for 1 m/s. Of 40 more orbits, 0.3 to 3° under the lowest inclination of the pad, one has such a mission too, Vulcan with 12.6 t to 11,003 km at 51.7°, up to 9 m/s short. The plan's burns go to the middle of the bands, and the flight is over at their edge. So a refusal of a turn for its burns can be wrong within some 10 m/s, under half a percent of the payload. #378's head has a caution there. The rule was not changed for it.

*Two faults older than the join*, the same on all three trees and left as they are. The check flight stops 2,400 s after the launch where it holds no orbit by then. 48 missions of the draw and of a search made for it (1,729 more, on rockets whose last stage ends the ascent slowly) were of that kind and not refused. Two of them, Angara-A5 from Vostochny with 7,317 kg to 397 × 8,341 km and with 7,190 kg to 168 km at 51.7°, have a caution that the upper stage has to make up the difference, with no word that it can miss, and fall back within five minutes of that. Every other caution on a mission that misses says that it can, or that it is not over in 110 hours. Flown to 4,800 s in place of 2,400 the check flight refuses both, and the verdict on the other 46 stays what it was.
And "ends in an orbit beside this one" stood over five missions of Proton-M and Angara-A5 to circles of 182 to 235 km that end with their lowest point 71 to 90 km high, which is no orbit.

*One sentence mended* (brief §7.6, the first addition): on three of the 1,700 missions the caution said that no burn follows where the satellite's own engine had flown both of its corrections. And one kept (the third addition): Angara-A5 without an upper stage with 23.8 t to 200 km is followed to its end now, and would have been told that the stack reaches the orbit with 0 m/s left, where the satellite's engine lifts it from 161 × 200 km. A test of #378's side noticed it. It is told as before that the rocket is 20 m/s short and the payload's own engine has to make up the difference; so are 19 more of the 112 missions from 23.5 to 24.05 t there, and no level, cause or mark moves.

The places where the two rules met have tests that were written from the brief (`tests/verdict-joined-rule.test.ts`, 25 tests). Twelve breaks of the joined rule were also put to eight test files of the two sides, and eight of them went unnoticed there: 85 % for 80 %; the caution from paper, and the one of a last stage that came there dry, without their mark; the Δv of a dropped stage counted for the satellite's engine; three corrections allowed where the flight makes two, and any number of them; and a turn of the plane or a change of site said before an engine that is too weak. The new file notices all eight.

*Asked again with everything in* (2027-01-01, on `159c6413`: the reader's three additions, the list's last group and main `13d102dd`, whose tree is #378's head's but for one line of a change note). On the app's own 3,207 missions, the 521 pairs, the 344 default missions and the 33 on Ariane 5G every verdict has the level, the cause, the words and the marks that it had when it was measured above, and asks for the same check flights. The flight code is the same as then, so the flights are the same, and J1 to J6 stand. The sets that the rule had not seen stand too: of their missions only the other author's hold orbits at 300 km and about, and the twelve of those, asked and flown again, give the same words and end at the same second. The ratings that the Build section computes (D03) read the same check flight, and for a circle of 200 km it goes on further now: for the 27 rockets both ratings are the same to the kilogram, by the same 386 flights, in 207 s where it took 203 (with other runs on the machine).

### Requirements to an orbit and a satellite (D07)

`src/orbit/coverage.ts` (revisit and contact), `src/orbit/lifetime-altitude.ts` (the lowest
altitude that lasts), `src/design/requirement-inverses.ts` and `requirement-trades.ts` (the trade
table) and `src/design/requirements-page.ts` (the page's model); `tests/d07-*.test.ts`. The bounds
were committed in each test's header before its first run; the changes made after a run were the
tests' premises, said where they were made.

**A pass search over any orbit** (`findPassesOf`, `src/orbit/passes.ts`, `tests/passes.test.ts`):
R03's search without SGP4, which `findPasses` now wraps. Over 120 cases (391 passes) its output is
byte for byte what it was, and the Skyfield fixtures hold. An overhead pass over a 500 km polar
orbit with J2 lasts (P/π)·λ_max (SMAD's coverage form, derived in the test since the book is not
free) within 1 %, the plan's bound; the Earth's turning was predicted by hand to shorten it by
0.207 % at 0° and 0.213 % at 10°, bounded to [−0.30 %, −0.12 %], and the found passes are
−0.206 % and −0.213 % (694.23 s and 443.62 s by the form; 692.80 and 442.67 s found), within
0.17 ms of the exact rotating-Earth solution.

**Revisit by brute force** on the ground track (`tests/d07-coverage.test.ts`):

| check | reference | bound, fixed first | result |
| --- | --- | --- | --- |
| the refined search against a 1 s brute force, Landsat's 233/16 over Bangkok, 4 days | an independent path | 1 s; the refined distance never more than 1 m farther | met: 8 of 8 approaches, worst 0.499 s; up to 8.0 m nearer, never farther |
| a place 50 km to either side of the track | geometry | 0.5 s, 20 m, the side | met |
| Landsat 233/16, 185 km, by day, 25 longitudes at Bangkok's latitude | USGS, "every 16 days" | ≤ 16 days | met: longest gaps 9.00–16.00 days |
| Sentinel-2A 143/10, 290 km | ESA, 10 days | ≤ 10 days | met: 10.00 days |
| Sentinel-1A 175/12, dawn–dusk, the radar's band to the right, day and night | ESA's 12-day repeat | ≤ 12 days | met: 7.51 days |
| the grid bound: a swath of the track spacing × cos φ | the plan | longest gap ≤ the cycle | met: ratio 1.000000 on the three sun-synchronous orbits (the bound is tight), 0.8646 for 31/2 at 51.6° |
| contact time | `findPassesOf` | the sum 1e-9 s; overhead bound + 1 % | met |

- **Changed after the first run (premises):** the reach was raised from 400 to 1 000 km in two
  cases (two days gave only two approaches); the converse grid check for 31/2 uses a quarter of the
  grid swath, not half, because flown day and night its descending tracks fall exactly halfway
  between its ascending ones.
- **A bug found in review, fixed: one repeat is not a whole number of days** off a sun-synchronous
  plane. A repeat cycle's days are turns of the Earth under the orbit's node; 31/2 at 51.6° repeats
  in 1.966488 days, not 2. Over two solar days its longest gap over Bangkok read 1.4549 days, over
  one repeat 1.4214, and its contact 18.67 against 18.96 minutes a day. The table now uses
  `repeatPeriod`; against twenty repeats the looks are exactly twenty times, the contact a day
  equal to 1e-6, the longest gap within 0.1 s. That 0.1 s was loosened from 2 ms after an 8.5 ms
  result, which is the Julian date's time resolution (40 µs, in which the ground moves up to 19 m),
  not the orbit. Sun-synchronous repeats fall short of whole days by 5.4 ms (143/10), 8.6 ms
  (233/16) and 14.0 ms (385/26).

**The lowest altitude that lasts** (`tests/d07-lifetime-altitude.test.ts`): a bisection over P07's
mean method at a fixed ECSS level, in a worker, stopping at ±5 km. NAPA-2 (10 kg, B 0.0134 m²/kg),
sun-synchronous with the node at 22:30, moderate activity, from 2026-09-21:

| check | bound | result |
| --- | --- | --- |
| a 5-year life | ±5 km | met: bracket 509.96–519.43 km, 514.70 km, in 11 runs |
| P07 run again at the bracket's bottom, middle and top | inside the bracket | met: 4.9938, 5.3569, 5.7634 years |
| lifetime against altitude, 250 to 550 km | strictly rising | met: 0.026, 0.087, 0.260, 0.727, 1.848, 4.240, 9.245 years |
| a life of 1 year, and of 1 + 25 | — | 413.67–418.95 km; 617.36–625.85 km |

The below-range case first asked for 0.001 years at 150 km, which P07 brings down in 4.25 hours;
it now asks for half of that (a premise, changed after the run).

**The inverses** (`tests/d07-inverses.test.ts`): the GSD, aperture, link margin, EIRP and power,
the rate at the margin, the array and the battery go through D06 and O04 and back within 1e-9.
TU Delft p. 200's data volume is exact: 8 Mbit/s for 120 minutes is 57.6 Gbit (7.2 GB), which
needs 96 Mbit/s over a 10-minute pass. THEOS-2's 385/26 orbit comes out 621.081 km at 97.894°
(621.071 km at 97.871° until OE-9 step 2),
against eoPortal's 621 km (±1 km) and the catalogue's 97.91° (±0.1°), the bounds O04's test holds
them to (§5), and the example camera's 13 µm pitch wants f = 16.148 m against its 16.1 m (±0.08 m:
0.05 m for the one printed decimal, 0.026 m for the 1 km). Its worst β, 20.28° on 2027-06-03, gives
a closed-form eclipse of 2 070.62 s against D06's sampled 2 073.16 s: −0.122 %, within 0.5 %.

**D07 against D06, one number one way** (`tests/d07-trades.test.ts`, bounds fixed first: 1e-9 for
closed forms, 0.5 % for what depends on the eclipse): since integration the table reads the
antenna, the receiver and the camera's wavelength from the design itself, so the GSD, diffraction
limit, swath, link margin and the rate at it, the orbit and the Δv available equal D06's to 1e-9.
The eclipse differs by 0.122 %, the array by 0.002 % (0.00001 % since S20 Phase 5) and the battery
by 0.122 %. Landsat's and
Sentinel-2's revisits through a row meet 16 and 10 days; a design made from a row gives the
requirements back within 1e-9 and its revisit within 2 ms; the lifetime and disposal verdicts agree
with P07 at the rows either side of the brackets. **A bug found in review, fixed:** a mission that
asked for no data gave its design 0 W at 0 bit/s, which is −∞ in D06's link budget; it keeps the
template's transmitter now.

**THEOS-2 worked through the page** (`tests/d07-requirements-page.test.ts`; Bangkok, 0.5 m, 385/26
sun-synchronous with the descending node at 10:15, a ten-year life, ECSS moderate, 100 Gbit a day,
a 30° tilt, from 2026-09-30):

- the orbit and camera: 621.081 km and 97.894° (621.071 km and 97.871° until OE-9 step 2), f = 16.148 m, an aperture of 0.833 m (at the
  550 nm wavelength, an estimate), a 10.30 km swath;
- revisit: the longest gap 5.00 days, 7 looks in the cycle; contact 19.1 minutes a day;
- the lifetime searches: the lowest altitude that lasts 10 years lies in 576.3–585.7 km, and 35 years
  in 662.7–671.3 km;
- the design opened on the bench carries the camera the row sizes, so its GSD and diffraction limit
  are the 0.5 m asked (1e-9), and it meets each requirement the row claims: the revisit seen from
  the design's orbit, a 3 dB link carrying the day's data (1e-9), power and battery as the bench
  sizes them; the bench's own P07 run brings it down after 19.44 years, so it lasts its life and
  meets the 25-year rule with its engine; its Δv margin is +34.1 m/s (182.1 of 216.2 m/s);
- run again with OE-9 step 2 (2026-12-22), where the air model of the lifetime had also changed since
  the figures above: 20.93 years, 566.8–576.3 km for 10 years and 662.0–670.7 km for 35,
  a Δv margin of +35.5 m/s;
- the row beside the bench: every figure both give equal to 1e-9 but four, each with its reason:
  the eclipse (2 070.6 s closed form against 2 073.2 s sampled), the array (2.481 against
  2.950 m²) and the battery (533 against 853 Wh), because the bench sized them with every load on
  through the shadow, and the highest rate (28.4 Gbit/s with the template's transmitter against
  87.1 Mbit/s with the design's);
- **since S20 Phase 5 (M-ORBIT-046) both pages size with one function,** `sizePowerOverYear`, and a
  payload that works by day rests in the shadow on both. On THEOS-2 as it flew, the same request and
  date: the array 3.44312 against 3.44311 m² (2e-6 apart), the battery 529.1 against 529.8 Wh
  (0.12 %, the closed form's eclipse against the sampled one). Bound, fixed first: 1 %. **Met.**

**Changed after the first run (a premise):** the row does not claim the GSD met with the template's
camera: its 16.1 m gives 0.5014 m from 621.07 km, a camera ratio of 1.0030, so the row asks for
16.148 m. The template's camera itself misses THEOS-2's 0.5 m by 0.3 %, a finding about the
template.

**The page's estimates of its own time,** corrected in review. With daylight looks off a
sun-synchronous plane each row walks a 60-day window, not one cycle: the page said "about 3 s", and
the table took 10.0 s in Chromium for Bangkok at 51.6° and 5 days (90 rows), against 1.4 s for the
94 sun-synchronous rows. The window now enters the estimate. The lifetime search's estimate,
11 × (0.05 + 0.02 × years) seconds for each life searched, was fitted after four measured searches
(6.6 to 21.0 s) and the test holds it within 0.8–1.25 of them. The aperture chart's crossing is at
h = D·GSD/(1.22 λ), 670.6 km for THEOS-2 at 0.5 m (1e-6 m).

### The flight on screen is the headless flight (T02)

An instructor re-checks a student's flight by flying it again headless, so a live point-mass
flight now flies in whole steps, as the headless loop does ([PHYSICS.md](PHYSICS.md) §2n).
`tests/live-stepping.test.ts`, the criterion fixed before the first comparison: bit for bit
(`toEqual`).

- **Met:** Falcon 9 to the ISS orbit, Electron to LEO, H3 to SSO and Ariane 64 to GTO, each flown
  live twice with random frames, warps, pauses and cut-short frames, equal their headless flights
  and recordings; so does a crewed Soyuz-2.1a aborted by hand at T+60 s, re-flown from the
  journaled step; fast-forwards cut at random, inline and in the worker; and the worker's copy of
  the flight. A deliberate return to the old stepping failed all eight of the file's first tests. In review, separately:
  a Soyuz two-orbit rendezvous with a TORU take-over and hand-back (two seeds, 30 and 144 frames a
  second, docked at T+12 848–12 853 s), Falcon 9 with its booster landing at T+396.0 s, and an abort
  through the worker equal to the inline flight to the landing at T+900.8 s.
- **What changed for a user, measured, not tuned:** before (cc29d57) the orbit at each insertion was
  up to 2.7 km from the headless one with random frames, and Electron moved most at a steady frame
  rate at 1×: its suborbital cut-off perigee 15–21 km, and its parking and target orbits reached
  33–48 s early. Now all are zero.
- **A bug found in review, fixed: lesson 5.2 docked early.** Its end, the docking, closes a 5 s
  step, and the strip had ended the flight 4.87–5.00 s of mission time before the picture showed
  it. A lesson now grades the events the picture has reached; the new test, which fails on both the
  unfixed and the first-fixed code, and Chromium (145 samples in the worker at 1 280 px, 123 inline
  at 375 px) found it graded at the same frame the docking shows.
- **Recorded, not changed:** a six-DOF coast still holds the picture for 10 s at 1× (599 frames
  without a change).

### Instructor mode: the scenario file, the link and the re-check (T01, T02)

`src/lessons/authoring.ts` (the writer), `src/lessons/scenario-link.ts` (the `?scenario=` link) and
`src/lessons/recheck.ts`, `recheck-job.ts` and `recheck.worker.ts` (the re-check);
`tests/instructor-mode.test.ts`, `tests/scenario-link.test.ts`, `tests/recheck-core.test.ts` and
`tests/recheck.test.ts`, with the Chromium half in `tests/browser/journeys/recheck.mjs`.

- **Files.** A lesson file is written at the lowest version every reader of which can fly all its
  lessons: version 1 for catalogue rockets and satellites (the v1 fixture is still written back byte
  for byte), 2 for a case lesson or a rocket of one's own, 3 for a satellite of one's own or a
  design lesson. A version-3 file reads back to the same lessons and is written again byte for
  byte. The results file stays at version 1; its records gain optional fields, which the check
  names when they are missing.
- **The writer:** each criterion kind it writes (how the flight ends, a number within bounds, a
  number the student works out, an event) was graded on a headless flight that passes it and one
  that fails it. Found in review and refused since: a built-in lesson's id (that lesson was dropped
  from every catalogue, and the link opened lesson 1.1), a range whose lower bound is above its
  upper one, a negative tolerance.
- **The link.** Lesson 1.1 alone is 3 470 characters, a lesson written on the page with short texts
  1 248, the two-lesson version-1 fixture 6 536 and every built-in flight lesson together 52 837.
  The links are offered up to 8 000 characters; past that, the file. The test's 2 % band on these
  lengths was set after measuring them.
- **A live flight re-checks exactly.** Lesson 1.1 flown with random frames and warps and an Abort
  pressed by hand re-checks bit for bit (criterion fixed before the run: exact); without its journal
  the Abort record differs. Lesson 5.2's TORU take-over and hand-back, given again at their journaled
  times, give the same events and state. In review, every one of the 14 point-mass built-in lessons
  and three of one's own (a communications copy to GEO, 38 636 steps to T+177 204 s; a polar
  Falcon 9 copy; lesson 5.2's docking) re-checked "match" in Node bit for bit.
- **A record made before T02** has no grading time, no instant on screen, no journal and no build,
  and the check names what it lacks. Re-flown without them, lesson 1.1 stopped at the first step the
  flight had ended at, 13.75 s before the real grading time, its speed there 0.021 m/s off when T02
  was built. Such a record is "cannot re-fly: incomplete" when its numbers come out different, not
  "differs", since a difference proves nothing about an edit, and a match when they come out the
  same: since the orbit is read at the flight's end (below), the test's two records match, while the
  same records as a build of that age kept them, read at a late frame, are incomplete
  (`tests/recheck-core.test.ts`). A record that names its build but lacks one of the others is not
  excused, since every build that writes the build writes all four (a review fix): any difference is
  "differs". Like any record it matches when its numbers come out the same, though the header of
  `src/lessons/recheck.ts` still says such a record differs (found in the grade-at-end review).

**Node against Chromium.** The engine tolerances were fixed in `tests/recheck.test.ts`'s header on
2026-09-30, before the first Chromium run: the plan's (0.01 km on the apsides, 1e-4° on the angles,
0.01 m/s on Δv, 0.01 s on times, 1e-4 kPa on max-Q, 1e-5 g on max-g) and, for the measures it did
not list, values derived in `src/lessons/recheck.ts` (the period 1e-3 min, the speed 1e-5 km/s, the
eccentricity 2e-6, the docking hour 3e-6 h, the crew's peak load 1e-4 g). A test holds each to at
most a hundredth of the tightest tolerance a built-in lesson gives its measure, and the journey to
the same table. The fixtures (`tests/fixtures/recheck/`) were written once by
`scripts/recheck-fixtures.ts` in Node and are read as text, never as a snapshot: a borderline pass
0.0004 min inside its period band, a clear fail (20 t on a rocket that takes 17.5 t there), and a
clear pass with an Abort journaled at T+60 s.

| run | grading time reached | Δv left | period | other values |
| --- | --- | --- | --- | --- |
| first run, Node 22.22.2 against Playwright's Chromium (2026-09-30) | 1.4e-12 s | 1.4e-11 m/s | 3.8e-13 min | event times and the crew's peak load 0 |
| after the design lessons (2026-10-01) | 1.36e-12 s | 1.36e-11 m/s | 3.8e-13 min | the design measures 0 |
| after grading at the end (2026-10-01, as its report gives it) | within about 1e-11 | within about 1e-11 | 3.6e-13 min | every value within about 1e-11 |
| run again for this section, at 120a4f0 (2026-10-01; 6 records, 4 match and 2 borderline) | 1.36e-12 s | 1.36e-11 m/s | 3.55e-13 min | event times, the crew's peak load and every design measure 0 |

The `Math.*` functions can produce different last bits in these engines.
For these historical runs the step counts, statuses and verdicts were equal.
The current comparison is below.

| 13 December 2026, Node 22.23.3 vs Debian Chromium 154 | Grading time reached | Δv left | Period | Same status and grade |
|---|---:|---:|---:|---|
| W-L, committed data | 6.594e-11 s | 3.616e-10 m/s | 2.586e-12 min | 6/6 |
| Same source, refreshed data | 4.638e-11 s | 1.766e-10 m/s | 4.263e-12 min | 6/6 |

Both comparisons **miss** the maxima of 1.4e-12 s and 1.4e-11 m/s that
[Task 4](development/plan/S20-WL.md) takes from the first row. Both remain
within the original tolerances in the per-field test (0.01 s and 0.01 m/s
respectively). Neither comparison changes a limit. The calculation was
run directly in the two engines, with the held classroom page left disabled.
On the committed snapshots there are three matches, two borderline and
one different record. With fresh data the two `class-leo` records move
to “differs”, leaving two matches, one borderline and three different.
Both engines see this change. All six pass/fail results remain the same.
These old submissions carry no version stamp for their data, so the absence
of a `dataDiffers` note cannot establish data identity.

The [controlled comparison](development/reports/W-L-engine-comparison.md) reproduces the
historical maxima to their published precision on the old source with Chromium 141.
W-L exceeds both limits even with that browser. Browser distributions with the same
version number also differ. In the two affected W-L records the discrepancies in time
and Δv vanish when an isolated diagnostic substitutes Node's result for a mathematical
operation only on identical operands. The table above reports native results before the fix.

The owner's follow-up requested correction and closure of 2B. The two measured
flight differences are now **0 s and 0 m/s** on each dataset with Node 22.23.3 and
Debian Chromium 154.0.8037.57. The [T02 check](../tests/fixtures/astro/evidence/wl-compare/README.md)
now enforces both raw limits and the S07 relative design limit of 5.4e-15.
The largest relative design difference was 2.9084e-15 on refreshed data.
The signed fixtures and every grade threshold are unchanged.

- **A cross-engine bug found in review, fixed.** Re-checked in Chromium, a two-day flight to GEO
  recorded in Node was graded one 30 s step late and still said "match": Chromium's clock reached
  the grading boundary 2.1e-8 s early, the 1e-9 s window missed it, and the re-fly took 38 637 steps
  against 38 636. Journaled commands used the same window. The window is now 10 µs (no step is
  shorter than 1e-4 s, so it still holds one boundary at most), and a re-fly that stops more than
  0.01 s from the grading time shows "differs". After: equal step counts, the grading times
  2.1e-8 s apart, the values within 2e-11.
- **End to end in Chromium:** a `?scenario=` link carrying a rocket and a satellite of its own,
  opened in a fresh browser, flown live in the page's physics worker with its locks held; the
  record kept the grading time (T+3 237.820127826364 s), the instant on screen (3 225.05 s), the
  commands and the build; re-checked in Chromium, "match"; the same results file re-checked in
  Node, its checksum holding, "match", the grading time identical.
- **Also found in review, fixed:** one record with a broken criterion stopped the whole class's check
  (it now shows "cannot re-fly" and the rest are checked), and a recorded verdict went into the CSV
  raw, so a hand-edited `=HYPERLINK(…)` became a formula (it is escaped now).
- **Not covered:** six-DOF flights are not re-flown (minutes each), nor are case lessons; time drift
  beyond two days is not measured, and TORU commands were not re-checked across engines. The
  checksum on a results file shows an accident, not a forgery: anyone who edits a file can work it
  out again, and a student who deletes the four new fields makes an edited record look like an old
  one ("incomplete").

### Design lessons and their re-check (T01, T02)

A design lesson (`src/lessons/design-lesson.ts`, the lesson file's version 3) is graded on the
satellite model's figures for the design handed in, at the date and ECSS level the lesson fixes, by
fourteen measures (`sat.mass` to `sat.torquerDipole`). `tests/design-lessons.test.ts` has a pass and
a fail for each measure; `tests/recheck-design.test.ts` and the journey re-check design records.

- **The engine tolerances for designs** were fixed on 2026-10-01 before the first comparison
  (`DESIGN_ENGINE_TOLERANCE`, each argued in `src/lessons/recheck.ts`): 1e-9 relative for closed
  forms (the plan's); 2e-4 min for the sampled eclipse (edges bisected to 1 ms, ten edges' worth);
  1e-7 day for the revisit (a look refined to 1 ms, kept to the Julian date's 40 µs); 1e-6 relative
  for the data a day; 0.1 % for the lifetime (the plan's); the 25-year flag exact.
- **Node against Chromium, measured in October 2026:** 0 on every design measure of the fixtures'
  designs (two lessons with their design date 2026-10-05: a pass, a fail, and a borderline record
  whose array is the need × (1.1 + 2e-11), on its 10 % bound). S20 Phase 5 changed the array's rule
  and built the pass and the fail again in Node. The journey that repeats them in Chromium is held with
  the teaching tools; on 2026-12-30 the built app's re-check worker was run on them in Chromium instead
  (`tests/browser/t1/worker-digests.mjs --wl`) and gave 0 on the two designs again (and 4.2e-15 relative
  on the third design's lifetime).
  In review, 8 more designs on all 14 measures in the production
  build: 0 for the revisit, the data a day, the eclipse, mass, power, battery, link, GSD, wheel and
  torquer; at most 2.2e-15 relative for the swath, 5.4e-15 for the lifetime and 9.6e-16 for the Δv
  margin. The implementer's "0 on every measure" therefore held for the fixtures' designs only. The
  flight records came out identical bit for bit when the design records were added.
- **Written after the first run, and said so:** the 25-year flag is borderline only when the
  lifetime is within 0.1 % of the limit (the first run found the flag borderline at its own exact
  bound with tolerance 0); no tolerance changed. Two test setups were changed after their first run:
  the lifetime case moved from ECSS low to moderate (the satellite was still up after 28 years at
  low), and the revisit case to a 1 cm lens and a 7-day bound.
- **The example lesson** (`public/lessons/napa2-power.orbitlab-lesson.json`): NAPA-2 starts with a
  +6.8 % margin, its battery drawn 13 %, its longest eclipse 35.14 minutes; with 0.08 m² of cells
  the margin is 25.7 %. Its first hint said the margin grows in proportion to the cells' area; it
  does not ((1 + margin)/area is 15.708 per m² at every area, so 10 % needs 0.07003 m²: 0.0701 m²
  gives 10.11 % and 0.0700 m² 9.96 %), and the hint was corrected in all three languages in review.
  Since S20 Phase 5 the same design starts at +3.8 % and needs 0.0721 m² for 10 %; the brief and the
  hint say "under 4 %" and "about 4 %", and the test holds the start between 3.5 and 4 %.

### Grading the orbit at the flight's end (T01, T03)

> These are the original T01 and T03 measurements. W-L keeps the time of the
> measurement and changes which orbit the two transfer exercises ask about.
> See the current [grading evidence](#regression-references-and-lessons) below.

A live page grades a flight at the first frame that shows its end, and under time warp that frame
can come minutes late, when a transfer orbit's osculating elements have moved. Since 2026-10-01
every event carries the state its step left the flight in, with the impulse a shut-down engine's
tail-off still gives added along the thrust axis (`SimEvent.state`), and the orbit measures and hooks
read the end event's (`src/lessons/measures.ts`, `tests/lesson-grading-end.test.ts`;
[PHYSICS.md](PHYSICS.md) §2n).

- **Why:** on lesson 12.1's transfer orbit the head's semi-major axis is 9.07 km higher 136 s after
  insertion and 16.52 km higher 301 s after, and its speed falls from 10.19 to 9.89 km/s. The
  telemetry could not say the end state: its last sample before insertion is mid-burn (apogee
  34 888.65 km at T+549.14 s), and the next comes 135 s later. In Chromium the page graded 12.1
  1 485 s late, and read the end's a, 24 361.73591902372 km, bit for bit Node's; the planned
  answers failed and the reached ones passed.
- **Read at the end,** 12.1 and 14.2: a 24 361.74 km, e 0.727873, the period 630.70 min, the speed
  10.1896 km/s at 254.76 km (perigee 251.34 km). Vis-viva from the event log's 251 × 35 716 km gives
  10.1929 km/s, 0.0033 km/s away. The planned orbit's a is 34.4 km off, and fails at every 5 s from 0
  to 900 s after insertion (a test).
- **Bounds:** the new tests compare grades with no tolerance, fixed before the first run; the single
  "end state within 1 km of a" bound was set after measuring 0.55 km, and says so. Giving the
  tail-off at once, not over its 1.25 s, leaves the end within 0.55 km of a, 0.022 min of period and
  0.22 m/s of speed of the head after the tail-off on the transfer orbit, 0.006 min on lesson 5.3,
  0.018 m/s on 13.2 and 0.016 m/s on 1.1. The last is above the re-check's 0.01 m/s, which matters
  only for records from earlier builds; those re-check as differing on any orbit value graded late.
- **The re-check's fixtures were regenerated** for it, once: only class-leo's period moved
  (94.61590580531123 → 94.61454955970703 min expected), the typed answer still 0.0004 min inside its
  band. Every status, verdict and grading time is the same; the results file's checksum changed.
- **Found in review:** `tests/rigid-replay.test.ts` compared a command's whole event and broke when
  events gained a state; it now also checks the state at that instant.

### The lesson packs (T03)

> The numerical examples here describe T03 before W-L. For the current A1,
> R2, P1 and P6 results, see [the W-L measurements](#regression-references-and-lessons).

Five packs ship as lesson files under `public/lessons/packs/`, written from their sources
(`src/lessons/pack-sources/`) by `scripts/lesson-packs.ts`: IPST basic science (M.5–M.6), IPST
Earth, astronomy and space (M.6), IPST additional physics (M.4–M.6), the Royal Thai Air Force
Academy's cadets, and Russia's speciality 24.05.06. They hold 17 lessons of their own (11.1–15.4)
and list built-in lessons by reference. The roadmap validates T03 by the owner's review, which has
not happened: every pack is marked `reviewed: false`, and the page says it is a draft.
`tests/lesson-pack-format.test.ts`, `tests/lesson-packs.test.ts`, `tests/lesson-packs-design.test.ts`
and `tests/heavy/lesson-packs-sixdof.test.ts`:

- **The files** are what their sources write; each reads with no issue at the version its lessons
  need (version 3 for the four packs with a design lesson); every text is in all three languages,
  the Russian and the Thai in their own scripts; every code is of a known kind; no pack lesson takes
  a built-in id. Before the design lessons, the reader at d9d00c3 read all five with no issue and
  gave the same lessons without their codes; a copy older than Phase 4 now says the four version-3
  files are newer and keeps their flights. A pack lesson's record re-checks to "match" from the packs alone, with no lesson
  file opened, and so does a pack design record.
- **The worked solutions,** each point-mass pack lesson flown headless as solved, pass, and a
  typical wrong answer or wrong flight fails. The tolerances are the research's, fixed before any
  flight, but two, set after seeing the flight and said so in the test: lesson 13.1's period, ±5 min
  where the research had ±2 (the flown 1 432.1 min and the textbook sidereal day, 1 436 min, both
  pass; 24 hours fails), and lesson 15.2's navigation bound, 1 500 m (the worked flight's error plus
  25 %, rounded up: first 773 m, 966 m, so 1 000 m; since the IMU's turn-on bias stays for the
  flight 1 184 m, 1 480 m, so 1 500 m). Lesson 14.2 also grades the perigee speed (±0.02 km/s),
  which the pack added to the research's R2. For a while 14.1's period and 14.2's semi-major
  axis were widened (to 0.4 min and 20 km) and the speed dropped, while the grader read the orbit
  at a late frame; since it reads the end they are as the research set them, and the worked
  answers pass however late they are graded (up to 1 000 s on the transfer orbit, anywhere on the
  next revolution of the circles).
- **Flown headless, in review:** 11.1 peaks at 4.588 g, Falcon 9's 45 m/s² limit, with max-Q at
  50.1 s; 11.2 reaches 418 × 418 km; 12.2 and 14.1 reach 599 × 599 km at 97.787°, the node 0.19° off
  in the window, 0.31° launched 120 s late (passes) and 0.81° at 240 s (fails); 13.1 a 35 709 km
  circle with a period of 1 432.1 min, inserted at T+80 386 s (22.3 h; 1 t of payload, which comes
  closest to the geostationary height, where 1.5–2.5 t end at 35 649–35 660 km); 13.2 548 × 550 km
  at 53.00°. The figures the briefs quote (orbital speeds and periods, the sun-synchronous
  inclination, the geostationary period, local mean time at Kourou and Bangkok) were worked again
  by hand.
- **Six-DOF** (heavy, 3 tests, 345.7 s; 335 s and 398 s in reviews): at max-q Soyuz's autopilot has
  a phase margin of 46.1°, a gain margin of 36.7 dB and a crossover at 2.84 rad/s (15.1); the
  navigation error at the third stage's cut-off is 2 951 m as set, 773 m with the star tracker,
  388 m with a navigation-grade unit, 4 740 m with a MEMS unit and the star tracker, 3.2 m with
  GNSS (15.2); with the FDIR on, unit 1 is voted out at 89 s and the vehicle reaches orbit, with it
  off the vehicle breaks up at 46 s (15.3). Since the IMU's turn-on bias stays for the flight
  (2026-10-17, the owner's option (ก); PHYSICS §2h) 15.2's flights give 3 357 m as set, 1 184 m
  with the star tracker, 360 m with a navigation-grade unit, 13 018 m with a MEMS unit and the
  star tracker and 3.1 m with GNSS (2 923, 989, 382, 11 000 and 3.2 m just before it): the star
  tracker's flight was over the 1 000 m bound, and the bound is set again by its own rule, the
  worked flight plus 25 %, rounded up: 1 500 m, which the star tracker and the navigation-grade
  unit hold and the tactical unit alone and MEMS with the star tracker do not (the
  [report](development/reports/argon4-fu-imu.md)'s question 1, option (ก), which the owner chose
  in chat on 2026-10-17, verbatim "IMU1 ก"; [DECISIONS](DECISIONS.md), "Decided 2026-10-17
  (Argon4 follow-up questions, chat)"). With the 1 500 m bound the heavy file passes, 3 of 3
  (313.3 s) on that earlier run. The later W-L decision 12.ก retains the 1 500 m limit. On the
  ascent planned on the whole burn (2026-12-25) the star tracker's flight, 1 558 m since W-L, came
  inside the bound again at 1 442 m. With Soyuz's core on Starsem's own pitch and its insertion
  13 km lower (the same day, §3) it is at 1 214 m, and the lesson's debrief says so.
  Lesson 15.3 flies
  uncrewed, against the research, because a crewed failed flight ends in the escape system's
  landing, which the grader does not end.

**The packs' design lessons** (T03b). Each fixes its design date (2026-10-01) and ECSS level
(moderate) in the file, so no lifetime is run and the grade reproduces on any day. Their bounds were
fixed in the sources before the first test run; the worked designs were chosen from a probe of the
model's figures first, and the tests say so. Each start design fails, the worked design passes, a
wrong change and a lock-breaking change fail:

| lesson | task | start | worked design |
| --- | --- | --- | --- |
| 11.4 (B6) | a communications satellite at 119.5° E: link margin ≥ 3 dB | 20 W: −3.10 dB | 100 W: 3.89 dB (81.5 W is the least that passes) |
| 13.3 (P5) | NAPA-2's torquer dipole at most a third of an example coil's 0.06 A·m² | 0.0243 A·m² | a 0.01 A·m² residual dipole: 0.0143 A·m² |
| 13.4 (P6) | THEOS-2 class with a 550 W payload: margin ≥ 0 %, depth ≤ 30 % | 3.5 m², 1 200 Wh: −40.7 %, 42.7 % (−42.3 %, 42.4 % since S20 Phase 5) | 6.5 m², 1 800 Wh: +10.2 %, 28.4 % (+7.2 %, 28.2 %) |
| 14.3 (R6) | a 6U with a 1 mN·m·s wheel and a 50 Mbit/s downlink: wheel over need ≥ 1, link ≥ 3 dB | 0.86, 2.41 dB | a 0.01 A·m² dipole and a 10 cm dish: 1.46, 18.66 dB |
| 15.4 (S6) | the Earth-observation class: wheel over need between 1 and 2, from 4, 8, 16, 32 N·m·s | 25 N·m·s: 4.17 | 8 N·m·s: 1.34 (only 8 passes) |

Re-derived by hand in review: B6's beam 21/(f·D) = 3.89°, its slant range at 10° 40 587 km and its
free-space loss 206.2 dB at 12 GHz; P5's field at the pole, 2 × 7.8e15/(6 898 km)³ = 47.5 µT; P6's
battery drawn 800 W × 34.55 min / 0.9 = 511.9 Wh, 42.7 % of 1 200 and 28.4 % of 1 800 Wh; R6's
wheel need 0.707 × 1.153e-6 N·m × 5 721.5 s / 4 = 1.166 mN·m·s; S6's gravity gradient
5.49e-3 N·m, 23.9 times the magnetic torque, the dipole 127.1 A·m² and the momentum 5.99 N·m·s.
One setup was changed after its first run and says so: B6's "slower stream" first divided the rate
by 4, which leaves 2.92 dB and fails on its own; it divides by 5. **Found in review:** R6's hint said
halving the dipole "nearly halves" the torque; the magnetic part is 0.82 of it, so halving takes
41 % off, and the hint and a test now say so. **A finding about the bench:** B6's link is reckoned
at the edge of coverage, 10° up (40 586 km); Bangkok sees the satellite at 62.7°, about 36 400 km
away, which would add about 0.95 dB. S6 passes any wheel from 5.99 to 11.98 N·m·s, not only the 8
of the series.

**A storm on the Long March 5B case** (B5, lesson 11.3, and built-in 6.2, `tests/case-worksheets.test.ts`).
The sheet now predicts the stage of Tianhe's re-entry twice more, with indices fixed before
running: the flux F10.7 = 75 (GFZ's mean over 29 April–8 May 2021 is 72.63, rounded to 5), and a
quiet field, Kp 1 (Ap 4), or a strong storm, Kp 7 (Ap 132, NOAA G3), held the whole time, which makes
the storm figure an upper bound. Quiet 9.27 days, storm 6.99 days, the Sun as measured 9.32 days:
the question's answer is 2.29 ± 0.05 days. The quiet run within 5 % of the measured one, fixed
before, is met (0.995). The storm's 6.99 days falls outside the agencies' ±20 % window
(7.45–11.18 days), and the debrief says so. In review the two fixed-index predictions became
recorded constants (9.273177 and 6.985586 days): they had run on the page's main thread whenever the
sheet was built, 686 ms on top of the 519 ms already there; the test runs them again and holds the
constants within 1e-6 day.

### The bundle budget

`scripts/bundle-budget.mjs` holds each group of the build to a ceiling in `budgets.json`
(`tests/bundle-budget.test.ts`). Ceilings only ratchet down; a raise names its reason in the file,
beside the group, and is set at the measured size plus 2 %. Phase 4 raised these, each with its
reason recorded:

| group | measured at each raise, kB | ceiling now | at 120a4f0 | why |
| --- | --- | --- | --- | --- |
| `index-*.js` | 4 191.5 (stage 2), 4 406.4 (stage 3a), 4 509.7 (stage 3b) | 4 600 | 4 514.5 | the satellite designer and bench; instructor mode's two pages, D07's page and its charts, **Fly it** for a satellite; the design lessons, the packs' page, the verdict before the click and plural counts; and about 315 + 330 new keys in each of the three dictionaries, which every chunk importing `src/i18n` carries |
| `index-*.css` | 144.9, 156.8, 161.6 | 165 | 161.8 | the satellite pages, the writer, the check and the requirements page, the design-lesson strip and the packs' chips |
| `ratings.worker`, `readiness.worker` | 1 891.1 and 1 899.8, 2 005.9 and 2 014.5, 2 048.7 and 2 058.0 | 2 090, 2 100 | 2 049.3, 2 058.6 | the dictionaries again: these workers write the verdict's text through `src/config/verdict.ts`, so each new key costs three times. The last raise was for T03b's four storm keys; the readiness worker stood exactly at its ceiling before them |
| `flight.worker` | 537.2 | 548 | 537.2 | every event carries its end state (grading at the end) |
| `recheck.worker` | seeded at 737.8, then 837.5 | 855 | 840.4 | the simulation, the built-in lessons and the grader, then the satellite model, the coverage search and P07's run for design records; no dictionaries |
| `lifetime-altitude.worker`, `requirement-trades.worker` | seeded at 119.2 and 133.1 | 122, 136 | 119.4, 133.3 | D07's two workers, first imported by its page |
| precache | 13 959.6, 15 408.9, 17 545.8, 17 993.6 | 18 354 | 18 116.0 | the chunks above and the new workers, precached for offline use as every worker is; the merge with PR #55's 4 096 × 2 048 Earth maps (about +2 100 kB of textures); the five pack files and the example lesson |

The tracks reported their overruns and the raises were made at the stages' gates, but two: the
re-check of design records raised the re-check worker's ceiling in its own commit (d96b893, from
753 to 855 kB), and T03b the two verdict workers' for its own keys (29e353e). On stage 3a's base the budget already failed (the
index chunk 4 191.5 kB against 4 065), stage 2's growth not yet raised for. At 120a4f0 the build is inside every ceiling (`npm run budget`, 2026-10-01).

### The screens

The pages format the cores' output and re-derive no physics. Each track walked its pages in
Chromium (Playwright, software rendering, the fonts blocked, nothing let off the device) in English,
Russian and Thai at 360, 375 and 1 440 px: the satellite designer and its six bench tabs, **Send to
Orbit** and **Fly it**, the requirements page with a run, a Stop and a row opened, the scenario
writer and the check page with the fixtures, design lessons from their desks to the hand-in, and
every pack. The last passes had no sideways scroll of the page, no page or console errors and no
request leaving the device. The walks found and fixed, among others: a page error when the array
box was emptied with wings on, the five lesson tabs wrapping to three rows on a Russian phone,
numbers parted from their units, Russian decimal commas, a case's data breaking figures mid-number
on a phone, cut menus in the writer, and wording the reviewers read in Russian and Thai. A native
speaker has still to read the Russian and Thai of Phase 4.

## 10. Re-running

### The propellant the FAA prints for Falcon 9 and Falcon Heavy, and a kick of 3.2° (2026-12-30)

Three numbers of the vehicles' data move, and one of Falcon 9's guidance.

| | before | now | from |
| --- | --- | --- | --- |
| Falcon 9, first stage's propellant | 410 900 kg | 409 583 kg | FAA, environmental assessment of June 2020 (PDF p. 31): both stages less the second |
| Falcon 9 and Falcon Heavy, second stage's | 107 500 kg | 105 664 kg | the same page |
| Falcon Heavy, each core's | 410 900 kg | 408 989 kg | the same page |
| Falcon 9's own kick | 3.0° | 3.2° | chosen here, below |

Why the masses were wrong, and how the ascent that Launch designs stands beside 73 more webcasts, is in [S20-LV](development/plan/S20-LV.md) §20 to §22.

- **The kick.** On the new masses a six-DOF Falcon 9 with 0.5 to 1.3 t, its first stage flying back to land, swung its nose 7 to 8° after staging (3 to 4° before). At 3.2° it swings 1.5 to 3.6° and the
  stage still comes down on its landing zone. Falcon 9's kick is its own guidance's; the ascents Launch designs choose theirs, and three of the exam's flights flown again at 3.2° are the same to the bit.
- **The five webcasts of §2.** Rows that agree, of 66, before and now: point mass 54 and 55 at the thrust of 2018, 52 and 51 at full thrust; six-DOF 56 and 56, 50 and 52.
- **What they carry.** Falcon 9 on its own guidance to a transfer orbit, expended: 9.3 t before, 9.3 now; Falcon Heavy to 200 km, expended: 61.0 and 60.3 t (S20-LV §20 has the table).
- **Falcon Heavy with its boosters coming home carries more, not less:** 31 t to 500 km (28 before) and 27 t to the station's plane (24 before); 30 and 26 t since its core flies at 50 % (below). Its boosters leave the second stage low and slow, where it climbs on a
  thrust little above its weight, and 1.8 t less to lift is worth more there than the propellant it lost. Expended, or with a light payload, it is the other way round.
- **Records taken again**, each for these four numbers alone: the fleet's fingerprints and the identity of the vehicles' data (D01), the six-DOF and flexible-body fingerprints of the two rockets, the
  assessment's reference flights, the re-check's fixtures with the two digests of their browser jobs, and the figures of the lessons, the readiness verdicts and the integrator's convergence that fly them.
- **The placement test** asks for two readings of its recorded Falcon 9 flight: max-Q 22.78 kPa (22.61 before) and the first cut-off at T+158.5 s (158.4). Its bank is revision 5 for that, so a test
  taken before keeps its score. Its texts follow the flight: max-Q at T+55 s, the fairing at T+192 s, the second cut-off at T+492 s.

### Falcon 9 with a GPS satellite, a crew or a rideshare (2026-12-31)

The ascent Launch designs for Falcon 9 reads the kind of payload now. No vehicle's data and no vehicle's own guidance moves, so no recorded flight does. [S20-LV](development/plan/S20-LV.md) §23 has the findings, the terms written before sixteen closed flights were opened, and the one term that failed.

| Second cut-off, or height | real flight | before | now |
| --- | --- | --- | --- |
| Crew-12, back to land: second cut-off | T+532 s | T+510 s (own guidance) | T+532 s |
| Crew Dragon's first-stage cut-off, back to land | T+144 to 149 s | T+134 s | T+146.5 s |
| Transporter 14 at T+300 s | 173 km | 128 km higher | 5 km lower |
| Starlink, median second cut-off on three spent sets | T+519 to 530 s (SpaceX's press kits) | T+518.5 s on two of them | T+519.7 to 520.6 s |

- **Crew Dragon is designed for.** Until now a crew flew the vehicle's own guidance. It still does on the way to a docking, and on every other vehicle. To the 420 km of the station's orbit it is left at 200 km first, as before.
- **Not mended:** the height of a Starlink flight stays 1.9 % off. One long burn with a light satellite climbs too steeply (NAOS, CSG-3). A cargo Dragon climbs harder than the model (CRS-32, CRS-34).

### Falcon Heavy's core at 50 % beside its side boosters (2026-12-31)

On the FAA's propellant the six-DOF Falcon Heavy no longer took 24.0 t, 90 % of its rating, to a transfer orbit: the second stage ran dry with the apogee 1,340 km low, some 25 m/s short. The point mass got there with 34 m/s left. The
heavy run 52950208666 on `7f59690a` found it, the one case of 493 that failed. On the magazine's propellant the same flight had 23 m/s to spare.

| Falcon Heavy | before | now |
| --- | --- | --- |
| Core's throttle from T+20 s to the side boosters' separation | 55 % | 50 % |
| Highest pitch above the airflow | 15° | 16° |
| 24.0 t to a transfer orbit, six-DOF: Δv left | none, off target | 26 m/s |
| Arabsat-6A, side boosters' and core's cut-off (150 and 211 s planned) | T+134.3, 183.8 s | T+133.5, 189.2 s |
| Its drone ship (967 km flown), point mass and six-DOF | 1,181 and 1,255 km | 1,193 and 1,267 km |
| Most to 500 km, 420 km and a transfer orbit, expended | 56.9, 54.9, 24.3 t | 57.4, 55.2, 24.7 t |
| Most to 500 km with its boosters coming home | 31 t | 30 t |

- **Why the core.** SpaceX prints no level. The cut-off times NASA gives for four flights fit a core at 35 to 46 % (below, 2026-12-25), so 50 % is nearer to them than 55. At 40 % the side boosters miss their landing zones by 6 km with 28 t, and by
  24 km with 36 t and the core expended.
- **Why the pitch.** The core at 50 % alone brought what the vehicle takes to 500 km with its boosters home down to 26 t. One degree more gives it back but for a tonne. With 17° nothing is lost there, but Arabsat-6A's ship is past 1,200 km.
- **What was tried first.** A kick of 5° for six-DOF alone mends the flight too, and in calm air all three cores land. In the app's crosswind a side booster then comes down 2.9 km off with 6.5 t, where 4.5° lands both.
- **What it costs.** With 45 t to 500 km and the core expended, the side boosters come down 116 and 120 m from their landing zones from SLC-40; with 42.5 t they land. In crosswind with 28 t one of them comes down 490 m off, 19 m before; with 6.5 and
  15 t the worse of the two is 21 to 24 m off (17 to 33 before) and the core some 100 m off its ship, as before.
- **Against Arabsat-6A's timeline** (§4) one row more agrees in both models, the second stage's ignition: T+200.2 s, 222 ± 22.2 planned.
- **Records taken again:** Falcon Heavy's two fingerprints, the identity of the vehicles' data (D01), the stage table's burn of its core alone (59 to 66 s) and the readiness verdicts with its boosters coming home. No other vehicle moves.

### An element set's error rated by the object's own history (2026-12-29)

No flight changes. The new estimate (§6, R04) changes the figures of **How far off it may be**, the passes' timing at Engineer, the starting figure of growth in **Position uncertainty**, and the odds in
**Close approaches**; which approaches are found, when and how near stays. `tests/uncertainty.test.ts` held the growth of 1.5 km a day and holds the new one now; `tests/fixtures/i18n/eo-i18n-1.json` was taken
again for 22 texts in each language: 18 new, three reworded and one gone.

### Falcon 9's search in still air, and an engine lost (2026-12-29)

These came up when Phase 4's last changes were put together, some of them on work that is not merged yet. They are no part of Falcon 9's exam (S20-LV §18) and leave it where it stood: 1.94 and 2.02 % on its 21 flights, four of which were flown again on the finished code and are the same to the last figure.

- *A search in still air.* An ascent whose turn is stored (`STORED_TURN`, `src/data/insertion-practice.ts`) is a programme. It is searched in still air now and flown with the stored turn in the mission's wind; it was searched in that wind before. Only the six-DOF feels a wind. In the 40 s after the cut-off the nose turns by 7° with 5 t, 10° with 16.5 t, 8° with 1 t and 24° with 3 t back to land, in calm air, crosswind and shear alike.
- *Dispersed flights.* 5 t from the Cape to 500 km at 28.6° and 16.5 t to 279 km at 53.2°, in the app's crosswind and in the wind that changes with height, 12 draws each: all 48 end on their target.
- *The end of the pitch-over.* It lasted until the velocity over the ground had turned by its angle, which a head wind puts off. It ends at the first speed of the stored turn now, at the latest. A nominal flight in still air ends it before that, so none moves. Westward out of Vandenberg, in crosswind or shear, it ends up to 1.4 s earlier than it did, and the height at T+140 s stays the same to 0.1 km.
- *One engine out.* The first stage's throttle was a share of the engines left, so eight engines gave eight ninths of it. The others make it up now, up to full thrust. On main 16.5 t with an engine lost at T+40 s fell short of their orbit, by the free turn and the throttle together: with the turn stored they reach it even at eight ninths, and the thrust made up leaves them more to spare. With the engine lost at T+1, 5, 10, 15, 20, 30 or 40 s and 5, 10 or 16 t to a drone ship, 21 of 21 flights reach their orbit as a point mass, and 6 of 6 in six-DOF (5 and 16 t).
- *Another pitch-over* from the auto-tuner or through WebMCP drops the stored turn, as one set by hand did already; the design's own keeps it.

`tests/ascent-design.test.ts` and `tests/mcp.test.ts` hold these; of the dispersed draws they fly one (seed 7, run 1). Two guards have no mission that needs them and so no test: a six-DOF flight whose nose ends up pointing backwards is refused, and the search is made in the mission's own wind where the stored turn misses.

### A forecast that threw on a revolution's last step (2026-12-29)

The unit suite's tuning of every vehicle stopped with "Invalid apsis root time tolerance" on Electron with 150 kg, on a branch with work that is not merged yet. The fault is older than this work and no vehicle's own. A burn is planned on the lowest and highest point of the revolution after it (`physicalApsides`, `src/physics/rigid/orbit-prediction.ts`), sampled in steps of 30 s and more, and the last step is whatever the others leave. Here that was 5.3 µs, the lowest point was at its end, and the search that refines it refuses a step shorter than its tolerance of 10 µs. The error left the planner and would have ended the flight. A sample that close is now taken as it is. No flight that ran before changes. `tests/rigid-orbit-prediction.test.ts` holds the state that threw.

### Angara-A5 without its upper stage, and the Δv left (2026-12-28)

The new vehicle (§4, F20) moves no other: the 21 there were have the same figures (`tests/d01-vehicles-identity.test.ts` compares them with the fixture recorded before). The Δv left, which now counts a core throttled
back beside its strap-ons, moves Angara-A5's and Falcon Heavy's readout from the pad to the strap-ons' cut-off. All 222 rows of the fleet fly as before to the last bit, and in the 21 of these two vehicles the readout is the only recorded
figure that differs. It also moves the planner's choice between a first orbit of 200 × 200 km and one that already reaches up to the target, and there flights do change:

| vehicle | to | payloads whose first orbit is now the higher one | what it changes |
| --- | --- | --- | --- |
| Angara-A5 / Briz-M, Plesetsk | 500 km | to 550 kg | the same orbits, with 7 or 8 m/s more left |
| Angara-A5 / Briz-M, Vostochny | 500 km; 420 km; 550 km at 53° | to 1,300 kg; to 1,550 kg; to 1,100 kg | the same orbits, with 5 to 19 m/s more left to 500 and 550 km and 18 to 27 less to 420 km; some payloads from 1.0 t on arrive 1.4 to 1.7 h sooner |
| Falcon Heavy | 500, 420 and 550 km; transfer and geostationary; GPS; sun-synchronous, which the panel refuses from its two pads | 49.5 to 54 t, 47.5 to 52 t and 47 to 51.5 t; 43 to 48 t; 41 to 45 t; 41 to 45 t | of 192 flights 23 move; none gains or loses its orbit, and the Δv left differs by 9 m/s at most |
| Falcon Heavy, its boosters coming home | the same | 27 to 32.5 t, 26 to 31 t and 25.5 to 30.5 t; 23.5 to 28.5 t; 22 to 26.5 t; 22 to 26.5 t | counted above |

Where the plane has to turn by more than 5° after the ascent, a rocket with a throttled core and a kick stage keeps the round first orbit (`parksRound`, `src/physics/mission.ts`). Without that rule Angara-A5 / Briz-M with 100 to 800 kg from
Plesetsk to the station, 11° off the pad's lowest plane, took the ellipse of 200 × 420 km, spent 650 to 710 m/s more on the turn and ended on 409 × 420 km, a kilometre outside the band. The rule is not put on the other kick stages, whose flights stay as they were. Tried on
them it saved Proton-M 180 to 460 m/s to 43 and 45°; to the equator it cost Vega-C up to 50 m/s to 500 km and saved it 27 to 74 to 420 km; and Electron, which ends in a wrong orbit on the way from Wallops to the equator, fell back.

The setup panel's verdict (F20) was compared with the one before on 11,211 missions of 22 other vehicles (the history's own with them) and 4,484 of these two: every pad, the app's eleven orbits, circles of 180, 200 and 300 km and one of 200 km at 75°, twelve to
forty payloads from the lightest to the rating, and the catalogue's satellites. Of these 1,723 say something else now. Those from a pad other than the second one at Kennedy, 1,356, were flown to their end, with 201 of these two that were ready and stay so, and no level is wrong: what is ready arrives, what is refused is lost,
and a caution that the flight ends in another orbit is right every time.
The payloads in the table are those sampled, 0.6 t apart on Angara-A5 / Briz-M and 0.7 to 1.6 t on Falcon Heavy, so an edge lies up to one step further.

| vehicle | the verdict was | is now | missions |
| --- | --- | --- | --- |
| Angara-A5 / Briz-M | caution, short on paper | ready | to 500 km with up to 3.1 t from Plesetsk and 3.7 t from Vostochny, from there to 550 km at 53° with up to 3.7 t, to the polar orbit with up to 2.5 t, to the sun-synchronous one with 0.6 t, to circles of 180 to 300 km with up to 1.2 to 2.7 t |
| Falcon Heavy | caution, short on paper | ready | 54.2 t to 500 km, 51 to 52.6 t to the station, 52.6 to 55.8 t to 300 km, 20.7 to 22.7 t to a transfer orbit; 10.7 to 12 t there with its boosters coming home |
| Angara-A5 / Briz-M | ready | caution or refusal | GLONASS: 5.5 t has 100 m/s at most over the way there, 6.1 t runs dry, 6.7 t and more is lost; GPS from Vostochny: 6.1 to 6.7 t, and 7.2 t and more. From Plesetsk the caution with 6.7 t and more to GPS is a refusal now |
| Falcon Heavy, its boosters coming home | ready | caution or refusal | runs dry with 25.5 to 27.1 t to the station and to 550 km, 28.7 t to 500 km and 8 to 25.5 t to GPS; is lost with 27.1 t and more to GPS; ends beside a circle of 180 km with up to 19.1 t and of 200 km with up to 14.4 t |
| Falcon Heavy | ready | caution | GPS with 16 t and more, which runs dry, also with the communications satellite on top, whose own engine has to finish and with 31.9 t ends on 215 × 15,759 km; circles of 180 and 200 km with up to 49.4 t, which end 2 km and more under the band (188 × 200 km), as they did before: the cut-off is not mended here (it is since 2026-12-31: below) |
| Long March 2D | refusal | caution | circles of 180 and 200 km from Taiyuan with its heaviest payloads: the one vehicle beside these two whose level changes, in 8 of the 11,211 missions. Its margin on paper is under the reserve, and the flight arrives |

Another 1,049 of the 11,211 keep their level, a caution for a payload at 90 % of the rating or above or one that is short on paper, and the caution now says more: that the stack ends beside the orbit (302, and those flown all miss); how much it has left for the way there (167, of which
131 of 159 miss); that the payload's own engine has to finish the way (171, 63 of 166); what is left or missing (8); or, where Launch looks for the mission's own ascent first (`DESIGNED_VEHICLES`: Ariane 64, Vega-C, H-IIA, H3, PSLV, Electron and Falcon 9), that the standard ascent does not end in the orbit asked for
(401, and those flown all miss), beside the line on that search.

Taken again, each with its reason beside it: the four rows of the two vehicles in `tests/d01-fleet-fingerprint.test.ts` and two in `tests/heavy/sixdof-fingerprint.test.ts` (both with the new vehicle's own row), whose hashes hold the readout; Angara-A5's two
in `tests/flex-golden-harness.ts`, which carry 300 kg and so fly to the higher first orbit; and `tests/fixtures/i18n/eo-i18n-1.json` (eleven new texts and four reworded in each language).

### Phase 5's fix set (2026-12-31)

`tests/fixtures/i18n/eo-i18n-1.json` was taken again: fourteen new texts and six reworded in each language (seven in Thai), as
[S20-phase5](development/plan/S20-phase5.md) §3 tells: new `abort.load.nominal`, `.emergency`, `.over` and `.across`, `evt.crewLoad`,
`watch.end.crewLoad`, `watch.say.coastLower`, `watch.say.burnLower`, `tel.burn.lowerApoapsis`, `setup.control.unlimited`, `mc.assumed`, `conj.along`, `conj.noneElse` and `vehicle.ariane5g.notes`; reworded `evt.abortCrewSafe`, `watch.beat.crewSafe`,
`watch.say.crewSafe`, `watch.end.crewSafeTitle`, `setup.faults.presetNote.ariane501`, `evt.abortUnavailable`, and in Thai `hud.abort.landed`. No recorded flight moves: the changes touch the time and the vehicle of the Ariane 501
preset (a new historical one, whose solid motors alone fly a thrust history), an event that only an abort raises, the list of close approaches, a note on the Monte Carlo page, the time at which Watch launches Electron, the
texts of lesson 3.3, and the preset's name in a mission saved with the old Ariane 501 failure, which keeps its own time.

### A low circle is corrected after the cut-off, and what the setup panel calls ready (2026-12-31)

"Ready to simulate" is a sum on paper unless the panel flies the ascent first (`marginalMission`, `src/config/verdict-core.ts`). 2,891 missions in the point mass were asked about and flown to their end on the vehicle's own guidance: the
26 rockets with a rating, the historical ones among them, from each of their pads (41 pairs), with 25, 50, 75 and 90 % of the rating, to circles of 160 to 300 km, 20 km apart at the lowest inclination of the pad, and to 160, 200, 240 and 300 km and some of the others at two more inclinations.

| the panel said | arrived / missed, before | arrive / miss, now | the circles left out, now |
| --- | --- | --- | --- |
| ready | 1,122 / 674 | 1,728 / 0 | 565 / 0 |
| a caution | 367 / 244 | 566 / 151 | 155 / 63 |
| not flyable | 81 / 403 | 60 / 386 | 41 / 189 |

The last column is the rest of the same grid, 1,013 missions at the other heights and inclinations, flown once the mend was done.

*The miss.* 671 of the 674 had no burn planned after the insertion. The ascent is cut off on the ellipse of that instant, and the mission is judged on the lowest and highest point of its next revolution, which the Earth's oblateness puts up to 23 km from it. On the rockets
whose last stage can light again 534 ended so, the lowest point 13 km too low (a median), with 2.6 km/s left. 217 of them are on the seven rockets for which Launch looks for an ascent of the mission's own first, or on a phone warns before the flight that the standard one misses; the others a player saw only ten minutes after lift-off.
Three more are Vulcan's at 112.3°, which plans two burns and runs dry. The other 137 are stacks that burn once and close up to 97 km too low, or run dry (Long March 2D, the first R-7s).

*The mend in the flight.* The correction that Soyuz-2.1b flew after such a cut-off (F22) is flown by every rocket with an engine left to light: 533 of the 534 arrive (the last is Vulcan to 160 km at 112.3°, dry too), and with the cautions and refusals 759 on 15 rockets (Ariane 5G, whose climb changed in the same work, apart: below).
It costs 4 m/s (a median; 7 at the 90th percentile), and 695 of the 759 fly it within a minute of the cut-off, where a short burn there puts both heights in their bands; the other 64, most of them burns against the flight, wait for the point to burn at, up to 92 minutes. To light the engine again a few seconds after the cut-off for a tenth of a second
stands for a cut-off a moment later, which the model does not aim for. Vega-C and Electron let a stage go first, with up to 1.2 km/s in it. The correction is reached only once a mission has missed, so none that arrived changes: the 1,527 of them on the other rockets end as before, to the last digit printed.
An ellipse whose top is no more than 20 km over its bottom (a fiftieth of the height on each side above 500 km) is aimed at like a circle, and a payload with an engine of its own corrects the orbit that a rocket which burns once has left it in, with a burn of up to a fifth of a revolution.
Ariane 5G has 26 more that arrive, and one less: 14.4 t, 90 % of the rating, to 160 km at 50.9° falls back (to 200 km it arrives), and the panel refuses it.

*What the panel says.* It flies the ascent of every mission that leaves no burn, and the check flight follows the correction to its end. What is left to say is that a stack that burns once ends beside this orbit, or that the payload's own engine has the way to finish: one that has to push for more than a
fifth of a revolution, after a rocket that burns once, is a caution without a flight, where it was one only after a check flight.

*The sum itself* had two faults. It measured what is left against the speed of the mission's own orbit, which is lower the higher the orbit is, and not against that of the ellipse the ascent ends in: Atlas V was ready for the GPS orbit with 10.4 t and 1.9 km/s for burns of 3.0. And it takes the same losses for every rocket. The check flight is asked for now where the sum
leaves less than 1,100 m/s over the burns (2,300 where the last stage lights under 0.32 g), and from 85 % of the rating (it was 90). The allowances are chosen over the largest excess found, flown for the purpose: the rockets that light a strong last stage again, from each of their pads over the whole corridor, to circles of 305 to 20,000 km with up to 85 % of the rating.
Ariane 64 costs up to 962 m/s more than the sum and H-IIA 906 (both to 305 km at 94.9°), the Saturn V of AS-506 700, Vulcan 1,685 where it arrives, and with 85 % of its rating to 90 to 95° it runs dry where the sum left 2,100; Soyuz-2.1b, which is always checked, 618, the other Saturn V 470, the rest 127 or less. So nothing here is a check of these numbers.

*Checked on missions drawn at random*: any rocket, pad, payload of the catalogue, mass up to the rating, and a circle or an ellipse of up to 36,000 km inside the pad's corridor. Of 3,120, 1,723 were ready and three of those missed, all under a kick stage, which the gate asked only whether it can make the burns with the payload's engine helping: Electron with a crew ship of 209 kg to
337 km at 48.5°, whose lower stages had 162 m/s to spare and lose more, fell back, and the weather satellite on Vega-C and the science satellite on Electron had to finish the way themselves and ran dry 115 to 180 km short of the top. The stages under a kick stage have the same allowance now, and a kick stage that cannot make the burns alone is flown.
1,560 more, drawn once that was done, had 883 ready and two that missed, both for the sequencer's last burn and not for the gate: a burn of the payload's own engine, a few newtons for an hour or more, ended
past the least it could still gain, and an orbit inside every band went on to one more burn that took it out. Both are mended (`tests/last-burn.test.ts`), 27 of the 3,120 arrive for it, and the last 1,560, drawn with a seed that no mend had seen, have 835 ready, which all arrive; 193 cautions arrive and 139 miss, and none of the 393 refused arrives.

*Aimed at the edges*, 1,170 missions chosen by an independent reader where a stage changes, runs dry or hands on: 847 were ready before and 42 of them missed. None does now: 3 arrive and 39 are cautions, 26 of which arrive. No mission that arrived is lost. What was wrong: the check flight stops at the cut-off, and what the stage under a kick stage still
held then was counted for the burns though it is dropped with it (Ariane 5G with the crew ship of 7,150 kg to 7,000 km: 2,672 m/s then, 2,183 for burns of 2,256); a burn that one stage began and the next one finished was flown again in full (that ship, lighter, ended on 6,963 × 10,345 km, and on 6,942 × 7,044 now); and a satellite whose own engine had all but too little to finish was called ready.
132 more of the 1,170, ready before and arriving, are cautions now, nearly all because that engine has to finish the way.

*A burn planned while the spent stage is still there* was timed on both stages: 2 s for the 241 s that Electron's kick stage needs at the top of its climb to 500 km. It was lit at the top instead of half its length before, and the orbit wanted two more burns, until T+13,683 s; it has it with the first one now, at T+3,258 s. Of the 228 flights of the
fleet's matrix 8 move, all of them of the three rockets whose last stage is planned so (Electron four, Soyuz-2.1b three, Vega-C one); every one arrives as before, on an orbit up to 6 km rounder.

*A second independent reader* flew 606 missions of its own with no failure: 352 were ready, and none missed. Two things it found there are mended. A kick stage that has more than 100 m/s of the ascent to finish at under 0.065 g sinks back where the stages under it bring it a little less far: Electron with 190, 208 and 213 kg to 1,443 × 2,720 km was ready, arrived in the point mass, and fell back in six
degrees of freedom. It is a caution now. The limit lies between Electron's stage (0.03 to 0.06 g; of eight such missions seven fell back or missed in six, and on the ascent that Launch looks for five of the six that were searched for miss as well, the attitude gas of the stage spent on the way up) and the Briz-M of Proton-M and Angara-A5, from 0.068 g, which has up to 0.5 km/s of it to fly where the mission is called ready: 21 flown in six, 13 of them with more than 100 m/s of it, all arrive. And a rocket that comes to the orbit dry, under a satellite whose own engine has
the rest to do, was ready: Soyuz-2.1b with 6,368 kg to 287 × 306 km at 89.7° arrives in the point mass, and in six that engine pushes for eleven hours.

*An engine lost after the ascent* hands its burn to the next stage or the payload's own engine, planned anew from the orbit as it is, and with neither left the mission ends at once. The point mass had waited for the burn, up to a revolution, flown it without thrust to its time limit, ten minutes or more, and given up then. 581 flights of that reader's, 101 missions on 13 rockets with an engine lost
or a stage let go at moments from the end of the ascent to the last burn, were flown on the two versions of this work: 484 reach their orbit now and 421 did on the version it read; none that arrived before is lost, and no dead engine lights. The 97 that miss fell back from below an orbit, had lost their last engine, or have too weak a one left. An ascent whose engine is lost where the path stays above 100 km all round ends there; it
went round for good "in ascent" (Falcon 9, its engine lost at T+482 s, on 132 × 231 km). A burn steered by hand for a while and given back is not flown again in full, and what the hand gave it counts.
A last stage that runs dry short of its cut-off ends the ascent there only where an engine is left above it: of 666 missions within 2 % of the load at which that happens, 8 more arrive, on the payload's own engine. Where none is left the panel refuses the mission, as it did.
A crewed ship that is in orbit has no launch abort left: one commanded there never ended; nor has one in the last second of the ascent, once its perigee is above 100 km (Soyuz-2.1a's ship, sent off in the last half second, went round on 104 × 160 to 155 × 208 km for more than a day before it came down).
A fourth reader set an early separation beside a lost engine at the same instant, 59 times, two fifths into a burn: in six the one missed where the other arrived, its propellant aboard, because the next engine went on with the aim of the stage that had gone (five on Falcon 9's new climb, where the sixth arrives by itself). It is planned anew for it now: of 118 flights with these failures 54 arrive where 49 did, and none is lost.

*The app's own missions*, every rocket, pad, preset orbit and satellite of the catalogue with its own mass inside the rating, are 3,207. Of these 1,273 were called ready without a flight, and flown to the end 111 of them miss: high circles where the rocket runs dry
(Falcon 9 with the crew ship to the GPS orbit ends on 15,313 × 20,193 km), and the Earth-observation and the science satellite on Soyuz-2.1a, Vostok and Long March 2D, whose engine of 22 N leaves them at 200 × 603 km of 600. They are cautions now, and so are 14 that arrive, all but one of them because the payload's own engine has to finish the way.
All 1,482 that are called ready now arrive, every one flown to its end (31 to the highest orbits take 12 to 27 hours). One built-in lesson opens otherwise: 5.1, Falcon 9 with 15 t and a return to the pad, is red from the start, as its own text has it, and no longer "ready".
685 more were called ready without a check, to ellipses, with a satellite's own engine or with the boosters coming home: 324 miss, every one a caution or a refusal now, and 361 arrive, all ready as before.

*Refusals that arrive.* Of the 81 before, 64 were Soyuz-2.1a and Angara-A5 without its upper stage from Vostochny to 51.7°, 0.23° under the lowest plane the ascent flies there, which the band of 0.3° allows: refused for a burn that nothing can make. A check flight that ends on the orbit answers that now, and Vostok-1, as it is loaded from the list of historical flights, is no longer refused.
The 60 of now are payloads over the published rating for the sun-synchronous orbit, a rule and not a sum, and are left; 43 of them arrive only since the correction.

*The cost.* On the app's own missions the panel flies 1,274 of 3,207 where it flew 974. On the low circles it flies nearly all, 2,821 of 2,891 where it was 1,364. One check takes 0.1 to 0.3 s of a processor here (0.5 for Vulcan), like that of the app's default mission, which was checked before this too;
in a browser slowed four and six times, on a machine shared with other work, 1.6 to 3.6 and 2.3 to 5.8 s at best, and up to 7 s the first time. A payload's own engine that flies on for hours takes up to 1 s.
Since 2027-01-01 the satellite designer's verdict and this one are one rule ([§9](#the-two-verdicts-joined-s20-phase-5-2027-01-01)). The check flight is flown from 80 % of the rating now, and left out where nothing that it can show would change a word: on the app's own missions 1,149 are flown, and 1,484 are ready, which all arrive. (Counted again on the head of this work it is 1,275 and not 1,274.)

*In six degrees of freedom*, which the app sets for every rocket unless told otherwise, the check still flies the point mass: one in six would take half a minute. Of 111 of these circles and ellipses, chosen where the check is narrowest, 103 were ready and 3 of them missed. One came to its orbit with 1 m/s left in the point mass (Soyuz-2.1b with 6,503 kg to 300 km at 82.7°, 270 × 300 km in six): a flight that arrives with under 100 m/s is a caution now, because six spends up to 70 m/s more.
One ended with its perigee in the air and a full second stage (Long March 5 with 6,250 kg to 180 km at 19.5°), for want of a burn at once there, which both models fly now. The third is left: Long March 2D burns once, and with 875 kg, a quarter of its rating, it pulls 10 g at the cut-off, comes there 2.6 km higher in six, and ends on 195 × 233 km of 200 where the point mass has 197 × 209.
Electron was flown more. On the ascent that Launch looks for, all 42 missions called ready arrive that one was looked for (32 of this work's, 10 of a reader's). On its own guidance, which phones and lessons fly, 30 of 34 drawn at random do, and of the reader's 28, 20 of them with the science satellite, most at 120 kg, 12: after the separation the second stage can turn over, and it comes up to 0.5 km/s short.
That is older than this work, and Electron's own ascent, which is being set against its webcasts apart from this, mends it: of twelve of these misses flown again there ten arrive, one is refused before the launch, and one ends 14 km too high, a circle that the correction above would take back. And of 77 drawn at random, ready on 24 rockets, 76 arrive: the Saturn V of AS-506 with 84,887 kg from the Cape to 340 km at 36.6° ends on 200 × 334 km. Its S-IVB, whose attitude gas is this model's estimate, has 12 of 30 kg left when it has to turn for a trim of 2 m/s, and turns so slowly that the burn is given up. It did before this work too, and is left.

Read again, each with its reason beside it: `tests/panel-verdict.test.ts` (Long March 2D's Earth-observation satellite, a caution now); three states in `tests/d06-satellite-verdict.test.ts` (Soyuz-2.1a with THEOS-2, the Earth-observation and the science satellite: ready, and flown they miss by 400 to 600 km); in `tests/design-readiness.test.ts` the vehicle that falls short of its
rating is a Falcon 9 with a weaker second stage and 60 % of the rating, because the gate sees the ones that stood there; and three rows of `tests/angara-a5-three-stages.test.ts`: 23.64 t with the communications satellite arrives, its own engine taking back the 12 km that the tail-off carries it past the circle, and what is left is read after the tail-off (1 and 0 m/s for 3). One recorded flight of the unit suite moves, for the better (`tests/d01-fleet-fingerprint.test.ts`, above).

### Angara-A5 on its published figures (2026-12-25)

The masses, propellant, engine programme, separations, drop tank, pitch-over and turn by payload of F17 (§4) move every flight of Angara-A5, and no other
vehicle's: the plan of the burn ahead, which learned the programme with it, is the same to the last bit for the other twenty. (F18, which came with it, moves flights that turn
the plane of their orbit; no row below and no recorded value of another vehicle, and one lesson's tolerance follows it.) "Before" is the ascent plan of the section below on the round figures; both columns fly the vehicle's own guidance.

| target, share of the rating | payload | point mass before | point mass now | six-DOF before | six-DOF now |
| --- | --- | --- | --- | --- | --- |
| 500 km, 25 % | 6,125 kg | 496 × 504 km, 3,632 m/s left | 497 × 503 km, 2,988 m/s left | 496 × 504 km, 3,659 m/s left | 498 × 502 km, 2,908 m/s left |
| 500 km, 50 % | 12,250 kg | lost at T+697 s | lost at T+589 s | lost at T+828 s | lost at T+593 s |
| 500 km, 90 % | 22,050 kg | lost at T+165 s | lost at T+328 s | lost at T+165 s | lost at T+393 s |
| sun-synchronous, 600 km, 25 % | 6,125 kg | 595 × 604 km, 3,033 m/s left | lost at T+956 s | 596 × 603 km, 3,094 m/s left | lost at T+909 s |
| sun-synchronous, 600 km, 50 % | 12,250 kg | lost at T+295 s | lost at T+505 s | lost at T+348 s | lost at T+639 s |
| sun-synchronous, 600 km, 90 % | 22,050 kg | lost at T+156 s | lost at T+328 s | lost at T+158 s | lost at T+359 s |
| transfer orbit, 25 % | 1,350 → 1,300 kg | 251 × 35,715 km, 3,413 m/s left | 251 × 35,715 km, 3,944 m/s left | 245 × 35,716 km, 3,411 m/s left | 245 × 35,715 km, 3,945 m/s left |
| transfer orbit, 50 % | 2,700 → 2,600 kg | 251 × 35,719 km, 2,602 m/s left | 251 × 35,728 km, 2,859 m/s left | 246 × 35,715 km, 2,605 m/s left | 246 × 35,715 km, 2,842 m/s left |
| transfer orbit, 90 % | 4,860 → 4,680 kg | 251 × 35,719 km, 1,741 m/s left | 264 × 35,738 km, 1,572 m/s left | 246 × 35,714 km, 1,744 m/s left | 252 × 35,715 km, 1,529 m/s left |

What is left counts the ring tank's drop where it is still aboard. The heaviest payloads that the fleet's acceptance rules pass are 6.4 t at 500 km,
3.5 t at the sun-synchronous orbit and 6.4 t at the transfer orbit (point mass; F17 has the six-DOF's). On one turn of 0.33 °/s for every payload they were
5.8, 2.9 and 5.9 t.

The recorded values that hold those flights were taken again: Angara-A5's rows of `tests/d01-fleet-fingerprint.test.ts` (with
`gto/50` as a new one), the fixture and the key-order hash of `tests/d01-vehicles-identity.test.ts`, its two hashes in
`tests/flex-golden-harness.ts`, its row of `tests/heavy/sixdof-fingerprint.test.ts`, and the RD-191's rows of
`tests/fixtures/astro/wl/`. `angaraa5/sso/25` joined the flights beyond the vehicle in `tests/fleet-harness.ts`. Each has its reason beside it.

### The ascent planned on the whole burn (2026-12-24)

Until this date most rockets pushed the nose down hard once the air thinned, went on past the attitude they needed,
and pulled it up again when a stage let go. The closed loop planned its climb on the burning stage alone, as if it
would last to orbit; the kicks were too narrow, so that the gravity turn came to the closed loop 30 to 80° too steep; PEG
did not converge on a weak last stage; and a six-DOF stack was released from its load limit in one step. The ascent is now
planned on the burn of every stage left (`src/physics/ascent-plan.ts`; [PHYSICS.md](PHYSICS.md) §5), PEG is solved anew
(§2j), the nose is swung no faster than 1°/s, a stack that has lost an engine turns by the share of climb it has left, and
the vehicles have new kicks (§5.2).

**How far the nose swings.** The swing at a separation is how far the nose falls to a lowest point within 30 s of it and climbs back, measured from its highest in the 45 s before that point and after it, the last 15 s before cut-off left out,
measured on the axis the vehicle flies (`tests/nose-swing.ts`).

| Flights | Swing, median | Swing, largest | Over 7° | On the target orbit |
| --- | --- | --- | --- | --- |
| The fleet matrix on the vehicles' own guidance, point mass: 180 | 20.2 → 0.2° | 39.9 → 4.8° | 162 → 0 | 122 → 140 |
| The same in six-DOF: 60 of its rows | 8.8 → 0.3° | 31.6 → 3.6° | 33 → 0 | 47 now |
| The ascents the app searches for, point mass: 24 | 17.9 → 1.5° | 51.3 → 10.1° | 23 → 3 | 22 → 22 |
| The same in six-DOF: 24 | 9.2 → 0.6° | 17.6 → 10.1° | 16 → 3 | 22 now |
| Boosters flown home, both models: 20 | 24 to 26° in the point mass, 50 to 65° in six-DOF, on the flights tested before → 0.2° | 3.3° | 0 | all 32 bodies on their targets |

The three left over 7° are Vega-C's, which the search holds to the published height at its first stage's burn-out
([PHYSICS.md](PHYSICS.md) §5.3; less since 2026-12-25, below). The two searched ascents off target are the Sun-synchronous ones of H-IIA and H3: their node is 2 to 3° off, because
the matrix flies them at its fixed time and not at the earlier one the design asks for. The six-DOF flights of before were stopped at
their insertion, which is enough for the swing and not for the orbit. Of the 13 off target today nine are parked at 200 km by a last stage
that lights once, and four fall back, as they did before: Proton-M and Angara-A5 at half their payload to the higher circles. The two of Angara-A5
are left out of its largest swing: the one to 500 km tumbles by 17° as it falls back into the air at T+13 min, the other swings by 5.6° before and after.

In the point mass the fastest nose-down went from 3.0 to 1.0°/s, and the furthest it falls within 20 s from 56 to 19° at the
median. 170 of the 180 reach an orbit, 155 before; the ten that do not lack the propellant. The nose of Soyuz-2.1b still
rose once, by 24° in the half minute after its core parted, as it did before; that is mended below.

**Soyuz-2.1b's core flies the plan (2026-12-25).** The 24° are the 11.3° its stored programme ends on, up to the 35° limit. The plan
asks for more than that: 57° at the separation with 4.3 t to 500 km. The programme was Soyuz-2.1a's for a crew, whose core part is fitted to a
crew's heights. It gives the height at the separation with too little climb, and Blok I has to make up for it. The third stage's engine is
not the cause: Soyuz-2.1a did the same with a heavy payload (0° with 25 % of its rated payload, 5° with 50 %, 22° with 90 %, 24° on Soyuz MS-25,
26° on Progress MS-19; mended below). A programme with Starsem's own core pitch in place of the fitted one still left 18°, and a hand-over in the last 12 to 78 s of the core's
burn 18 to 23°. So the programme now ends where the strap-ons leave, at T+118 s, and the plan flies the core.

| Soyuz-2.1b, point mass, the matrix's nine rows | Before | Now |
| --- | --- | --- |
| Rise of the nose from T+130 to T+340 s | 23.8° on all nine | 0.0 to 0.5° |
| On the target orbit | 7 | 7 |
| Δv left at the end: LEO and the ISS plane at 25 %, at 50 % | 3 158 and 3 180, 1 593 and 1 637 m/s | 3 162 and 3 184, 1 798 and 1 842 m/s |
| The same to a transfer orbit at 25, 50 and 90 % | 3 076, 2 341, 1 323 m/s | 3 073, 2 337, 1 516 m/s |
| LEO and the ISS plane at 90 % | falls back from 87 km | the Fregat runs dry with the perigee at 26 to 28 km |
| Heaviest payload: rated to LEO (240 km), and flown to the station's orbit | 7 002 kg; 7 050 kg, not 7 150 | 7 622 kg (the catalogue's figure is 8 670); 7 700 kg, not 7 800 |

In six-DOF the rise goes from 23.9 to 0.3° at most (LEO and a transfer orbit at 50 %), also in the reference crosswind and shear. Max-Q does not change: it comes 50 s
before the hand-over. Of the 30 dispersed flights with 25 % in the crosswind 29 reach the orbit on target, as recorded before; the 30th, run 20, breaks up on the
strap-ons as it did.

*Against Arianespace's own 2.1b* (Soyuz CSG User's Manual, Issue 2.1, Fig. 2.3.1c: Kourou, a transfer orbit; read off the figure's own
curves). Its height and speed give the direction of its thrust, hence the nose's pitch above the horizon, to about 2°. Flown here with 3.25 t in six-DOF:

| | Arianespace | Before | Now | Now, aimed at 180 km |
| --- | --- | --- | --- | --- |
| nose at T+180, 240, 286, 300, 400 s | 26, 23, 20, 19, 16° | 21, 15, 11, 22, 35° | 34, 28, 23, 22, 13° | 27, 23, 20, 19, 11° |
| height at the core's separation | 144.7 km | 146.6 | **176.7** | 162.8 |
| climb rate there | 470 m/s | 299 | 746 | 564 |
| speed over the ground there | 3.64 km/s | 3.61 | 3.46 | 3.53 |

*What got worse there.* All three figures of the core's separation:

- the height, 22 % over where it was 1 % over;
- the climb rate, 59 % over (746 m/s) where it was 36 % under (299);
- the speed over the ground, 5 % under where it was 1 % under.

The nose is nearer the figure's from the separation on, 23 and 22° against 20 and 19°, where it was 11 and 22°, and at T+400 s, 13° against 16° where it was 35°; before it the core now flies 5 to 8°
above the figure where it flew 5 to 9° under. Part of the height is the orbit: Arianespace's flight levels off at 177 km and lets the Fregat go there, short of orbit, and the app's goes to
the 250 km of its transfer orbit. Aimed at 180 km the height is 13 % over and the climb rate 20 %. The rest is the strap-on phase, shared with 2.1a, which leaves the stack 2.5 km higher
than Arianespace's. Nothing was fitted to the figure, and 177 km is not flown: it is published for this one flight, 3.25 t to a transfer orbit from Kourou, a pad this vehicle does not
use here. From Baikonur Starsem's Fregat leaves its Blok I at about 216 km (Fig. 2-4), and ESA gives about 220 km for Cluster's.

**Soyuz-2.1a's nose after its core has gone (2026-12-25).** The same rise on Soyuz-2.1a had other causes: Starsem's core pitch read from the wrong horizon and then
bent down to two heights, and the orbit of a crew and of a Progress flown 13 km too high (§3, "The programme in its own frame").

| Rise of the nose after T+130 s | Before | Now |
| --- | --- | --- |
| Soyuz MS-25, six-DOF; point mass | 23.9; 23.8° | 3.4; 6.1° |
| Progress MS-19, six-DOF; point mass | 26.0; 26.0° | 13.3; 17.1° |
| Other payloads, 25, 50 and 90 % to 500 km, point mass | 0.0, 4.7, 21.5° | 0.0° on all three |

Every row of the two published timelines agrees as before, in both models. The crewed fairing goes 3.4 km under its published 79 km, where it was at 78.7, and the crew's third stage
cuts off 2.9 s before its flown time, where it was 0.5 s after.

**Against the flown and planned flights.** None of these was used to choose a kick.

| Comparison | Before | Now |
| --- | --- | --- |
| Twelve published timelines, point mass (108 rows) | 71 agree | 77 (79 since 2026-12-25: Vega-C's Zefiro 40 and Zefiro 9 separate on time, below) |
| The same in six-DOF | 72 agree | 75 (77 since 2026-12-25, the same two) |
| The six timelines a search applies to, on its ascents (58 rows) | 46 agree | 47, H3 F3's height at its core's cut-off added (49 since 2026-12-25, the same two) |
| Falcon 9's webcasts, point mass (66 rows) | 51 agree | 51, not the same ones (since 2026-12-25 the vehicle the app flies has 52, and 54 with its first stage held to the thrust of 2018, below) |
| The same in six-DOF | 53 agree | 49 (since 2026-12-25 the vehicle the app flies has 50, and 56 with its first stage held to the thrust of 2018, below) |

What moved: Ariane 64 VA267 reaches its orbit on its own guidance and all eight rows agree; Atlas V Juno's max-Q and
fairing times and Progress MS-19's orbit agree; H3 F3 loses its fairing time. PSLV-XL C52 keeps twelve rows of
twenty-two, but others: its strap-ons and PS1 separate near the flown height, slower than flown, and the later stages stay
lower. What got worse is Falcon 9 in six-DOF. The kick retired here was fitted to three of these five flights;
the new one, chosen without them, is flatter and faster through the first stage: 90 to 141 m/s too fast at T+100 s on
CRS-16, SSO-A and Iridium-8. On the flight path angle the five flights are 7.0, 15.5, 2.0, 10.4 and 6.0° out in six-DOF
(CRS-16, SSO-A, Iridium-8, Bangabandhu-1, GPS III SV01), 8.2° on average, and 9.2° in the point mass. No webcast was fitted again.

**Falcon 9's low orbit on its own guidance (2026-12-25).** The vehicle's own guidance climbed straight at a circle of up to 300 km and
parked at 200 km for any other. With 12 t or more for a circle of 260 to 300 km it now ends its first burn at 140 km, and on the way to an orbit with both ends high at
165 km, the heights the searched ascents already take from the flights of 2025 and 2026 (`OWN_LOW_INSERTION`; [PHYSICS.md](PHYSICS.md) §6). No figure comes from the five webcasts.

| Comparison | Before | Now |
| --- | --- | --- |
| The five webcasts, point mass (66 rows) | 51 agree | 52: GPS III SV01's height at SECO-1 |
| The same in six-DOF | 49 agree | 50: the same row |
| Fourth set, 21 Starlink flights, height and speed | 27.2, 8.3 % | 7.5, 5.2 % |
| Third set, 23 flights | 21.4, 6.6 % | 16.8, 6.0 % |
| Orbits missed, fourth and third set | 21 and 4 | 1 and 0 |

The fourth set chose neither height: it was opened after them. On the third set only the four Starlinks and the flights to high orbits move.

**From which payload on.** No flight gives the 12 t. They are the last whole tonne that the straight climb takes to every circle of the rule that Falcon 9's own pads reach on a heading inside their corridor. The hardest of them is 300 km at 112.4°, where
Vandenberg's corridor ends, with the booster on a drone ship. There, in the point mass, 12.1 t arrive with 66 kg left and 12.2 t run the stage dry. With the widest dogleg the app flies, to 116.3°, 11.95 t still arrive, with 36 kg left, and 12 t run the stage dry: the floor lies on the limit there. To 300 km at 97.6° the limit lies between 12.7 and 12.8 t, to
285 × 293 km between 13.01 and 13.03 t. From 13.05 t up a flight there fell back.

| Point mass, the booster on a drone ship | Straight in, before | Through 140 km, now |
| --- | --- | --- |
| 12 t to 285 × 293 km at 97.6° | 279 × 293 km, 212 m/s left | 287 × 288 km, 623 m/s |
| 13 t | 285 × 291 km, 3 m/s | 287 × 288 km, 429 m/s |
| 13.5 t | falls back, −22 × 273 km | 287 × 290 km, 333 m/s |
| 13.79 t | falls back, −181 × 271 km | 287 × 291 km, 280 m/s |
| 12 t to 290 km at 43° from the Cape | 287 × 290 km, 718 m/s | 287 × 296 km, 1 065 m/s |
| 14 t to 290 km at 53° from the Cape | 285 × 291 km, 198 m/s | 290 × 291 km, 617 m/s |

From KSC the flights to 43 and 53° are the same within 2 km. In six-DOF 12 and 13 t to 285 × 293 km at 97.6° arrive with 577 and 384 m/s left where they had 308 and 98, and the nose's
largest swing goes from 2.8 and 3.1° to 0.2 and 0.5°. To 290 km at 43° they arrive with 1 007 and 816 m/s where they had 773 and 571, and the swing is 1.3 and 0.7° (1.3 and 1.5° before).
Every booster lands on its ship.

A lighter payload is left on the straight climb. It needs no low orbit, and because it stages higher it has to come down to one: in six-DOF to 43° the nose swings by 2.6° with 10 t on that
way, by 4.1° with 8 t and by 7.0° with 5 t, where 5 t straight in swing by 0.3°. In six-DOF 11.9 t still arrive straight in on the hardest circle, 300 km at 112.4°, with 111 m/s left.

What the low orbit costs is time. A flight to such a circle ends half a revolution after its first cut-off, near T+52 min, and 12 t to 285 × 293 km at 97.6° were there at T+9 min.

**The four flights that missed** in the first count were the ones the search missed too. The guidance was not the reason, and one of them is left.

- **Starlink 11-12, 11-15 and 11-23** (16.1 t) go to 53° from Vandenberg, where the app's corridor ended at 61.6°. The
  second burn then had to turn the plane by 8.4°, about 1.1 km/s, and ran dry. Since the corridor was set from its sources ([PHYSICS.md](PHYSICS.md), "Range safety") they leave with a dogleg and
  reach 286 × 287 km. The table above has them so; before, its last figures were the same and four orbits were missed.
- **Starlink 17-12** was entered with 17.5 t, and that is wrong. It carried 24 satellites
  ([Spaceflight Now](https://spaceflightnow.com/2025/09/16/live-coverage-spacex-to-launch-24-starlink-satellites-on-falcon-9-rocket-from-vandenberg-sfb-4/)): 13.8 t, at the 575 kg
  each that the masses of the set's other flights are counted with. To 97.6° with the booster on a drone ship, 17.5 t fall back in the model. So did 13.8 t, straight in, like
  everything from 13.05 t up; through 140 km they reach 287 × 289 km with 1.5 t of propellant left (six-DOF: 1.3 t, and the nose swings by 1.0°). The flight's overlay
  shows 139 km at T+510 s, near the cut-off; against it the height is 5.7 % off that way and 25.8 % straight in. The search reaches the orbit too. The table above was flown with
  17.5 t for it. It was first flown with a floor of 14 t; flown again with the floor of 12 t, both sets give the same figures. The lightest flight in it to such a circle, Starlink 13-4,
  carries 14.06 t, and the third set's five flights with 13 to 13.9 t go to orbits the rule does not cover (190 × 210 km and 515 to 533 km).

**The first stage's thrust in 2018 (2026-12-25).** At full thrust the model is 120 to 450 m/s faster at T+140 s than the five flights of 2018 and 2019. The app flies the 845 kN a
chamber that SpaceX publishes. For a noise study of May 2018 SpaceX gave the "Falcon 9 Block 5 Nominal Ascent Thrust Profile (Per Engine)": 172.5 klbf in the first second, 190.0 klbf
(845 kN) from T+2 to T+16 s, a straight line down to 176.6 klbf at T+103 s, 0.93 of it, and level to the end of the figure at T+140 s (KBRwyle TN 18-01, Figure 1, in the FAA's
[draft environmental assessment](https://www.faa.gov/sites/faa.gov/files/space/environmental/nepa_docs/Draft_EA_for_SpaceX_In-flight_Dragon_Abort_508.pdf)
of the in-flight abort test, page 185 of the file). The five missions of the comparison fly that now (`BLOCK5_THRUST_2018`, `tests/validation/reference-data.ts`), without the first second.
Their first stages burn to T+143 to 168 s, past the figure's end. From T+140 s on the share is held at 0.93, which is an assumption.

The figure shows no throttle-down for max-Q, which the webcasts call, so the vehicle's own stays and the stage flies the lower of the two. The note itself gives evidence for one that its figure
leaves out. It models the launch from lift-off to the main engine cut-off as 161 s long (its section 3), on a trajectory that SpaceX supplied. On the profile alone nine engines need 415 t of propellant for that,
and the stage holds 410.9 t. The note does not say when the thrust was lower, or by how much.

This changes what goes into the comparison. The vehicle, the app's flights and the tolerances stay as they are, and no number of it comes from telemetry. So the scores of the vehicle that
the app flies are the 52 and 50 rows of the column at full thrust. The 54 and 56 are the scores of the same model with its first stage held to the thrust of 2018.

| Rows that agree, of 66 | At full thrust, as the app flies | At the thrust of 2018 |
| --- | --- | --- |
| Point mass | 52 | 54 |
| Six-DOF | 50 | 56 |
| Point mass, 2018's profile times the vehicle's throttle-down | | 52 |

Since 2026-12-30, on the FAA's propellant and a kick of 3.2°, the four counts are 51 and 55 (point mass) and 52 and 56 (six-DOF).
| Point mass, 2018's profile without a throttle-down | | 41 |

In the point mass SSO-A's and Iridium-8's speeds at T+100 s, Iridium-8's max-Q and GPS III SV01's speed at T+140 s come in; SSO-A's height at T+140 s and GPS III SV01's speed at T+60 s
(318 m/s for 359) go out. Both lists are held by name, for the point mass in `tests/validation/falcon9-webcast.test.ts` and for six-DOF in `tests/heavy/validation-falcon9.test.ts`.

| Point mass, model less flight | CRS-16 | SSO-A | Iridium-8 | Bangabandhu-1 | GPS III SV01 |
| --- | --- | --- | --- | --- | --- |
| Speed at T+140 s, full thrust, m/s | +247 | +449 | +377 | +120 | +255 |
| The same at the thrust of 2018 | +256 | +266 | +200 | −64 | +78 |
| Height at T+140 s, full thrust, km | −1.9 | −9.9 | −1.4 | +8.6 | +2.7 |
| The same at the thrust of 2018 | −5.6 | −13.8 | −5.3 | +4.5 | −1.1 |
| Cut-off, full thrust, s | −10.9 | +0.5 | −6.2 | −8.5 | −8.8 |
| The same at the thrust of 2018 | −6.5 | +5.6 | −1.1 | −3.5 | −3.7 |

**What gets worse.** The lower thrust leaves every flight about 4 km lower at T+140 s. CRS-16, SSO-A and Iridium-8 were too low there already, so in the point mass their heights are further off,
and SSO-A's is now outside the tolerance. In six-DOF only SSO-A's height gets worse, from 5.7 to 9.7 km too low; the others go from +2.4, +3.6, +12.7 and +7.6 km to −1.5, −0.6, +8.3 and +3.3
(CRS-16, Iridium-8, Bangabandhu-1, GPS III SV01). CRS-16's speed at T+140 s is further off in both models: +256 m/s for +247 in the point mass, +212 for +204 in six-DOF.

**What is left.** Worked back from speed, height and the published masses, the five push with 0.87 to 0.94 of full thrust from T+60 to T+100 s and with 0.90 to 0.96 from there to T+140 s,
where the figure has 0.95 and 0.93. The 42 flights of 2025 and 2026 show 0.96 from T+60 to T+90 s, 0.99 to T+120 s and 0.95 after it. (The method reads a flight of the model
0.02 to 0.03 too high there.) The webcasts call a throttle-down from T+43 to T+78 s; no source gives its depth, so none is entered. The throttle schedule of the 2025 and
2026 flights (`BOOST_THROTTLE`, as the table stood on that day) makes the five worse: 48 rows.

**Thrust and not mass.** Speed and height give only the thrust per kilogram, but two things tell the two apart. The expended GPS III SV01 burned to T+168 s, where full thrust empties the
stage at T+152 s: its thrust was 0.91 of full on average at most. And the tank bounds the mass. A stack heavy enough to be so slow later needs about 45 t more propellant in a tank that
holds 411 t: 25 rows agree with it, and the FAA's total for both stages (July 2020) is within 0.6 % of the model's.
Dry mass (5 t more: 51 rows) and specific impulse (3 % more: 49) do not do it either. The first minute does not settle it: at T+60 s the model at the
thrust of 2018 is 2 to 41 m/s slower than the five flights (point mass), and the 41 m/s of GPS III SV01 are outside the tolerance.

**Vostok-1** flies a kick chosen anew by the same rule as before, Blok E's cut-off near the flown T+676 s: T+670 s in both
models, on an orbit of 168 × 315 km (flown 168 × 314). The retro-fire's angle, the one number of the return that is
reconstructed from the landing, goes from 2.51 to 4.7° with it (PHYSICS.md §13.6).

### Vega-C's coasts between its solids (2026-12-25)

**The sources.** Avio's Vega C User's Manual, Issue 1 (September 2025), gives each motor's burn time (Fig. 1.4.1.a) and a typical sequence
(Fig. 2.3.1.a); the launch kits of VV21 and VV25 to VV28 are the check, and none chose a figure. The figures of this section are those of the change it records, with the light
stages the app still had; the masses of the next one moved some of them again.

| T+, s | Burn times | Manual, Issue 1 | Kits | Before | With the coasts |
| --- | --- | --- | --- | --- | --- |
| P120C separation | 135.7 | 146 | 142–149 | 136 | 136 |
| Zefiro 40 separation | 92.9 | 264 | 268–275 | 231 | 254 |
| Zefiro 9 ignition | | 272 | 282 (VV21) | 233 | 262 |
| Fairing | | 277 | 279–304 | 220 | 267 |
| Zefiro 9 separation | 119.6 | 430 | 428–442 | 339–357 | 398–419 |

Between the end of a burn time and the separation lie 10, 25 and 38 s. The last two are coasts and the app has them now, with the 8 s before the Zefiro 9 lights.
The first is left out, by a modelling choice and not by a source: a tail-off that long is not modelled, and tried as a coast without thrust those 10 s brought the times within
2 s of the manual's and tipped a six-DOF stack up by 8 to 12° before the Zefiro 40 had it, against 3 to 4° without. The AVUM+ lights 7 s to 11 minutes after the Zefiro 9 has gone, as each mission wants, so its delay stays.

**The nose.** The swing at the P120C's separation (`tests/nose-swing.ts`), and in brackets how far the nose climbs from its lowest on the first stage, at T+98 s, to its highest after:

| Ascents the app searches for | Point mass, before | With the coasts | Six-DOF, before | With the coasts |
| --- | --- | --- | --- | --- |
| 500 km, 25 % | 10.4° (17.7) | 6.4° (10.3) | 13.1° (17.7) | 9.1° (12.3) |
| 500 km, 50 % | 10.2° (15.8) | 5.3° (9.0) | 12.0° (15.9) | 7.5° (10.6) |
| 500 km, 90 % | 2.5° (5.9) | 2.4° (5.8) | | |
| 420 km, 25, 50 and 90 % | 10.3, 9.6, 2.4° | 5.9, 4.8, 2.3° | | |
| Sun-synchronous, 25 % | 9.5° (15.2) | 4.8° (8.6) | | |
| Sun-synchronous, 50 % | 8.8° (13.9) | 4.2° (7.9) | 12.8° (14.1) | 7.9° (11.1) |
| Sun-synchronous, 90 % | 2.7° (6.1) | 2.4° (5.8) | 7.3° (9.1) | 3.1° (6.1) |
| VV25, VV28 (2.3, 1.9 t) | 2.6, 2.8° | 2.2, 2.4° | 7.0° (VV25) | 3.0° |
| VV26, VV27 (1.2, 1.7 t) | 8.7, 8.3° | 4.0, 3.5° | | |

With the coasts none was over 7° in the point mass; in six-DOF the lighter payloads still were, by the climb on the first stage and the 3 to 4° the stack tips up between the two stages, until
the stages had their masses (below). On the vehicle's own guidance the nose swung by 0.1° at most, as before; in six-DOF by 1.5°, at the Zefiro 40's separation, where it was 0.1°.

**The load relief between two stages.** What six-DOF had more than the point mass came from it. Its limit is a share of the trim torque: with the P120C out and the Zefiro 40 starting up there was none, so it
put the command on the airflow, 12 to 17° below the nose, from where it came back at 1°/s. It does not act there now (`VehicleModel.inThrust`); alone, without the
coasts, that takes the two half loads from 12.0 and 12.8° to 10.1 and 8.7°. Only a stage dropped above 500 Pa
notices: Vega-C's; Proton-M's first, whose swing on the way to a transfer orbit goes from 1.4 to 0.5° with the same orbit; and PSLV-XL's on the ascents searched for to a transfer orbit, at 1.3 kPa, whose swing
stays at 1.9° and whose orbit is the same to 2 km, with 1 kg less left in its last stage. On their own guidance the other 19 vehicles fly their first 160 s in six-DOF bit for bit as before.

**A burn that did not wait.** A burn planned on the stage above tried 30 times, once a second, for the separation to come, and then lit whatever stage was active: with 38 s to
wait, the spent Zefiro 9. It waits now while a separation is pending.

**What else moved.** Every orbit was reached as before, with the same AVUM+ propellant left to a kilogram or two. The heights of VV25 to VV28 at their published times were 16.5 % off on average on the ascents searched for (20.0 %
before) and 15.4 % on the vehicle's own guidance (16.4 %): the app still climbed too fast on the Zefiros. The LEO rating fell from 5 188 to 5 106 kg and the one to
700 km × 98.2° rose from 3 313 to 3 330 kg.

**What it left to do.** The manual's stages and fairing are heavier than the app's were. They are in it since, below.

### Vega-C's masses, and a plan that was lost between two stages (2026-12-25)

**The masses.** The manual gives each stage full and its load (Fig. 1.4.1.a). The app had the empty motors of Avio's product page for the stages' dry masses, with no interstage, actuator or
electronics, and 500 kg of fairing without a source.

| kg | Before | Manual, Issue 1 (Avio, 2025) | Issue 0 (Arianespace, 2018) | Now |
| --- | --- | --- | --- | --- |
| P120C stage, full; its load | 152 600; 141 400 | 155 027; 143 634 | 155 027; 141 634 | 155 027; 141 634 |
| Zefiro 40 stage | 39 469; 36 239 | 40 477; 36 239 | 40 477; 36 239 | 40 477; 36 239 |
| Zefiro 9 stage | 11 496; 10 567 | 12 000; 10 567 | 12 000; 10 567 | 12 000; 10 567 |
| AVUM+, dry; its load | 695; 740 | 695, and 38.6 of hydrazine and 4.8 of helium; 740 | 698 (to be confirmed); 740 | 738.4; 740 |
| Fairing | 500 | 860 | 860 | 860 |
| The vehicle without a payload | 205 500 | 209 842 | 209 802 | 209 842 |

ESA, CNES and VV21's launch kit give 210 t at lift-off. What leaves with a stage is its full mass less its load. The AVUM+'s hydrazine, for its attitude thrusters, and its helium are carried in its dry mass, as every
stage's are in the app. The manual lists the interstages 0/1 and 1/2 under the first stage, 2/3 and 3/AVUM+ under
the third and none under the Zefiro 40; it gives no mass for any and does not say where the 2/3 one is cut. 300 kg of it moved from the Zefiro 9 to the Zefiro 40 would add 180 kg (4.4 %) to the LEO rating.
The adapter counts as payload in the manual, so the vehicle carries none.

*The P120C's load* is the one figure the two issues disagree on, by 2 t in the same full mass. Issue 0's is flown: Issue 1's leaves 193 kg over Avio's empty motor for two interstages and their electronics, where Issue 0's leaves
2 193 and the Zefiros have 1 008 and 504 kg. Avio's product page has 141.4 t and ESA's 143.6 t. With Issue 1's the LEO rating is 4 281 kg, 4.5 % more and 30 % over the published figure, so this choice favours the comparison below, and it was made on the motor's mass alone.
The burn times stay within 0.2 s of the published ones.

**The plan that was lost.** With these masses alone the nose swung on the vehicle's own guidance by up to 10.7° (2 t to 600 and 700 km Sun-synchronous), 90 % of the rated payload to 600 km did not reach its orbit, and VV25 arrived with 138 kg left in the AVUM+; with
Issue 1's load VV25 swung by 38.1° and kept 64 kg. On the ascents searched for the nose swung by up to 34.7° (1 525 kg to 650 km). The pitch-over was not the cause. The Zefiro 9 now just has these orbits, or just lacks them. The moment it lacks one by a metre a second the ascent plan (PHYSICS.md §5.1) ends on the AVUM+
instead, 42 s later and at 0.07 g. Three things then threw the nose about.

- *The line was stretched over the wait.* The correction kept the pitch line's two ends and drew it out to the later end of the burn: in the flight it was first traced on, with the AVUM+ still at 695 kg, its span went from 221 to 1 208 s within a second, its miss from 6e-5 to 4e4, and the nose
  wandered for 10 to 60 s until a search found a plan again. A line is now tried a second time with its turn rate kept where a plan is lost with a coast before its end.
- *The Zefiro 9's tail-off was counted as nothing.* A solid motor that has burnt out fades over a few seconds; with 1.5 t on it the Zefiro 9 still gives 45 m/s. The plan made at the burn-out asked them of the AVUM+, a minute more of its burn, and was lost for
  the seconds until they had come. It counts them now, as a short burn at full thrust taken out of the coast, up to the moment the stage above parts.
- *A plan looked for afresh was the one of least propellant, wherever its nose was.* 1.5 t to 650 km lost its plan by 5 km of height at T+285 s and was given a line 17° higher for it, from which it came down again. A new line is now charged for the turn it asks of
  the nose, as a correction is, and replaces the old one only if it is still four times better.

`tests/nose-swing.ts` had seen only the first. It counts a nose that falls to a low and climbs back, within 30 s of a separation and against the highest it stood in the 45 s before and after, with the last 15 s before the cut-off left out. A nose that rises and
sinks back again it does not count, nor anything further from a separation. The other two did just that. So 75 ascents the app searches for, 1.3 to 1.9 t in steps of 25 kg to 600, 650 and 700 km Sun-synchronous, are measured both ways, in the point mass and to the
insertion: the fall as the test counts it, and the rise, over the higher of its lowest points in the 45 s on either side, with the last 3 s left out.

| 75 searched ascents | The coasts, light stages | The masses alone | The turn rate kept | The tail-off too | The turn charged for too: now |
| --- | --- | --- | --- | --- | --- |
| Largest fall; over 7° | 4.0°; 0 | 34.7°; 8 | 6.3°; 0 | 8.3°; 1 | 3.3°; 0 |
| Largest rise; over 7° | 6.7°; 0 | 33.1°; 22 | 21.8°; 25 | 19.0°; 6 | 19.0°; 5 |

*What is left* are those five, with 1.375 to 1.425 t. The AVUM+ has their last 30 to 56 s. Its plan holds the nose at the lower pitch limit, 15° under the horizon, and arrives a few kilometres under the insertion height; PEG (PHYSICS.md §2j) finds a solution for the first
time less than a minute before the cut-off, takes the nose up to mend the height and brings it down again before the end. With 1 425 kg to 600 km it goes from −15 to +10° and back to −3°, and with 1.4 t to 650 and 700 km it rises by 12 and 14°. As a rigid body the 1 425 kg do the same (16°), and 1.5 t do not. The orbit is reached, and the propellant is within a few kilograms of the
neighbours'. It is the hand-over to PEG on a weak last stage and not the plan, and it is not mended.

The last two changes are held by tests that fail without them (`tests/ascent-plan.test.ts`): the tail-off against the flight's own on Vega-C's first and third stages and PSLV's, the choice on the plan of 1.5 t to 650 km. One flight's nose from the Zefiro 9 to the AVUM+ holds the tail-off as well: it rises by 0.5° with it, by 1.1° without it and by 16° without either.
With an engine out they lose nothing: of 315 point-mass flights of 15 vehicles, with 25, 50 and 90 % of the payload to 500 km and a first-stage engine out from T+3 to T+120 s, the same 149 reach an orbit with the charge for the turn and without it.

**The pitch-over**, chosen again by the rule of PHYSICS.md §5.2 and not from the kits, stays 15° at 0.5 °/s. In the point mass every kick from 8 to 28° puts all of 23 payloads on target (0.3 to 3 t to 500 km, to 2.6 t to 420 km, to 2.3 t to 600 and to 700 km Sun-synchronous):

| Kick, at 0.5 °/s | 8° | 12° | 15° | 18° | 20° | 22° | 24° |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Nose still to come as the plan takes over | 22° | 17–18° | 14° | 10–11° | 8° | 5–6° | 3–4° |
| Δv left, mean of the 23, m/s | 781 | 789 | 793 | 797 | 799 | 801 | 803 |

40 flights dispersed as in PHYSICS.md §2l at 330 and 1 650 kg to 500 km, 1 150 kg to 600 km and 2 070 kg to 700 km all arrive with 12, 15, 18, 22 and 28°; the last has 247 m/s left at the least with 15°, 279 with 22°. 28° runs past the plan, and its nose
swings by up to 5.6°. With 15° the nose arrives 2 to 3° nearer the plan than it did on the old masses (16 to 17° above it),
so nothing asks for another figure. In six-DOF with a crosswind 20 flights at 330 and 20 at 1 650 kg, flown to the end of the ascent, all get there on the 15°, with a swing of 1.5° at most. 22° would bring it 8° nearer, for 1 % more Δv left on the mean, 32 m/s on the heaviest dispersed case, and 2 kPa more max-Q.

**What it does.**

| | Before | Now |
| --- | --- | --- |
| Largest swing, ascents searched for, point mass: 9 of the fleet matrix, VV25 to VV28 | 6.4°, 4.0° | 4.5°, 3.3° |
| The same in six-DOF: 500 km with 25, 50 and 90 %; Sun-synchronous with 50 and 90 %; VV25 | 9.1, 7.5, –; 7.9, 3.1; 3.0° | 4.6, 3.7, 1.3; 3.7, 1.2; 1.2° |
| Largest swing on the vehicle's own guidance, point mass; six-DOF | 0.1°; 1.5° | under 0.1°; 1.4° |
| The pitch-over the search asks for, point mass | 19 to 26° | 11 to 16° |
| AVUM+ propellant left with VV25's 2.3 t: own, searched for | 420, 441 kg | 162, 162 kg |
| Heights at the kits' times, VV25 to VV28, off by: own, searched for | 15.4, 16.5 % | 11.8, 12.2 % |
| Max-Q, searched for; own | 43.8; 40.8 kPa | 40.7; 39.6 kPa |
| LEO rating (3 300 kg published) | 5 106 kg, 1.547 | 4 095 kg, 1.241 |
| 700 km × 98.2° (2 300 kg published) | 3 330 kg, 1.448 | 2 557 kg, 1.112 |

Every orbit of the matrix and of VV25 to VV28 is reached in the band it was. The separations keep their times to 0.3 s; the Zefiro 9 burns longer, so its own comes at T+402 to 424 s (398 to 419 before) against the manual's 430.

*The LEO rating stands on the bound.* The app's search stops when it knows the rating to half a per cent of the no-loss ceiling, 46 kg here: 4 095 kg is delivered, 4 132 is not, and the bound of 25 % lies between them, at 4 125. Searched down to 5 kg the rating is
4 127 kg, 1.251 times the published one, and flown in steps of 4 kg 4 128 is the heaviest that arrives. So the comparison is met as it was set, and it is no clean pass: the model still lifts a quarter more than Arianespace offers. `tests/design-ratings.test.ts` holds both.

*The launch page* warns that a plan is short on paper when it keeps under 150 m/s. For Vega-C it does so from 1 685 kg to 600 km Sun-synchronous and from 1 775 kg to 700 km × 98.2°, where it did from 2 586 and 2 682 kg before, so the 2.3 t it is rated for now fly with the warning. Flown, they arrive, with 162 kg left in the AVUM+ for VV25.

**Other flights.** Of the matrix's other 171 in the point mass the three changes to the plan leave 156 with the same time, mass and orbit to the last digit. The nine of PSLV-XL, whose first and third stages are solids, and six others end within a twentieth of a
second and a hundredth of a kilogram of where they did, on the same orbit; no nose swings more than it did, and none by more than 4.9°. Ariane 64's strap-on is a body of its own and does not change.

**PSLV-XL**, whose first and third stages have a tail-off to count as well, keeps its orbits and its propellant. 0.95 and 1.9 t to 500 km, 1.9 t to 420 km and 0.7 t to a transfer orbit end within 0.1 km and 0.1 kg of where they did on main, on its own guidance
and on the ascents searched for. On its own guidance the nose swings by 0.3° at most, as before. On the searched ones PEG is steering as the third stage burns out, and the nose swings there by anything from 0 to 6.3° (6.5° before), with the payload and with where its 4 s cycle
falls. The change moves which payload meets it: 1.9 t to 420 km goes from 1.7 to 3.1° and 1.7 t from 0.0 to 6.2°, 2.1 t from 6.5 to 0.7°, and 1.9 t to 500 km keeps its 6.3°. PEG's own account of the burn ahead does not know a tail-off; counting it there as well took two of five from 5.7 and
6.2 to 3.4 and 2.6° and changed the other three by under a degree, so it is not the whole cause, and it was not taken. In six-DOF 1.9 t to 500 km
keeps its orbit, its propellant and its swing: 0.1° on its own guidance, 1.6° on the ascent searched for.

**What is left**, beside the nose above. The heights of the kits are still 12 % off: on the vehicle's own guidance VV25 and VV28 are 20 to 25 km too high as the Zefiro 40 goes and at the fairing, on the ascents searched for 33 to 40 km, and on its own guidance VV26 to VV28
end at 200 to 202 km against 231 to 276, because the app inserts at 200. The heaviest payloads are raised in several burns of the AVUM+, which takes longer: VV25 is in its orbit at T+7 122 s (3 410 before), 90 % to 600 km Sun-synchronous at T+7 101 (3 328).

### Falcon Heavy's core and its ship (2026-12-25)

Arabsat-6A's core parts at T+188 s in the model, 215 s planned, and lands 1,159 km out (1,235 km in six-DOF) against 967 km flown.

**A fault of the return guidance, mended.** A core with more propellant than its entry burn can use came down beside its ship, with propellant left. Its burn does not reach the speed it aims at and ends on
its floor at 25 km ([PHYSICS.md](PHYSICS.md) §8.1), and there three things were wrong. The burn ended up to 1 s late in the prediction and 0.5 s in the flight, and the landing point jumped by 500 m from one moment to the next. Its
steering was spread over the time to the target speed instead of the shorter time to the floor: with 17 % kept, 161 m of miss became 69 m, and 3 m now. And the landing burn could lean by 20° at most, where that core comes down 32° off the vertical.
The first two hit flights on today's 12 % as well: with the side boosters expended the core parts at 4 km/s and burns to the floor (miss, point mass; the deck's radius is 30 m). The third shows only where more is kept:

| Core on the ship, side boosters expended | Before | Now |
| --- | --- | --- |
| 1, 6.5, 10 and 15 t to a transfer orbit | 350, 301, 35, 479 m | 5, 5, 2, 7 m |
| 10, 15 and 20 t to 500 km | 367, 542, 312 m | 14, 15, 14 m |
| 30 and 40 t to 500 km | 1, 7 m | 1, 3 m |
| All three home, 6.5 t to a transfer orbit, the core keeping 13, 15, 17, 18, 20 and 25 % | 3, 274, 273, 499, 913, 2,076 m | 3, 4, 3, 6, 6, 6 m |

In six-DOF the first kind landed before too (6.5 t to a transfer orbit and 15 t to 500 km, 2 m both times), because the rigid stage takes a miss out with its landing burn and lights that at up to 20 km for it; with 17 %
kept it ran dry doing so and fell 5.4 km short, and lands within 2 m now with 6.5 t left.

Every other return checked is the same in the point mass, to a metre: Falcon Heavy with all three home (6.5 and 11.5 t to a transfer orbit, 22.5 t to 500 km), its side boosters with 40 t, six flights of Falcon 9 to the pad and
the ship, Super Heavy to its tower.

**The core's reserve stays at 12 %.** Falcon 9's rule would settle near 17 % for it, but between 70 and 25 km there is time to burn 9 to 10 % (PHYSICS.md §13.5); the rest stays aboard.

**The throttle levels, tried and not entered.** The app flew the core at 55 % (50 % since 2026-12-31, above) from T+20 s to the side boosters' separation, and the side boosters at full thrust. NASA's timelines of four flights that
expended the core give both cut-offs: [Psyche](https://science.nasa.gov/blogs/psyche/2023/10/13/key-milestones-for-todays-psyche-launch) T+2:25 and 3:55,
[GOES-U](https://science.nasa.gov/?p=483914) 2:25 and 3:56, [Europa Clipper](https://science.nasa.gov/blogs/europa-clipper/2024/10/14/key-milestones-for-todays-europa-clipper-launch-2) 3:03 and 4:02,
[Roman](https://science.nasa.gov/blogs/roman/2026/08/30/nasa-roman-space-telescope-key-milestones-for-726-a-m-edt-launch/) 2:24 and 3:51. A core on full thrust to T+20 s and again once it is alone empties its 410.9 t by its
cut-off only at 35, 35, 46 and 38 % in between; side boosters that keep 15 % (none on Europa Clipper) fly at 88, 88, 81 and 88 %. With 40 and 86 %, and the kick chosen
anew (2.5°, pitch up to 20°), Arabsat-6A in the point mass, which chose nothing:

| | Now | With the levels | Planned or flown |
| --- | --- | --- | --- |
| Side boosters' cut-off, core's cut-off | T+134.8, 184.6 s | T+144.7, 208.2 s | 150, 211 s |
| Core's separation | T+187.6 s | T+211.2 s | 215 s |
| Core's entry burn, landing | T+462, 583 s | T+476, 598 s | 420, 588 s |
| Its distance | 1,159 km (six-DOF 1,235) | 1,143 km (1,197) | 967 km |

The times of the ascent agree, the distance hardly moves, and flights are lost that fly now. With the core expended the side boosters miss their landing zones, by 1.5 and 3.0 km with 36 t to 500 km and by 29 km with 45 t (the app
lands them up to 45 t from LC-39A and up to 38 t from SLC-40, where 40 t bring them down 44 and 45 m off, just past the pad's edge, at 15 m/s); the largest payload of the expended vehicle falls from 57.0 to 55.4 t to 500 km and from 24.7 to 24.0 t to a transfer orbit. The levels cost 65 to 90 m/s and part the side boosters 10 s later, lower and slower. They then
come home up to a kick of 2.5° only, and the heaviest payloads need 3.5° or more. What holds the kick down is the side boosters' own return: their entry burn lights at 70 km, right after the top of their arc, and takes off the
speed towards the pad the boostback has just given. USSF-44's lit [at 47 km](https://www.astronomy.com/space-exploration/watch-two-spacex-falcon-heavy-boosters-make-synchronized-landings/), 70 s before the landing burn. Lit at 50
or 40 km in a trial, it brings them home with 40 t at 2.5°; at 3.5° with 25° of pitch and 18 % kept, 11.5 t still misses its transfer orbit and the side boosters their pads with 40 t. No set was found in which nothing is lost. The core's level
alone (40 %, the side boosters at full thrust, 3.5°, pitch up to 17°) loses nothing in the point mass, but it is half of what the timelines give, and the core lands farther out, at 1,221 km.

**What moves the distance is what the core keeps.** Arabsat-6A in the point mass, all three home:

| The core keeps | 12 % | 15 % | 17 % | 18 % | Flown |
| --- | --- | --- | --- | --- | --- |
| Distance, the app's thrust and pitch-over | 1,159 km | 1,058 | 999 | 972 | 967 km |
| Distance, with the levels of the timelines | 1,143 km | 1,037 | 976 | | 967 km |
| Entry burn, with those levels | T+476 s | 455 | 443 | | 420 s planned |
| Propellant left on the deck, the app's thrust | 7.7 t | 14.7 | 20.8 | 25.7 | |

So the core of that flight probably parted slower than the app's, with more held back. It is not entered: no source gives what SpaceX kept, the figure would be fitted to this one flight, 11.5 t to a transfer orbit is
lost with 17 %, and the core comes down with 20 t it had no use for. The distance stays a named disagreement.

### S20-LV's vehicle data and the ascents the app searches for (2026-12-23)

The sourced stage data ([S20-LV](development/plan/S20-LV.md)) move three of the lists of named
disagreements in the point mass; the tables of §§1 to 4 keep the values of their own dates.

| Flight | Before | On the sourced data |
| --- | --- | --- |
| Falcon 9 CRS-16 | max Q time, speed at T+100 s, MVac ignition | speed at T+100 s |
| Falcon 9 SSO-A | max Q time, speeds at T+140 s and MECO | the same and the speed at T+100 s |
| Ariane 64 VA267 | none | does not reach orbit after T+463 s on the vehicle's own guidance, which was fitted to a core 7 t lighter; the three heights to there are low |

VA267 is why Launch searches for an ascent: on the one it finds, all eight graded rows agree. Over
the six timelines a search applies to, 46 of 58 rows agree on the ascents found and 33 on the
vehicles' own guidance (`tests/validation/timelines.test.ts`, both lists named row by row; measured
again on 2026-12-24 with the published boost paths and without Falcon Heavy, S20-LV §10 and §11).

The Falcon 9 chart of the placement test reads 22.21 kPa and 157.1 s on these data (22.15 and 157
before), so the question bank goes to revision 3; attempts begun on revisions 1 and 2 keep the
answers and scores they had, and the tolerances stay at 8 % and 4 %.

In six-DOF, where VA267 does fly on its own guidance, three lists move
(`tests/heavy/validation-timelines.test.ts`): VA267's last two disagreements, the heights at booster
and fairing separation, are gone (86.2 km for 87.0, 133.1 km for 127.0); Electron's fairing separates
at T+184.0 s for 187.0 and agrees; PSLV-XL C52's height at ground-lit strap-on separation agrees and
its speed there no longer does (1 133 m/s for 1 304), so its count stays at eleven.

### W-L comparison of the flight models

The [point-mass checks](https://github.com/ROYIN001/Orbitlab/actions/runs/48849168548)
and the [heavy checks](https://github.com/ROYIN001/Orbitlab/actions/runs/49095161356)
used [`8669c5ce`](https://github.com/ROYIN001/Orbitlab/tree/8669c5ceb40dcfabdfd217712806e8ca26cb0569).
The published references in `tests/validation/reference-data.ts` and the tolerances of §1
stayed fixed. W-L held these comparisons out of model development. Earlier fitting of the
vehicles is described in §§1–4. A change in either direction breaks the check of the named
disagreements, even when the total stays the same.

| Comparison | Previous rows in tolerance | W-L rows in tolerance | Test under `tests/` |
| --- | ---: | ---: | --- |
| Five Falcon 9 webcasts, point mass | 50/66 | 50/66 | `validation/falcon9-webcast.test.ts` |
| Five Falcon 9 webcasts, six-DOF | 55/66 | 53/66 | `heavy/validation-falcon9.test.ts` |
| Twelve published timelines, point mass | 76/108 | 73/108 | `validation/timelines.test.ts` |
| Twelve published timelines, six-DOF | 72/108 | 69/108 | `heavy/validation-timelines.test.ts` |

The 108 rows comprise 74 times, 23 altitudes, seven inertial speeds and four insertion
apsides. A missing measurement counts as a gross disagreement. The published references include
planned milestones and events commanded at the published time. These fractions describe the
comparisons available, including those inputs. The checks use unrounded values.

| Model and measurement | Published value and tolerance | W-L result | Change in agreement |
| --- | ---: | ---: | --- |
| Point mass, CRS-16 max Q | 54.0 ± 5.4 s | 48.4 s | Early, now outside |
| Point mass, SSO-A speed at 100 s | 778 ± 83 m/s | 861 m/s | Now inside |
| Six-DOF, SSO-A max Q | 58.0 ± 5.8 s | 51.7 s | Early, now outside |
| Six-DOF, GPS III SV01 speed at 60 s | 359 ± 41 m/s | 317 m/s | Low, now outside |
| Point mass, Atlas V Juno max Q | 46.4 ± 4.6 s | 41.5 s | Early, now outside |
| Point mass, Atlas V Juno fairing | 204.9 ± 20.5 s | 157.1 s | Still early |
| Six-DOF, Ariane 64 VA267 booster separation height | 87.0 ± 14.1 km | 101.8 km | High, now outside |
| Six-DOF, Ariane 64 VA267 fairing height | 127.0 ± 20.1 km | 160.0 km | Still high |
| Point mass, Progress MS-19 insertion | 193 × 240 km | Both missing | Two new disagreements |
| Six-DOF, Progress MS-19 insertion | 193 × 240 km | Both missing | Two new disagreements |

The max-Q callout is compared with the simulated peak of dynamic pressure. The throttle
programme and the new thrust law affect the speed through the lower atmosphere. Atlas V uses
a heating criterion for the fairing (§4). The comparison alone cannot isolate each change's
share of the error. The follow-up on throttle profiles (M-PHYSICS-080, [decision 9](DECISIONS.md))
remains separate from this measurement. No profile was fitted to these results.

For Progress MS-19 the comparison reads the announced parking or target orbit. Both original
checks stopped at the missing perigee. A readout of the same cases found exactly two missing
measurements in each model. The point-mass flight reported a low perigee of 131 km at
T+532.21 s and payload separation at T+533.46 s. The six-DOF flight reported 120 km at
T+532.08 s and separation at T+533.33 s. Neither event supplies the announced pair. Both
models agree with the other twelve rows.

**PSLV-XL C52, F12.** The point-mass comparison in `validation/pslv-first-stage.test.ts`
keeps the 2,143.3 m/s reference at first-stage separation. The catalogue factors for the
S139 and PSOM-XL are the rounded ratios of published peak to mean thrust
(4,846.9/3,400 and 703.5/460 kN, respectively) until 2026-12-23; `src/data/parts.ts` now
carries 1.2 for both, an estimate. The table keeps the ratios of that day.

| S139 and PSOM-XL factors | Separation time | Inertial speed at separation |
| --- | ---: | ---: |
| 1 and 1, flat | 107.38 s | 1,575 m/s |
| 1.43 and 1.53, catalogue | 107.34 s | 1,520 m/s |
| 2 and 2, synthetic extreme | No separation | No speed to compare |

Both completed cases fall short of the published speed. They remain subject to the same
checks on ideal Δv at 107 s and on the separation-speed difference. With both factors set
to 2 the model reports structural failure and vehicle loss at T+29.4 s. The historical
three-speed comparison in §4 therefore applies only to the earlier model.

**Historical flights.** Keep the orbit at a given instant separate from the extremes of
the radius over the next revolution. Both are measured from the equatorial radius.

| Case | Observation on the W-L build | Comparison |
| --- | --- | --- |
| Vostok-1, six-DOF lesson 5.4 | 180.991 × 306.326 km osculating, 180.965 × 324.725 km over a revolution | The osculating apogee misses 327 ± 5 km. The flight reports `evt.targetOrbit` using the physical apsides. |
| Vostok-1, six-DOF return | 15.590 km from the reference, −15.6 km along track and about zero across track | The distance exceeds 15 km and the along-track magnitude exceeds 10 km. The cross-track component is inside 10 km. |
| Mercury-Redstone 3, point mass | 513.038 km downrange, 32.919 km from the reference landing | Both the 25.738 km range error and the landing miss exceed 25 km. |
| Mercury-Redstone 3, six-DOF | 28.367 km from the reference landing | The landing miss exceeds 25 km. The downrange error is within 25 km. |

The Vostok-1 six-DOF recording also exceeded its separate memory limit on this build
(101,678,540 bytes against 101,000,000, with 4,848 frames and no thinning).

### Step schedule and integration

[PHYSICS §2](PHYSICS.md#2-equations-of-motion) describes the two measurements. On the
Falcon 9 flight to the ISS plane, *k* divides the whole suggested step in
`tests/integrator-convergence.test.ts`. Each difference is a vector norm at the same elapsed time.
The position and velocity limits apply to *k* = 1 against 2.

| Elapsed time (s) | Position 1 to 2 (m) | Position 2 to 4 (m) | Velocity difference 1 to 2 (m/s) | Limits (m, m/s) |
| ---: | ---: | ---: | ---: | ---: |
| 60 | 23.27 | 10.59 | 1.018 | 30, 2 |
| 150 | 374.54 | 271.10 | 3.483 | 800, 10 |
| 300 | 1,158.32 | 807.93 | 5.185 | 2,500, 12 |
| 500 | 1,464.05 | 1,557.77 | 7.345 | 3,000, 16 |

The differences meet the absolute limits at all four times. **At 500 s the second halving
increased the position difference by 93.73 m.** This misses the original monotonicity check.
The separate fixed-cadence comparison in `tests/astro-wl-steps.test.ts` passed the 5 cm
and 2 mm limits against 64 RK4 sub-steps on all three flights at 120, 300 and 500 s.
The convergence of the decision schedule remains open under R-23.

### Explicit flight cases (G01)

On the [first group of 14 cases](https://github.com/ROYIN001/Orbitlab/actions/runs/49095161356/job/151020520115),
13 still meet the original fleet test. The Falcon Heavy `leo/25` IGM case enters orbit
but reports `evt.burnAlignmentTimeout` followed by `evt.offTargetOrbit`.
The original acceptance check returns the single failure `no evt.targetOrbit`.
The test now requires this exact failure and event sequence. The paired PEG
case still meets the original test. No guidance settings or limits changed.

Since 2026-12-17 all 14 meet the original fleet test again. With the load relief's limit the
trim torque's alone below Mach 0.3 (`docs/development/reports/kick-recovery-cause.md`, §6.9)
the Falcon Heavy `leo/25` IGM case reaches its target
([heavy run 49916659794](https://github.com/ROYIN001/Orbitlab/actions/runs/49916659794): guidance
engaged at T+163 s, 3,102 m/s left), and the named miss was taken out of the test on the owner's
signature.

### Dispersed flights (G05)

The [W-L navigation set](https://github.com/ROYIN001/Orbitlab/actions/runs/49095161356/job/151020520308)
used the same seed and twenty six-DOF trials. Nineteen reached orbit and eighteen
reached the target. Trial 11 (zero-based) ended with `evt.outOfPropellant`.
Trial 13 reached orbit off target as in the earlier record. This misses the
previous requirements of no losses and at least 19 on target. The test checks
both original limits as named misses and pins the exact trial indices and outcomes.
On the 18 that reached the target the 3σ spreads still meet the original limits.
The comparison is against the simulator's previous run.

Two later changes moved these sets (2026-12-16; `docs/development/reports/kick-handover.md`
and `kick-recovery-cause.md`). The six-DOF kick now ends, at the latest, where the gravity turn
hands over, and below Mach 0.3 the load relief's limit is the trim torque's alone, no longer
the 15° the aerodynamic table is trusted to. With both, on the same seed: the navigation set
is 20 of 20 on target; Falcon 9's standard, PEG and IGM sets are 40 of 40 on target with none
lost (they were 33 with 4 lost to `evt.structuralFailure`); Soyuz-2.1b's set is 29 of 30 with
one lost (26 and 4). Their gates are recorded at those counts on a table the owner signed. The
losses that went were the relief turning the nose into a wind above about 11 m/s at low speed,
a property of the model's guidance and not of the vehicles.

### Regression references and lessons

The six-DOF fingerprints recorded in the 8 m/s crosswind were re-recorded on 2026-12-16 for the
load relief's limit below Mach 0.3 (`kick-recovery-cause.md`, §6.7, the table the owner signed):
16 of the 21 catalogue rows of `tests/heavy/sixdof-fingerprint.test.ts` and Falcon 9's and
Soyuz-2.1a's flex goldens (`tests/flex-golden-harness.ts`), each with its earlier value beside it.
Those flights move by 0.6 m to 3.0 km at T+160 s; the five rows that never met the 15° ceiling,
and every flight in calm air, are the same to the last bit.

OE-9 step 2 (2026-12-22, `3B-OE9-callers.md`, the table the owner approved) re-recorded two of the 27
point-mass fingerprints, `vegac/sso/50` and `pslvxl/sso/50`: the sun-synchronous target is 0.023°
higher. The other 25 are the same to the last bit.

What the whole-burn plan had left (2026-12-25, the sections above) moved eight of the 27 point-mass
fingerprints (Soyuz-2.1a, Soyuz-2.1b twice, Vega-C twice, PSLV-XL twice, and Angara-A5 with a
25 % payload) and five of the 21 six-DOF ones (Soyuz-2.1a and 2.1b, Vega-C, PSLV-XL, Proton-M). The
identity fixture changed in the three vehicles whose data changed (Soyuz-2.1a and 2.1b, Vega-C), and
the assessment flights in `soyuz-iss` alone; Soyuz-2.1a's two flex goldens and one figure of the
re-check fixture (the peak load its abort expects, by 5e-7 g) changed too. The earlier values stand beside the new ones in each file.

The signed W-L table uses a single set of results from the identified build, including the
27 point-mass and 21 six-DOF fingerprints, six flexible-body comparisons, the Apollo 11
reference, assessment flights and lesson records. These checks detect changes in the
simulator. Only comparison against external evidence tests agreement with observed flights.
On 13 December 2026 the owner signed the [table](development/reports/W-L-rerecord.md)
and requested a stop before confirmation. The [Node and Chromium comparison](development/reports/W-L-engine-comparison.md)
exceeded both limits in S20-WL Task 4 item 3. The per-field checks passed on all six records.
After correction the original limits pass on both datasets. See [PR #304](https://github.com/ROYIN001/Orbitlab/pull/304) for the confirming run and independent count.

- Lesson 1.4 retains its 17,500 kg payload minimum and 150 m/s reserve. The worked 17.5 t
  flight leaves 230.718 m/s. At 18 t it leaves 148.580 m/s and misses the reserve.
- Lesson 5.3 compares the simulated 95.2094 min with the historical 96.2 min.
  The point-mass flight at 83.6 kg reaches 213.397 × 856.520 km and reports
  `evt.offTargetOrbit` against 215 × 939 km. A correct reading can earn lesson credit
  even though the simulated flight misses the historical target.
- For A1 (12.1) and R2 (14.2), the task gives the two heights printed in the
  insertion event. For 252 × 35,740 km, Kepler's ellipse gives a = 24,374.137 km,
  e = 0.727985 and T = 631.181 min. The instantaneous osculating ellipse gives
  a = 24,405.245 km. The exercises use the displayed pair with their original
  tolerances. The planned 250 × 35,786 km differs by 22 km in a, within the A1
  tolerance and outside the R2 tolerance.
- P1 (13.1) gives 1,428.859 min at the achieved height. The textbook 1,436.07 min
  misses the existing ±5 min band. P6's eclipse comparison differs by 67.222 s,
  outside the 60 s reference band. Both discrepancies remain recorded.
- New placement tests use bank revision 2. Earlier attempts, including those
  without an explicit revision, retain the previous chart keys of 22.36 kPa and
  157.1 s. The W-L chart reads 22.15 kPa and 157 s. Tolerances stay at 8% and
  4% respectively. The old scoring fingerprint and the original audit sample
  remain checks on revision 1.
- Lesson 15.2 (S2) retains the 1,500 m peak position error limit through third-stage cut-off.
  The [S2 supplement](development/reports/W-L-rerecord.md#s2) records a 1,408.12 m pass at the
  previous pack time and a 1,557.64 m miss at the signed time for the same answer.
  The alternate worked example still passes at 363.75 m. The October results above refer to an earlier model.
- The 1,650 kg Vega-C reference flight lights AVUM+ at T+339.24 s, with the next ignition
  at about T+3,023 s (T+411 and 3,056 s with its coasts and its manual's masses, 2026-12-25). The later burn was previously described as the first.
- For Electron's 150 kg “No Time Toulouse” mission the point-mass fairing event at
  T+182.32 s is inside 187 ± 18.7 s. The six-DOF event remains outside. Neither result
  changes the list. The separate fleet check uses a 200 kg payload.
- The re-check retains two borderline records and the original THEOS-2-class submission.
  Its lifetime, data per day and Δv margin differ on re-check. Its grade is still a pass.

### Commands

```sh
npx vitest run tests/kepler.test.ts tests/orbit-playground.test.ts tests/maneuvers.test.ts tests/maneuver-setup.test.ts tests/budget.test.ts tests/applications.test.ts   # the Orbit section, ~3 s
npx vitest run tests/sgp4.test.ts tests/omm.test.ts tests/real-sky.test.ts tests/satellite-catalogue.test.ts tests/passes.test.ts tests/uncertainty.test.ts   # real satellites, ~3 s
npx vitest run tests/activity.test.ts tests/propagator.test.ts                   # the Sun's activity in the lifetime, ~5 s
npx vitest run tests/astro-propagate-nature.test.ts tests/astro-propagate-short-period.test.ts   # §6a: the mean method against the Cowell method, Orekit's lifetimes and the fixed-axis track, ~7 min
npx vitest run tests/astro-propagate-drag.test.ts tests/astro-propagate-mean.test.ts   # PA-R's drag reference; the app's twenty pinned lifetimes
npx vitest run tests/conjunction.test.ts tests/overflights.test.ts tests/reentry.test.ts   # the military track, ~6 s
npx vitest run tests/screening-filter.test.ts                                    # P2.5: the screening's time filter, ~30 s
npx vitest run tests/msis.test.ts tests/earth-orientation.test.ts tests/cdm.test.ts tests/sensors.test.ts tests/case-worksheets.test.ts   # P2.5, ~10 s
npx vitest run tests/ballistic.test.ts                                           # P2.5: the fitted drag, 66 stages, NAPA-2, ~2 min
npx vitest run --config vitest.heavy.config.ts tests/heavy/reentry-agencies.test.ts   # P2.5: re-entries the agencies' way, 100 objects
npx vitest run tests/d01-vehicles-identity.test.ts tests/d01-fleet-fingerprint.test.ts tests/parts.test.ts tests/parts-engine-masses.test.ts tests/design-*.test.ts   # the Build section (D01–D05)
npx vitest run --config vitest.heavy.config.ts tests/heavy/sixdof-fingerprint.test.ts   # D01: 22 six-DOF flights of 160 s, ~4 min
npx vitest run tests/integrator-convergence.test.ts tests/astro-wl-steps.test.ts   # decision cadence and RK4 sub-steps
npx vitest run tests/validation                                                   # point mass
npx vitest run --config vitest.heavy.config.ts tests/heavy/validation-falcon9.test.ts   # six-DOF, ~6 min
npx vitest run --config vitest.heavy.config.ts tests/heavy/validation-timelines.test.ts # six-DOF, ~13 min
npx vitest run --config vitest.heavy.config.ts tests/heavy/screening-filter.test.ts     # the time filter's whole sweep, ~4 min
npx vitest run tests/d06-satellites-identity.test.ts tests/phase4-contracts.test.ts tests/eclipse.test.ts tests/power.test.ts tests/satellite-attitude.test.ts tests/link.test.ts tests/imaging.test.ts   # D06's cores, ~2 s
npx vitest run tests/d06-*.test.ts                                                # D06: the model, templates, hand-off, Launch, Fly it's verdict, ~35 s
npx vitest run tests/d07-*.test.ts                                                # D07: revisit, lifetime searches, the trade table, the page, ~40 s
npx vitest run tests/live-stepping.test.ts tests/instructor-mode.test.ts tests/scenario-link.test.ts tests/recheck-core.test.ts tests/recheck.test.ts tests/recheck-design.test.ts tests/design-lessons.test.ts tests/design-authoring.test.ts tests/design-lesson-example.test.ts tests/lesson-grading-end.test.ts tests/teacher-lessons.test.ts   # T01, T02, ~1½ min
npx vitest run tests/lesson-pack-format.test.ts tests/lesson-packs.test.ts tests/lesson-packs-design.test.ts   # T03: the packs, their flights and their designs, ~12 s
npx vitest run --config vitest.heavy.config.ts tests/heavy/custom-satellite-sixdof.test.ts   # D06: two copied satellites in six-DOF, ~20 min
npx vitest run --config vitest.heavy.config.ts tests/heavy/lesson-packs-sixdof.test.ts      # T03: lessons 15.1–15.3 in six-DOF, ~6 min
npm run build && CHROMIUM=/path/to/chromium node tests/browser/run.mjs satellite requirements recheck lesson-packs   # Phase 4 in Chromium, 1–2 min each; recheck is T02's Chromium half
```

The Phase 4 times were measured on 2026-10-01 on the shared four-core build machine, under a load
of about nine; the journeys' under a load of about seventeen.

When the disagreement list changes, its assertion prints the comparison table for that flight.
An earlier failure, such as a missing event, can stop the test before the table prints.
Record any intended list change and its findings here in the same commit.
