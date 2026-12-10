# Phase 3 pre-check: scripts and raw output

The report is [`docs/development/reports/P3-precheck.md`](../../../../../docs/development/reports/P3-precheck.md). Everything here was run on
2026-12-09 against main `ef375870`. No test reads this folder. The scripts write nothing into the repository: large and
intermediate files go to a scratch folder, and what is kept under `raw/` is their standard output, redirected by hand.

## The environment

Outside the repository:

    python3 -m venv p3-env
    p3-env/bin/pip install -r tests/fixtures/astro/trajectories/requirements-orekit.txt
    C=2d6edc9118983d95c51303df05db16ada90b7ee2
    curl -L -o orekit-data.zip https://gitlab.orekit.org/orekit/orekit-data/-/archive/$C/orekit-data-$C.zip
    export P3_DATA=$PWD/orekit-data.zip P3_OUT=$PWD/p3-out PYTHONDONTWRITEBYTECODE=1
    mkdir -p $P3_OUT

Python 3.13.18, Java 21.0.13.1 and Node v22.23.5 were used; `npm ci` must have been run in the repository (the Node side
bundles with its rolldown). Java prints two "Picked up …" lines on standard error; they were filtered out of `raw/`.

The Lambert candidates from PyPI need a second environment, so that the pinned one is not changed
(`lambert/env-lambert-pip-freeze.txt` is what it held):

    python3 -m venv p3-env-lambert
    p3-env-lambert/bin/pip install lamberthub==1.0.0 pykep==3.1.0 heyoka sgp4

`pip install pykep` fails on its pinned `heyoka==7.10.1`, which PyPI does not have; it was installed without its
dependencies beside heyoka 7.11.0, its package does not import, and `run_pypi.py` loads its compiled core directly.

## The reference propagator (`ok.py` sets it up as PF-16's generator does)

Run from this folder with `p3-env/bin/python`.

| Script | What it does | Output |
|---|---|---|
| `stm.py` (with `stm_lib.py`) | the reference's state transition matrix on the six orbits at every level, at two tolerances, against extrapolated differences of its own trajectories, and the symplectic condition; writes `$P3_OUT/stm.json` (the matrices at the end and every 6 h), which the Node side reads. About 4 minutes | `raw/stm.txt` |
| `params.py [half-width]` | the sensitivities to the drag and reflection coefficients against differences of its own runs | `raw/params.txt` (0.01), `raw/params-0.5.txt` |
| `drag_check.py` | extrapolated differences at 2 m and 1 m for `station` and `transfer`, levels D and G; writes `$P3_OUT/drag_check.json` | `raw/drag_check-reference.txt` |
| `cov.py` | the covariance provider against Φ P₀ Φᵀ, in radial, along-track and cross-track axes, and a seeded Monte Carlo of 4,000 | `raw/cov.txt` |
| `od.py` | the batch least-squares estimator on position fixes (no noise, two optimizers; seeded noise of 10 m) and on azimuth and elevation from one site | `raw/od.txt` |
| `burn.py` | the constant-thrust maneuver: the mass, the approach to the impulsive answer, two tolerances | `raw/burn.txt` |
| `ccsds.py` | an OPM written by hand, read, written back as KVN and XML and read again; an OEM written, read and interpolated. The files go to `$P3_OUT` | `raw/ccsds.txt` |

## The web side (`node/`)

`node node/build.mjs` writes `$P3_OUT/base.mjs`: the base, the propagator's core and integrator, and PF-16's cases,
bundled from the repository's sources. Then, after `stm.py` and `drag_check.py`:

| Script | What it does | Output |
|---|---|---|
| `node/gradient.mjs`, `node/gradient-check.mjs` | the field's second derivatives for the prototype, and their check against the base's `fieldAcceleration` | `raw/gradient-check.txt` |
| `node/cd.mjs [tolerance]` | the matrix by central differences of `propagateCowell` at displacements of 1, 10 and 100 m and two extrapolations, against the reference, at the end and every 6 h; times | `raw/cd.txt` |
| `node/var-lib.mjs`, `node/var.mjs` | the variational-equations prototype against the reference at the end; the symplectic condition; with the matrix in the step control; times | `raw/var.txt` |
| `node/drag_check.mjs` | the prototype, the reference's matrix and the reference's own differences, pair by pair | `raw/drag_check.txt` |

The first run of 2026-12-09 also tried displacements of 0.1 m and 1,000 m in `cd.mjs` (worse on every row of levels A to D:
8e-8 to 3e-6 and 3e-7 to 4e-2); they were dropped from the script before the run kept here.

## Lambert (`lambert/`)

Run in a scratch folder as the working directory (the scripts read and write their JSON files there), in this order;
`run_pypi.py` with the second environment's python, the rest with the first:

    make_cases.py  run_mp.py  check_mp.py  kepler_crosscheck.py  orekit_probe.py  run_orekit.py  run_pypi.py  analyse.py  summarise.py  audit_nulls.py

| Script | What it does |
|---|---|
| `mp_lambert.py`, `mp_kepler.py`, `common.py` | the many-digit Lambert solution (Izzo's parametrisation, bisection, mpmath) and the Kepler steps that judge it |
| `make_cases.py` | the 188 problems (`cases.json`): the audit's 120, checked against `docs/audit-2026-09-29/audit-2026-09-29/solver-boundary-results.json`, and 68 more |
| `run_mp.py`, `check_mp.py`, `kepler_crosscheck.py` | the many-digit catalogue of every answer with its miss under the Kepler step; its checks |
| `orekit_probe.py`, `run_orekit.py` | which Lambert classes the pinned Orekit has; `IodLambert` and `LambertSolver` on every case |
| `run_pypi.py` | lamberthub's solvers and pykep's compiled routine on every case |
| `analyse.py`, `summarise.py` | each candidate's answer against the catalogue and under the Kepler step |
| `audit_nulls.py` | the 48 rows the app's solver returned null for |

Kept: `raw/lambert-summary.txt` (what `summarise.py` writes), `raw/lambert-audit-nulls.txt`, `raw/lambert-cases.json` (the
problems) and the smaller outputs as `raw/lambert-*.txt`. The catalogue and the per-call results (1 to 7 MB each) are
made again by the commands above. These scripts were written by a helper of the session that made the report; the
second run, from this folder, gave the same `summary.txt` and the same `audit_nulls.out` as the first, byte for byte.
