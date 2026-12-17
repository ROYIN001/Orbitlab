# OE-8 Task 1 (the weighted batch fit): the gate

The orchestrating session's own check of `src/astro/tools/fit.ts`, on problems that are in no fixture.
`make_gate.py` and `dry_gate.py` were written and run on 2026-12-17 at about 07:05Z, before the module existed (it
came back from the implementer at 07:45Z): the dry run put the gate's set through the pre-check's measuring device
(`../oe8-fit-precheck/engine.py`), so that a failure at the gate would be the module's and not the gate's.
`run_gate.mjs` judged the module, and again after the review round. Python: numpy and mpmath; the orbit problems and
the many-digit solvers are the pre-check's (`../oe8-fit-precheck/orbit.py`, `cases.py`, `linear.py`,
`nonlinear.py`). The gate's file `e8-gate.json` (0.5 MB) is not kept: `make_gate.py` writes the same file again
(seed 2026121708).

| File | What it does | Output |
|---|---|---|
| `make_gate.py` | Builds the problems and their answers. **60 linear problems** of a sampler of its own (n of 2, 3, 5, 9, 12; m of n, n + 2, 3 n, 60; a condition drawn between 1 and 1e8, stored 1.1 to 7.4e7; columns over 0 to 5 decades; values of 1e2 to 1e6 sigmas; noise on every second), answers in 80 digits. **Nine closed forms with data of its own:** the circle range at six truths (semi-major axes of 6,900 to 12,000 km) with noise of 10 m, and Bard's form with its fifteen values moved by 2 % three times, answers in 50 digits. **Twelve orbit problems:** the pre-check's cases but the stationary orbit at 1 mm and the one pass of range, with noise of held-out seeds and a start 1 km and 1 m/s off, answers in 50 digits | `raw/make_gate.txt` |
| `dry_gate.py` | The set through the measuring device with the gate's bounds | `raw/dry_gate.txt` |
| `orbit_model.py` | One call of an orbit problem's model, for the runner: residuals in doubles, partials from 50 digits | |
| `run_gate.mjs` | Bundles the module from a work tree and judges it: the linear problems inside rows F1 to F5 by their stored condition with `steps` at most 3; the closed forms inside row F7; the orbit problems ending `'converged'` inside x 2e-6 and covariance 1e-8. Of every result it also holds the lengths, each sigma the root of its entry, the cost the sum of the residuals' squares and, for the linear problems, `residuals` equal number for number to the model's at `x` and `start` unchanged; for the orbit problems `evaluations` equal to the model's calls | `raw/run_gate.txt` |

```
cd <this folder>
python make_gate.py && python dry_gate.py
MODULE_REPO=<the repository> PYTHON=<a python with numpy and mpmath> node run_gate.mjs      # about a minute
```

## What it found

- **No failure on the 81 problems.** Against its bounds the module stands at: linear x 0.005, sigma, covariance and
  condition 0.09, cost 0.002, every one in 2 steps; the circle range x 0.23 and cost 0.02 in 4 steps at the most;
  Bard's form x 0.02 and sigma 0.06 in 6 steps; the orbit problems x 0.003 (6e-9 sigma) and covariance 0.01 (1e-10).
- **The module and the measuring device took the same number of steps and askings of the partials on every orbit
  problem** (3 to 10 steps; 9 askings for range alone over a day, 8 for angles alone), though their singular values
  come from different codings.
- **The one figure that differs is of rounding, as the text says it may be.** On range rate alone over a day the
  measuring device stood 6.8e-7 sigma from the answer, its last small step not taken, where the module took it and
  stands at 6e-9: `'converged'` holds the answer within about the tolerance and not closer, which is why the gate's
  bound on x is twice the tolerance.
