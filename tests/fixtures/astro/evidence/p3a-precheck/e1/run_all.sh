#!/bin/sh
# Runs the whole E-1 pre-check from nothing.  Needs P3_REPO (the repository), P3_OUT (a scratch folder outside it),
# P3_PY (the pinned python; default python3) and node on the path.  About 6 minutes on 4 cores.
set -e
HERE=$(cd "$(dirname "$0")" && pwd)
PY=${P3_PY:-python3}
export PYTHONDONTWRITEBYTECODE=1
L="$P3_REPO/tests/fixtures/astro/evidence/p3-precheck/lambert"
mkdir -p "$P3_OUT" "$HERE/raw"
(cd "$P3_OUT" && $PY -B "$L/make_cases.py" > "$HERE/raw/make_cases.txt" && $PY -B "$L/run_mp.py" > "$HERE/raw/run_mp.txt")
node "$HERE/build_base.mjs" > "$HERE/raw/build_base.txt"
cd "$HERE"
for s in extra_cases sample_cases mp_ref mp_nmax evalslots claim1 claim2 claim34 claim5 claim67 misc variants; do
  $PY -B $s.py > raw/$s.txt
done
