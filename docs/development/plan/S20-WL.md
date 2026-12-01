# S20 W-L — the Launch side moves onto the new base. Draft work plan

> **Status, 2026-12-01: a draft, measured, not ready to dispatch.** The first draft (`b560f42f`) set out what W-L is and is not, what the inventory found that the spec's row does not say, how to treat the parked re-baseline branch, thirteen measurements to make, an order of tasks and the questions for the owner. **All thirteen measurements were made on 2026-12-01** on `claude/s20-wl-plan`, in scratch trees whose `src/` is main's `d61d9654` (W-O merged, #287): [W-L-measure-refs](../reports/W-L-measure-refs.md) (4a, 4b, 4f, 4j, 4k; `bf298fa6`), [W-L-measure-orbit](../reports/W-L-measure-orbit.md) (4h, 4l, 4m; `6b38dcdb`) and [W-L-measure-flights](../reports/W-L-measure-flights.md) (4c, 4d, 4e, 4g, 4i; `8c1cb97c`), each revised after an independent review in two rounds (`dc68a4bf`). They are cited below as "refs", "orbit" and "flights" with their section. No bound is set here yet, and nothing in this file is a decision until the owner has answered §7. The spec is [S20-physics-foundation.md](S20-physics-foundation.md), cited as "S20" with its line; the inventory is [W-L-inventory.md](../reports/W-L-inventory.md), cited as "inv.". The template is the first draft of [S20-WO.md](S20-WO.md) and its revision after W-O's measurements.

## For the owner, in short

The questions of §7 are put to the owner in chat in Thai. This draft writes them in English, each with the numbers that bear on it.

- **W-L is the second and last switch.** It moves the Launch section (both flight models, and the lessons and Build that fly them) onto the new base. Every recorded flight moves once and is re-recorded once, from a table the owner signs.
- **Measured: the seams are large and they break things that the parked branch had mended.** J2 moves every ascent by 1.8 to 2.1 km and 6.6 to 8.4 m/s at the last cut-off (refs 4b). Flown with J2 coasts on today's planner, 12 of the 21 accepted fleet rows end off target (flights 4c). The pads move 3.9 to 24.6 km (refs 4a); Angara-A5 then breaks up, and all 21 six-DOF flights break up at lift-off because their ground contact is still a sphere (flights 4c). The parked branch has a change for each of these. So the draft still recommends porting its pieces onto main one by one, and now names the four commits that must be redone (§3; question 1).
- **Measured: cost, size and the Orbit side.** The base's general field routine doubles the fleet's flying time; the same J2 in closed form costs 1 % (flights 4d). The four seams alone already fail two size ceilings, by 0.6 kB and 0.3 kB, before the nozzle code is added (flights 4e). The Orbit tools' last old functions move six tests, but the base's Sun as first wired makes three test files 5 to 13 times slower (orbit 4h). D-64's hash misses 143 of the 309 files the heavy and fleet suites run (orbit 4l).
- **Recommendations:** most are unchanged. Question 4 now specifies J2 in closed form. Question 10 widens D-64 to the reached-file list, not just `src/astro`. One question is new (Raptor 2's published exit area, 11). Two that waited can now be asked (lesson S2's bound, 12; a size raise is now known to be needed, 13, though its figure waits for the implementation).

## 1. What W-L is, and what it is not

### 1.1 The spec's row

> W-L | Launch side. Resumes the parked re-baseline (R4.2-RB) and moves every Launch seam onto the new base in the same batch: J2 in point-mass ascent and coasts, the pad and air heights on WGS-84, guidance in the geodetic frame, the nozzle thrust law, published exit areas, sidereal time and the Sun's direction from PF-11 and PF-14, one LTAN convention (M-PHYSICS-028), long-term answers on the lifetime model (M-PHYSICS-022), the close-out. Every fingerprint is re-recorded once. | M-PHYSICS-022, -023, -024, -028, -081 to -083, -085, the datum part of -084; the two commits of `claude/pd-r41-s1` (S20:179)

It follows the re-baseline protocol of S20 Appendix A: pre-registration, one evidence set, before and after in both flight models, a held-out run made once, misses pinned by name, a re-record table the owner signs, an independent re-run, and two reviewers for a re-baseline batch (S20 §8). It is the third of the four heavy and fleet runs the track allows (S20 §7, item 7). W-O spent two, the second on the owner's "ก" of 2026-12-01 (`HANDOVER-S20.md:261`).

The owner's earlier answers it rests on:
- D-51 "ทำพร้อมกัน" (`docs/DECISIONS.md:239`);
- coasts "ใส่เข้าไปด้วยเอาให้สมจริงที่สุด" (`:250`);
- the thrust law "ข" (`:251`);
- a vacuum engine lit in the air, "เอาทางที่ตามหลักฟิสิกส์ของจริงเลยครับ" (`:253`);
- the re-baseline's questions of 2026-10-18 (`:299-311`, `:318-326`), among them "11 ก": the fleet gate on the physical apsides in both flight models (`:326`);
- W-O's answers of 2026-11-29 that send work to W-L (`:840`, `:842`).

### 1.2 What it carries

| Seam | Item | Today | Moves onto | inv. |
|---|---|---|---|---|
| J2 in powered point-mass flight, coasts and orbit stepping | M-PHYSICS-023 (D-51) | central gravity in every point-mass step, Kepler coasts; J2 only in `stepOrbit` (never reached in the fleet: flights 4c, item 5) and the six-DOF | the base field's degree-2 term (question 4) | §1.1 |
| The `e >= 1` fallback of `propagateKepler` | M-PHYSICS-026, "1.ก" (`DECISIONS.md:840`) | a 10 s second-order chain, nine callers in the flight and the Launch map | `keplerUniversal` (PF-15) | §1.1 |
| Pads, heights and the air on WGS-84 | M-PHYSICS-024 (b) | a sphere: `groundPositionEci`, `eciToLatLon`, `enuFrame`, about 60 `… − R_EARTH` heights | the base's geodesy | §1.2 |
| Guidance on the geodetic vertical | M-PHYSICS-082, "10.ข" (`:325`) | radial `up` | `ellipsoidNormal`, `enuBasis` | §1.3 |
| The nozzle law with flow separation | M-PHYSICS-081 | `F_vac − (F_vac − F_SL)·p/P0` times the throttle, about 30 sites | a new flight module (parked `physics/nozzle.ts`, `data/nozzles.ts`) | §1.4 |
| Published exit areas | M-PHYSICS-083, "8." (`:323`) | implied by the thrust pairs | sourced data (question 11) | §1.5 |
| The Earth's angle and the Sun | PF-10, PF-11, PF-14 | `gmst` on UTC and `gmst0 + OMEGA_EARTH·t`; the almanac Sun | `gmst1982`, `sunState` | §1.6 |
| One LTAN convention | M-PHYSICS-028 | Launch true Sun, designer and Orbit mean Sun | a convention (question 3) | §1.7 |
| Long-term answers | M-PHYSICS-022 | the exponential table above 86 km | `src/astro/propagate` (question 8) | §1.8 |
| Historical checks on WGS-84 | M-PHYSICS-084, datum part (S20:183) | eight test files on a sphere | the seams above | §1.9 |
| The close-out | M-PHYSICS-085 | the answers "3.ก", "5.ก", "9.", "11 ก" of 2026-10-18 | — | §1.10 |
| Two silent fallbacks | PF-04 (`HANDOVER-S20.md:97`) | `sim/rendezvous.ts:262-268`, `rendezvous/plan.ts:125` | — | §1.12 |
| One definition per constant | M-PHYSICS-015, first (S20:185) | inv. §5 | — | §5 |
| `claude/pd-r41-s1` | R4.1, strings and a comment | — | — | §3.5 |
| The Orbit tools' last old functions | the anti-goal (S20:63), "3.ก" (`:842`) | `sunDirectionEci`, `gmst`, `eopAt`, `earthAngle`, `temeToItrf`, `ephemeris-series` | the base (question 7) | §1.6 |
| The change map and D-64 | S20:187-190 | no base path selects a flight check; `src/astro` not hashed | — (question 10) | §4.10-§4.11 |

### 1.3 What moves, and only through the re-record

Every flight the app computes moves (§5 has the measured list). Nothing is edited except from the signed re-record table, one row per pinned value (Appendix A, item 6).

**Must not move** (corrected after the measurements):

- **W-O's propagator reference** (`tests/eo-phy-6/ref/propagator.json`, `msis.json`) and the lifetime cases, **only if `src/physics/constants.ts` keeps its values.** The first draft said this held by construction. It does not: `tests/eo-phy-6/propagator.test.ts` builds its initial states from `MU_EARTH` and `R_EARTH` (`:39`, `:52-53`, `:69`). Changing `MU_EARTH` moves 9 of its cases (flights 4g). Under question 6's option ก it holds.
- **The base's own reference tests** (`tests/astro-*.test.ts`) and SGP4.
- **The Orbit figures checked against outside references:** passes (Skyfield), overflights, power, coverage, `kepler`, `maneuvers` and 18 of `eclipse.test.ts`'s cases. All of them passed with the base's functions swapped in (orbit 4h).
- **The THEOS-2 design record of the re-check fixture**, which the Sun swap leaves as it is (orbit 4h). **The fixture's two `class-power` design records move** under question 7's option ก; the first draft wrongly listed every design record here.
- **The DE441 table of the Apollo week** (S20:166).

### 1.4 What W-L leaves

- **The historical vehicles' re-derivation from sources:** realism work outside the four families (S20:183; question 9).
- **Phase 4**, the four families' ledgers, corrections and profile fits (S20 §5.5), which starts after W-L (S20:227). The other seventeen launchers are adjusted only as far as they need to meet the rows they meet today (S20 §6). The measurements show this already includes Angara-A5's kick (§2, item 3).
- **The throttle profiles under the new law** (M-PHYSICS-080, R4.3), and per-engine wall pressures as data appear ("7." (ค)).
- **The ascent atmosphere** stays US Standard 1976 (S20 §10); NRLMSIS 2.1 waits on its licence.
- **After W-O, outside both switches:**
  - the 11 % to 23 % gap between the two lifetime methods ("5.ก", `DECISIONS.md:844`);
  - `sat.dvMargin`'s own tolerance (`:878`);
  - feeding the Earth-orientation table to the Orbit tools.
- **OE-4's Lambert plan under J2.**

## 2. What the inventory and the measurements found that the row does not say

1. **The flight imports nothing of `src/astro` today** (inv. §2.1). Every seam is a new import into the six workers that fly. With the measured scratch implementation each of those workers loads 21.9 kB more (flights 4e).
2. **The old base is still called by the Orbit tools** (`sunDirectionEci`, `gmst`, `eopAt`, `earthAngle`, `temeToItrf`, `ephemeris-series`). PF-10's and PF-11's rows name these as superseded (S20:162-163), and the anti-goal says no second base remains after W-L (S20:63). So W-L moves some Orbit figures too. Measured (orbit 4h):
   - six tests move a value, two of them pins that compare with the old `gmst` by definition;
   - the size change is +94 B in all (`other chunks` unchanged to the byte);
   - the time is the cost: the base's Sun through `framesAt` on every call makes `d06-satellite-date`, `design-lessons` and `satellite-diagrams` 5 to 13 times slower and pushes five tests past vitest's 5 s.
3. **Fixes that the parked branch made beside the seams are needed on main** (flights 4c):
   - With J2 coasts and today's judging on the osculating ellipse, 12 of the 21 accepted rows end off target, 479 to 498 km against 500 ± 10.
   - Judging alone on the physical apsides (switch Gj) accepts only 5.
   - Today's own flights, read on the physical apsides (the gate the owner chose for both models, "11 ก"), pass on 8 of 27 rows. They are made circular under central gravity and then measured under J2.
   - On WGS-84 pads `angaraa5/leo/25` breaks up (46 kPa at T+200 s against 25.9 kPa today).
   - With the pad on the ellipsoid and the six-DOF ground contact still on the sphere (`rigid/debris-runtime.ts:119`), all 21 six-DOF flights break up at lift-off.
   - The branch's `73bf55e` (J2-aware planner and judging), `e028158` (cut-offs on the physical apsides), `52a2521` (plumb line and contact on the ellipsoid) and `ba4572d` (Angara-A5's kick, 4° to 3.5°) address each of these. That they suffice on main is not shown.
4. **The three WGS-84 codes are one code three times.** `orbit/applications.ts:30-48` is listed in inv. §5, though inv. §1.2 speaks of two modules. The two forward transforms are bit-identical. The base's and the flight's inverses agree with a 40-digit solution to 3.7e-9 m (refs 4f). Keeping only the base's loses nothing in accuracy. Its inverse costs 0.39 µs per call against 0.26 µs (flights 4d).
5. **The `e >= 1` fallback is never reached** in the 27 fleet rows, the placement and lesson flights or the Apollo run (0 of 64,283 calls; flights 4i). Replacing it moves nothing by itself. S20's PF-15 row (S20:167) still says W-O; the owner's "1.ก" moved it to W-L. `src/astro/base/kepler.ts` is in no chunk today and is in the `astro` rule only.
6. **Correction to the first draft: the flight's two Earth angles drift 0.25 m a day, not 4.15 m.** `OMEGA_EARTH` (7.2921159e-5 rad/s) and `gmst`'s rate (7.29211585531e-5) differ by 4.47e-13 rad/s, 0.25 m a day at the equator (refs 4a; flights 4g). The 7.53e-12 rad/s the first draft quoted is `OMEGA_EARTH − EARTH_ROTATION_RATE`. That compares a sidereal-time rate with the base's Earth-rotation-angle rate (`frames.ts:48`), rates of different kinds. Both of today's angles are GMST-82 on UT1 = UTC to 3.5 to 4.4 m on the 2026 dates measured. The base's `gmst1982` moves the flights by micrometres (switch S).
7. **Constants with two values** (flights 4g):
   - the GM, J2 (rescaled to `R_EARTH`) and the sidereal rate each move every flight by at most 0.17 m in an apsis and Apollo's entry interface by at most 0.03 s, but GM and the rate move all 27 hashes;
   - the station's 418/420 km and Apollo's TDB − UTC move no measured flight (the TDB swap moves Apollo's entry by 2 ms);
   - outside the flight, the three changed in `constants.ts` move 16 Orbit tests in 8 files (GM alone 15, J2 5, the rate 2);
   - the AU is one value written two ways.
8. **The size margins are already spent by the seams alone** (flights 4e). With the measured implementation (the general `fieldAcceleration` for J2), `other chunks` is 2,279.6 kB against 2,279.0 and `precache code` 11,223.3 against 11,223.0. The bundler splits `frames` (11.1 kB) and `egm2008-20` (10.6 kB) out of `propagate`. Not yet built: the nozzle code (69.1 kB before T-1, S20:153), its texts in three languages, a closed-form J2, and the three reports' changes together. `claude/pd-r41-s1` alone adds 73 B (orbit 4m).
9. **The Earth-orientation table is not loaded where the flight runs** (75 kB, S20-WO §7). UT1 = UTC costs 3.5 to 4.4 m on the 2026 dates measured. On other dates it is bounded by UTC's definition (up to about 420 m since 1972), not measured (refs 4a).
10. **Two records about the historical flights disagree.** The owner's "2.ก" of 2026-10-18 (`DECISIONS.md:306`) puts their re-derivation in the re-baseline; S20, approved later, keeps only the datum part in W-L (question 9).
11. **Lesson S2's navigation bound has two records** (`DECISIONS.md:322`): 1,000 m by "5.ก" of 2026-10-18, and 1,500 m on main by "IMU1 ก" (question 12).
12. **D-64's hash misses 143 of the 309 files the heavy and fleet suites reach** (orbit 4l). Among them:
    - `src/astro` (18) and `src/orbit` (38);
    - the job module behind every hashed worker entry, so an entry hashes a stub of imports;
    - `tests/flex-golden-harness.ts` and `tests/fleet-harness.ts`, which hold goldens and acceptance bands.
13. **The thrust law, measured** (refs 4j):
    - Today's law is 3.5 % to 13.1 % high at the minimum throttle on the pad against an independent evaluation with flow separation. The audit's "14–19 %" was against the attached law alone.
    - Vacuum engines lit at sea level fly 1.21 to 1.59 times the separated thrust.
    - The parked code matches an independent evaluation from the published formulas to 3.5e-5.
    - Twelve qualified ground-lit engines separate at full thrust with the plain criterion and need the branch's wall factor (Vulcain 2.1 2.53, YF-77 2.14, LE-7A 1.85, …), which the owner's "7." accepted.
14. **Launch's air and the lifetime model's disagree** above 200 km by geometric means of about 1/9 to 16, depending on solar activity, which Launch's table does not carry. Below 120 km the disagreement is mostly the datum: read at the WGS-84 height, the ratio is 0.74 to 1.57 at 86 to 120 km (refs 4k).
15. **Found in passing, reported and not changed:**
    - `tests/eclipse.test.ts:235` and `:295` take the Sun's rate without unwrapping its right ascension (orbit 4h);
    - main's Vulcan comment (`src/data/vehicles.ts:471-496`) is stale, and `claude/pd-r41-s1`'s is true of main (orbit 4m);
    - `soyuz21a/iss/50` ends off target today (refs 4b);
    - the two Falcon 9 placement flights' thrust jumps at T+64 s under the vertical switch, not explained (flights 4c).

## 3. The parked re-baseline branch: resume or redo

`claude/charming-archimedes-01p1h5-wip-rebaseline-snapshot`, head `5d942b45`, 30 commits on `0a7e69f6`. Main has 124 first-parent commits since. A dry merge conflicts in 8 files and auto-merges 13 more unread (inv. §3).

**Measured** (flights 4c):
- Its "before" column equals today's main on all 27 rows, to the table's digits.
- Its "after" columns do not follow from switching the seams alone. They include its companion changes.
- Its fleet Δv change (−15.0 to −17.5 m/s on average over 19 rows) is the same size as the all-seams scratch tree's −14.1 m/s, but differs row by row (Saturn V −58 against −8, Proton-M GTO +21 against −22). So it is a second witness, not a prediction to copy.
- What fails on main without its companions is now known: §2, item 3.

**The case against merging it as it is:**
- its geodesy (`geodeticFast` and the rest) is what PF-12 replaced;
- its J2 coasts use its own RK4 stepper;
- its tests were written beside its implementation;
- its size was measured before T-1;
- its guidance never reached the owner's "10.ข".

**The case for:**
- the nozzle module and 60 sourced engine entries (reviewed on 2026-10-18; matched by an independent evaluation to 3.5e-5, refs 4j);
- the four companion commits of §2, item 3, each now shown to be needed;
- its report, which lists what moved and why.

**The proposal** (question 1, unchanged): **port, not merge,** from a ledger of the 30 commits (plus the two of `…-wip-rb-instr` and the two of `claude/pd-r41-s1`). Each commit is marked one of three ways:
- *taken as it is*: the nozzle files and data, texts, and `claude/pd-r41-s1`, which moves no pinned value (39 of 39 tests pass with it, orbit 4m);
- *redone on the base* against references written first: every geodesy, J2 and guidance commit, with `73bf55e`, `e028158`, `52a2521` and `ba4572d` named;
- *dropped*: documents and plan tables.

## 4. Measurements made before the plan (2026-12-01)

Each item gives what was measured, the key numbers, the report section, and what was not measured. The budget was kept: point-mass flights in unit probes; the six-DOF hash file run once, alone; no heavy or fleet suite.

**4a. Today's seams against independent references** (refs 4a).
- *Pads:* 3.9 km (Kourou) to 24.6 km (Vostochny) from ERFA's points; 0.035° to 0.192° in direction.
- *Vertical:* the radial up is 0.16° to 0.19° from the ellipsoid normal at the Cape and Baikonur. The ascents fly 4.9 km (Cape) and 11.1 km (Baikonur) higher above the ellipsoid than they believe.
- *Earth's angle:* both of today's angles are within 0.143″ (3.5 to 4.4 m) of `gmst82` on UT1. They differ from `gst00b` by 7.9″ (244 m), the equation of the equinoxes.
- *Sun:* `sunDirectionEci` is within 0.0099° of the apparent Sun of date (1957 to 2049). The swap to the base's Sun moves it at most 0.0164°. The true Sun minus the mean Sun is −16.4 to +14.2 minutes over 2026.
- *Not measured:* any date outside 2026 for UT1 (no trusted UT1 reference before 1972); the Sun after 2049.

**4b. Four flights integrated again outside the app, open loop** (refs 4b).
- *The integrator is not the limit:* the app integrates its own model to 3 µm and 3e-9 m/s.
- *J2* at the last ascent cut-off: 1.8 to 2.1 km and 6.6 to 8.4 m/s. It moves Falcon 9's SECO-1 apoapsis by −16.4 km and the GTO's final apogee by −98 km. Over 45 to 100 min coasts it reaches 39 to 166 km.
- *Terms beyond C20:* 3 to 46 m and 0.04 to 0.18 m/s at the cut-offs (under 2.5 % of J2's effect); 0.3 to 1.2 km and 0.39 to 1.37 m/s at the end of the coasts.
- *The two sets of constants* (the field's against the flight's): 0.22 m.
- *Not measured:* the closed loop (4c gives that); the six-DOF.

**4c. How far the recorded flights move** (flights 4c). Switches: G (J2), W (WGS-84), V (vertical), S (sidereal time), and ALL (G, W, V and S together).
- Every switch moves all 27 fleet hashes; S moves the states by micrometres.
- Today's gate accepts 21 rows. It accepts G 9, W 20, V 21, S 21, ALL 8.
- Median Δ apogee of the circular rows under ALL: 8.3 km, the largest 76.8 km (Proton-M GTO).
- Δv left: −14.1 m/s on average under ALL.
- The placement flights move under G, W and V. Lessons fail: B1, A1, P1 under G; A1 under V; B1, P1 under ALL. Apollo's entry interface moves by at most 0.077 s.
- Under V the free node of the `leo` rows moves by a median of 7.3° (up to 13.1°); no gate reads it.
- The six-DOF hash file, once, on ALL: all 21 move and break up at lift-off (§2, item 3).
- *Not measured:* how far the six-DOF flights move once the contact is on the ellipsoid (that needs a second run of the file); the nozzle law, exits, LTAN, long-term answers and the guidance beyond the vertical (not switched); whether the branch's companion fixes suffice.

**4d. The cost** (flights 4d).
- *Per call against `gravityJ2`:* `fieldAcceleration(EGM2008_20, r, 2, 0)` 6.6×; degree 20 46×, 79× with a given frame turn, 123× with `framesAt` per call; base `geodeticFromEcef` 3.2×; `gmst1982` 0.7×; the parked nozzle law 0.7×.
- *Whole fleet:* ALL ×2.18. The general degree-2 term alone ×2.11; the same term in closed form (Gac) ×1.01.
- *Where the time goes:* the debris make 74 % of all force evaluations. Of the general term's extra time, 1.78 s of 2.64 s is the debris's stepping. Step counts do not change.
- *Not measured:* the heavy and fleet suites' times; Gac's size; a one-pass geodetic inverse.

**4e. The size** (flights 4e).
- ALL fails `other chunks` (+0.6 kB over) and `precache code` (+0.3 kB over); every `.js` and `.css` together grows by 917 B.
- `frames` and `egm2008-20` become their own shared chunks, and each flight worker loads +21.9 kB (S20's target for the flight core is 40 kB).
- *Not built:* Gac; the nozzle code; the combination with 4h's swap (+94 B, orbit 4h) and `claude/pd-r41-s1` (+73 B, orbit 4m).

**4f. The three WGS-84 codes** (refs 4f).
- Forward transforms bit-identical; inverses within 3.7e-9 m of a 40-digit solution; the sphere is 18 to 21 km off everywhere.

**4g. The constants with two values** (flights 4g).
- In the flights: at most 0.17 m.
- On the Orbit side: 16 tests in 8 files, among them W-O's propagator reference (9 cases, through GM).
- The first version's 20 tests in 10 files came from a wrong rate (K-ERA) and are superseded.
- *Not measured:* the station's height in the rendezvous flights that read it.

**4h. The Orbit tools' last old functions** (orbit 4h). Six tests move a value:
- `earth-orientation.test.ts:46` and `real-sky.test.ts:33`: 5e-10 to 9e-10 rad, pinned against the old `gmst` by definition;
- `eclipse.test.ts:140`, the β identity: 8.3e-5 rad;
- `eclipse.test.ts:296`, the worst GEO eclipse: it fails through its own unwrapped rate; the eclipse moved 0.03 s;
- `recheck.test.ts:232` and `:252`: the `class-power` records' power margin, depth of discharge and eclipse key move by 8e-4 %, −1e-3 % and −3.7e-4 min, outside their 1e-9 and 2e-4 tolerances.

The rest of the measurement:
- **The 0.45° case is not a tolerance.** `tests/eclipse.test.ts:209-223` pins the gap between two old functions it imports directly. It passes under the swap and has nothing to compare once both are deleted, so it is rewritten or retired.
- *Sizes:* `temeToItrf` within 1.07e-2 m; `geoRaan` in the packs unchanged at the stored three decimals.
- *Size:* +94 B.
- *Time:* the cost noted in §2, item 2.
- *Not measured:* a cheaper route to the Sun of date; the flight's and the displays' callers.

**4i. The `e >= 1` fallback** (flights 4i). Never reached (§2, item 5).

**4j. The thrust law and the exit areas** (refs 4j).
- The law: §2, item 13.
- Exit areas: **Raptor 2's was read from an FAA appendix** (report 2022-001P, exit radius 25.718 in): 1.3406 m², 32 % smaller than today's implied 1.974 m². The law then gives 2,364 kN at sea level against the catalogue's 2,300.
- For the F-1 and Vulcain 2.1 no primary exit size was found.
- *Not measured:* the law inside a flight.

**4k. Launch's air against the lifetime model's** (refs 4k).
- Densities: §2, item 14.
- *Decay from 200 to 400 km* (one-line model): Launch's table gives 0.16 to 0.52 of the lifetime model's days at low activity, 0.82 to 0.92 at moderate, 1.2 to 2.7 times at high.
- *Where Launch shows such a figure:* the in-flight `evt.reentry` and the debris readout.
- *Not measured:* other dates; how long the browser steps a flight in orbit.

**4l. What D-64 ought to hash** (orbit 4l): §2, item 12. The list hash at `d61d9654` is `ab021b97…a6`.

**4m. The small leftovers** (orbit 4m).
- `claude/pd-r41-s1` moves D-64's hash (`ab021b97…` → `f1b0066f…`) but no pinned value (39 of 39 tests pass), and adds 73 B.
- No flight reaches either PF-04 fallback today (96 planner solves, 62 transfer solves, the only unsolved one being the pinned forced case).
- *Not measured:* the fallbacks after the switch.

## 5. A proposed shape (the author's, open to correction)

- **The flight imports `src/astro/base` directly**, never `src/astro/propagate`. The guard `tests/propagator.test.ts:186` stays.
- **Gravity: J2 in closed form with the field's own GM, radius and C20** (Gac), a small addition to `src/astro/base/gravity.ts`. Its own reference: equal to `fieldAcceleration(EGM2008_20, r, 2, 0)` within 1e-13. It flies the same steps as the general routine at today's time (×1.01), and the debris take it too. Its size is to be measured first in Task 2.
- **Companion changes are part of the seams, not extras:**
  - the point-mass planner and judging on the physical apsides (the owner's gate, "11 ก"; the branch's `73bf55e`, `e028158`);
  - the six-DOF contact and the stack on the ellipsoid (`52a2521`);
  - Angara-A5's kick (`ba4572d`) or whatever 4c's successor shows is needed.
- **The Orbit tools' Sun of date by a cheaper route than `framesAt` per call** (for example one frame matrix per call site, or the precession alone). It needs its own bound against 4h's figures (0.0132° over 1990 to 2060), and the five tests that passed 5 s as its check.
- **One WGS-84 code, the base's.** `physics/geodesy.ts` and `orbit/applications.ts`'s copy go (S20:198).
- **The old modules are deleted when their last caller has switched** (`physics/gravity.ts`, `physics/geodesy.ts`, the sphere functions and `gmst`/`sunDirectionEci` of `orbital.ts`, the `e >= 1` branch, the superseded part of `orbit/earth-orientation.ts` and `ephemeris-series.ts`). The mean Sun of `orbit/kepler.ts` stays as a named convention.
- **The flight's frame is named, not changed:** the base's GMST-82 with UT1 = UTC keeps the TEME hand-off W-O assumed true by construction (refs 4a).
- **The change map widens in the same diff** (S20:187-190), `kepler.ts` included.

**Expected to move** (measured where marked; the pre-registration of Task 1 completes it):

| Expected to move | Where it is pinned | Measured |
|---|---|---|
| 27 point-mass fleet hashes; acceptance and apsides as 4c's per-switch table | `tests/d01-fleet-fingerprint.test.ts`; the fleet harness | yes (4c) |
| 21 six-DOF hashes, 6 flexible goldens | `tests/heavy/sixdof-fingerprint.test.ts`, `tests/flex-golden-harness.ts` | hashes yes; how far, no (contact) |
| Apollo | `tests/eo-phy-6/ref/apollo11.json` | yes (entry ≤ 0.077 s) |
| 3 placement flights | `src/lessons/assessment/flights.json` | yes |
| lessons B1, A1, P1 and the packs | `tests/lesson-packs.test.ts`, `public/lessons/packs/*` | yes |
| the re-check's flight records | `tests/fixtures/recheck/expected.json` | not separately |
| validation lists and rows; the parked report's other goldens; `integrator-convergence:102-133` | inv. §4.8-§4.9 | no |
| LTAN tests and the sun-synchronous rows' windows and nodes (option ก: about 1.2° on the fleet's date) | `tests/d06-satellite-launch.test.ts:40`, `:314`; `orbit-playground.test.ts:72-80`; lesson A2 | estimate (refs 4a) |
| PF-04 pins | `tests/rendezvous-transfer-fallback.test.ts:193` and the planner's new pin | — |
| Orbit (question 7 ก): six tests of 4h, the two `class-power` records, the 0.45° case retired or rewritten | 4h's table | yes |
| Orbit (only under question 6 ข): 16 tests in 8 files | 4g's table | yes |

| Must not move | Where it is pinned |
|---|---|
| W-O's propagator and lifetimes (under question 6 ก) | `tests/eo-phy-6/ref/propagator.json`, `msis.json`, `tests/fixtures/astro/propagate/lifetimes.json` |
| the base's references, SGP4 | `tests/astro-*.test.ts`, the SGP4 tests |
| passes, overflights, power, coverage, `kepler`, `maneuvers`, 18 eclipse cases | as 4h ran them |
| THEOS-2's design record | `tests/fixtures/recheck/expected.json` |

## 6. A proposed order of tasks

As in W-O:
- one branch (`claude/s20-wl`, from main), one pull request, and main never red between tasks;
- the track's seats: a reference author who never sees the implementation, an implementer who never edits a check or fixture, an independent reviewer, then the orchestrating session; two reviewers for the re-baseline batch;
- no bound loosened after a result is seen, and no timeout lengthened.

**Task 0, the ledger and the records** (orchestrating session).
- The ledger of §3.
- `claude/pd-r41-s1` merged before W-L's base commit if the owner agrees. It moves D-64's hash, so only before the base run. It also uses 73 of the 100 B left in `other chunks`.
- D-64's list widened if question 10 is ก (records only).
- The base commit and its green heavy and fleet run named.

**Task 1, the checks, written first** (reference author, large tier). References for:
- pads and plumb line (ERFA, 4a);
- the closed-form J2 (against the field);
- the Earth's angle (ERFA `gmst82`);
- the nozzle law (4j's evaluation, written again without the branch's code; it states whether the code is held to the wall-factor rule);
- coasts with `keplerUniversal`;
- a step-convergence case for the point-mass schedule with J2 coasts;
- point mass against six-DOF at zero angle of attack;
- the cheaper Sun of date against `framesAt`'s;
- M-PHYSICS-015's literal guard.

The pre-registration goes with them:
- the base commit;
- the per-switch predictions from 4c, re-measured on the implementation;
- the must-not-move list of §5;
- the held-out set;
- the deliberate breaks each check must catch.

**Task 2, the modules, not yet wired in** (implementer, large tier).
- Constants made one definition each, bit for bit, first (S20:185).
- The closed-form J2 in the base, with its size measured at once.
- The cheaper Sun of date.
- The nozzle module and data ported from the ledger.
- The fleet hashes still pass at hand-off.

**Task 3, the callers, seam by seam** (large tier for (b), (c) and (f); middle tier for the rest). One commit per group, in this order. After each group the 27 fleet rows are flown and compared with 4c's figure for that switch, and an unpredicted change stops the task (S20 §7, item 5).
- (a) sidereal time (S: micrometres);
- (b) geodesy, pads, heights and air, *with* the six-DOF contact on the ellipsoid and the Angara-A5 kick (W);
- (c) J2 and coasts *with* the planner and judging on the physical apsides (G), then the `e >= 1` branch;
- (d) the geodetic vertical and the rest of "10.ข" (V);
- (e) the Sun and the LTAN convention;
- (f) the thrust law and the exits;
- (g) the Orbit tools' last old functions;
- (h) the long-term answers;
- (i) the two PF-04 fixes, each from a failing test.

Then:
- the old modules are deleted and the change map widened;
- the six-DOF hash file is run once, alone (its run in 4c is spent and showed only the contact);
- the size is measured in a real build. The margins are spent by the seams alone, so **a ceiling raise under D-38 is certain**. It stops for the owner with the chunk-by-chunk table; `budgets.json` is not changed by a seat.

**Task 4, the re-baseline** (orchestrating session, then the owner). Appendix A in order:
1. the pre-registration committed before any run;
2. one heavy and fleet run, the track's third; after it, no file on D-64's list changes (`W-O-rerecord.md` §3);
3. the held-out run once;
4. misses pinned by name;
5. the close-out of M-PHYSICS-085;
6. the re-record and size tables to the owner.

Nothing merges before the owner signs.

**Size of the batch.** The ledger and 4c show at least four companion changes beside the seams. If one pull request cannot be reviewed near S20's 400-line guide (S20 §8), the plan comes back with a split that still re-records once. The first candidate to split out is the nozzle module, unwired and with identical output.

## 7. Questions for the owner

Option ก is the author's recommendation in each. Where the measurements changed a recommendation, the question says so.

**To be asked before the tasks are written** (their answers set the scope):

1. **The parked re-baseline branch.**
   - Measured: its "before" equals main on all 27 rows. Without its companion changes, 12 of 21 accepted fleet rows end off target, Angara-A5 breaks up, and all 21 six-DOF flights break up at lift-off. Its geodesy is already replaced, and 8 files conflict.
   - ก. Port its pieces onto main from a ledger: the nozzle code taken as it is; the geodesy, J2, guidance and the four companion commits (`73bf55e`, `e028158`, `52a2521`, `ba4572d`) redone on the base, with checks written first (recommended, unchanged).
   - ข. Merge it into main, fix the 8 conflicts, then replace its geodesy.

2. **What "fly the whole guidance in the geodetic frame" ("10.ข") covers.**
   - Measured, the vertical alone: every acceptance verdict holds. Lesson A1 fails its check. The free node of the low-orbit rows moves by a median of 7.3°; no gate reads it. Targeted nodes move 0.001° or less.
   - ก. The vertical rise, kick, stored pitch programmes, gravity-turn floors and azimuth holds on the geodetic vertical; PEG and IGM stay radial; the pitch readout uses the same vertical (recommended, unchanged; the readout was not measured).
   - ข. The same, with readouts left radial.
   - ค. Every local vertical in the flight, abort and return guidance included.

3. **One LTAN convention.**
   - Measured: Launch's true Sun is accurate to 0.013°. The two conventions differ by the equation of time: −4.1° to +3.6° of node over 2026, about 1.2° on the fleet's sun-synchronous date. Each choice re-records launch windows and nodes on the side that changes.
   - ก. The mean Sun everywhere. Launch changes; it is the convention sun-synchronous missions are specified in, and the one the designer and the Orbit tools use. One lesson text that says "true Sun" changes (recommended, unchanged).
   - ข. The true Sun everywhere. The designer and the Orbit tools change.

4. **Gravity in the flight.**
   - Measured: J2 moves an ascent by 1.8 to 2.1 km and 6.6 to 8.4 m/s. The terms beyond it add 3 to 46 m under thrust and 0.3 to 1.2 km over a 45 to 100 min coast. In fleet flying time, the base's general routine at degree 2 costs ×2.11, the same term in closed form ×1.01, and degree 20 costs 46 to 123 times J2 per call.
   - ก. J2 only, **in closed form with the field's own constants**, in the ascent, coasts and orbit of both flight models; the full field stays the Orbit propagator's (recommended; refined from "the base field's degree-2 term", because the general routine doubles the time).
   - ข. The full field in coasts and orbit, J2 under thrust. Worth it only if W-L's coast bounds are tighter than about 1 km at the next ignition.
   - ค. The full field everywhere.

5. **The Earth's rotation in the flight.**
   - Measured: the base's `gmst1982` with UT1 = UTC moves the flights by micrometres and ends the two-rate drift (0.25 m a day). UT1 = UTC costs 3.5 to 4.4 m on the 2026 dates measured; on other dates up to about 420 m by UTC's definition, not measured. Loading the table costs about 75 kB, where the size margins are already spent.
   - ก. The base's sidereal time with UT1 = UTC and no polar motion, at one rate, stated as a limit (recommended, unchanged).
   - ข. Load the Earth-orientation table into the flight, with a size raise under D-38.

6. **Earth constants with two values.**
   - Measured: in the flights they move at most 0.17 m. Moving `constants.ts` to the base's values re-records 16 Orbit tests in 8 files: GM 15 of them, W-O's propagator reference among them (9 cases); J2 5; the rate 2. The station's 418/420 km moves no flight measured.
   - ก. The field uses its own GM, radius and J2 inside the field only; `constants.ts` keeps its values, each defined once, with a guard naming each pair that differs and why (recommended, unchanged; now mainly because of GM, since the rate alone moves only 2 tests).
   - ข. One value each everywhere, with those 16 tests re-recorded.

7. **The old functions the Orbit tools still call.**
   - Measured: six tests move: two pins defined against the old `gmst`, the β identity, the GEO case through its own unwrapped rate, and two re-check design records by under 0.001 %. The size change is +94 B. With the base's Sun as first wired, three test files run 5 to 13 times slower.
   - ก. Switch them in W-L, with the moved figures in the same re-record table and a cheaper Sun of date as a task with its own bound (recommended, unchanged).
   - ข. A separate small switch after W-L, which leaves a second base in the code after W-L, against S20's anti-goal.

8. **"Long-term answers on the lifetime model."**
   - Measured: above 200 km Launch's air and the lifetime model differ by geometric means of about 1/9 to 16, depending on solar activity. Decay from 200 to 400 km under Launch's table takes 0.16 to 0.52 of the lifetime model's days at low activity, and 1.2 to 2.7 times at high.
   - ก. They are the lifetime and re-entry predictions, which Launch already gets from the lifetime model. The flight keeps its table for what it flies, labelled, and a check pins the two side by side. The in-flight re-entry event and the debris readout stay on the table (recommended, unchanged; the check can only pin a disagreement of up to these factors).
   - ข. The flight also flies NRLMSISE-00 above 86 km, in orbit and for debris. Its cost and size were not measured.

9. **The historical flights.** Nothing was measured for them.
   - ก. As S20 says: their checks are measured on WGS-84 with bounds unchanged, misses pinned by name, and the re-derivation from sources comes later (recommended).
   - ข. Re-derive them in W-L, as "2.ก" of 2026-10-18 said.

10. **D-64's hash.**
    - Measured: it misses 143 of the 309 files the heavy and fleet suites reach, among them `src/astro`, `src/orbit`, the job behind every hashed worker entry, and the two test harnesses that hold goldens and acceptance bands.
    - ก. Hash the reached-file list itself, made by a committed script, now, in a records-only pull request (recommended; **changed** from "add `src/astro` now", because `src/astro` is 18 of the 143).
    - ข. Add `src/astro` and `src/orbit` to the list of trees now.
    - ค. Add `src/astro` at W-L's pull request, as S20:190 says.

11. **Raptor 2's exit area** (new).
    - Read on 2026-12-01: an FAA appendix prepared for SpaceX (report 2022-001P) gives an exit radius of 25.718 in, 1.3406 m², 32 % below today's implied area. The law then gives 2,364 kN at sea level against the catalogue's 2,300 (+2.8 %). No primary exit size was found for the F-1 or Vulcain 2.1.
    - ก. Use the FAA figure for Raptor 2; keep the F-1 and Vulcain 2.1 as they are, with the reason recorded (recommended).
    - ข. Keep all three as they are until a manufacturer's figure is found.

12. **Lesson S2's navigation bound.** It needs no measurement and can be asked now.
    - ก. 1,500 m, as on main since "IMU1 ก" (recommended).
    - ข. 1,000 m, as "5.ก" of 2026-10-18 reads.

**To be asked with the implementation:**

13. **The size ceilings (D-38).** It is now known that a raise is needed. The scratch seams alone fail `other chunks` by 0.6 kB and `precache code` by 0.3 kB, and the nozzle code is still to come. The figure to sign waits for Task 3's build with the closed-form J2 and the nozzle code. The owner can be told now that the request will come.
14. **The held-out set.** This waits. W-L is now known to adjust the point-mass planner and judging and Angara-A5's kick, so the set has to be validation rows none of these adjustments was made to meet. Which rows those are follows from Task 3.
15. **The re-record table** itself, when the runs exist. Its shape is §5.

## 8. What this draft does not know yet

- **How far the 21 six-DOF flights move.** Their one run broke at lift-off on the contact. A second run of the file, in Task 3, is the first measure.
- **Whether the branch's companion changes suffice on main:** the planner and judging, the contact, and the kick. Only judging alone was tried, and it accepted 5 of 21.
- **The closed-form J2's size and its effect on the flights' numbers.** It was timed, not built.
- **The size with everything together:** the seams, the nozzle code and texts, the Orbit swap and `claude/pd-r41-s1` share under 1 kB of margin, and were measured only one at a time.
- **The nozzle law inside a flight:** how long engines run throttled low in thick air, and so what it moves.
- **The heavy and fleet suites' times.** Unit probes give ×2.18 for the general routine and ×1.01 for the closed form, on the fleet rows only.
- **A cheaper Sun of date** that keeps 4h's figures. Not tried.
- **UT1 − UTC on historical dates**, and the Sun after 2049.
- **The flight's own Sun and LTAN switch** (`mission.ts:189-192`): not flown.
- **How long the browser keeps stepping a flight in orbit after it ends** (question 8).
- **The PF-04 fallbacks after the switch.**
- **The station's height** in the rendezvous flights that read it.
- **Which heights of the about 60 `… − R_EARTH` sites are heights of a point** and which describe an orbit's shape (inv. §7).
- **The design of the geodetic guidance** beyond the vertical. It exists only as `guide-NOTES.md` on `claude/charming-archimedes-01p1h5`, not read.
- **Which validation rows were fitted** (`docs/FLIGHT-PROFILE-METHOD.md:21`), for the held-out set.
- **Why the Falcon 9 placement flights' thrust jumps at T+64 s** under the vertical switch.
