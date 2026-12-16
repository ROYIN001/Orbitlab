# OE-7, E-3: the gate's own set

The orchestrating session's check of `src/astro/tools/transition.ts` (Task 1 of `docs/development/plan/S20-3B-OE7.md` §6), made on 2026-12-16 and kept from the implementer and the reviewer until the package was through its fix round. Report: `docs/development/reports/3B-E3-transition.md`, "The gate".

| File | What it is |
|---|---|
| `sample.py`, `e3-gate-states.json` | Eight seeded start states (seed in the file) from a sampler that is not the fixture's: elements drawn by kind, turned into a state in GCRF |
| `e3-gate-orekit.json` | The reference tool's own matrices on those states at levels A, C and D (G on two), every 6 h: 26 cases, 181 matrices. Made in the reference environment by the reference author's fixture generator, at this session's request |
| `build.mjs`, `gate.mjs` | Bundle the module with PF-16's cases outside the repository, and run it on the eight states (θ = 1e-3 and 3e-4, and four short arcs at level A) and on PF-16's six orbits at levels A to D |
| `judge.py` | Level A against the exact linearization of two-body motion (mpmath, 60 digits), θ = 1e-3 against 3e-4, and every level against the reference tool, in the task's form B |
| `raw/judge.txt` | Its output on the module after the fix round |

```
mkdir /tmp/gate && cd /tmp/gate && cp <this folder>/* .
MODULE_REPO=<the repository> OUT=mod.mjs node build.mjs
node gate.mjs mod.mjs > out.json
python judge.py out.json e3-gate-orekit.json      # needs mpmath
```

The run before the fix round and the run after it were compared number by number (28,008 matrix entries, with `dr`, `dv` and the counts of states): no difference.
