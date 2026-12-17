# OE-7 Task 3 (the scatter of a history of element sets): the gate

The orchestrating session's own check of `src/astro/tools/history.ts` and `src/orbit/oe-history.ts`, on cases that
are in no fixture. `make_gate.py` was written and run on 2026-12-17 at 03:38Z, before either module existed (the
modules came back from the implementer at about 04:20Z); `dry_gate.mjs` tried the gate the same hour on the fresh
reader's throwaway version, so that a failure at the gate would be the module's and not the gate's. `run_gate.mjs`
judged the modules. `edge.mjs` was written in the review round. Python: numpy, mpmath (50 digits) and the `sgp4`
package 2.27; the histories are made by the reference pre-check's own maker (`../3b-reference/tle_history.py`).

| File | What it does | Output |
|---|---|---|
| `make_gate.py` | Builds the gate's cases and their expected values. **A, 256 cases of `scatterOf`:** the eight seeded states of Task 1's gate as the newest state, carried states drawn about it from a scatter that is not the fixture's (35, 2,400, 110 m and 2.6, 0.04, 0.12 m/s, three correlations), counts 2, 3, 4, 7, 20 and 100 with the newest one scatter away and 3 to 100 with it 30 and 100 scatters away, two seeds (seed 61700); expected in 50 digits. **B, four histories for `historyOf`** on element sets the fixture does not use: DELTA 1 DEB (9 earlier sets over 10 days), MOLNIYA 2-14 (6 over 20 days), ITALSAT 2 (20 over 30 days), COSMOS 1024 DEB (12 over 14 days); expected from the `sgp4` package on the text, the time from the two parts of each epoch, 50 digits, for every set and for a window. Two more (SL-12 DEB, AMC-4) could not be made by the maker and are not in the gate | `raw/make_gate.txt` |
| `dry_gate.mjs` | The gate on the fresh reader's throwaway version of the two modules | `raw/dry_gate.txt` |
| `run_gate.mjs` | Bundles the two modules and the app's reader of two-line text from a work tree and judges them against the gate's file with the task's measures: H1's bounds for A, H8's for B | `raw/run_gate.txt` |
| `edge.mjs` | Epoch parts that are finite and of absurd size (1e308), on a 12-hour resonant orbit and a low one, and the reviewer's case of a negative age through such parts | `raw/edge.txt` |

## What it found

- **The modules are inside every bound on the gate's cases, with no failure of kind.** `scatterOf`: sigmas about
  the mean 3.4e-14 with the newest one scatter away and 7.1e-13 at 30 and 100 scatters (bound 1e-11), about zero
  8.8e-14 (1e-12), blocks 1.4e-13 and 1.4e-15 (1e-11, 1e-13), the mean 2.4e-12 of its sigma (5e-11), `size`
  5.6e-16 and the differences 5.2e-16 (1e-13). Every matrix symmetric entry for entry, every sigma the root of
  its entry, no negative diagonal. 17 sigmas that chance made smaller than 1e-3 of their half are not held, as
  the task's floor says.
- **`historyOf` on the four histories:** the newest state 3.4e-10 m and 9.1e-13 m/s from the package (bounds
  1e-4 m, 1e-7 m/s), the ages 2.3e-14 d (1e-10), sigmas 9.6e-9 about the mean and 1.8e-8 about zero (5e-8), the
  mean 4.9e-8 of its sigma (1e-7), the two blocks 2.6e-9 and 1.2e-8 (1e-7); with a window, sigmas 1.2e-8, the mean
  3.9e-8, the blocks 3.4e-9 and 1.7e-8.
  The worst figures are MOLNIYA 2-14's and DELTA 1 DEB's, the two eccentric orbits; the fixture's three histories
  are near-circular.
- **The fourth history is here and not in the fixture.** The reference tool's own propagator and the `sgp4`
  package part on a 12-hour resonant orbit (0.11 m after 14 days, 1.2e-4 in a sigma: the reference author's
  measurement), so the fixture could not hold MOLNIYA 2-14 to the reference tool. The gate holds the app's SGP4
  to the package on it, inside H8's bounds.
- **Epoch parts of absurd size** (`edge.mjs`). Before the review round a set a hundred million days after the
  newest, reached because a set with parts of 1e308 and −1e308 has "the same epoch" as every ordinary set, was
  handed to SGP4 and the call did not return in a minute. After it every such call returns within milliseconds:
  days to the newest that are above 36,525 either way, or not a number, are left as `'window'`.

The gate's file itself (`e6-gate.json`, 2.2 MB) is over the repository's size limit for a tracked file and is not
kept; the generator rebuilds it (`STATES=../oe7-e3-gate/e3-gate-states.json REPO=<work tree> P3_OUT=<scratch> python
make_gate.py`).
