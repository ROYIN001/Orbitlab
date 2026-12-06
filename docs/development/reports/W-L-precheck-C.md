# W-L pre-check C: the step schedule's events case and the sub-step case, measured before any implementation

> **What this is.** A pre-check of two of Task 1's cases in the S20 W-L plan (`docs/development/plan/S20-WL.md`, Task 3 (k); Task 1's rows `astro-wl: the step schedule's events` and `astro-wl: the sub-step count`, and their deliberate breaks). It answers the five problems a reader found in them. Made on 2026-12-06 in a throwaway detached worktree of main at `c27b3754`. No tracked file of any checkout was changed; nothing was committed or pushed.
>
> **Tools.** The scratch switches of the steps measurement (`tests/fixtures/astro/evidence/wl-steps/apply_probe.py`, "steps") with three added rounds: J (a density step at 86 km), W (the event clamps' threshold), Z (the sub-steps' forces held), K and M (F's two halves apart), L's landings off by kind, U (the depletion sensor's slack), V (the strap-on throttle step from 20 s), and O/Y (the ascent's step grid shifted against the flight). Every flag at its default flies today's code: the 27 D01 hashes pass after each round. Point-mass flights only. No six-DOF flight was run. Every script, probe, switch and output is in [`tests/fixtures/astro/evidence/wl-precheck/c/`](../../../tests/fixtures/astro/evidence/wl-precheck/c/) (cited below as `out/`); its `README.md` lists each with the command that made it. `events-A.jsonl` (1.1 MB) is not committed and is made again by its command.
>
> **Rows.** `f9iss` (the step-halving case's Falcon 9 to the ISS), `falcon9/leo/50`, `ariane64/gto/50`, `vegac/sso/50`, `soyuz21b/leo/50`, `protonm/gto/50`, `angaraa5/leo/25` and `falconheavy/leo/50` by `flyCase`'s configuration, and Apollo 11's Saturn V AS-506 ascent as the watch mission flies it (point mass). Apollo was cheap: its ascent to T+700 s is 5,900 steps, 0.25 s.
>
> Measurement and interpretation are kept apart. Each section gives what was **Measured**, then what is **Proposed**.

## In short

- **The events case can be made exact and implementation-independent.** Five assertions (E1 to E5 below) fail today's code on every row, pass the four fixes with the two more found here (LSHF with U and V) on every row with margins of 10 to 10⁵, and catch each of the plan's deliberate breaks. LSHF alone fails E1b on Angara and Falcon Heavy (V) and E2 and E3 on AS-506 (U). (Corrected after the independent review: this sentence first said "the four fixes".)
- **Two more defects of the same family.** Neither is in S, L, H or F as written.
  - **The depletion sensor can miss a landed boundary by rounding.** On Apollo 11's S-II, LSHF's split ends the step on the boundary, the sensor does not trip, and the cut-off comes one step later (1.7e-3 s). A slack of flow × 1e-6 s in the sensor fixes it (U). U changes no fleet row.
  - **The strap-on throttle step is applied one step late.** `throttleWithBoosters` tests `t − ignitionTime > 20` at the step start, so a step that starts exactly at 20 s is flown unclamped. Angara and Falcon Heavy apply it at T+17.6 s, not 17.5 s, under both today's code and LSHF. The 0.1 s grid already lands the instant, so "within 1e-6 s of a step end" cannot see this. `>= 20 − 1e-9` fixes it (V). V flips no gate verdict, but it moves `angaraa5/leo/25`'s insertion apogee by 303 km (509 to 812 km).
- **Case (iii) at k = 2 and 4 under the convergence loop cannot pass, and the reason is the loop's.** Lowering the clamp threshold from 1e-4 to 1e-10 s brings the release to within 1e-9 s of T+0. A capped loop (`min(suggestedDt(), 0.1/k)`) gives T+0 within 7.5e-14 s at every k.
- **The sub-step case's ratio bound is an accident of today's step grid.** It also fails without the 86 km step.
  - H alone, which lifts off 0.1 s earlier against the same grid, takes Falcon 9's e2/e4 at T+120 s from 13.15 to 1.43.
  - Across 59 runs of the three rows (30 grid alignments, most with and without the step), the plan's ratios pass at one: today's alignment without the step.
  - The 1 cm bound at k = 1 fails at 26 of the 59 (Ariane 64 up to 2.6 cm).
  - The 86 km step itself is small next to this. It lowers Falcon 9's ratios at T+300 and 500 s to 5.6 to 9.7 at today's alignment, and moves the maxima by under 12 %.
  - Proposed instead: e1 ≤ 5 cm and e8 ≤ 2 mm at each checkpoint, and e1 ≥ 1e-6 m at T+500 s. These pass all 59 runs, with and without the step.
- **The six-DOF is touched by H, F and (as written) L.** H and F are shared code. L's landings in `suggestedDt` have no point-mass guard. S is point-mass only.

## A. The events case

### Measured

**The instants on each row.** Each instant below is computed from the specs and the logged states, not from where the steps end.

| Kind | Rows where it occurs (to the end of the ascent) |
|---|---|
| Depletion, core | every row: F9 S1; A64 Vulcain core; Vega-C P120C, Z40; Soyuz Blok I; Proton stages 1 to 3; Angara core, URM-2; FH core; AS506 S-IC, S-II |
| Depletion, strap-on | A64 P120C; Angara URM-1; FH side cores |
| Commanded cut-off (`cutoffAt`, level-0 thrust step) and hot-stage light | Soyuz only (core at 286.58 s, strap-ons at 117.7 s, Blok I lit at 286.34 s) |
| Start-up end after T+0 | every row (next stages); strap-ons only on A64 (solids lit at T+0, end T+0.3 s) |
| Tail-off end while attached | F9 S1 and S2, A64 core and ULPM, Vega-C Z9, Soyuz Blok I and Fregat, Proton p3 and Briz-M, Angara URM-2 and Briz-M, FH core, side cores and S2, AS506 S-IVB. A solid's 5 s tail-off ends after its 1 to 2 s separation delay, so it is not an instant |
| Thrust step and ramp end | Soyuz only (112 s, ramp to 112.25 s) |
| Strap-on throttle step (`throttleWithBoosters`) | Angara and FH only (17.5 s) |
| Engine events | AS506 only (S-IC +137.7 s, S-II +294.9 and +332.32 s) |
| Jettisons | Soyuz (aft skirt, Blok I +14.06 s) and AS506 (interstage +26.58, tower +32.18 s) |
| Timed fairing, `sepTime` | A64 (200 s), Vega-C (220 s), Soyuz (208.4 s) |
| Timed fairing, `sepAfterIgnition` | Proton (p3 + 10 s), Angara (URM-2 + 9 s) |
| Placard fairing | F9 rows and FH |

On the plan's three rows (`falcon9/leo/50`, `ariane64/gto/50`, `vegac/sso/50`), these never occur: commanded cut-offs, hot staging, thrust steps and ramps, the strap-on throttle step, engine events, jettisons and `sepAfterIgnition`.

**Distance from each instant to the nearest step end** (s; the largest per kind and row; after T+0; `out/events-A-kinds.txt`):

| Kind | Today (base) | LSHF |
|---|---|---|
| Depletion | 0.021 (Vega-C) to 0.12 (Soyuz, Angara) on every row | 0 on every row |
| Start-up end | 0.05 (Vega-C Z9), 0.01 (Soyuz Blok I); others ≤ 9e-13 | ≤ 9.1e-13 |
| Tail-off end | 0.05 (F9, FH, AS506), 0.01 (Angara); others 0 | 0 |
| Thrust ramp end | 0.05 (Soyuz) | 0 |
| Thrust step, commanded cut-offs, hot light | ≤ 2.4e-12 (landed today by `nextPlannedChange` and the pending clamp) | the same |
| Engine event | 0.08 (AS506 mixture shift); the two cut-offs ≤ 3.4e-12 | ≤ 3.4e-12 |
| Jettison | 0.05 (Soyuz), 0.02 (AS506) | ≤ 3.1e-13 |
| Timed fairing | 0.10 (A64, Soyuz), 0.05 (Vega-C); 0 (Proton, Angara) | 0 |
| Strap-on throttle step | 1.8e-14 (Angara, FH: on the 0.1 s grid) | 1.8e-14 |

**Where the flight acts on an instant** (the start of the step in which the change is applied, minus the instant):

| Instant | Today | LSHF | LSHF with V |
|---|---|---|---|
| Strap-on throttle step, Angara and FH | +0.1 s: steps [17.5, 17.6] fly at full thrust, the clamp starts at 17.6 s | +0.1 s, the same | 1.8e-14 s |
| Soyuz aft skirt | +0.2 s | 0 | 0 |
| AS506 engine event, mixture shift | +0.08 s | 0 | 0 |
| AS506 jettisons | +0.02 s | ≤ 3.1e-13 | ≤ 3.1e-13 |
| Timed fairing: jettison step end − timed instant | A64 +0.15, Vega-C +0.05, Soyuz +0.15, Proton 0, Angara 0 | 0 on every row (exactly) | 0 |

The strict `t − ignitionTime > 20` (`vehicle.ts:611-613`, `:807`) is read at the step start. At the step starting at 17.5 s it reads 20 − 1.8e-14 (or 20 exactly with a landed step), so the clamp waits a step.

**Depletion: the proposed independent definition, tested.** At the step whose end first sets `burnedOut`, with `u1` the usable propellant after the step and `flow` the level `consume` used:

`t_d = t_end + (u1 − tailoffReserve(e, flow)) / flow`

This is the same as `t_start + (u0 − R)/flow` unless `consume` clamps the propellant at burnout; the probe computes the `u0` form, which is the split's own arithmetic and gives exactly 0 under the fixes (the `u1` form gives up to 5.3e-14 s). The details that make it exact:
- For a core, `flow = VehicleModel.enginesRunning(st) × engineMassFlow(st.spec.engine) × st.level`. `st.level` is read after the step. `st.spec` is the live one: S-II's mixture shift replaces `spec.engine`.
- For a strap-on group, `flow = b.spec.engine.count × engineMassFlow(b.spec.engine) × b.level`. This is per booster, as `b.propellant` is.
- `u` comes from `usablePropellant` or `usableBoosterPropellant`.
- A commanded cut-off is not a depletion. Its instant is where the stage's (or the group's) command clock reaches `cutoffAt` (or the level-0 step), interpolated between the clock's values before and after the step.

| Row, element (delay) | t_d (s) | Today: fraction of its step at t_d; step end − t_d; cut-off event − t_d; separation due − (t_d + delay) | LSHF |
|---|---|---|---|
| f9iss S1 (3) | 156.373 | 0.729; +0.027; −0.073; −0.073 | 0; 0; 0; 0 |
| falcon9/leo/50 S1 (3) | 156.963 | 0.635; +0.037; −0.063; −0.063 | 0 |
| A64 core (3) | 445.100 | 0.798; +0.050; −0.200; −0.200 | 0 |
| A64 P120C (2) | 135.397 | 0.967; +0.003; −0.097; −0.097 | 0 |
| Vega-C P120C (1) | 134.821 | 0.214; +0.079; −0.021; −0.021 | 0 |
| Vega-C Z40 (2) | 228.812 | 0.046; +0.238; −0.012; −0.012 | 0 |
| Soyuz strap-ons, commanded (0.4) | 117.7 | landed; event −0.1; due −0.1 | 0 |
| Soyuz Blok I (2) | 561.731 | 0.524; +0.119; −0.131; −0.131 | 0 |
| Proton p1 (0) | 113.715 | 0.153; +0.085; −0.015; due −0.015, separated at +0.085 | 0 |
| Proton p2 (1), p3 (2) | 330.729, 574.873 | 0.317 and 0.890; up to +0.171; up to −0.223; up to −0.223 | 0 |
| Angara URM-1 (1), core (1), URM-2 (2) | 201.859, 330.731, 761.112 | 0.10 to 0.59; up to +0.119; up to −0.131; up to −0.131 | 0 |
| FH side cores (2), core (3) | 161.625, 215.015 | 0.25 and 0.26; up to +0.185; up to −0.065; up to −0.065 | 0 |
| AS506 S-IC (0.67) | 161.472 | 0.718; +0.028; −0.072; −0.072 | 0 |
| AS506 S-II (0.78) | 548.059 | 0.678; +0.081; −0.169; −0.169 | **+0.00168 on all four**: the split step ended at t_d with `u1 − R` just above 0 by rounding, the sensor did not trip, and it tripped at the end of the next step. With U: 0 |

Under LSHF `(u1 − R)/flow` at the burnout step is between −2.1e-14 and +5.3e-14 s on every other element. Today it is −0.0033 to −0.238 s.

**The hold-down release** (`out/events-A.jsonl`; `out/liftoff-A.txt`):

| | Today | LSHF |
|---|---|---|
| Flight's own step (k = 1), rows whose first stage lights before T+0 (F9, Soyuz, Proton, Angara, FH, AS506) | T+0.100 s (the step end before is −1.879e-14 s) | T−1.879e-14 s |
| A64, Vega-C (solids lit at T+0) | T+0.200 s | T+0.200 s: the step-averaged start-up thrust first exceeds the weight there; H does not apply |
| Convergence loop `step(suggestedDt()/k)`, F9, k = 2, 4, 8, 64 | 0.049902, 0.024925, 0.012403, 0.001463 s | the same: the step end before T+0 is at −9.78e-5, −7.53e-5, −9.66e-5, −9.95e-5 s |
| The same loop, clamp threshold 1e-10 s (W) | 0.05, 0.025, 0.0125, 0.0015625 s (one prelaunch step late) | −7.5e-10, −7.6e-10, −9.9e-10, −9.95e-10 s |
| Capped loop `step(min(suggestedDt(), 0.1/k))`, k = 1, 2, 4, 8, 64 | 0.1/k | −5e-16 to −7.5e-14 s |

So under the convergence loop the release moves because the loop divides the clamped step. Below the clamp's `gap > 1e-4` (`simulation.ts:753`) the steps approach T+0 geometrically and stop landing. With the threshold lowered, H's slack takes the release to T−0 at every k, but with W the last margin is only 5e-12 s against H's 1e-9 s. The flight's own release (k = 1, and any k under the capped loop) is at T−0 with LSHF.

**The fairing.** What F passes to `checkFairing` at the step end: `alt` = `norm(r) − R_EARTH`, `q` = ½·ρ·airspeed², `rho` = ρ, `airspeed` = `|v − ω × r|`. Here ρ is `atmosphere(max(0, alt)).rho`, times the Monte Carlo `densityFactor` when there is one. Compared with what a test reads after `sim.step` (`state.altitude`, `state.airspeed`, and `atmosphere(max(0, state.altitude)).rho`), the differences are 0 for alt, rho and airspeed and at most 1 ulp for q, on every row (`hookEndMinusState`). `state.q` leaves out the density factor (`updateDerived`). It equals F's q only when there is no factor, as on every `flyCase` row. Today's start values are the previous step end's state in the same way.

Placard fairings, at the jettison step (`out/events-A-main.txt`). Heat flux is the binding quantity on every row. q is 0.26 to 0.42 Pa against 1,100 Pa. The floor (80 km) was passed long before (alt 109 to 119 km). The backstop (150 km) was not reached.

| Row | Today: jettison step; heat flux start → end (W/m²); rule met at start / end | LSHF: jettison step length; heat flux start → end; met at start / end; crossing at fraction of the step; end − crossing |
|---|---|---|
| f9iss | [221.25, 221.50]; 1121.9 → 1103.0; yes / yes. The crossing was in the step before; the end is past the limit by 1.69 of the step's change (2.8 %) | 2.8e-7 s; 1135.000014 → 1134.999992; no / yes; 0.642; 1.0e-7 s (6.8e-9 relative) |
| falcon9/leo/50 | [218.35, 218.60]; 1123.3 → 1102.5; yes / yes | 1.43e-4 s; 1135.012 → 1135.000 (below); no / yes; 0.9997; 4.4e-8 s (3.3e-9) |
| falconheavy/leo/50 | [220.70, 220.95]; 1125.1 → 1104.1; yes / yes | 1.76e-4 s; 1135.015 → 1135.000; no / yes; 0.99995; 9.1e-9 s (6.9e-10). With UV: 1.0e-7 s |

### Proposed

The test flies each row with `sim.step(sim.suggestedDt())` to the end of the ascent. Before the first step and after every step it logs:
- `state.t`, `state.altitude`, `state.airspeed`;
- per stage: `attached`, `ignited`, `cutoff`, `burnedOut`, `usablePropellant`, `level`, `cutoffTime`, `ignitionTime`, `startTime`, `commandClock`, `engineEventsDone`, `jettisonsDone`;
- per strap-on group: the same fields;
- `fairingAttached`, `sim.pending`, and the new events.

Each instant is computed from the specs and these logs.

| | Assertion | Bound | Today | LSHF + U + V | Breaks it catches |
|---|---|---|---|---|---|
| E1 | Each known instant after T+0 is within the bound of some step end. The instants: start-up end (`startTime + engineStartupS`), tail-off end while attached (`cutoffTime/burnoutTime + TAILOFF_SPAN·engineTailoffS`), thrust step and ramp end (command clock interpolated), engine event and jettison (`ignitionTime + t`), timed fairing (`sepTime`; `ignitionTime + delay`), strap-on throttle step (`ignitionTime + 20`), commanded cut-off and hot light (command clock) | 1e-6 s | fails on 8 of 9 rows, by 0.01 to 0.1 s (Proton happens to land all of its instants) | ≤ 3.4e-12 s (margin 3e5) | L's kinds off: start-up (Vega-C, Soyuz), tail-off (F9, Angara, FH, AS506), ramp (Soyuz), engine event (AS506), jettison (Soyuz, AS506), timed fairing (A64, Vega-C, Soyuz). The strap-on throttle step is on the grid on every row, so turning its landing off is not caught |
| E1b | Where the flight acts. The strap-on throttle step's first clamped step, and the step in which an engine event's or a jettison's counter moves, start within the bound of the instant. A timed fairing goes at a step end in [instant, instant + bound] | 1e-6 s | fails on 6 rows (+0.05 to +0.2 s) | ≤ 3.4e-12 s. LSHF without V fails on Angara and FH (+0.1 s) | the throttle step's strict `> 20` (V off); the engine-event and jettison landings off; the timed-fairing landing off |
| E2 | For each depletion: the step that first sets `burnedOut` ends within the bound of `t_d = t_end + (u1 − tailoffReserve(e, flow))/flow`; `cutoffTime` (or `burnoutTime`) and the cut-off event (`evt.meco`, `evt.stageCutoff`, `evt.boosterBurnout`) are within the bound of `t_d`. A commanded cut-off is checked the same way against its command-clock instant | 1e-6 s | fails on every row, 0.063 to 0.24 s | exactly 0 | S off (the event is stamped at the split step's start: 0.045 to 0.22 s); the depletion split off (0.006 to 0.22 s). Without U it fails on AS506's S-II (1.7e-3 s) |
| E3 | Each separation that follows a depletion or a commanded cut-off with a delay above 0 is due at `t_d + delay` (the new `stageSep`/`boosterSep` in `sim.pending`) and happens there (`evt.stageSep`/`evt.boosterSep`, or the step end at which `attached` turns false). The delay is the strap-on group's `sepDelay ?? 2`, or the next stage's `sepDelay ?? 2` (`?? 0` if it is hot-staged) | 1e-6 s | fails on every row, 0.021 to 0.22 s | ≤ 1.1e-13 s | S off; the depletion split off. A delay-0 separation (Proton p1) is scheduled and fired inside one step, so its due time cannot be seen from outside; it is left out |
| E4 | At the flight's own step (k = 1), the release (`evt.liftoff`) is at T+0. Only on rows whose first stage lights before T+0 (F9, and Soyuz, Proton, FH, AS506 if added) | 1e-9 s | +0.1 s | 1.9e-14 s (margin 5e4) | H off (+0.1 s on every such row) |
| E4' (optional) | The same under the capped loop `sim.step(Math.min(sim.suggestedDt(), 0.1 / k))` for k = 2, 4 | 1e-9 s | 0.05, 0.025 s | ≤ 4.7e-15 s | H off. Under the convergence test's own loop it cannot pass; the cause is the 1e-4 s clamp, not the flight |
| E5 | Placard fairing. The jettison step end's state meets the rule: `sim.staging.fairingReleased(state.altitude, q, ρ, state.airspeed)` with ρ = `atmosphere(max(0, state.altitude)).rho × (densityFactor ?? 1)` and q = ½ρ·airspeed². The step end before does not. The binding quantity's crossing, linear between those two step ends, is within the bound before the jettison step end | 1e-6 s | fails: the step end before already meets the rule (F9 rows, FH) | met / not met; crossing ≤ 1.0e-7 s before (margin 10) | F judged on step-start values (K: the step end before meets it); F's landing off (M: 0.054 to 0.15 s) |

**Rows.** The plan's three rows exercise only depletion, start-up and tail-off ends, `sepTime`, the placard fairing and the release. Proposed:
- `soyuz21b/leo/50`: thrust step and ramp, commanded cut-offs, hot staging, the aft-skirt jettison, `sepTime`;
- `falconheavy/leo/50`: the strap-on throttle step, the placard again;
- `protonm/gto/50`: `sepAfterIgnition`, a delay-0 separation;
- Apollo 11's AS506 ascent: engine events and jettisons. It is the only flight with engine events, and it found U.

`angaraa5/leo/25` covers nothing the others do not. It is the fragile row: V moves its insertion apogee by 303 km. The seven flights cost 0.07 to 0.55 s each today, with the logging.

**What the plan should decide.** E1b on the strap-on throttle step fails LSHF as the steps report wrote it. Either (k) takes V, a fifth defect of the same family as H (a boundary test against a landed step), or the case drops that instant. E2 and E3 on AS506 fail without U. Either (k) takes U (a sensor slack matching the split's own `left > flow × 1e-6`), or the case leaves Apollo out and the fragility stays. U moves no fleet row. V flips no gate verdict and moves `angaraa5/leo/25` (insertion apogee 509 → 812 km, insertion at T+1,070 s instead of 954 s) and FH by 0.26 km (`out/fleet-UV-tables.txt`).

## B. The sub-step case with a density step at 86 km

### Measured

**Crossing 86 km** (`|r| − R_EARTH`, today's schedule; `out/cross-B.txt`): once, going up.

| Row | Step that crosses 86 km |
|---|---|
| f9iss | [176.6, 176.7] s |
| ariane64/gto/50 | [131.1, 131.2] s |
| vegac/sso/50 | [141.9, 142.0] s |

So T+120 s is before the crossing on every row. T+300 and 500 s are after it.

**Today's alignment, without and with J** (position error against k = 64, m; `out/conv-sub-B-tables.txt`). The base rows reproduce steps §1b exactly.

| Row, checkpoint | base: e1; e2/e4, e4/e8 | J: e1; e2/e4, e4/e8 |
|---|---|---|
| f9iss T+120 | 2.52e-4; 13.15, 31.70 | the same |
| f9iss T+300 | 7.54e-4; 12.83, 20.12 | 6.18e-4; **6.99**, 9.69 |
| f9iss T+500 | 1.46e-3; 13.07, 22.13 | 1.03e-3; **5.64**, **7.77** |
| A64 T+300, T+500 | 2.47e-3, 4.94e-3 | 2.63e-3, 5.31e-3 |
| Vega-C T+300, T+500 | 9.01e-4, 1.85e-3 | 8.87e-4, 1.82e-3 (e4 > e2 at T+500) |

With J, e8 grows at T+300 and 500 s: F9 3.1e-6 → 2.0e-5 m, A64 3.4e-5 → 5.4e-5 m. This is the first-order term of a jump that RK4 integrates within a step.

**The flight against its grid** (`out/conv-sub-B2-tables.txt`, `out/sub-dist.txt`, `out/sub-verdicts.txt`):
- H alone, LSHF and LSHFUV, with no density step, give Falcon 9 at T+120 s e1/e2 7.64, **e2/e4 1.43**, e4/e8 5.53.
- L, S and F alone leave T+120 s unchanged.
- The error pattern depends on where the drag's non-smooth points fall within the 0.1 s steps (inferred: no drag, no error, steps §1b).
- Across 59 runs of the three rows over 30 alignments (today's; H's, as LSHFUV; O1 to O7, the grid shifted by 12.5 ms steps; Y01 to Y19, by 5 ms steps; LSHFUV with O2 and O5), most without and with J:

| | Without J | With J |
|---|---|---|
| Largest e1 | A64 2.61 cm, F9 5.4 mm, Vega-C 1.14 cm | A64 2.63 cm, F9 5.2 mm, Vega-C 1.15 cm |
| Largest e2, e4, e8 (all A64, T+500 s) | — | 6.6 mm, 1.8 mm, 0.48 mm |
| e1 > 1 cm | A64 16 of 84 checkpoints, Vega-C 1 of 84 | A64 16 of 93, Vega-C 1 of 93 |
| Smallest e1/e8 | F9 38, A64 1.7, Vega-C 1.4 | F9 0.62, A64 1.7, Vega-C 1.1 |
| F9 at T+120 s: smallest e2/e4, e4/e8 | 0.41, 0.21 | the same |
| Smallest e1 at T+500 s | 2.4e-4 m | 2.8e-5 m |

| Bound set | Runs where it passes (of 59) |
|---|---|
| The plan's (1 cm at k = 1; F9 ratios ≥ 8 from T+120 s) | 1 (today's) |
| The plan's 1 cm alone | 33 |
| The plan's ratios alone | 1 |
| Proposed below | 59 |

**The break "the sub-steps' forces held at the step start"** (Z: with a count above 1, every sub-step uses the acceleration evaluated once at the step start):
- At k ≥ 2 the held acceleration integrates the same way at every k, so e2, e4 and e8 are at round-off (4e-8 to 4.9e-7 m).
- e1 is 39 to 900 m at the checkpoints (6.2 to 12 m at T+60 s): RK4 against a constant acceleration over each 0.1 to 0.25 s step.
- The plan's bounds catch it: 1 cm, and ratios of 0.25 to 3.4.
- If the held force also replaced k = 1, today's run would no longer be reproduced, and the case's bit-for-bit part (i) would catch it. That is by construction; it was not run.

**Time** (`out/conv-sub-B-timing.txt`, three rounds). The case (k = 1, 2, 4, 8 and 64 to T+500 s, three rows) takes 1.96 to 2.65 s. k = 64 is 1.27 to 1.45 s of it. At 3 to 7 times today's cost per force evaluation, k = 64 would take about 4 to 10 s and the case about 5 to 12 s (inferred, not measured).

### Proposed

The sub-step case, part (ii). Fly Falcon 9 (`f9iss`), `ariane64/gto/50` and `vegac/sso/50` on the flight's own schedule, with `pointMassSubsteps` k = 1, 2, 4, 8 and 64. Take the position at T+120, 300 and 500 s.

| Assertion | Bound | Today (worst of 3 × 3) | Worst over the 59 runs, with or without the 86 km step | Breaks |
|---|---|---|---|---|
| \|x(1) − x(64)\| at each checkpoint | ≤ 5 cm | 4.9 mm | 2.63 cm (margin 1.9) | held forces: 39 to 900 m |
| \|x(8) − x(64)\| at each checkpoint | ≤ 2 mm | 5.6e-5 m | 4.8e-4 m (margin 4.2) | — (held: round-off) |
| \|x(1) − x(64)\| at T+500 s on each row | ≥ 1e-6 m | 1.5e-3 m | 2.8e-5 m (margin 28) | an option that is ignored (every run identical: 0) |

- Drop the ratio clause. The plan's ratios held in one run of 59, and F9's e2/e4 at T+120 s went as low as 0.41.
- If a ratio is wanted, take it at T+120 s only (before 86 km on every row). It held at today's alignment only (13.15 and 31.70) and failed after H.
- The plan's "a miss on the head is a finding, not a bound to move" would then rest on bounds that do not depend on where the flight falls against its grid. With the plan's bounds, H alone already fails the head.
- Part (i) stays as the plan has it.
- Timeout: 120 s for the case (10 times the high estimate).

## C. How the six-DOF is touched by S, L, H and F as the switches are written

From reading the code, plus the clock arithmetic in `out/sixdof-clock.mjs`.

- **S: not touched.** The switch reads `if (this.rigidRuntime || __probe.stage)` to advance the clock before `consume` and the staging handlers. The six-DOF already does this (`simulation.ts:1221`).
- **L: touched as written.**
  - The depletion split is the six-DOF's own (`simulation.ts:1048`), unchanged.
  - L's landings in `suggestedDt` (`__nextKnown`, and the timed fairing) have no `!this.rigidRuntime` guard. They run after the six-DOF's clamp to its 0.01 s tick, so they would cut a tick short at each known instant. The six-DOF evaluates mass and thrust at each sub-step's elapsed time (`snapshotAt`, `statesAt`), so this changes its control ticks rather than its integration (inferred).
  - The plan says "ends a point-mass step". An implementation should add the guard, or the hash file will show the six-DOF moving.
  - `engineSchedule` is shared and acts at a tick's start, so a six-DOF engine event is up to 0.01 s late today.
- **H: touched (shared code).** `stepPrelaunch`'s release test (`simulation.ts:884`) runs for both models. The six-DOF's prelaunch ticks are 0.01 s (the clamp to `rigidDt`; `heldCoastWindow` is 0 there). The arithmetic of its clock reaches the `liftoff` action at T−1.69e-13 s, where `s.t >= 0` fails. So today every six-DOF flight whose first stage lights before T+0 releases 0.01 s late, and H moves it to T−0 (inferred; no six-DOF flight run). The same arithmetic gives the point mass's −1.879e-14 s exactly.
- **F: touched (shared code), in timing and in what it reads.**
  - `checkFairing`'s call in `stepFlight` serves both models. F's landing in `suggestedDt` has no rigid guard either.
  - For the six-DOF, today's start values take the air velocity from `rigidRuntime.airVelocity(s, s.t)`, which includes the wind. F as written passes the windless `|v − ω × r|` at the end state (and `__fairNow` does the same). In the six-DOF that changes which air speed the rule reads, not only when it reads it.
  - An implementation should take the end-state air speed from the function the step start uses.
- **U and V, if taken:** `consume` and `thrust` are shared. U removes the same rounding miss from the six-DOF's split. V moves the six-DOF's strap-on throttle step by one 0.01 s tick (Angara, Falcon Heavy).
- **J and the sub-step count:** the point-mass branch only.

## Not measured, and why

- **Any implementation.** Every switch is a scratch measurement. The assertions were run as probes in the shape a test would take, reading only the public API, except two scratch hooks: what `checkFairing` was passed, and pending due times fired within a step.
- **The real group (d), and W-L's other forces.**
  - J stands in for the 6 % step at 86 km only.
  - The grid offsets stand in for W-L moving the flight against its 0.1 s grid. The head's alignment is unknown, so the bounds are set over 59 runs at 30 alignments, not predicted.
  - The cost per force evaluation (3 to 7 times) is the plan's figure, not measured.
- **The six-DOF.** Nothing was flown (the rules). Section C is code reading and clock arithmetic.
- **The strap-on throttle step's landing as a break.** On every fleet row the instant falls on the 0.1 s grid, so turning L's landing of it off cannot be seen. Only a vehicle lit off the grid would show it.
- **A delay-0 separation's due time.** It is scheduled and fired inside one step, so a test cannot read it. Measured with a hook: Proton p1 is due 0.015 s before t_d today, and 0 with LSHF.
- **Why V moves `angaraa5/leo/25` by 303 km.** The row is the fragile one of steps §2; the path was not traced.
- **Another form of the held-force break.** A sub-step that restarts the mass at the step's start value was not run.
- **The events case under divided steps other than for the release.** The convergence loop also stops landing pending actions within 1e-4 s of them; not measured beyond the release.
