# W-L: NRLMSISE-00, the 20 × 20 field and the Earth-orientation table in the flight — what they cost, what they weigh, what they move

> **What this is.** One more measurement for W-L's work plan ([S20-WL](../plan/S20-WL.md)), made after the owner's answers of 2026-12-01 ([DECISIONS](../../DECISIONS.md), "Decided 2026-12-01", the "evening" rows): 4.ค, the EGM2008 field to degree and order 20 everywhere in the flight, debris included; 5.ข, the flight loads the Earth-orientation table; 8.ข, the flight flies NRLMSISE-00 above 86 km, in orbit and for debris, which "is measured before W-L's tasks are written". Made on 2026-12-01 on `claude/s20-wl-plan` at `8bbc7b93`, whose `src/` is main's `d61d9654`. It changes no file of the repository's source and decides nothing. One seat made it in throwaway worktrees outside the repository's tree (detached, `node_modules` linked from the main checkout, removed afterwards); nothing was committed or pushed, and `budgets.json` was not edited anywhere. The switches, probes and table script are in [`tests/fixtures/astro/evidence/wl-air/`](../../../tests/fixtures/astro/evidence/wl-air/run_all.sh); `tables.txt` there is the full output, and this page quotes it. Everything up to "What it suggests" is measured; that section and the last are the seat's reading.
>
> **It builds on** [W-L-measure-flights](W-L-measure-flights.md) (cited as "flights" with its section): its switches G, W, V, S and the instrument T (`../wl-flights/apply_seams.py`) are used as they are, and its closed-form J2 (Gac) is the "degree 2" below. The refs report's 4k ([W-L-measure-refs](W-L-measure-refs.md)) compared the two densities; this report flies them.
>
> **Revised after an independent review (2026-12-01, of `adb49c66`).** The review found that the two air routes (A's `airDensity` and Ac's own turn) do not give the same hashes on the all-together trees (6 of 27), which the first version said they did; that the cause given for `airDensity`'s cost in flight was inferred; that every air switch, not only A, fails the propagator guard; that the all-together time ratio mixed the cost per evaluation with the flights' own changes; and four wordings. This revision adds the stage `review` of `run_all.sh`, recorded in `tables.txt`: the cross-route comparisons; an instrument (TC) counting how often `airDensity`'s kept frame matrix is recomputed in flight; the force evaluations per row of today's tree, the seams tree and ALL3c, the field evaluations of the coasts and forecasts outside the closure included; and the guard on all seven air trees. Nothing else was re-run.
>
> **The budget kept.** Point-mass flights only, in single-worker probe runs (`--maxWorkers=1`, one at a time); two unit files (`tests/propagator.test.ts`, `tests/msis.test.ts`) with `--maxWorkers=2` on seven trees. No heavy, fleet or six-DOF suite was run.

## The questions

1. **The air (8.ข).** Switched to the lifetime model's `airDensity` above 86 km: what does one call cost against today's table; how much longer does the fleet fly; where do the density evaluations fall (vehicle or debris); how far do the 27 fleet rows, the placement and lesson flights and Apollo move (apsides, Δv left, re-entry events, debris); and what does it weigh (the build, the budget, the chunk NRLMSISE-00 lands in, the flight workers' growth)?
2. **The full field everywhere (4.ค).** Where does the time of one 20 × 20 evaluation go, and which faster routes keep the general routine's answer bit for bit or within 1e-15 relative; what does each achieve? As information only: how far do the debris move between degree 2 and the full field?
3. **The Earth-orientation table (5.ข).** What would the flight load, how big is it, how does the Orbit side load it today, and what does it weigh if the flight workers import it or fetch it?
4. **All three with the seams** (G on the general field, W, V, S as in `apply_seams.py`): the fleet's time and the whole budget table, for D-38.

## How it was measured

### The switches

`apply_air.py` applies text substitutions to a detached worktree, each matching exactly once; a switch it does not know is handed to `../wl-flights/apply_seams.py`, so `G W V S A F E` composes. They write one generated module into the tree, `src/physics/wl-air.ts`, holding the flight's clock as the force closure sees it and what the switches put behind it, and wire it into `sim/forces.ts`, `simulation.ts` and `sim/debris.ts`. The module imports only what its switches use, so the builds measure each switch's own imports. The switches are measurements, not the implementation.

| Switch | What it changes |
|---|---|
| clock (with every switch below) | the point-mass force closure learns the instant of each evaluation: `Simulation` sets the plan's `jd0` and `gmst0` when the plan is made and at every `stepOnce`; the debris set their sub-step's start (their closures integrate from 0). Changes no number (the instrumented trees give their twins' hashes) |
| **A** (8.ข) | above 86 km (the flight's own height), the drag density is `airDensity(r, utc, indices)` of `src/astro/propagate/density.ts`: NRLMSISE-00 at the WGS-84 place of r, with r taken as TEME (the flight's frame is TEME to millimetres: refs 4a). Everywhere the closure is used: ascent, burns, orbit, the debris, Apollo. Indices: ECSS moderate (F10.7 = F10.7avg = 140, Ap = 15) unless the probe gives a series. Unchanged: the table below 86 km, the speed of sound (Mach, Cd), the flight's 1,000 km top of drag. The orbit's g-load readout reads the same density |
| **Ad** | the tree A flown with the day's indices: the series `src/ui/lifetime.ts` builds offline, `measuredActivity(src/data/solar-daily.json, public/data/space-weather.json, 'expected')`, read at each instant (`air-setup.ts.txt`) |
| **Ac** | A by a cheaper route: the Earth-fixed position by the flight's own angle (one turn about z), then `msisInputEarthFixed` and `msisDensity`, in place of `airDensity`'s `framesAt` |
| **Am** | Ac with NRLMSISE-00 imported alone (`msis.ts`, `activity.ts`; the input's arithmetic copied from `msisInputEarthFixed`), so that `density.ts` and the base's frames stay out of the flight; for the size. It still imports from `src/astro/propagate`, as every air switch does |
| **F** (4.ค) | the gravity of the closure (today central, or J2 in `stepOrbit`) is the EGM2008 field to 20 × 20: the position turned to Earth-fixed by the flight's own angle at the evaluation's instant, the general `fieldAcceleration(EGM2008_20, p, 20, 20)`, turned back. With G, the coasts and the planner's forecasts (RK4 on `baseJ2`) take it too |
| **Ff** | F with the fast routine `wlField20`: the general routine's recursion and sum, operation for operation, with its square roots and quotients computed once into tables and its two work arrays kept |
| **Fd2** | Ff, with the debris on the degree-2 term in closed form (flights 4d's Gac): information only |
| **E** (5.ข) | needs S. A copy of `public/data/earth-orientation.json` imported statically; UT1 − UTC in the flight's sidereal angle and in the field's and the air's turn, the pole's x_p, y_p in that turn, read between days by the base's `eopAt`. The pads and heights (W) take UT1 but not the pole (about 10 m) |
| **Ef** | E with the table fetched by the flight worker (`fetch('data/earth-orientation.json')`, the precached snapshot); for the build. In the probes the table is given at run time and Ef flies as E (27 of 27 hashes equal) |
| T, TA, TC | instruments: T (flights 4d) times `stepOnce` by phase and counts evaluations by context; TA counts them by height band (below 86 km, 86 to 1,000 km, above) and counts the density calls, and on a tree with G the field evaluations of the coasts and forecasts outside the closure (revision); TC (revision) counts the calls of `airDensity`'s frame matrix (`density.ts`'s `temeToItrf`) and those that recomputed it with `framesAt` |

Trees: today (`base`); A, Ac, Am, F, Ff, Fd2 (= Ff Fd2); S, SE (= S E), SEf (= S Ef); ALL (= G W V S, flights 4c's all-together); **ALL3** (= G W V S A F E), **ALL3f** (= G W V S A Ff E), **ALL3c** (= G W V S Ac Ff E), **ALL3m** (= G W V S Am Ff E); ALL3fEf and ALL3mEf (build only); instrumented baseT, AT, FT, FfT, ALL3fT, and (revision) ATC (= A T TA TC), ALLT (= G W V S T TA), ALL3cT (= G W V S Ac Ff E T TA).

### The probes and the checks

- `air.test.ts.txt`: the 27 rows of `tests/d01-fleet-fingerprint.test.ts` by `flyCase`, with flights' fleet probe's numbers (so its `compare.py` reads the output), and each debris piece's outcome, impact point and time, and the re-entry and break-up events. `../wl-flights/flights.test.ts.txt` and `apollo.test.ts.txt`: the three placement flights, the point-mass lesson solutions, Apollo 11 pad to entry interface.
- `decay.test.ts.txt`: the in-flight re-entry event. The four archived fleet rows, whose orbits (about 200 × 500 km) come down within weeks, are flown by `flyCase` and then stepped on, one `step(suggestedDt())` at a time, until `evt.reentry` (`stepOrbit`, `simulation.ts:1374-1396`).
- `bench.test.ts.txt`: the cost of one evaluation (nine batches of 4,000 calls after a warm-up, the median; four runs, the first a warm-up of the machine, the table the median of runs 2 to 4), and the exact deviations of the faster field routes. A first set of four runs, made before two rows splitting the general routine's cost were added, is superseded and not quoted.
- `bands.test.ts.txt`: the 27 rows on the instrumented trees.
- **Checks** (`tables.txt`, "checks"): today's tree gives all 27 recorded hashes; each instrumented tree gives its twin's 27 hashes; F and Ff give the same 27 hashes, as do ALL3 and ALL3f; Ac and Am the same 27, as do ALL3c and ALL3m; SE and SEf the same 27; ALL3c flown again in a second time stage gives the same 27. **Across the two air routes the hashes are not the same:** A and Ac 10 of 27 equal (the rest within 1.2e-6 m in an apsis); ALL3 or ALL3f against ALL3c or ALL3m 6 of 27 (the rest within 4.4e-8 m in perigee, 1.6e-7 m in apogee, 4.5e-12° in node, 6.4e-11 m/s in Δv left; revision).

Time: the probe's own `performance.now()` around each `flyCase` (flying and the fingerprint sampler), summed over the 27 rows; three rounds through every tree in turn; the median. A second stage (`time2`, added after Am) flew today, Ac, Am, ALL3c and ALL3m three rounds again. Sizes: `npx vite build`, `node scripts/bundle-budget.mjs`, the bytes of every `.js` and `.css`, and the static import closure of each worker (`../wl-flights/closure.py`); builds with source maps for A, Am, SE and ALL3f (`map_modules.py`). Node v22.23.5, four shared cores.

## 1. The air above 86 km (8.ข)

### The cost of one call (µs, median of three runs)

| Function | µs | × today's table |
|---|---|---|
| today: `atmosphere(h).rho`, 86 to 1,000 km | 0.195 | 1 |
| `msisDensity(input)` alone, 120 to 1,000 km | 5.29 | 27 |
| `msisDensity(input)` alone, 86 to 120 km | 9.82 | 50 |
| Ac: the flight's turn + `msisInputEarthFixed` + `msisDensity` | 5.93 | 30 |
| A: `airDensity`, the same instant every call (its `framesAt` kept) | 6.03 | 31 |
| A: `airDensity`, a new instant every call (`framesAt` each call) | 16.03 | 82 |
| A: `airDensity`, a new instant every second call | 11.28 | 58 |

NRLMSISE-00 itself is 27 to 50 times today's table; below 120 km it costs nearly twice what it costs above. `airDensity` keeps only the last instant's frame matrix (`density.ts:72-80`), and `framesAt` costs 9.1 µs. These per-call figures are this seat's three runs on a shared machine, consistent among themselves (5.91 to 5.98 µs for Ac, 5.99 to 6.35 µs for A at a kept instant), but an independent re-run of the bench by the review gave 10.5 µs and 11.0 µs for those two rows, so they are less certain than their spread here suggests.

### The whole fleet

| Tree | 27 rows, s (3 rounds) | Median | × today |
|---|---|---|---|
| today | 2.60, 2.43, 2.44 | 2.44 | 1.00 |
| A | 17.14, 16.81, 17.33 | 17.14 | **7.01** |
| Ac | 11.64, 11.90, 11.56 | 11.64 | **4.76** |
| Am (time2, today 2.51 s there) | 11.61, 12.09, 11.63 | 11.63 | 4.62 |

### Where the evaluations fall

Today's flights, the 27 rows together (instrument TA; the counts are the same in every round):

| Context | Below 86 km | 86 to 1,000 km | 1,000 km and above | All |
|---|---|---|---|---|
| debris (`stepDebris`) | 1,106,697 | 561,103 | 0 | 1,667,800 |
| vehicle, ascent | 173,787 | 367,773 | 0 | 541,560 |
| vehicle, burns | 0 | 39,216 | 948 | 40,164 |
| vehicle, coasts | 0 | 4,528 | 20 | 4,548 |
| vehicle, orbit | 0 | 360 | 40 | 400 |
| **all** | 1,280,484 | **972,980 (43.2 %)** | 1,008 | 2,254,472 |

On A, every one of the 972,958 evaluations between 86 and 1,000 km called the density: **57.7 % of them for the debris**, 37.8 % for the ascent. Milliseconds by phase, today → A (median of three rounds): debris 910 → 9,828; ascent 1,442 → 6,583; burns 74 → 494; coasts 44 → 107; the rest of each step 169 → 231; all 2,751 → 17,382. Derived from the fleet times and the counts (not timed per call in flight): A adds 15.1 µs per density call, Ac 9.5 µs. **Measured with TC (revision):** of A's 972,958 calls of `airDensity`'s frame matrix, 624,530 (64.2 %) recomputed it with `framesAt`: 50.0 % of the vehicle's calls (a body stepped alone brings two new instants per RK4 step, t + h/2 and t + h) and 74.6 % of the debris's (418,538 of 561,097). That the debris's extra misses come from the vehicle and the pieces stepping at their own instants in turn is a reading, not measured. With the bench's figures, 64 % recomputed would cost about 12.4 µs per call (6.0 + 0.64 × 10.0); the 15.1 µs derived in flight is more, and the difference was not attributed.

### How the flights move

| Tree against today | Hashes moved | Today's gate (21) | Gate on the physical apsides (8) | Largest abs Δ perigee / apogee (osc.), m | Mean Δ(Δv left), 19 gated rows, m/s |
|---|---|---|---|---|---|
| A (ECSS moderate) | 26 of 27 | 21 | 8 | 69.3 / 113.6 | −0.003 (−0.02 to +0.01) |
| Ad (the day's indices) | 26 of 27 | 21 | 8 | 68.8 / 110.2 | −0.003 (−0.02 to +0.01) |
| Ac | 26 of 27 | 21 | 8 | 69.3 / 113.6 | −0.003 (−0.02 to +0.01) |

- The row that does not move is `angaraa5/leo/50`, which breaks up below 86 km. Max-Q is unchanged everywhere (it is below 86 km); inclination moves by at most 1.2e-8°, the node by 1.4e-6°, the last cut-offs by at most 0.10 s.
- The largest moves: `electron/leo/50` +69 m in both apsides, `protonm/gto/50` −114 m in apogee, `soyuz21b/gto/50` +66 m; the other 500 km and 600 km circles −0.5 to +37 m; the archived 200 × 500 km rows' apogee +8.5 to +18.3 m (row by row in `tables.txt`). Why each row moves the way it does was not traced.
- **Ad, the day's indices:** for the fleet's lift-off (2026-09-15 12:00 UTC) the series gives F10.7 104.3 (the previous day), 114.8 (the 81-day mean, which reaches past the last measured day, 2026-09-26 with the snapshot's recent flux, into the snapshot's SWPC forecast) and Ap 8. Comparing the largest moves only (measured): the fleet's largest apogee move is 110.2 m against A's 113.6 m (3 %), its largest perigee move 68.8 m against 69.3 m; lesson P1's −133 m against −144 m (8 %).
- **A against Ac:** 10 of 27 hashes equal, the rest within 1.2e-6 m. On the all-together trees, which have S and E, the two routes still differ: 6 of 27 hashes equal, the rest within 1.6e-7 m (`airDensity` turns by `framesAt(utc, eop)`'s UT1 and pole, Ac by the flight's own angle with E's UT1 and pole, and the two are not the same to the bit). The only bit-identity of the two turns shown is the zero-EOP bench of section 2.
- **Placement and lesson flights (A):** every lesson verdict holds (B1 on target 499/501, A1 251/35,716, the two "wrong" answers still off target). Apsides move by at most 37 m except P1, the GEO flight, −144 m (Ad −133 m). All three placement flights differ from `src/lessons/assessment/flights.json` somewhere at its stored figures: f9-leo in `vInertial` by 1 m/s at T+452 s, `q` by 1e-6 Pa at T+184 s and pitch by 0.001° at T+500 s; the other two only in `q`, by 1e-8 and 1e-9 Pa. `tests/assessment-flights.test.ts` itself was not run.
- **Apollo 11:** TLI ignition bit for bit; entry interface −0.002 s against the reference (Ad, July 1969's measured indices: −0.008 s; Ac +0.001 s); the state there 20 m (A) and 40 m (Ad) from today's.
- **Re-entry events in these flights:** none in any tree, today included: the fleet, placement and lesson flights end at their orbit.
- **The debris:** 158 pieces; outcomes are unchanged in every tree (132 impacts, 4 in orbit, 22 still falling when the flight ends). **"Burned up" is 0 in every tree**: no fleet piece has a burn-up path (`pieceTally`, `ui/telemetry.ts:93-104`, counts only the fragments of Vostok-1's instrument module, `sim/module-entry.ts`, which no probe flies). Impact points move by a median of 19 m (95th percentile 0.37 km) under A. One piece moves far: `angaraa5/leo/25`'s URM-2, 192.8 km and 25.4 s, then its fairings 2.4 km and Soyuz-2.1b's Blok I 1.5 km.

### The in-flight re-entry event (`decay.test.ts.txt`)

Days from insertion to `evt.reentry`, the flight stepped on in orbit (`stepOrbit`: J2, RK4 at period/300; the stack not separated, 5.2 to 8.8 m² for 6,510 to 9,567 kg):

| Air | soyuz21a | longmarch2d | sputnik8k71ps | vostok8k72k |
|---|---|---|---|---|
| today's table | 16.14 | 15.03 | 15.89 | 16.20 |
| NRLMSISE-00, ECSS low | 35.53 (×2.20) | 32.40 (×2.16) | 35.02 (×2.20) | 35.64 (×2.20) |
| ECSS moderate | 18.65 (×1.15) | 16.25 (×1.08) | 18.39 (×1.16) | 18.64 (×1.15) |
| ECSS high | 10.26 (×0.64) | 9.07 (×0.60) | 10.16 (×0.64) | 10.24 (×0.63) |
| the day's indices (Sept 2026) | 22.30 (×1.38) | 19.57 (×1.30) | 22.00 (×1.38) | 22.31 (×1.38) |

The table sits between ECSS moderate and high for these orbits; the day's indices give 1.30 to 1.38 times its days. Those runs start on 2026-09-15 and come down 19.6 to 22.3 days later; after 2026-09-26, the last day of measured flux, the series reads the snapshot's SWPC forecast (and the 81-day mean takes forecast days from the start). Stepping 20 days of orbit: 1.4 s today against 19.5 s (A, moderate) for the four rows. (Ff, the 20 × 20 field on today's air, changes the days by +1 % to +6 %; ALL3f by −8 % to −13 %. That this is because ALL3f's insertions are lower, as under ALL, is a reading; the cause was not separated.)

### The size

| Tree | `other chunks` (2,279.0) | `precache code` (11,223.0) | every `.js` and `.css` | Each flying worker loads |
|---|---|---|---|---|
| today | 2,278.9 | 11,222.4 | — | 566,944 to 591,963 B |
| A | **2,279.7 FAIL** | **11,223.4 FAIL** | +996 B | **+42,854 B** |
| Ac | **2,279.9 FAIL** | **11,223.6 FAIL** | +1,219 B | +43,077 B |
| Am | **2,279.8 FAIL** | **11,223.5 FAIL** | +1,066 B | **+32,092 B** |

- **Where NRLMSISE-00 lands.** Today `msis.ts` and `msis-data.ts` are in the lifetime model's `propagate-*.js` (77,523 B). On A (and Ac) they move, with `density.ts`, `activity.ts` and the base's `frames.ts`, `nutation-2000b.ts` and `time.ts` (`airDensity` calls `framesAt`), into a new shared chunk `density-*.js` of 41,677 B, and `propagate` drops to 35,822 B. On Am, NRLMSISE-00, its coefficients and `activity.ts` alone are a new chunk `msis-*.js` of **30,362 B**.
- **The flight workers.** `flight`, `tune`, `monte-carlo`, `ratings` and `readiness` each load +42,854 B on A (the `density` chunk, the 583 B `geodesy` chunk, `simulation` +594 B) and +32,092 B on Am (`msis` 30,362, `geodesy` 583, `simulation` +1,147). `recheck` +698 B (it loads `propagate` already).
- **The precache grows by about 1 kB**, since the code is already precached for the lifetime tools; it moves into a chunk the flight workers share. That kB fails both groups, whose margins are 0.1 and 0.6 kB.
- **The guard.** `tests/propagator.test.ts` ("imports the propagator from nothing that flies the ascent or judges the orbit") fails on every air tree measured: A, Ac, Am, ALL3, ALL3f, ALL3c and ALL3m (the last five added in the revision). `physics/wl-air.ts` imports from `src/astro/propagate` in each: `density.ts` (A, Ac), `msis.ts` (Ac, Am) and `activity.ts` (all), and the test's own cases count such an import as use at run time (`:177`). **No measured variant passes the guard.** `tests/msis.test.ts` passes (39 of 40 tests of the two files pass on each tree).

## 2. The full field everywhere (4.ค)

### Where one 20 × 20 evaluation's time goes (µs, median of three runs)

| Piece | µs |
|---|---|
| `fieldAcceleration(EGM2008_20, p, 20, 20)`, general, no turn | 7.39 (runs 5.67 to 8.21; batches 4.2 to 13.8) |
| its recursion alone (a copy: square roots and two new arrays per call) | 6.08 (batches 2.5 to 10.0) |
| the same recursion with the arrays kept | 1.36 |
| the same with the square roots and quotients in tables | 0.92 |
| the fast routine whole (tables, arrays kept) | **2.09** |
| the fast recursion, then the general sum with its own square roots | 2.11 |
| the turn by the flight's angle (cos, sin, there and back) | 0.033 |
| `gmst1982(jd2(jd))` (S's angle, per evaluation) | 0.072 |
| `eopAt(table, utc)` + `polarMotion` (E, per new instant) | 0.21 |
| `framesAt(utc, zero EOP)` | 9.10 |
| for comparison: `gravityJ2` / degree 2 in closed form (Gac) | 0.066 / 0.026 |

Read as a decomposition (differences of medians): the general routine allocates two typed arrays of 253 numbers per call. Allocating and collecting them is about 4.7 µs of the median and all of the spread (the batches range 4.2 to 13.8 µs). The recursion's square roots and quotients cost 0.44 µs; the sum's own square roots nothing measurable (2.11 against 2.09). The arithmetic is 0.92 µs of recursion and about 1.17 µs of sum.

### The faster routes and their exact deviation

| Route | µs per evaluation | Deviation from the general routine |
|---|---|---|
| general, turned by `framesAt` each call (flights 4d's "123×" row) | 14.40 | — |
| general, turned by the flight's own angle | 5.77 | **0**: the turn by gmst1982 is bit-identical to `framesAt(utc, zero EOP).temeToItrf`'s at the same instant, at 20,000 of 20,000 points |
| **fast** (`wlField20`), turned by the flight's angle | **2.14** | **0**: 600,000 of 600,000 components bit-identical at 200,000 points from the pad to 35,786 km; in flight, F and Ff 27 of 27 hashes equal, ALL3 and ALL3f 27 of 27 |
| fast, with S's gmst1982 of UT1, E's `eopAt` and the pole per evaluation | 2.44 | (the same routine; the turn is E's) |
| the Earth angle held at a step's start for the later RK4 stages | (saves at most 0.03 to 0.3 µs) | **not within 1e-15**: largest |Δg|/|g| 2.8e-10 at h = 0.02 s, 1.4e-9 at 0.1 s, 2.8e-8 at 2 s, 8.4e-7 at 30 s |

Reusing the Legendre recursion across the RK4 stages was not tried: the recursion's input is the position itself, and the four stages are evaluated at four different positions, so no part of it repeats exactly. A precomputed table of the recursion's coefficients is what the fast routine is.

### The whole fleet

| Tree | 27 rows, s (3 rounds) | Median | × today |
|---|---|---|---|
| today | 2.60, 2.43, 2.44 | 2.44 | 1.00 |
| F (general) | 17.34, 17.86, 17.13 | 17.34 | **7.09** |
| **Ff (fast)** | 7.04, 6.96, 7.40 | 7.04 | **2.88** |
| Fd2 (fast; the debris on degree 2) | 3.59, 3.99, 3.56 | 3.59 | 1.47 |

By phase (median of three rounds, ms), today → F → Ff: debris 910 → 11,133 → 4,236; ascent 1,442 → 4,910 → 2,513; all 2,751 → 16,858 → 7,245. The debris make 74.0 % of the 2,129,720 evaluations on F. Derived: F adds 7.0 µs and Ff 2.2 µs per evaluation in flight, against the bench's 5.7 and 2.1 µs over central gravity. The flights move as flights' Ga did (gate 21; largest Δ +1.7 km in perigee, `falcon9/leo/50`, and −14.9 km in apogee, `protonm/gto/50`; Δv left −4.8 m/s on average, −50.3 to +2.3), since the terms beyond J2 are small next to J2 (refs 4b).

### Degree 2 for the debris against the full field (information)

- **The field:** the closed-form degree-2 term differs from the full field by at most 4.7e-4 m/s² (4.8e-5 of g) below 100 km and 1.7e-4 m/s² above 1,000 km.
- **The vehicle** is the same to the bit in Fd2 and Ff (27 of 27 final orbits and end times). Two hashes differ (`pslvxl/leo/50`, `saturnv/leo/50`), only through the debris's impact events, which the fingerprint's event log carries.
- **The debris:** outcomes unchanged (158 pieces, 132 impacts). Impact points move by a median of 12 m (95th percentile 0.18 km). The largest moves are `angaraa5/leo/25`'s URM-2, 19.8 km and 2.5 s, then Proton-M GTO's third stage, 0.91 km; impact times otherwise by at most 0.5 s.
- **The time:** ×1.47 against Ff's ×2.88.

## 3. The Earth-orientation table (5.ข)

- **What the flight would load:** `public/data/earth-orientation.json`, 75,123 B: IERS Bulletin A (finals2000A), 3,197 days from 2019-01-01 (`EOP_FROM`, `provider/earth-orientation.ts`) to 2027-10-02, measured to 2026-09-24 and predicted from 2026-09-25 (asOf 2026-09-24). UT1 − UTC runs from −0.2562 to +0.0948 s over it; on the fleet's date, −0.0071 s, x_p 0.192″, y_p 0.330″. **Before 2019-01-01 there is nothing:** the base's `eopAt` holds the first day's values (UT1 − UTC −0.0362 s, quality `held`) for Apollo 11 and every historical flight.
- **How the Orbit side loads it today:** as a dataset of the data provider (`provider/datasets.ts`, `earthOrientation`). The IERS sends no cross-origin header, so there is no online source; the scheduled build refreshes the snapshot. It is **already in the precache, under `data/`**. The sky panel loads it with the satellite catalogue (`ui/orbit/sky-panel.ts:215-221`) and sets it for the page (`setEarthOrientation`) for `orbit/earth-orientation.ts`, which turns SGP4's TEME into ITRF for the real satellites. W-O's propagator runs with `zeroEop` (UT1 = UTC, no pole; `density.ts`, `core.ts`). No worker that flies receives it.
- **What it moves (SE against S):** all 27 hashes; apsides by micrometres (at most 3.6e-6 m), but the node by 3.2e-5° (UT1 − UTC −0.0071 s on the fleet's date). As a distance (Δnode times the orbit's mean radius) that is 3.75 to 3.91 m on the 500 and 600 km circles and 13.3 m on `protonm/gto/50` (revision). The base's sidereal time (S) on UT1 = UTC already moves the apsides by under 1e-5 m.
- **What it weighs:**

| Tree | `other chunks` | `precache code` | every `.js`, `.css` | Each flying worker loads (S's `frames` alone: +10,631 B) |
|---|---|---|---|---|
| S | 2,278.9 ok | 11,222.4 ok | — | +10,631 B |
| SE (imported) | **2,354.4 FAIL (+75.4)** | **11,298.0 FAIL (+75.0)** | +75,577 B | **+86,162 B** (the table inlined into `simulation-*.js`, +75,573 B) |
| SEf (fetched) | **2,279.4 FAIL (+0.4)** | 11,223.0 ok | +606 B | +11,166 to +11,177 B (+535 to +546 B over S) |

Imported, the table is a second copy of 75 kB in code, in the chunk every flying worker loads. Fetched, it costs the precache nothing new and the flight workers about 0.5 kB of code, but the flight must have it before it flies (an asynchronous load or a message from the page; neither was built beyond the scratch `fetch`).

## 4. All three together with the seams

### The time (the 27 fleet rows)

| Tree | Switches | 27 rows, s (3 rounds) | Median | × today | × ALL (the same flights) |
|---|---|---|---|---|---|
| today | — | 2.60, 2.43, 2.44 | 2.44 | 1.00 | — |
| ALL (flights 4c) | G W V S | 6.53, 5.85, 5.88 | 5.88 | 2.41 | 1.00 |
| ALL3 | G W V S A F E | 30.49, 29.96, 29.84 | 29.96 | 12.26 | **5.10** |
| ALL3f | G W V S A Ff E | 22.57, 22.53, 23.00 | 22.57 | 9.23 | **3.84** |
| ALL3c | G W V S Ac Ff E | 16.85, 16.89, 18.61 | 16.89 | 6.91 | **2.87** |
| ALL3m (time2; today 2.51 s there, ALL3c 17.18 s) | G W V S Am Ff E | 17.37, 17.45, 17.88 | 17.45 | 6.94 | — (not flown beside ALL) |

The ratios to today mix the cost per evaluation with how the flights themselves change under the seams (re-planned trims, longer coasts, Angara-A5's break-up). **Against the seams tree, on the same flights, the three answers cost ×2.87** (ALL3c 16.89 s against ALL 5.88 s; ALL3f ×3.84, ALL3 ×5.10). Counted per row (revision; `tables.txt`, "force evaluations per row"), with the field evaluations of G's coasts and forecasts outside the closure included:

| Tree | Field evaluations (27 rows) | of which coasts and forecasts outside the closure | Time, sum of per-row medians, ms | µs per evaluation |
|---|---|---|---|---|
| today | 2,254,472 | 0 | 2,417 | 1.07 |
| ALL | 2,071,980 | 212,548 | 6,008 | 2.90 |
| ALL3c | 2,066,436 | 207,512 | 17,051 | 8.25 |

ALL3c flies 0.997 times ALL's evaluations at 2.85 times the time per evaluation. ALL flies 0.919 times today's, at 2.70 times the time per evaluation. Most of that difference is `angaraa5/leo/25` breaking up early (236,184 evaluations today, 17,848 under ALL); the other 26 rows fly 1.018 times today's evaluations under ALL. On ALL3f (one instrumented round): 70.7 % of the closure's 1,858,924 evaluations are the debris's; 884,524 density calls, 58.0 % of them the debris's. Milliseconds: debris 13,376, ascent 8,149, burns 826, coasts 374, the rest 641, all 23,555. On today's tree (not on the seams), the air alone costs about ×4.7 (Ac) and the field alone ×2.9 (Ff).

### The size (kB; the groups that change)

| Group (ceiling) | today | ALL | ALL3 | ALL3f | ALL3c | ALL3m | ALL3fEf | ALL3mEf |
|---|---|---|---|---|---|---|---|---|
| `other chunks` (2,279.0) | 2,278.9 | 2,279.6 FAIL | 2,356.2 FAIL | 2,357.8 FAIL | 2,358.1 FAIL | 2,358.3 FAIL | **2,282.8 FAIL** | **2,283.3 FAIL** |
| `precache code` (11,223.0) | 11,222.4 | 11,223.3 FAIL | 11,299.9 FAIL | 11,301.6 FAIL | 11,301.8 FAIL | 11,302.0 FAIL | **11,226.6 FAIL** | **11,227.0 FAIL** |
| `precache` (12,622.0) | 12,341.2 | 12,342.1 | 12,418.7 | 12,420.3 | 12,420.6 | 12,420.8 | 12,345.4 | 12,345.8 |
| `precache data/` (1,399.0) | 1,118.8 | the same in every tree | | | | | | |
| `index-*.js` (2,151.5) | 2,115.8 | 2,115.9 | 2,115.9 | 2,115.9 | 2,115.9 | 2,115.9 | 2,115.9 | 2,115.9 |
| each flying worker loads | — | +21,867 B | +129,785 B | +129,933 B | +130,192 B | +129,444 B | **+54,943 B** | **+54,454 B** |

Every other group (the worker stubs, `ru-*.js`, `th-*.js`, …) is the same in every tree. ALL3f's flight worker loads `density-*.js` (40,454 B: NRLMSISE-00, its coefficients and EGM2008's), `frames-*.js` (11,053 B) and the table inlined in `simulation-*.js` (+78,455 B with the fast routine and the wiring). **For D-38, measured on this scratch wiring:**
- with the table imported, `other chunks` needs +77 to +79 kB (2,356.2 to 2,358.3 against 2,279.0) and `precache code` +77 to +79 kB (11,299.9 to 11,302.0 against 11,223.0);
- with it fetched, +3.8 to +4.3 kB and +3.6 to +4.0 kB;
- each worker that flies loads +54 to +130 kB (S20's target for the flight core is 40 kB).

The nozzle code and its texts, the Orbit swap and `claude/pd-r41-s1` are not in these builds.

### What moves

ALL3 and ALL3f give the same 27 hashes, as do ALL3c and ALL3m; across the two air routes 6 of 27 are equal and the rest differ by at most 1.6e-7 m in an apsis (revision; the first version said all four gave the same 27). All four accept the same rows: today's gate 8 of 27 and the physical apsides 6, as under ALL; the rows lost are ALL's 13 (flights 4c item 1, 2). Against ALL, A, F and E move the rows by at most 0.9 km in perigee (`falcon9/leo/50`) and 2.6 km in apogee (`protonm/gto/50`), and Δv left by +0.6 m/s on average (−0.5 to +9.4). Lessons B1 (off target 487/487) and P1 move as under ALL, and Apollo's entry interface moves by +0.087 s.

## What it suggests (the seat's reading, not a finding)

- **8.ข costs more time than 4.ค.** Above 86 km NRLMSISE-00 is 27 to 50 times today's table per call, and 43 % of all the flight's force evaluations are there, 58 % of those the debris's. Through `airDensity` as it is, the fleet flies 7.0 times longer; 64 % of its calls recompute the frame matrix in flight (50 % of the vehicle's, 75 % of the debris's: measured), though that this accounts for all of the difference from Ac is not shown. By the flight's own angle (Ac, Am) it is 4.6 to 4.8 times; that route reads the same model at the same place to within 1.2e-6 m in the flights' apsides (1.6e-7 m on the all-together trees). What remains is NRLMSISE-00's own cost per call, so a further cut would need fewer calls (for example a density held over a debris sub-step, or the debris on a cheaper air), which is a change of answer and was not measured.
- **4.ค's cost is mostly an allocation, and it can be had bit for bit.** The general routine spends most of its median time, and all of its spread, allocating its two work arrays. Kept arrays and tabled coefficients give the same doubles at 2.1 µs against 5.5 to 7.4, and the fleet ×2.88 against ×7.09. The flight's own Earth angle is already the exact turn (bit-identical to `framesAt`'s at zero EOP), so `framesAt` per evaluation (9.1 µs) is not needed. Holding the angle over a step is not exact and saves almost nothing. The debris on degree 2 would bring the field's share down from ×2.88 to ×1.47, at a median 12 m and at most 20 km in an impact point. The owner chose the full field everywhere, so this is only the price of that choice.
- **5.ข weighs 75 kB if imported, about 0.5 kB if fetched.** The table is already precached as data. Fetching it, or giving it to the worker from the page, keeps the D-38 raise for all three at about +4 kB per group. Importing it makes it about +79 kB and puts a second copy into every flight worker's load. Either way the table starts in 2019. Its effect on the 2026 fleet is micrometres in the apsides but 3.2e-5° in the node, about 3.8 to 3.9 m along the 500 and 600 km orbits (13 m at a GTO's apogee). Its value is for flights on dates the table holds. The historical flights would fly on 2019's held values unless the table is extended back (not measured).
- **8.ข needs a decision about where NRLMSISE-00 lives.** The propagator guard (`tests/propagator.test.ts`) forbids the flight to import `src/astro/propagate`, and the draft's §5 shape says the same; no variant measured here passes it. NRLMSISE-00, its coefficients and the indices are 30.4 kB on their own (Am). The way that does not weigh more is to move them, unchanged, out of `propagate` into the base or a module of their own, which `density.ts` and the flight both import. The guard and §5 would name it.
- **The solar indices matter as much as the model.** On the in-flight re-entry of a 200 × 500 km stack, ECSS low against high is a factor of 3.5 in days. The day's indices of September 2026 give 1.3 to 1.4 times the table's days, ECSS moderate 1.1. The flight then needs the day's activity in the worker: the series is built from the history chunk (206,839 B, already precached) and the space-weather snapshot. That is a load or a message from the page, not built here. With the indices held at one level the flights' insertions move by tens of metres only.
- **For D-38 (question 13):** with all three on the seams, the measured raise is about +4 kB in `other chunks` and `precache code` with the table fetched, or +79 kB with it imported. Each flying worker loads +54 or +130 kB. On the same flights as the seams, the three answers cost ×2.87 in the fleet's flying time with the cheap air route and the fast field (×3.84 with `airDensity` as it is, ×5.10 with the general field too); against today's tree, which flies different flights, that is ×6.9 (×9.2, ×12.3). These are unit-probe ratios on the 27 rows; the heavy and fleet suites' times were not measured.

## Found in passing (reported, not changed)

- **The refs report's 4k says debris re-entering from orbit is "counted burned up" in the debris readout.** In the code read, `pieceTally` (`ui/telemetry.ts:93-104`) counts "burned up" only for pieces with `fragmentOf`, Vostok-1's instrument module (`sim/module-entry.ts:184`, `:335`). A piece handed back to the drag path ends as an impact. Measured: no fleet piece ends `burnup` in any tree.
- **`airDensity`'s one kept frame matrix is recomputed for 64.2 % of its calls in flight** (TC, revision): for 50.0 % of the vehicle's, since each RK4 step brings two new instants, and for 74.6 % of the debris's. Derived from the fleet times, a call costs 15.1 µs in flight against 6.0 µs in the bench at a kept instant.
- **The general field routine's time is mostly its per-call allocation** (above). This bears on W-O's propagator too, which calls the same routine; not measured there.
- **The Earth-orientation snapshot starts at 2019-01-01**, so the base's `eopAt` gives every flight before it 2019's first values marked `held`.

## Not measured, and why

- **The six-DOF flights.** The rigid path has its own air and gravity (`rigid/runtime.ts`), which none of these switches touches, and no six-DOF run was allowed here. 8.ข and 4.ค for the six-DOF are neither switched nor timed.
- **The heavy and fleet suites' times.** None was run; the ratios are the 27 fleet rows in unit probes.
- **The planner's own predictions:** `physicalApsides`, `propagateJ2Coast` and the return guidance's descent predictor keep their own J2 and air in every tree. Only what the closure flies was switched.
- **NRLMSISE-00's temperature and the speed of sound:** only the density was switched. Mach and the drag coefficient above 86 km still come from the table's temperature. The flight's 1,000 km top of drag was kept: the lifetime model has air to 2,500 km, and 1,008 of today's evaluations lie above 1,000 km.
- **The indices for other dates, and ECSS low and high in the fleet flights:** the levels were flown only in the decay probe. How the flight would receive the day's series (worker load or message) and its size were not built.
- **Burn-up:** no probe flies Vostok-1's instrument module, the only path that ends a piece burned up.
- **How long the app steps a flight after it ends** (refs 4k): not traced. The decay probe measures what `evt.reentry` would say if it did.
- **A density held over a debris sub-step, the debris on a cheaper air, or a per-body cache for `airDensity`:** not tried. The first two change the answer. A cache per body could at best bring the debris's recompute share from 74.6 % to the 50 % a body has when stepped alone. What that would save in time was not measured; Ac's turn avoids the matrix altogether.
- **The table extended before 2019, and the pole in the pads and heights (W)**: not built.
- **The time of F and Ff over flights' Ga in the coasts and forecasts alone:** only the fleet rows, the placement and lesson flights and Apollo were flown.
- **`tests/assessment-flights.test.ts`, `tests/lesson-packs.test.ts` and the D01 fingerprint test** were not run on these trees. The probes measured what they pin.
- **`run_all.sh` end to end:** it was run stage by stage as written (`trees bench build`, then `trees bench flights decay steps unit time`, then `time2 tables`, then after the review `review tables`, `review` twice, the second time after TA was made to count the coasts' evaluations); the first bench run used the bench before its two splitting rows were added and is superseded. The stage order in the script's default is the documented one, not the order run.
