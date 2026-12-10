#!/bin/sh
# Runs the whole pre-check from this folder.  Needs: P3_REPO (the repository, read only), P3_OUT (scratch folder outside
# the repository), PY (the pinned Python).  Nothing is written into the repository (no bytecode either).
set -e
export PYTHONDONTWRITEBYTECODE=1
cd "$(dirname "$0")"
mkdir -p raw "$P3_OUT"
"$PY" c1_cw.py > raw/c1_cw.txt
"$PY" refcheck.py > raw/refcheck.txt
"$PY" c2_ya.py > raw/c2_ya.txt
"$PY" c8_printed.py > raw/c8_printed.txt
node build.mjs > raw/build.txt 2>&1
"$PY" c3_cases.py > raw/c3_cases.txt
node c3_node.mjs > raw/c3_node.txt
"$PY" c3_ref.py > raw/c3_ref.txt
"$PY" c3_measure.py > raw/c3_measure.txt
"$PY" c3_variants.py > raw/c3_variants.txt
"$PY" c4_cases.py > raw/c4_cases.txt
node c4_node.mjs > raw/c4_node.txt
"$PY" c4_measure.py > raw/c4_measure.txt
"$PY" c5_cases.py > raw/c5_cases.txt
node c5_node.mjs > raw/c5_node.txt
"$PY" c5_ref.py > raw/c5_ref.txt
"$PY" c5_table.py > raw/c5_table.txt
"$PY" c5_compact.py > raw/c5_compact.txt
node c6_node.mjs > raw/c6_node.txt
"$PY" c6_circ.py > raw/c6_circ.txt
"$PY" c7_misc.py > raw/c7_misc.txt
node c7_node.mjs > raw/c7_node.txt
# the plan's own fixture cases (Task 3 of S20-phase3-3A.md, Step 1) and the measuring device run on them
"$PY" fixture_cases.py > raw/fixture_cases.txt
node fixture_measure.mjs > raw/fixture_measure.txt
