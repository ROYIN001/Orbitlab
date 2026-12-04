#!/usr/bin/env bash
# W-L 4d and 4g, the revision of 2026-12-01 after the independent review (report:
# docs/development/reports/W-L-measure-flights.md). Its output is revision.txt beside this file.
#
#   bash revision.sh <repository root> <scratch folder> [flights|time|orbit|tables ...]   (default: all four)
#
#   flights  the 27 fleet rows, the placement and lesson flights and Apollo on today's tree and on K-OMEGA
#            (the rate of the base's gmst1982) and K-J2 (EGM2008's C20 rescaled to R_EARTH); and the 27 fleet
#            rows on Gj (G judged on the physical apsides in point mass, the first version's dropped attempt,
#            reconstructed): about 3 minutes
#   time     where the time of a fleet flight goes: the 27 rows on today's tree, Ga and Gac uninstrumented
#            (fleet.test.ts.txt's wallMs), three alternating rounds, then the same three trees with the
#            instrument T (steps.test.ts.txt), three alternating rounds: about 5 minutes on an idle machine
#   orbit    the change map's orbit rule (79 unit files, the list select-checks prints for src/orbit/kepler.ts)
#            on today's tree, K-GM, K-J2, K-OMEGA, and the three together: five runs of about 4.5 minutes,
#            --maxWorkers=2, one after the other
#   tables   revision.txt from the outputs (summary.py, compare.py, steps_table.py, the unit logs)
#
# One throwaway worktree per tree (detached at HEAD, node_modules linked), switched by apply_seams.py.
# It never edits the repository's own tree and commits nothing; remove the worktrees afterwards
# (`git worktree remove --force <tree>`).
set -euo pipefail
REPO=$(cd "$1" && pwd); S=$(mkdir -p "$2" && cd "$2" && pwd); HERE=$(cd "$(dirname "$0")" && pwd)
shift 2; STAGES=${*:-flights time orbit tables}
OUT="$S/out"; mkdir -p "$OUT"
NM=${WL_NODE_MODULES:-$REPO/node_modules}   # a worktree without its own node_modules: point this at the main checkout's
tree() {  # tree <name> <switch...>: made once
  local t=$1; shift
  [ -d "$S/$t" ] && return 0
  git -C "$REPO" worktree add --detach "$S/$t" HEAD >/dev/null
  ln -s "$NM" "$S/$t/node_modules"
  if [ $# -gt 0 ]; then python3 "$HERE/apply_seams.py" "$S/$t" "$@"; fi
}
probes() {  # probes <tree>: the probes copied in (not into the trees of the unit runs)
  mkdir -p "$S/$1/tests/wlprobe"
  for f in fleet flights apollo steps; do cp "$HERE/$f.test.ts.txt" "$S/$1/tests/wlprobe/$f.test.ts"; done
  cp "$HERE/kepler-log.ts.txt" "$S/$1/tests/wlprobe/kepler-log.ts"
}
probe() {  # probe <tree> <output name> <probe>
  (cd "$S/$1" && WL_OUT="$OUT/$2.json" npx vitest run "tests/wlprobe/$3.test.ts" --maxWorkers=1 >/dev/null)
}
for stage in $STAGES; do case $stage in
flights)
  for t in base:'' KOM:K-OMEGA KJ2:K-J2; do n=${t%%:*}; sw=${t#*:}; tree "$n" $sw; probes "$n"
    for p in fleet flights apollo; do probe "$n" "$n-$p" "$p"; done; done
  tree Gj Gj; probes Gj; probe Gj Gj-fleet fleet ;;
time)
  tree base; tree Ga Ga; tree Gac Gac; tree T T; tree GaT Ga T; tree GacT Gac T
  for t in base Ga Gac T GaT GacT; do probes "$t"; done
  for k in 1 2 3; do for t in base Ga Gac; do probe "$t" "time-$t-$k" fleet; done; done
  for k in 1 2 3; do for t in T GaT GacT; do probe "$t" "steps-$t-$k" steps; done; done ;;
orbit)
  LIST=$(cd "$REPO" && node scripts/verification/select-checks.mjs --files src/orbit/kepler.ts | sed -n 's/^  npx vitest run //p')
  for t in ubase:'' uKGM:K-GM uKJ2:K-J2 uKOM:K-OMEGA uKCONST:'K-GM K-J2 K-OMEGA'; do n=${t%%:*}; sw=${t#*:}; tree "$n" $sw
    start=$(date +%s)
    (cd "$S/$n" && npx vitest run $LIST --maxWorkers=2 > "$OUT/$n-orbit-unit.log" 2>&1 || true)
    echo "$n $(( $(date +%s) - start )) s" >> "$OUT/orbit-unit.times"; done ;;
tables)
  {
    echo "W-L 4d and 4g, revision of 2026-12-01: the outputs of revision.sh (stages flights, time, orbit), as tables."
    echo; echo "== today's tree flown again: its 27 hashes against the recorded ones =="
    python3 -c "import json,sys; r=json.load(open('$OUT/base-fleet.json')); print(sum(x['same'] for x in r), 'of', len(r), 'equal to tests/d01-fleet-fingerprint.test.ts')"
    echo; echo "== 4g, K-OMEGA (the rate of the base's gmst1982) and K-J2 (C20 rescaled to R_EARTH), in metres =="
    WL_UNIT=1 python3 "$HERE/summary.py" "$OUT" KOM KJ2
    for v in KOM KJ2; do echo; echo "== 4g fleet, $v against today =="; python3 "$HERE/compare.py" "$OUT/base-fleet.json" "$OUT/$v-fleet.json" md; done
    echo; echo "== 4c Gj (G, judged and corrected on the physical apsides in point mass) =="
    python3 "$HERE/summary.py" "$OUT" Gj
    python3 -c "import json; r=json.load(open('$OUT/Gj-fleet.json')); print('accepted by today\'s gate:', [x['key'] for x in r if not x['fails']])"
    echo; echo "== 4c fleet, Gj against today =="; python3 "$HERE/compare.py" "$OUT/base-fleet.json" "$OUT/Gj-fleet.json" md
    echo; echo "== 4d whole flights, the 27 fleet rows uninstrumented (fleet.test.ts.txt wallMs), s =="
    python3 "$HERE/steps_table.py" times "$OUT"
    echo; echo "== 4d where the time goes (steps.test.ts.txt on T, GaT, GacT; medians of three rounds) =="
    python3 "$HERE/steps_table.py" steps "$OUT"
    echo; echo "== 4g the Orbit unit tests (orbit rule, 79 files), one constant at a time and together =="
    cat "$OUT/orbit-unit.times"
    for n in ubase uKGM uKJ2 uKOM uKCONST; do echo; echo "-- $n"; sed 's/\x1b\[[0-9;]*m//g' "$OUT/$n-orbit-unit.log" | grep -E '^ +(Test Files|Tests) '
      grep -E '^ FAIL ' "$OUT/$n-orbit-unit.log" | sed 's/\x1b\[[0-9;]*m//g' | sort -u || true; done
    echo; echo "== the assertion messages of the failed tests, per tree =="
    for n in uKGM uKJ2 uKOM uKCONST; do echo "-- $n"; sed 's/\x1b\[[0-9;]*m//g' "$OUT/$n-orbit-unit.log" | awk '/^ FAIL /{t=$0; next} /^(AssertionError|Error|TypeError)/ && t!="" {print t; print "    " substr($0, 1, 300); t=""}'; done
  } > "$HERE/revision.txt" ;;
esac; done
echo "done: $OUT"
