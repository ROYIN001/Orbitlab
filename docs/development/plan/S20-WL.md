# S20 W-L — the Launch side moves onto the new base. Work plan

> **Status, 2026-12-05: revised after five readers with no context (§8), then after the audit follow-up merged and a sixth reader checked the citations (PA-P #300, PA-D #301, #302; main `c27b3754`), then after the step-schedule measurement of answer 26.ก ([W-L-measure-steps](../reports/W-L-measure-steps.md), "steps") and the owner's answer 27.ก, which adds Task 3 (k), and after the pre-checks of Task 1's bounds, a seventh reader and the owner's answer 28.ก (2026-12-06). **Dispatched on 2026-12-06 (the owner's "29.ก", DECISIONS, "Decided 2026-12-06"): `claude/s20-wl` from main `ef375870`.**
>
> **The answers.** The owner's answers are recorded in [DECISIONS](../../DECISIONS.md), "Decided 2026-12-01", in the "evening" and "night" rows: "1.ก 2.ก 3.ข 4.ค 5.ข 6.ก 7.ก 8.ข 9.ก 10.ก 11.ก 12.ก", then "15.ก", "16.ข", "17.ก", "18.ข", "19.ข" and "20.ก". 13 and 14 were the Pages fixes, now done. Questions 21 to 26 came from the readers' points and the audit, and were answered on 2026-12-04: "21.ก 22.ก 23.ข 24.ก 25.ก 26.ก" (DECISIONS, "Decided 2026-12-04"; §7). 26.ก asked for a measurement before dispatch: it is [W-L-measure-steps](../reports/W-L-measure-steps.md), reviewed independently, and question 27 came from it, answered on 2026-12-05: "ก" (DECISIONS, "Decided 2026-12-05"); question 28 came from pre-check C, answered on 2026-12-06: "ก". §7 records each answer and what it changes.
>
> **Seven answers moved the plan away from the draft's recommendations:**
> - the true Sun everywhere (3.ข);
> - the EGM2008 field to degree and order 20 everywhere in the flight, debris included (4.ค);
> - the flight uses the Earth-orientation table (5.ข), and imports it in its code (16.ข);
> - the flight flies NRLMSISE-00 above 86 km, in orbit and for debris (8.ข);
> - a speed task with a target of no more than ×3 against today overall (15.ก);
> - the vehicle's own models (guidance, the navigation filter, the gates' orbit measure) take the full field too (18.ข);
> - the flight uses the data the deploy refreshes; tests fly the committed snapshots, and a result records which data it was flown with (19.ข).
>
> **The measurements behind it.** The draft (`b560f42f`) was measured on 2026-12-01: [W-L-measure-refs](../reports/W-L-measure-refs.md), [W-L-measure-orbit](../reports/W-L-measure-orbit.md) and [W-L-measure-flights](../reports/W-L-measure-flights.md) (revised at `dc68a4bf`). After the answers, [W-L-measure-air-field](../reports/W-L-measure-air-field.md) was added (revised at `e6340e7d`). All four were made in scratch trees whose `src/` is main's `d61d9654`, and each was reviewed independently. They are cited as "refs", "orbit", "flights" and "air" with their section. The bounds that §6 marked "to be pre-checked" were pre-checked on 2026-12-05 with reference tools only, at main `c27b3754`: [W-L-precheck-A](../reports/W-L-precheck-A.md) and [W-L-precheck-B](../reports/W-L-precheck-B.md) ("pre-check A", "pre-check B"), with stand-ins of the interface where its modules do not exist yet, both reviewed independently; each bound in Task 1 now says its figure. Task 1's two cases of Task 3 (k) were pre-checked on 2026-12-06 with scratch switches on today's code: [W-L-precheck-C](../reports/W-L-precheck-C.md) ("pre-check C").
>
> **What follows, in order:**
> 1. D-64's widening merged as a pull request of its own (#295, `4f8c52f7`; Task 0, item 1).
> 2. The bounds marked "to be pre-checked" in §6 are pre-checked with reference tools only (`HANDOVER-S20.md` §5, rule 1): **done** on 2026-12-05 (pre-check A and B).
> 3. More readers with no context try §6 as each seat, until the points they find are narrow; §8 records each reader's points and what was done.
> 4. **W-L waited for PA-P** of the S20 audit follow-up ([S20-audit-followup.md](S20-audit-followup.md); the owner's "ก." of 2026-12-02), and the owner said to wait for that session to finish (2026-12-02) and then to go on (2026-12-04). PA-P merged as #300 (`7195eff2`), then PA-D (#301) and the budget's refresh offset (#302); main is `c27b3754`, its D-64 hash `f7502372…`, the same as PA-P's head `ae1be30b`, where PA-P's heavy and fleet run 47344839300 is green (34 heavy, 6 fleet). PA-P changed files this plan cites by line (`src/lessons/recheck.ts`, `tests/recheck.test.ts`, `tests/browser/journeys/recheck.mjs`, `tests/activity.test.ts`, `tests/propagator.test.ts`, `src/orbit/lifetime-altitude.ts`, `src/ui/orbit/playground.ts`), added `src/orbit/eop-table.ts`, which this plan takes as the flight's table, and PA-T changed `scripts/verification/change-map.json` and `tests/integrator-convergence.test.ts`. A sixth reader checked every citation into them on this main (§8), and they are corrected.
> 5. The orchestrating session asks the owner to dispatch, with the author's calls of §6 and the held-out set (§7). Nothing is dispatched before that word.
>
> **References.** The spec is [S20-physics-foundation.md](S20-physics-foundation.md) ("S20"). Six of the owner's answers supersede sentences of it (§1.4); S20's amendment 20, made in this plan's pull request, records them. The inventory is [W-L-inventory.md](../reports/W-L-inventory.md) ("inv."). The form is that of [S20-WO.md](S20-WO.md) §7 and §8.

## For the owner, in short

- **What W-L does.** W-L moves the Launch section onto the new base:
  - both flight models, and the lessons and Build that fly them;
  - and, by 3.ข and 7.ก, the Orbit tools' last old functions and their LTAN.

  Every recorded flight moves once. Every moved value is re-recorded from one table that the owner signs (Task 4).
- **The flight after W-L:**
  - pads, heights and the vertical on the WGS-84 ellipsoid;
  - the EGM2008 field to degree and order 20 for the vehicle, its coasts, every falling piece, and the vehicle's own guidance, navigation and orbit measure;
  - NRLMSISE-00 above 86 km, with the day's solar activity;
  - the Earth's angle with UT1 and the pole, from the Earth-orientation table, refreshed with each deploy;
  - the true Sun for LTAN, in Launch and in Orbit alike;
  - the nozzle thrust law, with Raptor 2's published exit area;
  - the guidance on the geodetic vertical;
  - the point mass's steps landing on separation, depletion and the other changes it knows in advance, its hold-down release at T−0, its fairing judged on the state it goes in, and the strap-on throttle step at its time (27.ก, 28.ก);
  - each result saying which Earth-orientation and solar data it was flown with.
- **One stop for the owner comes for certain, and one may come:**
  - **The size (D-38), certain.** The Earth-orientation table is in the code already since PA-P (#300; its refresh headroom by #302, "R-21"), and the flight takes that same module, so W-L adds the flight's code (the fast field, NRLMSISE-00 in the flight, the nozzle and its texts) and, by 23.ข, the solar history and forecast: a fifth reader's scratch build measured those three files together at `precache code` +93 kB and `other chunks` +97 kB, of which the table's 75 kB is now paid. The ceilings at main `c27b3754` are `other chunks` 2,368 kB, `precache code` 11,312 kB, `precache data/` 1,394 kB and `precache` 12,706 kB. The figures to sign come from the implementation's build, at the end of Task 3.
  - **The speed (15.ก), only if ×3 is missed.** Measured on unit probes, everything but the six-DOF, the true Sun and the nozzle flies the fleet 6.9 times slower than today, against the target of ×3. The fast field routine is already counted in that figure. If the speed task cannot reach ×3 without changing an answer, the plan comes back to the owner with the numbers.
- **The runs.** W-L needs a green run on its base commit, a run on its head that is red by design (every recorded flight moves), and a confirming run after the re-record. By 21.ก the base is PA-P's green run, so W-L dispatches two: the head and the confirming run (§6, global constraints).
- **Calls the author made that the owner has not.** §6 lists them under "Calls made by the author". The main ones:
  - which site takes which model (the site table, §6);
  - NRLMSISE-00 gives the density only; Mach and the drag coefficient keep the table's temperature;
  - NRLMSISE-00 moves into the base, so the flight can import it;
  - flights after the table's last day hold its last values;
  - the held-out set.

## 1. What W-L is, and what it is not

### 1.1 The spec's row, and the answers that changed it

> W-L | Launch side. Resumes the parked re-baseline (R4.2-RB) and moves every Launch seam onto the new base in the same batch: J2 in point-mass ascent and coasts, the pad and air heights on WGS-84, guidance in the geodetic frame, the nozzle thrust law, published exit areas, sidereal time and the Sun's direction from PF-11 and PF-14, one LTAN convention (M-PHYSICS-028), long-term answers on the lifetime model (M-PHYSICS-022), the close-out. Every fingerprint is re-recorded once. (S20:179, as written before amendment 20)

As answered on 2026-12-01, the row now reads with these changes:
- "J2" becomes the full field everywhere in the flight (4.ค), in both flight models (17.ก) and in the vehicle's own models (18.ข).
- "One LTAN convention" is the true Sun (3.ข).
- "Long-term answers" becomes the flight itself flying NRLMSISE-00 above 86 km (8.ข), in both flight models (17.ก).
- Sidereal time takes UT1 and the pole from a table the flight imports (5.ข, 16.ข), refreshed with each deploy (19.ข); before the table's first day, UT1 = UTC and no pole (20.ก).
- The Orbit tools' last old functions switch in the same batch (7.ก).

W-L follows S20 Appendix A. Answers of 2026-10-17 and 2026-10-18 that still hold: D-51 (`DECISIONS.md:239`, `:250`), the thrust law "ข" (`:251`), a vacuum engine in the air (`:253`), and the re-baseline's answers (`:299-311`, `:318-326`), with three exceptions that later answers replaced:
- "2.ก", re-deriving the historical vehicles in the re-baseline: left for later by 9.ก (§1.4);
- "5.ก", S2's bound of 1,000 m: 1,500 m by 12.ก (`:322` records the disagreement);
- "1.ข", ceilings raised by the nozzle law's measured sizes: the nozzle's size goes into the one D-38 stop of Task 3, signed with the rest.

Among the answers that hold is "11 ก": the fleet gate on the physical apsides in both flight models.

### 1.2 What it carries

| Seam | Item, answer | Today | After W-L |
|---|---|---|---|
| Gravity | M-PHYSICS-023; 4.ค, 17.ก, 18.ข | central gravity in point-mass steps, Kepler coasts; J2 in `stepOrbit`, the six-DOF, the vehicle's predictors and Apollo | EGM2008 20 × 20 by the base's routine, made fast bit for bit, at every site of the site table (§6): both flight models, coasts, debris, the planner's forecasts, guidance, navigation, the gates' physical apsides, Apollo's Earth term |
| The `e >= 1` fallback | M-PHYSICS-026; "1.ก" of 2026-11-29 | a 10 s chain, never reached in a pinned flight (flights 4i) | `keplerUniversal` |
| Pads, heights, air heights | M-PHYSICS-024 (b) | a sphere | the base's WGS-84 geodesy; the six-DOF's ground contact on the ellipsoid |
| The vertical | M-PHYSICS-082; "10.ข", 2.ก | radial | the ellipsoid normal for the vertical rise, kick, stored programmes, gravity-turn floors and azimuth holds, and the pitch readout; PEG and IGM stay radial |
| The air above 86 km | M-PHYSICS-022; 8.ข, 17.ก | the exponential table | NRLMSISE-00 at the WGS-84 place with the day's indices, in both flight models, ascent, orbit, coasts and debris; the table stays below 86 km |
| The Earth's angle | PF-10, PF-11; 5.ข, 16.ข, 19.ข, 20.ก | two rates, UT1 = UTC | the base's GMST-82 on UT1 from the imported table, and the pole in the Earth-fixed turn; zero orientation before 2019-01-01 |
| The Sun and LTAN | PF-14, M-PHYSICS-028; 3.ข | the almanac Sun in Launch, the mean Sun in Orbit | the base's Sun turned to TEME of date, everywhere |
| The thrust law | M-PHYSICS-081 | `F_vac − (F_vac − F_SL)·p/P0` times the throttle | the nozzle law with flow separation |
| Exit areas | M-PHYSICS-083; 11.ก | implied by the thrust pairs | Raptor 2 1.3406 m² (FAA); F-1 and Vulcain 2.1 kept, with the reason recorded |
| The data a flight reads | 19.ข | the deploy refreshes the files; the flight reads neither | the flight reads the refreshed table and indices; tests fly the committed snapshots; each result records which data it flew |
| Historical checks | M-PHYSICS-084 (datum); 9.ก | measured on a sphere | measured on WGS-84, misses pinned by name |
| Close-out | M-PHYSICS-085 | — | the answers of 2026-10-18; S2's bound stays at 1,500 m (12.ก) |
| Orbit tools' last old functions | 7.ก | `sunDirectionEci`, `gmst`, `eopAt`, `earthAngle`, `temeToItrf`, `ephemeris-series` | the base |
| The step schedule's local defects | PF-15, VALIDATION R-23; 26.ก, 27.ก | separation timed from the burnout step's start; changes known in advance not landed in the point mass; the hold-down release a prelaunch step late; the fairing judged on step-start values; a landed depletion missed by rounding; the strap-on throttle step a step late; no way to halve the integration step alone | each fixed from a failing test (Task 3 (k), 27.ก and 28.ก); a sub-step count for the point mass, default 1, so that a test bounds the integrator's own error apart from the decision cadence |
| Two silent fallbacks | PF-04 | `sim/rendezvous.ts:262-268`, `rendezvous/plan.ts:125` | fixed, each from a failing test: a warning, no burn on the guess (22.ก) |
| Constants | M-PHYSICS-015; 6.ก | bit-identical duplicates | one definition each, values unchanged; a literal guard with an allowlist (Task 2, item 1) |
| `claude/pd-r41-s1` | R4.1 | — | taken as it is (Task 0, item 2) |
| Change map, D-64 | S20:187-190; 10.ก | — | D-64 by its own pull request now (#295); the change map in Task 3 |

### 1.3 Must not move

- **The propagator's references, as PA-P left them** (signed 2026-12-04, `reports/PA-P-rerecord-2.md` rows 1 to 19): `tests/eo-phy-6/ref/propagator.json` (its cases fly at zero Earth orientation), `ref/msis.json`, `tests/fixtures/astro/propagate/lifetimes.json` (held within 0.02 % plus a noise floor by `tests/astro-propagate-mean.test.ts`, not bit for bit) and `tests/fixtures/astro/propagate/nature.json` (bit for bit: its check, `tests/astro-propagate-nature.test.ts:200-240`, digests the Cowell core with the full field and NRLMSISE-00 drag, the sharpest witness of Task 2's items 2 and 3). This holds because:
  - `constants.ts` keeps its values (6.ก);
  - the field routine is made fast without changing a bit (Task 2);
  - NRLMSISE-00 is moved byte for byte (Task 2), and any later change to it for speed keeps every bit (Task 3).

  These pins are the sharpest check that both changes really leave the answers unchanged.
- **The base's own reference tests** (`tests/astro-*.test.ts`) and SGP4. Where one imports a module that W-L deletes, it is pointed at a frozen copy in Task 1 with its assertion unchanged (§6, "Deletions").
- **Orbit figures checked against outside references** that passed with the base's functions swapped in: passes, overflights, power, coverage, `kepler`, `maneuvers` and 18 of the eclipse cases (orbit 4h). Under 3.ข a figure that reads the LTAN moves. Task 3 (f) lists every such figure before changing anything; a listed one is a re-record row, and any other move of these figures stops the task.
- **The THEOS-2 design record** of the re-check fixture: its design inputs (the LTAN, heights, the satellite). The node it derives through `raanForLocalTime` moves under 3.ข and is a row of Task 3 (f)'s list.
- **The DE441 table of the Apollo week.**

### 1.4 What W-L leaves, and what in S20 it supersedes

**Left for later** (PA-P has since closed two items of the first list: the gap between the two lifetime methods, now within 3 %, and `sat.dvMargin`'s tolerance, now of its own kind, `drag`, at 1e-4):
- the historical vehicles' re-derivation (9.ก);
- Phase 4 (S20 §5.5);
- the other seventeen launchers beyond S20 §6's rule;
- M-PHYSICS-080;
- per-engine wall pressures;
- OE-4's Lambert plan under J2;
- NRLMSISE-00's temperature for Mach and drag (the table's stays; a call of §6);
- the table's temperature from 82 to 86 km (PA-T's known miss, pinned in `tests/atmosphere-standard.test.ts`): `atmosphere(h).T` is the molecular-scale temperature up to 86 km, 0.012 to 0.079 K above the standard's kinetic temperature from 82 km, and the kinetic 186.87 K above it, a step of 0.08 K at 86 km (2e-4 of the speed of sound); W-L's Mach and drag coefficient read the table as today's flight does, so W-L neither moves it nor fixes it;
- extending the Earth-orientation table before 2019;
- the constants that have two values today (Task 2, item 1);
- the flight's convergence with its step (27.ก; steps §1e, §2 and "What it suggests"): a package of its own after W-L, with model decisions first: the point-mass guidance as a continuous law (evaluated at each RK4 stage, about twice the wall time) or a sampled controller at a fixed cadence like the six-DOF's; the max-Q bucket's hysteresis (`qEnd`, carried by the type and its validation but not read); the solid propellant as an integrated state; event location for the guidance's switches, the ascent cut-off and the burn completions.

**Superseded in S20,** recorded as its amendment 20 in this plan's pull request:
- PF-14's row (S20:166): "the mean Sun of `src/orbit/kepler.ts` stays as a named convention". It does not stay (3.ข).
- PF-15's row (S20:167): "W-O". It is W-L ("1.ก" of 2026-11-29).
- The size rule (S20:170): "A table larger than 30 kB is a data file fetched on demand". The flight imports the 75 kB Earth-orientation table (16.ข). The same paragraph's target of 40 kB added to the flight core is not met (+130 kB per flying worker measured, air §4); the D-38 stop of Task 3 puts it to the owner.
- The W-L row's "J2" (S20:179). It is the full field (4.ค, 17.ก, 18.ข).
- S20 §10 (:288): "only long-term answers move to the lifetime model". The flight flies NRLMSISE-00 above 86 km (8.ข). The ascent below 86 km stays US Standard 1976.
- S20 §5.3 (:190): "`src/astro` joins the list". D-64 now hashes the files the suites reach (10.ก), which includes the `src/astro` files they reach and not the rest.

S20 §10's "historical flights keep UT1 = UTC" holds, by the owner's 20.ก.

## 2. What the inventory and the measurements found

The draft's §2 stands, with these points made sharper by the answers:

1. **The parked branch's companion fixes are needed on main.** These were measured with the seams alone (flights 4c):
   - J2 coasts leave 12 of the 21 accepted fleet rows off target, judged on the osculating ellipse. Judging alone on the physical apsides accepts 5.
   - Today's own flights pass the physical-apsides gate on 8 of 27 rows.
   - On WGS-84 pads Angara-A5 breaks up (46 kPa at T+200 s).
   - With the pad on the ellipsoid and the contact still on the sphere (`rigid/debris-runtime.ts:119`), all 21 six-DOF flights break up at lift-off.

   The branch's `73bf55e`, `e028158`, `52a2521` and `ba4572d` address these. That they suffice on main is not shown.
2. **Gravity (4.ค).** The terms beyond J2 are 3 to 46 m under thrust and up to 1.2 km over a 100-minute coast (refs 4b). The general 20 × 20 routine spends most of its time allocating two arrays. A fast routine (kept arrays, tabled coefficients) gives the same doubles at 600,000 of 600,000 components: 2.1 µs against 5.5 to 7.4. With it the fleet flies ×2.88 against ×7.09 (air §2). Turning by the flight's own angle is bit-identical to `framesAt`'s turn at zero orientation (air §2).
3. **Air (8.ข).**
   - NRLMSISE-00 costs 27 to 50 times today's table per call. 43 % of the flight's force evaluations lie between 86 and 1,000 km, 58 % of those for debris (air §1).
   - Through `airDensity` as it is, the fleet flies ×7.0; by the flight's own turn (route "Ac"), ×4.8. The two routes give the same answers to within 1.2e-6 m in an apsis, though not to the bit.
   - The fleet moves by at most 69 m in perigee and 114 m in apogee, with every verdict and every debris outcome unchanged.
   - The in-flight re-entry of a 200 × 500 km stack takes 1.30 to 1.38 times the table's days with September 2026's indices. ECSS low against high gives 3.5 times.
   - **No variant measured passes the propagator guard** (`tests/propagator.test.ts`, test at `:186`), because each imports from `src/astro/propagate`.
4. **The Earth-orientation table (5.ข, 16.ข).**
   - `public/data/earth-orientation.json` is 75,123 B and covers 2019-01-01 to 2027-10-02.
   - Imported, it adds +75 kB to `other chunks` and `precache code`, and +86 kB to every flying worker's load (air §3).
   - It moves the 2026 fleet by micrometres in the apsides and 3.2e-5° in the node, 3.8 to 3.9 m along a 500 km orbit.
   - The deploy workflow refreshes it before each build (`.github/workflows/deploy.yml:153`, `npm run snapshots`; `scripts/refresh-snapshots.ts:100`), as it does `space-weather.json`. By 19.ข the flight flies the refreshed data; tests fly the committed files, which pull-request CI builds as they are.
5. **All together** (the seams, the fast field, the cheap air route and the table, the indices held at ECSS moderate): the fleet flies ×6.91 against today, ×2.87 against the seams alone on the same flights. `other chunks` and `precache code` grow by +77 to +79 kB each, and every flying worker loads +130 kB (air §4). Not in that build: the nozzle code and its texts, the true Sun, the day's indices, the Orbit swap (+94 B) and `claude/pd-r41-s1` (+73 B).
6. **The Orbit swap (7.ก)** moves six tests (orbit 4h). With the base's Sun through `framesAt` on every call it makes three test files 5 to 13 times slower. **The LTAN change (3.ข) on the Orbit side was not measured:** which designs, presets and pinned figures move is the first item of Task 3 (f).
7. **D-64 missed 143 of the 309 files the heavy and fleet suites reach** (orbit 4l). 10.ก widens it, by its own pull request (#295).
8. **Corrections of the first draft, kept:**
   - the flight's two Earth angles drift 0.25 m a day, not 4.15 m;
   - the three WGS-84 codes are one code three times;
   - the 0.45° eclipse case pins two old functions and is not a tolerance;
   - W-O's propagator reference reads `constants.ts`.

## 3. The parked re-baseline branch (answer 1.ก: port from a ledger)

`claude/charming-archimedes-01p1h5-wip-rebaseline-snapshot` (`5d942b45`) is a source of commits, not merged. Task 0 writes the ledger. Each commit is marked as one of:
- *taken as it is* (reviewed again as new code): the nozzle files `c6191ee`, `169b687`, `11b0cbb` with Raptor 2's area replaced (11.ก); the texts `93423a5`, `7d5ef17`; `102eca5`, `a744ea7`, `89d57ff` after a read against main;
- *redone on the base*: `e5bb419`, `1f42ab2`, `73bf55e`, `52a2521`, `e028158`, `8b24c6d`; `f96d39f` (24.ก); `e443bb3` ("a replay interpolates a coast on the J2 coast it was flown on") as the replay's interpolation on the coast the flight now flies (site table); `ba4572d` as Angara-A5's one adjustment (Task 3 (b));
- *dropped*: documents, plan tables; `c71902b` ("one body for the fast geodetic height and latitude", in `physics/geodesy.ts`, which W-L deletes); `bbb191d` (its 16 assertions are retired by "11 ก"); `153832f` ("the guidance's vertical stays the radius; only the pad is level"), superseded by 2.ก, whose geodetic vertical Task 3 (e) builds, the pad's level stack included.

The two commits of `…-wip-rb-instr` (the instruments on WGS-84, "3.ก") are test-only and are redone by the reference author in Task 1. `63f631fc` and `83df8bd6` (tests) go to the reference author too; `a744ea7` and `102eca5` to Task 3 (b); `89d57ff` to (c); `f96d39f` and `b18ce48c` (the drawn Earth and its sky on the ellipsoid) to (j), by answer 24 (ก). The texts the ledger's commits change (for example `eq.note.centralGravity` in `1f42ab2` and `73bf55e`, and those of `c6191ee`, `93423a5`, `7d5ef17`) are wording, **[owner signs]**, listed with Task 4's table. The branch stays as it is until W-L merges. Its "before" column equals main to the digit; its "after" columns are a second witness, not a prediction (flights 4c).

## 4. Measurements made before the plan (2026-12-01)

The draft's thirteen (4a to 4m) are recorded in the three reports, revised at `dc68a4bf`. The numbers this plan rests on:

| Item | Key numbers | Report |
|---|---|---|
| 4a pads, vertical, angle, Sun | pads 3.9 to 24.6 km; vertical 0.035° to 0.192°; both angles within 0.143″ of `gmst82`(UT1), drifting 0.25 m a day; the almanac Sun within 0.0099° of the apparent Sun of date; base against Skyfield's geometric Sun of date 0.0021° | refs 4a |
| 4b open-loop re-integration | the app integrates its own model to 3 µm; J2 at the last cut-off 1.8 to 2.1 km and 6.6 to 8.4 m/s; terms beyond C20 3 to 46 m under thrust, 0.3 to 1.2 km after a coast | refs 4b |
| 4c the flights | every switch moves all 27 hashes; gate 21 → 8 with all seams; Angara-A5 breaks up on WGS-84; six-DOF all break up at lift-off with the contact on the sphere | flights 4c |
| 4d cost | debris 74 % of evaluations; general degree 2 ×2.11, closed form ×1.01 | flights 4d |
| 4e size | the seams alone fail `other chunks` by 0.6 kB and `precache code` by 0.3 kB | flights 4e |
| 4f WGS-84 codes | forward bit-identical; inverses within 3.7e-9 m of a 40-digit solution | refs 4f |
| 4g constants | at most 0.17 m in the flights; 16 Orbit tests if `constants.ts` changed (not done: 6.ก) | flights 4g |
| 4h Orbit swap | six tests; +94 B; three files 5 to 13 times slower with `framesAt` per Sun | orbit 4h |
| 4i `e >= 1` | never reached in a pinned flight | flights 4i |
| 4j nozzle | parked law within 3.5e-5 of an independent evaluation; today's law 3.5 % to 13.1 % high throttled on the pad; Raptor 2 exit 1.3406 m² | refs 4j |
| 4k air | Launch's table against NRLMSISE-00: geometric means 1/9 to 16 above 200 km | refs 4k |
| 4l D-64 | 143 of 309 reached files unhashed | orbit 4l |
| 4m leftovers | `claude/pd-r41-s1` moves D-64's hash, no pinned value, +73 B; no flight reaches a PF-04 fallback today | orbit 4m |
| air (after the answers) | fast 20 × 20 routine bit-identical, ×2.88 alone; NRLMSISE-00 by the flight's turn ×4.76 alone; all together ×6.91 (×2.87 on the seams); the table imported +75 kB; the guard fails on every air variant | air §1 to §4 |

**Not measured, and needed** (each is a step of §6):
- the six-DOF with the new field, air and contact (Task 3, "Then", item 3);
- the vehicle's own models on the full field (18.ข; Task 3 (c));
- the true Sun on the Orbit side (Task 3 (f));
- the nozzle law inside a flight (Task 3 (g));
- the size and time of everything together, nozzle included (Task 3, "Then");
- the heavy and fleet suites' times (Task 4's runs);
- a browser worker's time (Task 3, "Then");
- whether the branch's companion fixes suffice on main (Task 3 (b), (c)).

## 5. The shape

- **The flight imports `src/astro/base` and never `src/astro/propagate`.** The guard (`tests/propagator.test.ts:203`) stays as it is. NRLMSISE-00 moves into the base, so the flight can import it without passing through the propagator; the old paths stay as one-line re-exports, so no test's import changes (Task 2, item 3). Reason: the guard keeps a change to the propagator from moving a flight unseen, which is what W-O's change map relies on.
- **One module is the flight's Earth.** `src/physics/flight-earth.ts` (new) holds the flight's date, its Earth orientation, the turn, the field, the air, the indices, the Sun and the vertical, on the base. Every flight site reaches the base through it (Task 1, "The interface").
- **One field routine.** `fieldAcceleration` of `src/astro/base/gravity.ts` is made fast in place, bit for bit. W-O's propagator then speeds up too, and its reference is the check.
- **One Earth-fixed turn for field and air.** It is the flight's own angle (GMST-82 on UT1) and the pole, formed once per instant and used by the field and by NRLMSISE-00's input. That instant is the force evaluation's, not held over a step: holding it is not exact (air §2).
- **One WGS-84 code, the base's.** `src/physics/geodesy.ts` and `orbit/applications.ts`'s copy go.
- **One Sun, the base's, turned to TEME of date.** The flight's inertial frame and the Orbit tools' elements are TEME, so the LTAN compares the node and the Sun in one frame. Bulk callers (the Orbit tools) take it through a cheap route with its own bound (Task 2, item 4).
- **The data the flight reads.** The flight's code takes the Earth-orientation table from `src/orbit/eop-table.ts` (PA-P), which imports `public/data/earth-orientation.json`, refreshed by the deploy before it builds (16.ข, 19.ข); `eop-table.ts` gains `export const EOP_AS_OF = FILE.asOf` for the record (Task 2, item 5). The solar indices reach the flight in its code too (23.ข). Tests read the committed files. Each result records the data's dates (Task 1, "The interface").
- **Deletions.** Old modules are deleted when their last caller switches, and a module a test still needs waits for the owner's signature (§6, "Deletions"). `physics/atmosphere.ts` stays for below 86 km and for the speed of sound.

## 6. Tasks

### Global constraints

- **Branches.** Task 0's pull request (#295) merged on 2026-12-01 (`4f8c52f7`). One branch, `claude/s20-wl`, from main. Its first commits are `claude/pd-r41-s1`'s two (`c9cb7e50`, a failing test, and `e777aae4`), rebased from their old base (#133) onto the base commit, a conflict going back to the orchestrating session (Task 0, item 2), and reviewed as new code with Task 2. Its base, main at the branch's start, is **the base commit**, written first in Task 1's report. Tasks 1 to 4 go in one pull request, as S20 §5.3 asks of a re-baseline. S20 §8's guide of about 400 lines per pull request is kept per commit: each item of Task 2 and each group of Task 3 is one commit, reviewed as such.
- **Check commits travel with their group** (the third reader: a test that calls a signature the code does not have yet breaks `npm run typecheck` and `npm run build`, which read `tests/`). The reference author writes Task 1 on a side branch, `claude/s20-wl-checks`, from the base commit, as one commit per step it serves: "Task 2" (the cases of the new modules), then one per group (a) to (k) (the cases that need that group's wiring, and every edit of an existing test that calls a signature the group changes). The orchestrating session cherry-picks each check commit onto `claude/s20-wl` with the code commit it serves, in the same push, so that typecheck and build hold at every pushed commit. The reference author works to the interface and never sees the implementation; a check commit that does not apply cleanly goes back to its author. The case table below names the commit each case travels in.
- **Seats**, as in every package of the track:
  - a reference author who never sees the implementation;
  - implementers who never edit a check or a fixture;
  - an independent reviewer, read-only, then one fix round and a re-review: after Task 1 (the checks against their references), after Task 2, and after Task 3 before the head run;
  - two reviewers for the re-baseline (S20 §8), on the re-record table after the head run;
  - then the orchestrating session's gate.
- **Bounds and timeouts.** No bound is loosened after a result is seen. No timeout is lengthened without the owner (15.ก). No existing assertion's value or bound is changed or removed except through Task 4's table, which the owner signs. The reference author's check commits may change a test's imports, helpers and calls (frozen copies, mirrors, new signatures) and make the gate and instrument changes Task 1 names; where one of them moves an asserted value, that value is a row of Task 4's table.
- **Stop marks.** **[D-38]** marks a size stop: the pull request stops and the owner signs a ceiling raise with the measured figures. **[owner signs]** marks something only the owner decides: a re-record, a wording, a change of scope. **[stop: speed]** marks the ×3 target of 15.ก.
- **Runs** (answer 21: ก):
  1. *The base run* (21.ก). PA-P's own green heavy and fleet run, 47344839300 on `ae1be30b`, stands for main while the D-64 hash (`node scripts/verification/d64-hash.mjs <commit>`) is the same at both: `f7502372…` at `ae1be30b` and at main `c27b3754` (2026-12-04); `claude/s20-wl` starts from that main. If a hashed file changes on main first, or PA-P's run is not on its merged head's hash, one base run is dispatched (`suite: both`) before Task 1's pre-registration, on a branch `claude/s20-wl-base` made at the base commit (a dispatch takes a ref, not a commit). Its job durations are the "today" of the speed measure.
  2. *The head run,* dispatched once Task 3 is complete and reviewed. It is red by design: every pinned flight value moves. It is the held-out run (Appendix A, item 4), the measure of what moved, and the source of the new values.
  3. *The confirming run,* dispatched after the re-record commit, on the branch with main merged into it. It must be green, and nothing in the D-64 hash changes after it: the pull request merges with no other change, and if main changes a hashed file first, main is merged again and the run is repeated (a sixth or seventh run, the owner's).

  The orchestrating session runs the six-DOF hash file (`tests/heavy/sixdof-fingerprint.test.ts`, one heavy file) on its own machine, once, at the end of Task 3; no implementer runs a heavy file.
- **Red by design** (HANDOVER-S20 §5, rule 20). With the check commits travelling with their groups, what is red by design is the moved values only: from group (a) until the re-record commit, the tests that pin a flight value fail (Task 4's table, which the expected-to-move list foreshadows), and `npm run budget` from the first commit that passes a ceiling until the owner signs the D-38 table. Typecheck and build stay green. The pull request says so in a comment, with the expected-to-move list, before the first push of Task 3.
- **The expected-to-move list,** pre-registered by file before any implementation run, assembled by the orchestrating session: the failing tests the parked branch's re-baseline recorded with J2, WGS-84 and the nozzle law alone (S20:195 says 81 default-suite files and 29 heavy tests; the parked report, `argon4-fu-rebaseline.md:170` on `5d942b45`, counts 81 failing tests in 278 files, and its tables are the source, as no per-file list is committed), with the files of Task 4's table and the sweep's moved values added. At each hand-off the failing files are compared with it. **A failing file outside it stops the group:** the orchestrating session finds its cause before anything else runs, and either records it as caused by the group's predicted change (it joins the list, with the reason, in the report) or rules the group wrong. A test that times out before the speed work is recorded on a "slow" list, not treated as a stop; the speed work must clear it, and one still timing out after it is part of the speed stop.
- **Hand-off runs.** A change under `src/physics/` selects the whole default suite (`physics-shared`). The orchestrating session rules, as for T-1's trap 14, that at each group's hand-off it runs that suite itself (`npm test`) once, with typecheck and build, and compares its failures with the list above; that comparison is S20 §7, item 5's stop check. The held-out files (§7) are left out of hand-off runs until Task 3 (b)'s commit, which freezes the one adjustment W-L makes.

### Task 0: before the branch (orchestrating session)

1. **D-64, its own pull request (10.ก): #295, merged 2026-12-01 (`4f8c52f7`).** `scripts/verification/d64-hash.mjs` prints the files the heavy and fleet suites reach, with the suites' configs, the runners and `.github/workflows/heavy.yml`, and their hash; `HANDOVER-K2.md` §13 and `reports/CO-6-physics-baseline.md` point to it. It left main's hash where it was.
2. **`claude/pd-r41-s1`** (orbit 4m: no pinned value moves; +73 B; it corrects a stale Vulcan comment) becomes the first two commits of `claude/s20-wl`, rebased (global constraints, "Branches"; answer 21: so that main's D-64 hash stays the hash of PA-P's run). Its commit `e777aae4` says "unfinished … not reviewed, not ready": Task 2's reviewer reviews it as new code against what M-PHYSICS-041 and M-PLATFORM-070 ask, and what it leaves unfinished is recorded, not finished in W-L. The size it leaves in `other chunks` is measured again on the base commit: the 27 B of orbit 4m was measured at `d61d9654`, and main has since gained #293 (`src/lazy-chunk.ts`); if `npm run budget` fails with it, the failure is on the red-by-design list until the D-38 stop.
3. **The ledger of §3,** committed as `docs/development/reports/W-L-ledger.md` in this plan's pull request (#292), before the dispatch request.
4. **The base run** (global constraints, "Runs", item 1) is named with its run ids and the D-64 hash in Task 1's report.

Item 3 does not wait for the owner's word to dispatch; items 2 and 4 come with it.

### Task 1: the checks, written first (reference author, large tier)

Written against the interface below, before the code exists, on the side branch `claude/s20-wl-checks`, one check commit per step it serves (global constraints, "Check commits travel with their group"). Generators sit beside their fixtures under `tests/fixtures/astro/wl/` (`make_*.py`, PF-01's environment: pyerfa 2.0.1.5, Skyfield 1.55 with DE421, mpmath; the reference author adds `scipy==1.18.1` to `tests/fixtures/astro/requirements.txt`). Every new test file is named `tests/astro-wl-*.test.ts` or `tests/astro-*.test.ts`, so that the `astro` rule, which `tests/fixtures/astro/**` also selects, runs it; the tests ported from the ledger keep their own names, which `physics-shared` selects. States recorded from today's app (the vertical's states, the coast's start) come from Node recorders committed as `tests/fixtures/astro/wl/record_*.test.ts.txt`, run at the base commit by copying them into `tests/`, as flights 4d's probes were.

**The reference author's other checks** (each a test change no implementer may make):
- *Ported from the ledger, as checks:* `tests/nozzle-law.test.ts` (`c6191ee`, `169b687`), the hold-down replay's case in `tests/design-warnings.test.ts` (`102eca5`), `tests/wgs84-sites.test.ts` (`63f631fc`, its drawn-ellipsoid part by 24.ก), the stand's case of `83df8bd6`, and the statements of the decided law that "11 ก" keeps beside the 16 retired assertions (`c6191ee`'s rewritten statements in nine test files). Each is read again against the plan, not taken on trust, and what it calls is brought to the interface: `wgs84-sites.test.ts` (`63f631fc`) keeps its pad and site cases on `padPosition` and `padPlaneLatitude`, takes the base's geodesy for the deleted `geodeticFast`, `geodetic` and `geodeticHeight`, drops `effectiveGravityJ2` and `gravityJ2` and states "the field in the point mass" for "J2 in the point mass" (4.ค), and keeps its drawn-ellipsoid cases (`ellipsoidGeometry`, `ellipsoidRadius`) by 24.ก; the instruments (`d7a6fea6`) take `padPlaneLatitude`, `ecefFromGeodetic` and `enuBasis` for `geodeticToCartesian` and `geodeticEnu`.
- *The fleet gate on the physical apsides in both flight models* ("11 ก"): `tests/fleet-harness.ts:66-71` judges point mass by `physicalApsides(earth, …)` as it judges the six-DOF today (`73bf55e`'s test part); `tests/historical-vehicles.test.ts:160` likewise.
- *The instruments on WGS-84* ("3.ก"): the test-only commits `d7a6fea6` and `126efba9` of `…-wip-rb-instr`, with the next steps of `docs/development/handover/2026-10-18/instr-NOTES.md` on `claude/charming-archimedes-01p1h5`. `126efba9` is marked "WIP … not run" and is redone, not copied. Each bound is unchanged; an asserted value that moves (`panel-verdict`'s '31.7' and '30.8', and the others the commits touch) is a row of Task 4's table.
- *The frozen copies and mirrors* of §6, "Deletions".
- *The probes* Task 3 uses: `tests/fixtures/astro/evidence/wl-time/flights.test.ts.txt` (each group's figures: the fleet's apsides, nodes, verdicts and debris outcomes, the placement and lesson flights, Apollo 11's entry interface, and the flying time) and `worker.mjs` (the browser's time). "Pre-checked" names the measurement that already ran the reference against today's or the scratch code. "To be pre-checked" bounds are measured with reference tools only before dispatch (rule 1), and set from that measurement and its uncertainty, not after any implementation run. The "Today" column says whether a case fails today, for the code's absence or its error, or passes today and guards a change.

**The interface.** The reference author and the implementers work to it; neither changes it without the orchestrating session. `Vec3` is `src/physics/vec3.ts`'s `{ x, y, z }`; `Mat3` (row-major, nine numbers), `Jd2`, `Eop` and `EopTable` are the base's (`src/astro/base/frames.ts`, `time.ts`); `Indices` and `Activity` are those of `src/astro/base/activity.ts` after Task 2's move. The flight's inertial frame is TEME of date (refs 4a: to millimetres); the Earth-fixed frame is ITRF. `t` is the flight clock, SI seconds, 0 at `cfg.launchTime`.

```ts
// src/physics/flight-earth.ts (new, Task 2, item 5)
export interface EarthData {
  eop: EopTable | null;   // the imported table (public/data/earth-orientation.json's `data`); null: zero orientation always
  activity: Activity;     // the solar indices (23.ข): a DailyActivity series, or fixed Indices
  record: DataRecord;     // what the result records (19.ข)
}
export interface DataRecord {
  eopAsOf: string | null;           // the table's `asOf`; null without a table
  eopLastDay: string | null;        // its last day, YYYY-MM-DD
  activityLastMeasured: string | null;   // the last day of measured F10.7: measuredActivity's `measuredTo` (solar-activity.ts:139)
  spaceWeatherAsOf: string | null;  // the space-weather snapshot's `asOf`; null if none was used
}
export interface FlightEarth {
  readonly jd0: number;                 // julianDate(cfg.launchTime) of src/physics/orbital.ts, as today (UTC, one number)
  readonly record: DataRecord;
  utc(t: number): Jd2;                  // { a: jd0, b: t / 86400 }: the one date split of the flight side
  eop(t: number): Eop;                  // eopAt(eopTable, utc(t)) when utc(t) ≥ 2019-01-01T00:00Z (JD 2458484.5);
                                        // before it { dut1: 0, xp: 0, yp: 0, quality: 'none' } (20.ก); after the
                                        // table's last day eopAt holds the last values, quality 'held' (a call);
                                        // for finite t the numbers are those of src/orbit/eop-table.ts's tableEop
                                        // (tests/eop-table.test.ts holds it to eopAt), and eop sets quality itself,
                                        // which tableEop does not before 2019
  angle(t: number): number;             // gmst1982(utcToUt1(utc(t), eop(t).dut1)), rad in [0, 2π)
  turn(t: number): Mat3;                // TEME → ITRF: polarMotion(eop(t).xp, eop(t).yp) · R3(angle(t)), as framesAt
                                        // forms temeToItrf; formed once per distinct t and reused; the matrix
                                        // returned is shared and read-only: callers never write into it (ruled at
                                        // Task 2's review)
  gravity(t: number, r: Vec3): Vec3;    // turnᵀ · fieldAcceleration(EGM2008_20, turn · r, 20, 20); r TEME, m; result TEME, m/s²
  height(t: number, r: Vec3): number;   // geodeticFromEcef(turn · r).h: m above the WGS-84 ellipsoid
  density(t: number, r: Vec3): number;  // kg/m³. h = height(t, r): h < 86 km, atmosphere(h).rho (today's table at the
                                        // ellipsoidal height); 86 km ≤ h < 1,000 km, msisDensity of
                                        // msisInputEarthFixed(turn · r, utc(t), indices(t), scratch), turn · r formed as frames.ts's matVec, row
                                        // by row, the order density.ts:73-78 uses, so that it equals airDensity bit for bit;
                                        // h ≥ 1,000 km, 0 (today's `alt < 1000e3`; ruled at Task 1's review)
  indices(t: number): Indices;          // indicesAt(activity, utc(t).a + utc(t).b)
  sun(t: number): Vec3;                 // unit vector to the Sun, TEME of date: sunOfDate(utc(t), eop(t))
  vertical(t: number, r: Vec3): Vec3;   // turnᵀ · ellipsoidNormal at geodeticFromEcef(turn · r): the plumb line, TEME
}
export function flightEarth(jd0: number, data: EarthData): FlightEarth;
export function padPosition(site: { latitude: number; longitude: number; altitude: number }): Vec3;
  // ITRF, m: ecefFromGeodetic with the catalogue latitude taken as geodetic and the altitude as height above the
  // ellipsoid (degrees in, as src/data/sites.ts holds them)
export const TABLE_DATA: EarthData;   // eop: EOP_TABLE of src/orbit/eop-table.ts (PA-P, #300), which every page and worker that runs
  // the propagator, and the tests, import since the owner's answer of 2026-12-02 (no flying worker does yet); activity ECSS_LEVELS.moderate; record: the table's fields, the
  // activity's null
export function defaultEarthData(): EarthData;   // what a flying context registered, else TABLE_DATA
export function setDefaultEarthData(d: EarthData): void;

// src/physics/flight-data.ts (new, Task 2, item 5): the data, apart, so that the page never loads it
export const FLIGHT_DATA: EarthData;
  // by answer 23 (ข): eop = EOP_TABLE of src/orbit/eop-table.ts (PA-P's module, #300: one table for the
  // whole app, so the flight does not import the file a second time); activity =
  // measuredActivity(src/data/solar-daily.json, the snapshot public/data/space-weather.json's `data`, 'expected').series
  // (today at src/orbit/solar-activity.ts:153, moved to src/orbit/solar-series.ts by item 5; both files imported by
  // this module); record: eopAsOf = eop-table.ts's EOP_AS_OF, eopLastDay = EOP_TABLE's `from` + (dut1.length − 1) days,
  // activityLastMeasured = the result's `measuredTo` (2026-09-25 on the committed files),
  // spaceWeatherAsOf = the snapshot's `asOf`. In tests these are the committed files; on the site, the deploy's.
  // Importing the module calls setDefaultEarthData(FLIGHT_DATA). Who imports it (group (a), by name):
  //  - statically, every worker entry whose static graph reaches src/physics/simulation.ts: src/session/flight.worker.ts
  //    (through core.ts), src/lessons/recheck.worker.ts, src/physics/monte-carlo.worker.ts, src/physics/tune.worker.ts,
  //    src/ui/build/ratings.worker.ts and src/ui/build/readiness.worker.ts (which fly probeInsertion,
  //    autotune.ts:328-329), and any other the reach check below finds;
  //  - dynamically, before it flies, every flight on the page: InlineSession (session.ts:68, the fallback when the
  //    worker fails and ?physics=inline, main.ts:2020-2043), the inline re-check (recheck-job.ts:37-46) and the
  //    inline ratings (ratings-job.ts:109): `await import('…/flight-data')`, a lazy chunk the page loads only then;
  //  - the test setup files (vite.config.ts `test.setupFiles`, the heavy and fleet configs' own, which D-64's script
  //    follows, scripts/validation-vitest.config.ts and scripts/audit-stage1/vitest.config.ts), and
  //    tests/recheck-fixture-build.ts, so that scripts/recheck-fixtures.ts records with the data the tests read.
  // No module that main.ts reaches statically imports it: recheck.ts, monte-carlo.ts and autotune.ts are reached from
  // main.ts (through mcp.ts, lessons/mcp-tools.ts, recheck-job.ts and structure-host/handoff.ts), and a fifth reader's
  // scratch build that had recheck.ts import it put a 302,689 B chunk with all three files into the start load.
  // The re-check compares a record's `data` with the re-flight's `sim.dataRecord` and never imports FLIGHT_DATA.
  // The page's verdict probes (probeInsertion at ui/panel.ts:1287, :2376 and design/satellite-verdict.ts:64) fly
  // TABLE_DATA: a verdict shown, not a value recorded (a call).
  // The check (group (a)'s check commit, tests/astro-wl-data-reach.test.ts, in the form of
  // tests/i18n-worker-path.test.ts): each worker entry whose static graph reaches simulation.ts reaches flight-data.ts,
  // and main.ts's static graph does not.

// src/physics/simulation.ts
//   constructor(cfg, opts) — opts gains `data?: EarthData` (default defaultEarthData(): FLIGHT_DATA where a flying
//   context registered it, else TABLE_DATA; session.ts:147's shell only mirrors the worker); planMission inside the
//   constructor takes the same `data`, so that plan.gmst0 and earth agree; every site that builds a
//   Simulation today (206 lines in 109 test files, and src/session/core.ts:112, src/session/session.ts:68, :147,
//   src/lessons/recheck.ts, src/lessons/assessment/record.ts, src/physics/autotune.ts, src/physics/monte-carlo.ts)
//   keeps working without passing it
//   readonly earth: FlightEarth — flightEarth(julianDate(cfg.launchTime), data), formed once in the constructor, an own
//   property (not a getter), so that `{ ...sim }` keeps it (tests/lessons-round2.test.ts:95, :147-152); FlightEarth
//   is a class whose methods sit on its prototype and whose own fields are plain data
//   LessonFlight (src/lessons/types.ts:308) adds 'earth' and 'dataRecord' to its Pick, for lessons/measures.ts:63
//   dataRecord: DataRecord — earth.record in the worker; on the page, set from the worker's reply to `start`
//   (src/session/protocol.ts gains the field; src/session/mirror.ts sets it on the shell)

// src/physics/sim/forces.ts
export function pointMassAcceleration(earth: FlightEarth, thrustAccel: number, dir: Vec3, mass0: number, mdot: number,
  t0: number, area: number, cd0?: number, densityFactor?: number): (t: number, r: Vec3, v: Vec3) => Vec3;
  // `useJ2` goes: the field is always earth.gravity(t, r) and the air earth.density(t, r), each at the evaluation's
  // own t; the Monte Carlo densityFactor multiplies earth.density, whatever the model (a call); its 7 callers change
  // (with tests/dense-fall.ts:24)

// src/physics/rigid/orbit-prediction.ts (Task 3 (c)): the one coast of the flight, its forecasts and its gates
export interface J2CoastOptions { stepS?: number; drag?: { area: number; mass: number; cd?: number; densityFactor?: number } | null }
  // stepS: the RK4 step, default 10 s; full steps, then one shorter last step, as propagateJ2Coast steps today
  //   (orbit-prediction.ts:54-70); a negative or non-finite duration throws RangeError as today (:40-51; pinned at
//   tests/rigid-orbit-prediction.test.ts:159-160)
  // drag: absent or null, the field alone; given, the drag of sim/forces.ts at earth.density, with cd undefined
  //   meaning dragCoefficient(mach) as stepOrbit flies it (simulation.ts:1373-1374)
// J2ApsisOptions (:19-25, with timeToleranceS) and J2ShootingOptions keep their names and fields, extending the above;
// the apsis and shooting functions fly no drag (forecasts, as today); `densityFactor` is the Monte Carlo factor of the
// flight that owns the coast, where it has one
export function propagateCoast(earth: FlightEarth, s: PointState, t0: number, duration: number, o?: J2CoastOptions): PointState | null;
export function nextApsis(earth: FlightEarth, s: PointState, t0: number, kind: ApsisKind, o?: J2ApsisOptions): J2Apsis | null;
export function physicalApsides(earth: FlightEarth, s: PointState, t0: number, o?: J2CoastOptions): PhysicalApsides | null;
export function shootAltitude(earth: FlightEarth, s: PointState, t0: number, direction: Vec3, measure: AltitudeMeasure,
  targetAltM: number, options: J2ShootingOptions): /* today's result type, unchanged */;
export function shootApsisVelocity(earth: FlightEarth, s: PointState, t0: number, direction: Vec3, targetRadiusM: number,
  kind: ApsisKind, options: J2ShootingOptions): J2ApsisShot | null;
  // today's shootJ2Altitude(initial, direction, measure, targetAltM, options) (:170-171) and
  // shootJ2ApsisVelocity(initial, direction, targetRadiusM, kind, options) (:222-223), with earth and t0 put first
  // today's propagateJ2Coast (:54), nextJ2Apsis (:72), physicalApsides (:126), shootJ2Altitude (:170) and
  // shootJ2ApsisVelocity (:222), with the field of `earth` in place of J2 and the date t0 added; the J2-named
  // types keep their names. Their callers: sim/burns.ts (:9, :116, :387 and the forecasts), lessons/measures.ts:63,
  // monte-carlo.ts:112, sim/rigid-link.ts:173, and the tests named in Task 1
// src/physics/rendezvous/targeting.ts: coastJ2(s, duration, step = 5) becomes coast(earth, s, t0, duration, step = 5): PointState,
//   on propagateCoast with no drag; a null (the ground) is a RangeError naming the coast, as no rendezvous coast
//   reaches it and today's forward coasts stay under the 172,800 s cap (the longest about 86,000 s, profiles.ts:69-77);
//   its callers keep their steps (1 s and 10 s where they pass them); interceptImpulse
//   and apsisImpulse gain earth and t0 first, so every other argument moves two places (PF-04's mock wrapper in
//   tests/rendezvous-transfer-fallback.test.ts keys on argument index, :20, :34, :36, :110, :113, :196, and is
//   rewritten for the new positions in (c)'s check commit)
// src/physics/rendezvous/plan.ts and station.ts: planRendezvous (plan.ts:109) and the StationEphemeris constructor
//   (station.ts:36) gain earth first; coastBack (plan.ts:75-84) integrates backwards over up to about 177,000 s
//   (the two-day profile, profiles.ts:76), which propagateCoast refuses (negative, and over its 172,800 s cap,
//   orbit-prediction.ts:33, :47-50): it keeps its own backward RK4 loop, on earth.gravity, no drag

// src/astro/base/ltan.ts (new, Task 2, item 4)
export function sunOfDate(utc: Jd2, eop: { dut1: number; xp: number; yp: number }): V3;
  // unit vector, TEME of date: framesAt(utc, eop).gcrfToTeme · sunState(utcToTt(utc)).r, normalised. TEME's x axis is
  // set by GMST-82 on UT1 (S20 §5.3), so the turn from the true equinox to it is the equation of the equinoxes, up to
  // about 17″ (0.005°); that is why the date and the Earth orientation are arguments
export function raanForLtan(ltanHours: number, utc: Jd2, eop: { dut1: number; xp: number; yp: number }): number;
  // rad in [0, 2π): atan2(s.y, s.x) + (ltanHours − 12)·π/12 with s = sunOfDate(utc, eop), wrapped
export function ltanOfRaan(raan: number, utc: Jd2, eop: { dut1: number; xp: number; yp: number }): number;
  // hours in [0, 24), the inverse
export function sunTrack(eopAt: (utc: Jd2) => { dut1: number; xp: number; yp: number }): (utc: Jd2) => V3;   // callers pass
  // eop-table.ts's tableEop
  // the cheap route for bulk callers: sunOfDate at whole UTC hours; between hours k and k + 1, a cubic Hermite in
  // each component whose slopes are central differences of the neighbouring nodes (Catmull-Rom: nodes k − 1 to
  // k + 2); the result normalised; the four nodes of the last interval kept

// src/physics/nozzle.ts and src/data/nozzles.ts (Task 2, item 6; from the ledger)
export function engineThrustAt(e: EngineSpec, p: number, level: number): number;   // N; p ambient Pa; level 0 to 1
  // ruled at Task 2's gate: a non-finite p or level gives NaN (the base's rule; the ledger's law gives 0 for a NaN
  // level); its case and the change travel in (g), before the flight calls it
export function engineExitArea(e: EngineSpec): number;                               // m²: from NOZZLES[name].exitDiameter
  // where it is given (Raptor 2: 1.3406 m², FAA), else from the thrust pair, (F_vac − F_SL)/p₀, as the parked model;
  // eom.ts:61's function of the same name goes in (g) and its callers read this one
export const NOZZLES: Readonly<Record<string, NozzleRecord>>;   // per engine name: family, expansionRatio, chamberPressure, exitDiameter
export const NOZZLE_GAMMA: Readonly<Record<PropellantFamily, number>>;
export const NOZZLE_SOURCES: Readonly<Record<string, NozzleProvenance>>;
// Ruled during Task 1 (W-L-report, Task 1): src/physics/nozzle.ts holds the functions, src/data/nozzles.ts the data;
// the ledger's exports its ported tests call are part of this interface too (nozzleFlow, separationPressure,
// nozzleModel's fields, engineLevelFor, the area-Mach helpers, NOZZLE_GAMMA_SOURCES, engineIsp(e, p, level),
// StandRun.separatedAt, the design warning vacuumEngineInAir), and (ruled at Task 1's review) f96d39f's and 63f631fc's
// that (j)'s ported tests call (drawnFrame, landReturn, the telemetry row's flag `fine`, src/render/earth-shape's
// ellipsoidGeometry and ellipsoidRadius); a vacuum-only engine with no diameter takes its exit
// area from the area ratio and the chamber pressure, the parked model's own rule
```

Callers and messages:
- `Simulation`'s options (`simulation.ts:202`) gain `pointMassSubsteps?: number`: an integer of at least 1, default 1, else `RangeError` (as `rigidDt`'s check, `:212`). It applies to `stepFlight`'s point-mass `rk4Step` only (`simulation.ts:1144`): each step is integrated with that many RK4 sub-steps under the step's held decisions. Descent, `stepOrbit` and the coasts are unchanged; a six-DOF simulation ignores it (its own sub-steps, `rigid/runtime.ts:593`). Group (k).
- `AscentGuidance.update` (`src/physics/guidance.ts:229`) takes the vertical from its input: `GuidanceInputs` (`:101`) gains `plumb?: Vec3`, guide-NOTES's name, which `Simulation.stepFlight` sets to `earth.vertical(t, r)`; without it the guidance is today's (radial), so the callers that build `GuidanceInputs` themselves (`tests/rigid-wind-guidance.test.ts:8`) keep working. PEG and IGM do not read it (2.ก).
- **Every model that evaluates the field or the air takes `earth` and the absolute flight time.** Inside a flight it is `sim.earth` and the flight clock; a model's own integration that counts from 0 adds its start time to every evaluation (the debris's `rk4Step(0, …)` at `sim/debris.ts:547` and `:810`, as the air measurement had to: `wl-air/apply_air.py:131-134`, `:379-386`). The models and how each gets them: `RigidRuntime` (`RigidRuntimeOptions.earth`, and its own clock); the rigid debris (`rigid/debris-runtime.ts:157`, `:640`) from the runtime that makes it; the environments through which the falling, crew, module-entry and escape flights see the world each step, `DebrisEnvironment` (`sim/debris.ts:46-55`) and `EscapeEnvironment` (`rigid/escape.ts:635-638`), gain `earth` (the class is `EscapeFlight`, made at `sim/abort.ts:131`, `:181`); Apollo's functions that take `jd0` (`sim/apollo-entry.ts:91`, `:180`, `:205`, `:231`, `:249`, `:267`, and `sim/apollo.ts`'s) take an `earth` built for Apollo's own launch date in its place; `NavigationSystem` (its options gain `earth`); `ExplicitGuidance` (its options gain `earth`); return guidance's `DescentModel` (`j2` becomes `earth`; the functions of `sim/return-guidance.ts:282-393` take `earth` and the flight time in place of `gmst0`); `interceptImpulse` and `apsisImpulse` (`rendezvous/targeting.ts:48`, `:81`) gain `earth` and `t0` first; the cislunar functions (`lunar/cislunar.ts:43-163`) take `earth` in place of their `jd0`, as Apollo's do, with their caller `sim/tli-target.ts`; `sim/module-entry.ts`, `sim/tli-guidance.ts`, `sim/fall.ts` and `sim/rigid-link.ts` from the simulation. A test that builds one of these directly passes `flightEarth(jd, FLIGHT_DATA)` for its own date, or, where its state has none (the synthetic `separation()` of `tests/rendezvous.test.ts:31-36`), for the fleet's lift-off, 2026-09-15 12:00 UTC; it does so in the reference author's check commit of the group that changes the signature.
- **The plan's angle.** `planMission` (`mission.ts:1035-1037`) and the window search (`:1220-1233`) gain `data: EarthData = defaultEarthData()`; `plan.gmst0` stays, as `flightEarth(jd0, data).angle(0)`, for the tests that read it (`tests/recovery-return.test.ts`, `tests/rigid-return.test.ts`). On the page (`ui/panel.ts:1130`, `:1284`, `:2218`, `:2284`; `main.ts:1763`) they run at `TABLE_DATA`: a displayed window then differs from the worker's flight plan by at most UT1 − UTC, under 0.9 s (a call).
- **The pad's plane** (`63f631fc`, `d7a6fea6`): `padPlaneLatitude(site): number` in `flight-earth.ts`, the geocentric latitude of `padPosition(site)`, rad, which the planner's azimuth and plane read (group (b)).
- The six-DOF's ground contact keeps its function, `rigidContactMetrics(state, snapshot, length, radius, groundElevation)` (`rigid/debris-runtime.ts:109-110`), which gains `earth: FlightEarth, t: number` last; its `clearance` is the lowest point's `earth.height` less `groundElevation`, m. `simulation.ts:1268-1276` passes them.
- The record: `LessonRecord` (`src/lessons/progress.ts:30`) gains `data?: DataRecord`, written from `sim.dataRecord` by `flightRecord` (`progress.ts:225`; `FlightRecordInput`, `:209`, gains `data?: DataRecord`) when a lesson's flight is recorded (`ui/lessons/lesson-mode.ts:790`). The re-check (`src/lessons/recheck.ts`) re-flies with its own build's `FLIGHT_DATA`; each `RecordCheck` (`recheck.ts:205`) gains `dataDiffers: boolean`, true when the record has `data` and it differs from the re-flight's; the view (`ui/lessons/check-view.ts`) shows the note `recheck.dataDiffers` beside the verdict, new wording in three languages, **[owner signs]**. A record without `data` (every record made before W-L) gives `dataDiffers: false` and no note. The field is a change of a stored format: D-25's second reviewer applies. *Ruled at Task 1's review:* the project validator (`src/projects/validation.ts`, `validLessonRecord`) accepts `data` only as a record of the four keys, each a string or null, and refuses any other `data`; a record without it stays valid; a stored record keeps its `data` through `loadProgress`. `src/projects/validation.ts` joins (a)'s files.
- **The page holds no flight data.** The replay's coast on the page (`frame.ts:899`, `interpolateFrames` at `:841`) flies the field alone, without drag, with an earth of `TABLE_DATA` built from the frame's own `jd` (`frame.ts:216`) between recorded frames (display only); the lesson record takes `sim.dataRecord`, which the page's shell has from the worker. The D-38 step checks the built `index.html`'s start load (its module preloads and their imports), not a warning, for `flight-data.ts` and the data files.
- **LTAN takes the table, everywhere.** Since the owner's answer of 2026-12-02 ("ใช่ตารางหมดทุกที่เลยครับ … ได้คำตอบเหมือนกันหมดทุกที่", DECISIONS, "Decided 2026-12-02"), PA-P's `src/orbit/eop-table.ts` puts the Earth-orientation table in every page, worker and test, with the flight's rules (zero before 2019-01-01, the last values held after the table's end). So `resolveTarget` (on the page: `src/ui/panel.ts:418`, `:930`, `:1249`, `:1291`; `src/mcp.ts:525`; for `raanMode 'ltan'`, at `{ a: julianDate(launchTime), b: 0 }`), `raanForLocalTime`, `nodeLocalTime` and `sunTrack` take that module's `tableEop`, and one LTAN has one answer on every page and in every worker. `flight-data.ts` is imported only where a flight is flown (above).
- PF-04, by answer 22 (ก): the station transfer with no solution logs `evt.rendezvousTransferUnsolved` at level `warn`, at the transfer burn's time, flies no burn and returns the flight to `orbit`, its rendezvous not done; the planner with no solution logs `evt.rendezvousPlanUnsolved` at level `warn` at the plan's time and plans no rendezvous. New wording in three languages, **[owner signs]**.

| Case | Assertion | Reference | Pre-checked by | Today |
|---|---|---|---|---|
| `astro: the fast field is the general field` | `fieldAcceleration(EGM2008_20, p, n, m)` equals `tests/fixtures/astro/wl/legacy-field.ts` (today's routine, copied as code, as `legacy-zonal.ts` is) every component bit for bit, for (n, m) = (20, 20), (2, 0), (2, 2) and (0, 0), at 200,000 points: a Halton sequence in radius from 6,356 km to 42,164 km, sin(latitude) and longitude, its seed and bases written in the fixture | today's routine | air §2: 600,000 of 600,000 | passes; guards Task 2, item 2 |
| `astro: the field against PF-13` | PF-13's acceptance cases pass unchanged | PF-13's fixture | PF-13 | passes; guards the same |
| `astro-wl: the Earth-fixed turn` | `earth.turn(t)` equals `framesAt(utc(t), eop(t)).temeToItrf` bit for bit, and ERFA's own `pom00` (s′ = 0, as the base's `polarMotion`)·R3(`gmst82`) per element within 1e-14, at 25 instants of 2019 to 2027 (seeded uniform in UTC, the seed in the fixture) with the committed table, and at 5 instants before 2019 with zero orientation; UT1 formed as the base forms it (rule 10) | ERFA; the base | zero case: air §2, 20,000 of 20,000; with the table: pre-check A §1, 1.11e-16 at 20,000 instants in three date splits (an exact or independently coded GMST-82 sits 7.2e-14 away, and `sp00` 6.4e-11: the reference is ERFA's, with s′ = 0) | fails (no module) |
| `astro-wl: one angle, one rate` | `earth.angle(t)` at t = 30 h equals `gmst1982(utcToUt1(earth.utc(t), dut1))` bit for bit; a point-mass `Simulation`'s `state.theta` and `siderealAngle()` equal `earth.angle(state.t)` bit for bit after 600 s of flight | the base | flights 4c, switch S | fails (two rates today) |
| `astro-wl: the table` | `earth.eop(t)` equals `eopAt(table, earth.utc(t))` of `src/astro/base/time.ts:161` on the committed `public/data/earth-orientation.json`, bit for bit, at 400 instants seeded uniform in UTC from 2019-01-01 to the table's last day (the seed in the fixture), at the first and last day, and at noon of every day of one month; zero orientation before 2019-01-01; quality `held` after the last day | PF-10 | PF-10 | fails (no module) |
| `astro-wl: pads` | `padPosition` at the 20 sites of `src/data/sites.ts` and their four named pads (`sites.ts:89-100`, which carry no altitude and take their site's) within 1e-6 m of ERFA `gd2gc` (WGS-84; latitude as geodetic, altitude as ellipsoidal height), and `padPlaneLatitude` equal to `atan2(z, hypot(x, y))` of `padPosition` bit for bit | ERFA | refs 4a: 1.0e-9 m | fails (no module) |
| `astro-wl: the vertical` | (i) `earth.vertical(t, r)` within 1e-11 rad of the normal (cos φ cos λ, cos φ sin λ, sin φ) turned to TEME, with φ, λ from ERFA `gc2gd` of `turn · r`, at the states stored in the fixture: today's recorded states, one a second, of the vertical rise and the kick of `vegac/sso/50`, `protonm/gto/50` and `pslvxl/sso/50` at the base commit; (ii) `AscentGuidance.update` with those inputs and `plumb` set to the fixture's normal returns, in the vertical rise, `dir` within 1e-11 rad of `plumb`; (iii) by answer 25 (ก), guide-NOTES's own test (`c919a57`, its step 2) with its quantities: with `plumb` given, the kick's command at f = 0 equals n̂ (the plumb line) within 1e-12 rad, and at f = 1 lies in the plane (its dot product with ĉ, the plane's normal, within 1e-12) at the kick angle from n̂_p (the plumb line's component in the plane) within 1e-12 rad; a stored programme at θ = 90° − Θ_f has no ĉ component (within 1e-12); without `plumb`, every command equals today's bit for bit. The bounds are what double precision resolves on unit vectors | ERFA `gc2gd`; geometry | refs 4a; PF-12 | fails (no module; radial today) |
| `astro-wl: the contact` | (i) at each of the 20 sites, a six-DOF `Simulation` of `falcon9/leo/50`'s vehicle, its orbit's inclination set to the site's `minInclination` (retrograde where the site allows only that, as Palmachim's 141.5°), at the clock's start, T−10 s (`simulation.ts:287`), has `rigidContactMetrics(state, snapshot, length, radius, ground, earth, t).clearance` 0 ± 1e-5 m, with length and radius formed as `simulation.ts:1268-1274` forms them (that formula copied into the test), and its axis on the ellipsoid normal, \|axis × `earth.vertical(t, s.r)`\| ≤ 1e-11, with `s.r` the state's position (the centre of mass) and the axis the body x axis of the state's attitude quaternion (not `tiltRad`, whose `acos` resolves only 2.1e-8 rad): a behaviour with its bound set by geometry, against a pad placed to 1e-9 m and a stack levelled to 1e-11 rad; (ii) stepped from T−10 s to T−8 s, before any engine lights (liquid ignition at T−2.5 s, `:307`), it logs no break-up | geometry | refs 4a (the pads); pre-check B §4: +5.3e-7 m for a correct stack (the curvature across its 2.6 m radius); a stack levelled on the radial shows −1.58 to −8.73 mm only when the contact takes the normal, hence the axis check (correct stack 4.6e-16, on the radial 6.1e-4: the review of pre-check B) | (i) fails (no `earth` argument); (ii) passes, guards Task 3 (b) |
| `astro: NRLMSISE-00 moved` | `tests/eo-phy-6/msis-order.test.ts`, `tests/msis.test.ts` and `tests/activity.test.ts` passing, unchanged but for `activity.test.ts`'s imports of `gmst` (`:34`) and `geodeticToEcef` (`:36`), which move to their frozen copies (§6, "Deletions"); `ref/msis.json` unmoved | W-O's references | air §1: `msis.test.ts` passes | passes; guards Task 2, item 3 |
| `astro-wl: the air` | `earth.density(t, r)` equals `airDensity(rTuple, utc(t), indices(t), eopFn)` bit for bit of `src/astro/propagate/density.ts:90` (r as the front's tuple, in TEME; `eopFn` is `tableEop`, the flight's rule, so that both routes use one orientation), at 10,000 states and instants of a Halton sequence from index 1 (index 0 is exactly 86 km, where the two routes may take different models) in height (86 to 1,000 km above the ellipsoid), sin(latitude), longitude and UTC (2019 to the table's last day), its bases in the fixture, both routes given the same `utc(t)` and the same indices object; below 86 km `atmosphere(h).rho` at the ellipsoidal height exactly; above 1,000 km 0. The two routes form the turn in different places (`density.ts` inside `msisInput`), but with the interface's turn they call the same functions on the same doubles; air §1's difference came from turning by the flight's own angle. *Added at Task 1's review:* the two boundaries themselves, at states whose `earth.height` is exactly 86 km and exactly 1,000 km (or, where no double gives it, the two doubles either side) and one millimetre either side: at 86 km ≤ h < 1,000 km `msisDensity(msisInputEarthFixed(…))` as the interface forms it (not `airDensity`, which may take the other model at 86 km), below 86 km the table, at h ≥ 1,000 km 0 | the lifetime model | pre-check A §5: 30,000 of 30,000 bit for bit at three flight clocks (a re-split instant would cost up to 6.4e-10 relative, one ulp of r 5.2e-13) | fails (no module) |
| `astro-wl: the indices` | (i) `FLIGHT_DATA.activity` equals `measuredActivity(solar-daily, space-weather, 'expected').series` on the committed `src/data/solar-daily.json` and `public/data/space-weather.json`, every array bit for bit, and `FLIGHT_DATA.record` its four fields as the interface defines them; (ii) `earth.indices(t)` equals `indicesAt` of that series, bit for bit, at the fleet's lift-off (2026-09-15 12:00 UTC) and at 20 dates of 1957 to 2030 written in the fixture (1 January of every fourth year, and 2026-09-26, `recentTo`, the snapshot's last day of measured flux; `measuredTo` is 2026-09-25) | the lifetime window's builder | air §1 ("Ad") | fails (no module) |
| `astro: the Sun of date` | `sunOfDate` within 0.0022° of Skyfield's geometric Sun (not the apparent Sun, 0.0078° away) turned to Skyfield's TEME at the 1,688 instants of refs 4a (`tests/fixtures/astro/evidence/wl-refs/refs_4a.py`), 1957 to 2049, with the committed table from 2019 and zero orientation before; `sunTrack(tableEop)` within 1e-10 rad of `sunOfDate(·, tableEop(·))` at 10,000 instants seeded uniform in 1990 to 2060 whose four nodes lie between the same two steps of TAI − UTC, and within 3e-7 rad at one instant in each of the 37 hours around the leap seconds of 1990 to 2017 (the app's UTC has no 23:59:60, so `sunOfDate` steps there by one second of the Sun's motion, which the cubic smooths); `earth.sun(t)` equals `sunOfDate(utc(t), eop(t))` bit for bit | Skyfield, DE421 | refs 4a (0.00213°, true equator and equinox of date); pre-check A §3: in TEME 0.002133° (3 % under the bound, set by the base's Sun model; 0.002147° at 100,000 instants), the cheap route 7.6e-12 rad away from leap seconds and up to 2.06e-7 rad beside one, linear interpolation 2.5e-9 rad | fails (no module) |
| `astro-wl: one LTAN` | (i) `ltanOfRaan(raanForLtan(h, utc, e), utc, e) = h`, e = `eop-table.ts`'s `tableEop(utc)`, within 1e-9 h; (ii) the Sun's right ascension `raanForLtan` uses (its value at h = 12) within 0.0022°/cos δ of Skyfield's TEME right ascension of the geometric Sun, δ its declination, at the 1,688 instants; (iii) Orbit's `raanForLocalTime(h, jd)` (`orbit/kepler.ts:293`) equals `raanForLtan(h, u, tableEop(u))` with u = `{ a: jd, b: 0 }`, and `nodeLocalTime(raan, jd)` equals `ltanOfRaan(raan, u, tableEop(u))` (added during Task 1, as Deletions makes it a call of `ltanOfRaan`), and `resolveTarget`'s node for `raanMode 'ltan'` (`mission.ts:460`) equals `raanForLtan(h, u, tableEop(u))` with u = `{ a: julianDate(launchTime), b: 0 }`, bit for bit | identity; Skyfield | (ii) pre-check A §4: 0.002065° (6.5 % under; without the cos δ 0.002187°) | (i), (ii) fail (no module); (iii) fails (two Suns) |
| `astro-wl: the nozzle law` | `engineThrustAt` within 1e-4 relative of a Python evaluation from the published formulas (isentropic area–Mach relation, Schmucker's criterion, the wall factor by the rule of "7.") for every engine of `src/data/parts.ts` (each has an exit area, given by `NOZZLES`' diameter or implied by its thrust pair), at sea level, at minimum throttle and in vacuum; Raptor 2's `engineExitArea` within 5e-5 m² of 1.3406 m² (the FAA radius, 25.718 in, gives 1.3405768 m²) with `NOZZLE_SOURCES` naming the FAA, and its `engineThrustAt` at 101,325 Pa and level 1 within 10 N of 2,364,166.06 N, F_vac − p₀·A_e, since rule 7 keeps that point attached (γ, ε and p_c cannot move it; a diameter copied as 1.306 m moves it 99 N). The inputs (ε, γ, p_c, the exit diameters) are copied from `src/data/nozzles.ts` at the ledger's commits, as data | written again by the reference author, without the branch's code | refs 4j: parked code 3.5e-5; pre-check B §1: 3.52e-5 at worst (L-2-5, separated), Raptor 2's three points to 1e-16 | fails (no module) |
| `astro-wl: coasts past e = 1` | `propagateKepler` (`src/physics/orbital.ts:190`) within PF-15's bounds of `keplerUniversal` on the states of `tests/fixtures/astro/kepler/mpmath-kepler.json` that its own routing test (`orbital.ts:192`, `!(el.e < 1) \|\| el.a <= 0`) sends to the `e >= 1` branch; of the fixture's 48 e = 1.0 cases, the 18 that test sends to the elliptic branch are left out, since (c) leaves that branch as it is (PF-15) | mpmath (PF-15) | PF-15 | fails (the 10 s chain) |
| `astro-wl: the coast integration` | `propagateCoast` with a `FlightEarth` at zero orientation, no drag, from the state stored in the fixture (`ariane64/gto/50`'s coast start at the base commit: the first state with zero thrust after the Vinci's first burn, t0 = 792.31 s at `c27b3754`, with its jd0) over 6,050 s (605 steps of 10 s), at `stepS` 10 s within 0.025 m and 3.2e-5 m/s of SciPy DOP853 on the same field (PF-13's Python field, EGM2008 to 20 turned by ERFA `gmst82`), with the tolerances refs 4b's `reintegrate_4b.py` used, and the error ratio 15 to 17 when `stepS` halves from 10 s to 5 s (the halving to 2.5 s meets the reference's own 1.3e-5 m and reads 12.8) | SciPy DOP853 | refs 4b (central and J2 only); with the full field pre-check B §2: 12.24 mm and 1.59e-5 m/s, ratio 16.21 (16.48 against an independent reference) | fails (no module) |
| `astro-wl: the gates' measure` | `physicalApsides(earth, s, t0)` from the coast case's state finds the lowest and highest radius of a SciPy DOP853 trajectory of the same field from that state over one osculating period (6,451.37 s for the 227 × 1,997 km orbit), run as refs 4b's `reintegrate_4b.py` runs it, within 7e-3 m at each; and `physicalApsides` and `nextApsis` the times of its apsides within 1e-5 s, the default `timeToleranceS` (a test that passes its own tolerance τ takes τ/2 + 2e-6 s at `stepS` 10 s: RK4's own root shift, about 1e-6 s, does not shrink with τ) | SciPy DOP853 | pre-check B §3: 3.27 mm (highest) and 0.19 mm (lowest), 3.1e-6 and 1.2e-6 s | fails (no `earth` argument) |
| `astro-wl: the force closure` | `pointMassAcceleration(earth, …)` at (t, r, v) equals `earth.gravity(t, r)` plus today's drag formula at `earth.density(t, r)` (and the thrust term), bit for bit, at the four RK4 stage times of one step, at the vertical case's stored states and ten orbit states stored in the fixture (200, 400 and 800 km), above and below 86 km: each evaluation turns by its own t | the interface | — | fails (no `earth` argument) |
| `astro-wl: non-finite input` | with each argument position in turn non-finite: `angle`, `turn`, `gravity`, `height`, `density`, `sun`, `vertical`, `indices` and `padPosition` of `flight-earth.ts`, and `sunOfDate`, `raanForLtan`, `ltanOfRaan` and `sunTrack`'s function of `ltan.ts`, return NaN in every number and do not throw. Named exceptions: `utc(t)` keeps `a = jd0` (its `b` is NaN); `eop(t)` for a non-finite t returns zero orientation with quality `none`, by its own test, not by the date comparison failing (the base's `eopAt(table, NaN)` returns NaN values, `time.ts:161-172`); `indices` guards its own input, since `indicesAt` gives `undefined` fields for NaN (`activity.ts:48-53`); `air.ts`, moved byte for byte, keeps today's behaviour; `propagateCoast` keeps `propagateJ2Coast`'s (a `RangeError` for a bad duration) | rule 3 | — | fails (no modules) |
| `astro-wl: constants` | the literal guard of Task 2, item 1 (`tests/astro-wl-constants.test.ts`): for each value of its set, the number of numeric literals in `src/` with that value (matched by value, so `6_378_137`, `6378137` and `6.378137e6` are one), outside its definition, is at most the allowlist's count for each file; it fails when `6371e3` is written as a new literal | — | — | fails (no guard) |
| `astro-wl: PF-04` | each fallback forced (as `rendezvous-transfer-fallback.test.ts:193` does, with its `vi.mock` wrapper) logs its event (22.ก), at the burn's or plan's time and before any burn in the same step (rule 15), and flies no burn on the guess; the cross-track case of PF-04's Step 2 (+300 m, +1 km) does not end in a silent impulse of hundreds of m/s | PF-04 | orbit 4m | fails (silent today) |
| `astro-wl: the data record` | a flight's result carries `data` equal to `FLIGHT_DATA.record` in tests (the committed files' `asOf` and last days); the re-check of two records whose `data` differ says so | — | — | fails |
| `astro-wl: the step schedule's events` | in `tests/astro-wl-steps.test.ts`; point mass, flown with `sim.step(sim.suggestedDt())` to T+1,500 s or `sim.done`, whichever comes first (as pre-check C flew them; ruled during Task 1, so that E3 sees Proton's third-stage separation): the step-halving case's Falcon 9 to the ISS (`tests/integrator-convergence.test.ts`), and `ariane64/gto/50`, `vegac/sso/50`, `soyuz21b/leo/50`, `falconheavy/leo/50` and `protonm/gto/50` by `flyCase`'s configuration (copied from `tests/fleet-harness.ts:181-191`), and Apollo 11's Saturn V AS-506 ascent as the watch mission flies it (point mass; the configuration of `wl-precheck/c/probe-lib.ts.txt`'s `configFor('apollo11')`) to T+700 s; each flight its own `it` with a timeout of 60 s set at creation (0.07 to 0.55 s each today with the logging). Before the first step and after each, the test logs `state.t`, `state.altitude`, `state.airspeed`, per stage and strap-on group `attached`, `ignited`, `cutoff`, `burnedOut`, the usable propellant, `level`, `cutoffTime`, `ignitionTime`, `startTime`, `commandClock`, `engineEventsDone`, `jettisonsDone`, and `fairingAttached`, `sim.pending` and the new events; every instant is computed from the specs and these logs, never from where the steps end. **E1** each known instant after T+0 lies within 1e-6 s of a step end: start-up ends (`startTime + engineStartupS`), tail-off ends while attached (`cutoffTime` or `burnoutTime` + `TAILOFF_SPAN·engineTailoffS`), thrust-step and ramp ends and commanded cut-offs and hot lights (the command clock, interpolated), engine events and jettisons (`ignitionTime + t`), timed fairings (`sepTime`; `ignitionTime + delay`), the strap-on throttle step (`ignitionTime + 20`). **E1b** the strap-on throttle step's first clamped step, and the step in which an engine event's or a jettison's counter moves, start within 1e-6 s of the instant; a timed fairing goes at a step end in [instant, instant + 1e-6 s]. **E2** for each depletion, with `u0` the usable propellant before the step that first sets `burnedOut` and `flow` the flow `consume` used (a core: `enginesRunning × engineMassFlow(live spec) × level` after the step; a strap-on group: per booster, `engine.count × engineMassFlow × level`), that step ends within 1e-6 s of t_d = t_start + (u0 − `tailoffReserve(e, flow)`)/flow (the split's own arithmetic; t_end + (u1 − reserve)/flow with `u1` after the step is the same unless `consume` clamps at burnout, and within 5.3e-14 s under the fixes), and `cutoffTime` (`burnoutTime`) and the cut-off event (`evt.meco`, `evt.stageCutoff`, `evt.boosterBurnout`) are within 1e-6 s of t_d; a commanded cut-off is checked the same way against its command-clock instant. **E3** each separation with a delay above 0 that follows a depletion or a commanded cut-off is due (the new `stageSep` or `boosterSep` in `sim.pending`) and happens (`evt.stageSep`, `evt.boosterSep`, or the step end at which `attached` turns false) at t_d + delay within 1e-6 s; the delay is the strap-on group's `sepDelay ?? 2` (`sim/staging.ts:110`) or the next stage's `sepDelay ?? 2` (`:252`), or `?? 0` for a hot-staged one (`:238`); a delay-0 separation is left out (scheduled and fired within one step). **E4** on the rows whose first stage lights before T+0 (Falcon 9, Soyuz, Falcon Heavy, Proton, AS-506), `evt.liftoff` is at T+0 within 1e-9 s at the flight's own step, and also under `sim.step(Math.min(sim.suggestedDt(), 0.1 / k))` for k = 2 and 4 (measured on every one of these rows: pre-check C and its review, `wl-precheck/review-c/liftoff-rows.txt`) (under the convergence test's own loop the release moves with k because that loop divides the steps the clamp lands, below its `gap > 1e-4`, `simulation.ts:753`; pre-check C §A). **E5** placard fairings (Falcon 9, Falcon Heavy): the jettison step end meets `sim.staging.fairingReleased(state.altitude, q, ρ, state.airspeed)` with ρ = `sim.earth.density(state.t, state.r)` (no row has a Monte Carlo density factor, which is private) and q = ½ρ·airspeed² (the same height and air as F passes: the placard jettisons fall at 109 to 119 km, where NRLMSISE-00 and the table differ), the step end before does not, and the binding quantity's crossing, linear between those two step ends, is within 1e-6 s before the jettison step end. **E6** (U, directly, since the rounding that shows it on AS-506's S-II may not recur after (a) to (j)): a `VehicleModel` stage whose step leaves its usable propellant above `tailoffReserve(e, flow)` by less than flow × 1e-6 s sets `burnedOut` at that step | the flight's own rules (`sim/staging.ts`, `vehicle.ts`, `simulation.ts`) | pre-check C §A: today E1 fails on 8 of 9 flights (0.01 to 0.1 s), E1b on 6 (0.05 to 0.2 s), E2 on every flight (0.063 to 0.24 s), E3 (0.021 to 0.22 s; its due time read from `sim.pending`, as the review confirmed), E4 (+0.1 s; 0.05 and 0.025 s), E5 (the step end before already meets the rule), E6 (U: one step late on AS-506's S-II); with the fixes of (k) the largest are 3.4e-12, 3.4e-12, 0, 1.1e-13, 1.9e-14 s and a crossing 1.0e-7 s before | fails (S, L, H, F, U, V) |
| `astro-wl: the sub-step count` | in `tests/astro-wl-steps.test.ts` with the events case, its own timeout 120 s, set at creation (pre-check C §B: 2.0 to 2.7 s today; W-L's forces cost 3 to 7 times more): (i) `new Simulation(cfg, { headless: true, pointMassSubsteps: 1 })` flies the step-halving case's Falcon 9 to T+500 s bit for bit as without the option, and a count that is not an integer of at least 1 throws `RangeError`; (ii) the integrator's own error: that Falcon 9 and `ariane64/gto/50` and `vegac/sso/50` by `flyCase`'s configuration, each on the flight's own undivided schedule (`sim.step(Math.min(sim.suggestedDt(), until − sim.state.t))`) with `pointMassSubsteps` k = 1, 8 and 64: at T+120, 300 and 500 s the position at k = 1 within 5 cm of k = 64 and at k = 8 within 2 mm of it, and at T+500 s the position at k = 1 at least 1e-6 m from k = 64 on each row (an option that is ignored gives 0). No ratio is asserted: it depends on where the flight falls against its step grid | self-convergence at a fixed decision cadence | pre-check C §B, over 59 runs at 30 alignments of the grid, with and without a stand-in of (d)'s 6 % density step at 86 km: k = 1 at most 2.63 cm, k = 8 at most 0.48 mm, k = 1 at T+500 s at least 2.8e-5 m; forces held at the step start give 39 to 900 m at k = 1 | fails (no option) |

**Which check commit each case travels in** (the step whose code makes it pass):
- *Check commit 0, first on the branch:* the frozen copies of §6, "Deletions" (they pass before and after), the constants guard (at most the base's counts), the recorders, the probes and the fixtures.
- *Task 2* (one push with Task 2's six code commits, the check commit after the last): the fast field, the field against PF-13, the Earth-fixed turn, the table, pads, the vertical (i), NRLMSISE-00 moved, the air, the indices, the Sun of date, one LTAN (i) and (ii), the nozzle law, non-finite input but for `propagateCoast`.
- *(a):* one angle, one rate; the data record; the data's reach (`tests/astro-wl-data-reach.test.ts`, the interface); the return-guidance functions' new arguments in existing tests (`tests/recovery-return.test.ts:51-100`, `:176`, `:248`, `tests/rigid-return.test.ts:51`, `:55`); the mirror `debris-impact-longitude.test.ts`'s `lonAt` (`:88`), on `earth.angle` and the base's `geodeticFromEcef` in place of the deleted `eciToLatLon`.
- *(b):* the contact; `tests/rigid-debris.test.ts:131`, `:297` (`rigidContactMetrics`); the ported `wgs84-sites.test.ts` (rewritten as Task 1 says); the mirror `vostok-descent.test.ts:73`; the instruments of `…-wip-rb-instr`.
- *(c):* coasts past e = 1; the coast integration; the gates' measure; the force closure's states below 86 km; non-finite input for `propagateCoast`; the fleet gate and `historical-vehicles.test.ts:160`; the rewritten `rigid-orbit-prediction.test.ts` (`:53`, `:131`, `:138`, `:141`, `:150` among its calls); `tests/dense-fall.ts:24`; `tests/rendezvous.test.ts:58`, `:67`, `:71`, `:89`, `:101`, `:111`, `:112`, `:116`, `:118`, `:347`; `tests/rendezvous-transfer-fallback.test.ts` (its wrapper's argument positions, and its `structuredClone(a)` at `:36` taken over the arguments after `earth` and `t0`); `tests/rigid-orbit-planning.test.ts:79`, `:91`, `:158`; the cislunar calls `tests/historical-vehicles.test.ts:640` and `tests/apollo-computed-guards.test.ts:71`; `tests/explicit-guidance.test.ts:84`, `:121` (its constructor); `tests/recovery-return.test.ts:33`, `:47` (`DescentModel`); the environments' builders `tests/crew-descent.test.ts:21`, `tests/entry-heating.test.ts:102`, `tests/launch-abort.test.ts:76`, `tests/vostok-descent.test.ts:29`; the six files that build `RigidRuntime` directly; the nine `NavigationSystem` constructions; the mirrors `rendezvous-fuel.test.ts` and `navigation.test.ts`.
- *(d):* the force closure's states above 86 km.
- *(e):* the vertical (ii) and (iii).
- *(f):* one LTAN (iii).
- *(g):* the ported `nozzle-law.test.ts`, `83df8bd6`'s stand case, the decided law's statements (the eleven assertions "11 ก" retires in these files kept beside them, marked, until Task 4). `design-warnings.test.ts`'s hold-down case and its call travel in (b), with `102eca5`'s code (ruled during Task 1).
- *(i):* PF-04.
- *(j):* the re-pointed `lunar-ephemeris.test.ts:51-58`, `:128-131`; `tests/vostok-render.test.ts` (24.ก); the drawn-ellipsoid part of the ported `wgs84-sites.test.ts`; `b18ce48c`'s test parts (render-aerial's pinned shader lines, the render-atmo-shell test). (j) draws the pad where the flight's own turn puts it, polar motion included (about 11.8 m at the fleet's lift-off), so that the drawn pad's 1 m holds.
- *(k):* `tests/astro-wl-steps.test.ts` (the step schedule's events; the sub-step count); the comment of the step-halving case (`tests/integrator-convergence.test.ts`, "the point-mass step schedule: halving the step"), which then says it bounds the flight's sensitivity to its decision cadence and that the sub-step case measures the integrator (its bounds are a row of Task 4's table).

Each implementer greps every caller of every signature its step changes; a test caller not in its step's check commit stops the step, and the orchestrating session has the reference author add it.

**Moved out of Task 1, to Task 3 as cross-checks** (the first reader: their references need the new flight's own output). Each is measured by the orchestrating session after the group named, reported with its method, and ruled on; neither is a pre-registered bound:
- *Open loop* (after Task 3): the four flights of refs 4b, their thrust and attitude histories recorded on the head, replayed open loop under the flight's own forces (`FlightEarth`), against a DOP853 integration of the same forces at 1e-13. It measures the integration alone, as refs 4b did today (3e-6 m).
- *Point mass against six-DOF* (after Task 3's hash file): the two models' states at T+60, T+120 and T+160 s of `falcon9/leo/50`, `ariane64/gto/50` and `vegac/sso/50`, before (base commit) and after (head), so that the change in their difference is seen. No zero angle of attack is imposed.

**Deliberate breaks** (rule 13; the implementer makes each once on a scratch copy, the reviewer checks that the named case goes red):

| Case | Break |
|---|---|
| the fast field | one tabled quotient of a low-degree recursion step (degree 2 to 4) off by one ulp; a degree-20 one can sit below the sum's rounding |
| the Earth-fixed turn | the pole left out |
| one angle, one rate | `gmst0 + OMEGA_EARTH·t` put back |
| the table | the day's value held, not interpolated |
| pads | the catalogue latitude taken as geocentric |
| the vertical | `plumb` radial; the guidance ignoring `inp.plumb`; the lean not faded (iii) |
| the contact | the clearance on the sphere; the stack levelled on the radial |
| NRLMSISE-00 moved | one coefficient of `msis-data.ts` changed |
| the air | the height on the sphere; NRLMSISE-00 below 86 km |
| the force closure | the turn held over a step (made in the closure, where this case sees it) |
| the indices | `FLIGHT_DATA` built with the forecast left out (`null`) |
| the Sun of date | the true equinox in place of TEME; the mean Sun; the cheap route linear between hours |
| one LTAN | Orbit's function left on the mean Sun |
| the nozzle law | today's linear law; γ of the wrong family |
| coasts past e = 1 | the 10 s chain kept |
| the coast integration | a 20 s step |
| constants | `6371e3` written as a literal |
| PF-04 | the event logged after the burn; the guess flown |
| the data record | `asOf` left out; `dataDiffers` always false |
| the gates' measure | the field's degree cut to 2 |
| non-finite input | one argument position not checked |
| the step schedule's events | each alone: the clock advanced after the staging handlers (S: E2, E3); the point mass's depletion split removed (L: E2, E3); L's landing turned off for start-up ends, tail-off ends, the thrust ramp, engine events, jettisons or timed fairings, one kind at a time (E1, E1b); the release test without its slack (H: E4); the fairing judged on step-start values, and F's landing turned off (E5); the depletion sensor without its slack (U: E6, and E2, E3 on AS-506's S-II); the strap-on throttle step on `> 20` (V: E1b). Turning off the throttle step's landing is not seen: every fleet row lights its strap-ons on the 0.1 s grid |
| the sub-step count | the sub-steps' forces held at the step start (k = 1 39 to 900 m off); the option ignored (k = 1 equal to k = 64) |

**The review focus** (Task 1's reviewer, and again after Tasks 2 and 3): the frames at every seam (TEME in, ITRF to the base, TEME out); the one date split; the 86 km and 1,000 km boundaries; NaN for a non-finite input (the case above); that no flight file imports `src/astro/propagate`; the stored format of `LessonRecord` (D-25); the breaks above, each made where its case can see it. Known and left: Apollo's frame (the calls).

**The pre-registration** (Appendix A) goes into Task 1's report, `docs/development/reports/W-L-report.md` (one report for the package, a section per task), before any implementation run:
- the base commit, its D-64 hash and its run;
- the references with their hashes;
- the bounds above;
- the expected-to-move list of Task 4, with each group's prediction (Task 3);
- the must-not-move list of §1.3;
- the held-out set (§7);
- the deliberate break each case must catch.

### Task 2: the modules, not yet wired in (implementer, large tier)

Nothing the flight calls changes yet; at hand-off the fleet hashes still pass. Files: those named below and their tests' imports only.

1. **Constants first** (S20:185): M-PHYSICS-015's identical-value list (`S09-eq-identical-output.md:359`, written at `7662ead`; today's paths):
   - `G0` of `src/physics/atmosphere.ts:14` becomes an import (`R_EARTH_USSA` stays in the module);
   - `R_MEAN` of `src/orbit/sensors.ts:32` and `src/orbit/overflights.ts:53` becomes `R_EARTH_MEAN` (the same double);
   - `WGS84` of `src/orbit/applications.ts:30` becomes `{ a: WGS84_A, f: WGS84_F }` from the base's constants (the base has no such object; Task 3 (h) deletes the copy's functions);
   - `TWO_PI`, defined six times (`orbit/kepler.ts:23`, `orbit/maneuvers.ts:25`, `orbit/sgp4.ts:39`, `screening-filter.ts:134`, `physics/orbital.ts:36`, `physics/reference-frames.ts:89`; the implementer greps for others and lists them), one definition; the six clamps of the same form, `lerpVec` → `vec3.lerp` and the same-form windless air-speed helper, each found by grep and listed in the report before it is changed; `DEG` of `src/ui/build/satellite-diagrams-svg.ts:13`; `clamp01` of `src/design/satellite-diagrams.ts:33` only with a test first, since it differs from `render/noise.ts:96` at −0, and without `design/` importing from `render/`.
   - **Not merged** (S09's list, `S09-eq-identical-output.md:361`): the `Math.hypot` helpers against `vec3`; the playground's clamp (lo > hi behaves differently); every `wrapPi`; the throwing `unit`; `rsw` against `rtnAxes`; the ENU builders; and no windless caller is routed through the wind variant with a zero vector. `quatNormalize` is not removed.

   Values unchanged (6.ก). **Out of scope, and in the guard's allowlist with their reasons:** the field's GM, radius and C̄20 against `constants.ts` (6.ก); Sun's and Moon's GM, whose literals in `astro/propagate/core.ts` stay with a test holding them equal ("2.ก" of 2026-11-29, `DECISIONS.md:841`); the constants that have two values today (inv. §5: the rotation rates, the station's 418 and 420 km, the solar constant's 1361 and 1367), left for later (§1.4); `R_EARTH_USSA`, USSA-76's own radius, a different quantity. The flight's two rotation rates are not left: group (a) replaces the flight's angle by one function. M-PHYSICS-015's density `DEG` (now `src/astro/propagate/density.ts:33`) stays: `RAD` is in `src/physics/constants.ts:28`, which `src/astro` may not import (`tests/architecture.test.ts:160-169`), and item 3 moves its user byte for byte. **The guard** is `tests/astro-wl-constants.test.ts`, written by the reference author. Its set is the values item 1 makes single, and the Earth's constants that a new copy would silently fork: `6371e3` (in every spelling: `6371000`, `6.371e6`), `9.80665`, `6378137`, `3.986004418e14`, `1.08262668e-3`, `7.2921159e-5`, `1.32712440018e20` and `4.902800066e12`. For each, the count of numeric literals of that value in `src/` outside its definition must be at most the allowlist's: a file, a count and a reason per entry, built by the reference author from the base commit's tree, so that item 1 and Task 3's deletions only lower the counts (for example `astro/base/geodesy.ts`'s `WGS84_A`, the propagator's Sun's and Moon's GM by "2.ก", `render/sky.ts:108`). Units and epochs (`86400`, `2451545.0`, `101325`) are not in the set: they are not M-PHYSICS-015's, and `86400` alone occurs 138 times.
2. **The fast field routine,** in place in `src/astro/base/gravity.ts`; the field object and `egm2008-20.ts` stay unchanged, since PA-P's mean method reads `EGM2008_20`'s `gm`, `radius`, `degree` and `c` directly (`short-period.ts:44-47`, `zonal-rates.ts:34-38`, `j2-second.ts:42-43`):
   - two work arrays kept per routine;
   - the recursion's square roots and quotients tabled per field;
   - bit-identical (Task 1's first case).
   - W-O's propagator reference is the second witness.
3. **NRLMSISE-00 into the base.**
   - Move without a byte changed: `msis.ts`, `msis-data.ts` and `activity.ts`, from `src/astro/propagate/` to `src/astro/base/`, and `msisInputEarthFixed` from `density.ts` into a new `src/astro/base/air.ts`.
   - The old paths stay as one-line re-exports (`export * from '../base/msis'`), so `tests/msis.test.ts:16`, `tests/eo-phy-6/msis-order.test.ts:19` and `tests/activity.test.ts:29`, `:32` import as today; `density.ts` imports from the base and re-exports `msisInputEarthFixed`; `src/astro/propagate/index.ts` keeps its names.
   - The change map's `astro-propagate` rule adds exactly `src/astro/base/activity.ts`, `air.ts` (new), `msis.ts` and `msis-data.ts` to its base list, and anything new that `gravity.ts` imports for item 2: PA-T's `tests/verification/change-map.test.mjs:82` holds that list to exactly the base files the propagator reaches.
   - Why move rather than change the guard: no measured variant passed the guard (air §1), and keeping NRLMSISE-00 in the propagator would let a change there move a flight unseen.
4. **The Sun of date and LTAN** in `src/astro/base/ltan.ts`: `sunOfDate`, `raanForLtan`, `ltanOfRaan` and `sunTrack`, as the interface says. Its speed is measured where it is called, in Task 3 (h).
5. **The flight's Earth,** `src/physics/flight-earth.ts` (`padPlaneLatitude` included), and its data, `src/physics/flight-data.ts`, apart, as the interface says, with the test setup files that import the data. The turn is formed as `framesAt` forms `temeToItrf`, so `src/astro/base/frames.ts` exports its existing `ir` and `rz` helpers, unchanged. Loading the data costs about 161 ms per test file's setup (a fifth reader's measure), which slows the hand-off runs and counts toward no test's timeout:
   - the table: `EOP_TABLE` and `tableEop` of `src/orbit/eop-table.ts` (PA-P), which gains one line, `export const EOP_AS_OF = FILE.asOf` (the JSON's `asOf` sits outside its `data`), for `DataRecord.eopAsOf`; the deploy's refresh reaches the site's build (19.ข), and pull-request CI builds the committed file;
   - **the solar series without its loader:** `measuredActivity`, `meanCycle` and their types move from `src/orbit/solar-activity.ts` into a new loader-free `src/orbit/solar-series.ts`, which `solar-activity.ts` re-exports while it keeps `loadSolarDaily`. `tests/i18n-worker-path.test.ts` allows a worker's graph one dynamic import (`visibility.ts`'s, `:63-65`), and `solar-activity.ts` holds two (`:53`, and `src/lazy-chunk.ts`'s): a fifth reader's scratch build failed that test once per flying worker until the series stood apart. `flight-data.ts` imports `solar-series.ts` only;
   - the indices, by answer 23 (ข): the module imports `src/data/solar-daily.json` and `public/data/space-weather.json` and builds `FLIGHT_DATA.activity` once, with `measuredActivity(…, 'expected').series` (`src/orbit/solar-activity.ts:153`), so every flight everywhere (the page's worker, the re-check's worker, Monte Carlo, autotune, the assessment, the 199 test sites) flies the same day's indices with nothing passed; about 225 to 240 kB more in every flying chunk, signed at the D-38 stop.
   - Size: measured in Task 3's D-38 step, where the flight imports it (the first reader: nothing imports it in Task 2).
6. **The nozzle module and data** ported from the ledger (`src/physics/nozzle.ts`, `src/data/nozzles.ts`), with Raptor 2's exit area and its source (`NOZZLE_SOURCES`).

### Task 3: the callers, seam by seam (implementer, large tier for (b), (c), (d) and (e); middle tier for the rest, (k) included)

One commit per group, in this order. After each group the implementer runs the reference author's probe (`flights.test.ts.txt`, Task 1) on the group's commit and on the commit before it: the 27 fleet rows, the three placement flights, the point-mass lesson flights and Apollo 11. The default suite's failures are compared with the expected-to-move list (global constraints).

**What counts as predicted.** Each group has a prediction from a measurement, or "none".
- *With a prediction:* the group is as predicted when the same rows move, every verdict and debris outcome is as predicted, and no figure is more than twice its measured switch figure, or, where the figure is below these, more than 10 m in an apsis, 0.01 m/s in a speed, 0.01 s in a time, 1e-4° in an angle; counts (rows moved, the gate's accepted rows) as predicted exactly. The figures were measured one switch at a time on today's tree, and the groups are applied one after another with companion fixes, so a figure outside this band is not a defect by itself: the task stops and the orchestrating session rules on it, with the measurement that explains it.
- *With none:* the group's figures are measured and reported, and the orchestrating session rules on them before the next group.
- *In every group the task stops at once* on: a verdict or debris outcome that changes unpredicted, a break-up not predicted, a NaN, a failing test outside the expected-to-move list, or a must-not-move value that moves (§1.3).

**The site table** (calls of the author, from inv. §1.1, §1.2 and §1.8; 4.ค, 8.ข, 17.ก, 18.ข). Gravity "field" is `earth.gravity`; "air" is `earth.density`.

| Site | Today | After W-L | Group |
|---|---|---|---|
| point-mass powered flight, `sim/forces.ts:20-47` | central; table | field; air | (c), (d) |
| point-mass coast, `simulation.ts:1094`, `:1139-1140` | Kepler | `propagateCoast`, field and drag | (c) |
| `stepOrbit`, `simulation.ts:1374-1392` | J2; table | field; air | (c), (d) |
| the EOM record's gravity, `simulation.ts:1211` | mixed | the flown field | (c) |
| the planner's forecasts, `sim/burns.ts:392`, `:561`, `:973` | Kepler; J2 with the six-DOF | `propagateCoast`, field, no drag (a forecast, as today) | (c) |
| debris in flight, `sim/debris.ts:547`, `:810` | central; table | field; air | (c), (d) |
| debris in orbit, `sim/debris.ts:730`, `:726-751` | Kepler; table hand-back | `propagateCoast`, field and drag | (c), (d) |
| return guidance's model, `sim/return-guidance.ts:168-176`; `sim/debris.ts:310`, `:319` | J2 or central; its own drag on the table | field (18.ข); its own drag kept on the table (a predictor: 18.ข names the field only) | (c) |
| ship descent, `sim/ship-descent.ts:435` | central | field; air | (c), (d) |
| six-DOF, `rigid/runtime.ts:565`, `:581`, `:227`, `:232` | J2; table | field; air (17.ก) | (c), (d) |
| the six-DOF's held coast, `sim/rigid-link.ts:173` | `propagateJ2Coast` | `propagateCoast`, field and drag | (c), (d) |
| six-DOF debris, `rigid/debris-runtime.ts` | J2; table | field; air | (c), (d) |
| the gates' measure, `rigid/orbit-prediction.ts:38`, `:126` (`physicalApsides`) | J2 coast | `physicalApsides(earth, …)`, field, no drag | (c) |
| escape, `rigid/escape.ts:1129`, its air at `:1065`, `:1152` | J2; table | field; air | (c), (d) |
| crew descent, `sim/crew-descent.ts:155` | table | air | (d) |
| navigation, `nav/navigation.ts:98-101` | J2 | field (18.ข) | (c) |
| PEG and IGM predictors, `explicit-guidance.ts:239-245`, `:275`, `:279` | J2 | field (18.ข) | (c) |
| rendezvous, `rendezvous/{plan,station,targeting}.ts`, `sim/rendezvous.ts` (`coastJ2`) | J2 | `propagateCoast`, field; no drag, as today's `coastJ2` | (c) |
| `sim/fall.ts:37`, `sim/module-entry.ts:255` (and its air), `sim/rigid-link.ts:48`, `sim/tli-guidance.ts:108` | J2; table | field; air where the site flies drag | (c), (d) |
| Apollo's Earth term, `sim/apollo.ts:730`, `:847`, `:1001`, `:1100`, `:1235-1274`; `sim/apollo-entry.ts:133`, `:308`; `lunar/cislunar.ts:44` | J2 | field | (c) |
| Apollo's entry aerodynamics from 122 km, `sim/apollo-entry.ts:133`, `:308` (`cmAerodynamics`) | table | air | (d) |
| Apollo's entry aim, `sim/apollo-entry.ts:238` (`perigeeOfEntry`, `:225-241`: the vacuum perigee `targetEntry` shoots `coastToPerigee` at, `:204`) | Kepler | `coastToPerigee`'s own model (`cislunarRk4`: the field, the Moon and the Sun, no air) and its own perigee search from the entry-interface state, in place of `timeToPeriapsis` on the conic, so that the aim and its coast stay one model | (c) |
| the replay's coast, `frame.ts:899` | Kepler | the coast the flight flew: `propagateCoast` from the frame before, as `e443bb3` did for J2 | (c) |
| the Launch map's forecast, `ui/map.ts:139`, `:178` | Kepler | `propagateKepler` (display; its `e >= 1` branch on `keplerUniversal`) | (c) |
| `issRaanAt`'s node rate, `mission.ts:157-186` | J2 secular rate | kept: a planning formula, not a flight (a call) | — |

The speed of sound, Mach and the drag coefficient read `atmosphere(h)` at the ellipsoidal height at every site (a call). The flight's 1,000 km top of drag stays. The Monte Carlo `densityFactor` (`sim/forces.ts:38-39`, `simulation.ts:914-915`) multiplies the density whatever its model (a call). In (c) every coast flies the field without drag; (d) adds drag where the table says "drag", so that (c)'s figures compare with switch G and (d)'s with air §1. The table adds drag to coasts that fly none today (`simulation.ts:1140`, `sim/debris.ts:730`, `sim/rigid-link.ts:173`), by 8.ข's "in orbit"; the six-DOF's held coast flies the stack's reference area with `cd` undefined, as `stepOrbit`. The state's dynamic pressure and Mach above 86 km (`simulation.ts:913-915`) read `earth.density` and the table's speed of sound (d). The replay's coast flies the field alone at `TABLE_DATA` (the interface: display only, between recorded frames).

**The Earth's rate** (a call). The angle becomes `earth.angle` everywhere the flight forms `gmst0 + OMEGA_EARTH·t`: `simulation.ts:281`, `:303`, `:843`, `:873`, `sim/debris.ts:173` (`env.theta`, which `sim/fall.ts:65` reads), `:339`, `:354-355`, `:587`, `:603`, `sim/fall.ts:65`, `rigid/debris-runtime.ts:435`, `sim/rigid-link.ts:61`, `:74`, `sim/apollo-entry.ts:93`, `:106`, `:232`; the implementer greps for others. Group (a) changes the angle at these sites, including those inside (b)'s line ranges; (b) changes their heights. Every rotation *rate* keeps `OMEGA_EARTH`, as switch S did: the air's velocity `v − ω×r` (`sim/forces.ts:33`), `EARTH_RATE` (`rigid/debris-runtime.ts:104`), and resting bodies turned by `OMEGA_EARTH·dt` (`sim/abort.ts:353`, `sim/crew-descent.ts:205`, `simulation.ts:1316`, `frame.ts:925`, `sim/debris.ts:662`). `OMEGA_EARTH` and the rate of GMST-82 differ by 4.6e-13 rad/s (flights 4g's K-OMEGA moved the fleet by 0.06 m at most).

**The groups:**

- **(a) The Earth's angle with the table.** One angle (`earth.angle`); UT1 and the pole in the turn; the flight's data and its record.
  - Files: `src/physics/simulation.ts` (the constructor's `data` and `earth`; `:281`, `:288`, `:303`, `:843`, `:873`, `:1595-1601`), `mission.ts` (`:1035-1037`, `:1220-1233`), `sim/apollo-entry.ts` (`:93`, `:106`, `:232`), `sim/debris.ts` (`:173`, `:233`, `:339`, `:418`, `:603`), `sim/fall.ts:65`, `rigid/debris-runtime.ts:47`, `sim/return-guidance.ts:282-393`, `src/lessons/progress.ts` (`:30`, `:209`, `:225`), `src/lessons/types.ts:308`, `src/lessons/grader.ts` (`shownFlight`, ruled at (a)'s hand-off), `src/projects/validation.ts` (`validLessonRecord`'s `data`, ruled at Task 1's review), `src/lessons/recheck.ts:205` and its view `ui/lessons/check-view.ts`, `ui/lessons/lesson-mode.ts:790`, the three languages' text for `recheck.dataDiffers` (`src/i18n/`), `src/session/protocol.ts:24` and `src/session/core.ts` (the reply to `start` carries `dataRecord`), `src/session/mirror.ts` (the shell's `dataRecord`), and every importer of `flight-data.ts` the interface names (the flying worker entries, the page's inline flights, the setup files of the two script configs, `tests/recheck-fixture-build.ts`).
  - Predicted: switch S (flights 4c) and the table (air §3): apsides by micrometres, the node by 3.2e-5°, no placement flight moved under S.
- **(b) Geodesy.** Pads, heights and air heights on WGS-84; the six-DOF's contact and the stack on the ellipsoid (`rigid/debris-runtime.ts:119`, after `52a2521`); the about 60 `… − R_EARTH` sites (inv. §1.2); Angara-A5's kick. **The rule for those sites:** the height of a point (the vehicle, a piece, the ground, the air; the guidance's thresholds and `s.altitude`; the 140 km switches at `simulation.ts:1094`, `rigid/runtime.ts:473`, `frame.ts:804`; the coast's ground test, `orbit-prediction.ts:41`, `:61`, which (b) moves to the base's `geodeticFromEcef(r).h` with no turn, until (c) gives the coast its `earth`: the two differ by up to about 2 cm through the pole) becomes the ellipsoidal height; a height that describes an orbit's shape (an apsis altitude, the gate's apsides, `orbit-prediction.ts:153`, a mission's target perigee and apogee) stays the radius less `R_EARTH`; a distance along the ground (`s.downrange`, `simulation.ts:1533`; the pad's fade distances, `:292-293`, `:669`) stays a great circle on `R_EARTH` (a call). The implementer lists every site with its class before any code, and the orchestrating session rules on the list; the test harnesses' heights (`achievedElements`' 120 km floor) are the reference author's instruments.
  - Files: `src/physics/orbital.ts` (`:240-267`), `simulation.ts` (`:288`, `:392`, `:640-672`, `:874`, `:913-914`, `:1511-1514`, `:1528`), `sim/forces.ts`, `rigid/runtime.ts` (`:227`, `:232`, `:473`), `rigid/debris-runtime.ts`, `sim/rigid-link.ts` (`:59-74`), `sim/return-guidance.ts:283`, `sim/debris.ts` (`:343-355`, `:587`, `:604`, `:685`, `:825`), `sim/fall.ts`, `sim/ship-descent.ts:455`, `frame.ts` (`:400-401`, `:520`, `:804`), `src/render/launchpad.ts` (`:95`, `:200`), `ui/map.ts` (`:140`, `:181`, `:199`), the vehicle file `ba4572d` changes, and the sites of the list; `a744ea7` (the landing divert in the target's own horizontal plane) and `102eca5` (the design's hold-down replay weighs the stack as the flight does), each after a read against main.
  - **The adjustment.** Angara-A5's kick is `ba4572d`'s value, taken as it is, recorded as an adjustment in S20 §6's sense, and frozen at this commit. If Angara-A5 still breaks up with it, the task stops; no seat chooses another value.
  - Predicted: switch W (flights 4c): apsides median 0.24 km and largest 3.6 km; the gate 20 of 27 there because Angara-A5 broke up, so 21 with the kick, which is its aim. The six-DOF: none (its hash file is not run here; the unit six-DOF tests are).
- **(c) Gravity.** Every site of the site table marked (c), with `73bf55e` and `e028158` (the planner and judging on the physical apsides, "11 ก"). Then `propagateKepler`'s `e >= 1` branch onto `keplerUniversal`.
  - Files: those of the site table, `src/physics/gravity.ts`'s callers, `rigid/orbit-prediction.ts`, `rendezvous/targeting.ts`, `sim/burns.ts`, `sim/forces.ts`, and what the ledger's commits touch: `73bf55e` (`integrator.ts`, `eom.ts`), `e028158` (`sim/ascent.ts`), `89d57ff` (`lessons/measures.ts:63`, `monte-carlo.ts:112`: the lessons' orbit and the Monte Carlo final orbit on the physical apsides); `ui/equations-model.ts:155` (§6, "Deletions").
  - Predicted: switch G (flights 4c, degree 2 only): gate 9 without the companion fixes, apsides median 7.5 km and largest 90.7 km, plus the terms beyond J2 (refs 4b: 3 to 46 m under thrust, 0.3 to 1.2 km over a coast); with the companion fixes, none. **The acceptance target:** the 21 rows accepted today stay accepted on the physical-apsides gate. A row that does not is a finding: the task stops, and a miss is pinned by name only with the owner's word (Appendix A, item 5).
- **(d) The air above 86 km.** Every site marked (d), by the flight's turn ("Ac"), with the indices of `FLIGHT_DATA`.
  - Files: those of the site table, `sim/forces.ts`.
  - Predicted: air §1: the fleet by at most 69 m in perigee and 114 m in apogee, every verdict and debris outcome unchanged; Apollo's entry interface by −0.008 s with July 1969's indices.
- **(e) The vertical** (2.ก). The registry's list on `earth.vertical`: the vertical rise, the kick, stored programmes, the gravity turn's floors and azimuth holds, the pitch readout, the stack level on its pad. PEG and IGM stay radial.
  - Read first: inv. §1.3, and the design in `docs/development/handover/2026-10-18/guide-NOTES.md` on `claude/charming-archimedes-01p1h5` (`c919a57`), which this group builds: the kick from the plumb line into the plane, and a stored programme measured from the geodetic vertical with the across-plane lean faded out over the first Θ_f of pitch-over, Θ_f = 1° by answer 25 (ก), a new modelling constant, named in the report.
  - Files: `src/physics/guidance.ts` (`:41`, `:101`, `:229-260`), `explicit-guidance.ts:432` (the readout only), `simulation.ts:876` (the attitude on the pad), `sim/rigid-link.ts:59-66` (the roll reference from the pad's "up").
  - Not on 2.ก's list, and radial still (calls): the vertical speed (`simulation.ts:926`, `:1534`), the attitude in orbit (`:1390`), abort and return guidance (`sim/abort.ts`, `sim/return-guidance.ts`), the readout frames (`reference-frames.ts`). The surface of a landed body (`simulation.ts:1293`) is (b)'s.
  - Predicted: switch V (flights 4c): the gate 21, apsides median 0.24 km and largest 16.6 km, lesson A1 failing. V put the whole frame on the geodetic latitude with no fade of the lean, so the band is read loosely here, and a figure outside it is ruled on rather than stopped at. Why the Falcon 9 placement flights' thrust jumps at T+64 s under V is diagnosed here before the group is handed off.
- **(f) The Sun and LTAN** (3.ข).
  - First, before any change: the tests, presets, designs and pinned figures that read the LTAN, from a run with Orbit's functions pointed at `raanForLtan`, listed in the report. Each is a re-record row.
  - Launch's `raanFromLtan` and Orbit's `meanSunRightAscension`, `nodeLocalTime` and `raanForLocalTime` become calls of `src/astro/base/ltan.ts` (exact route: few calls).
  - Files: `mission.ts:189-192`, `src/orbit/kepler.ts:275-296`, and the callers `orbit/presets.ts:27`, `orbit/lifetime-altitude.ts:101`, `orbit/applications-setup.ts:154`, `design/satellite-handoff.ts:54`, `design/requirement-trades.ts:237`, `ui/orbit/playground.ts:828`, `:1425`; the texts `design/satellite-launch.ts:47-52`, `orbit/kepler.ts:281-286`, `lessons/pack-sources/ipst-earth-space.ts:108`.
  - Any text that says "mean" local time changes in three languages: **[owner signs]** the wording.
  - Predicted: none on the flight side (flights 4c switched no LTAN); on the Orbit side, the list of the first step.
- **(g) The thrust law and the exits** at every site of inv. §1.4.
  - Files: `src/physics/vehicle.ts` (`:215-251`, `:620-667`, `:794`), `sim/ship-descent.ts` (`:303`, `:404`), `rigid/debris-runtime.ts` (inv. §1.4's lines), `rigid/mass.ts` (`:355`, `:371`, `:451`), `sim/return-guidance.ts` (`:202`, `:213`, `:239`), `sim/debris.ts` (`:429`, `:520`, `:771`), `dispersion.ts:144`, `src/design/budget.ts:218`, `test-stand.ts:193`, `static-fire.ts` (`:73`, `:118`), `eom.ts` (`:61-85`), `simulation.ts:1200-1206`, `ui/equations-model.ts:138-140`, `src/data/parts.ts:545`: Raptor 2's sea-level thrust becomes the law's 2,364,166 N from its FAA exit area (11.ก; pre-check B §1: refs 4j printed 2,364.2 kN, 34 N off; registry `:444`: "the sea-level thrust following from the law"), a catalogue value Build shows, and a row of Task 4's table.
  - Also (ruled during Task 1): `src/design/warnings.ts` (the warning `vacuumEngineInAir`) and its text in three languages (`src/i18n/`, wording **[owner signs]**), `engineIsp`'s `level` (`vehicle.ts`) and `StandRun.separatedAt` with their callers, as the ledger's commits make them for the ported tests.
  - F-1's and Vulcain 2.1's exit areas stay implied by their thrust pairs, and `NOZZLE_SOURCES` says why for each (no primary exit size was found: refs 4j), as 11.ก asks.
  - Predicted: none (the law was not flown). The validation rows it moves are recorded as disagreements ("9.").
- **(h) The Orbit tools' last old functions** (7.ก), with `sunTrack` where a tool asks for the Sun in bulk.
  - Files: the Orbit callers of §6, "Deletions", group (h).
  - Predicted: orbit 4h: six tests (Task 4's Orbit rows), +94 B, measured at `d61d9654`; PA-P has since changed the design tolerances (the `drag` kind) and the THEOS-2 record's lifetime status, so the re-check's counts are derived again here, not taken from orbit 4h. **Speed target, measured here:** the eight files orbit 4h re-ran at a 300 s timeout (orbit 4h, "Cost": `real-sky`, `earth-orientation`, `eclipse`, `recheck`, `d06-satellite-date`, `design-lessons`, `satellite-diagrams`, `astro-time`) within 1.5 times their time at the base commit (`npx vitest run` of the eight, wall time, the median of three runs, both commits on one machine), and no test past its 5 s timeout. If it is missed, the task stops and the orchestrating session puts the figures to the owner with the speed task's.
- **(i) The two PF-04 fixes,** each from its failing test (Task 1), by answer 22 (ก).
  - Files: `src/physics/sim/rendezvous.ts:250-282`, `src/physics/rendezvous/plan.ts:118-145`, the event texts in three languages.
  - Predicted: no recorded flight moves (not reached on PF-04's 36 flights, which are three geometries).
- **(j) The callers no group above reaches** (the sweep's §3, item 1): the display and UI callers of the sphere functions, `gmst`, `sunDirectionEci` and `geodeticHeight` (`main.ts:2484`, `:2568`, `:2591`, `:2751`; `render/orbit-view.ts:443`, `:498`, `render/datum.ts:35`, `render/debris.ts:54`, `render/launchpad.ts:251`, `render/recovery.ts:68`; `ui/map.ts:93`, `:140`, `:181`, `:199`; `ui/telemetry.ts:74`, `:812`; `ui/watch-logic.ts:457`), the replay's reference (`replay/reference.ts:85`), the lesson source `lessons/pack-sources/common.ts:85`, and Apollo's series fallback (`lunar/ephemeris.ts:18`).
  - By answer 24 (ก), `f96d39f` and `b18ce48c` (the drawn Earth and its sky on the WGS-84 ellipsoid; the Vostok-only display mapping retired) are redone here, and the render callers of `enuFrame` that lay ground (`main.ts:2591`, `:2751`, `render/debris.ts:54`, `render/launchpad.ts:251`, `render/recovery.ts:68`) take the ellipsoid's normal with them; `tests/vostok-render.test.ts` follows as `f96d39f` made it, by the reference author. Under ข, they keep `enuFrame` and `render/datum.ts`'s mapping is applied to every flight.
  - Predicted: no recorded flight moves (display and replay read the flight); a value of the lesson source or of Apollo's fallback that moves is a re-record row.
- **(k) The step schedule's six defects and the sub-step count** (27.ก, 28.ก; steps §2 and "Answer"; pre-check C). Not the first draft's (k), which is gone (§8, reader 2, point 4). It comes last, so that the groups before it keep the predictions measured for them on today's tree.
  - S: the point mass advances its clock before `consume` and the staging handlers, as the six-DOF does (`simulation.ts:1221`, `:1235`; `sim/staging.ts:111`, `:255`).
  - L: `suggestedDt` ends a point-mass step on each change known in advance (the events case's list), and the point mass splits its step at the propellant boundary, as the six-DOF does (`simulation.ts:751-759`, `:1048`). The new landings are for the point mass only (`!this.rigidRuntime`): the six-DOF keeps its 0.01 s control tick.
  - H: the hold-down release (`simulation.ts:884`, `s.t >= 0`) takes the step that lands on the pending `liftoff` action, whose end the clock reaches as −1.88e-14 s. The test is shared: the six-DOF's 0.01 s prelaunch clock reaches it as −1.69e-13 s and releases a tick late today, so its flights move by that tick (pre-check C §C, arithmetic).
  - F: the fairing's rule (`checkFairing`, `simulation.ts:1246`) is judged on the step's end state, in the terms (b) and (d) have given the step by then: the height `earth.height(t, r)` (which is `state.altitude` after (b)), ρ = `earth.density(t, r)` times the density factor (the table below 86 km, NRLMSISE-00 above, after (d)), q = ½ρ·airspeed², and the air speed from the function the step start uses (`|v − ω×r|` for the point mass, `rigidRuntime.airVelocity` with the wind for the six-DOF). In both models. The point mass's steps also end at the rule's crossings, no more than 1e-7 s past each (the scratch's secant landing; E5 checks 1e-6 s), point mass only, as L.
  - U (28.ก): the depletion sensor trips within flow × 1e-6 s of the tail-off reserve, the slack the split itself uses, so that a step landed on the boundary is not missed by rounding (Apollo 11's S-II today under L: one step late). Shared with the six-DOF's own split. It moves no fleet row.
  - V (28.ก): the strap-on throttle step (`throttleWithBoosters`, `vehicle.ts:611-613`, `:807`) applies from `t − ignitionTime >= 20 − 1e-9`, not `> 20`, so that a step starting at 20 s is clamped (Angara-A5 and Falcon Heavy apply it at T+17.6 s today, not 17.5 s). Shared: the six-DOF's step moves by a 0.01 s tick.
  - The sub-step count: `Simulation`'s options gain `pointMassSubsteps?: number` (default 1); the point-mass branch integrates each step with that many RK4 sub-steps under the step's held decisions (steps' switch C, about 8 lines). The six-DOF has its own sub-steps and is not changed.
  - `tests/fixtures/astro/evidence/wl-steps/apply_probe.py` shows one scratch way for each; the implementer writes the code against the checks, not by copying the scratch.
  - Files: `src/physics/simulation.ts`, `src/physics/vehicle.ts`, `src/physics/sim/staging.ts`.
  - Predicted: pre-check C's LSHFUV on today's tree (`wl-precheck/c/fleet-UV-tables.txt`), within steps §2's LSHF: the gate 21 with no row flipped; the insertion perigee by a median of 7e-4 km and at most 7.16 km; the insertion apogee by a median of 0.31 km and at most 387 km (`angaraa5/leo/25`: V takes it from 509 to 812 km over LSHF; Falcon Heavy 0.26 km; 2.9 km next under LSHF); the node by a median of 0.0016° and at most 0.012°; the end apogee by a median of 0.48 km and at most 20.2 km; steps +4.5 % (+0.4 % without Angara's longer flight). Debris outcomes, the placement and lesson flights and Apollo 11 were not measured: their moved files are found at (k)'s hand-off and ruled on there. It was measured on today's tree, not after (a) to (j), so the band is read loosely, as (e)'s is: a figure outside it is ruled on, not stopped at, while a verdict or debris outcome that changes still stops the task. H, F, U and V are shared, so six-DOF flights move too; the hash file measures it ("Then", item 3).

**Then:**

1. **Delete and widen.** The modules of §6, "Deletions", whose last importer has switched are deleted; those a test still needs wait for the owner's signature (Task 4). The change map is widened (S20:187-190): every `src/astro/base/**` file the flight imports selects what `physics-shared` selects; `ltan.ts`, `flight-earth.ts`, `flight-data.ts`, `src/orbit/solar-series.ts` and `src/orbit/eop-table.ts` (which every flight then reads) are named under `physics-shared`, not `astro-propagate`, whose list PA-T's test holds exact; `tests/astro-wl-*.test.ts` are selected by the `astro` rule.
2. **The speed [stop: speed]** (15.ก). Target: no more than ×3 against the base commit, on each of three measures (a call):
   - *Unit probes:* the 27 fleet rows' flying time (the probe's own `performance.now()` around `flyCase`), three rounds, the median of the rounds' sums, the base commit and the head on one machine, as flights 4d and air §4 timed them. The probe is committed as `tests/fixtures/astro/evidence/wl-time/flights.test.ts.txt` and run by copying it into `tests/` in each tree. The three placement flights, lessons B1, A1 and P1, Apollo 11 and three six-DOF flights (`falcon9/leo/50`, `ariane64/gto/50`, `vegac/sso/50`) are timed the same way and reported on their own, beside the figure.
   - *A browser worker:* `tests/fixtures/astro/evidence/wl-time/worker.mjs`, in the form of W-O's `time-c02.mjs`: a production build of each tree, the page started on it, each of the three placement flights and `pslvxl/sso/50` posted to `src/session/flight.worker.ts` with `start` and then `fastForward` to a flight time of 6,000 s (`protocol.ts:28`), the time from `start` to the reply, three runs, the median, the base commit and the head on one machine.
   - *The heavy and fleet suites:* the sum of the job durations of the head run against the base run. Before the head run is dispatched, each job's duration at the base is multiplied by the measured six-DOF ratio above: a heavy job that would reach 90 % of its 60-minute job timeout, or a fleet test that would reach 90 % of its own per-test timeout (3,600,000 ms, `vitest.sixdof-fleet.config.ts:11`; the fleet job's limit is 300 minutes), stops the task here, since no timeout may be lengthened. If the head run's sum misses ×3 when the first two measures met it, the figures go to the owner with the re-record table, and nothing is run again for speed before the owner's word.

   The means, in order:
   - first, changes that keep every answer bit for bit: allocations in NRLMSISE-00's code (bit for bit: W-O's pins and the three msis tests are the check) and in the flight's force closure; one turn per instant shared by field and air; nothing evaluated twice per stage;
   - each is measured, then kept.

   The speed work is one implementer round and one fix round. If either the unit probes or the browser stays above ×3 after it, Task 3 stops before the head run. The orchestrating session puts the numbers to the owner with the options that change an answer, each with its measured cost, for example the debris on degree 2 (×1.47 for the field, a median of 12 m at impact; air §2). Nothing that changes an answer is chosen by a seat.
3. **The six-DOF hash file, once, alone** (orchestrating session). The first measure of how far the six-DOF moves. If any flight breaks up at lift-off, it is diagnosed before anything is run again.
4. **The size [D-38],** after the speed work so that the figures are final. `npx vite build` and `npm run budget` on the base commit and the head, with a source-map build naming the chunk that holds each new module and the table. Measured before PA-P, without the nozzle code: `other chunks` and `precache code` +77 to +79 kB each, every flying worker +130 kB (air §4), of which the table's +75 kB is now in main's code (PA-P), so it is measured again against the base commit. The `precache` total is a ceiling in the table the owner signs too: `tests/bundle-budget.test.ts:118` holds `code + data` within it, and main's `budgets.json` sits at 11,312 + 1,394 = 12,706 kB, so a growth of `precache code` either raises `precache` or moves headroom from `precache data/` (about 275 kB unused at `c27b3754`), as #302 did; the owner chooses. The build's `index.html` start load (its module preloads and what they import) is listed chunk by chunk and must hold none of `flight-data.ts`, `src/data/solar-daily.json`, `public/data/space-weather.json` and `src/orbit/solar-series.ts`: a fourth reader measured that importing the data from `simulation.ts` puts about 282 kB into the start load with no warning at all. The Earth-orientation table is in the start load already, by design, since PA-P (`main.ts` → `ui/lifetime.ts` → `physics/lifetime-job.ts` → `orbit/eop-table.ts`; the chunk `eop-table-*.js`, 159.7 kB with EGM2008_20, a sixth reader's build), so 75 kB of the 282 are no longer W-L's to keep out. By 23.ข it also shows where the Orbit side's lazy history chunk (`solar-activity.ts:59`) went. The browser measure of item 2 includes the worker's module load, which builds `FLIGHT_DATA` once.

   **The refresh** (19.ข). The deploy refreshes the table and the forecast before it builds. The table's growth inside the code is covered since #302 ("R-21": 4 kB of the data side's headroom moved to the code side, the table growing about 23.5 B a day); W-L adds no second copy of it. Under 23.ข the forecast (`public/data/space-weather.json`, a rolling window of about 25 kB) enters the code too: before the stop, the orchestrating session builds the head with a later forecast in place of the committed one (fetched with `npm run snapshots` where the machine's network reaches the source) and measures how much the code chunks move; the D-38 table then carries that headroom beside R-21. The same build runs the Pages journey `tests/browser/journeys/recheck.mjs` (by the `run.mjs <journey>` form of `HANDOVER-K2.md` §13), whose counts (`:126`, three "match", two "borderline", one "differs") are asserted on the refreshed build: if they move with the data, the task stops and the orchestrating session rules on how Pages judges them.

   The pull request stops here, and the head run waits for the owner's signature. The orchestrating session puts the chunk-by-chunk table to the owner, with S20:170's 40 kB target and the refresh headroom beside it. A raise is made only on the owner's word, with the reason in `budgets.json`'s `_notes.set`; a seat never edits `budgets.json`.

### Task 4: the re-baseline (orchestrating session, then the owner)

Appendix A in order:

1. The pre-registration, already committed (Task 1).
2. **The head run** (global constraints, "Runs", item 2), red by design. It is the held-out run, made once; a held-out miss is a finding, and nothing is refitted after it is seen.
3. Before and after in both flight models; the cross-engine tolerance (1.4e-12 s, 1.4e-11 m/s; Appendix A, item 3) is not relaxed.
4. Misses pinned by name; known misses of the launchers outside the four families, by S20 §6.
5. **The re-record table, [owner signs]**, in the form of [W-O-rerecord.md](../reports/W-O-rerecord.md): test, case, old value, new value, reason, what is done on signature. Its rows, by side:
   - **Flight:**
     - the 27 point-mass hashes, the 21 six-DOF hashes and the six flexible goldens;
     - `tests/eo-phy-6/ref/apollo11.json`;
     - `flights.json`;
     - the re-check's flight records;
     - the five lesson packs and their pinned lessons (B1, A1, P1 as measured);
     - the four validation lists and the rows of `docs/VALIDATION.md`;
     - `tests/integrator-convergence.test.ts`'s step-halving case ("the point-mass step schedule: halving the step");
     - the parked report's other goldens (inv. §4.9);
     - the PF-04 pins;
     - the historical checks, by name (9.ก);
     - the 16 assertions retired ("11 ก");
     - from the sweep (W-L-deletions §3, item 2): `rigid-runtime.test.ts:183` (the six-DOF's gravity against `gravityJ2` with `toEqual`, which also tells −0 from 0), `rigid-event-boundary.test.ts:39` and `recovery-return.test.ts:100` (the pad and the landing target on the sphere), `debris-impact-longitude.test.ts:108-109`, `:142-143` (impact latitudes on the sphere), `equations.test.ts:101` (through the panel), and `rigid-orbit-prediction.test.ts`, rewritten in (c)'s check commit on the field versions (`propagateJ2Coast` and its siblings do not survive (c)): its analytic-J2 comparisons retired, its pinned apsides re-recorded;
     - the instruments' moved values (Task 1): `panel-verdict`'s '31.7' and '30.8', and each other value `d7a6fea6` and `126efba9` move.
   - **Orbit, from 7.ก:**
     - `earth-orientation.test.ts:46`;
     - `real-sky.test.ts:33`;
     - `eclipse.test.ts:140`;
     - `eclipse.test.ts:296`, whose rate is unwrapped in the rewrite;
     - `recheck.test.ts:259` and `:279` with the two `class-power` records;
     - the 0.45° case (`eclipse.test.ts:209-223`), retired or rewritten.
   - **Orbit, from 3.ข:** the list of Task 3 (f), among them `d06-satellite-launch.test.ts:40`, `:314`, `orbit-playground.test.ts:72-80`, whose equation-of-time gap closes, and `orbit-playground.test.ts:88`, whose sun-synchronous node keeps its mean local time within 1 minute and drifts +7.4, −8.7 and −14.7 minutes at 30, 90 and 180 days against the true Sun (the sweep's probe).
   - **Deletions:** each test of §6, "Deletions", retired with its module, with the check that holds its replacement.
   - **Wording [owner signs]:** the PF-04 events, the re-check's data note, any LTAN text of (f), and the texts the ledger's commits change (§3).
   - **The close-out's re-set values, made after the head run** (they read the held-out set and the head's flights, so they come after its one reading): lesson 1.4, Electron's fairing callout (`tests/validation/timelines.test.ts`) and the AVUM+ note (`tests/fleet-defaults.test.ts:1024-1028`) ("5.ก").
   - **Catalogue:** Raptor 2's sea-level thrust (Task 3 (g)).
6. **Two reviewers** read the table against the run's output (S20 §8).
7. **The speed figures of the head run** go to the owner with it (the size table was signed before the head run).
8. **On signature, the re-record commit** (the reference author's seat, from the signed table only): the heavy and fleet values copied from the head run's output, and the default suite's (the 27 hashes, `flights.json`, the packs, `apollo11.json` by its recording mode at `tests/eo-phy-6/apollo11.test.ts:131`, the re-check fixtures) from that suite run on the head commit; the retired tests removed; the modules held for tests deleted (§6, "Deletions"). The reviewers check it against the table.
9. **The close-out's documents:** a VALIDATION §10 note; validation rows as disagreements and PSLV-XL's counterfactual ("9."); S2's bound kept at 1,500 m (12.ก); `docs/PHYSICS.md` says what the step-halving case of `tests/integrator-convergence.test.ts` and the sub-step case of `tests/astro-wl-steps.test.ts` measure (the decision cadence and the integrator; steps), and VALIDATION R-23's step-schedule item names Task 3 (k) and the package after W-L (27.ก); `docs/PHYSICS.md` and `docs/VALIDATION.md` in the same pull request.
10. **The confirming run** (global constraints, "Runs", item 3), green. After it no file in the D-64 hash changes (`node scripts/verification/d64-hash.mjs`).
11. An independent re-run of the headline numbers ("confirmed N of M").

Nothing merges before the owner signs and the confirming run is green.

### Deletions: every importer, and what is done to it

The sweep is [W-L-deletions](../reports/W-L-deletions.md) (2026-12-01, at `26563031`): every importer of what §5 deletes, in `src/`, `tests/`, `scripts/` and `public/`, with its kind, whether a test's value moves, and the base's replacement for each item. 57 source files and 43 test files import a deleted item (the first reader's "about 27" was a lower count); nothing re-exports one, and there are no path aliases. The rows are its tables; what is done is ruled here.

**What is deleted, settled** (the sweep's §4 ambiguities):
- `src/physics/gravity.ts`, whole, after (c).
- `src/physics/geodesy.ts`, whole, after (b); `orbit/applications.ts`'s `WGS84` and `geodeticToEcef`, after (h).
- Of `orbital.ts`: `groundPositionEci` and `eciToLatLon`, after (b) and (j); `gmst`, after (a), (h) and (j); `sunDirectionEci` and `sunRightAscension`, after (f), (h) and (j). **`enuFrame` stays**, as the radial frame it is: abort guidance (`sim/abort.ts:170`, `:211`, `:251`), return guidance (`sim/return-guidance.ts:292`, `:320`), the readout frames (`reference-frames.ts:113`, `:127`) and the Moon's frame (`main.ts:2775`) are not on 2.ก's list and keep it; the callers on the list move to `earth.vertical` in (e). `groundVelocityEci` stays, its rate the flight's (a).
- The `e >= 1` branch of `propagateKepler` (`orbital.ts:192-205`), replaced by `keplerUniversal` in (c). **`propagateKepler` stays** for the Launch map's forecast, its elliptic pin and `tests/astro-kepler.test.ts`.
- Of `orbit/earth-orientation.ts`: `eopAt`, `earthAngle` and `temeToItrf`, after (h); `Eop` becomes the base's type. **The page's table holder (`setEarthOrientation`, `earthOrientation`) stays for the Sky panel only**, which keeps its own loading (PA-P; VALIDATION R-21 names the Sky panel reading the imported table as its improvement). The Orbit tools that group (h) switches (`passes.ts`, `overflights.ts`, `real-sky.ts`) take `eop-table.ts`'s `tableEop`, so that they give the same answer on every page and in every worker, as the owner asked on 2026-12-02.
- `src/physics/ephemeris-series.ts`, whole, after (h) (`orbit/power.ts`'s `solarFlux`) and (j) (Apollo's fallback, `lunar/ephemeris.ts:18`, onto the base's `sunState` and `moonState`).
- Of `orbit/kepler.ts`: `meanSunRightAscension`, after (f). **`nodeLocalTime` and `raanForLocalTime` keep their names and signatures** and become calls of `ltanOfRaan` and `raanForLtan` with the date `{ a: jd, b: 0 }` and `eop-table.ts`'s `tableEop` (the interface: LTAN takes the table everywhere), so their six callers keep their imports. `SUN_RATE` is the sun-synchronous rate, not the mean Sun's, and stays.
- `raanFromLtan` of `mission.ts`, after (f): `resolveTarget` (`:448`, `:460`) calls `raanForLtan` with the launch date and `eop-table.ts`'s `tableEop`.
- Of `rigid/orbit-prediction.ts`: `propagateJ2Coast`, `nextJ2Apsis` and the `shootJ2*` functions are replaced by their field versions taking `earth` and the date (`propagateCoast`, and the same for the others), after (c); `rendezvous/targeting.ts`'s `coastJ2` likewise.

**What is done to each importer:**
- *Source files* switch in the group the sweep's tables name. The callers no group named are added: (h) takes the Orbit callers of `geodeticToEcef` (`orbit/applications.ts:74`, `coverage.ts:160`, `overflights.ts:60`, `passes.ts:237`; bit for bit, refs 4f); (c) takes the equations panel's check of the step's gravity (`ui/equations-model.ts:155`), which checks against `earth.gravity`; (j) takes the rest (the sweep's §3, item 1).
- *The base's own reference tests* (`tests/astro-gravity.test.ts:13`, `astro-geodesy.test.ts:9`, `astro-frames.test.ts:18`, `astro-time.test.ts:12`) and every other test that uses a deleted function only as a comparison or helper (the sweep's "frozen" rows): in Task 1 the reference author copies the function unchanged under `tests/fixtures/astro/wl/legacy/` (precedent `tests/fixtures/astro/legacy-zonal.ts`) and changes only the import line. The assertion is unchanged, and the test passes before and after.
- *Mirrors that a frozen copy cannot keep* (`tests/rendezvous-fuel.test.ts`, `tests/navigation.test.ts`, `tests/vostok-descent.test.ts:73`, `tests/debris-impact-longitude.test.ts`'s `lonAt`): the helper copies the app's own model, so the reference author points it at the interface's function (`earth.gravity`, `earth.height`, `earth.angle`), with its bound unchanged, in the check commit of the group that switches the app ((c), (b) or (a)), so that it is never red.
- *Tests of a deleted function itself* (the sweep's "retire" rows: `physics-core.test.ts:127`, `:157`, `applications.test.ts:221`, `vostok-descent.test.ts:63-70`, `earth-orientation.test.ts:47-64` (`:46` is a row of Task 4's Orbit side; the base's `eopAt` is held by `tests/astro-time.test.ts`), `propagator.test.ts:24-33`, `orbit-playground.test.ts:65-68`, `eclipse.test.ts:209-223`, `rigid-orbit-prediction.test.ts`'s J2-coast cases, and `scripts/audit-stage1/satellite.test.ts`): each is a row "retired" in Task 4's table, naming the check that holds its replacement. Until the signature the old module stays, imported by these tests alone; the re-record commit deletes both. Three the sweep ruled otherwise, and the plan follows it: `physics-core.test.ts:114` is frozen, being the one integration check of `nodalPrecessionRate`, which stays; `earth-orientation.test.ts:33-45` holds Vallado's outside reference and is re-pointed at `framesAt` by the reference author in Task 1, its bound unchanged (pre-check A §2: 0.078 m against < 1 m, the published example's own residual, ERFA alone 0.085 m; 261.68 m within 200 to 300 m); `lunar-ephemeris.test.ts:51-58` and `:128-131` check Apollo's fallback, which survives on the base in (j), and are re-pointed with it, a moved value being a row.
- *Tests whose pinned value moves* (the sweep's "re-record" rows): rows of Task 4's table.

The deletions of "Then", item 1 are those whose importers are all switched, frozen or mirrors by then; the rest wait for the re-record commit (Task 4, item 8).

### Calls made by the author, open to correction

- **The site table** above: every truth site takes the field and, where the table says drag, NRLMSISE-00 above 86 km (which adds drag to three coasts that fly none today, by 8.ข's "in orbit"); Apollo's entry aim and its coast take the field without drag; the planner's forecasts, the gates' measure and the rendezvous coasts take the field without drag, as their J2 forecasts have none today; the Launch map's forecast stays two-body (display); `issRaanAt`'s J2 node rate stays (a planning formula).
- **NRLMSISE-00 gives the density only.** Mach and the drag coefficient above 86 km keep the table's temperature (186.87 K to 91 km, then 8 K a km more, to 1,000 K; PA-T's step at 86 km is left, "Left for later"). The flight's 1,000 km top of drag stays. The Monte Carlo density factor multiplies it as it multiplies the table.
- **The Earth's rate stays `OMEGA_EARTH`** for every `ω×r` and every resting body; only the angle becomes one function (Task 3, "The Earth's rate").
- **The vehicle's predictors take the field and keep their own drag** (return guidance's on the table); 18.ข names the field only.
- **Radial frames that are not on 2.ก's list stay radial:** the vertical speed, the attitude in orbit, abort and return guidance, the readout frames, the Moon's frame (`enuFrame` stays).
- **NRLMSISE-00 moves into the base** (Task 2, item 3), the old paths kept as re-exports.
- **Altitudes are ellipsoidal heights.** The catalogue's site altitudes are taken as heights above the ellipsoid; the geoid's undulation (tens of metres) is below everything else measured (refs 4a).
- **Flights after the table's last day** (2027-10-02 in the committed file) hold its last values, as `eopAt` does; the record's `eopLastDay` shows it.
- **"×3 overall" is met on each of the three measures** of Task 3, not on their average. The heavy and fleet figure exists only after the head run, so the first two, with the projection of the jobs, decide whether that run is spent.
- **The page flies its probes and plans at `TABLE_DATA`:** the one table, and ECSS moderate activity in place of the day's indices, which only a flying worker holds (answer 23).
- **The height rule** of Task 3 (b): a point's height on the ellipsoid, an orbit's shape on the radius less `R_EARTH`.
- **Apollo's frame stays as it is:** `lunar/ephemeris.ts:5-9` turns the DE441 week to the mean equator and equinox of date, while the flight's frame is TEME; the difference is today's and the DE441 table must not move (§1.3). The review focus records it as known, not as a seam to fix.
- **Task 3 (k) comes last,** after (j), so that the groups before it keep the predictions measured for them. Its new landings (L, F's) are for the point mass only; H, F's judging, U and V are shared. The sub-step case's bounds (5 cm at k = 1, 2 mm at k = 8, at least 1e-6 m at T+500 s) are set over 30 alignments of the step grid with and without a stand-in of (d)'s density step (pre-check C §B), since the head's alignment is not known; a miss is a finding, not a bound to move: the orchestrating session rules on it at (k)'s hand-off, as on any failing file outside the expected-to-move list, by measuring why before anything else runs.
- **The held-out set** (§7) is proposed by the author.

## 7. Questions and answers

**Answered on 2026-12-01** (DECISIONS, "Decided 2026-12-01"):

| # | Answer | What it changes |
|---|---|---|
| 1 | ก: port from a ledger | §3; Task 0, item 3 |
| 2 | ก: the registry's list on the geodetic vertical; PEG and IGM radial; the pitch readout on the same vertical | Task 3 (e) |
| 3 | **ข: the true Sun everywhere** | the designer's and Orbit tools' LTAN move to the true Sun; Task 3 (f); Orbit rows in Task 4; S20:166 superseded |
| 4 | **ค: the full field everywhere in the flight, debris included** | Task 2, item 2 (fast routine); Task 3 (c); the speed task |
| 5 | **ข: the flight uses the Earth-orientation table** | Task 3 (a); the size |
| 6 | ก: the field's constants inside the field; `constants.ts` unchanged | W-O's reference must not move (§1.3); Task 2, item 1's allowlist |
| 7 | ก: the Orbit tools' last old functions in W-L | Task 3 (h); `sunTrack` (Task 2, item 4) |
| 8 | **ข: NRLMSISE-00 above 86 km, in orbit and for debris** | Task 2, item 3; Task 3 (d); S20 §10 superseded |
| 9 | ก: historical checks on WGS-84, misses pinned | Task 4 |
| 10 | ก: D-64 hashes the reached-file list, by its own pull request now | Task 0, item 1 (#295) |
| 11 | ก: Raptor 2's FAA exit area; F-1 and Vulcain 2.1 kept with the reason | Task 2, item 6 |
| 12 | ก: S2's bound 1,500 m | Task 4, item 9 |
| 13, 14 | the Pages fixes | done outside the track (#294 merged) |
| 15 | **ก: a speed task, ×3 against today, measured in a browser worker and in the heavy and fleet suites; if missed, back to the owner** | Task 3, "Then", item 2 |
| 16 | **ข: the flight's code imports the table, about +79 kB** | Task 2, item 5; the size table; S20:170 superseded |
| 17 | ก: both flight models take the full field and NRLMSISE-00 | the site table; the six-DOF's cost under ×3 |
| 18 | **ข: guidance, the navigation filter and the gates' orbit measure take the full field too** | the site table; their cost under ×3 |
| 19 | **ข: the flight uses the refreshed data; tests the committed snapshots; a result records its data** | Task 2, item 5; the interface's `DataRecord`; the re-check's note |
| 20 | ก: before the table's first day, UT1 = UTC and no pole | the interface's `eop` |

**Answered on 2026-12-02, in the audit follow-up's session** (DECISIONS, "Decided 2026-12-02"): the fixes that touch the propagator merge before W-L is released ("ก."); every caller of the Orbit propagator uses the Earth-orientation table, at every level, imported in code as 16.ข and 19.ข decided for the flight ("ใช่ตารางหมดทุกที่เลยครับ … ได้คำตอบเหมือนกันหมดทุกที่"). This plan reads the second as one table module for the whole app, `src/orbit/eop-table.ts`, which the flight takes too, and LTAN on it everywhere (§6, the interface).

**Asked on 2026-12-01 and 2026-12-02, from the readers' points and the audit; answered on 2026-12-04, "21.ก 22.ก 23.ข 24.ก 25.ก 26.ก"** (DECISIONS, "Decided 2026-12-04"):

| # | Question | Options | Recommended and answered |
|---|---|---|---|
| 21 | How many heavy and fleet runs W-L dispatches (asked again on 2026-12-02: the fleet's scheduled run of 2026-12-01 never ran, and PA-P moves main's hash anyway) | ก. the base is PA-P's own green heavy and fleet run, which stands for main right after PA-P merges while no hashed file changes before W-L's branch starts from it; W-L dispatches two, the head and the confirming run / ข. W-L dispatches all three (base, head, confirming) | ก; answered ก |
| 22 | What the flight does when a PF-04 solver finds no solution | ก. a warning naming it, no burn on the guess, the spacecraft stays in its orbit and the rendezvous is reported not done; the planner the same / ข. a re-plan at the next opportunity / ค. an abort | ก; answered ก |
| 23 | How the flight receives the day's solar indices (19.ข); asked again later on 2026-12-01 after the second reader found the flights no page starts (the re-check's worker, Monte Carlo, autotune, the assessment, 199 test sites) | ก. each starter that has the history passes the flight its window, others fly ECSS moderate / ข. the flight's code imports the history and the forecast, about 225 to 240 kB more per flying worker, and every flight flies the same day's indices | ข (it was ก before the second reader); answered ข |
| 24 | Whether W-L takes `f96d39f` and `b18ce48c`: the drawn Earth, clouds, sky and ground on the WGS-84 ellipsoid (a change of look) | ก. take them: the scene draws the Earth the flight flies, and the Vostok-only display mapping goes / ข. keep the drawn sphere and apply the display mapping to every flight | ก; answered ก |
| 25 | The geodetic guidance's new constant: the across-plane lean faded out over the first Θ_f of pitch-over (guide-NOTES) | ก. Θ_f = 1°, as guide-NOTES proposes, named in the report; the head run shows whether it matters / ข. no fade: the lean taken out at the first pitched point, today's form, no new constant | ก; answered ก |
| 26 | The point-mass step schedule converges at about first order, not fourth (PF-15: halving the step again divides the difference by 1.4 to 2.4; the audit of 2026-12-02 gives 1.27 km at 500 s, `tests/integrator-convergence.test.ts`, the step-schedule case), and this plan only re-records that case | ก. before dispatch, the orchestrating session finds the cause with reference tools and today's code (where the schedule loses order: a step that straddles a staging, a throttle change or a guidance switch, or the schedule itself); if the fix is local (steps that land on the events), W-L makes it in Task 3 with its own check, since every flight moves once anyway; if not, it becomes its own package after W-L / ข. leave the schedule as it is and say so in `docs/PHYSICS.md` | ก; answered ก. Measured in [W-L-measure-steps](../reports/W-L-measure-steps.md) (PR #303): the order is the flight's decision cadence, which no local fix removes; four local defects were found on the way; question 27 |

**Asked on 2026-12-05, from the measurement of 26.ก; answered the same day, "ก"** (DECISIONS, "Decided 2026-12-05"):

| # | Question | Options | Recommended and answered |
|---|---|---|---|
| 27 | What W-L takes from the step measurement: four local defects (S, L, H, F; together on today's tree the gate 21 kept, the insertion apogee by a median of 0.31 km, steps +0.4 %) and a sub-step count that lets a test bound the integrator's error apart from the decision cadence; the flight's full convergence needs model decisions | ก. W-L takes the four defects in its re-baseline, each from a failing test, and the sub-step count (default 1) with a convergence case on the integrator's error; full convergence becomes a package of its own after W-L / ข. W-L takes the sub-step count only; the four defects go to the later package (every flight then moves twice) / ค. W-L takes nothing; both go to the later package, and `docs/PHYSICS.md` says why the schedule is first order | ก; answered ก: Task 3 (k), Task 1's two cases, "Left for later" |

**Asked on 2026-12-06, from pre-check C; answered the same day, "ก"** (DECISIONS, "Decided 2026-12-06"):

| # | Question | Options | Recommended and answered |
|---|---|---|---|
| 28 | Whether (k) takes two more defects of H's kind (a boundary test that misses a landed step), found by pre-check C: U, the depletion sensor missing a landed boundary by rounding (Apollo 11's S-II under L; no fleet row moves), and V, the strap-on throttle step applied a step late (`> 20` read at a step starting at 20 s; Angara-A5 and Falcon Heavy at T+17.6 s, not 17.5 s; no gate verdict flips, `angaraa5/leo/25`'s insertion apogee 509 → 812 km, Falcon Heavy 0.26 km) | ก. both, each from a failing test, since every flight moves once anyway / ข. U only (L's split needs it); V to the package after W-L, and the events case leaves the throttle step's application unchecked / ค. neither; the events case leaves out Apollo 11 and the throttle step | ก; answered ก: Task 3 (k), U and V; the events case's E1b and E2 |

**Still to come, and when:**

- **The measurement of 26.ก: done** ([W-L-measure-steps](../reports/W-L-measure-steps.md), PR #303), and its place given by 27.ก (Task 3 (k)).
- **With the request to dispatch** (after §8's readers): the author's calls above, and **the held-out set**. Proposed: the validation timelines and Falcon 9 webcast rows (`tests/validation/*`, `tests/heavy/validation-*`), against which nothing in W-L is adjusted. Their files are left out of hand-off runs until Task 3 (b) freezes the one adjustment (Angara-A5's kick, made against the fleet's acceptance rows); after that they are run and never fitted to. The head run is their one held-out reading; Task 4's re-record of their lists records the misses as findings, and PSLV-XL's counterfactual is a documented row, not a fit.
- **At the end of Task 3: the size table [D-38],** with the build's chunk-by-chunk figures.
- **At the end of Task 3, only if the ×3 target is missed: the speed [stop: speed],** with the options that change an answer and their measured costs.
- **During Task 3 (f), (g) and (i), and with Task 4's table: the wordings** [owner signs], among them (g)'s new design warning `vacuumEngineInAir` in three languages.
- **After the head run: the re-record table [owner signs],** with the size and speed figures.

## 8. What a reader with no context could not act on, and what was done

Before the dispatch request, readers with no part in the track try §6 as the reference author and as each implementer, against main after Task 0 (`HANDOVER-S20.md` §5, rule 6), until the points found are narrow, as W-O's seven readers did.

**Reader 1 (2026-12-01, on `64802c97`):** 13 points that block action and 26 lesser ones; every path, line, commit and report section the plan cited was opened, and all but those below said what the plan says. What was done:

1. *No interface for the flight-side checks* (the turn, angle, density, indices; pads, vertical, contact, coast; one LTAN with two signatures; the nozzle law; PF-04; `sunOfDate`'s return; the cheap route's name; the date split). Task 1 now gives the interface: `src/physics/flight-earth.ts`, `propagateCoast` and `physicalApsides`, `src/astro/base/ltan.ts`, the nozzle module, the guidance's `up`, `contactClearance`, the data record and the PF-04 events, with frames, units and the one date split.
2. *References that need the new code's output.* The vertical and the contact's geometry now use fixed inputs stored in the fixture; the contact's hold-down is a behaviour case; open loop and point mass against six-DOF moved to Task 3 as cross-checks, measured and ruled on, not pre-registered bounds.
3. *Moving NRLMSISE-00 against "tests unchanged".* The old paths stay as one-line re-exports; the three tests import as today.
4. *The deletions break about 27 test files, and no task owns them.* The sweep ([W-L-deletions](../reports/W-L-deletions.md)) found 43 test files and 57 source files. §6, "Deletions" settles what is deleted (`enuFrame`, `propagateKepler`, the table holder, `nodeLocalTime`, `raanForLocalTime` and `SUN_RATE` stay) and what is done to each importer: frozen copies in Task 1 for comparisons, the base's four reference tests among them; four mirrors pointed at the interface and red until their group; retired tests and moved values as rows of Task 4's table, with the modules they need deleted in the re-record commit after the signature. Group (j) takes the callers no group reached; (h) and (c) take three more. Nine moved values the plan had not listed are now rows of Task 4's table.
5. *The stop rule had nothing to compare against.* Each group now has its prediction or "none", a band, an acceptance target for (c), and the stops that are automatic.
6. *The runs.* The sequence is given (base, head red by design, confirming), and question 21 asks the owner how many are dispatched. The close-out's code moved before the head run (Task 3 (k)), so only the re-record changes the hash after it.
7. *The constants had no scope.* Task 2, item 1 now gives M-PHYSICS-015's identical-value list with today's paths, the guard's file and rule, and the allowlist; the constants with two values and the Sun's and Moon's GM ("2.ก" of 2026-11-29) are out of scope.
8. *The frozen indices were undefined.* 19.ข replaced the frozen copies; question 23 asks how the indices reach the worker; the interface's `EarthData` carries them.
9. *The speed stop could not be decided.* "Either measure above ×3" stops; each measure's aggregation, probe file and end point are given; the six-DOF is timed and the jobs projected against their timeouts before the head run; the speed work is one round and one fix round.
10. *Two Task 2 items could not be checked in Task 2.* The cheap Sun's speed is measured in Task 3 (h); the data's size in Task 3's D-38 step.
11. *The PF-04 fixes had no behaviour.* Question 22; the interface names the events; their wording is **[owner signs]**.
12. *Which model each site takes.* The site table.
13. *The briefs lacked files, review focus, deliberate breaks and the reviewer's place.* Each group names its files; Task 1 gives the breaks and the focus; the reviewer comes after Tasks 1, 2 and 3.

The lesser points: L22 against §1.4 and the S20 amendment (§1.4 now lists six supersessions; amendment 20 is made in this pull request); the answers that "still hold" (§1.1 names the three that later answers replaced); "two stops for certain" and the table's 75 kB (the summary); `153832f` (dropped, §3); the instruments (Task 3 (k)); "every case fails at first" (the "Today" column; the LTAN case against Skyfield added; `coasts past e = 1` now tests `propagateKepler`'s branch); SciPy (the reference author adds it); the fast field's fixture (code, its sampler and the (n, m) pairs named); "today's `eopAt`" (named, with the file); the vertical's reference, PEG and IGM, and the three ascents (named); `sunOfDate` in TEME, and why `eop` is an argument; the coast's drag, state and date (named); the table's script (none now: the flight imports the file), flights after its end, ellipsoidal heights and the four named pads (calls and the pads case); the kick (`ba4572d`'s value, or a stop); (e)'s sources (named); the LTAN function's place and route (`ltan.ts`, exact); the size step after the speed work and the `precache` total; NRLMSISE-00's speed work kept bit for bit; who runs the six-DOF hash file (the orchestrating session); the held-out set (§7); tests red by design and the hand-off ruling (global constraints); the 27 B measured before #293 (Task 0, item 2); Orbit figures that read the LTAN (re-record rows, §1.3); the ledger's pull request and which Task 0 items wait; the calls not listed (now listed); the change map for `tests/astro-wl-*`, S20 §8's 400 lines and the cross-engine tolerance (global constraints; Task 4, item 3).

**Reader 2 (2026-12-01, on `3df60f32`):** 12 points that block action and 21 lesser ones. It found the premise of its brief wrong: the plan branch's `src/` was main's `d61d9654`, not `d2c015aa` (three files differ: `src/lazy-chunk.ts`, `src/orbit/solar-activity.ts`, `src/ui/lessons/lesson-mode.ts`); main is now merged into the branch, and the sweep's header says so. What was done:

1. *`FLIGHT_DATA` and the flights no page starts.* The interface now says how a `Simulation` gets its data (`opts.data`, default `FLIGHT_DATA`) and its `earth`, defines `FLIGHT_DATA` field by field, and which `measuredActivity` field feeds the record; question 23 was asked again, now recommending ข, since under ก every starter (the re-check's worker, Monte Carlo, autotune, the assessment, 199 test sites) needs its own route.
2. *Interface gaps.* `rigidContactMetrics` keeps its geometry arguments and gains `earth` and `t`; `sim.earth`; the field versions of every coast, apsis and shooting function with their callers; `pointMassAcceleration`'s new first argument; the record's field (`LessonRecord.data`), the re-check's `dataDiffers` and its note; `resolveTarget`'s `data`.
3. *Test edits no seat could make.* The reference author now owns the ledger's tests (`nozzle-law`, `design-warnings`, `wgs84-sites`, `83df8bd6`, the decided law's statements), the fleet gate on the physical apsides in both models, the instruments of `…-wip-rb-instr` (with `instr-NOTES.md`), and the probes; moved values go through Task 4's table.
4. *Group (k) edited the held-out set before the held-out run.* (k) is gone: the instruments are Task 1's, and lesson 1.4, Electron's fairing callout and the AVUM+ note are re-set after the head run (Task 4).
5. *Ledger commits no group owned.* Each now has a place (§3); `f96d39f` and `b18ce48c` change the look and are question 24; the texts the commits change are on the wording list.
6. *"The flight's rate".* The angle becomes one function at every site, now listed; every rate stays `OMEGA_EARTH`, a call, with the sites listed.
7. *The literal guard failed on today's code.* Its set is now nine named values with an allowlist by file and count; units and epochs are out; the `TWO_PI` copies are named; S09's "not merged" list is carried.
8. *The precache arithmetic.* Corrected: `precache` must rise to at least 12,701 kB, and is in the table the owner signs.
9. *Rules 2 and 3.* A non-finite-input case for every new module; cases for the gates' measure, `earth.sun`, Raptor 2's exit area and source.
10. *Breaks their case could not see.* The held turn moved to a new force-closure case; the indices' break is made in `FLIGHT_DATA`; the field's break names a low-degree coefficient.
11. *Θ_f.* Question 25; Task 1's vertical case gains guide-NOTES's own test of the kick and the programme.
12. *Rows missing from the site table.* Added: the six-DOF's held coast, the return predictor's own drag, the density factor, Apollo's entry aerodynamics, the air of escape, crew descent and module entry; `CoastOptions.drag.cd` may be undefined, as `stepOrbit` flies.

The lesser points: the WGS-84 copy's line and the base's lack of an object (Task 2, item 1); three retirements ruled as the sweep did (frozen, re-pointed, re-pointed with (j)); `activity.test.ts`'s two deleted imports (frozen); `propagateCoast`'s steps as today's; drag added in (d), not (c); the band's units and who runs the probes; the fleet's per-test timeout and a missed heavy figure; (h)'s files and stop; `sunTrack`'s slopes; the LTAN bound in right ascension; Raptor 2's catalogue thrust and `engineExitArea`'s name; where the default suite's values come from; the confirming run against main; `pd-r41-s1`'s "not reviewed" (Task 0, item 2); THEOS-2's derived node (§1.3); the guard's file name; old records without `data`; the recorders; `enuFrame`'s render callers (question 24); S20 amendment 20 (it now names `pd-r41-s1`'s row correctly and its introduction counts it); the air case's dates and `eopFn`; the named pads' altitude.

**Reader 3 (2026-12-01, on `bd3734d5`):** 12 points that block action and 20 lesser ones. Its premise held for `src/` (main merged in); `tests/` differs from main only in the evidence folders no suite runs, and the D-64 hash is main's. What was done:

1. *From Task 1 on, typecheck and build would fail, and the fleet harness throw.* The checks are written on a side branch, one check commit per step, each cherry-picked with the code it serves (global constraints); a table names the commit each case and each test edit travels in. Typecheck and build stay green; only moved values are red by design.
2. *Changed signatures with test callers no seat owned, and models with no route to `earth`.* The interface now gives every model that evaluates the field or the air its route to `earth` and the absolute time (the debris's sub-integrations add their start time), `planMission`'s data and `plan.gmst0`, the targeting functions' new arguments (PF-04's wrapper keys by name), the cislunar functions and `sim/tli-target.ts`, and `padPlaneLatitude`; each named test caller is in a check commit, and an implementer who finds another stops the step.
3. *The non-finite case contradicted the interface.* It now names each function's result and the exceptions (`utc`'s `a`, `eop`, the moved `air.ts`, `propagateCoast`'s `RangeError`, which the interface now says).
4. *"Coasts past e = 1" could not pass.* It now takes the states `propagateKepler`'s own routing test sends to the branch; the 18 parabolic cases it routes elliptic are left out.
5. *The literal guard.* At most the allowlist's count per file, matched by value, the allowlist built from the base commit.
6. *Density `DEG` → `RAD`.* Dropped, with the reason (the architecture rule and the byte-for-byte move).
7. *The vertical's case (iii).* guide-NOTES's own test with its quantities and bounds set at what double resolves; `plumb?` optional, guide-NOTES's name.
8. *The ported tests called functions the interface lacked.* What each keeps, rewrites and drops is said; `padPlaneLatitude` is in the interface and group (b).
9. *The expected-to-move list.* Pre-registered by file from the parked branch's measured lists and the plan's tables; a failing file outside it stops the group until the orchestrating session finds its cause and records it; timeouts before the speed work go on a "slow" list the speed work must clear.
10. *Which group turns each test green.* With the check commits, the table of Task 1 names the commit for every case and edit, and nothing else is red but moved values and the budget.
11. *The refresh against the budget and the Pages journeys.* Task 3's D-38 step measures the code chunks' growth with a later snapshot, carries that headroom into the table, changes `bundle-budget.mjs`'s split to allow it, and runs `recheck.mjs` on the refreshed build. LTAN takes zero Earth orientation, so the page never loads the table for it (`resolveTarget` runs on the page); the source-map build checks no start chunk holds the flight's data.
12. *Group (b)'s heights.* A rule (a point's height on the ellipsoid, an orbit's shape on the radius), the reader's named sites classified, and the implementer's full list ruled on before any code.

The lesser points: #295 merged (header, constraints, Task 0); the base run dispatched if the scheduled ones have not run green on the base hash when the owner gives the word; the apollo11 path; the counts and lines of the Simulation sites and `pointMassAcceleration`'s callers; eleven more angle sites; the record's writer, the check row (`RecordCheck`) and no "held" field; (b)'s prediction with the kick, (c)'s beyond degree 2, (e)'s looser band; drag on four coasts that fly none today, and the held coast's area and drag coefficient; the D-38 signature before the head run; the open-loop histories from the head; the seats of the re-pointed tests; the ported tests' names; the contact as a behaviour bounded by geometry; amendment 20 under 23.ข, the lazy chunk and `solar-activity.ts` in the change map, the module-load time; the samplers and the UT1 convention; (h)'s measurement; `rigid-orbit-prediction.test.ts`; Apollo's frame (a call); F-1's and Vulcain 2.1's reasons, `c71902b` (dropped) and the instruments' rows; q and Mach above 86 km, and the replay's drag; Raptor 2's figure, now the reference's and pre-checked.

**Reader 4 (2026-12-01, on `e9e1b7b1`):** 4 points that block action and about 20 lesser ones. What was done:

1. *The page would load the flight's data at start* (`main.ts` → `session.ts` → `Simulation`; `simulation-*.js` is a start preload; the reader measured +282 kB with no warning). The data is now its own module, `flight-data.ts`, imported only where a flight is flown and by the test setup files; `Simulation` takes `defaultEarthData()`, which is `ZERO_DATA` on the page; the page's planner, replay and record are said; the D-38 step lists the start load chunk by chunk.
2. *Signatures and test callers still missing.* The rendezvous planner, `StationEphemeris` and `coastBack` (which keeps its own backward loop, since `propagateCoast` refuses it), the targeting functions' shifted arguments and PF-04's wrapper (which keys on index), `DescentModel`'s tests, the debris and escape environments (`EscapeFlight`), Apollo's `jd0` functions, and the shooting functions' exact signatures are now in the interface, and every named test caller is in a check commit.
3. *`perigeeOfEntry` is Apollo's vacuum aim, not a coast.* It takes the field without drag, as `coastToPerigee`, and left the list of coasts that gain drag.
4. *LTAN's orientation contradicted itself.* "Deletions" and group (a) now say `ZERO_EOP` with the interface.

The lesser points: a check commit 0 for the frozen copies, the guard and the tools; the Task 2 check commit's place; the vertical (i) and `propagateCoast`'s non-finite case placed; the force closure split at 86 km between (c) and (d); the cislunar callers' lines; the contact's model, vehicle, inclination and instants; the gates' measure over a full period; `ZERO_DATA` for a test at zero orientation; the date of a test whose state has none; `FlightRecordInput`'s field; the snapshot's `data` for `measuredActivity`; ground distances in the height rule, and `simulation.ts:392`; the angle sites inside (b)'s ranges; `env.theta`'s one reader; `eop` and `indices` for a non-finite input; `plumb` in the break table; the parked report's count and who assembles the list; `pd-r41-s1`'s two commits, rebased; five citations; who runs the default suite at a hand-off, the dispatch ref, the report's path, the later snapshot, the journey's command.

**Reader 5 (2026-12-01 and 02, on `d8b69f36`; a container restart in between):** 3 points that block action and 20 lesser ones. Its scratch build of the intended wiring kept the page's start load free of the data (none of 37 start files), with typecheck and the architecture test passing. What was done:

1. *Under 23.ข, every flying worker failed `tests/i18n-worker-path.test.ts`* (two dynamic imports reached through `solar-activity.ts`). `measuredActivity` and `meanCycle` move to a loader-free `src/orbit/solar-series.ts`, which `flight-data.ts` imports.
2. *No commit wired the data into the flying contexts, and nothing would see it missing* (the test setup files register it, so a worker without it would fly `ZERO_DATA` on the site with every test green). Group (a) now names every file; a new check, `tests/astro-wl-data-reach.test.ts`, holds that each worker reaching `simulation.ts` reaches `flight-data.ts` and the page's static graph does not.
3. *The list of contexts that fly.* `InlineSession` flies on the page (the fallback and `?physics=inline`), as do the inline re-check and ratings: each loads the data by a dynamic import before it flies. The Build workers that fly `probeInsertion` import it; the page's verdict probes fly `ZERO_DATA` (a call); `recheck.ts`, `monte-carlo.ts` and `autotune.ts`, which the page reaches, never import it; the two script configs and the fixture builder get it.

The lesser points: the replay (the field alone at `ZERO_DATA`, an earth from the frame's `jd`); the option types (the J2-named ones keep their names and fields, `timeToleranceS` included, the coast's drag gains the density factor); the cislunar functions take `earth` in place of `jd0`; `coast`'s return and its null; `perigeeOfEntry` on `coastToPerigee`'s model and search; the nozzle case over every engine; `padPlaneLatitude` in Task 2 and the pads case; `LessonFlight` and `earth` as an own property; (b)'s ground test before (c); the density factor on the new drag; `planMission` inside the simulation on its own data; PF-04's clone; (a)'s three missing places and `lonAt`'s deleted import; `frames.ts`'s `ir` and `rz`; the contact's length and radius; the size figure (precache, not per worker); `measuredTo` against `recentTo`; the setup time; the type's name (`EarthData`, since `FlightData` exists in `lessons/assessment/flights.ts:24`); the import from `public/data/` (it builds, as the reader showed).

**Reader 6 (2026-12-04, on `71f57590`, main `c27b3754` merged in; the citations into what PA-T, PA-R, PA-P, PA-D and #302 changed):** 2 points that block action and 10 lesser ones. What was done:

1. *The D-38 check on the start load could not pass*: the Earth-orientation table is in the start load by design since PA-P. The check now names only W-L's own data (`flight-data.ts`, the solar history and forecast, `solar-series.ts`).
2. *`DataRecord.eopAsOf` had no source*: the table's `asOf` sits outside the `data` that `eop-table.ts` exports. `eop-table.ts` gains `EOP_AS_OF`, in Task 2's files; §5 and Task 2 now say the flight takes the table from that module.

Nine citations PA-P and PA-T moved are corrected (the guard, `RecordCheck`, `activity.test.ts`, `lifetime-altitude.ts`, `playground.ts`, the journey's counts, the step-schedule case, `recheck.test.ts`). The lesser points: the change map's exact `astro-propagate` list (PA-T's test) and the new files under `physics-shared`; §1.3 on PA-P's references (signed values, `lifetimes.json`'s tolerance, `nature.json` as a bit-exact witness, zero orientation in `propagator.json`); `tableEop` by name in every case, for finite instants, with `eop` setting its own quality; two items PA-P closed taken off §1.4; the list of changed files; §9's margins; `precache` or a move of headroom, the owner's; the Orbit tools of (h) on `tableEop` and the holder for the Sky panel only; orbit 4h's re-check counts derived again in (h); the field object unchanged in Task 2, item 2. The sixth reader confirmed the D-64 base (`f7502372…` at `ae1be30b`, `7195eff2`, `c27b3754`), run 47344839300 (34 heavy, 6 fleet, green), and that NRLMSISE-00's move still fits.

**Reader 7 (2026-12-06, on `82f24a11`; the new parts only: Task 3 (k), its two cases, the bounds the pre-checks changed):** 5 points that block action and about 20 lesser ones. Every cited line said what the plan said; the changed bounds held against pre-check A and B. What was done:

1. *The release under the convergence test's loop at k = 2 and 4 could not pass with H:* the loop divides the steps the clamp lands, below its 1e-4 s threshold. Pre-check C measured it (the loop's, not the flight's); E4 now takes the flight's own step and a capped loop.
2. *No independent definition of a depletion instant* (the code's own times sit on a step end by construction). E2 now defines t_d from the usable propellant, the reserve and the flow, measured exact under the fixes; pre-check C found U on the way.
3. *Which values the fairing's rule reads at the step's end.* Named in (k)'s F and in E5, for both models, in the terms (b) and (d) give the step before (k) (`earth.height`, `earth.density`; the reader's fix round found the first wording in today's terms); the six-DOF keeps its own air speed with the wind.
4. *The sub-step case's ratios would fail once (d) puts a 6 % density step at 86 km.* Pre-check C found them failing without it too, at 27 of the 28 alignments of the step grid run without it; the case now bounds the errors at k = 1 and 8 and asserts no ratio.
5. *Half the events list never occurs on the case's three rows.* Soyuz, Falcon Heavy, Proton and Apollo 11's ascent are added; pre-check C found V on the way.

The lesser points: `pointMassSubsteps` in the interface (point mass only; the six-DOF ignores it); the cases' file (`tests/astro-wl-steps.test.ts`); "the flight's own undivided schedule" and how checkpoints are reached; `flyCase`'s configuration copied; the case's timeout set at creation; the events case's evidence from the flights it flies; strap-on separations and the delays named; timed fairings at their time (E1b); F's landing checked (E5); "the end of the ascent" defined; (k) in the check-commit sentence and the tier line; Task 4's row named, not by line; (k)'s prediction from the full measured row, and its other moved files found at its hand-off; the contact's axis check named; the six-DOF and L's landings (point mass only). The reader checked the fix round on `e2dca30a`: every point fixed but the third, whose wording was then put in post-(b)/(d) terms; the events case's timeout and Apollo's configuration named, E4's capped loop kept to the Falcon 9 flight it was measured on, a direct case for U (E6), and who rules on a sub-step miss.

Pre-check C was reviewed independently on 2026-12-06: every run reproduced (the events matrix byte for byte, the sub-step blocks, the fleet's U and V), no blocking point; its points were taken: E2 in the split's own `u0` form, E4's capped loop measured on every liquid-first row (`wl-precheck/review-c/`), E3 from the public `sim.pending`, F's landing tolerance (1e-7 s against E5's 1e-6 s), E5 without the private density factor, and the report's summary.

## 9. What is still unknown

- **How far the six-DOF flights move**, once the contact is on the ellipsoid and they take the field and air. The first measure is Task 3's run of the hash file.
- **Whether the branch's companion fixes suffice on main** (the planner and judging, the contact, the kick). Only judging alone was tried, and it accepted 5 of 21.
- **The speed in a browser worker and in the heavy and fleet suites,** and the cost of the vehicle's own models on the full field (18.ข). Only unit probes exist: ×6.91 with everything but the nozzle, the six-DOF, the vehicle's models and the true Sun. Whether answer-preserving work can reach ×3 is not known. If not, the owner chooses (15.ก).
- **The size with everything,** the nozzle code, its texts in three languages (at `c27b3754`: `th-*.js` 764.6 of 765 kB, `ru-*.js` 598.5 of 599, `structure-ru-*.js` 106.2 of 107, `other chunks` 2,363.2 of 2,368, `precache code` 11,307.8 of 11,312, `precache data/` 1,118.8 of 1,394; the new texts will likely make `th` and `ru` rows of the D-38 table) and the indices' route included.
- **The true Sun on the Orbit side:** which designs, presets and pinned figures move under 3.ข.
- **The bounds marked "to be pre-checked" in Task 1:** done on 2026-12-05 (pre-check A and B). What they leave: the Sun in TEME holds with a margin of 3 %, set by the base's Sun model against DE421; the new modules' own behaviour is known only from stand-ins of the interface.
- **The nozzle law inside a flight.**
- **How Task 3 (k) moves the six-DOF flights** (H, F's judging, U and V are shared; H moves the release by a 0.01 s tick by arithmetic), and how far its point-mass figures differ after (a) to (j) from those measured on today's tree.
- **UT1 − UTC on historical dates**, and the Sun after 2049.
- **How long the browser keeps stepping a flight in orbit after it ends**, which sets how often the in-flight re-entry on NRLMSISE-00 is seen.
- **The PF-04 fallbacks after the switch.**
- **Whether Θ_f matters** (answer 25), and whether the predictors' own drag on the table is good enough once the truth flies NRLMSISE-00.
- **The station's 418/420 km** in the rendezvous flights that read it (left for later with the other two-valued constants).
- **Why the Falcon 9 placement flights' thrust jumps at T+64 s** under the vertical switch (flights 4c); Task 3 (e) diagnoses it.
