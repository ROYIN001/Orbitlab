# Phase 3, stage 3A: pre-check of the first four engines' bounds

The report is [`docs/development/reports/P3A-precheck.md`](../../../../../docs/development/reports/P3A-precheck.md); the
plan it serves is [`docs/development/plan/S20-phase3-3A.md`](../../../../../docs/development/plan/S20-phase3-3A.md).
Made on 2026-12-09 and 2026-12-10 against main `ef375870`. No test reads this folder. Nothing here is product code:
each folder holds a correct implementation of a planned module in another language, as a measuring device, with the
wrong versions it was tried against. An implementer does not open this folder (the plan's global constraints); a
reference author may read and reuse it.

| Folder | For | What it holds |
|---|---|---|
| `BRIEF.md` | all | the rules the four helpers were given, as given (paths shortened) |
| `e0/` | Task 1, the calendar and the views | the calendar in Python floats and in JavaScript against pyerfa; the views composed from the bundled base against Orekit and Skyfield; round trips; the wrong variants. `README.md` there lists every script with its command; `INTERFACE.md` is the draft the helper was given, not the plan's final text |
| `e1/` | Task 2, Lambert | a solver in Python floats (`dlambert.py`) against the many-digit catalogue of `../p3-precheck/lambert/`, flown by the many-digit Kepler step and by the base's `keplerUniversal`; extra and sampled cases; the bounds as code (`bounds.py`); the wrong variants |
| `e2/` | Task 3, relative motion | the exact linearization and the closed forms in mpmath (`relmp.py`), in Python floats (`reld.py`) and in JavaScript on the base (`rel.mjs`); the table of what the linear model leaves out |
| `e7/` | Task 4, OPM and OEM | a reader and a writer in Python (`mock_odm.py`); the number text in Python and in JavaScript; the reference reader's behaviour keyword by keyword; `samples/`: four files and 24 broken ones, all made here |
| `author/` | all | the plan's author's own second coding of each closed form the plan prints, from the printed text: `check_e0.py` (the calendar steps against pyerfa), `check_e1.py` (the closed form for x; the rule for passing periapsis), `check_e2.py` (the eccentric matrix and Clohessy–Wiltshire against an exact linearization), `check_e7.mjs` (the number text); outputs in `author/raw/` |

## Running them

The environment is the one of [`../p3-precheck/README.md`](../p3-precheck/README.md) (the pinned Python with Orekit, the
`orekit-data` archive, Node with the repository's `node_modules`). Every script takes its paths from the environment:

    export P3_REPO=<the repository>  P3_DATA=<orekit-data.zip>  P3_OUT=<a scratch folder outside the repository>
    export PYTHONDONTWRITEBYTECODE=1      # the scripts import modules that live in the repository

Each folder's `README.md` gives its commands and `run_all.sh` or `run.sh` runs them in order (`e0`: about six minutes;
`e1`: about six; `e2`: about one; `e7`: a few). `author/`: `python check_e0.py`, `python check_e2.py`,
`P3_CAT=<a folder holding cases.json and mp_catalogue.json of the Lambert catalogue> python check_e1.py`,
`node check_e7.mjs`. Large and intermediate files go to `P3_OUT`; what is kept under each `raw/` is standard output.

The two issues of the standard (CCSDS 502.0-B-3 and 502.0-B-2) were fetched from ccsds.org to read and are not kept here;
`e7/raw/terms.txt` quotes the site's statement on reuse.
