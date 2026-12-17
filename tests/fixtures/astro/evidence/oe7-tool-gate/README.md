# OE-7 Task 4 (the tool in the app): the gate

The orchestrating session's own check of `src/astro/tools/typed.ts` and of the job `src/orbit/oe-uncertainty.ts`, on
cases that are in no fixture and no test. Everything here was written and run on 2026-12-17 before the module came
back from the implementer: `make_gate.py`, `device.mjs`, `cases-job.mjs` and `run_gate.mjs`, with a dry run that put
the gate's set through a second coding (the fresh reader's, `../oe7-tool-precheck/reader/`), so that a failure at
the gate would be the module's and not the gate's. The implementer's tree did not hold the pre-check folder, so the
module is a third coding of the columns, not a copy of the first.

| File | What it does | Output |
|---|---|---|
| `make_gate.py` | **120 typed first covariances** on states and figures of its own draws (seed 2026121709): a perigee 200 to 36,000 km up, an eccentricity to 0.78, any inclination, node, argument of perigee and anomaly; 96 ordinary sets of figures (three sigmas within a factor of 100, a growth of 0 to 5,000 m a day), 12 thin ones (about 10 km radial and cross-track, 1 m along the track, no growth) and 12 long ones (about 1 mm, 100 km, 1 mm, 10 km a day); J2 in the acceleration on every second. The answers are the brief's six columns in mpmath at 50 digits (`../oe7-tool-precheck/exact.py`'s coding), on the states as doubles. **56 Kepler flights** of one revolution and of a day's revolutions from 28 of the states, with their transition matrices in 50 digits and the closed sigmas | `raw/make_gate.txt`; `e7-gate.json` (154 kB, not kept: the script writes the same file again) |
| `device.mjs` | The job coded once more by this session: main's engines in the order of §9's "What it does", with the pre-check's columns in doubles (`../oe7-tool-precheck/typed-columns.mjs`) for typed figures | |
| `cases-job.mjs` | **13 requests** the tests do not make. Typed figures on eight element sets the tests do not use (seven of the SGP4 verification file: 00005, 28057, 28129, 24208, 09880, 06251, 23599; an older set of the station's history), over 6, 24, 72 and 168 h, with each degree of the field and every force in some request, and figures with the along-track sigma under twice the radial one. The three histories with windows and an order of sets the tests do not ask (14 days, every set, 30 days with the sets shuffled), and one history too short | |
| `run_gate.mjs` | Bundles the module and main's engines from a work tree and judges. **A:** `typedFirst` against 50 digits in the entry measure, inside row Y1's bounds by kind (1e-12, 1e-12, 1e-6), with row Y2's properties (symmetric by `Object.is`, the position block within 1e-14 of the typed figures, no negative diagonal). **B:** the flights through `carryCovariance` against the closed form, inside rows Y3 and Y4 (1e-6; 0.1 for the thin clouds). **C:** eight refusals on a held-out state, each 36 NaN with the good call after it unchanged, and 36 zeros for zeros. **D:** the job's reply against `device.mjs` on each request: the interval, the count of rows, every `t` and `utc` the same, `period` within 1e-12, `quality`, the progress calls (above 0, never falling, the last 1; none on a short reply), every number of every row within 1e-8 for typed figures and within 1e-12 for a history, and a history's own figures the same doubles | `raw/dry_gate.txt` (the reader's coding in the module's place, before the module), `raw/run_gate.txt` (the module) |

```
cd <this folder>
python make_gate.py                                   # numpy and mpmath; about a minute
MODULE_REPO=<the repository> node run_gate.mjs        # about 20 s
```

The dry run is `MODULE_REPO=<main> STANDIN=../oe7-tool-precheck/reader node run_gate.mjs`, with the runner's bundle
`mod7.mjs` copied beside the reader's two files as `engines.mjs`, which they import.

## What it found

- **No failure.** Against its bounds the module stands at: entries 0.004 of the bound on ordinary and thin figures
  (4e-15) and 0.011 on the long ones (1.1e-8); the position block 0.02 (2e-16); the closed form 0.0001 on ordinary
  figures (1.3e-10) and 0.03 on the thin clouds; the job's rows 0.0004 of the bound for typed figures (4e-12, on the
  low orbit with drag and an along-track sigma under twice the radial one) and the same doubles for the histories.
- **Three codings agree.** The reader's coding stood at the same places in the dry run (entries 0.003 and 0.011 of
  their bounds; the job's rows 2.3e-11, which `raw/dry_gate.txt` shows against the runner's first bound of 1e-7), and where the job adds no arithmetic of its own, the history's rows, all three give the same doubles.
  On one typed request (the station's older set, 20 × 20 with drag) the module and this session's device give the
  same doubles as well.
- **The bound of D for typed figures, 1e-8, was fixed after the dry run and before the module:** two correct codings
  of the columns differed by 2.3e-11 at the most after the flight. A wrong sign in a column, or J2 on the wrong
  side, moves a row by 1e-3 and more.
