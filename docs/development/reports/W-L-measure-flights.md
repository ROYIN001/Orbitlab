# W-L: how far the recorded flights move, what it costs, and what it weighs (measurements 4c, 4d, 4e, 4g, 4i)

> **What this is.** Five of the measurements the draft work plan of W-L asks for before any bound is set ([S20-WL](../plan/S20-WL.md) §4, items 4c, 4d, 4e, 4g, 4i), made on 2026-12-01 on the plan branch at `b560f42f`, whose `src/` is main's `d61d9654` (the two commits since touch only `docs/`). It changes no file of the repository's source and decides nothing. One seat made it in throwaway worktrees outside the repository's tree; nothing was committed or pushed, `budgets.json` was not edited anywhere. The scripts, the probes (kept as `.ts.txt`) and the tables they print are in `tests/fixtures/astro/evidence/wl-flights/` (`tables.txt` is the full output; this page quotes it). Measurement and interpretation are kept apart: everything up to "What it suggests" is measured; that section and the last are the seat's reading.
>
> **Revised after an independent review (2026-12-01).** The review found that K-OMEGA compared unlike rates (`OMEGA_EARTH`, a sidereal-time rate, was set to the base's Earth-rotation-angle rate), that the one-constant Orbit runs were in no committed script and covered ten files, that the doubled flight time had no measured cause, and that some causes under 4c were inferred, not measured. This revision redoes K-OMEGA with the rate of the base's `gmst1982`, rescales K-J2 to `R_EARTH`, runs the 79 Orbit files on each constant alone and on the three together, instruments where a fleet flight's time goes, and reconstructs the dropped judging attempt; those runs are `revision.sh`, their output `revision.txt`, made on 2026-12-01 at `8c1cb97c` (its `src/` is `d61d9654`'s). Everything else is from the first runs (`run_all.sh`, `tables.txt`) and was not re-run, except today's tree, which was flown again and gave the same fleet, placement, lesson and Apollo numbers as in `tables.txt` (wall times aside).
>
> **One size margin for three reports.** This report's seams, the Orbit swap and `claude/pd-r41-s1` of [W-L-measure-orbit](W-L-measure-orbit.md), and the options of [W-L-measure-refs](W-L-measure-refs.md) (the nozzle law, the Earth-orientation table) all draw on the same budget margins of main at `d61d9654`: `other chunks` 0.1 kB and `precache code` 0.6 kB, under 1 kB between them. Each report measured its own change alone; the combination was not built or measured.
>
> **The budget kept.** Point-mass flights only, in single-worker probe runs and the unit files named below with `--maxWorkers=2`. The six-DOF hash file (`tests/heavy/sixdof-fingerprint.test.ts`) was run **once, alone**, on the all-together tree; no other heavy or six-DOF fleet suite was run. The revision added point-mass probe runs and five runs of the 79 Orbit unit files (`--maxWorkers=2`, one after another); no heavy or fleet suite.

## The questions

- **4c.** How far does each recorded point-mass flight move when the Launch seams switch onto the base, one at a time and together; do the fleet gate and its acceptance rows still pass; and do the parked re-baseline branch's numbers still hold?
- **4d.** What does one evaluation of each candidate function cost, and how much longer do whole flights take?
- **4e.** How much does the all-together tree add to the build, which chunk holds `src/astro/base/*` and the flight modules, and does `npm run budget` still pass?
- **4g.** What does each Earth constant with two values move when set to the base's value, and which Orbit tests move if `src/physics/constants.ts` changes?
- **4i.** How often is the `e >= 1` fallback of `propagateKepler` reached in the pinned flights and the Apollo run, and how far does `keplerUniversal` land from it there?

## How it was measured

### The scratch switches

Every switch is a text substitution made by `apply_seams.py` on a detached worktree of `b560f42f` (each substitution must match exactly once, so the script stops on a tree it was not written for). They are measurements, not the implementation: each is the smallest edit that moves one seam, and none brings the companion changes an implementation would need (they are the subject of several findings below).

| Switch | What it changes | Diff (src only) |
|---|---|---|
| **G** (J2) | point-mass ascent, orbit and debris accelerations (`sim/forces.ts`) on the base field's degree-2 term, `fieldAcceleration(EGM2008_20, r, 2, 0)` (EGM2008's own GM, radius and C20); the point-mass coast (`simulation.ts`, was `propagateKepler`) and the three point-mass coast forecasts of the burn planner (`sim/burns.ts`) on that field, RK4 in steps of at most 10 s | 4 files, +26/−8 |
| Ga | G's force model only; coasts and forecasts stay Kepler | 2 files, +19/−2 |
| Gb | G without the planner's forecasts (the coast flown on J2, forecast on Kepler) | 3 files, +21/−4 |
| **W** (WGS-84) | `groundPositionEci` by `ecefFromGeodetic` (the catalogue latitude taken as geodetic), `eciToLatLon` by `geodeticFromEcef`, every height of `simulation.ts` and `sim/forces.ts` and the six-DOF's air and wind height (`rigid/runtime.ts`) above the ellipsoid; the pad's Earth-fixed unit vector and a landed body's surface to match | 4 files, +30/−26 |
| **V** (vertical) | `AscentGuidance.update` takes East/North/Up from `enuBasis` at the geodetic latitude (vertical rise, kick, stored programmes, gravity turn); its closed loop stays radial; the attitude on the pad along the same normal | 3 files, +13/−5 |
| **S** (sidereal time) | `gmst(jd)` is the base's `gmst1982(jd2(jd))` with UT1 = UTC, and the flight's angle is that function at the clock's date (one rate) instead of `gmst0 + OMEGA_EARTH·t` | 2 files, +7/−7 |
| **ALL** | G, W, V and S together | 7 files, +75/−45 |
| K-GM, K-J2, K-OMEGA | `MU_EARTH` 3.986004418e14 → 3.986004415e14; `J2_EARTH` 1.08262668e-3 → 1.0826259362159724e-3 (−√5·C̄20 of EGM2008, which is given at EGM2008's radius 6,378,136.3 m, rescaled by (6,378,136.3/6,378,137)² to the `R_EARTH` 6,378,137 m that `gravityJ2` pairs it with); `OMEGA_EARTH` 7.2921159e-5 → 7.292115855306589e-5, the rate of the base's `gmst1982` (`frames.ts:250`), derived from its own coefficients as DS2R·(1 + B/(DJC·DAYSEC)) at J2000 (its t-terms add 1.1e-15 rad/s by 2026). `OMEGA_EARTH` is the rate of the flight's sidereal angle θ = gmst0 + `OMEGA_EARTH`·t (`simulation.ts:843`), so its counterpart is a sidereal-time rate | 1 file, ±1 line each |
| K-ERA, K-J2-EGM (first version) | the values the first version used: `OMEGA_EARTH` → 7.292115146706979e-5 (`EARTH_ROTATION_RATE`, the rate of the Earth rotation angle against UT1, not a sidereal-time rate: the review's finding) and `J2_EARTH` → 1.0826261738522227e-3 (C̄20 at EGM2008's own radius); kept so that `tables.txt`'s KOM and KJ2 rows can be reproduced | 1 file, ±1 line each |
| K-ISS420, K-ISS418 | the rendezvous target's 418 km (`rendezvous/station.ts:23`) → 420 km; `issRaanAt`'s 420 km (`mission.ts:157`) → 418 km | 1 file, ±1 line each |
| K-TDB | Apollo's TDB − UTC: the constant 39.75 s → the base's `time.ts` at each instant (TAI − UTC with the 1968–1971 drift, + 32.184 s, + the two-term TDB − TT), at its three uses | 2 files, +10/−4 |
| KCONST | K-GM, K-J2 and K-OMEGA together, revised values (for the Orbit test run only; `R_EARTH` was left at 6,378,137 m); the first version's KCONST had K-J2-EGM and K-ERA | 1 file, +3/−3 |
| Gj | G, and the planner judging and correcting on the physical apsides in point mass too (`judgedElements` and `finalPhysicalCorrection` of `sim/burns.ts` without their six-DOF condition): the first version's dropped judging attempt, reconstructed after the review | 1 more file, +2/−2 |
| Gac, T (4d, revision) | Gac: Ga with the degree-2 term in closed form (the formula of `gravityJ2`) at EGM2008's own GM, radius and C20, timed only. T: an instrument that changes no number, counting the force evaluations of `sim/forces.ts` by context and the steps and time of each `stepOnce` by the status it starts in | — |
| I, H6 | instruments that change no number: I counts the calls of `propagateKepler` and of its `e >= 1` branch and, at each branch call, the distance to `keplerUniversal`; H6 makes the six-DOF hash harness append what each flight did (`tests/flex-golden-harness.ts`, +11/−1) | — |

Each tree was proved by its own outputs: today's tree (`base`) gives all 27 recorded D01 hashes, the three stored placement-test flights to the last digit of every series, and Apollo's TLI ignition and entry interface bit for bit; the instrumented trees `I` and `IALL` give the same 27 hashes as their uninstrumented twins. The switches Ga and Gb, first made by hand, were rebuilt by the script and gave the same 27 hashes.

### The probes

- `fleet.test.ts.txt`: the 27 rows of `tests/d01-fleet-fingerprint.test.ts`, flown by `flyCase` with the same `FingerprintSampler`; per row the hash, the osculating apsides, the physical apsides of the next revolution (`physicalApsides`, the six-DOF gate's measure), inclination, node, every cut-off (`evt.meco`, `evt.seco`, `evt.parkingOrbit`, `evt.burnComplete`, `evt.targetOrbit`), propellant left in the launcher's stages, Δv left, max-Q, `acceptanceFailures` (today's gate) and the same band test on the physical apsides.
- `flights.test.ts.txt`: the three placement-test flights as `src/lessons/assessment/record.ts` flies them, with the largest change of each stored series against `flights.json`; and the point-mass worked solutions of the packs as `tests/lesson-packs.test.ts` flies them (B1, B2, A1, A2 solved and wrong, P1, P2, R1 solved and wrong, R2).
- `apollo.test.ts.txt`: Apollo 11 point mass from the pad to the entry interface, as `tests/eo-phy-6/apollo11.test.ts` flies it, against `ref/apollo11.json`.
- The pinned tests themselves were also run on each switch: `tests/lesson-packs.test.ts -t "each point-mass pack lesson"` and `tests/assessment-flights.test.ts`.

## 4c. How far the flights move

### Result in one table (the 27 fleet rows; maxima over the rows in orbit in both trees)

| Switch | Fleet hashes moved | Today's gate (21 of 27 today) | Median abs Δ osc. apogee, gated `leo` rows in orbit in both trees (16; 15 under W and ALL), km | Largest abs Δ osc. apogee, km (row) | Largest abs Δi, ° | Mean Δ(Δv left), 19 gated rows*, m/s (range) | Placement flights moved | Point-mass lesson tests failing | Apollo entry interface Δ, s |
|---|---|---|---|---|---|---|---|---|---|
| Ga | 27 | 21 | 0.11 | 12.0 (`protonm/gto/50`) | 0.0013 | −4.8 (−50 to +2) | 3 of 3 | not run | not run |
| Gb | 27 | **9** | 11.4 | 66.6 (`protonm/gto/50`) | 0.0018 | −6.3 (−53 to +6) | 3 of 3 | not run | not run |
| G | 27 | **9** | 7.5 | 90.7 (`protonm/gto/50`) | 0.044 | −9.3 (−53 to +6) | 3 of 3 | B1, A1, P1 | +0.077 |
| W | 27 | **20** | 0.24 | 3.6 (`protonm/gto/50`) | 0.0013 | −5.6 (−25 to +20) | 3 of 3 | none | +0.058 |
| V | 27 | 21 | 0.24 | 16.6 (`protonm/gto/50`) | 0.0018 | −1.3 (−16 to +5) | 3 of 3 | A1 | +0.070 |
| S | 27 | 21 | 0.000 | 6e-9 | 0.0000 | 0.0 | **0 of 3** | none | +0.006 |
| **ALL** | 27 | **8** | 8.3 | 76.8 (`protonm/gto/50`) | 0.028 | −14.1 (−28 to +2) | 3 of 3 | B1, P1 | −0.021 |

\* The 20 gated rows less `angaraa5/leo/25`, which breaks up under W and ALL (below). TLI ignition stays at 9,856.2 s in every tree. "Placement flights moved" counts the three flights whose series change at their stored four figures; `tests/assessment-flights.test.ts` fails on G, W, V and ALL and passes on S (not run on Ga and Gb).

**Every switch moves all 27 D01 hashes**, S included (S moves the states by micrometres: 6e-9 km at most in an apsis, 5e-8° in a node; the app's `gmst` and the base's `gmst1982` differ by 5.4e-10 to 7.9e-10 rad, 3 to 5 mm at the equator, at the three dates tried, `gmst.test.ts.txt`).

### What breaks, and why (what was measured, and what is read or inferred)

1. **J2 coasts with today's judging (Gb, G, ALL): 12 of the 21 accepted rows end off target.** The force model alone (Ga) keeps all 21. With the coast flown on J2, 12 circular `leo` rows (Falcon 9, Falcon Heavy, Vulcan, Ariane 64, Vega-C, Long March 3B/E, H-IIA, Long March 5, H3, PSLV-XL, Starship, Saturn V) end with `evt.offTargetOrbit`, their osculating apsides between 479 and 498 km and at least one of them more than 10 km below the 500 km target (median change against today: 11.7 km in perigee, 7.5 km in apogee under G), after re-planned trims (one to three more `evt.burnComplete` under Gb, two to five under G and ALL; the flight 862 to 5,928 s longer) and is judged on the osculating ellipse, which the simulation and `acceptanceFailures` both read for a point mass. Making the planner's forecasts J2 too (G against Gb) changes no verdict. A further attempt, judging on the physical apsides in point mass as the six-DOF does (`judgedElements` and `finalPhysicalCorrection` without their six-DOF condition), accepted 5 of 21 and was dropped. Its tree was not kept; it was reconstructed after the review as the switch Gj, which gives the same 27 hashes as the first run's output and accepts the same 5 rows (`soyuz21b/leo/50`, `electron/leo/50` and the three GTOs), on today's gate and on the physical apsides alike (`revision.txt`). The geostationary transfers keep their verdict but their apogee moves: `protonm/gto/50` −90.7 km (G), `soyuz21b/gto/50` +23.2 km.
2. **WGS-84 pads (W, ALL): `angaraa5/leo/25` breaks up** (measured): the flight reaches 46 kPa at T+200 s and ends in `evt.structuralFailure` (today: max-Q 25.9 kPa at T+91.5 s, orbit). In ALL it breaks up at T+251.5 s. Why was not measured. Inferred: W moves Plesetsk's pad 16.9 km inward and 17.4 km along the surface (the refs report's 4a), and the stored ascent then flies a different path through the air. The parked branch changed Angara-A5's kick from 4° to 3.5° (`ba4572d`, inv. §3); that the change answers this break-up is read from the branch, not flown here.
3. **The geodetic vertical (V)** keeps every verdict; the node of the `leo` rows, which no target fixes, moves by a median of 7.3° (up to 13.1°, `angaraa5/leo/25`); the two sun-synchronous rows, whose node is targeted, move 0.001° or less.
4. **The lesson tests** (run, not inferred): G fails B1 (Falcon 9 off target, 488 × 488 km), A1 (the planned 250 × 35,786 km answer now passes, where the test needs it to fail: the parked report's finding, `argon4-fu-rebaseline.md` "What fails") and P1 (the flight stops 69 km lower than today, 35,651 km against 35,721 km, so the textbook 1,436.07 min fails against the reached orbit's 1,429.2 min); V fails A1; ALL fails B1 and P1 (P1 43 km lower than today, 1,430.5 min). W and S pass all eight lesson tests.
5. **The physical-apsides reading of today's flights.** Judged by the gate's bands on the physical apsides, only 8 of the 27 rows pass today (21 on the osculating ellipse): most `leo` rows reach a lowest altitude of 478 to 489 km against 500 ± 10 km. This is today's code, not a switch. It is not something the flights do after insertion: the 27 flights step under central gravity throughout (with the instrument T, every one of their 2,254,472 force evaluations, debris included, was made with `useJ2 = false`, and no step went through `stepOrbit`'s J2 path; `revision.txt`; the refs report's 4b found the same in four flights), and each ends when it reaches its orbit. `physicalApsides` (`rigid/orbit-prediction.ts:126`) itself propagates one revolution under J2 from the final state, so the 8 of 27 is a J2 measure read on an insertion made circular under central gravity. (In the 14 gated `leo` rows other than Soyuz's, the lowest altitude lies 4.8 to 18.9 km below the osculating perigee; Soyuz-2.1b's lies 0.1 km above it. That a central-gravity circle runs lower under J2 is the reading; how each row's figure splits between that and the osculating ellipse's swing round a J2 orbit was not separated.)

### The all-together tree, row by row

Osculating apsides as today's gate reads them; physical apsides as `physicalApsides` reads them. Δ against today. The full table of every switch is in `tables.txt`.

| Row | Excl. | Status | Osc. pe × ap km (Δ) | Phys. pe × ap km | i° (Δ) | Node Δ° | First cut-off s (Δ) | Last cut-off s (Δ) | Propellant left kg (Δ) | Max-Q Pa (Δ) | Gate today |
|---|---|---|---|---|---|---|---|---|---|---|---|
| soyuz21a/leo/50 | arch. | orbit | 187.1 × 498.9 (−12.9, +1.0) | 187.1 × 507.7 | 51.600 (−0.001) | +0.754 | 490.95 (+0.34) | 490.95 (+0.34) | 3,841 (−31) | 38,352 (+26) | fail (excluded) |
| soyuz21b/leo/50 | | orbit | 499.9 × 505.3 (+3.0, +8.3) | 505.3 × 509.4 | 51.600 (0.000) | +0.644 | 853.55 (+9.91) | 3,567.68 (−35.49) | 3,361 (−77) | 37,024 (+71) | pass |
| protonm/leo/50 | cap. | failed | −2,096.0 × 172.1 | — | 51.602 | +0.463 | — | — | 17,317 (+48) | 38,567 (+3) | fail (excluded) |
| angaraa5/leo/50 | cap. | failed | −6,178.8 × 9.8 | — | 62.798 (−0.153) | +5.340 | — | — | 143,702 (+2,330) | 46,039 (+3) | fail (excluded) |
| falcon9/leo/50 | | orbit | 489.1 × 489.4 (−8.4, −9.5) | 472.8 × 489.4 | 28.611 (−0.001) | +12.164 | 510.66 (+0.25) | 4,546.23 (+1,321.64) | 7,765 (−106) | 22,318 (−35) | **fail**: off target |
| falconheavy/leo/50 | | orbit | 488.0 × 488.6 (−10.3, −10.7) | 471.7 × 488.6 | 28.611 (−0.001) | +11.473 | 537.14 (+0.46) | 4,494.11 (+1,225.07) | 16,054 (−222) | 23,220 (−46) | **fail**: off target |
| atlasv551/leo/50 | | orbit | 491.3 × 491.4 (−5.9, −5.8) | 475.7 × 491.3 | 28.612 (0.000) | +3.401 | 818.69 (+2.06) | 4,679.72 (+8.27) | 7,555 (−26) | 38,704 (−36) | pass |
| vulcan/leo/50 | | orbit | 486.0 × 498.0 (−14.2, −3.9) | 482.1 × 486.0 | 28.590 (−0.022) | +10.972 | 1,127.17 (+0.83) | 10,898.60 (+2,818.47) | 13,771 (−97) | 25,354 (−50) | **fail**: off target |
| ariane64/leo/50 | | orbit | 479.0 × 498.0 (−18.1, +0.9) | 478.3 × 479.8 | 5.299 (+0.010) | +1.305 | 816.70 (+1.28) | 9,445.48 (+5,895.66) | 15,713 (−168) | 47,858 (−51) | **fail**: off target |
| vegac/leo/50 | | orbit | 479.1 × 498.0 (−19.6, −0.8) | 478.5 × 479.7 | 5.296 (+0.007) | +0.951 | 332.32 (−0.01) | 9,112.90 (+5,928.34) | 641 (−15) | 43,277 (−53) | **fail**: off target |
| longmarch2d/leo/50 | arch. | orbit | 188.6 × 503.7 (−9.3, +4.6) | 188.6 × 503.3 | 41.008 (0.000) | −2.333 | 285.85 (+0.05) | 285.85 (+0.05) | 1,094 (−13) | 27,589 (−85) | fail (excluded) |
| longmarch3be/leo/50 | | orbit | 485.0 × 485.5 (−12.6, −12.3) | 468.6 × 485.5 | 28.499 (−0.001) | −2.096 | 639.38 (+1.32) | 4,257.53 (+878.85) | 6,632 (−59) | 26,124 (−33) | **fail**: off target |
| h2a202/leo/50 | | orbit | 485.8 × 486.3 (−11.8, −11.6) | 469.8 × 486.3 | 30.449 (−0.001) | −3.648 | 769.18 (+1.47) | 4,379.66 (+862.01) | 4,883 (−61) | 39,323 (−57) | **fail**: off target |
| longmarch5/leo/50 | | orbit | 483.1 × 498.1 (−14.1, +0.7) | 482.0 × 483.9 | 19.692 (+0.028) | +13.578 | 682.20 (+0.72) | 9,309.69 (+5,879.95) | 16,802 (−185) | 28,760 (+54) | **fail**: off target |
| h3/leo/50 | | orbit | 486.6 × 486.6 (−10.7, −10.9) | 470.6 × 486.6 | 30.450 (0.000) | −3.452 | 655.52 (+1.71) | 4,300.84 (+896.58) | 12,612 (−73) | 31,101 (−63) | **fail**: off target |
| pslvxl/leo/50 | | orbit | 480.8 × 498.1 (−16.2, +0.9) | 479.9 × 481.5 | 13.795 (+0.025) | +12.686 | 732.83 (+1.47) | 9,377.55 (+5,879.25) | 719 (−27) | 63,901 (−52) | **fail**: off target |
| electron/leo/50 | | orbit | 496.4 × 496.5 (0.0, 0.0) | 493.2 × 496.9 | 39.308 (−0.002) | +10.808 | 430.41 (+0.29) | 3,383.64 (−8.25) | 141 (0) | 39,776 (−21) | pass |
| starship/leo/50 | | orbit | 487.3 × 487.9 (−11.5, −13.6) | 470.5 × 487.9 | 26.045 (−0.002) | +11.835 | 487.74 (+0.24) | 4,546.55 (+1,329.27) | 123,485 (−1,336) | 26,232 (−44) | **fail**: off target |
| sputnik8k71ps/leo/50 | arch. | orbit | 188.0 × 503.8 (−11.3, +2.4) | 188.0 × 511.2 | 51.596 (0.000) | +0.464 | 284.71 (+0.02) | 284.71 (+0.02) | 600 (−6) | 40,304 (+15) | fail (excluded) |
| vostok8k72k/leo/50 | arch. | orbit | 186.8 × 497.5 (−13.2, 0.0) | 186.8 × 506.8 | 51.600 (0.000) | +0.410 | 597.80 (−1.09) | 597.80 (−1.09) | 2,725 (+20) | 37,569 (+55) | fail (excluded) |
| saturnv/leo/50 | | orbit | 487.1 × 487.4 (−10.4, −10.5) | 470.8 × 487.4 | 28.657 (−0.001) | +13.885 | 733.83 (+0.29) | 4,577.31 (+1,101.05) | 53,635 (−253) | 29,168 (−26) | **fail**: off target |
| protonm/gto/50 | | orbit | 249.8 × 35,657.8 (−0.2, −76.8) | 249.9 × 35,657.8 | 51.599 (−0.001) | −0.276 | 574.60 (−0.05) | 41,246.13 (+112.89) | 4,321 (−71) | 38,760 (+1) | pass |
| soyuz21b/gto/50 | | orbit | 249.9 × 35,744.5 (+0.2, +27.6) | 249.1 × 35,744.5 | 51.600 (0.000) | +0.795 | 557.97 (+0.75) | 19,735.12 (−5.24) | 1,951 (+3) | 37,160 (+73) | pass |
| ariane64/gto/50 | | orbit | 236.7 × 35,717.9 (−0.9, −0.4) | 236.6 × 35,542.6 | 5.288 (−0.001) | +1.891 | 792.07 (+1.01) | 7,098.23 (−0.36) | 7,166 (−25) | 48,408 (−51) | pass |
| vegac/sso/50 | | orbit | 594.8 × 595.0 (−4.5, −4.5) | 588.9 × 595.0 | 97.800 (+0.013) | +0.036 | 338.76 (−0.07) | 3,258.09 (+45.37) | 647 (0) | 43,543 (−45) | pass |
| pslvxl/sso/50 | site | orbit | 591.4 × 591.5 (−5.9, −6.1) | 584.8 × 591.4 | 97.799 (+0.011) | +0.052 | 692.46 (+0.74) | 3,539.39 (+53.58) | 935 (−1) | 64,271 (−56) | pass (excluded) |
| angaraa5/leo/25 | | **failed** | −5,431.5 × 23.0 | — | 62.799 (−0.176) | +5.691 | — | — | 107,137 (+89,332) | 26,659 (+781) | **fail**: break-up at T+251.5 s |

### The placement flights and the lesson flights on the all-together tree

| Flight | Status | Osc. pe × ap km (Δ) | i° (Δ) | Node Δ° | Last cut-off s (Δ) | Propellant left kg (Δ) | Max-Q Pa (Δ) | Verdict event | Largest change of a stored series (at) |
|---|---|---|---|---|---|---|---|---|---|
| assessment f9-leo | coast | 195.0 × 497.6 (−4.9, −0.9) | 28.613 (+0.001) | +12.427 | 506.03 (+0.23) | 9,783 (−66) | 22,412 (+30) | — | thrust 2,019 kN (T+64), gLoad 0.523 (T+64), alt 0.7 km (T+332), pitch 1.21° (T+332) |
| assessment f9-leo-engine-out | coast | 194.8 × 499.2 (−4.9, +0.6) | 28.613 (+0.001) | +12.314 | 515.60 (+0.16) | 9,389 (−75) | 22,412 (+30) | — | thrust 2,019 kN (T+64), vInertial 18 m/s (T+516) |
| assessment soyuz-iss | burn | 187.0 × 247.1 (−12.9, −0.8) | 51.639 (−0.002) | +0.747 | 525.03 (+0.75) | 0 (0) | 38,190 (+52) | — | vInertial 18 m/s (T+528), thrust 13.4 kN (T+528), alt 1.5 km (T+316) |
| lesson B1 | orbit | 487.9 × 488.9 (−10.7, −12.5) | 28.610 | +12.127 | 4,542.97 (+1,320.15) | 9,152 (−98) | 22,412 (+30) | off target 488/489 | |
| lesson B2 | orbit | 419.9 × 427.1 (+2.0, +9.1) | 51.640 | +0.591 | 3,375.36 (+29.52) | 0 | 38,190 (+52) | on target 420/427 | |
| lesson A1 / R2 | orbit | 246.7 × 35,733.6 (−4.7, +16.7) | 28.613 | +12.326 | 549.44 (+0.24) | 2,658 (−35) | 22,583 (−34) | on target 247/35,732 | |
| lesson A2 / R1 (solved and wrong) | orbit | 594.8 × 595.0 (−4.5, −4.5) | 97.800 (+0.013) | +0.036 | 3,258.09 (+45.37) | 647 | 43,543 (−45) | on target 595/595 (wrong: off target) | |
| lesson P1 | orbit | 35,677.7 × 35,677.7 (−43.0, −43.0) | 0.000 | −23.070 | 59,368.54 (−21,091.51) | 1,486 (+1,486) | 38,815 (−5) | on target | |
| lesson P2 | orbit | 550.1 × 553.0 (+2.5, +2.6) | 52.941 (−0.059) | −0.157 | 3,330.47 (+78.73) | 2,171 (+76) | 22,248 (+13) | on target 550/553 | |

The large thrust and g-load changes of the two Falcon 9 flights are at one sample, T+64 s; V alone gives the same (2,020 kN at T+64). Why that sample jumps was not looked into.

### The six-DOF hash file, once, on the all-together tree

**All 21 rows moved, and all 21 flights break up at lift-off** (measured): `evt.liftoff`, `evt.aeroEnvelopeExceeded` and `evt.impact` within 0.01 s of each other, between T+0.01 s and T+0.17 s (the file ran in 3.6 s). The cause was not measured; read from the code, it is most likely in the scratch switch: the six-DOF ground contact (`rigidContactMetrics`, `rigid/debris-runtime.ts:119`) measures clearance as `|point| − R_EARTH − elevation`, a sphere, while W puts the pad on the ellipsoid, so the stack starts below the contact's ground at every site (even at Kourou the ellipsoid lies about 0.18 km inside the sphere: 21.4 km × sin² 5.2°, by hand). This is the parked branch's finding for lesson S2 ("a level pad, the vertical rise on the plumb line, contact against the normal", its report's `efe26e9`, `3c6f083`, `19eb5da`; `52a2521` "ground contact on the ellipsoid" on the snapshot, inv. §3.2), now on every vehicle. The run was spent; **how far the 21 six-DOF flights move was not measured** (below).

### Against the parked branch

The parked tables (`origin/claude/charming-archimedes-01p1h5`, `handover/2026-10-17b|2026-10-18/rebaseline-probes/fleet-*.tsv`, 222 rows each) were read for the 27 D01 rows.

- **Today equals the parked base on all 27 rows** (perigee, apogee and inclination to the table's digits, Δv left to the metre per second), against both `fleet-base.tsv` (2026-10-17b) and `fleet-base3.tsv` (2026-10-18). The branch's "before" column stands, as inv. §4 found for the hashes.
- **The branch's "after" columns do not follow from the seams alone.** Its workstream 1 (`fleet-ws1.tsv`: J2, WGS-84 and J2 coasts with its J2-aware planner and its gate on the physical apsides, `73bf55e`; whether the table was measured with the Angara-A5 kick of `ba4572d` was not checked, though `angaraa5/leo/25` reaches orbit in it) accepts 21 of 27, as its base; the same 19 gated rows lose 17.5 m/s of Δv on average (−58 to +21); `fleet-branch3.tsv` (`f157546`, with the nozzle law) 15.0 m/s. This measurement's ALL accepts 8 of 27 on today's gate and 6 on the physical apsides, and loses 14.1 m/s (−28 to +2) over the same 19 rows. Row by row they differ: Saturn V −58 (branch) against −8 (here), Atlas V −43 against −6, Proton-M GTO +21 against −22.

## 4d. What it costs

### One evaluation (median of three runs of nine batches of 4,000 calls each; µs per call; `bench.test.ts.txt`)

| Function | µs | × `gravityJ2` |
|---|---|---|
| `gravity` (central), `physics/gravity.ts` | 0.055 | 0.5 |
| `gravityJ2`, `physics/gravity.ts` | 0.121 | 1.0 |
| `fieldAcceleration(zonalField(MU_EARTH, R_EARTH, [J2_EARTH]), r)` | 0.633 | 5.2 |
| `fieldAcceleration(EGM2008_20, r, 2, 0)` (G's term) | 0.804 | 6.6 |
| `fieldAcceleration(EGM2008_20, r, 20, 20)`, no turn | 5.53 | 46 |
| the same, turned by a given matrix (M·r, then Mᵀ·g) | 9.61 (runs 6.9 to 9.7) | 79 |
| `framesAt(utc, zero EOP)` alone | 9.35 | 77 |
| 20 × 20 with `framesAt` computed for the call | 14.9 | 123 |
| height on the sphere, `|r| − R_EARTH` | 0.049 | 0.4 |
| geodetic height, `physics/geodesy.ts` (Bowring, two passes) | 0.262 | 2.2 |
| latitude and height, `physics/geodesy.ts` `geodetic()` | 0.263 | 2.2 |
| latitude, longitude and height, base `geodeticFromEcef` (iterated to the last bit) | 0.389 | 3.2 |
| `gmst(jd)`, `physics/orbital.ts` | 0.037 | 0.3 |
| `gmst1982(jd2(jd))`, base | 0.081 | 0.7 |
| `propagateKepler`, 10 s, elliptic | 0.648 | 5.3 |
| `keplerUniversal`, 10 s | 0.351 | 2.9 |
| one RK4 step of 10 s on G's term (four evaluations) | 6.38 | 53 |
| `engineThrust` (today's law), Merlin 1D | 0.026 | 0.2 |
| `engineThrustAt` (the parked branch's nozzle law, `5d942b45`), Merlin 1D, level 1 / 0.5 | 0.082 / 0.076 | 0.7 / 0.6 |

The machine was shared; a fourth run made under the load of the Orbit test run is in `tables.txt` and not used. The row with the turn by a given matrix differs from the row without it by more than two matrix products cost; its runs were bimodal (6.9 and 9.6 µs), so its figure is less certain than the others.

### Whole flights

The 27 fleet rows, flying time only (the probe's own `performance.now()` around `flyCase`, fingerprint sampling included), three rounds through every tree:

| Tree | Seconds (3 rounds) | Median | × today |
|---|---|---|---|
| today | 2.91, 2.88, 2.98 | 2.91 | 1.00 |
| Ga | 5.95, 5.97, 5.83 | 5.95 | 2.04 |
| Gb | 5.98, 4.97, 5.11 | 5.11 | 1.76 |
| G | 5.64, 5.14, 5.61 | 5.61 | 1.93 |
| W | 3.59, 3.63, 3.78 | 3.63 | 1.25 |
| V | 3.00, 3.25, 3.22 | 3.22 | 1.11 |
| S | 3.06, 2.85, 2.94 | 2.94 | 1.01 |
| ALL | 6.77, 6.36, 6.31 | 6.36 | 2.18 |

Today against ALL, per flight (three alternating runs; the full table is in `tables.txt`): the 27 fleet rows 2.86 s → 6.42 s (×2.24, per row ×1.12 to ×4.20 except `angaraa5/leo/25`, which breaks up early, ×0.27); every probe flight together, the lessons, the placement flights and Apollo included, 7.37 s → 12.49 s (×1.70); the longest coast, lesson P1 to GEO, 269 → 549 ms (×2.04); Apollo pad to entry interface 3.06 → 3.46 s (×1.13). Under ALL the flights also fly differently (the off-target rows re-plan and fly up to 5,928 s longer), so these ratios mix the cost per step with the length of the flight.

### Where the time goes (revision, after the review)

The first version doubled the fleet's time with Ga and gave no measured cause. Measured again (`revision.sh`, stage `time`; machine idle apart from this run, so today's figure is lower than above): the 27 rows on today's tree, Ga and Gac, uninstrumented, three alternating rounds; then the same three trees with the instrument T, three rounds.

| Tree | 27 rows, s (3 rounds) | Median | × today | Per row, ms more than today |
|---|---|---|---|---|
| today | 2.37, 2.49, 2.34 | 2.37 | 1.00 | — |
| Ga (`fieldAcceleration(EGM2008_20, r, 2, 0)`) | 5.29, 5.00, 4.89 | 5.00 | 2.11 | +97 |
| Gac (the same term in closed form) | 2.40, 2.42, 2.14 | 2.40 | 1.01 | +1 |

With the instrument (the 27 rows together; steps and evaluations are the same in every round, milliseconds are medians of three; each instrumented tree gives its uninstrumented twin's 27 hashes):

| Phase | Steps, today / Ga | Force evaluations, today / Ga | ms today | ms Ga | ms Gac |
|---|---|---|---|---|---|
| ascent | 135,390 / 127,198 | 541,560 / 508,792 | 1,468 | 2,153 | 1,333 |
| burn | 10,041 / 10,398 | 40,164 / 41,592 | 76 | 153 | 81 |
| coast | 9,418 / 8,451 | 4,548 / 2,252 | 44 | 68 | 39 |
| orbit (engine tail-off, flown by `stepFlight`) | 100 / 100 | 400 / 400 | 1 | 2 | 1 |
| prelaunch | 2,737 / 2,737 | 0 / 0 | 7 | 7 | 7 |
| debris (`stepDebris`: spent stages and fairings until they land) | — | 1,667,800 / 1,577,232 | 819 | 2,596 | 743 |
| the rest of each step (angle, derived state, scheduled actions, sample) | — | — | 169 | 194 | 160 |
| outside `stepOnce` (the step size, the fingerprint sampler, the loop) | — | — | 94 | 151 | 113 |
| **all** | | **2,254,472 / 2,130,268** | **2,678** | **5,323** | **2,477** |

**The extra time is the cost of each force evaluation, two thirds of it in the debris.** Ga takes 6 % fewer steps and evaluations than today, not more; Ga and Gac take the same steps and evaluations in every one of the 27 rows; and Gac, whose only difference from Ga is the formula of the degree-2 term, is back at today's time. Of Ga's 2.64 s more than today (98 ms a row), the debris's stepping takes 1.78 s and the vehicle's ascent 0.69 s; the debris make 74 % of all evaluations in both trees (sub-steps of at most 0.5 s below 60 km and 2 s above for each piece not in orbit, `sim/debris.ts:737-739`). Per evaluation, the step's work rises from 1.07 µs to 2.34 µs, 1.27 µs more, against the 0.75 µs that the micro-benchmark gives for one call (0.804 against 0.055 µs); the rest of the difference was not attributed. Per row the share varies with the pieces dropped: `pslvxl/sso/50` (11 pieces) 106 → 352 ms, of which debris 47 → 235 ms; `falcon9/leo/50` (3 pieces) 73 → 123 ms (round 1, `revision.txt`). Not instrumented: the placement and lesson flights, Apollo and the all-together tree.

## 4e. The size

`npx vite build` and `npm run budget` on today's tree (main's `src`) and on ALL; the whole tables are in `tables.txt`.

| Group | Today kB | ALL kB | Ceiling kB | ALL's result |
|---|---|---|---|---|
| `index-*.js` | 2,115.8 | 2,115.9 | 2,151.5 | ok |
| `other chunks` | 2,278.9 | **2,279.6** | 2,279.0 | **FAIL, +0.6** |
| `precache code` | 11,222.4 | **11,223.3** | 11,223.0 | **FAIL, +0.3 (code ceiling)** |
| `precache` | 12,341.2 | 12,342.1 | 12,622.0 | ok |
| `flight.worker-*.js` and the other eleven worker stubs, `ru-*.js`, `th-*.js`, every other group | | the same to the table's 0.1 kB | | ok |
| initial load (reported only) | 3,824.6 | 3,825.4 | — | — |

Today's build passes (`bundle budget: ok`); ALL's fails on two groups. In bytes, every `.js` and `.css` together grows by **917 B**; by chunk: `simulation` +249, `index` +96, `sw.js` +77, `disposal` +40, `reentry` +39, `recheck` +37, `profile-menu` +35, `lifetime-altitude` and `lifetime.worker` +34 each, `reentry-job` +24, `coverage` +5, `kepler` +1, `mission` −1, `orbital` −28; and the base moves house: `propagate` −20,789 B, `geodesy` (583 B) gone, two new shared chunks `frames` (11,051 B) and `egm2008-20` (10,596 B).

Gac was not built: a closed-form degree-2 term would import only the field's constants from `egm2008-20`, not `fieldAcceleration`, so its chunks would split differently from ALL's; its size is not known.

**Which chunk holds what** (builds with source maps):

| Module | Today | ALL |
|---|---|---|
| `astro/base/frames.ts`, `time.ts`, `nutation-2000b.ts` | `propagate` | `frames` |
| `astro/base/geodesy.ts` | `geodesy` | `frames` |
| `astro/base/gravity.ts`, `egm2008-20.ts` | `propagate` | `egm2008-20` |
| `astro/base/sun-moon.ts`, `sun-moon-tables.ts` | `propagate` | `propagate` |
| `astro/base/kepler.ts` | in no chunk (no `src` caller) | in no chunk |
| `physics/simulation.ts`, `gravity.ts`, `geodesy.ts`, `guidance.ts`, `integrator.ts`, `sim/forces.ts`, `sim/burns.ts` | `simulation` | `simulation` |
| `physics/orbital.ts`, `constants.ts` | `orbital` | `orbital` (now importing `frames`) |
| `physics/mission.ts`, `vehicle.ts` | `mission` | `mission` |

**What the flight's workers load** (the static import closure of each worker entry): `flight.worker` 579,951 B → 601,818 B (**+21,867 B**: `frames` and `egm2008-20` added); `tune`, `monte-carlo`, `ratings`, `readiness` the same +21,867 B each; `recheck` +617 B (it already loaded `propagate`).

## 4g. The constants with two values

One constant at a time; the 27 fleet rows, the placement and lesson flights, and Apollo. Distances here in metres.

| Switch | Fleet hashes moved | Largest abs Δ osc. pe / ap of the fleet, m | Gate | Placement flights moved | Lesson flights, largest abs Δ pe / ap, m | Apollo entry interface Δ s; state at it, Δ km |
|---|---|---|---|---|---|---|
| K-GM | 27 | 0.023 / 0.118 | 21, unchanged | 1 of 3 (f9-leo, pitch 0.01° at T+12) | 0.16 / 0.16 | −0.031; 0.169 |
| K-J2 (rescaled to `R_EARTH`, revision) | 2 (`vegac/sso/50`, `pslvxl/sso/50`) | 0.167 / 0.164 | 21 | 0 | 0.15 / 0.15 | +0.009; 0.045 |
| K-OMEGA (the rate of `gmst1982`, revision) | 27 | 0.015 / 0.060 | 21 | 1 of 3 (f9-leo, pitch 0.01° at T+16) | 0.08 / 0.08 | +0.011; 0.054 |
| K-J2-EGM (first version: C̄20 at EGM2008's radius) | 2 (the same) | 0.114 / 0.112 | 21 | 0 | 0.10 / 0.10 | +0.008; 0.035 |
| K-ERA (first version: `EARTH_ROTATION_RATE`, the wrong counterpart) | 27 | 0.248 / 1.010 | 21 | 1 of 3 (f9-leo, pitch 1e-5° at T+456) | 1.37 / 1.37 | −0.009; 0.042 |
| K-ISS420, K-ISS418 | 0 | 0 | 21 | 0 | 0 | 0 (bit for bit) |
| K-TDB | 0 | 0 | 21 | 0 | 0 | −0.002; 0.016 |

The rows K-J2 and K-OMEGA are from the revision (`revision.txt`), the others from the first runs (`tables.txt`, where K-J2-EGM and K-ERA are labelled KJ2 and KOM). With the right counterpart the rotation rate changes by 4.47e-13 rad/s, not 7.53e-12, and moves the fleet about a seventeenth as far (at most 0.06 m in an apsis); every hash still moves. The rescaled J2 moves the same two sun-synchronous rows by up to 0.17 m. The Apollo state is compared at each run's own entry step, so its Δ includes the shift in time. For K-TDB, the base's TDB − UTC computed by hand from the base's formulas (the 1968 row of the drift table and `tdbMinusTt`) runs from 39.747 s at launch to 39.768 s eight days later, −2.8 ms to +18.0 ms from the constant 39.75 s.

**The Orbit unit tests** (the change map's `orbit` rule, 79 files, 971 tests, `--maxWorkers=2`, 217 to 236 s a run), revised: each constant alone and the three together, all 79 files every time (`revision.sh`, stage `orbit`; the first version ran the 79 files only on its KCONST and one constant at a time only on the ten files that failed there, by hand). Today's tree: 971 of 971 pass.

| Tree | Tests failing | Files |
|---|---|---|
| K-GM | 15 | 7 |
| K-J2 (rescaled) | 5 | 4 |
| K-OMEGA (`gmst1982`'s rate) | 2 | 2 |
| KCONST, the three together | **16** | **8** |
| any one of the three alone | 17 | 8 |

| File, test | KCONST | GM | J2 | Ω | Assertion |
|---|---|---|---|---|---|
| `eo-phy-6/propagator.test.ts`, 9 of its 12 cases | fail | fail | — | — | bit-for-bit records of W-O's propagator; it moves through the test's own initial states (`MU_EARTH`, `R_EARTH` imported at `:39`), not through `src/astro/propagate`, which imports nothing of `src/physics` |
| `eo-phy-6/apollo11.test.ts` | fail | fail | fail | fail | bit for bit |
| `kepler-elliptic-pin.test.ts` | fail | fail | — | — | `H(1)`: 25,241,661.82 against the pinned 25,241,662.05 |
| `orbit-playground.test.ts`, framing | fail | fail | — | — | y 6,478,137.000000001 against 6,478,137 |
| `d06-disposal.test.ts`, "zero for no change" | fail | fail | — | — | 9.1e-13 against +0 |
| `eclipse.test.ts`, worst GEO eclipse | fail | fail | fail | — | 0.3618 (KCONST and J2), 0.3170 (GM) against ≤ 0.3 |
| `recheck.test.ts`, the check in Node | fail | fail | fail | fail | KCONST and GM: THEOS-2's `dv` 31.8939662 / 31.8939667 against 31.8939666 ± 3.2e-8; J2: counts match 2, borderline 1, differs 3 against 3, 2, 1; Ω: the rechecked numbers of a flight record in their last digits (`dvLeft` 1,725.199846621 → 1,725.199849036 m/s), statuses unchanged |
| `recheck.test.ts`, without the instructor's file | — | — | fail | — | two statuses `borderline`, `match` become `differs` |
| `lesson-packs.test.ts`, each file what its source writes | fail | — | fail | — | `ipst-basic` text differs |

The first version's failures of `d07-coverage.test.ts` and `d07-trades.test.ts` (three tests), and its Ω failures of the lesson pack and of the second re-check test, came from K-ERA, the wrong rate; with `gmst1982`'s rate they pass. One test fails with a constant alone and not with the three together (the re-check without the instructor's file, J2 alone). The first version's figures (20 tests in 10 files on its KCONST) are in `tables.txt`.

## 4i. The `e >= 1` fallback of `propagateKepler`

Counted with the instrument I (`selfcheck.test.ts.txt` shows it sees a hyperbolic call and not an elliptic one):

| Flights | Calls of `propagateKepler` | Calls of its `e >= 1` branch |
|---|---|---|
| the 27 fleet rows, today | 12,740 | **0** |
| the three placement flights and ten lesson flights, today | 10,042 | **0** |
| Apollo 11, pad to TLI ignition / TLI to entry interface, today | 0 / 41,501 | **0** |
| the same on the all-together tree (coasts no longer call it) | 4,598; 3,184; 0 / 41,510 | **0** |

**The branch is never reached in any pinned flight measured here**, so there is no distance to `keplerUniversal` to report in them; replacing the branch moves none of these values by itself. (PF-15 measured the branch against an exact solution: 5.8 km in ten minutes, `pf15_kepler_precheck.py`.)

## What it suggests (the seat's reading, not a finding)

- **Question 1, the parked branch.** Its "before" numbers stand to the digit; its "after" numbers cannot be reproduced by switching the seams, because they include its companion changes. What this measurement shows is what fails on main without them, not that each of them is what mends it: with the J2 coast, 12 of 21 rows end off target under today's judging, and judging on the physical apsides alone (Gj) accepts only 5; with the WGS-84 pad, all 21 six-DOF flights break up at lift-off (the cause, the contact on the sphere, read from the code); and Angara-A5 breaks up under W at T+200 s (that the kick mends it is read from the branch). None of the branch's fixes was flown here. That supports option ก as the draft words it, with the ledger naming these commits (on the snapshot, inv. §3.2: `73bf55e`'s planner and judging, `e028158`'s cut-offs on the physical apsides, `52a2521`'s plumb line and contact on the ellipsoid, `ba4572d`'s kick) as "redone on the base", with what fails without them now measured and whether they suffice still to be shown. The branch's Δv figures (−15 to −17.5 m/s over the same rows) are of the same size as ALL's −14.1 m/s but differ row by row, so they are a second witness, not a prediction to copy into the pre-registration.
- **Question 4, gravity in the flight.** The base's general `fieldAcceleration` at degree 2 is 6.6× `gravityJ2` per call and doubles the fleet's flying time on its own (Ga ×2.04 in the first runs, ×2.11 in the revision's), more than every other seam together; the extra time is in the force evaluations, three quarters of which are the falling debris's, not in more steps. A closed-form degree-2 term with the field's constants (Gac) flies the same steps and evaluations at today's time (×1.01), so if ก is chosen that is the way to keep the time (measured on the 27 fleet rows; its size was not built). 20 × 20 is a further 7× per call (46×, 123× with the frame computed each call); options ข and ค would multiply the cost of every evaluation, the debris's included unless they keep a cheaper field, by the 20 × 20 figures, which no whole flight here measured. Whether the higher terms matter in an ascent or a coast is 4b's question and is not answered here.
- **Question 6, the constants.** In the flights the three constants move nothing visible (at most 0.17 m in an apsis with the revised J2 and rate, 0.16 m with GM; at most 0.03 s at Apollo's entry interface), but every hash moves with GM and with the rotation rate. Outside the flight, option ข (the base's three values) re-records 16 Orbit tests in 8 files (17 tests if each constant is taken alone), not the first version's 20 in 10: the rotation rate, compared now with its true counterpart, moves only two tests (Apollo's bit-for-bit record and the re-check fixture's last digits). GM moves 15 of them, among them W-O's propagator reference (9 cases), which the draft's "must not move" list keeps: it moves through the test's own initial states, so ข would have to re-record or re-derive that test. That still supports ก, now chiefly on GM's account; for the rotation rate alone the case is weaker than the first version said. The station height moves no flight measured here, so its one value can be chosen on grounds other than these flights. The Apollo TDB − UTC from the base moves the entry interface by 2 ms.
- **The size question (11).** Even without the nozzle law or any new text, the four Launch seams **with this implementation** (the generic `fieldAcceleration` and `EGM2008_20` for J2, the base's geodesy and sidereal time imported as they are, so that rolldown splits `frames` and `egm2008-20` out of `propagate`) fail the budget on `other chunks` (+0.6 kB over) and `precache code` (+0.3 kB over), and add 21.9 kB to what every flight worker loads (S20's target for the flight core: 40 kB). A closed-form J2 would import less of the base and split the chunks differently; it was not built, so whether the budget fails with it is not known. With this implementation a size question to the owner under D-38 is to be expected at Task 3, before the nozzle code (69.1 kB on the parked branch before T-1) is added, and the margin is shared with the Orbit swap and `claude/pd-r41-s1` (header note).
- **On the draft's other questions,** in passing: W alone and V alone keep every acceptance except Angara-A5's, so the geodesy and the vertical look cheap in verdicts and expensive only in recorded values; S changes nothing visible (micrometres) and is the cheapest seam in time (×1.01); the free node of the `leo` rows moves by degrees under V, which no gate reads.

## Found in passing (reported, not changed)

- **The inventory's figure for the flight's two Earth rates is off by a factor of about 17.** `OMEGA_EARTH` (7.2921159e-5) and `gmst`'s rate (360.98564736629°/day = 7.29211585531e-5 rad/s) differ by 4.47e-13 rad/s: measured, `gmst0 + OMEGA_EARTH·t` is 4.76e-8 to 4.87e-8 rad (0.30 to 0.31 m at the equator) from the base's GMST after 30 h at the three dates tried, about 0.25 m a day, not 4.15 m (inv. §5, draft §2 item 6). The 7.5e-12 rad/s quoted there is exactly `OMEGA_EARTH` − `EARTH_ROTATION_RATE` (7.2921159e-5 − 7.292115146706979e-5 = 7.53e-12 rad/s), the rate of the Earth rotation angle, which is not a sidereal-time rate. The rate of the base's `gmst1982` from its own coefficients is 7.292115855306589e-5 rad/s at J2000, 7.6e-19 from `gmst`'s and 4.47e-13 below `OMEGA_EARTH`.
- **Today's point-mass flights read on their physical apsides** pass the gate's bands on 8 of 27 rows, not 21: `physicalApsides` propagates one revolution under J2 from a state the flight made circular under central gravity (it never steps under J2: 4c item 5), and most 500 km circles then have a lowest altitude of 478 to 489 km.
- **`src/astro/base/kepler.ts` is in no chunk of either build**: no `src` file imports it today.
- **W-O's propagator reference is not protected "by construction"** (draft §1.3): `tests/eo-phy-6/propagator.test.ts` builds its initial states from `MU_EARTH` and `R_EARTH` of `src/physics/constants.ts` (`:39`, `:52-53`, `:69`), so a change of those constants moves its nine bit-for-bit cases although `src/astro/propagate` itself imports nothing of `src/physics`.

## Not measured, and why

- **How far the 21 six-DOF flights move.** The one permitted run of the hash file was made, on the all-together tree, and every flight broke up at lift-off because the scratch W switch left the six-DOF contact on the sphere. Measuring them needs a tree with the contact (and probably the pad and the vertical rise) on the ellipsoid, and a second run of the file, which S20 §7 item 7 did not allow here.
- **The nozzle law, the published exits, the LTAN convention, the long-term answers and the guidance beyond the vertical** were not switched: 4c names J2, the geodesy, the vertical and sidereal time. The nozzle law appears only as a per-call cost; no build here contains it, so its chunk and its size are not known.
- **The Sun from the base** (`sunState` in place of `sunDirectionEci`) was not switched; it belongs to 4a and 4h.
- **The heavy suite's and the fleet suite's times** for W-L: no heavy or fleet suite was run (the budget allows none here). The unit-probe ratios above (×2.18 for the 27 rows) are the only evidence; whether the heavy files stay inside their timeouts is not known.
- **A geodetic inverse in one pass:** not written or timed; the two existing inverses were (0.26 against 0.39 µs).
- **The planner and judge an implementation would add**, the Angara-A5 kick and the six-DOF contact: not tried beyond the one judging attempt reported under 4c (5 of 21; reconstructed as Gj), because each is implementation, not measurement. So whether the branch's fixes suffice on main is not shown.
- **The station's 418/420 km in the flights that use it** (the rendezvous and docking flights, `tests/rendezvous*`, the heavy lesson S-series): none of the measured flights reads either value.
- **Steps per flight and the share of each part of a step**: instrumented after the review for the 27 fleet rows on today's tree, Ga and Gac (4d); not for the placement and lesson flights, Apollo, or the all-together tree, whose ratios above still mix cost per step with the length of the flight.
- **Gac's size and its effect on the flights' numbers**: only timed (its hashes differ from Ga's in rounding; its moves were not tabulated), not built.
- **The `run_all.sh` script** records the steps as they were run by hand on 2026-12-01; it was not itself run end to end afterwards (that would spend the six-DOF run a second time). Each probe and table script was run as written. After the review it also lists the probes `gmst` and `selfcheck`, the ten-file one-constant runs and the judging attempt, which the first version ran but did not list. `revision.sh` was run stage by stage as written; its output is `revision.txt`.
