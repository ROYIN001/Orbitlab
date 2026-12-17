# OE-8 Task 1: the pre-check of the fit's bounds

Made on 2026-12-17 by the session on `claude/project-thread-ogqyf6`, before any code of `src/astro/tools/fit.ts`
exists, for `docs/development/plan/S20-3B-OE8.md` §6. Every script here is a measuring device: the search of the
task's text coded in numpy doubles (`engine.py`), and the same problems solved in mpmath (50 or 80 digits). None is
the module, and none is the reference author's generator. Python: numpy and mpmath.

| Script | Output | What it measures |
|---|---|---|
| `engine.py` | | The search as §6 words it, with two switches that break it on purpose (`variant`). `fit.py` gives it the orthogonal reduction and the one-sided Jacobi rotations; the loop in `fit.py` itself is an earlier form and is not used |
| `linear.py` | `raw/linear-1e-6.txt`, `raw/linear-1e-12.txt` | 420 linear problems (conditions 1 to 1e12, values up to 3e10 sigmas) against the least-squares answer in 80 digits, at the default tolerance and at 1e-12 (rows F1 to F6) |
| `nonlinear.py` | `raw/nonlinear.txt` | The closed forms of §6 against Gauss–Newton in 50 digits (rows F7 to F13) |
| `rows.py` | `raw/rows.txt` | The cases of rows F8 to F12 and F14 to F17 as the rows word them: limits of steps, tolerances, a model that gives nothing at one call, too few rows |
| `invariance.py` | `raw/invariance.txt` | A parameter in other units, every sigma doubled, the order the model is asked in, a search stopped at once (rows F6, F18 to F20) |
| `breaks.py` | `raw/breaks.txt` | The covariance by the normal equations, and the condition without unit columns, against 80 digits |
| `breaks2.py` | `raw/breaks2.txt` | The search without its second kind of step, and with the convergence test on the damped step, on nine closed forms; the least costs of row F14's two changed problems |
| `stall.py` | `raw/stall.txt` | The circle range at 1 mm to 1 micrometre from four starts: where the cost stops confirming steps (row F13's case (v)) |
| `condition.py` | `raw/condition.txt` | The stored condition over the one asked, for the fixture's self-check |
| `orbit.py`, `cases.py` | `raw/cases.txt` | 14 problems in the two-body field (fixes, range, range rate, angles from a site on a turning Earth) from starts 1 km and 1 m/s, 10 km and 10 m/s, and 100 km and 100 m/s off, with exact partials and with partials by differences, against Gauss–Newton in 50 digits |
| `rules.py`, `fit2.py`, `fit3.py` | `raw/rules.txt` | Five rules for the damping on 252 starts of the orbit problems and on the closed forms |

```
cd <this folder>
python linear.py 1e-6; python linear.py 1e-12; python nonlinear.py; python rows.py; python invariance.py
python breaks.py; python breaks2.py; python stall.py; python condition.py
python cases.py          # about five minutes
python rules.py          # about twenty minutes
```

## What to know when reading the outputs

- The outputs say `points` where §6 says `steps`: the count of steps tried.
- `rules.py` ran before the search had its last wording. Its rule "A2" is the text's rule for the damping, but its
  second kind of step ended when a size was not under half the one before; the text ends it when a size is not
  under the one before (the halving ended Kowalik and Osborne's problem early). The closed forms and the 14 orbit
  problems were measured again with the text's wording (`nonlinear.txt`, `cases.txt`); the 252 starts were not.
- The rule that a singular value at or under m × 2⁻⁵² of the largest is 0 came last, from row F14's equal columns
  (`rows.txt`, `breaks2.txt`). Every other output was made again with it and is the same number for number.
- `cases.txt` prints, for each case, the many-digit answer first (cost, condition, the position's formal sigma, how
  far the truth is from it) and then one line a start and a kind of partials: how the search ended, its counts, and
  the answer, sigmas, covariance and condition against the many-digit ones.
- The one-pass cases are fitted at the pass. Fitted at an epoch hours before it they are far weaker, which is the
  brief's §2 rule that the state is fitted at an instant inside the data.

## The fresh reader

`reader/` holds the scripts of the fresh reader of §6, a seat that read the section alone and had not seen the
scripts above: the search coded from the text with numpy's singular values (`engine.py`), the closed forms and
linear problems from the text's tables (`problems.py`, `linear.py`), and the runs of the rows (`run_*.py`;
`lin1000.txt` is one of its outputs). Its paths are its own scratch directory's. It met the Measured column of every
row it ran but F14's zero column, where a library's vectors moved the parameter by 1e-10, and named twelve more
places where a seat would stop. The rulings are in §6 under "A fresh reader"; `engine.py` here was brought in line
with them (the step of a zero column, a covariance doubles cannot hold, the damping as a whole power of ten, a trial
point that is not finite, sums of squares that are not finite) and every output was made again: one line of
`cases.txt` moved in its last digits and nothing else changed.

## What it found

The findings are §6's "Pre-checked", items 1 to 8, with the figures. Three that shaped the text:

- **A cost cannot show a small step.** With values of 1e9 sigmas and more a correct step of 1e-5 to 1e-2 sigma does
  not lower the cost in doubles. Hence the steps under 1e-3 sigma taken without asking the cost, the end `'floor'`,
  and row F13.
- **1e-3 is not raised.** At 0.1 Kowalik and Osborne's problem, whose weights are not true sigmas, ended at 900
  times its least cost.
- **Marquardt's rule with a floor took the fewest askings of the partials on the orbit problems** and is the weakest
  of the five on Meyer's problem, which rows F8, F9 and F11 hold as measured.
