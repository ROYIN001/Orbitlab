# W-L: four of Task 1's bounds pre-checked with reference tools (pre-check B)

> **What this is.** The pre-check of four "to be pre-checked" bounds of Task 1's table in [S20-WL](../plan/S20-WL.md) (the plan at `c647249a`): `astro-wl: the nozzle law` (Raptor 2's sea-level thrust), `astro-wl: the coast integration`, `astro-wl: the gates' measure` and `astro-wl: the contact` (i). Made on 2026-12-05, before any implementation exists, against main `c27b3754` in a detached worktree (removed afterwards). Nothing in the repository or the `wl` checkout was changed. Where a case's function does not exist yet, a **stand-in** of the plan's algorithm was built and is named as one each time: it shows what such an algorithm achieves, not what the implementation will do. Tools: Node 22.23.5 and the repository's rolldown (the app's own code, bundled unchanged); Python 3.13.18 with pyerfa 2.0.1.5, SciPy 1.18.1 (DOP853), NumPy 2.5.3 and mpmath 1.4.1. Skyfield was not needed. The runs took about four minutes in all on a 4-core machine with a load under 1. Every script and its raw output are in [`tests/fixtures/astro/evidence/wl-precheck/b/`](../../../tests/fixtures/astro/evidence/wl-precheck/b/), whose `README.md` lists them with the commands. Each section separates **what was measured** from **the proposed bound**, which is the seat's reading.

## How it was measured

**The app's side** (read only). `probe_B.ts.txt`, bundled with the repository's rolldown from the worktree, flies `ariane64/gto/50` point mass with `tests/fleet-harness.ts`'s `flyCase` and records every step; reads the six-DOF stack on its pad at T−10 s at each of the 20 sites; and runs a TypeScript stand-in (below). `engines_B.ts.txt` collects every engine spec of the vehicles and the parts catalogue, as refs 4j's `record.mjs` does, and evaluates the ledger's thrust law (`5d942b45`: `src/physics/nozzle.ts`, `src/data/nozzles.ts`, `src/physics/constants.ts`, written outside the repository with `git show`) and a stand-in of it.

**The references.** The field is PF-13's Python field (`tests/fixtures/astro/evidence/pf13_gravity_precheck.py`'s `accel_cunningham` and `read_gfc`, imported unchanged) on `tests/fixtures/astro/gravity/EGM2008-to-20.gfc`, degree and order 20, with its own GM and radius, turned by ERFA `gmst82(jd0, t/86400)` with zero Earth orientation, as the plan's `FlightEarth.gravity` forms it. It equals the app's `fieldAcceleration(EGM2008_20)` turned by `gmst1982` to 1.15e-15 relative at four instants of the coast, with the same angle to the bit. The integrator is SciPy's DOP853. The nozzle law is refs 4j's reference (`nozzle_4j.py`'s functions, copied unchanged, mpmath at 30 digits) with the wall factor of DECISIONS 2026-10-18 "7." (the least factor ≥ 1 that keeps a ground-lit engine's full-thrust sea-level point attached). The geometry uses ERFA `gd2gc` for the pads and a 40-digit mpmath inverse for heights a few metres off them; ERFA `gc2gd` agrees with it at those points.

**The stand-ins.** For bounds 2 and 3: today's `propagateJ2Coast`, `nextJ2Apsis` and `physicalApsides` (`src/physics/rigid/orbit-prediction.ts:54-155`) copied, with the force of each RK4 step replaced by the field above at the step's own times (the flight clock: t0 plus the time into the coast). Written twice, in TypeScript on the app's `fieldAcceleration`, `gmst1982` and `rk4Step`, and in Python on PF-13's field; the two agree to 3.1e-8 m and 3.1e-11 m/s at the end of the coast and to the digits shown in every apsis. For bound 1: the ledger's law with one change (`parked-faa.diff`): a ground-lit engine whose record gives an exit diameter takes its exit area from it, as the plan's `engineExitArea` says, and Raptor 2's record gains the FAA 2022 radius, 25.718 in.

**The coast's start** (bounds 2 and 3), from today's code at `c27b3754`: `ariane64/gto/50` launches at 2026-09-15T12:00Z (jd0 2461299.0). The first state after the Vinci's first burn with zero thrust (the end of its tail-off, status `coast`) is at t0 = 792.31 s: r = (−6,067,918.79689887, 2,651,222.534453982, 551,509.227285829) m, v = (−3,555.071475351138, −7,350.345767181599, −303.5067254332414) m/s. The coast lasts 6,050.12 s, to the last zero-thrust step before the relight, T+6,842.43 s (the burning step starts at T+6,842.68 s). Osculating (MU_EARTH): 226.717 × 1,997.424 km above R_EARTH, e 0.1182, period 6,451.367 s. The probe gives the same file on a second run, timings aside.

---

## 1. `astro-wl: the nozzle law` — Raptor 2's sea-level thrust

### Measured

**Raptor 2 with the FAA area,** by the reference law. Inputs: F_vac 2,500 kN (`parts.ts:545`), the record of the ledger (`11b0cbbc` = `5d942b45`): methalox, γ 1.22, ε 34.34, p_c 30 MPa; exit radius 25.718 in (FAA, Appendix G, 2022, as refs 4j read it).

| Quantity | Value |
|---|---|
| exit area π(25.718 × 0.0254 m)² | 1.34057677120796 m² |
| thrust at 101,325 Pa, level 1 | **2,364,166.05865735 N**, attached; equal to F_vac − p₀·A_e to all 30 digits |
| thrust at 101,325 Pa, level 0.4 (minimum throttle) | 864,166.058657 N, attached |
| thrust in vacuum, level 1 | 2,500,000 N |
| chamber pressure flown (closes F_vac with this geometry) | 34.587487 MPa; the record's 30 MPa is not flown |
| exit Mach number; exit pressure | 4.2417; 81.255 kPa |
| wall factor by rule 7 | 1 (the plain wall already keeps full thrust attached) |
| ambient pressure that would separate the exit | 281.64 kPa at level 1 (2.78 p₀); 112.66 kPa at level 0.4 (1.11 p₀); at p₀ the flow separates below level 0.360 |

refs 4j printed 2,364.2 kN: that is 33.9 N above the value. "2,364 kN" is 166 N below it (7.0e-5 relative).

**Sensitivity to the inputs rounded in the data** (the full law re-evaluated at each change):

| Change | Level 1, sea level | Level 0.4, sea level | Vacuum |
|---|---|---|---|
| γ 1.215 or 1.225 (last digit), 1.20 or 1.24 (range) | 0 N | 0 N | 0 N |
| ε 34.335 or 34.345 (last digit), 34.48 (2019 Raptor), 30, 25 | 0 N | 0 N | 0 N |
| p_c: ε closed from 29.5, 30, 30.5 or 35 MPa instead of the record's ε (29.07 to 34.77) | 0 N | 0 N | 0 N |
| exit radius 25.7175 or 25.7185 in (the FAA's last digit) | ∓5.28 N (2.2e-6) | ∓5.28 N (6.1e-6) | 0 |
| area written 1.3406 m² | −2.35 N (1.0e-6) | −2.35 N | 0 |
| diameter written 1.30647 m (6 significant figures) | +0.92 N | +0.92 N | 0 |
| diameter written 1.3065 m (5 significant figures) | −5.32 N (2.3e-6) | −5.32 N | 0 |
| diameter written 1.306 m | +98.6 N (4.2e-5) | +98.6 N (1.1e-4) | 0 |
| diameter written 1.31 m (the ledger's note) | −734.1 N (3.1e-4) | −734.1 N (8.5e-4) | 0 |
| the 2019 Raptor's exit, 51.226 in diameter | +1,106.9 N (4.7e-4) | +1,106.9 N (1.3e-3) | 0 |
| the ledger's area from the catalogue pair, 1.9738 m² | −64,166 N (the catalogue's 2,300 kN) | | |

dF/dA_e = −p₀ = −101,325 N per m², or −207.9 N per mm of exit diameter.

**Every engine against the reference** (55 specs at `c27b3754`; all 55 appear in the parts catalogue). Three points each: sea level at level 1, sea level at the minimum throttle, vacuum at level 1. Worst relative difference:

| Code | Worst | Where |
|---|---|---|
| the ledger's law (`5d942b45`), as refs 4j | 3.52e-5 | L-2-5 at sea level, level 1, separated |
| the stand-in with Raptor 2's FAA area | 3.52e-5 | the same point |
| the stand-in, Raptor 2's three points | 9e-19, 7e-17, 0 | attached, the closed form |

With the ledger's area, Raptor 2's minimum-throttle point was separated and the code's table gave 5.8e-6 there; with the FAA area it is attached. The minimum-throttle sea-level points nearest the separation onset (ambient that separates over p₀): RD-276 1.034, Merlin 1D 0.944, Raptor 2 1.112, RD-180 0.894, BE-4 0.890.

### Proposed bound

- **Raptor 2's `engineThrustAt` at 101,325 Pa and level 1 within 10 N (4.2e-6 relative) of 2,364,166.06 N.** The test should state the value to the newton, not as "2,364 kN" (166 N off) or "2,364.2 kN" (34 N off). Why 10 N: by rule 7 the full-thrust sea-level point is attached by construction, so the value is the closed form F_vac − p₀·A_e. γ, ε and p_c cannot move it, and the law's numerics give it to 1e-18. Only the exit area moves it. 10 N admits the FAA's own last digit (±5.3 N) and a diameter copied to 5 significant figures in metres (−5.3 N). It rejects a diameter of 1.306 m (+99 N) or 1.31 m (−734 N), the 2019 exit (+1,107 N) and the pair's area (−64 kN). So in practice the bound is a check that the FAA radius was copied right.
- **`engineExitArea` within 5e-5 m² of 1.3406 m².** The exact FAA area, 1.3405768 m², sits 2.3e-5 m² below 1.3406.
- **The general 1e-4 relative bound for every engine holds.** The ledger's code gives 3.52e-5 at worst, a margin of 2.8. Raptor 2's new area does not change the worst point. Raptor 2's own three points reproduce to 1e-16. The margin is set by the ledger's 64-point table at separated points, so it holds for a port that keeps that table and its interpolation. A different table would need this measurement again.

### Not measured, and why

- The FAA document was not read again; refs 4j's reading (radius 25.718 in) is used.
- The implementation does not exist; the ledger's code and a one-change stand-in of it were measured instead.
- Vacuum at the minimum throttle, and pressures between sea level and vacuum: not in the case.

---

## 2. `astro-wl: the coast integration`

### Measured

From the coast's start above, over 6,050 s exactly (605 full steps of 10 s, so no short last step).

**The reference's own uncertainty.** DOP853 at three tolerance pairs (rtol; atol in m and m/s): loose (1e-12; 1e-6, 1e-9), refs 4b's (1e-13; 1e-7, 1e-10) and tight (3e-14; 1e-8, 1e-11). 602, 794 and 938 field evaluations. An independent reference R was also built: RK4 at 1.25 s and at 0.625 s, extrapolated as y(0.625) + (y(0.625) − y(1.25))/15. Its correction was 2.0e-7 m, so its own error is well below that.

| DOP853 at | against refs 4b's run: \|dr\| m, \|dv\| m/s | against R: \|dr\| m, \|dv\| m/s |
|---|---|---|
| loose | 1.36e-4, 1.32e-7 | 1.49e-4, 1.45e-7 |
| refs 4b's tolerances | 0 | **1.30e-5, 1.26e-8** |
| tight | 1.03e-5, 9.9e-9 | 2.76e-6, 2.6e-9 |

**The stand-in RK4** at the end of the coast (the Python stand-in; the TypeScript one agrees with it to ≤ 3.1e-8 m and 3.1e-11 m/s):

| stepS | against DOP853 at refs 4b's tolerances: \|dr\| m, \|dv\| m/s | against R: \|dr\| m, \|dv\| m/s |
|---|---|---|
| 20 s | 0.20742, 2.663e-4 | 0.20740, 2.663e-4 |
| **10 s** | **1.2240e-2, 1.5881e-5** | 1.2227e-2, 1.5868e-5 |
| 5 s | 7.550e-4, 9.800e-7 | 7.420e-4, 9.674e-7 |
| 2.5 s | 5.897e-5, 7.26e-8 | 4.596e-5, 6.00e-8 |
| 1.25 s | 1.63e-5, 1.68e-8 | — |

At 10 s the error is along the track (+1.224e-2 m); radial −8.9e-5 m, cross-track −4.7e-7 m.

**The ratio when stepS halves** (position; velocity):

| Halving | against DOP853 at refs 4b's tolerances | against R |
|---|---|---|
| 20 → 10 s | 16.95; 16.77 | 16.96; 16.78 |
| **10 → 5 s** | **16.21; 16.21** | 16.48; 16.40 |
| 5 → 2.5 s | 12.80; 13.50 | 16.15; 16.12 |
| 2.5 → 1.25 s | 3.62; 4.33 | — |

**Deliberate defects in the stand-in** at 10 s, error at the end of the coast: the field turned at the time since the coast's start (t0 dropped): 116 m, 0.126 m/s. Every RK4 stage turned at its step's start: 0.751 m, 8.3e-4 m/s. The field cut to C20: 712 m, 0.80 m/s. stepS 20 s: 0.207 m, 2.7e-4 m/s.

### Proposed bound

- **At stepS 10 s, \|dr\| ≤ 0.025 m and \|dv\| ≤ 3.2e-5 m/s against DOP853 at refs 4b's tolerances.** That is a margin of 2 on the measured 12.24 mm and 1.59e-5 m/s. Why: the error is RK4's truncation, fixed by the method and the step. Two stand-ins on two field codes agree to 3e-8 m. The reference's own error (1.3e-5 m) is 0.1 % of it. The margin of 2 leaves room for an equivalent arrangement of the same algorithm (time bookkeeping, a cached turn, a fixture duration that is not a whole number of steps). Every defect tried exceeds the bound at least 8 times.
- **The ratio 15 to 17 holds for the full field, for the halving 10 s → 5 s only.** Measured 16.21 against the case's reference, 16.48 against R. The test should name that halving. At 20 → 10 s the true ratio is 16.96, at the band's edge. At 5 → 2.5 s, the reference at refs 4b's tolerances carries 1.3e-5 m, which is 28 % of the 2.5 s error, so the ratio reads 12.8 and fails. At 10 → 5 s the measured 16.21 is 0.79 under the top of the band and 1.21 over its bottom; the true 16.48 is 0.52 under the top. The reference's own error moves the ratio by about 0.3 (16.48 to 16.21).

### Not measured, and why

- The implementation does not exist; two stand-ins of the plan's algorithm were measured.
- Other states and dates: the case names one. If the fixture's recorded coast start differs from t0 = 792.31 s (for example, the cut-off at T+791.06 s with tail-off thrust left), run `coast_ref.py` and `coast_checks.py` again on it; they read the state from `probe_B.json`.
- DOP853 below rtol 3e-14: SciPy raises any rtol below 100 ε (2.2e-14) to that value. The RK4 extrapolation stands in for a tighter reference.

---

## 3. `astro-wl: the gates' measure`

### Measured

**Today's search** (`orbit-prediction.ts:72-155`). `physicalApsides` takes one osculating period from MU_EARTH. It steps RK4 at stepS over the period, the last step shorter. It keeps the lowest and highest sample with the state one step before each. It refines each by `nextJ2Apsis` from that earlier state over 2 × stepS, with `includeInitial`. `nextJ2Apsis` finds the step where r·v/\|r\| changes sign (after it is armed above 1e-7 m/s). It bisects the offset into that step, each trial one RK4 step of that length from the step's start, until the bracket is under `timeToleranceS` (default 1e-5 s). The radius is that of the RK4 step to the bracket's middle. The field versions keep this with the field in place of J2, each step at its own flight time.

**The reference.** DOP853 at the three tolerance pairs over one osculating period, 6,451.367 s (the plan says "about 6,440 s"). Events on r·v locate the apsides on the dense output. Each is checked by a fresh integration that ends exactly at the event time. There is one periapsis and one apoapsis in the period, both inside it. The radius at the start is 40.5 km above the lowest, and at the end 43.6 km above it.

| | Radius, m | Altitude above R_EARTH, m | Time after t0, s |
|---|---|---|---|
| lowest | 6,604,239.035801 | 226,102.036 | 6,163.8812792 |
| highest | 8,353,618.477346 | 1,975,481.477 | 2,943.5779683 |
| reference uncertainty (three tolerances; dense output against fresh integration) | 9.1e-7 (lowest), 2.1e-5 (highest) | | 3.6e-8 (lowest), 1.8e-8 (highest) |

**The stand-in of today's search on the field** (the Python and TypeScript stand-ins agree to the digits shown; `nextApsis` from the coast's start finds the same apsides with the same times):

| stepS | lowest radius error, m | its time error, s | highest radius error, m | its time error, s |
|---|---|---|---|---|
| **10 s** | **−1.90e-4** | −1.2e-6 | **−3.27e-3** | +3.1e-6 |
| 5 s | −1.0e-5 | −1.2e-6 | −2.03e-4 | +3.1e-6 |
| 2.5 s | −4.6e-7 | −1.2e-6 | −1.46e-5 | +3.1e-6 |

The radius error is the RK4 trajectory's own: that trajectory, run to the reference's apsis times, is off by −1.90e-4 m and −3.266e-3 m, the same numbers. The time error does not change with the step. It is the bisection's: brackets of 10 s, 5 s and 2.5 s halve onto the same grid of 9.5e-6 s. The RK4 trajectory's radial speed at the reference periapsis time is 1.1e-6 m/s, which moves its root by about 1e-6 s at a radial acceleration of about 1.1 m/s².

**Deliberate defects in the stand-in** at 10 s (lowest; highest):

| Defect | Radius errors, m | Time errors, s |
|---|---|---|
| the field turned at the time since the coast's start | −1.41; −17.6 | −2.4e-2; −2.0e-2 |
| the refinement turned at t0, not at t0 + the sample's time | +1.95e-2; −5.3e-3 | −2.6e-3; −4.5e-4 |
| every RK4 stage turned at its step's start | −1.03e-2; −0.114 | −1.3e-4; −1.2e-4 |
| the field cut to C20 | +114.5; +43.9 | +7.2e-2; +2.6e-2 |
| stepS 20 s | −4.0e-3; −5.4e-2 | +1.8e-5; +3.1e-6 |

### Proposed bound

- **Radii: the lowest and the highest within 7e-3 m of the reference.** That is a margin of 2 on the larger measured error, 3.27 mm at the highest point. The reference's uncertainty is 2e-5 m. The error is the RK4 trajectory's at 10 s, as for bound 2, so the same reasoning holds. Every defect tried exceeds 7 mm at one apsis at least, the least by 2.8 times (the refinement at the wrong time, +19.5 mm at the lowest). A pair of bounds, 5e-4 m for the lowest and 7e-3 m for the highest, would be sharper at the lowest. One 7 mm bound is simpler and catches the same defects.
- **Times: both functions' apsis times within 1e-5 s of the reference.** Measured 1.2e-6 and 3.1e-6 s. Why: with the default `timeToleranceS` of 1e-5 s, the method's worst case is half the final bracket (5e-6 s) plus the RK4 root's shift (about 1e-6 s), so about 6e-6 s. The bound has a margin of 1.7 on that worst case and 3.2 on the measured value. It catches the refinement at the wrong time (4.5e-4 s) and every stage at the step's start (1.2e-4 s). It catches stepS 20 s only just (1.8e-5 s at the lowest), but the radius bound catches that one 7.7 times. If the test passes its own `timeToleranceS` τ, the time bound is τ/2 + 2e-6 s at stepS 10 s, not τ: RK4's root shift (about 1e-6 s) does not shrink with τ. The independent reviewer measured it (`tests/fixtures/astro/evidence/wl-precheck/review/tol_check.py`): at τ = 1e-6 s the error is 9.15e-7 s, at τ = 1e-7 s 1.03e-6 s, ten times τ. (This sentence first said "that tolerance", which fails below τ ≈ 2e-6 s.)

### Not measured, and why

- The implementation does not exist; two stand-ins of today's search were measured.
- `physicalApsides`' null cases (unbound, reaching the ground, a period over the budget) and `nextApsis`' `includeInitial` path at an apsis: not in the case.
- The shooting functions: not in the case.

---

## 4. `astro-wl: the contact` (i)

### Measured

**The stack today, at T−10 s** (six-DOF, `falcon9`'s vehicle, the `leo` orbit at each site's `minInclination`). Length (`aero.referenceLength`) 72.394 m. Radius by `simulation.ts:1268-1274`: 2.60 m, the fairing's 5.2 m diameter (the first stage's is 3.66 m). The CG is 28.701 m above the base; `activeBase` is 0. The same at all 20 sites. Today's placement (`sim/rigid-link.ts:68-76`): the tail centre on the sphere's pad, the axis on its radial. Today's clearance: 0 or ±9.3e-10 m (one unit in the last place at 6.4e6 m). Today's `tiltRad`: 0 at 15 sites and 2.1e-8 rad at 5, which is the resolution of `acos` near 1, not a tilt.

**The geometry with the pad on WGS-84** (ERFA `gd2gc`; the catalogue latitude geodetic, the altitude an ellipsoidal height). The contact point follows `rigidContactMetrics`' rule (`rigid/debris-runtime.ts:113-119`): from the tail centre, move by the radius against the part of a reference direction that is perpendicular to the axis, or not at all when that part is under 1e-12. Clearance is the point's ellipsoidal height less the ground (the site's altitude near the pad, `simulation.ts:640-664`). A turn about the polar axis changes no height, so the T−10 s rotation is left out.

| Stack | Contact rule's reference direction | Clearance, 20 sites |
|---|---|---|
| **levelled on the ellipsoid normal, tail centre on the pad** | the radial of the tail centre (today's rule kept) | **+5.28e-7 to +5.33e-7 m** (a rim point: the curvature) |
| levelled on the normal | the normal (`earth.vertical`) | −1.2e-9 to +9.2e-10 m (the centre: the projection is under 1e-12) |
| levelled on the radial (today's levelling) | the radial | −1.2e-9 to +9.2e-10 m (the centre: the tilt is not seen) |
| levelled on the radial | the normal | −1.58 mm (Kourou) to −8.73 mm (Baikonur) |
| levelled on the radial: the stack's true lowest point (a search of its rim) | — | −1.58 to −8.73 mm |

**The terms that set the error:**

| Term | Size |
|---|---|
| angle between the ellipsoid normal and the radial at the pad, δ | 0.609 mrad (Kourou) to 3.357 mrad (Baikonur) |
| radius × sin δ: what a stack levelled on the wrong one of the two shows at its rim | 1.58 to 8.73 mm |
| the ellipsoid's curvature across the footprint, radius² / 2ρ (ρ the meridian or prime-vertical radius) | 5.29e-7 to 5.33e-7 m |
| the pad: ERFA `gd2gc` against the 40-digit height | ≤ 1.2e-9 m (refs 4a: 1.0e-9 m) |
| the base's `geodeticFromEcef` height from 0 to 100 km (refs 4f) | ≤ 2.0e-9 m |
| a levelling error of 1e-11 rad: at the rim; at the tail (28.7 m below the CG, second order) | 2.6e-11 m; 1.4e-21 m |
| one unit in the last place of a coordinate at 6.4e6 m | 9.3e-10 m |

The nose is 72.394 m higher and never the lowest point. The stack's length enters only through the levelling error, which is second order at the tail.

### Proposed bound

- **Clearance 0 ± 1e-5 m.** A correctly placed and correctly levelled stack shows +5.3e-7 m (a rim point, if the contact rule keeps the radial as its reference) or 0 to about 1e-9 m (the centre, if it takes the vertical). Every other term is at or below 2e-9 m. So 1e-5 m has a margin of 19 over the largest correct value. It catches the one defect that shows in the clearance, a stack levelled on the radial with the contact found along the normal, by at least 158 times at every site (1.58 mm at Kourou).
- **±1e-3 m is too loose.** A correct implementation passes it by 1,900 times. That defect passes it only 1.6 times at Kourou and 4.0 times at Sriharikota.
- **The clearance alone cannot see a stack levelled on the radial** when the contact rule also takes the radial. It then shows 0 at every site, while the stack's true lowest point is 1.6 to 8.7 mm under the ground. "A stack levelled to 1e-11 rad" is an assumption of this bound, not something (i) checks. To check it, the case could assert \|axis × `earth.vertical`(t, r)\| ≤ 1e-11. The independent reviewer measured it (`tests/fixtures/astro/evidence/wl-precheck/review/axis_check.ts.txt`): a correctly placed stack gives at most 4.61e-16 over the 20 sites (the vertical taken at its CG, 28.7 m up the normal), a stack levelled on the radial at least 6.087e-4 (Kourou). It should not use `tiltRad`: its `acos` cannot resolve below 2.1e-8 rad, and today it reads exactly that at 5 sites for a stack aligned to the bit.
- The proposed bound also holds for any stack radius under 11 m, where radius² / 2ρ reaches 1e-5 m. The case flies only Falcon 9 (2.6 m).

### Not measured, and why

- (ii), stepping from T−10 s to T−8 s: a run of the new code, which does not exist.
- The new six-DOF placement does not exist. The measurement assumes what the plan says: the tail centre at `padPosition`, the axis on `earth.vertical`, the clearance from `earth.height`. A pad placed with one Earth angle and evaluated with another turns the whole stack about the polar axis. The clearance cannot see that.
- The ground: `groundElevation` returns the site's altitude within 50 km of the pad, so a fade or a terrain model is not tested here.

---

## Found in passing (reported, not changed)

- **The plan's period.** The coast's osculating period at `c27b3754` is 6,451.37 s, not "about 6,440 s" (§6, `astro-wl: the gates' measure`).
- **Raptor 2's catalogue thrust.** Task 3 (g) (plan line 618) makes Raptor 2's catalogue sea-level thrust "the law's 2,364.2 kN". The law gives 2,364,166.06 N, so a catalogue value of 2,364.2 kN is 33.9 N off it. Writing 2,364,166 N would keep the two to the newton.
- **The record's p_c is never flown for Raptor 2.** With ε given, the law closes p_c from F_vac and the geometry, as `nozzles.ts`' header says. The ledger's `tests/nozzle-law.test.ts:370-379` holds the flown p_c within 25 % of the published one. Raptor 2 flies 23.49 MPa with the pair's area (−21.7 %) and 34.59 MPa with the FAA area (+15.3 %): still inside, and nearer.
- **`tiltRad`'s resolution.** `rigidContactMetrics`' `acos(dot(axis, up))` reads 2.1e-8 rad for a stack aligned to the last bit (5 of 20 sites today). That is three orders above "levelled to 1e-11 rad".
