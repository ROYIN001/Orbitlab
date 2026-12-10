#!/bin/sh
# Runs every script of this folder in order and keeps each standard output under raw/.
# Needs: P3_REPO (the repository), P3_OUT (a scratch folder outside it), P3_DATA (the orekit-data archive),
#        P3_PY (the pinned Python). Java's two "Picked up ..." lines go to standard error and are dropped.
set -e
cd "$(dirname "$0")"
export PYTHONDONTWRITEBYTECODE=1
OKPATH="$P3_REPO/tests/fixtures/astro/evidence/p3-precheck"
mkdir -p raw "$P3_OUT"
"$P3_PY" cal_check.py > raw/cal_check.txt
"$P3_PY" cal_roundtrip.py > raw/cal_roundtrip.txt
"$P3_PY" cal_wrong.py > raw/cal_wrong.txt
"$P3_PY" cal_js_cases.py > raw/cal_js_cases.txt
node cal_js.mjs > raw/cal_js.txt
node build.mjs > raw/build.txt
"$P3_PY" rt_cases.py > raw/rt_cases.txt
node rt.mjs > raw/rt.txt
"$P3_PY" rt_exact.py > raw/rt_exact.txt
PYTHONPATH="$OKPATH" "$P3_PY" orekit_views.py 2>/dev/null > raw/orekit_views.txt
node orekit_cmp.mjs > raw/orekit_cmp.txt
node teme_fixture.mjs > raw/teme_fixture.txt
PYTHONPATH="$OKPATH" "$P3_PY" rsw.py 2>/dev/null > raw/rsw_ref.txt
node rsw.mjs > raw/rsw.txt
node timeviews.mjs > raw/timeviews.txt
echo done
