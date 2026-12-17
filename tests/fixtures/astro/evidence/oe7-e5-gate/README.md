# OE-7 Task 2 (E-5): the gate

The orchestrating session's own check of `src/astro/tools/covariance.ts`, on cases that are in no fixture.
`make_gate.py` was written and run on 2026-12-17 at 01:02Z, before the module existed (the module came back from
the implementer at about 01:30Z); `run_gate.mjs` judged the module with it. `typed.py` and `young.py` were written
after the implementer's report, to measure a question it raised; `u13.mjs` runs the reviewer's hand-made cases for
the two rounding rules. Python: numpy and mpmath (50 digits); the Kepler step and the orbits are
`../oe7-e5-precheck/curve.py`.

| File | What it does | Output |
|---|---|---|
| `make_gate.py` | Builds the gate's cases and their expected values. 543 carried covariances: the 26 arcs of Task 1's gate (eight seeded states, levels A, C, D, G), the matrices and states as the E-3 module gave them, three first covariances seeded here (seed 5150); expected Ψ P₀ Ψᵀ in 50 digits; `curveOf` of the stored doubles at two scales and two values of GM in 50 digits (1,629). 75 results of three first covariances without spread in some direction. Six sample cases: three two-body orbits that are not in the fixture (a = 9,000 km, e = 0.1; a = 26,600 km, e = 0.6; a = 7,000 km, e = 0.001), a correlated first covariance, 400,000 samples in mirrored pairs (seed 424242), sizes 0.03 and 0.08 | `raw/make_gate.txt` |
| `run_gate.mjs` | Bundles the module from a work tree and judges it against the gate's file with the task's measures and bounds | `raw/run_gate.txt` |
| `typed.py` | A first covariance that is long already: 50 m, 350 km (0.05 of the radius), 30 m and 0.05, 0.05, 0.03 m/s typed in the axes with no correlation, on a low orbit and on e = 0.2, from the start to ten revolutions; 200,000 samples against the linear sigmas and `curveOf`'s formulas | `raw/typed.txt` |
| `young.py` | How old a cloud `curveOf` describes: the sample fixture's first covariance scaled to reach a size of 0.05 or 0.1 after 0.25 to 20.3 revolutions, on a low orbit, on e = 0.2 and on a geostationary one | `raw/young.txt` |
| `u13.mjs` | Row U13's nine hand-made cases on the module's bundle | `raw/u13.txt` |

## What it found

- **The module is inside every bound on the gate's cases.** Carried sigmas 1.2e-13 (bound 5e-12), block measure
  8.8e-15 (2e-14; the fixture's worst is 1.3e-15), `curveOf` 6.7e-16 (1e-12), the 75 without spread 7.5e-15 of the
  largest sigma (1e-6) with no NaN, the samples' radial sigma 0.6 %, cross-track 0.7 %, `inward` 1.1 %, along-track
  0.5 %. Every result symmetric, every sigma the root of its entry.
- **`curveOf` is for a cloud that flight has drawn out, and `inward` needs about a revolution** (`young.py`). The
  sigmas hold from a quarter of a revolution on: within 1.4 % on the low and the geostationary orbit, within 3.6 %
  on e = 0.2 (at 1.3 revolutions and a size of 0.1; U8's 3 % is a statement about the fixture's cases, which are
  20 hours old or more). `inward` is 1.9 to 2.8 times the samples' radial mean at a quarter of a revolution, 11 to
  30 % over at 0.6, within 3.3 % from 1.3 revolutions on.
- **A first covariance that is long already is outside both functions** (`typed.py`). At the start `curveOf` adds
  a radial sigma of 12 km to a cloud whose samples have 50 m. After a quarter of a revolution the linear sigmas
  are still right; at whole revolutions the linear radial sigma is back to tens of metres while the samples' is
  hundreds of times that (400 times after one revolution, 3,600 after three, on the low orbit), and from then on
  the samples' along-track sigma leaves the linear one (1.2 times it after one revolution, 2.2 after three, 5.1
  after ten). A sample moved along the track with its velocity unchanged has
  the nominal orbit's energy to first order, so nothing linear moves such a cloud along; its growth is second
  order. The brief's §7 ("What `curveOf` may be given") and the module's comment carry this.

The gate's file itself (`e5-gate.json`) is over the repository's size limit for a tracked file and is not kept; the
generator rebuilds it.
