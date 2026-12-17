# OE-7, E-3: the pre-check of the transition matrix's acceptance set

Made on 2026-12-16 by the session on `claude/project-thread-ogqyf6`, on main `f72179e`, for Task 1 of [S20-3B-OE7](../../../../../docs/development/plan/S20-3B-OE7.md) §6. It holds a correct implementation of the module in another language's clothes (plain JavaScript on the propagator's bundle): **reference-side code, which an implementer does not open.**

The reference tool is not used here: this session's network does not reach its data. What is measured against the reference tool is in `../3b-reference/` and its report.

## What is here

| File | What it does |
|---|---|
| `exact.mjs` | The rule of the task (the phase rule as a pair, θ from `THETA`, default 1e-3) on PF-16's six orbits in the two-body field (level A), for arcs of 60 s, 600 s, 5,400 s, 21,600 s and the whole span (asked every 6 h; with `GRID=quarters` at a quarter, a half and the end); and seven wrong variants of it. Writes the matrices as JSON |
| `exact.py` | The exact linearization of two-body motion in mpmath at 60 digits (an exact Kepler step in the eccentric-anomaly form; central differences of 1e-22 m and 1e-25 m/s), and the measure of the task (form B) of each matrix of `exact.mjs` against it |
| `free.mjs` | Measures that need no reference, on levels A to D: the symplectic residual, the pair at θ = 1e-3 against the pair at 3e-4, one displacement against the pair, and the time of the 24 displaced runs |
| `raw/exact-6h-3e-4.txt`, `-1e-3`, `-3e-3`, `-1e-2` | `exact.py`'s output at the four θ, the whole spans every 6 h: the task's instants |
| `raw/exact-quarters-*.txt` | The first run, the whole spans at a quarter, a half and the end, before `exact.py` printed each instant. Kept because it shows what those instants miss |
| `raw/free.txt` | `free.mjs`'s output |

## To run it again

```
# the bundle of the propagator and PF-16's cases, as the Phase 3 pre-check builds it
P3_OUT=/tmp/p3out node tests/fixtures/astro/evidence/p3-precheck/node/build.mjs
P3_OUT=/tmp/p3out node tests/fixtures/astro/evidence/oe7-e3-precheck/free.mjs
P3_OUT=/tmp/p3out THETA=1e-3 node tests/fixtures/astro/evidence/oe7-e3-precheck/exact.mjs > /tmp/exact.json
python tests/fixtures/astro/evidence/oe7-e3-precheck/exact.py /tmp/exact.json     # needs mpmath (1.4.1 here)
```

Node v22.23.5; Python 3.13.18 with `mpmath` 1.4.1 from `tests/fixtures/astro/trajectories/requirements-orekit.txt`.

## What it found

- The pair at θ = 1e-3 is within 2.0e-9 of the exact matrix on all 30 arcs (worst: `station`, one day); on the arcs of 6 h and less within 9.0e-10 (worst: `molniya`, 60 s, where the displacement is the cap). Orbit by orbit over the whole spans: 2.0e-9, 1.5e-9, 3.3e-10, 1.1e-10, 8.4e-10, 5.8e-10. The reference tool's level A figures are the same.
- At θ = 3e-4 the worst is 3.0e-9 (`station`, one day), which is the task's row T12. At 3e-3 and 1e-2 the four near-circular orbits do better (5.8e-10 and 2.4e-10 as their worst) and the two eccentric ones worse at perigee: `transfer` 5.9e-9 and 7.6e-7, `molniya` 4.2e-9 and 2.0e-8. So 1e-3 stays.
- **The instants matter.** One displacement alone at θ = 1e-3 is 4.2e-8 to 1.7e-7 from the exact matrix at a quarter, a half and the end of every span, and 1.6e-5 on `transfer` and 1.5e-5 on `molniya` at the 6 h instants that fall at perigee (42 h on both). The first run here used the quarters and read the reference pre-check's 1.9e-5 as a disagreement; it was not one. The reference session pointed at the perigee instants, and the task's `exact` cases were moved to the 6 h instants.
- The wrong variants, against the exact matrix at θ = 1e-3: the task's table of deliberate breaks is read from `raw/exact-6h-1e-3.txt` (columns `single`, `half`, `weights21`, `forward`, `dvAsDr`, `firstTime`, `noCap`).
- The symplectic residual of a correct matrix is between 7e-10 and 4.4e-6 by the size of the entries it multiplies, and that of one displacement alone between 1e-7 and 5.4e-4: it tells a rough matrix from a good one and holds no bound.
- The pair at θ = 1e-3 against the pair at 3e-4: 1.0e-8 or less on levels A to D (`free.mjs`, at a quarter, a half and the end).
- 24 displaced runs take 12 ms (`geostationary`, level A) to 854 ms (`station`, level D) in Node on this machine.

## What could make this wrong

One session, one machine, one day. `exact.py`'s Kepler step and `exact.mjs`'s rule are new code; what stands for them is that two unrelated things agree with them: the reference tool's matrix (2.1e-9 against 2.0e-9) and the reference pre-check's own coding of the rule (the same displacements). Level A only: the exact matrix exists for two-body motion alone.
