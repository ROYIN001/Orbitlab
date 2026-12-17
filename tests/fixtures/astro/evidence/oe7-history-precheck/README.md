# OE-7 Task 3: the pre-check of the history's bounds

Made on 2026-12-17 by the session on `claude/project-thread-ogqyf6`, before any code of `src/astro/tools/history.ts`
or `src/orbit/oe-history.ts` exists, for `docs/development/plan/S20-3B-OE7.md` §8. Every script here is a measuring
device: the arithmetic of the task coded in numpy doubles or in mpmath (50 digits), the app's own SGP4 as it stands
on main, and the `sgp4` package 2.27. None is the module. Python: numpy, mpmath, `sgp4`; the orbits and the Kepler
step are `../oe7-e5-precheck/curve.py`.

| Script | Output | What it measures |
|---|---|---|
| `hist.py` | `raw/hist.txt` | The scatter's arithmetic in doubles against 50 digits: four orbits, counts 2 to 60, 40 seeds; two orders of the sums |
| `order.py` | `raw/order.txt` | The same with the newest state 1, 100 and 10,000 scatters from the others, three orders: sums of (difference − mean), the mean of the states first, and the sum of products less n mean meanᵀ |
| `bounds.py` | `raw/bounds.txt` | Row H1's figures as the fixture is specified: six orbits, two ratios, every measure of the row |
| `pair.mjs`, `pair.py` | `raw/pair.txt` | The app's SGP4 carrying the reference pre-check's three synthetic histories (`../3b-reference/raw/tle-make.txt`), with the time formed from the two parts of each epoch and from one Julian date in a double, against the `sgp4` package on the same text; the scatter of each in 50 digits (row H8) |
| `err.mjs` | `raw/err.txt` | What the app's SGP4 returns for an element set altered by hand (row H10's cases) |
| `rank.mjs` | `raw/rank.txt` | Histories of 2 to 6 earlier sets, whose covariance is not of full rank, carried by Task 2's module along 181 arcs and instants of its gate |
| `bend.py` | `raw/bend.txt` | 40,000 states a case moved along their own orbit: what straight axes put into the radial difference, against g σ² / 2V² and g σ² / (√2 V²) |
| `real.py` | `raw/real.txt` | Real sets: the 300 pairs about seven days apart of `tests/fixtures/reentry/agencies.json` (100 objects, the newer set 30, 10 and 5 days before re-entry), the older carried to the newer's epoch |

```
cd <this folder>
python hist.py; python order.py; python bounds.py; python bend.py
MODULE_REPO=<the repository> node pair.mjs && python pair.py && node err.mjs
REPO=<the repository> python real.py
MOD=<Task 2's module, bundled> GATE=<e5-gate.json> node rank.mjs      # both as ../oe7-e5-gate/README.md makes them
```

## The fresh reader

`reader/` holds the scripts and outputs of the fresh reader of §8, a seat that read the task's text alone, coded the
arithmetic in nine orders of its own (`h1.py`), a throwaway `historyOf` from the text (`js/history.mjs`) and the
edge cases of rows H10 and H11, and had not seen the scripts above. Its paths are its own scratch directory's, and the entry file of its bundle (three re-exports: `parseTle`; `satrecFrom`, `sgp4`, `propagateTo`; `rswBasis`) is not kept, because a `.ts` file under `tests/` is type-checked. Its
figures agree with the ones here to both digits where both measured; what it added is in the brief's §8 under "a
fresh reader": four orders of the sums that are outside row H1, the newest set's own state as what separates a
time formed from one double, the week's figures, the walk of a set's fields, and a resonant set far in the past
that does not return.

## What it found

- **The arithmetic holds 1e-12 of a sigma, and the order matters only when the newest state is far off.** With the
  newest state among the others: 7e-13 at worst on a count of 2, 1e-14 from 3 on. With it a hundred scatters away:
  6e-13 for sums of (difference − mean) from a count of 3 on, 2e-11 on a count of 2, and 3e-11 to 2e-9 from a
  count of 3 on for the sum of products less n mean meanᵀ. Row H1's bound, 1e-11, is between them.
- **The app's SGP4 is 3e-9 of a sigma from the package's on these histories,** states within 1.4e-5 m, when the
  time between two epochs is formed from their two parts. One Julian date in a double costs 0.14 m in a state and
  4e-8 in a sigma. Row H8's bound, 2e-8, is between them.
- **A short history is not of full rank and Task 2's module takes it:** 1,303,200 sigmas, none NaN, no diagonal
  entry negative.
- **Straight axes bend a long history.** The radial mean moves inward by g σ² / 2V² and the radial sigma gains
  g σ² / (√2 V²) in quadrature, each within 4 % of the states wherever it stands clear of the noise: on a low orbit
  10 m at an along-track sigma of 10 km, 95 m at 30 km, 1 km at 100 km.
- **Real sets of objects near re-entry are far past that.** Seven days apart, the older set carried to the newer's
  epoch is 830 km from it along the track at the median a month before re-entry (160 to 3,550 km, 10th to 90th
  percentile), 1,700 km ten days before and 2,400 km five days before; the radial difference, 56 to 480 km at the
  median, is the bend. These are the hardest objects there are, and the only real histories in the repository; what
  the method returns on an object in a quiet orbit was not measured here, for want of real sets of one.
