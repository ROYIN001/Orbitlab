# wl-steps: why the point-mass step schedule converges at first order (answer 26.ก)

The scripts and outputs behind [`docs/development/reports/W-L-measure-steps.md`](../../../../../docs/development/reports/W-L-measure-steps.md), measured on 2026-12-04 at main `c27b3754`.

They are not fixtures, and no suite reads them. The `.ts.txt` files are kept as text so that no suite picks them up. `apply_probe.py` edits source, and only ever in a scratch tree: a detached worktree of main with `node_modules` linked from the main checkout. It is never run on the repository's own `src/`.

    git worktree add --detach <tree> c27b3754; ln -s <checkout>/node_modules <tree>/node_modules

## Scripts

| File | Report section | What it is |
|---|---|---|
| `apply_probe.py` | How it was measured; every section | `python3 apply_probe.py <tree>`: the scratch switches as runtime flags of `__probe` in `src/physics/simulation.ts`, `sim/forces.ts` and `vehicle.ts`. The letters are L, S, H, P, D, E, G, F, Q, C and X, plus the diagnostics B, A, R and N. Every substitution must match exactly once. With every flag at its default the tree flies today's flights bit for bit (the 27 D01 hashes). |
| `scratch-src.diff` | How it was measured (the scratch switches) | `git diff -- src` of the scratch tree after `apply_probe.py`, 509 lines |
| `run_all.sh` | every section | Every run below, in order, in one throwaway worktree (see "Re-running") |
| `probe-lib.ts.txt` | every section | Copied to `tests/zz-probe-lib.ts`. The three cases (`f9iss`, the convergence test's Falcon 9 to the ISS, and any fleet row by `flyCase`'s configuration) and `setVariant`, which maps a string of switch letters onto `__probe` |
| `conv.test.ts.txt` | 1a, 1b, 1e | The convergence table: position and velocity at T+60, 120, 300 and 500 s for each k against the largest k of the same variant. `PROBE_HARNESS` is `test` (the convergence test's own loop), `inside` (the regime's step divided inside `suggestedDt`) or `sub` (today's steps, k RK4 sub-steps) |
| `conv_tables.py` | 1a, 1b, 1e | `python3 conv_tables.py <conv output>...`: the k = 1 error and the ratios e1/e2 to e8/e16 per case and variant |
| `events.test.ts.txt` | 1c; 2 (`angaraa5/leo/25`) | The per-step log of what changed in each step (status, guidance phase, throttle, stage, boosters, fairing, transients), every pending action fired (due and actual time), and every burnout with where in its step the depletion fell. `PROBE_ALL=1` logs every step |
| `classify_events.py` | 1c | `python3 classify_events.py <events jsonl> [until s]`: each change, landed on a step boundary or strictly inside a step, with counts |
| `errtime.test.ts.txt` | 1d | The position error against time, one sample every `PROBE_EVERY` s, for k = 1, 2 and 4 against `PROBE_REF` (64) |
| `fleet.test.ts.txt` | 2 | The 27 rows of `tests/d01-fleet-fingerprint.test.ts` flown to their end by `flyCase`'s loop (with a larger step guard), once per variant at step divisor `PROBE_K`. One JSON line per row: end status, steps, wall time, elements at insertion and at the end, insertion time, today's gate |
| `analyze_fleet.py` | 2 | `python3 analyze_fleet.py <k = 1 jsonl> [<k = 2, 4, 8 jsonl>]`. Table 1: each variant against today. Table 2: LSDEGFPQ row by row. Table 3: the insertions' convergence |
| `liftoff.test.ts.txt` | 1a | The hold-down release time per k under the `test` and `inside` harnesses |

## Outputs

| File | Report section | What it is |
|---|---|---|
| `conv-final-test.txt` | 1a | Today's flight, three rows, `test` harness, k = 1 to 64 |
| `conv-final.txt` | 1a, 1e | Three rows, `inside` harness, k = 1 to 64. The variants are base, L, S, LS, P, DE, G, F, Q, LSDEGFPQ, LSDEGFPQB, LSDEGFPQA, LSDEGFPQR, LSDEGFPQBAR and X |
| `conv-final-test.log`, `conv-final.log` | none | vitest's console output of those two runs (pass counts and duration) |
| `conv-tables.txt` | 1a, 1e | `conv_tables.py` over the two files above |
| `conv-sub.txt`, `conv-sub-tables.txt` | 1b | Three rows, `sub` harness (switch C), base and LS, and its tables. A division by zero at the round-off floor is caught, so the table file may stop there |
| `conv-sub-N.txt`, `conv-sub-N-tables.txt` | 1b | The same with no drag force (variant N): every error at the round-off floor from k = 1. Run by the independent reviewer of 2026-12-05 with the same probes and `apply_probe.py`, and added to `run_all.sh` |
| `events-base.jsonl` | 1c | Today's code, k = 1, three rows to the end of each flight |
| `events-base-classified.txt` | 1c | `classify_events.py` to T+900 s, as the report's table quotes it |
| `events-base-classified-all.txt` | 1c | The same to the end of each flight |
| `events-angara.jsonl` | 2 | `angaraa5/leo/25` under base, LSDEGFPQ and DE, to T+2,000 s |
| `errtime-final.txt` | 1d | Falcon 9 under base, LPEGFBAS and LPEGFBASN to T+525 s, then Vega-C, Ariane 64 and Falcon 9 under LSDEGFPQAR from T+10 to 60 s |
| `liftoff.txt` | 1a | The release times per k under both harnesses |
| `fleet-k1.jsonl` | 2 | The 27 rows at k = 1 under base (flown first and last), L, S, LS, P, DE, G, F, Q and LSDEGFPQ |
| `fleet-kn.jsonl` | 2 (how the insertions converge) | Base, LS and LSDEGFPQ at k = 2, 4 and 8 |
| `fleet-k1-order2.jsonl` | 2 (wall time) | Base, LSDEGFPQ, DE, LS, G and base again, in a second order, for the wall-time noise |
| `fleet-k1-small.jsonl` | 2 (H, F, LSHF) | Base, H, F, LSH, LSHF and base again |
| `fleet-tables.txt`, `fleet-tables-small.txt` | 2 | `analyze_fleet.py` over `fleet-k1.jsonl` with `fleet-kn.jsonl`, and over `fleet-k1-small.jsonl` |
| `earlier/` (`README.txt` and 14 output files) | 1d, 1e (X) | Runs made on earlier states of `apply_probe.py`, kept as made. Its README says what changed between states. They are not reproduced by `run_all.sh`, and which state made each file is not recorded beyond the changes `earlier/README.txt` lists. The report takes figures from `errtime-f9.txt` only (`base`); it names `errtime-f9-all*.txt` and `conv-f9-extrap.txt` as a record, with no figure taken from them. |

## Re-running

    REPO=<checkout> TREE=<scratch folder outside the repository> bash run_all.sh

`run_all.sh` does the following:
- makes the detached worktree of `c27b3754` at `TREE`, links `node_modules`, and applies `apply_probe.py`;
- copies the probes into the tree's `tests/` as `zz-*.test.ts`;
- runs the D01 and convergence test files with every switch off;
- runs the probes in the order of the report: convergence, events, release, error against time, fleet;
- runs the table scripts, and writes `scratch-src.diff`.

It writes its outputs into the folder it sits in, so run it on a copy of this folder. Every probe appends, so remove these outputs from the copy first, or their lines will double: `conv-final-test.txt`, `conv-final.txt`, `conv-sub.txt`, `conv-sub-N.txt`, `events-base.jsonl`, `liftoff.txt`, `errtime-final.txt`, `fleet-k1.jsonl`, `fleet-kn.jsonl`, `fleet-k1-order2.jsonl` and `fleet-k1-small.jsonl`.

`TREE` must be outside the repository's tree: the script's default, `../steps` next to its own folder, is that only when run from a scratch copy. It leaves the worktree for `git -C <checkout> worktree remove --force <tree>`; unlink `<tree>/node_modules` first.

It does not make `events-angara.jsonl`, `conv-final*.log` or `earlier/`. The first was made in the same tree with:

    for v in base LSDEGFPQ DE; do PROBE_OUT=<out>/events-angara.jsonl PROBE_CASES=angaraa5/leo/25 PROBE_VARIANT=$v PROBE_UNTIL=2000 npx vitest run tests/zz-events.test.ts; done

When they were made the runs took about ten minutes in all on one worker; the 15-variant convergence run was 4.3 minutes of it. Wall times in the fleet outputs come from a shared machine: one variant differs by up to 13 % between the two orderings, and today's own 26-row pass by up to 54 % between a first and a later pass (32 % in `fleet-k1.jsonl` and `fleet-k1-order2.jsonl`).
