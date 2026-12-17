# OE-7, E-5: the pre-check of Task 2's bounds

Made on 2026-12-17 by the session on `claude/project-thread-ogqyf6`, before any code of `src/astro/tools/covariance.ts` exists, for `docs/development/plan/S20-3B-OE7.md` §7. Every script here is a measuring device: the arithmetic of the task coded in numpy doubles or in mpmath, never the module. The reference tool is not run here; its matrices come from Task 1's fixture and from Task 1's gate.

| Script | Output | What it measures |
|---|---|---|
| `sig.py` | `raw/sig.txt` | Level A, PF-16's six orbits every 6 h: the radial, along-track and cross-track sigmas of Φ P₀ Φᵀ with Task 1's Φ against the same with the exact Φ (mpmath), and the two routes in doubles |
| `states.mjs`, `chain.mjs` | (not kept: 160 kB each) | Task 1's module flown again on its gate's eight states and on its 26 reference arcs, keeping the states at each instant |
| `arith.py` | `raw/arith.txt` (the gate's states), `raw/chain.txt` (Task 1's reference arcs) | The carried covariance in the axes, three first covariances: doubles against 50 digits on both routes (U1, U2), and Task 1's Φ against the reference tool's Φ in 50 digits (U10) |
| `arith2.py` | `raw/arith2.txt` | `curveOf`'s formulas in doubles against 50 digits on 543 carried covariances at three scales (U4), and the identity case (U5) |
| `curve.py` | `raw/curve-pf16.txt`, `raw/curve-ecc.txt` | 4,000 samples a case in antithetic pairs, two-body motion: the reference pre-check's closed form and the same written with the velocity, on its 78 cases and on eccentricities 0 to 0.4 round the orbit |
| `limit.py` | `raw/limit.txt` | 40,000 samples a case: how large a cloud the linear answer and the curvature term still describe |
| `shift.py` | `raw/shift.txt` | 40,000 samples a case: the second-order term of the task, δv τ − ½ a τ², on all three axes at five sizes (U8, U9) |
| `shift2.py` | `raw/shift2.txt` | The same as Task 2's sample fixture is specified: 400,000 samples a case, a first covariance that differs by direction, sizes 0.02, 0.05 and 0.1, two seeds (U8 and U9's figures) |
| `clamp.py` | `raw/clamp.txt` | First covariances with no spread in some direction: whether a carried diagonal entry rounds below zero (U12), and how small a real one gets against the sum of its terms |

```
mkdir /tmp/e5 && cd /tmp/e5 && cp <this folder>/* . && cp <repository>/tests/fixtures/astro/evidence/oe7-e3-gate/{build.mjs,gate.mjs,e3-gate-states.json,e3-gate-orekit.json} .
MODULE_REPO=<the repository> OUT=mod.mjs node build.mjs
node gate.mjs mod.mjs > out.json                                   # Task 1's gate run, for sig.py
node states.mjs mod.mjs e3-gate-states.json > gate-states-out.json
node chain.mjs mod.mjs <repository>/tests/fixtures/astro/tools/transition/orekit-transition.json > chain-out.json
python sig.py out.json                                             # needs mpmath and numpy
python arith.py gate-states-out.json e3-gate-orekit.json
python arith.py chain-out.json <repository>/tests/fixtures/astro/tools/transition/orekit-transition.json
python arith2.py gate-states-out.json e3-gate-orekit.json
python clamp.py chain-out.json <repository>/tests/fixtures/astro/tools/transition/orekit-transition.json
python curve.py pf16; python curve.py ecc; python limit.py; python shift.py; python shift2.py
```

What to know when reading the figures:
- A fresh reader of the task's first draft (an agent with no history of this session, 2026-12-17) coded both functions from the text, flew its own samples over ten seeds and found, among 19 items, that 40,000 samples leave 1 to 1.5 % of noise in a corrected radial sigma; hence `shift2.py` and the fixture's 400,000.
- The samples of one orbit and span share their random draws across sizes (the draws are scaled), so a case's figures move together: a sample whose along-track sigma is 1.1 % low is 1.1 % low at every size.
- `curve.py`'s "general" form is the curvature term alone with the phase taken from the along-velocity sigma. `shift.py`'s is the task's formula, which also keeps the covariance of the velocity deviation with the phase as the matrix has it. On a circle they are the same.
- The Kepler step of `curve.py` is this folder's own (the change of eccentric anomaly by Newton's method, checked by its residual); it was not held to the reference tool here. Task 2's sample fixture is made by the reference author with a step of its own choosing, held to the reference tool.
- Which convention a conjunction message's velocity rows follow was looked up on 2026-12-17: the standard (CCSDS 508.0-B-1) and TraCSS's specification of the message name the RTN frame and do not say; the reference tool's source maps the message's `RTN` to `LOFType.QSW_INERTIAL` (axes held), in the copy of Orekit 13.1.8's `OrbitRelativeFrame` on its own site. The reference author confirms it in the installed tool before the fixture is made.
