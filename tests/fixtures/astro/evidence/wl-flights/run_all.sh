#!/usr/bin/env bash
# W-L measurements 4c, 4d, 4e, 4g and 4i of the draft plan (docs/development/plan/S20-WL.md §4), as run on
# 2026-12-01 at the plan branch's b560f42f (its src is main's d61d9654). Report:
# docs/development/reports/W-L-measure-flights.md; the numbers it quotes are in tables.txt beside this file.
#
#   bash run_all.sh <repository root> <scratch folder>      about 15 minutes on four shared cores
#
# It makes one throwaway worktree per tree (detached at HEAD, node_modules linked), applies the scratch switches
# with apply_seams.py, copies the probes in (the *.ts.txt files, without the .txt), runs them, and writes
# <scratch>/out/*.json; the commands at the end turn those into tables.txt. It never edits the
# repository's own tree and commits nothing. Remove the worktrees afterwards (`git worktree remove`).
#
# Files:
#   apply_seams.py        the scratch switches G (and its parts Ga, Gb), W, V, S; the constants K-*; the instruments I, H6
#   fleet.test.ts.txt     the 27 point-mass fleet rows of tests/d01-fleet-fingerprint.test.ts, flown by flyCase, with numbers
#   flights.test.ts.txt   the three placement-test flights (src/lessons/assessment/flights.json) and the point-mass worked
#                         solutions of the lesson packs (tests/lesson-packs.test.ts B1 to R2)
#   apollo.test.ts.txt    Apollo 11 point mass, pad to entry interface, as tests/eo-phy-6/apollo11.test.ts flies it
#   bench.test.ts.txt     the per-evaluation micro-benchmarks of 4d
#   kepler-log.ts.txt     the per-flight summary of the instrument I (4i)
#   selfcheck.test.ts.txt the instrument I sees a hyperbolic call of propagateKepler and not an elliptic one (run on the tree I)
#   gmst.test.ts.txt      today's gmst and gmst0 + OMEGA_EARTH t against the base's gmst1982 (run on today's tree)
#   compare.py, compare_flights.py, summary.py, compare_parked.py, kepler_summary.py, bench_table.py, time_table.py,
#   chunks.py, map_modules.py, closure.py   the tables, each documented in its first lines
#
# Revised on 2026-12-01 after the independent review. The constants trees of the first version are rebuilt here
# with the switches K-J2-EGM and K-ERA (the values it used; apply_seams.py's K-J2 and K-OMEGA now carry the
# revised values), so this script still reproduces tables.txt. The probes gmst and selfcheck, the ten-file
# one-constant runs and the dropped judging attempt, which the first version ran by hand and did not list, are
# now in it. The revision's own runs (K-OMEGA on gmst1982's rate, K-J2 rescaled, the 79-file one-constant runs,
# the judging attempt reconstructed as Gj, where the flight time goes) are revision.sh, output revision.txt.
set -euo pipefail
REPO=$(cd "$1" && pwd); S=$(mkdir -p "$2" && cd "$2" && pwd); HERE=$(cd "$(dirname "$0")" && pwd)
mkdir -p "$S/out"; OUT="$S/out"
tree() {  # tree <name> <switch...>
  local t=$1; shift
  git -C "$REPO" worktree add --detach "$S/$t" HEAD >/dev/null
  ln -s "$REPO/node_modules" "$S/$t/node_modules"
  [ $# -gt 0 ] && python3 "$HERE/apply_seams.py" "$S/$t" "$@"
  mkdir -p "$S/$t/tests/wlprobe"
  for f in fleet flights apollo bench gmst selfcheck; do cp "$HERE/$f.test.ts.txt" "$S/$t/tests/wlprobe/$f.test.ts"; done
  cp "$HERE/kepler-log.ts.txt" "$S/$t/tests/wlprobe/kepler-log.ts"
}
probe() {  # probe <tree> <name> <probe>
  (cd "$S/$1" && WL_OUT="$OUT/$2-$3.json" npx vitest run "tests/wlprobe/$3.test.ts" --maxWorkers=1 >/dev/null)
}
tree base; tree Ga Ga; tree Gb Gb; tree G G; tree W W; tree V V; tree S S; tree ALL G W V S
tree KGM K-GM; tree KJ2 K-J2-EGM; tree KOM K-ERA; tree KISS420 K-ISS420; tree KISS418 K-ISS418; tree KTDB K-TDB
tree KCONST K-GM K-J2-EGM K-ERA; tree I I; tree IALL G W V S I; tree Gd Gj
# 4c, 4g, 4i: the flights
for t in base Ga Gb G W V S ALL KGM KJ2 KOM KISS420 KISS418 KTDB I IALL; do
  for p in fleet flights apollo; do probe $t $t $p; done
done
# 4c: the dropped judging attempt (G judged on the physical apsides in point mass; "5 of 21"). The first version's
# tree was not kept; Gj (apply_seams.py) reconstructs it and gives the same 27 hashes as its Gd-fleet.json
probe Gd Gd fleet
# 4c (§2 item 6) and 4i: the sidereal angle against gmst1982 on today's tree; the instrument's self-check on I
(cd "$S/base" && npx vitest run tests/wlprobe/gmst.test.ts --reporter=verbose --silent=false > "$OUT/gmst.log" 2>&1)
(cd "$S/I" && npx vitest run tests/wlprobe/selfcheck.test.ts --reporter=verbose --silent=false > "$OUT/selfcheck.log" 2>&1)
# 4c: the pinned tests themselves on each switch
for t in base G W V S ALL; do
  (cd "$S/$t" && npx vitest run tests/lesson-packs.test.ts tests/assessment-flights.test.ts \
     -t "each point-mass pack lesson|placement test" --maxWorkers=2 > "$OUT/$t-pinned.log" 2>&1 || true)
done
# 4c: the six-DOF hash file, once, alone, on the all-together tree (S20 §7 item 7: at most once)
python3 "$HERE/apply_seams.py" "$S/ALL" H6
(cd "$S/ALL" && WL_SIXDOF_OUT="$OUT/sixdof-ALL.jsonl" npx vitest run --config vitest.heavy.config.ts \
   tests/heavy/sixdof-fingerprint.test.ts --maxWorkers=2 > "$OUT/sixdof-ALL.log" 2>&1 || true)
# 4g: the Orbit unit tests (the change map's orbit rule) once on the constants tree
LIST=$(cd "$REPO" && node scripts/verification/select-checks.mjs --files src/orbit/kepler.ts | sed -n 's/^  npx vitest run //p')
(cd "$S/KCONST" && npx vitest run $LIST --maxWorkers=2 > "$OUT/KCONST-orbit-unit.log" 2>&1 || true)
# 4g: the ten files that failed there, one constant at a time (run by hand in the first version, these files only;
# superseded by revision.sh, which runs all 79 files on each constant with the revised values)
TEN="tests/d06-disposal.test.ts tests/d07-coverage.test.ts tests/d07-trades.test.ts tests/eclipse.test.ts tests/eo-phy-6/apollo11.test.ts
  tests/eo-phy-6/propagator.test.ts tests/kepler-elliptic-pin.test.ts tests/lesson-packs.test.ts tests/orbit-playground.test.ts tests/recheck.test.ts"
for t in KGM KJ2 KOM; do (cd "$S/$t" && npx vitest run $TEN --maxWorkers=2 > "$OUT/$t-orbit10.log" 2>&1 || true); done
# 4d: micro-benchmarks (four runs, the first a warm-up of the machine) and whole flights, alternating trees
# the parked branch's nozzle law, copied in untracked for its benchmark rows only (nothing in src imports it)
P=origin/claude/charming-archimedes-01p1h5-wip-rebaseline-snapshot   # 5d942b45; `git fetch origin` it first
git -C "$REPO" show "$P:src/physics/nozzle.ts" > "$S/base/src/physics/nozzle.ts"
git -C "$REPO" show "$P:src/data/nozzles.ts" > "$S/base/src/data/nozzles.ts"
for k in 1 2 3 4; do (cd "$S/base" && WL_OUT="$OUT/bench-$k.json" npx vitest run tests/wlprobe/bench.test.ts --maxWorkers=1 >/dev/null); done
rm -f "$S/base/src/physics/nozzle.ts" "$S/base/src/data/nozzles.ts"
for k in 1 2 3; do for t in base ALL; do for p in fleet flights apollo; do
  (cd "$S/$t" && WL_OUT="$OUT/time-$t-$p-$k.json" npx vitest run "tests/wlprobe/$p.test.ts" --maxWorkers=1 >/dev/null); done; done; done
for k in 1 2 3; do for t in base Ga Gb G W V S ALL; do (cd "$S/$t" && WL_OUT="$OUT/t3-$t-$k.json" npx vitest run tests/wlprobe/fleet.test.ts --maxWorkers=1 >/dev/null); done; done
# 4e: builds, the budget, and builds with source maps
for t in base ALL; do
  (cd "$S/$t" && npx vite build > "$OUT/build-$t.log" 2>&1 && (node scripts/bundle-budget.mjs "$OUT/build-$t.log" > "$OUT/budget-$t.txt" 2>&1 || true)
   find dist -type f \( -name '*.js' -o -name '*.css' \) -printf '%s %P\n' | sort -k2 > "$OUT/bytes-$t.txt"
   npx vite build --sourcemap --outDir dist-map --emptyOutDir > "$OUT/build-map-$t.log" 2>&1)
done
echo "done: $OUT; tables: see the end of this file"
# tables.txt was written from $OUT with:
#   python3 compare.py base-fleet.json <G|Ga|Gb|W|V|S|ALL>-fleet.json md
#   python3 compare_flights.py base-flights.json <variant>-flights.json
#   python3 summary.py . Ga Gb G W V S ALL;  WL_UNIT=1 python3 summary.py . KGM KJ2 KOM KISS420 KISS418 KTDB
#   python3 compare_parked.py . <the parked fleet-*.tsv, fetched from origin/claude/charming-archimedes-01p1h5>
#   python3 kepler_summary.py . I;  python3 kepler_summary.py . IALL
#   python3 bench_table.py bench-2.json bench-3.json bench-4.json;  python3 time_table.py
#   python3 chunks.py bytes-base.txt bytes-ALL.txt;  python3 map_modules.py <tree>/dist-map/assets;  python3 closure.py <tree>/dist/assets flight.worker
#   the WLGMST lines of gmst.log; the test summary of selfcheck.log; the summaries and FAIL lines of the *-orbit10.logs
