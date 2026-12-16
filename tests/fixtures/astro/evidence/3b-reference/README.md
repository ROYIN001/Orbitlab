# Reference pre-checks for OE-7, OE-8 and OE-9: scripts and raw output

The report is [`docs/development/reports/3B-reference-precheck.md`](../../../../../docs/development/reports/3B-reference-precheck.md). Everything here was run on
2026-12-16 against main `f72179e`. No test reads this folder and nothing in the app does. The scripts write nothing into the
repository: intermediate files go to a scratch folder, and what is kept under `raw/` is their standard output, redirected by
hand, with Java's two "Picked up …" lines filtered out.

## The environment

The pinned reference environment of [`p3-precheck`](../p3-precheck/README.md), made again, outside the repository:

    python3 -m venv p3-env
    p3-env/bin/pip install -r tests/fixtures/astro/trajectories/requirements-orekit.txt
    C=2d6edc9118983d95c51303df05db16ada90b7ee2
    curl -L -o orekit-data.zip https://gitlab.orekit.org/orekit/orekit-data/-/archive/$C/orekit-data-$C.zip
    export P3_DATA=$PWD/orekit-data.zip P3_OUT=$PWD/p3-out PYTHONDONTWRITEBYTECODE=1
    mkdir -p $P3_OUT

Python 3.13.18, Java 21.0.13.1, Node v22.23.5 after `npm ci`. `pip freeze` gave orekit_jpype 13.1.9.0, jpype1 1.7.1,
numpy 2.5.5, scipy 1.18.1, mpmath 1.4.1, pyerfa 2.0.1.5, sgp4 2.27, skyfield 1.55, jplephem 2.24 (and certifi, packaging).
The archive fetched on 2026-12-16 has 21,179,824 bytes and SHA-256
`37ffc05d7693ec45b4ebb19c8fe54c547501e871abac9a64a6ee3dcd49ab3ad6`; its comment is the commit id.

The scripts here import `ok.py` of `p3-precheck` through `ref.py`, so the data set, the field, the frames, the spacecraft,
the six orbits and the levels of force model are PF-16's, set up once in one place.

## The earlier figures, made again (the report's §1)

`tests/fixtures/astro/trajectories/make_trajectories.py` on a copy of `tests/fixtures/astro`, then every script of
`p3-precheck` except the Lambert ones, by that folder's README. What differed from the committed files and from
`p3-precheck/raw/` is in `raw/reproduce.txt`.

## OE-7

| Script | What it does | Output |
|---|---|---|
| `node/e3_rule.mjs` | the transition matrix by central differences of `propagateCowell` with the displacement chosen by a written rule (fixed; in proportion to the orbit's size; by the phase it causes at the end of the arc), single and as an extrapolated pair, against the reference's matrix on the six orbits at levels A to D and G. Needs `p3-precheck`'s `node/build.mjs` and `stm.py` first. About 4 minutes | `raw/e3-rule.txt` |
| `e5_cov.py axes` | what the reference's turn of a covariance into radial, along-track and cross-track axes does to the velocity part, against three turns written in the script | `raw/e5-axes.txt` |
| `e5_cov.py kepler` | Φ P₀ Φᵀ against a seeded Monte Carlo of 4,000 flown by the reference's Kepler propagator: six orbits, three sizes of the first covariance, four or five spans | `raw/e5-kepler.txt` |
| `e5_cov.py forces` | the same on `station` at 24 h with the samples flown numerically at levels A, B and D (1,000 samples) | `raw/e5-forces.txt` |
| `tle_history.py make` | synthetic histories of 14 earlier element sets and a newest one with a known scatter, for three committed element sets, as two-line text | `raw/tle-make.txt` (the sets themselves) |
| `tle_history.py check` | the history's covariance from those sets by two SGP4s that share no code (the reference tool's `TLEPropagator` and the `sgp4` package), against what was put in | `raw/tle-check.txt` |
| `tle_history.py least` | how well a sigma comes back from 3, 5, 8, 14 and 30 earlier sets, 200 seeded histories each | `raw/tle-least.txt` |
| `tle_history.py bias` | an error common to every set, which the differences do not show | `raw/tle-bias.txt` |

## OE-8

| Script | What it does | Output |
|---|---|---|
| `od_range.py models` | the reference's `Range`, `RangeRate` and `AngularAzEl` as constructed: their modifiers and drivers, one-way against two-way, each against the plain geometry at the instant of reception and against a time-of-flight form written in the script; the size of its troposphere and refraction modifiers | `raw/od-models.txt` |
| `od_range.py fits [k]` | the batch estimator on each kind alone and together, no noise: one pass, two passes, every pass of a day; one-way; the one pass again by Levenberg–Marquardt. Each case was run in a process of its own (`fits 0` to `fits 21`) with a limit of 600 s, since a fit that leaves the neighbourhood of the truth may not end | `raw/od-fits.txt` |
| `od_range.py noise` | every pass of a day with seeded noise, thirty draws a case: the error over the formal sigma, the residuals' RMS | `raw/od-noise.txt` |
| `od_range.py mismatch` | observations made by the plain geometry, fitted by the reference's models | `raw/od-mismatch.txt` |

## OE-9

    python oe9_reference.py eop > raw/oe9-eop.txt
    node node/build9.mjs && node node/oe9_cases.mjs > raw/oe9-cases.txt
    python oe9_reference.py run > raw/oe9-run.txt

| Script | What it does | Output |
|---|---|---|
| `oe9_reference.py eop` | the reference's Earth orientation for the runs' dates, for the app's second run | `raw/oe9-eop.txt` |
| `node/build9.mjs`, `node/oe9_cases.mjs` | the pre-check's four orbits in two fields and its two cycles written out as first states in GCRF, each flown by the app's own Cowell run and measured by the pre-check's method (the pre-check itself is on `claude/project-thread-ogqyf6`, not on main; its method is written again in this script) | `raw/oe9-cases.txt` |
| `oe9_reference.py run` | each first state flown by the reference's numerical propagator; the node's rate and the nodal period from the upward crossings of the true equator; the same in GCRF and in the equator of each instant; the track's miss after a cycle; the mean axis three of the reference's own theories give. About 100 s a case | `raw/oe9-run.txt` |

## Running a script

The scripts were run in Python's isolated mode from outside this folder, with the script's own folder put on the path:

    p3-env/bin/python -I -B -c 'import sys,runpy,os; s=sys.argv[1]; sys.path.insert(0, os.path.dirname(s)); sys.argv=sys.argv[1:]; runpy.run_path(s, run_name="__main__")' tests/fixtures/astro/evidence/3b-reference/e5_cov.py axes

`p3-env/bin/python e5_cov.py axes` from this folder does the same.
