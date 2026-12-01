#!/bin/sh
# The W-L reference measurements 4a, 4b, 4f, 4j, 4k (docs/development/plan/S20-WL.md section 4;
# docs/development/reports/W-L-measure-refs.md), from this folder. Evidence only: no test reads any of it.
#   sh run_all.sh <out-folder> <python> <folder holding de421.bsp> <parked-tree>
# <out-folder>: anywhere outside the repository; the bundles and JSON files go there and are not committed.
# <python>: pyerfa 2.0.1.5, Skyfield 1.55, mpmath 1.4.1, numpy, SciPy 1.18.1 (DOP853).
# <parked-tree>: a throwaway folder holding, at their repository paths, src/physics/nozzle.ts, src/data/nozzles.ts,
#   src/physics/constants.ts, src/types.ts and src/physics/rigid/vehicle-data.ts written by
#   git show 5d942b45:<path> > <parked-tree>/<path>   (the parked branch claude/charming-archimedes-01p1h5-wip-rebaseline-snapshot)
# Times on 2026-12-01: build and record about 15 s; refs_4a, geodesy_4f, density_4k, nozzle_4j a few seconds each;
# reintegrate_4b about five minutes on one core. tables.txt is the output of the run of 2026-12-01.
set -e
OUT=$1; PY=$2; EPH=$3; PARKED=$4
node build.mjs "$OUT" "$PARKED"
node record.mjs "$OUT"
$PY -I refs_4a.py "$OUT" "$EPH"
$PY -I geodesy_4f.py "$OUT"
$PY -I density_4k.py "$OUT"
$PY -I nozzle_4j.py "$OUT"
$PY -I reintegrate_4b.py "$OUT"
