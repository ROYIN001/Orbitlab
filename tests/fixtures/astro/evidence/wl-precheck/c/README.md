# precheck-C: the files behind [`W-L-precheck-C.md`](../../../../../../docs/development/reports/W-L-precheck-C.md)

`events-A.jsonl` (1.1 MB) is not committed: it is made again by its command below, and every table taken from it is here.

Measured on 2026-12-06 at main `c27b3754`, in a throwaway detached worktree `<S>/tree`, where
`<S>` is a scratch folder outside the repository, with this folder's files in `<S>/out`.
No tracked file of any checkout was changed; nothing was committed or pushed. The `.ts.txt` files are probes kept as text.
Each is copied into the tree's `tests/` as `zz-<name>.test.ts` (and `probe-lib.ts.txt` as `tests/zz-probe-lib.ts`) and run with `npx vitest run`.

## Setting up the tree

    git -C <repo> worktree add --detach <S>/tree c27b3754
    ln -s <repo>/node_modules <S>/tree/node_modules
    PYTHONDONTWRITEBYTECODE=1 python3 <S>/out/apply_probe.py <S>/tree
    cp <S>/out/probe-lib.ts.txt <S>/tree/tests/zz-probe-lib.ts
    cd <S>/tree && npx vitest run tests/d01-fleet-fingerprint.test.ts      # 28 tests pass: the 27 hashes, switches off

Every run below is made from `<S>/tree`.

## Scripts and probes

| File | Report section | What it is |
|---|---|---|
| `apply_probe.py` | all | A copy of `wl-steps/apply_probe.py` (the switches L, S, H, P, D, E, G, F, Q, C, X; B, A, R, N), with three added rounds at its end. **J**: the point-mass drag's density scaled by 6.564/6.958 above 86 km, at each RK4 stage's own altitude. **W**: the event clamps' 1e-4 s threshold lowered to 1e-10 s. **Z**: the sub-steps' forces held at the step start (the acceleration evaluated once at the step start, used by every sub-step, when the count is above 1). **K**: F's landing kept, the rule judged on step-start values. **M**: F's end-state judgement without F's landing. `__landOff`: L's landings turned off by kind (d depletion split, u start-up ends, t tail-off ends, w strap-on throttle step, p planned changes, r thrust-step ramp ends, e engine events, j jettisons, f timed fairing). **U**: the depletion sensor trips within flow x 1e-6 s of the reserve. **V**: the strap-on throttle step applies from `t - ignitionTime >= 20 - 1e-9` instead of `> 20`. **O\<n\>**, **Y\<nn\>**: the ascent's step grid shifted against the flight by n x 0.0125 s or nn x 0.005 s (the first ascent step is cut short). A hook `__probe.fair` logs what `checkFairing` is passed. Every flag at its default flies today's code (D01 checked after each round). |
| `scratch-src.diff` | all | `git diff -- src` of the tree after `apply_probe.py`, 591 lines |
| `probe-lib.ts.txt` | all | The cases (`f9iss`, any fleet row by `flyCase`'s configuration, and `apollo11`: Saturn V AS-506 as the watch mission flies it, point mass) and `setVariant`. A variant is a string of switch letters, then optionally `-` and the kinds of L's landings to turn off (`LSHF-d`) |
| `pc-events.test.ts.txt` | A | The events case: every step end to T+1,500 s (or `done`), every known instant computed from the specs and the logged states, depletion instants by the independent definition, separations, the release, the fairing rule at the jettison step, and what `checkFairing` was passed. One JSON line per row and variant |
| `show_events.py` | A | `python3 show_events.py <jsonl> [variant ...] [--case=c]`: the records in plain text |
| `judge_events.py` | A | `python3 judge_events.py <jsonl> [variant ...]`: the proposed assertions E1, E1b, E2, E3, E4, E5 judged on each row and variant |
| `matrix_events.py` | A | `python3 matrix_events.py <judged txt>`: variant by row matrix of those verdicts |
| `kinds_events.py` | A | `python3 kinds_events.py <jsonl> variant ...`: per kind of instant, the largest distance to a step end by row; the depletion, cut-off, separation and release figures |
| `pc-liftoff.test.ts.txt` | A (iii) | The release per step divisor k under the convergence test's loop (`test`: `step(suggestedDt() / k)`) and a capped loop (`cap`: `step(min(suggestedDt(), 0.1 / k))`), variants base, LSHF, LSFW, LSHFW |
| `sixdof-clock.mjs` | C | Arithmetic only (no flight): the prelaunch clock as `suggestedDt` and `stepPrelaunch` advance it, at 0.1 s and at the six-DOF's 0.01 s ticks |
| `pc-cross.test.ts.txt` | B | When each row first crosses 86 km (`|r| - R_EARTH`) on today's schedule |
| `conv.test.ts.txt`, `conv_tables.py` | B | Copies of `wl-steps/conv.test.ts.txt` and `conv_tables.py`, unchanged (harness `sub`: today's steps, k RK4 sub-steps, switch C) |
| `sub_bounds.py` | B | `python3 sub_bounds.py <conv output> ...`: e1, e2, e4, e8, the ratios and three candidate bounds per row, variant and checkpoint |
| `sub_dist.py` | B | `python3 sub_dist.py <conv output> ...`: the distribution over grid alignments, per row, with and without J |
| `sub_verdicts.py` | B | `python3 sub_verdicts.py <conv output> ...`: per alignment, the plan's bounds and the proposed ones, pass or fail |
| `fleet.test.ts.txt`, `analyze_fleet.py` | A (U, V on the fleet) | Copies of `wl-steps/fleet.test.ts.txt` and `analyze_fleet.py`, unchanged |

## Outputs and the commands that made them

| File | Report section | Command (from `<S>/tree`, probes copied in) |
|---|---|---|
| `d01-switches-off.log` | header | `npx vitest run tests/d01-fleet-fingerprint.test.ts` after the last round of `apply_probe.py` |
| `events-A.jsonl`, `events-A.log` | A | `PROBE_OUT=<S>/out/events-A.jsonl PROBE_CASES=f9iss,falcon9/leo/50,ariane64/gto/50,vegac/sso/50,soyuz21b/leo/50,protonm/gto/50,angaraa5/leo/25,falconheavy/leo/50,apollo11 PROBE_VARIANTS=base,LSHF,LSHFU,LSHFV,LSHFUV,SHF,LHF,LSF,LSHK,LSHM,LSH,LSHF-d,LSHF-u,LSHF-t,LSHF-w,LSHF-p,LSHF-r,LSHF-e,LSHF-j,LSHF-f,LSHFUV-d,LSHFUV-u,LSHFUV-t,LSHFUV-w,LSHFUV-p,LSHFUV-r,LSHFUV-e,LSHFUV-j,LSHFUV-f,SHFUV,LHFUV,LSFUV,LSHKUV,LSHMUV,LSHUV npx vitest run tests/zz-pc-events.test.ts` (315 flights, 52 s) |
| `events-A-main.txt` | A | `python3 show_events.py events-A.jsonl base LSHF LSHFU LSHFV LSHFUV` |
| `events-A-judged.txt` | A | `python3 judge_events.py events-A.jsonl` |
| `events-A-matrix.txt` | A | `python3 matrix_events.py events-A-judged.txt` |
| `events-A-kinds.txt` | A | `python3 kinds_events.py events-A.jsonl base LSHF LSHFUV` |
| `liftoff-A.txt` | A (iii) | `PROBE_OUT=<S>/out/liftoff-A.txt npx vitest run tests/zz-pc-liftoff.test.ts` |
| `sixdof-clock.txt` | C | `node <S>/out/sixdof-clock.mjs` |
| `fleet-UV.jsonl`, `fleet-UV.log`, `fleet-UV-tables.txt` | A (U, V) | `PROBE_OUT=<S>/out/fleet-UV.jsonl PROBE_VARIANTS=base,LSHF,LSHFU,LSHFV,LSHFUV,base PROBE_K=1 npx vitest run tests/zz-fleet.test.ts`; `python3 analyze_fleet.py fleet-UV.jsonl` |
| `cross-B.txt` | B | `PROBE_OUT=<S>/out/cross-B.txt npx vitest run tests/zz-pc-cross.test.ts` |
| `conv-sub-B.txt`, `conv-sub-B.log`, `conv-sub-B-tables.txt` | B | `PROBE_OUT=<S>/out/conv-sub-B.txt PROBE_CASES=f9iss,ariane64/gto/50,vegac/sso/50 PROBE_VARIANTS=base,J,Z,JZ PROBE_HARNESS=sub PROBE_KS=1,2,4,8,16,32,64 PROBE_TIMES=60,120,300,500 npx vitest run tests/zz-conv.test.ts`, then the same with `PROBE_VARIANTS=LSHFUV,LSHFUVJ` appended; `python3 conv_tables.py conv-sub-B.txt` |
| `conv-sub-B2.txt`, `.log`, `-tables.txt` | B | the same, `PROBE_CASES=f9iss PROBE_VARIANTS=H,L,S,F,LSHF,LSHFU,LSHFV` |
| `conv-sub-B3.txt`, `.log` | B | the same, three rows, `PROBE_KS=1,2,4,8,64 PROBE_TIMES=120,300,500 PROBE_VARIANTS=O1,O2,O3,O4,O5,O6,O7,JO1,JO2,JO3,JO4,JO5,JO6,JO7,HJ,LSHFUVJO2,LSHFUVJO5` |
| `conv-sub-B4.txt`, `.log` | B | the same, `PROBE_VARIANTS=Y01,Y02,Y03,Y04,Y05,Y06,Y07,Y08,Y09,Y10,Y11,Y12,Y13,Y14,Y15,Y16,Y17,Y18,Y19,JY01,JY02,JY03,JY04,JY05,JY06,JY07,JY08,JY09,JY10,JY11,JY12,JY13,JY14,JY15,JY16,JY17,JY18,JY19` |
| `conv-sub-B-timing.txt`, `.log` | B (timing) | the same, `PROBE_VARIANTS=base,base,base PROBE_KS=1,2,4,8,64 PROBE_TIMES=120,300,500` (three rounds) |
| `sub-bounds.txt` | B | `python3 sub_bounds.py conv-sub-B.txt conv-sub-B2.txt conv-sub-B3.txt conv-sub-B4.txt` |
| `sub-dist.txt` | B | `python3 sub_dist.py conv-sub-B.txt conv-sub-B2.txt conv-sub-B3.txt conv-sub-B4.txt` |
| `sub-verdicts.txt` | B | `python3 sub_verdicts.py conv-sub-B.txt conv-sub-B2.txt conv-sub-B3.txt conv-sub-B4.txt` |

`events-A.jsonl`, `conv-sub-B.txt` and `conv-sub-B2.txt` were made before the third round (O, Y) was added; that round only adds flags that default off, so the final `apply_probe.py` reproduces them. Every probe appends: remove an output before re-running its command.
