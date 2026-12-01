# S20 W-L — the Launch side moves onto the new base. Work plan

> **Status, 2026-12-01: the owner has answered every question of the draft; the tasks are written (§6) and not dispatched.**
>
> **The answers.** The owner's answers are recorded in [DECISIONS](../../DECISIONS.md), "Decided 2026-12-01", in the "evening" and "night" rows: "1.ก 2.ก 3.ข 4.ค 5.ข 6.ก 7.ก 8.ข 9.ก 10.ก 11.ก 12.ก", then "15.ก" and "16.ข". 13 and 14 were the Pages fixes, now done. §7 records each answer and what it changes.
>
> **Five answers moved the plan away from the draft's recommendations:**
> - the true Sun everywhere (3.ข);
> - the EGM2008 field to degree and order 20 everywhere in the flight, debris included (4.ค);
> - the flight uses the Earth-orientation table (5.ข), and imports it in its code (16.ข);
> - the flight flies NRLMSISE-00 above 86 km, in orbit and for debris (8.ข);
> - a speed task with a target of no more than ×3 against today overall (15.ก).
>
> **The measurements behind it.** The draft (`b560f42f`) was measured on 2026-12-01: [W-L-measure-refs](../reports/W-L-measure-refs.md), [W-L-measure-orbit](../reports/W-L-measure-orbit.md) and [W-L-measure-flights](../reports/W-L-measure-flights.md) (revised at `dc68a4bf`). After the answers, [W-L-measure-air-field](../reports/W-L-measure-air-field.md) was added (revised at `e6340e7d`). All four were made in scratch trees whose `src/` is main's `d61d9654`, and each was reviewed independently. They are cited as "refs", "orbit", "flights" and "air" with their section.
>
> **What follows, in order:**
> 1. D-64's widening merges as a pull request of its own (Task 0, item 1).
> 2. The bounds marked "to be pre-checked" in §6 are pre-checked with reference tools only (`HANDOVER-S20.md` §5, rule 1).
> 3. Readers with no context try §6 as each seat; §8 records what they could not act on and what was done.
> 4. The orchestrating session asks the owner to dispatch, with the author's calls of §6 and the held-out set (§7). Nothing is dispatched before that word.
>
> **References.** The spec is [S20-physics-foundation.md](S20-physics-foundation.md) ("S20"). Answers 3.ข, 4.ค, 5.ข and 8.ข supersede four of its sentences (§1.4). The amendment that records this is made with this plan's pull request. The inventory is [W-L-inventory.md](../reports/W-L-inventory.md) ("inv."). The form is that of [S20-WO.md](S20-WO.md) §7 and §8.

## For the owner, in short

- **What W-L does.** W-L moves the Launch section onto the new base:
  - both flight models, and the lessons and Build that fly them;
  - and, by 3.ข and 7.ก, the Orbit tools' last old functions and their LTAN.

  Every recorded flight moves once. Every moved value is re-recorded from one table that the owner signs (Task 4).
- **The flight after W-L:**
  - pads, heights and the vertical on the WGS-84 ellipsoid;
  - the EGM2008 field to degree and order 20 for the vehicle, its coasts and every falling piece;
  - NRLMSISE-00 above 86 km, with the day's solar activity;
  - the Earth's angle with UT1 and the pole, from the Earth-orientation table;
  - the true Sun for LTAN, in Launch and in Orbit alike;
  - the nozzle thrust law, with Raptor 2's published exit area;
  - the guidance on the geodetic vertical.
- **Two stops for the owner come for certain:**
  - **The size (D-38).** The table alone adds about 79 kB, and the size margins today are 0.1 kB and 0.6 kB. The figures to sign come from the implementation's build, at the end of Task 3.
  - **The speed (15.ก).** Measured on unit probes, everything together flies the fleet 6.9 times slower than today, against the target of ×3. The fast field routine is already counted in that figure. If the speed task cannot reach ×3 without changing an answer, the plan comes back to the owner with the numbers.
- **Calls the author made that the owner has not.** §6 lists them under "Calls made by the author". The main ones:
  - the six-DOF takes the same field and air;
  - onboard guidance and navigation models keep J2;
  - the flight reads frozen copies of the two data files;
  - flights before 2019 keep UT1 = UTC.

## 1. What W-L is, and what it is not

### 1.1 The spec's row, and the answers that changed it

> W-L | Launch side. Resumes the parked re-baseline (R4.2-RB) and moves every Launch seam onto the new base in the same batch: J2 in point-mass ascent and coasts, the pad and air heights on WGS-84, guidance in the geodetic frame, the nozzle thrust law, published exit areas, sidereal time and the Sun's direction from PF-11 and PF-14, one LTAN convention (M-PHYSICS-028), long-term answers on the lifetime model (M-PHYSICS-022), the close-out. Every fingerprint is re-recorded once. (S20:179)

As answered on 2026-12-01, the row now reads with these changes:
- "J2" becomes the full field everywhere in the flight (4.ค).
- "One LTAN convention" is the true Sun (3.ข).
- "Long-term answers" becomes the flight itself flying NRLMSISE-00 above 86 km (8.ข).
- Sidereal time takes UT1 and the pole from a table the flight imports (5.ข, 16.ข).
- The Orbit tools' last old functions switch in the same batch (7.ก).

W-L follows S20 Appendix A. It is the third of the track's four heavy and fleet runs (S20 §7, item 7). Answers of 2026-10-17 and 2026-10-18 that still hold: D-51 (`DECISIONS.md:239`, `:250`), the thrust law "ข" (`:251`), a vacuum engine in the air (`:253`), and the re-baseline's answers (`:299-311`, `:318-326`). Among the last is "11 ก": the fleet gate on the physical apsides in both flight models.

### 1.2 What it carries

| Seam | Item, answer | Today | After W-L |
|---|---|---|---|
| Gravity | M-PHYSICS-023; 4.ค | central gravity in point-mass steps, Kepler coasts; J2 in `stepOrbit`, the six-DOF and Apollo | EGM2008 20 × 20 by the base's routine, made fast bit for bit, in both flight models, coasts, the planner's coast forecasts, orbit, debris and Apollo's Earth term |
| The `e >= 1` fallback | M-PHYSICS-026; "1.ก" of 2026-11-29 | a 10 s chain, never reached in a pinned flight (flights 4i) | `keplerUniversal` |
| Pads, heights, air heights | M-PHYSICS-024 (b) | a sphere | the base's WGS-84 geodesy; the six-DOF's ground contact on the ellipsoid |
| The vertical | M-PHYSICS-082; "10.ข", 2.ก | radial | the ellipsoid normal for the vertical rise, kick, stored programmes, gravity-turn floors and azimuth holds, and the pitch readout; PEG and IGM stay radial |
| The air above 86 km | M-PHYSICS-022; 8.ข | the exponential table | NRLMSISE-00 at the WGS-84 place with the day's indices, in ascent, orbit and debris; the table stays below 86 km |
| The Earth's angle | PF-10, PF-11; 5.ข, 16.ข | two rates, UT1 = UTC | the base's GMST-82 on UT1 from an imported table, and the pole in the Earth-fixed turn |
| The Sun and LTAN | PF-14, M-PHYSICS-028; 3.ข | the almanac Sun in Launch, the mean Sun in Orbit | the base's Sun of date, true equator and equinox, everywhere |
| The thrust law | M-PHYSICS-081 | `F_vac − (F_vac − F_SL)·p/P0` times the throttle | the nozzle law with flow separation |
| Exit areas | M-PHYSICS-083; 11.ก | implied by the thrust pairs | Raptor 2 1.3406 m² (FAA); F-1 and Vulcain 2.1 kept, with the reason recorded |
| Historical checks | M-PHYSICS-084 (datum); 9.ก | measured on a sphere | measured on WGS-84, misses pinned by name |
| Close-out | M-PHYSICS-085 | — | the answers of 2026-10-18; S2's bound stays at 1,500 m (12.ก) |
| Orbit tools' last old functions | 7.ก | `sunDirectionEci`, `gmst`, `eopAt`, `earthAngle`, `temeToItrf`, `ephemeris-series` | the base |
| Two silent fallbacks | PF-04 | `sim/rendezvous.ts:262-268`, `rendezvous/plan.ts:125` | fixed, each from a failing test |
| Constants | M-PHYSICS-015; 6.ก | duplicates | one definition each; `constants.ts` values unchanged; a guard naming the field's pairs |
| `claude/pd-r41-s1` | R4.1 | — | taken as it is (Task 0) |
| Change map, D-64 | S20:187-190; 10.ก | — | D-64 by its own pull request now; the change map in Task 3 |

### 1.3 Must not move

- **W-O's propagator and lifetimes:** `tests/eo-phy-6/ref/propagator.json`, `ref/msis.json` and `tests/fixtures/astro/propagate/lifetimes.json`. This holds because:
  - `constants.ts` keeps its values (6.ก);
  - the field routine is made fast without changing a bit (Task 2);
  - NRLMSISE-00 is moved byte for byte (Task 2).

  These pins are the sharpest check that both changes really leave the answers unchanged.
- **The base's own reference tests** (`tests/astro-*.test.ts`) and SGP4.
- **Orbit figures checked against outside references** that passed with the base's functions swapped in: passes, overflights, power, coverage, `kepler`, `maneuvers` and 18 of the eclipse cases (orbit 4h). Under 3.ข any of them that reads the LTAN moves; Task 3 lists those before changing anything.
- **The THEOS-2 design record** of the re-check fixture.
- **The DE441 table of the Apollo week.**

### 1.4 What W-L leaves, and what in S20 it supersedes

**Left for later:**
- the historical vehicles' re-derivation (9.ก);
- Phase 4 (S20 §5.5);
- the other seventeen launchers beyond S20 §6's rule;
- M-PHYSICS-080;
- per-engine wall pressures;
- the gap between the two lifetime methods;
- `sat.dvMargin`'s tolerance;
- OE-4's Lambert plan under J2;
- NRLMSISE-00's temperature for Mach and drag (the table's stays; a call of §6);
- extending the Earth-orientation table before 2019.

**Superseded in S20, to be recorded as an amendment with this plan:**
- PF-14's row (S20:166): "the mean Sun of `src/orbit/kepler.ts` stays as a named convention". It does not stay (3.ข).
- S20 §10 (:288): "only long-term answers move to the lifetime model". The flight flies NRLMSISE-00 above 86 km (8.ข). The ascent below 86 km stays US Standard 1976.
- The W-L row's "J2". It is the full field (4.ค).
- PF-15's row (S20:167): "W-O". It is W-L ("1.ก" of 2026-11-29).

S20 §10's "historical flights keep UT1 = UTC" still holds, by the author's call in §6.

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
   - **The deploy workflow refreshes it before each build** (`.github/workflows/deploy.yml:153`, `npm run snapshots`; `scripts/refresh-snapshots.ts:100`), as it does `space-weather.json`. A flight that read the live file would fly differently on the site from what its tests recorded (read here; see the call in §6).
5. **All together** (the seams, the fast field, the cheap air route and the table): the fleet flies ×6.91 against today, ×2.87 against the seams alone on the same flights. `other chunks` and `precache code` grow by +77 to +79 kB each, and every flying worker loads +130 kB (air §4). Not in that build: the nozzle code and its texts, the true Sun, the Orbit swap (+94 B) and `claude/pd-r41-s1` (+73 B).
6. **The Orbit swap (7.ก)** moves six tests (orbit 4h). With the base's Sun through `framesAt` on every call it makes three test files 5 to 13 times slower. **The LTAN change (3.ข) on the Orbit side was not measured:** which designs, presets and pinned figures move is a first item of Task 3.
7. **D-64 misses 143 of the 309 files the heavy and fleet suites reach** (orbit 4l). 10.ก widens it now, by its own pull request.
8. **Corrections of the first draft, kept:**
   - the flight's two Earth angles drift 0.25 m a day, not 4.15 m;
   - the three WGS-84 codes are one code three times;
   - the 0.45° eclipse case pins two old functions and is not a tolerance;
   - W-O's propagator reference reads `constants.ts`.

## 3. The parked re-baseline branch (answer 1.ก: port from a ledger)

`claude/charming-archimedes-01p1h5-wip-rebaseline-snapshot` (`5d942b45`) is a source of commits, not merged. Task 0 writes the ledger. Each commit is marked as one of:
- *taken as it is* (reviewed again as new code): the nozzle files `c6191ee`, `169b687`, `11b0cbb` with Raptor 2's area replaced (11.ก); the texts `93423a5`, `7d5ef17`; `102eca5`, `a744ea7`, `89d57ff` after a read against main;
- *redone on the base*: `e5bb419`, `1f42ab2`, `73bf55e`, `f96d39f`, `e443bb3`, `c71902b`, `52a2521`, `e028158`, `153832f`, `8b24c6d`; `ba4572d` as a measured need;
- *dropped*: documents, plan tables, `bbb191d` (its 16 assertions are retired by "11 ก").

The two commits of `…-wip-rb-instr` (the instruments on WGS-84, "3.ก") are redone in Task 3. The branch stays as it is until W-L merges. Its "before" column equals main to the digit; its "after" columns are a second witness, not a prediction (flights 4c).

## 4. Measurements made before the plan (2026-12-01)

The draft's thirteen (4a to 4m) are recorded in the three reports, revised at `dc68a4bf`. The numbers this plan rests on:

| Item | Key numbers | Report |
|---|---|---|
| 4a pads, vertical, angle, Sun | pads 3.9 to 24.6 km; vertical 0.035° to 0.192°; both angles within 0.143″ of `gmst82`(UT1), drifting 0.25 m a day; the almanac Sun within 0.0099° of the apparent Sun of date; base against Skyfield's geometric Sun 0.0021° | refs 4a |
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

**Not measured, and needed:**
- the six-DOF with the new field, air and contact;
- the true Sun on the Orbit side;
- the nozzle law inside a flight;
- the size and time of everything together, nozzle included;
- the heavy and fleet suites' times;
- a browser worker's time;
- whether the branch's companion fixes suffice on main.

Each is a step of §6.

## 5. The shape

- **The flight imports `src/astro/base` and never `src/astro/propagate`.** The guard (`tests/propagator.test.ts:186`) stays as it is. NRLMSISE-00 moves into the base, so the flight can import it without passing through the propagator (Task 2, item 2). Reason: the guard keeps a change to the propagator from moving a flight unseen, which is what W-O's change map relies on.
- **One field routine.** `fieldAcceleration` of `src/astro/base/gravity.ts` is made fast in place, bit for bit. W-O's propagator then speeds up too, and its reference is the check.
- **One Earth-fixed turn for field and air.** It is the flight's own angle (GMST-82 on UT1) and the pole, formed once per instant and used by the field and by NRLMSISE-00's input. That instant is the force evaluation's, not held over a step: holding it is not exact (air §2).
- **One WGS-84 code, the base's.** `src/physics/geodesy.ts` and `orbit/applications.ts`'s copy go.
- **One Sun, the base's, turned to the true equator and equinox of date.** Bulk callers (the Orbit tools) take it through a cheap route with its own bound (Task 2, item 4).
- **Deletions.** Old modules are deleted when their last caller switches: `physics/gravity.ts`, `physics/geodesy.ts`, the sphere functions and `gmst`/`sunDirectionEci` of `orbital.ts`, the `e >= 1` branch, the superseded part of `orbit/earth-orientation.ts`, `ephemeris-series.ts`, and the mean-Sun functions of `orbit/kepler.ts`. `physics/atmosphere.ts` stays for below 86 km and for the speed of sound.
- **Reproducible inputs.** The flight reads committed, frozen copies of its data, not the files the deploy refreshes (§6, calls).

## 6. Tasks

### Global constraints

- **Branches.** Task 0's two pull requests merge first. Then one branch, `claude/s20-wl`, from main after them. Its commit is **the base commit**, written first in Task 1's report, with a green heavy and fleet run on it. Tasks 1 to 4 go in one pull request. Main is never red between tasks.
- **Seats**, as in every package of the track:
  - a reference author who never sees the implementation;
  - implementers who never edit a check or a fixture;
  - an independent reviewer, read-only, then one fix round and a re-review;
  - two reviewers for the re-baseline (S20 §8);
  - then the orchestrating session's gate.
- **Bounds and timeouts.** No bound is loosened after a result is seen. No timeout is lengthened without the owner (15.ก). No existing assertion is changed or removed except through Task 4's table, which the owner signs.
- **Stop marks.** **[D-38]** marks a size stop: the pull request stops and the owner signs a ceiling raise with the measured figures. **[owner signs]** marks something only the owner decides: a re-record, a wording, a change of scope. **[stop: speed]** marks the ×3 target of 15.ก.
- **Runs.** One heavy and fleet run, in Task 4: the track's third. The six-DOF hash file is run alone once in Task 3, as the sharp check before that run (S20 §7, item 7).

### Task 0: before the branch (orchestrating session)

1. **D-64, its own pull request, now (10.ก).**
   - A committed script under `scripts/verification/`, starting from `tests/fixtures/astro/evidence/wl-orbit/graph.mjs`, prints the files the heavy and fleet suites reach at run time, with the suites' configs and `.github/workflows/heavy.yml`, and their hash.
   - The command in `HANDOVER-K2.md:351-357` and the list in `reports/CO-6-physics-baseline.md` are replaced by it.
   - Records and script only, no source change. It merges before W-L's base commit, so that the base run is hashed the new way.
   - This plan does not carry it. It is cross-referenced here and in DECISIONS (10.ก).
2. **`claude/pd-r41-s1`**, taken as it is (orbit 4m: no pinned value moves; +73 B, which leaves 27 B in `other chunks`; it corrects a stale Vulcan comment). It is its own pull request before the base commit, because it moves D-64's hash.
3. **The ledger of §3,** committed as `docs/development/reports/W-L-ledger.md`.
4. **The base commit's heavy and fleet run** is named. Its job durations are the "today" of the speed target in the suites.

### Task 1: the checks, written first (reference author, large tier)

Written before the code exists; every case fails at first for the code's absence. Generators sit beside their fixtures under `tests/fixtures/astro/wl/` (`make_*.py`, PF-01's environment: pyerfa 2.0.1.5, Skyfield 1.55 with DE421, mpmath, SciPy 1.18.1). Base cases go in `tests/astro-*.test.ts`, so the `astro` rule selects them. Flight cases go in `tests/wl-*.test.ts`. "Pre-checked" names the measurement that already ran the reference against today's or the scratch code. "To be pre-checked" bounds are measured with reference tools only before dispatch (rule 1), and set from that measurement and its uncertainty, not after any implementation run.

| Case | Assertion | Reference | Pre-checked by |
|---|---|---|---|
| `astro: the fast field is the general field` | `fieldAcceleration(EGM2008_20, p, 20, 20)` after Task 2 equals a copy of today's general routine kept in the fixture, every component bit for bit, at 200,000 seeded points from the pad to 35,786 km, and at degree 2 and degree 0 | today's routine | air §2: 600,000 of 600,000 |
| `astro: the field against PF-13` | PF-13's acceptance cases pass unchanged | PF-13's fixture | PF-13 |
| `wl: the Earth-fixed turn` | the flight's turn (GMST-82 of UT1, then the pole) equals ERFA `pom00`·R3(`gmst82`) per element within 1e-14 at 25 instants of 2019 to 2027 with the table's values; at zero orientation, bit for bit with `framesAt(utc, zero).temeToItrf` | ERFA; the base | zero case: air §2, 20,000 of 20,000; with the table: **to be pre-checked** |
| `wl: one angle, one rate` | the flight's angle at T+30 h equals `gmst1982(utcToUt1(…))` at that instant, bit for bit (no `gmst0 + OMEGA_EARTH·t`) | the base | flights 4c, switch S |
| `wl: the table` | the frozen table read by `eopAt` equals today's `eopAt` on the same data, bit for bit; before 2019-01-01 the flight uses zero orientation (call below) | PF-10 | PF-10 |
| `wl: pads` | each of the 20 sites' pads (catalogue latitude as geodetic, altitude as ellipsoidal height) within 1e-6 m of ERFA `gd2gc` | ERFA | refs 4a: 1.0e-9 m |
| `wl: the vertical` | the guidance's vertical equals `ellipsoidNormal` within 1e-11 rad along three ascents | ERFA `gc2gd` | refs 4a; PF-12 |
| `wl: the contact` | a six-DOF stack on its pad at the 20 sites starts with clearance 0 ± 1e-3 m on the ellipsoid, and does not break up in its first 2 s with engines off and hold-downs on | geometry | **to be pre-checked** (the failure is measured: flights 4c) |
| `astro: NRLMSISE-00 moved` | `tests/eo-phy-6/msis-order.test.ts` and `tests/msis.test.ts` unchanged and passing; `ref/msis.json` unmoved | W-O's references | air §1: `msis.test.ts` passes |
| `wl: the air` | the flight's density above 86 km equals `airDensity(r, utc, i, eop)` within 1e-12 relative at 10,000 seeded states and instants, 86 to 1,000 km; below 86 km today's table exactly | the lifetime model | routes measured equal to 1.6e-7 m in apsides (air §1); the relative bound **to be pre-checked** |
| `wl: the indices` | the flight's indices at the fleet's date equal `measuredActivity(solar-daily, null, 'expected')` bit for bit | the lifetime window's builder | air §1 ("Ad") |
| `astro: the Sun of date` | the base's Sun turned to the true equator and equinox of date within 0.0022° of Skyfield's geometric Sun of date, 1,688 instants 1957 to 2049; the cheap route within a bound of the exact route, 1990 to 2060 | Skyfield, DE421 | first: refs 4a (0.00213°); the cheap route's bound **to be pre-checked** |
| `wl: one LTAN` | Launch's `raanFromLtan` and Orbit's `raanForLocalTime` are one function; `nodeLocalTime(raanForLocalTime(h, jd), jd) = h` within 1e-9 h | identity | — |
| `wl: the nozzle law` | the ported law within 1e-4 relative of a Python evaluation from the published formulas (isentropic area–Mach relation, Schmucker's criterion, the wall factor by the rule of "7.") for every engine with an exit area, at sea level, at minimum throttle and in vacuum; Raptor 2's sea-level thrust 2,364.2 ± 0.1 kN from 1.3406 m² | written again by the reference author, without the branch's code | refs 4j: parked code 3.5e-5 |
| `wl: coasts past e = 1` | `keplerUniversal` within PF-15's bounds | mpmath | PF-15 |
| `wl: the coast integration` | the point-mass coast (RK4, 10 s) on the full field within a bound of DOP853 at 1e-13 over `ariane64/gto/50`'s 6,050 s coast, and the error ratio 15 to 17 when the step halves | SciPy DOP853 | refs 4b (central and J2 only); with the full field **to be pre-checked** |
| `wl: open loop` | the four flights of refs 4b, replayed open loop under the new forces, within 1e-5 m and 1e-8 m/s of DOP853 at 1e-13 | refs 4b's script, extended | **to be pre-checked** (today: 3e-6 m) |
| `wl: point mass and six-DOF` | at zero angle of attack, the two models' states within a bound over the first 160 s of three flights | each other | **to be pre-checked** (never measured) |
| `wl: constants` | M-PHYSICS-015's literal guard; a named list of the pairs that differ by design (the field's GM, radius and C̄20 against `constants.ts`) | — | — |
| `wl: PF-04` | each fallback forced (as `rendezvous-transfer-fallback.test.ts:193` does) fails today and passes after the fix | — | orbit 4m |

**The pre-registration** (Appendix A) goes into Task 1's report before any implementation run:
- the base commit and its run;
- the references with their hashes;
- the bounds above;
- the expected-to-move list of Task 4 with each switch's measured figure from flights 4c and air §1 to §4, as the prediction;
- the must-not-move list of §1.3;
- the held-out set (§7);
- the deliberate break each case must catch.

### Task 2: the modules, not yet wired in (implementer, large tier)

Nothing the flight calls changes yet; at hand-off the fleet hashes still pass.

1. **Constants first** (S20:185): one definition each, values unchanged (6.ก).
2. **The fast field routine,** in place in `src/astro/base/gravity.ts`:
   - two work arrays kept per routine;
   - the recursion's square roots and quotients tabled per field;
   - bit-identical (Task 1's first case).
   - W-O's propagator reference is the second witness.
3. **NRLMSISE-00 into the base.**
   - Move without a byte changed: `msis.ts`, `msis-data.ts` and `activity.ts`, from `src/astro/propagate/` to `src/astro/base/`, and `msisInputEarthFixed` into a new `src/astro/base/air.ts`.
   - `density.ts` imports them from the base, and `src/astro/propagate/index.ts` keeps re-exporting their names, so no Orbit caller changes.
   - The change map's `astro-propagate` rule adds the moved files to its base list.
   - Why move rather than change the guard: no measured variant passed the guard (air §1), and keeping NRLMSISE-00 in the propagator would let a change there move a flight unseen.
4. **The Sun of date.**
   - `sunOfDate(utc, eop)` in `src/astro/base/sun-moon.ts`: the base's Sun turned by `biasPrecessionNutation`, true equator and equinox.
   - A cheap route for bulk callers. The proposal: the direction computed at whole-hour nodes and interpolated by cubic Hermite, the last two nodes kept, as W-O's interpolated environment does.
   - Its bound comes from Task 1. Its speed target: the eight files of orbit 4h within 1.5 times main's time, and no test past 5 s.
5. **The two data files, frozen** (calls below):
   - `src/data/earth-orientation-flight.json`, made by a committed script from `public/data/earth-orientation.json` at the base commit, imported by the flight (16.ข);
   - the indices built from `src/data/solar-daily.json` (committed, not refreshed at deploy) with `measuredActivity(…, null, 'expected')`.
   - Size: each measured at once on a build and reported.
6. **The nozzle module and data** ported from the ledger (`src/physics/nozzle.ts`, `src/data/nozzles.ts`), with Raptor 2's exit area and its source (`NOZZLE_SOURCES`).

### Task 3: the callers, seam by seam (implementer, large tier for (c), (d), (e) and (h); middle tier for the rest)

One commit per group, in this order. After each group, the 27 fleet rows are flown and compared with the measured prediction for that switch (flights 4c; air §1 to §4). An unpredicted change stops the task (S20 §7, item 5).

- **(a) The Earth's angle with the table.** One rate; UT1 and the pole in the Earth-fixed turn. Predicted: apsides by micrometres, node 3.2e-5°.
- **(b) Geodesy.** Pads, heights and air heights on WGS-84; the six-DOF's contact and the stack on the ellipsoid (`rigid/debris-runtime.ts:119`, after `52a2521`); Angara-A5's kick (`ba4572d`) or what the flight shows it needs, recorded as an adjustment in S20 §6's sense.
- **(c) Gravity.** The full field in point mass, the six-DOF (`rigid/runtime.ts:565`, `:581`), coasts (RK4, 10 s), the planner's coast forecasts (`sim/burns.ts`), `stepOrbit`, debris (`sim/debris.ts`, `rigid/debris-runtime.ts`) and Apollo's Earth term. With it, the planner and judging on the physical apsides ("11 ก"; after `73bf55e` and `e028158`). Then the `e >= 1` branch onto `keplerUniversal`.
- **(d) The air above 86 km.** In both flight models, orbit and debris, by the flight's turn ("Ac"); the indices from Task 2, item 5.
- **(e) The vertical** (2.ก).
- **(f) The Sun and LTAN** (3.ข).
  - Launch's `raanFromLtan` and Orbit's `meanSunRightAscension`, `nodeLocalTime` and `raanForLocalTime` become one true-Sun function.
  - Their callers move: `orbit/presets.ts:27`, `lifetime-altitude.ts:100`, `applications-setup.ts:154`, `design/satellite-handoff.ts:54`, `requirement-trades.ts:237`, `ui/orbit/playground.ts:812`, `:1408`.
  - Task 3 first lists the tests that pin them.
  - Any label that says "mean" local time changes in three languages: **[owner signs]** the wording.
- **(g) The thrust law and the exits** at every site (inv. §1.4).
- **(h) The Orbit tools' last old functions** (7.ก), with the cheap Sun of date.
- **(i) The two PF-04 fixes,** each from a failing test.

**Then:**

1. **Delete and widen.** The old modules of §5 are deleted, and the change map is widened (S20:187-190). Every `src/astro/base/**` file the flight imports selects what `physics-shared` selects; `kepler.ts`, `air.ts` and the moved files are named.
2. **The size [D-38].** `npx vite build` and `npm run budget` on the base commit and the head, with a source-map build naming the chunk that holds each new module and the table. Measured already, without the nozzle code: `other chunks` and `precache code` +77 to +79 kB each, every flying worker +130 kB (air §4). The pull request stops here. The orchestrating session puts the chunk-by-chunk table to the owner. A raise is made only on the owner's word, with the reason in `budgets.json`'s `_notes.set`; a seat never edits `budgets.json`.
3. **The speed [stop: speed]** (15.ก). Target: no more than ×3 against today overall. "Overall" is read here (a call) as each of:
   - the 27 fleet rows, the three placement flights, the point-mass lessons and Apollo in unit probes, as flights 4d timed them;
   - a browser worker: a new script under `tests/fixtures/astro/evidence/wl-time/`, in the form of W-O's `time-c02.mjs`, posting the three placement flights and `pslvxl/sso/50` to `src/session/flight.worker.ts`, three runs, the base commit and the head on one machine;
   - the heavy and fleet suites: the job durations of Task 4's run against the base commit's run (Task 0, item 4).

   The means, in order:
   - first, changes that keep every answer bit for bit: allocations in NRLMSISE-00's port and in the flight's force closure; one turn per instant shared by field and air; nothing evaluated twice per stage;
   - each is measured, then kept.

   If the unit probes and the browser stay above ×3 after these, Task 3 stops before Task 4's run. The orchestrating session puts the numbers to the owner with the options that change an answer, each with its measured cost, for example the debris on degree 2 (×1.47 for the field, a median of 12 m at impact; air §2). Nothing that changes an answer is chosen by a seat.
4. **The six-DOF hash file, once, alone.** The first measure of how far the six-DOF moves. If any flight breaks up at lift-off, it is diagnosed before anything is run again.

### Task 4: the re-baseline (orchestrating session, then the owner)

Appendix A in order:

1. The pre-registration, already committed.
2. **One heavy and fleet run** on the head, the track's third. After it, no file on D-64's list changes, or the run is spent again.
3. The held-out run, once.
4. Misses pinned by name; known misses of the launchers outside the four families, by S20 §6.
5. The close-out of M-PHYSICS-085:
   - instruments on WGS-84 ("3.ก");
   - lessons and notes re-set ("5.ก");
   - validation rows as disagreements and PSLV-XL's counterfactual ("9.");
   - the 16 assertions retired ("11 ก");
   - a VALIDATION §10 note;
   - S2's bound kept at 1,500 m (12.ก);
   - `docs/PHYSICS.md` and `docs/VALIDATION.md` in the same pull request.
6. **The re-record table, [owner signs]**, in the form of [W-O-rerecord.md](../reports/W-O-rerecord.md): test, case, old value, new value, reason, what is done on signature. Its rows, by side:
   - **Flight:**
     - the 27 point-mass hashes, the 21 six-DOF hashes and the six flexible goldens;
     - `tests/eo-phy-6/ref/apollo11.json`;
     - `flights.json`;
     - the re-check's flight records;
     - the five lesson packs and their pinned lessons (B1, A1, P1 as measured);
     - the four validation lists and the rows of `docs/VALIDATION.md`;
     - `tests/integrator-convergence.test.ts:102-133`;
     - the parked report's other goldens (inv. §4.9);
     - the PF-04 pins;
     - the historical checks, by name (9.ก).
   - **Orbit, from 7.ก:**
     - `earth-orientation.test.ts:46`;
     - `real-sky.test.ts:33`;
     - `eclipse.test.ts:140`;
     - `eclipse.test.ts:296`, whose rate is unwrapped in the rewrite;
     - `recheck.test.ts:232` and `:252` with the two `class-power` records;
     - the 0.45° case (`eclipse.test.ts:209-223`), retired or rewritten.
   - **Orbit, from 3.ข:** whatever Task 3 (f) lists, among them `d06-satellite-launch.test.ts:40`, `:314` and `orbit-playground.test.ts:72-80`, whose equation-of-time gap closes.
7. **The size table and the speed figures** go to the owner with it.
8. An independent re-run of the headline numbers ("confirmed N of M").

Nothing merges before the owner signs.

### Calls made by the author, open to correction

- **The six-DOF takes the same field and air as point mass.** "Everywhere in the flight" (4.ค) and "the flight" (8.ข) are read as both flight models, so that the zero-angle-of-attack cross-check compares like with like. The six-DOF's cost was not measured.
- **Onboard models keep J2:** the guidance's internal predictors (PEG, IGM, return guidance), the navigation filter and `physicalApsides` (the gate's measure, "11 ก"). They model the vehicle's own computer and the judging convention, not the truth. Their J2 is a closed form with the field's constants, since `physics/gravity.ts` goes. The planner's coast forecasts, which predict the flight's own coast, take the full field.
- **The flight reads frozen copies, not the deploy's live files.** The deploy refreshes `earth-orientation.json` and `space-weather.json` before each build. A flight that read them would fly differently on the site from what its tests recorded, and could turn a teacher's re-check from "match" to "differs". So the flight imports a frozen copy of the table (16.ข's import, the same size), refreshed only by a re-record. Its indices come from the committed `solar-daily.json` and the mean cycle, without the live SWPC forecast. A flight on a date in the forecast window then uses the mean cycle.
- **Flights before 2019-01-01 use zero orientation** (UT1 = UTC, no pole), as S20 §10 says. The base's `eopAt` would hold 2019's first value (−0.0362 s), which is no truer for 1957 to 1969 and would move the historical flights for nothing.
- **NRLMSISE-00 gives the density only.** Mach and the drag coefficient above 86 km keep the table's temperature. The flight's 1,000 km top of drag stays.
- **"×3 overall" is met on each of the three measures of Task 3,** not on their average. The heavy and fleet figure exists only after Task 4's run, so the earlier two decide whether that run is spent.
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
| 6 | ก: the field's constants inside the field; `constants.ts` unchanged | W-O's reference must not move (§1.3) |
| 7 | ก: the Orbit tools' last old functions in W-L | Task 3 (h); the cheap Sun (Task 2, item 4) |
| 8 | **ข: NRLMSISE-00 above 86 km, in orbit and for debris** | Task 2, item 3; Task 3 (d); S20 §10 superseded |
| 9 | ก: historical checks on WGS-84, misses pinned | Task 4 |
| 10 | ก: D-64 hashes the reached-file list, by its own pull request now | Task 0, item 1 |
| 11 | ก: Raptor 2's FAA exit area; F-1 and Vulcain 2.1 kept with the reason | Task 2, item 6 |
| 12 | ก: S2's bound 1,500 m | Task 4, item 5 |
| 13, 14 | the Pages fixes | done outside the track (#294 merged) |
| 15 | **ก: a speed task, ×3 against today, measured in a browser worker and in the heavy and fleet suites; if missed, back to the owner** | Task 3, "Then", item 3 |
| 16 | **ข: the flight's code imports the table, about +79 kB** | Task 2, item 5; the size table |

**Still to come, and when:**

- **With the request to dispatch** (after §8's readers): the author's calls above, and **the held-out set**. Proposed: the validation timelines and Falcon 9 webcast rows (`tests/validation/*`, `tests/heavy/validation-*`), against which nothing in W-L is adjusted. The adjustments W-L makes (Angara-A5's kick, and any other that S20 §6 needs) are made only against the fleet's acceptance rows.
- **At the end of Task 3: the size table [D-38],** with the build's chunk-by-chunk figures.
- **At the end of Task 3, only if the ×3 target is missed: the speed [stop: speed],** with the options that change an answer and their measured costs.
- **During Task 3 (f): the LTAN labels' wording,** if a label names the mean Sun [owner signs].
- **After Task 4's run: the re-record table [owner signs],** with the size and speed figures.

## 8. What a reader with no context could not act on, and what was done

Not yet tried. Before the dispatch request, a reader with no part in the track tries §6 as the reference author and as each implementer, against main after Task 0 (`HANDOVER-S20.md` §5, rule 6), and so on until the points found are narrow, as W-O's seven readers did. Each reader's points and what was done for them are recorded here.

## 9. What is still unknown

- **How far the six-DOF flights move**, once the contact is on the ellipsoid and they take the field and air. The first measure is Task 3's run of the hash file.
- **Whether the branch's companion fixes suffice on main** (the planner and judging, the contact, the kick). Only judging alone was tried, and it accepted 5 of 21.
- **The speed in a browser worker and in the heavy and fleet suites.** Only unit probes exist: ×6.91 with everything but the nozzle, the six-DOF changes and the true Sun. Whether answer-preserving work can reach ×3 is not known. If not, the owner chooses (15.ก).
- **The size with everything,** the nozzle code, its texts in three languages (margins 0.6 kB in `th-*.js` and 0.7 kB in `ru-*.js`) and the frozen indices included.
- **The true Sun on the Orbit side:** which designs, presets and pinned figures move under 3.ข.
- **The cheap Sun of date's bound and speed** (to be pre-checked).
- **The bounds marked "to be pre-checked" in Task 1:** the turn with the table, the contact, the air's relative bound, the coast integration with the full field, the open-loop replay, and point mass against six-DOF.
- **The nozzle law inside a flight.**
- **UT1 − UTC on historical dates**, and the Sun after 2049.
- **How long the browser keeps stepping a flight in orbit after it ends**, which now sets how often the in-flight re-entry on NRLMSISE-00 is seen.
- **The PF-04 fallbacks after the switch.**
- **The station's 418/420 km** in the rendezvous flights that read it.
- **Which of the about 60 `… − R_EARTH` sites are heights of a point**, and which describe an orbit's shape (inv. §7). Task 3 (b) lists them before changing any.
- **The design of the geodetic guidance beyond the vertical.** It exists only in `guide-NOTES.md` on `claude/charming-archimedes-01p1h5`; Task 3 (e) reads it first.
- **Why the Falcon 9 placement flights' thrust jumps at T+64 s** under the vertical switch (flights 4c).
