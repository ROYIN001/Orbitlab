# W-L pre-check B: files

Scripts and raw output of [`docs/development/reports/W-L-precheck-B.md`](../../../../../../docs/development/reports/W-L-precheck-B.md). `<S>` is
a scratch folder outside the repository, with this folder's files in `<S>/out`; `<WL>` is a checkout of the repository
(read only: PF-13's field script and the EGM2008 file). Every command runs from `<S>/out`.
Python is run without `-I`, because pyerfa, SciPy and mpmath are installed in the user site; the inputs are
repository files and this folder's own JSON. Importing PF-13's script makes Python write
`<WL>/tests/fixtures/astro/evidence/__pycache__/`; it was deleted after the runs (never commit it) (run with `PYTHONDONTWRITEBYTECODE=1` to avoid it).

Setup (removed at the end): `git -C /home/user/Orbitlab worktree add --detach <S>/tree c27b3754` and
`ln -s /home/user/Orbitlab/node_modules <S>/tree/node_modules`. The bundles go to `<S>/build`, outside the repository.
The ledger's nozzle files: for `d` in `parked`, `parked-faa`, `git show 5d942b45:<path> > <S>/<d>/<path>` for
`src/physics/nozzle.ts`, `src/data/nozzles.ts` and `src/physics/constants.ts`; then
`patch -d <S>/parked-faa -p1 < parked-faa.diff`.

| File | Bound | What it is | Command that made it |
|---|---|---|---|
| `probe_B.ts.txt` | 2, 3, 4 | App-side probe: records `ariane64/gto/50`'s coast start (point mass, `flyCase`); a TypeScript stand-in of `propagateCoast`, `physicalApsides` and `nextApsis` (today's algorithms with `fieldAcceleration(EGM2008_20)` turned by `gmst1982`, zero orientation); the six-DOF stack on its pad at T−10 s at the 20 sites | (source) |
| `build_probe.mjs` | 2, 3, 4 | Fills `@TREE@` and bundles the probe with the tree's rolldown | `node build_probe.mjs <S>/tree <S>/build` |
| `probe_B.json`, `probe_B.stdout.txt` | 2, 3, 4 | The probe's output (a re-run gave the same file but for the timing fields) | `node <S>/build/probe_B.mjs <S>/out > probe_B.stdout.txt` |
| `coast_ref.py` | 2, 3 | DOP853 on PF-13's field (EGM2008 20×20 turned by ERFA `gmst82`) at three tolerances; the Python RK4 stand-in at 20, 10, 5, 2.5, 1.25 s; the reference apsides over one osculating period (events, dense output, fresh integrations); the stand-in's search | `python3 coast_ref.py <S>/out/probe_B.json <WL> > coast_ref.txt 2> coast_ref.stderr.txt` |
| `coast_ref.txt`, `coast_ref.json`, `coast_ref.stderr.txt` | 2, 3 | Its output (stderr holds the run time, 64 s) | (above) |
| `coast_checks.py` | 2, 3 | An independent reference (RK4 at 1.25 s and 0.625 s, Richardson-extrapolated) to size DOP853's own error; the ratios against it; five deliberate defects in the stand-in | `python3 coast_checks.py <S>/out/probe_B.json <WL> > coast_checks.txt 2> coast_checks.stderr.txt` (reads `coast_ref.json`) |
| `coast_checks.txt`, `coast_checks.json`, `coast_checks.stderr.txt` | 2, 3 | Its output (53 s) | (above) |
| `engines_B.ts.txt` | 1 | App-side probe: every engine spec of the vehicles and the parts catalogue at `c27b3754`, through the ledger's law (`5d942b45`) and through the stand-in (`parked-faa`) | (source) |
| `build_engines.mjs` | 1 | Fills the three folders and bundles the engines probe | `node build_engines.mjs <S>/tree <S>/parked <S>/parked-faa <S>/build` |
| `parked-faa.diff` | 1 | The stand-in's two changes to the ledger's files: a ground-lit engine whose record gives an exit diameter takes its exit area from it (the plan's `engineExitArea`), and Raptor 2's record gains the FAA 2022 radius, 25.718 in | `cd <S> && diff -ru parked parked-faa > out/parked-faa.diff` |
| `engines_B.json`, `engines_B.stdout.txt` | 1 | Its output | `node <S>/build/engines_B.mjs <S>/out > engines_B.stdout.txt` |
| `nozzle_B.py` | 1 | refs 4j's reference law (functions copied from `nozzle_4j.py`, mpmath 30 digits): Raptor 2 with the FAA area, its sensitivity to the rounded inputs; every engine against the ledger's code and the stand-in | `python3 nozzle_B.py <S>/out/engines_B.json > nozzle_B.txt` |
| `nozzle_B.txt` | 1 | Its output (5 s) | (above) |
| `contact_geometry.py` | 4 | ERFA `gd2gc` pads, mpmath heights (40 digits), the contact rule of `rigidContactMetrics` for a stack levelled on the ellipsoid normal and on the radial; the error terms | `python3 contact_geometry.py <S>/out/probe_B.json > contact_geometry.txt` |
| `contact_geometry.txt` | 4 | Its output (4 s) | (above) |
| the report | all | `docs/development/reports/W-L-precheck-B.md` | (written by hand from the outputs above) |
