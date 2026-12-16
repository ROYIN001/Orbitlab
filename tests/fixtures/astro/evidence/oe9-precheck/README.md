# OE-9 pre-check: scripts and raw output

The report is [`docs/development/reports/3B-OE9-precheck.md`](../../../../../docs/development/reports/3B-OE9-precheck.md). Everything here was run on
2026-12-16 against main `f72179e`. No test reads this folder. The scripts write nothing into the repository.

    export OE9_OUT=/some/folder/outside/the/repository
    mkdir -p $OE9_OUT
    node build.mjs && node probe.mjs > raw/probe.txt && node repeat.mjs > raw/repeat.txt
    node latrate.mjs > raw/latrate.txt
    python3 sets.py > raw/sets.txt

Node v22.23.5 after `npm ci` (the bundle is made with the repository's rolldown); Python 3.13.18, standard library only.

| Script | What it does | Output |
|---|---|---|
| `build.mjs` | bundles the propagator's rate modules, the Cowell core with its two TEME turns, the app's `sunSyncInclination` and `repeatOrbit` into `$OE9_OUT/base.mjs` | none kept |
| `probe.mjs` | the sun-synchronous inclination by three rate models at four sizes of orbit; each model's node rate against a 30-day Cowell run on four orbits and two fields | `raw/probe.txt` |
| `repeat.mjs` | the axis whose track repeats, and the inclination whose node keeps the Sun's rate, solved on Cowell runs one cycle long for 233 in 16 days and 143 in 10 days, in two fields | `raw/repeat.txt` |
| `latrate.mjs` | the rate of the mean argument of latitude in a J2-only field on three orbits: Brouwer's closed rates of the first and second order against a 16-day Cowell run | `raw/latrate.txt` |
| `sets.py` | the mean inclination and the Brouwer semi-major axis of Landsat 8 and 9 and Sentinel-2A, 2B and 2C from the committed snapshot `public/data/satellites.json` | `raw/sets.txt` |

`probe.mjs` and `repeat.mjs` set and read their elements in TEME of the run's middle, held fixed. The first issue of `probe.mjs` (commit `4c20978`) used GCRF, which was an error; its output was replaced (the report, §3).
