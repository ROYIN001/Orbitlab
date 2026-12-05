# W-L measurement: why the point-mass step schedule converges at first order (answer 26.ก)

> **What this is.** The measurement the owner asked for on 2026-12-04 ("26.ก"): before W-L is dispatched, find why the point-mass flight's step schedule converges at about first order and not fourth, and whether the fix is local. Made on 2026-12-04 in a throwaway detached worktree of main at `c27b3754`. It changes no tracked file of any existing worktree; nothing was committed or pushed. Every probe (kept as `.ts.txt`), the script that makes the scratch switches ([`tests/fixtures/astro/evidence/wl-steps/apply_probe.py`](../../../tests/fixtures/astro/evidence/wl-steps/apply_probe.py)), the commands ([`tests/fixtures/astro/evidence/wl-steps/run_all.sh`](../../../tests/fixtures/astro/evidence/wl-steps/run_all.sh)) and the raw outputs are in [`tests/fixtures/astro/evidence/wl-steps/`](../../../tests/fixtures/astro/evidence/wl-steps/). Runs made on earlier states of the switches are in [`tests/fixtures/astro/evidence/wl-steps/earlier/`](../../../tests/fixtures/astro/evidence/wl-steps/earlier/) (see its README). Measurement and interpretation are kept apart: everything up to "What it suggests" is measured, unless a sentence says "inferred". That section and the answer are the seat's reading.
>
> **The budget kept.** Point-mass flights only. No heavy or six-DOF suite was run. On the instrumented tree, `tests/d01-fleet-fingerprint.test.ts` and `tests/integrator-convergence.test.ts` were run after every change to the switches. With every switch off they gave the 27 recorded hashes and passed, so the instrumented tree flies today's flights bit for bit. Wall times come from single-worker vitest runs on a shared machine. The same variant differs by up to 13 % between the two orderings run, and today's own 26-row pass by up to 54 % between a first and a later pass (2.79 s against 1.81 s in the small set; 32 % in the two main runs, 1.73 to 2.29 s).
>
> **The review.** An independent reviewer (2026-12-05) re-ran four of the runs in its own scratch tree of `c27b3754`: the switches off (D01 and the convergence test pass), the `sub` and `test` harnesses for today's flight, and the small fleet set. Each matched the committed output in every field but wall time. It checked every other figure against the committed files and every code line cited. Its points (the integrator's order overstated, the fold range, eight changes called nine, two LSHF figures, a staging trace taken from earlier switch states, the wall-time noise, a wrong line) were fixed in one round and checked again. Its no-drag run is `conv-sub-N.txt`.

## The answer in short

- **The integrator is not where the order goes.** I held every decision today's flight makes (guidance direction, throttle, switches, step boundaries) and integrated each of today's steps with k RK4 sub-steps (switch C). That moves the position by **1.5 mm at T+500 s on Falcon 9, 4.9 mm on Ariane 64 and 1.9 mm on Vega-C**. RK4's own error at today's step is millimetres. Its ratios as k doubles are not a clean fourth order (1b). With no drag force (N) the error is at the round-off floor, 2e-8 to 1.7e-6 m, already at k = 1: the millimetres come with the drag term.
- **The kilometres are the flight's dependence on how often it decides.** Halving the step also halves the interval at which the point mass evaluates its guidance, holds its throttle and checks its switches. Each of these is a zero-order hold or a test made at a step boundary. That this is what makes the flight follow the finer schedule at first order is inferred; the first-order ratios are measured. Nine scratch switches (L, S, H, P, D, E, G, F, Q) each remove one such place or defect. Each was run alone except D and E, which were run only together, and H, which was run on the fleet only. None alone restores the order.
- **Is the fix local? For the integrator: in part, and it needs no flight to move.** The convergence test measures the decision cadence, not the integrator. A sub-step count per step (default 1, today's flight bit for bit, about 8 lines in `simulation.ts`) lets a test halve the integration step at a fixed cadence and see the integrator's own error: millimetres at today's step (measured). It does not give a clean fourth-order ratio on these rows (Falcon 9: 1.6, then 13, then 20 to 32), so such a test would bound the error, or take its ratios from k = 2 to 8 on Falcon 9 from T+120 s (13, then 20 to 32: a bound of about 10, not 16 ± 1); it could not hold ratios of 15 to 17 at every pair. **For the flight itself converging as the step shrinks: no.** Eight of the nine numerical changes together (LSDEGFPQ, all but H; about 190 scratch lines in three files) cut the error at today's step 1.2- to 200-fold by row and checkpoint (Falcon 9 17- to 200-fold, Ariane 64 2.3- to 18-fold, Vega-C 1.2- to 6-fold; 1e). They still leave first order on all three rows. Removing three model features as well (the solid motors' thrust profile, R; the max-Q bucket, B; the acceleration limit, A) lifts Falcon 9's gravity turn to about second order and the solid rows' coarse ratios to 4.4 to 7 at T+60 and 120 s, but no further: the finer ratios fall back to 1 to 4, Vega-C is first order at T+300 s and Falcon 9 erratic after T+120 s. The eight changes cost 1.6 to 2.3 times today's wall time (by which of today's passes they are set against) and flip one fragile row (`angaraa5/leo/25`). That is a package of its own after W-L, with model decisions in it.
- **Four small defects are local**, and W-L could take them in its re-baseline. Each recovers no order on its own. Together (LSHF) they move the 25 insertions (the 27 rows less the two that fail today without inserting) by a median of 0.31 km in apogee, and change no gate verdict:
  - separation scheduled from the burnout step's start (S);
  - changes known in advance not landed in the point mass: depletion, the ends of start-up, tail-off and thrust ramps, the strap-on throttle step, the fairing's timed jettison (L);
  - the hold-down release one prelaunch step late (H);
  - the fairing judged on step-start values (F).

## How it was measured

### The cases and the reference

- **Falcon 9 to the ISS orbit**: the case of `tests/integrator-convergence.test.ts`, "the point-mass step schedule: halving the step".
- **`ariane64/gto/50`** (four P120C solid strap-ons, a hydrogen core, Vinci) and **`vegac/sso/50`** (three solid stages, then AVUM+), as `tests/d01-fleet-fingerprint.test.ts` flies them (`flyCase`'s configuration).

Positions and velocities are compared at T+60, 120, 300 and 500 s against a run at k = 64 of the same switch set. The ratio e(k)/e(2k) is taken for k = 1, 2, 4, 8. With the reference at k = 64:
- an exactly first-order error gives 2.03, 2.07, 2.14, 2.33;
- second order gives about 4;
- fourth order gives about 16.

Vega-C is in its parking-orbit coast at T+500 s (insertion at T+338.8 s), so T+300 s is its last powered checkpoint. Its T+500 s figure is, by inference, the same error carried by the coast. The other two rows are still under power at T+500 s.

### Three harnesses

| Harness | What k divides | Notes |
|---|---|---|
| `test` | every step: `sim.step(min(sim.suggestedDt() / k, until − t))`, as the convergence test does | Also divides the clamps that land steps on events, which with `gap > 1e-4` (`simulation.ts:753`, `:758`) then approach an event geometrically and cross it by up to 1e-4 s. Also divides the prelaunch step, which moves the hold-down release (below). |
| `inside` | the regime's own step inside `suggestedDt` (0.1, 0.25, 0.02 s, the burn, coast, orbit and transient steps); the event clamps still land exactly; prelaunch is not divided | Used for every variant below. |
| `sub` | nothing in the schedule: today's steps and decisions, each step integrated with k RK4 sub-steps (switch C) | Measures the integrator alone. |

### The scratch switches

All of them are runtime flags of one instrumented tree ([`tests/fixtures/astro/evidence/wl-steps/apply_probe.py`](../../../tests/fixtures/astro/evidence/wl-steps/apply_probe.py); the full patch is [`tests/fixtures/astro/evidence/wl-steps/scratch-src.diff`](../../../tests/fixtures/astro/evidence/wl-steps/scratch-src.diff), a 509-line unified diff over `src/physics/simulation.ts`, `src/physics/sim/forces.ts` and `src/physics/vehicle.ts`). They are measurements, not implementations: each is the smallest edit that moves one thing. Line numbers are today's main.

| Switch | What it changes | Today's code it stands in for | Scratch lines |
|---|---|---|---|
| **L**, land known changes | Steps end on every change the flight knows in advance: engine events and jettisons, start-up end, tail-off end, strap-on thrust-step ramp ends, `throttleWithBoosters` at 20 s, the fairing's `sepTime` or `sepAfterIgnition`. The point mass also splits its step at the propellant boundary, as the six-DOF already does. | `suggestedDt` clamps only pending actions and `nextPlannedChange` (`simulation.ts:751–759`). The depletion split is six-DOF only (`simulation.ts:1048`). | vehicle.ts +31; simulation.ts +11, 1 changed |
| **S**, clock before staging | The point mass advances `s.t` before `consume` and the staging handlers, as the six-DOF does. | `sim/staging.ts:111` and `:255` schedule separation at `s.t + delay`, and in the point mass `s.t` is still the burnout step's start (`simulation.ts:1235` against `:1221`). | 2 changed |
| **H**, hold-down release | The release test `s.t >= 0` gets a nanosecond of slack. | `simulation.ts:884`. The step landed on the pending `liftoff` action ends at −1.88e-14 s, fails the test, and the release slips to the next prelaunch step end: T+0.1 s at k = 1, T+0.1/k under the test's harness. | 1 changed |
| **P**, pressure at each stage | The thrust's ambient-pressure term is evaluated at each RK4 stage's altitude. | The thrust is fixed at the step-start pressure (`simulation.ts:1047`, `forces.ts:28`). | simulation.ts +5; forces.ts +3 |
| **D**, direction at each stage | At each RK4 stage the guidance is evaluated without committing (phase, `kickStart`, `kickEnd`, `lastPitch` saved and restored) on the stage's state, then slew-limited from the step-start direction. The next step starts from the direction evaluated at this step's end state. | `s.dir = slerpLimited(s.dir, dirCmd, slew)` once per step, before the step, and held (`simulation.ts:1040`, `:1144`). The direction used over [t, t+dt] is the command at t, and the next step starts from it. | simulation.ts about +45; forces.ts +2 |
| **E**, with D | At each stage the guidance's vehicle-derived inputs (time to go, stage burn time and Δv left, accelerations) are read from the vehicle with its tanks advanced to the stage time. | Those inputs are computed once per step (`simulation.ts:942–962`). | +25 |
| **G**, land phase switches | Steps end at the pitch-over height (linear prediction), at the kick's end time, and at the kick-end angle (secant on the previous step). | The guidance switches phase at a step start on a condition crossed in the step before (`guidance.ts:247`, `:258`). | about +25 |
| **F**, fairing | Steps end at the placard's crossings (heat flux, q, the altitude floor and the backstop). The rule is judged on the step's end state. | `checkFairing` is passed the step-start altitude, q, ρ and airspeed and acts at the step end (`simulation.ts:1246`). | about +30 |
| **Q**, bucket edge | Steps end at the predicted crossing of `maxQThrottle.qStart`. | The bucket is decided on q at the step start (`guidance.ts:559`). | about +10 |
| **C**, sub-steps | Each step is integrated with `sub` RK4 sub-steps, controls held as today. | One `rk4Step` per step (`simulation.ts:1144`). | +8 |
| **X**, extrapolated direction | The held direction is extrapolated linearly in time from the last two steps' directions at each stage, with no extra guidance call. | as D | +15 |
| B, A, R, N (diagnostics, model changes) | B: no max-Q bucket. A: no acceleration limit. R: solid motors at their mean thrust, no regressive profile. N: no drag force. | `guidance.ts:559`, `:561`; `vehicle.ts:544`; `forces.ts` | 1–3 each |

The landings of G, Q and F end 1e-7 s past the predicted crossing. A first version stopped short when the residual was below 1e-6 s and then took a full step over the crossing, missing it by one step. That version's runs are in [`tests/fixtures/astro/evidence/wl-steps/earlier/`](../../../tests/fixtures/astro/evidence/wl-steps/earlier/).

### The probes

- [`tests/fixtures/astro/evidence/wl-steps/conv.test.ts.txt`](../../../tests/fixtures/astro/evidence/wl-steps/conv.test.ts.txt): the convergence table. Outputs: [`tests/fixtures/astro/evidence/wl-steps/conv-final.txt`](../../../tests/fixtures/astro/evidence/wl-steps/conv-final.txt), [`tests/fixtures/astro/evidence/wl-steps/conv-final-test.txt`](../../../tests/fixtures/astro/evidence/wl-steps/conv-final-test.txt) [`tests/fixtures/astro/evidence/wl-steps/conv-sub.txt`](../../../tests/fixtures/astro/evidence/wl-steps/conv-sub.txt) and [`tests/fixtures/astro/evidence/wl-steps/conv-sub-N.txt`](../../../tests/fixtures/astro/evidence/wl-steps/conv-sub-N.txt). Tables: [`tests/fixtures/astro/evidence/wl-steps/conv-tables.txt`](../../../tests/fixtures/astro/evidence/wl-steps/conv-tables.txt), [`tests/fixtures/astro/evidence/wl-steps/conv-sub-tables.txt`](../../../tests/fixtures/astro/evidence/wl-steps/conv-sub-tables.txt) and [`tests/fixtures/astro/evidence/wl-steps/conv-sub-N-tables.txt`](../../../tests/fixtures/astro/evidence/wl-steps/conv-sub-N-tables.txt).
- [`tests/fixtures/astro/evidence/wl-steps/events.test.ts.txt`](../../../tests/fixtures/astro/evidence/wl-steps/events.test.ts.txt) with [`tests/fixtures/astro/evidence/wl-steps/classify_events.py`](../../../tests/fixtures/astro/evidence/wl-steps/classify_events.py): what falls inside a step. Outputs: [`tests/fixtures/astro/evidence/wl-steps/events-base.jsonl`](../../../tests/fixtures/astro/evidence/wl-steps/events-base.jsonl), [`tests/fixtures/astro/evidence/wl-steps/events-base-classified.txt`](../../../tests/fixtures/astro/evidence/wl-steps/events-base-classified.txt) and [`tests/fixtures/astro/evidence/wl-steps/events-base-classified-all.txt`](../../../tests/fixtures/astro/evidence/wl-steps/events-base-classified-all.txt).
- [`tests/fixtures/astro/evidence/wl-steps/errtime.test.ts.txt`](../../../tests/fixtures/astro/evidence/wl-steps/errtime.test.ts.txt): the error against time, a sample every 1 to 5 s. Output: [`tests/fixtures/astro/evidence/wl-steps/errtime-final.txt`](../../../tests/fixtures/astro/evidence/wl-steps/errtime-final.txt).
- [`tests/fixtures/astro/evidence/wl-steps/fleet.test.ts.txt`](../../../tests/fixtures/astro/evidence/wl-steps/fleet.test.ts.txt) with [`tests/fixtures/astro/evidence/wl-steps/analyze_fleet.py`](../../../tests/fixtures/astro/evidence/wl-steps/analyze_fleet.py): the 27 D01 rows. Outputs: [`tests/fixtures/astro/evidence/wl-steps/fleet-k1.jsonl`](../../../tests/fixtures/astro/evidence/wl-steps/fleet-k1.jsonl), [`tests/fixtures/astro/evidence/wl-steps/fleet-kn.jsonl`](../../../tests/fixtures/astro/evidence/wl-steps/fleet-kn.jsonl), [`tests/fixtures/astro/evidence/wl-steps/fleet-k1-order2.jsonl`](../../../tests/fixtures/astro/evidence/wl-steps/fleet-k1-order2.jsonl) and [`tests/fixtures/astro/evidence/wl-steps/fleet-k1-small.jsonl`](../../../tests/fixtures/astro/evidence/wl-steps/fleet-k1-small.jsonl). Tables: [`tests/fixtures/astro/evidence/wl-steps/fleet-tables.txt`](../../../tests/fixtures/astro/evidence/wl-steps/fleet-tables.txt) and [`tests/fixtures/astro/evidence/wl-steps/fleet-tables-small.txt`](../../../tests/fixtures/astro/evidence/wl-steps/fleet-tables-small.txt).
- [`tests/fixtures/astro/evidence/wl-steps/liftoff.test.ts.txt`](../../../tests/fixtures/astro/evidence/wl-steps/liftoff.test.ts.txt): the hold-down release per k. Output: [`tests/fixtures/astro/evidence/wl-steps/liftoff.txt`](../../../tests/fixtures/astro/evidence/wl-steps/liftoff.txt).

## 1. Where the order is lost

### 1a. Today's flight

Position error at k = 1 against k = 64, then the ratios e1/e2, e2/e4, e4/e8, e8/e16 ([`tests/fixtures/astro/evidence/wl-steps/conv-tables.txt`](../../../tests/fixtures/astro/evidence/wl-steps/conv-tables.txt)).

| Row | Harness | T+60 s | T+120 s | T+300 s | T+500 s |
|---|---|---|---|---|---|
| Falcon 9 ISS | test | 26.9 m; 1.73, 1.87, 2.34, 2.06 | 385 m; 1.99, 1.77, 2.57, 1.95 | 2.15 km; 2.01, 1.75, 2.54, 1.96 | 3.36 km; 1.60, 1.75, 2.55, 1.95 |
| | inside | 16.5 m; 1.62, 1.63, 2.13, 2.30 | 305 m; 1.72, 1.64, 2.13, 2.31 | 1.62 km; 1.75, 1.64, 2.12, 2.27 | 2.37 km; 1.69, 1.60, 2.08, 2.19 |
| `ariane64/gto/50` | test | 26.4 m; 0.58, 2.73, 2.09, 2.38 | 223 m; 1.16, 2.56, 2.15, 2.33 | 982 m; 1.41, 2.66, 2.10, 2.42 | 1.69 km; 1.37, 2.72, 2.05, 2.46 |
| | inside | 26.8 m; 1.86, 1.77, 1.62, 3.09 | 209 m; 1.90, 1.84, 1.72, 2.91 | 887 m; 1.97, 1.88, 1.72, 2.94 | 1.50 km; 2.02, 1.87, 1.67, 2.99 |
| `vegac/sso/50` | test | 42.5 m; 0.91, 2.65, 1.92, 2.49 | 264 m; 1.15, 2.88, 1.72, 2.52 | 449 m; 0.35, 2.36, 2.08, 2.03 | 236 m (coast); 0.14, 2.39, 2.11, 1.95 |
| | inside | 42.6 m; 1.48, 2.10, 2.23, 2.62 | 256 m; 1.53, 2.09, 2.23, 2.59 | 417 m; 3.09, 0.86, 3.26, 1.90 | 208 m (coast); 2.79, 0.56, 6.86, 1.13 |

First order on all three rows, in both harnesses, already at T+60 s and before any staging. This agrees with PF-15's "1.4 to 2.4" and with the test's own numbers (k = 1 against k = 2: 11.9 m at T+60 s and 1,267 m at T+500 s).

In the test harness the solid rows' first ratio is below 1. The hold-down release is decided at a prelaunch step end, when the step-averaged thrust first exceeds the weight. The test's harness divides the prelaunch step, so the release moves with k, and not monotonically ([`tests/fixtures/astro/evidence/wl-steps/liftoff.txt`](../../../tests/fixtures/astro/evidence/wl-steps/liftoff.txt)):

| Row | Release under the test's harness (k = 1, 2, 4, 8, 64) | Release under the inside harness |
|---|---|---|
| Ariane 64 | T+0.200, 0.250, 0.175, 0.162, 0.141 s | T+0.200 s for every k |
| Vega-C | T+0.200, 0.250, 0.200, 0.175, 0.153 s | T+0.200 s for every k |
| Falcon 9 | T+0.1/k (0.100, 0.0499, 0.0249, 0.0124, 0.0015 s): the H defect, a release meant for T−0 | T+0.100 s for every k |

### 1b. The integrator alone (switch C)

Today's steps and decisions, each step integrated with k RK4 sub-steps ([`tests/fixtures/astro/evidence/wl-steps/conv-sub.txt`](../../../tests/fixtures/astro/evidence/wl-steps/conv-sub.txt)). Position error against k = 64:

| Row | T+60 s, k = 1, 2, 4, 8 | T+500 s, k = 1, 2, 4, 8 |
|---|---|---|
| Falcon 9 ISS | 1.66e-5, 3.69e-6, 2.37e-7, 4.36e-7 m | 1.46e-3, 8.96e-4, 6.86e-5, 3.10e-6 m |
| `ariane64/gto/50` | 6.83e-4, 1.04e-5, 8.90e-6, 2.41e-6 m | 4.94e-3, 3.26e-4, 1.85e-4, 3.35e-5 m |
| `vegac/sso/50` | 3.65e-5, 1.14e-5, 6.22e-6, 5.45e-6 m | 1.85e-3, 1.88e-4, 7.17e-5, 5.63e-5 m (coast) |

Between 1 and 5 mm by T+500 s at today's step. The ratios as k doubles ([`tests/fixtures/astro/evidence/wl-steps/conv-sub-tables.txt`](../../../tests/fixtures/astro/evidence/wl-steps/conv-sub-tables.txt)) are not a clean fourth order:
- Falcon 9, T+120 to 500 s: 1.6 for the first halving, with errors of 0.25 to 1.5 mm, far above round-off; then 13; then 20 to 32.
- Ariane 64: 12.5 to 66 for the first halving only; then 1.2 to 1.9, 3.7 to 5.5 and 1.5 to 2.6, at errors of 2.4e-6 to 3e-4 m.
- Vega-C: 3.2 to 9.9; then 1.8 to 2.9, 1.1 to 1.5 and 6.2 to 7.2.
- At k = 8 and T+500 s Ariane 64 and Vega-C are still at 3.4e-5 and 5.6e-5 m, 30 to 50 times the round-off floor.

With no drag force (switch N; [`tests/fixtures/astro/evidence/wl-steps/conv-sub-N.txt`](../../../tests/fixtures/astro/evidence/wl-steps/conv-sub-N.txt), run by the independent reviewer with the same probes, tables in [`tests/fixtures/astro/evidence/wl-steps/conv-sub-N-tables.txt`](../../../tests/fixtures/astro/evidence/wl-steps/conv-sub-N-tables.txt)) the error is 2e-8 to 1.7e-6 m already at k = 1 on all three rows, and every ratio is about 1. The round-off floor is therefore about 1e-6 m, and the millimetres and their irregular order come with the drag term within a step. Which part of it (the Mach and air tables' kinks are candidates) is inferred, not isolated. The ordering fixes L and S leave the k = 1 errors unchanged to three digits.

### 1c. What falls strictly inside a step (today's code, k = 1, to T+900 s)

From [`tests/fixtures/astro/evidence/wl-steps/events-base-classified.txt`](../../../tests/fixtures/astro/evidence/wl-steps/events-base-classified.txt). "Inside" means that the condition was crossed between two step boundaries and acted on at a boundary.

| Kind | Falcon 9 ISS | `ariane64/gto/50` | `vegac/sso/50` | How today's code acts on it |
|---|---|---|---|---|
| Pending actions (ignition, liftoff, separation, ignition after staging, burn plan) | 5, all landed | 6, all landed | 8, all landed | The step is clamped to land on them. But separation is due at the burnout step's **start** plus the delay (the S defect: Falcon 9's stage separation is due at 159.3 s, 3 s after 156.3 s, the start of the step in which the core depleted, at about 156.37 s, detected at 156.4 s). |
| Core or strap-on depletion | 1, inside at 0.73 of its step | 2 (strap-ons at 0.97, core at 0.80) | 2 (P120C at 0.21, Z40 at 0.05) | Detected at the step's end; the tail-off starts there. |
| Guidance phase switch (vertical → kick → turn → closed loop) | 3 inside | 3 inside | 3 inside | Decided at the next step start. `kickStart` and `kickEnd` take that step's time. |
| Max-Q bucket edge (q crossing 22 kPa) | **60** inside (T+42.5 s, then T+55.8 to 67.0 s, a change every 1 to 6 steps) | none | none | Throttle 0.75 or 1, held over the step. |
| Acceleration-limit throttle | changes at 122 step starts (T+144 to 156 s) | 0 | 0 | Held over the step. |
| Fairing jettison | 1 inside (placard, T+221.5 s) | 1 (`sepTime` 200 s, jettisoned at 200.15 s) | 1 (`sepTime` 220 s, jettisoned at 220.05 s) | Judged on the step-start values, acted on at the step's end. |
| Transient start or end (start-up, tail-off) | 8 | 12 | 12 | The flag changes at a step's end. The thrust is step-averaged, so the impulse should be right (inferred, not measured). |
| Ascent cut-off | T+528.59 s | T+791.06 s | T+338.83 s | Judged at a step's end, at the 0.02 s steps of the last 250 m/s. |

### 1d. Where the error comes from, traced in time

From [`tests/fixtures/astro/evidence/wl-steps/errtime-final.txt`](../../../tests/fixtures/astro/evidence/wl-steps/errtime-final.txt) and [`tests/fixtures/astro/evidence/wl-steps/earlier/errtime-f9.txt`](../../../tests/fixtures/astro/evidence/wl-steps/earlier/errtime-f9.txt) (for `base` only, which is today's code in every state). Falcon 9 at k = 1, 2 and 4 against k = 64:

| Interval | `base` | With every switch on (L, P, E with D, G, F, S), the bucket (B) and the acceleration limit (A) removed |
|---|---|---|
| Vertical rise, T+0 to 10 s | ratio 2.02, already first order | round-off (1e-8 m) |
| Kick, T+10 to 22 s | 1.55 | 8.8 (k = 4 at round-off) |
| Gravity turn, T+25 to 100 s | 1.56 to 1.68 | e1/e2 6.2 falling to 4.0 from T+25 to 40 s, then 3.5 to 4.0; e2/e4 5.6 to 6.9: about second order. With no drag force as well (N) the ratios become 4.2 to 7.7 and 1.2 to 1.8: dropping drag does not raise the order there, so the air and drag tables are not what caps it. |
| Closed loop, staging, upper stage (T+120 to 520 s) | 1.67 to 1.77 | k = 1 error 5.7 m at T+500 s (today 2.37 km). Before staging (T+120 to 150 s): e1/e2 2.6 falling to 2.2, e2/e4 9.6 to 7.9. From MECO (T+156.4 s) and separation (T+159.3 s) on: e2/e4 falls from 7.9 at T+155 s to 2.6 at T+200 s and 0.86 at T+350 to 365 s, while e1/e2 rises to 12. Something near 0.9 m does not converge between k = 2 and 4; it was not isolated. |

S and E were found in earlier traces (`earlier/errtime-f9-all.txt` to `-all4.txt`), made on earlier states of the switches that `apply_probe.py` no longer reproduces. They are the record of how the two switches came about, not evidence of what they fix; the final run above is that evidence, and it shows the order falling again after staging with every switch on.

The solid rows, with every switch and A and R on, T+10 to 60 s:
- Vega-C: e1/e2 4.6 to 7.9, e2/e4 7.6 to 122.
- Ariane 64: 5.4 to 5.7 and 4.7 to 10.5.

With R off they are an exact first order (2.03, 2.07, 2.14, 2.33) from T+60 s on ([`tests/fixtures/astro/evidence/wl-steps/conv-tables.txt`](../../../tests/fixtures/astro/evidence/wl-steps/conv-tables.txt)).

### 1e. Each source removed, at the four checkpoints (inside harness)

Position error at k = 1 against k = 64; in brackets, the ratios e1/e2, e2/e4, e4/e8, e8/e16 at the checkpoint shown ([`tests/fixtures/astro/evidence/wl-steps/conv-tables.txt`](../../../tests/fixtures/astro/evidence/wl-steps/conv-tables.txt)).

| Variant | Falcon 9: T+60 / 120 / 300 / 500 s | Ariane 64: T+60 / 120 / 300 / 500 s | Vega-C: T+60 / 120 / 300 s |
|---|---|---|---|
| today | 16.5 m / 305 m / 1.62 km / 2.37 km (1.69, 1.60, 2.08, 2.19 at 500 s) | 26.8 / 209 / 887 / 1,500 m (2.02, 1.87, 1.67, 2.99) | 42.6 / 256 / 417 m (1.53, 2.09, 2.23, 2.59 at 120 s) |
| L | = today to 3 digits until T+120 s; 1.61 / 2.37 km | 26.8 / 209 / 883 / 1,490 m | 42.6 / 256 / 366 m |
| S | = today until T+120 s; 1.69 / 2.86 km | 26.8 / 209 / 848 / 1,430 m | 42.6 / 256 / 949 m |
| P | 16.8 / 307 / 1,620 / 2,370 m | 27.9 / 211 / 880 / 1,480 m | 43.2 / 257 / 408 m |
| DE | 4.47 / 52.3 / 154 / 63.8 m (0.32, 0.63, 2.01, 2.09: erratic) | 9.92 / 40.3 / 164 / 269 m (1.96, 1.33, 1.02, 4.69) | 20.2 / 87.5 / 351 m |
| G | 13.0 / 256 / 1,390 / 1,970 m (2.04, 1.99, 2.09, 2.21) | 24.3 / 195 / 838 / 1,420 m (exact first order) | 27.4 / 173 / 150 m |
| F | 16.5 / 305 / 1,660 / 2,680 m | 26.8 / 209 / 862 / 1,440 m | = today |
| Q | 16.1 / 302 / 1,620 / 2,370 m | = today | = today |
| **LSDEGFPQ** (every numerical change) | 0.951 / 1.87 / 8.09 / 34.5 m (T+60 s 2.04, 2.08, 2.16, 2.34; then 0.2 to 23, erratic) | 11.6 / 46.4 / 108 / 84.7 m (exact first order) | 11.7 / 42.2 / 361 m (exact first order) |
| + B (no bucket) | 0.061 / 0.586 / 16.0 / 46.6 m (T+60 s 3.6, 7.0, 5.5) | = LSDEGFPQ | = LSDEGFPQ |
| + A (no acceleration limit) | 0.951 / 1.87 / 5.94 / 10.3 m (erratic) | = LSDEGFPQ | = LSDEGFPQ |
| + R (flat solids) | = LSDEGFPQ | 0.084 / 0.425 / 1.21 / 3.79 m (T+60 s 5.3, 7.0; T+300 s 5.7, 7.1) | 0.069 / 0.727 / 20.2 m (T+60 s 4.9, 5.4, 3.9) |
| + B, A, R | 0.061 / 0.586 / 6.67 / 4.17 m (erratic after T+120 s) | 0.084 / 0.425 / 1.22 / 2.65 m | 0.069 / 0.727 / 20.6 m |
| X (rejected) | 4.54 / 53.7 / 145 / 330 m, erratic (a run combining it with L, S, G, F, P and Q, made while G, F and Q could still miss a crossing by a step, is kept in `earlier/conv-f9-extrap.txt` and not used here) | 9.93 / 32.5 / 231 / 539 m | 20.3 / 83.9 / 2,780 m |

In short (measured):
- The guidance direction (D with E) is the largest single source: it cuts Falcon 9's T+500 s error 37-fold.
- The phase switches (G) are the next.
- Every numerically fixable source together still leaves an exact first order on the two solid rows; flattening the solid profile (R) lifts their coarse ratios to 4.4 to 7 at T+60 and 120 s, but the finer ratios fall back to 1.1 to 1.6 on Ariane 64 at T+60 to 300 s, and Vega-C is first order again at T+300 s.
- On Falcon 9 the bucket's chatter keeps T+60 s at first order, and with it removed (B) T+60 s rises to between second and third order.
- No combination reached fourth order.

## 2. The variants on the fleet: what each moves and costs

Each variant at today's schedule (k = 1) against today's flight, over the 27 rows of `tests/d01-fleet-fingerprint.test.ts`.
- Insertion means the osculating elements at the first step that leaves `ascent` for `coast` or `orbit`; "end" means at `sim.done`.
- Cells give the median and the maximum of |Δ| (pe and ap in km, node in degrees).
- Today's gate is `acceptanceFailures`, which 21 of the 27 rows pass today.
- Steps are over all 27 rows. Wall time is over the 26 rows other than `angaraa5/leo/25`, whose own flight changes length; today is 1.73 to 2.29 s for those 26 rows across four passes (2.79 s on the small set's first pass).

Sources: [`tests/fixtures/astro/evidence/wl-steps/fleet-tables.txt`](../../../tests/fixtures/astro/evidence/wl-steps/fleet-tables.txt), [`tests/fixtures/astro/evidence/wl-steps/fleet-tables-small.txt`](../../../tests/fixtures/astro/evidence/wl-steps/fleet-tables-small.txt), [`tests/fixtures/astro/evidence/wl-steps/fleet-k1-order2.jsonl`](../../../tests/fixtures/astro/evidence/wl-steps/fleet-k1-order2.jsonl).

| Variant | Gate passes (rows that flip) | Ins. apogee, median / max | Ins. node, median / max | End apogee, median / max | Steps (× today) | Wall, 26 rows |
|---|---|---|---|---|---|---|
| L | 21 | 0.16 / 1.6 | 1.4e-4 / 0.012 | 0.12 / 19.8 (`protonm/gto/50`, of 35,735 km) | 1.001 | 2.11 s |
| S | 21 | 0.19 / 9.2 (`angaraa5/leo/25`) | 1.6e-4 / 0.023 | 0.17 / 11.3 (`protonm/gto/50`) | 1.002 | 1.93 s |
| LS | 21 | 0.47 / 5.8 | 1.5e-4 / 0.010 | 0.41 / 12.6 (`protonm/gto/50`) | 1.001 | 1.83 to 1.96 s |
| H | 21 | 0.09 / 77.3 (`angaraa5/leo/25`; 4.9 next) | 2.1e-4 / 0.010 | 0.09 / 19.9 (`protonm/gto/50`) | 1.002 | within noise (27-row pass 2.2 s against 2.0 to 3.0 s for today in that run) |
| F | 21 | 0.13 / 4.7 | 2.7e-5 / 0.001 | 0.12 / 4.9 | 1.001 | 2.06 s |
| P | 21 | 0.22 / 8.3 (`angaraa5/leo/25`) | 8.2e-5 / 9e-4 | 0.20 / 1.8 | 0.999 | 2.07 s |
| Q | 21 | 0 / 1.3 | 0 / 0.001 | 0 / 0.9 | 1.000 | 1.86 s |
| G | 21 | 0.37 / 1,423 (`angaraa5/leo/25`: inserted at T+1,412 s, not T+922 s) | 0.003 / 0.036 | 0.27 / 12.0 | 1.123 (Angara's longer flight; 1.000 without it) | 1.71 to 1.74 s |
| DE | 21 | 0.24 / 1,406 (`angaraa5/leo/25`: T+1,406 s) | 0.004 / 0.091 | 0.41 / 19.2 | 1.126 (1.000 without Angara) | 3.16 to 3.36 s (× 1.8 to 1.9 against today's later passes, × 1.4 to 1.5 against its first) |
| **LSHF** (the small set) | 21 | 0.31 / 83.8 (`angaraa5/leo/25`; 2.9 next, `longmarch2d/leo/50`) | 6.8e-4 / 0.010 | 0.48 / 20.2 (`protonm/gto/50`) | 1.004 | within noise (27-row pass 2.4 s) |
| **LSDEGFPQ** (every numerical change) | **20**: `angaraa5/leo/25` abandons its insertion at T+396.3 s | 0.30 / 4.5 | 0.005 / 0.069 | 0.46 / 4.6 | 0.924 (1.001 without Angara) | 3.60 to 4.08 s (× 2.1 to 2.3 against today's later passes, × 1.6 to 1.8 against its first) |

Inclination moves by at most 4.4e-4° in any variant.

Row by row, LSDEGFPQ moves the insertion apogee by:
- −1.8 to +1.4 km on the gated `leo` rows (Vulcan −1.8, Vega-C +1.4);
- +4.5 km on `longmarch2d/leo/50` and +1.6 km on `sputnik8k71ps/leo/50` (both gate-failing today);
- −0.7 km on `protonm/gto/50`'s third-stage cut-off;
- +1.4 km on `soyuz21b/gto/50` and −0.15 km on `ariane64/gto/50`.

Nodes move by up to 0.069° (`vegac/leo/50`), and insertion times by −0.73 to +0.12 s ([`tests/fixtures/astro/evidence/wl-steps/fleet-tables.txt`](../../../tests/fixtures/astro/evidence/wl-steps/fleet-tables.txt), table 2).

**`angaraa5/leo/25`** is the row W-L already found breaking up under the WGS-84 pads. Under LSDEGFPQ it flies lower from the start (max-Q at T+93.56 s against 91.5 s). When its fairing rule (a delay after the second stage's ignition) is due at T+341.7 s it is still below the 80 km floor, so the fairing stays on. At T+396.3 s it ends `evt.insertionAbandoned` ([`tests/fixtures/astro/evidence/wl-steps/events-angara.jsonl`](../../../tests/fixtures/astro/evidence/wl-steps/events-angara.jsonl)). Under DE or G alone it still reaches orbit and passes the gate, but by a different path: a coast to apoapsis after a cut-off at T+1,406 s instead of a parking orbit at T+922 s.

### How the insertions themselves converge

Insertion elements at k against k = 8, over the 24 rows that insert at every k. Median / max ([`tests/fixtures/astro/evidence/wl-steps/fleet-tables.txt`](../../../tests/fixtures/astro/evidence/wl-steps/fleet-tables.txt), table 3).

| Variant | k | Ins. perigee km | Ins. apogee km | Ins. node ° | Ins. time s |
|---|---|---|---|---|---|
| today | 1 | 0.003 / 2.75 | 0.47 / 2.96 | 0.005 / 0.052 | 0.076 / 0.65 |
| | 2 | 0.001 / 0.33 | 0.097 / 1.10 | 0.001 / 0.014 | 0.083 / 0.42 |
| | 4 | 4e-4 / 2.24 | 0.066 / 1.14 | 4e-4 / 0.010 | 0.010 / 0.093 |
| LS | 1 | 0.003 / 6.06 | 0.29 / 6.50 | 0.004 / 0.046 | 0.15 / 1.13 |
| LSDEGFPQ | 1 | 5e-4 / 0.22 | 0.36 / 5.40 | 5e-4 / 0.011 | 0.013 / 0.24 |
| | 2 | 3e-4 / 0.063 | 0.16 / 3.44 | 2e-4 / 0.025 | 0.008 / 0.13 |

At today's step the insertion sits a median 0.47 km in apogee and 0.005° in node from the k = 8 flight, while Falcon 9's position is 2.4 km off at T+500 s (1a). That the closed loop absorbs most of the trajectory error is inferred: the two are different quantities. The medians fall from 0.47 to 0.097 to 0.066 km (ratios 4.8 and 1.5), not at a clean order, and the maxima do not fall monotonically.

## 3. The six-DOF, in passing (code read, nothing run)

- It integrates with sub-steps of at most 0.01 s (`rigid/runtime.ts:593`). Its mass properties and actuator states are evaluated at each sub-step's elapsed time (`snapshotAt`, `statesAt`).
- The guidance command comes once per 0.01 s control tick (`simulation.ts:745`, the clamp to `rigidDt` in `suggestedDt`, set to 0.01 s at `:213`) and is held: a sampled-data flight computer by design.
- It already lands on depletion (`simulation.ts:1048`) and advances its clock before staging (`simulation.ts:1221`), so S and L's depletion part do not apply to it.
- The phase switches, the bucket, the acceleration limit, the fairing on step-start values and the cut-off judged at a step's end are shared code. They are quantised at 0.01 s instead of 0.1 to 0.25 s, so I would expect the same first-order dependence on the tick, about 10 to 25 times smaller (inferred, not measured).
- Halving the six-DOF's step changes its controller's rate, so a convergence test of the six-DOF would have to say which of the two it halves.

## What is measured and what is inferred

**Measured** (everything in the tables above):
- the ratios and errors at the checkpoints, in three harnesses;
- the integrator-alone error (C), and with no drag (C with N, the independent reviewer's run);
- the per-step event log and its classification;
- the error against time;
- the 27 rows under every variant at today's schedule, and today, LS and LSDEGFPQ at k = 2, 4, 8;
- the hold-down release times;
- the Angara 25 % event list.

**Inferred**, not isolated:
- *Why what remains once everything above is removed is about second order in Falcon 9's gravity turn and irregular elsewhere.* N (no drag) did not raise it in the gravity turn, so the air and drag tables are not the cap there. The candidates are the guidance's own non-smooth parts, and none was switched off alone:
  - the minima and clamps of `closedLoopDir`;
  - the 11-point pitch-cap search (`guidance.ts:409`);
  - the q·α placard (`guidance.ts:552`);
  - slew saturation, and D's approximation of it within a step.
- *That the bucket's chatter is first order by nature.* The chatter is measured (60 edges, 59 of them from T+55.8 to 67.0 s; with B the order at T+60 s rises from 1 to between 2 and 3). That a throttle switched on and off at one threshold (`qStart` = `qEnd`; `guidance.ts:559` reads `qStart` only, although the type and its validation carry `qEnd`) converges at first order under any step is reasoning about sliding modes.
- *That the solid profile is explicit Euler on the burned fraction.* This comes from the code (`vehicle.ts:544`, `:618`, `:813`: the profile is a function of the propellant at the step start, applied to both thrust and flow). Its effect is measured through R.
- *The six-DOF section.*

## What was not measured

- An implementation of any fix: every switch is a scratch measurement. In particular:
  - the solid propellant as an integrated state;
  - a bucket with hysteresis (`qEnd`) or a ramp;
  - the acceleration-limit throttle evaluated at each stage with a consistent mass flow;
  - event location for the ascent cut-off and the burn completions.
- D and E cover the ascent only. Orbital burns (`burn`) and the descent still hold their direction per step.
- The fleet at k = 2, 4, 8 under single switches other than LS. The 27 rows under C, and under any harness but `inside`.
- Any test file other than the two named, the browser and the lessons. No heavy or six-DOF suite.
- Wall times are from a shared machine: up to 13 % between orderings for one variant, up to 54 % between today's first and later passes. Only the cost of D and E against today's later passes (DE × 1.8 to 1.9, LSDEGFPQ × 2.1 to 2.3) stands clear of the 13 % between orderings; against a first pass the factors are within that pass's own noise.

## What it suggests (the seat's reading)

1. **What PF-15's finding and the convergence case measure.** The case "halving the step" measures the flight's dependence on its decision cadence, which is first order by construction while guidance, throttle and switches are sampled per step. The integrator is millimetre-accurate at today's step and at the round-off floor with no drag (1b); its ratios on these rows are not a clean fourth order. If the test is meant to check the integrator, it should halve the integration step at a fixed cadence: a sub-step count, default 1, so no flight moves. Its bound would be an error bound (millimetres at k = 1 against k = 64), or ratios taken where they are cleaner (Falcon 9, k = 2 to 8, from T+120 s, with a bound of about 10), not ratios of 15 to 17 at every pair. If it is meant to bound the flight's sensitivity to the step, its first-order bounds are already the right kind of statement. R-23 in `docs/VALIDATION.md` could say which one it is.
2. **The small set, LSHF, is defects rather than order.** Each part makes the point mass do what the six-DOF already does or what the code says it does:
   - S: separation from the cut-off;
   - L: land on depletion and on known changes;
   - H: release at T−0;
   - F: judge the fairing on the state it is jettisoned in.

   Together they keep 21 of 27 gate passes and move the median insertion apogee by 0.31 km, at no measurable cost. Since every flight moves once in W-L's re-baseline, W-L could take them. They do not change the order.
3. **The flight converging with the step is a package of its own.** It needs model decisions before code:
   - whether the point-mass guidance is a continuous law (then D and E: guidance at each RK4 stage, about twice the wall time) or a sampled controller at a fixed cadence like the six-DOF's (then the step and the cadence separate, and C is enough);
   - the bucket's hysteresis;
   - the solid propellant as a state;
   - event location for the guidance's switches.

   Measured, the numerical part alone (LSDEGFPQ, eight of the nine) gains 1.2- to 200-fold in error at today's step by row and checkpoint, reaches no better than first order on any of the three rows, and flips `angaraa5/leo/25`.

## Answer: is the fix local?

- **For the integrator: in part, and no flight moves.** Today's step costs the integrator millimetres, and with no drag nothing above round-off (1b). What converges at first order is the flight's dependence on how often it decides. Give the point-mass branch a sub-step count (about 8 lines in `simulation.ts`, default 1) and let the convergence test halve the integration step at a fixed cadence: it then bounds the integrator's own error, though not with clean fourth-order ratios on these rows. Nothing moves, nothing is re-baselined, and the cost is zero at the default.
- **For the flight converging at fourth order as the step shrinks: no.** There are nine sources in three files. Eight of them fixed together in scratch (all but H) still reach first order on all three rows. Removing the solid profile, the bucket's chatter and the acceleration limit as well (model changes) gives about second order in Falcon 9's gravity turn and higher coarse ratios on the solid rows early on, but no clean order later. The eight cost 1.6 to 2.3 times today's wall time, move the median insertion apogee by 0.30 km (max 4.5 km among the rows that still insert), and flips `angaraa5/leo/25`. It is a package of its own after W-L.
- **Local and cheap, recovering no order:** S, L, H and F (LSHF). They keep all 21 gate passes and move the median insertion apogee by 0.31 km (max 2.9 km, 84 km on `angaraa5/leo/25`) and the node by at most 0.010°, at +0.4 % in steps and no measurable wall time. They are candidates for W-L's re-baseline.
