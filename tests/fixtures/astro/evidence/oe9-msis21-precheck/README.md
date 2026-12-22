# OE-9, the lifetime half: first pre-check of NRLMSIS 2.1 (2026-12-21)

Made on main `fd6afeb` by the session on `claude/project-thread-ogqyf6`, for [S20-3B-OE9.md](../../../../../docs/development/plan/S20-3B-OE9.md) §10. No test reads this folder.

The figures come from the MSIS® empirical atmospheric model software designed and provided by NRL, in this session's trial translation of NRLMSIS 2.1. The translation is not here: it goes into the repository with NRL's licence file and its notices, as a package of its own, or not at all.

| File | What it measures | Output |
|---|---|---|
| (not kept here) | the translation against 1,008 rows of NRL's Fortran in double precision: the largest relative difference in each quantity, and the time of a call | `raw/run.txt` |
| `spheres.mjs.txt` | the seven spheres of VALIDATION R05 with today's density and with NRLMSIS 2.1's, by the app's own code; the ratio of the two densities | `raw/spheres.txt` |
| `m03.mjs.txt` | with `stages`: the four Long March 5B stages and the 66 stages of VALIDATION M03, the error of the time left in % and whether the re-entry is inside the window; with `agencies`: the 100 objects at 30, 10 and 5 days | `raw/stages.txt`; `agencies` was still running when this was written |

The scripts replace `msisDensity` of a local checkout by the translation through a global; they do not run from here.
