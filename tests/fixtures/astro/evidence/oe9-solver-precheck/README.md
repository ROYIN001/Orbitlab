# OE-9 step 1 pre-check: the solver of the plan's §8, coded from its text, against the test's judge

The plan is [`docs/development/plan/S20-3B-OE9.md`](../../../../../docs/development/plan/S20-3B-OE9.md) §8. Run on 2026-12-18 against main `ba561b6` by the session on `claude/project-thread-ogqyf6`. No test reads this folder and nothing here is part of the app. The scripts write nothing into the repository.

| File | What it is |
|---|---|
| `sunsync.ts.txt` | a coding of §8's module in TypeScript on main's engines, the stand-in (renamed `.txt` so that the repository's type check leaves it alone) |
| `judge.ts.txt` | a coding of §8's judge, the measure the test applies to an answer: the answer's orbit flown one cycle and a tenth of a day, the upward crossings of the equator of date, the Earth-fixed longitude of crossing N + 1 against crossing 1, and the node's rate of date by a line through the crossings |
| `run.mjs` | every row's case on the stand-in and the judge, and today's `repeatOrbit` and `sunSyncInclination` judged the same way |
| `raw/run.txt` | its output |

To run: copy the two `.txt` files to `sunsync.ts` and `judge.ts` in a folder `standin/` that sits beside the repository's folder (their imports read `../../Orbitlab/src/...`; change the folder's name there if the repository is checked out under another), then from the repository

    node_modules/.bin/rolldown ../scratch/standin/judge.ts --format esm --file ../scratch/out/standin.mjs
    OE9_STANDIN=$PWD/../scratch/out/standin.mjs node tests/fixtures/astro/evidence/oe9-solver-precheck/run.mjs > raw/run.txt

Node v22.23.5 after `npm ci`; about 40 s on this machine. The times printed are of this machine, in Node, one run after the bundle was loaded; the first answer includes the propagator's warm-up.

One change made while the stand-in was coded and before any figure here was kept: the bisection of `sunSyncInclination` runs on [90°, 179°], not to 180° less 1e-6 rad, because the zonals' node rate is divided by sin i and that division at 1e-6 rad made the test of the upper end fail at 268 km (the case "16 in 1").
