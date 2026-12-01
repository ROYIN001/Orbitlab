#!/usr/bin/env bash
# W-L after the owner's answers of 2026-12-01 (4.ค the EGM2008 field to 20 x 20 everywhere in the flight, 5.ข the
# Earth-orientation table in the flight, 8.ข NRLMSISE-00 above 86 km in the flight): what each costs in time and size,
# and how far the flights move. Report: docs/development/reports/W-L-measure-air-field.md; tables.txt beside this file is
# this script's output (stage `tables`).
#
#   bash run_all.sh <repository root> <scratch folder> [trees bench flights decay time steps unit build time2 review tables ...]
#                                                         (default: all, in that order; about 40 minutes on four shared cores)
#
# Run at the plan branch's 8bbc7b93 (its src is main's d61d9654). One throwaway worktree per tree (detached at HEAD,
# node_modules linked to WL_NODE_MODULES or the repository's own), switched by apply_air.py (which hands the switches of
# W-L 4c to ../wl-flights/apply_seams.py). It never edits the repository's own tree and commits nothing; remove the trees
# afterwards (`git worktree remove --force <tree>`).
#
# Trees (switches; apply_air.py documents each):
#   base   today                              A      A (airDensity, ECSS moderate)     Ac   Ac (the cheaper route)
#   F      F (general 20 x 20)                Ff     Ff (the fast routine)              Fd2  Ff Fd2 (debris on degree 2)
#   S      S                                  SE     S E (table imported)               SEf  S Ef (table fetched)
#   ALL    G W V S (W-L 4c's all-together)    ALL3   G W V S A F E                      ALL3f G W V S A Ff E
#   ALL3c  G W V S Ac Ff E                    ALL3fEf G W V S A Ff Ef (build only)
#   Am     Am (NRLMSISE-00 imported alone)   ALL3m  G W V S Am Ff E                    ALL3mEf G W V S Am Ff Ef (build only)
#   bench  Ac Ff (the micro-benchmarks)       baseT  T TA    AT  A T TA    FT  F T TA    FfT  Ff T TA    ALL3fT  G W V S A Ff E T TA
# "Ad" is the tree A flown with WL_AIR_ACTIVITY=measured (air-setup.ts.txt): the day's indices from the bundled history.
#
# Probes (copied into tests/wlprobe/ of each tree, each with `import './air-setup';` put first):
#   air.test.ts.txt      the 27 fleet rows (../wl-flights/fleet.test.ts.txt's numbers) and what the debris did
#   decay.test.ts.txt    four low fleet rows stepped on in orbit to the in-flight re-entry event
#   bench.test.ts.txt    the cost of one evaluation; the fast field's and the faster turns' exact deviations
#   bands.test.ts.txt    with T and TA: force evaluations by context and height band, density calls, ms by phase
#   ../wl-flights/flights.test.ts.txt, apollo.test.ts.txt (with kepler-log.ts.txt): the placement and lesson flights, Apollo
# Tables: air_tables.py (each stage's table, documented in its first lines); chunks.py, closure.py, map_modules.py of
# ../wl-flights for the builds.
set -euo pipefail
REPO=$(cd "$1" && pwd); S=$(mkdir -p "$2" && cd "$2" && pwd); HERE=$(cd "$(dirname "$0")" && pwd); FL="$HERE/../wl-flights"
shift 2; STAGES=${*:-trees bench flights decay time steps unit build time2 review tables}
OUT="$S/out"; mkdir -p "$OUT"
NM=${WL_NODE_MODULES:-$REPO/node_modules}
TREES=(base: A:A Ac:Ac F:F Ff:Ff Fd2:'Ff Fd2' S:S SE:'S E' SEf:'S Ef' ALL:'G W V S' ALL3:'G W V S A F E' ALL3f:'G W V S A Ff E'
  ALL3c:'G W V S Ac Ff E' ALL3fEf:'G W V S A Ff Ef' bench:'Ac Ff' baseT:'T TA' AT:'A T TA' FT:'F T TA' FfT:'Ff T TA'
  ALL3fT:'G W V S A Ff E T TA' Am:Am ALL3m:'G W V S Am Ff E' ALL3mEf:'G W V S Am Ff Ef')
tree() {  # tree <name> <switch...>: made once, probes copied in
  local t=$1; shift
  if [ ! -d "$S/$t" ]; then
    git -C "$REPO" worktree add --detach "$S/$t" HEAD >/dev/null
    ln -s "$NM" "$S/$t/node_modules"
    if [ $# -gt 0 ]; then python3 "$HERE/apply_air.py" "$S/$t" "$@"; fi
  fi
  mkdir -p "$S/$t/tests/wlprobe"
  cp "$HERE/air-setup.ts.txt" "$S/$t/tests/wlprobe/air-setup.ts"
  cp "$FL/kepler-log.ts.txt" "$S/$t/tests/wlprobe/kepler-log.ts"
  for f in "$HERE/air" "$HERE/decay" "$HERE/bench" "$HERE/bands" "$FL/flights" "$FL/apollo"; do
    { echo "import './air-setup';"; cat "$f.test.ts.txt"; } > "$S/$t/tests/wlprobe/$(basename "$f").test.ts"
  done
}
probe() {  # probe <tree> <output name> <probe> [env...]
  local t=$1 o=$2 p=$3; shift 3
  (cd "$S/$t" && env "$@" WL_OUT="$OUT/$o.json" npx vitest run "tests/wlprobe/$p.test.ts" --maxWorkers=1 > "$OUT/$o.log" 2>&1) \
    || { echo "probe $t $p failed: $OUT/$o.log"; return 1; }
}
build() {  # build <tree> [map]: the build, the budget, the bytes, the six flight workers' closures; with `map` a build with source maps
  local t=$1
  (cd "$S/$t" && npx vite build > "$OUT/build-$t.log" 2>&1 && { node scripts/bundle-budget.mjs "$OUT/build-$t.log" > "$OUT/budget-$t.txt" 2>&1 || true; }
   find dist -type f \( -name '*.js' -o -name '*.css' \) -printf '%s %P\n' | sort -k2 > "$OUT/bytes-$t.txt"
   for w in flight.worker tune.worker monte-carlo.worker ratings.worker readiness.worker recheck.worker lifetime.worker reentry.worker; do
     python3 "$FL/closure.py" dist/assets "$w"; done > "$OUT/closure-$t.txt"
   if [ "${2:-}" = map ]; then npx vite build --sourcemap --outDir dist-map --emptyOutDir > "$OUT/build-map-$t.log" 2>&1
     python3 "$FL/map_modules.py" dist-map/assets 'src/(astro/|physics/(wl-air|simulation|orbital|gravity|atmosphere|sim/forces)\.ts|data/wl-earth)' > "$OUT/map-$t.txt"; fi)
}
for stage in $STAGES; do case $stage in
trees)
  for e in "${TREES[@]}"; do n=${e%%:*}; sw=${e#*:}; tree "$n" $sw; done ;;
bench)
  # four runs, the first a warm-up of the machine (as W-L 4d); the table uses runs 2 to 4
  for k in 1 2 3 4; do probe bench "bench-$k" bench; done ;;
flights)
  # what moves (one run each; the fleet's moves are read from the time stage's first round, which flies the same code)
  probe A Ad-fleet air WL_AIR_ACTIVITY=measured
  probe S S-fleet air; probe SE SE-fleet air; probe SEf SEf-fleet air WL_EOP=1
  for t in base A Ac Ff ALL ALL3f; do probe "$t" "$t-flights" flights; probe "$t" "$t-apollo" apollo; done
  probe A Ad-flights flights WL_AIR_ACTIVITY=measured; probe A Ad-apollo apollo WL_AIR_ACTIVITY=measured ;;
decay)
  probe base base-decay decay
  for lv in moderate low high measured; do probe A "A-$lv-decay" decay WL_AIR_ACTIVITY=$lv; done
  probe Ff Ff-decay decay; probe ALL3f ALL3f-decay decay ;;
time)
  # the 27 fleet rows, three rounds through every tree in turn (the probe's wall time per row: flying and sampling)
  for k in 1 2 3; do for t in base A Ac F Ff Fd2 ALL ALL3 ALL3f ALL3c; do probe "$t" "time-$t-$k" air; done; done ;;
steps)
  for k in 1 2 3; do for t in baseT AT FT FfT; do probe "$t" "bands-$t-$k" bands; done; done
  probe ALL3fT bands-ALL3fT-1 bands ;;
unit)
  # the propagator guard (the flight must not import src/astro/propagate) and NRLMSISE-00's own tests, on A and ALL3f
  for t in A ALL3f; do (cd "$S/$t" && npx vitest run tests/propagator.test.ts tests/msis.test.ts --maxWorkers=2 > "$OUT/unit-$t.log" 2>&1 || true); done ;;
build)
  for t in base A Ac F Ff S SE SEf ALL ALL3 ALL3c ALL3fEf; do build "$t"; done
  build ALL3f map; build A map; build SE map ;;
time2)
  # added after the first runs: the leanest import of NRLMSISE-00 (Am), its numbers against Ac's, three rounds beside
  # today's, Ac's and the all-together trees'; its builds (with source maps for Am)
  for k in 1 2 3; do for t in base Ac Am ALL3c ALL3m; do probe "$t" "time2-$t-$k" air; done; done
  build Am map; build ALL3m; build ALL3mEf ;;
review)
  # revision after the independent review (2026-12-01): whether airDensity's one kept frame matrix is lost in flight
  # (ATC: A with the instruments T, TA and TC), the force evaluations per row of the seams tree and of ALL3c (so the
  # time per evaluation separates from the flights' length), and the propagator guard on every air tree
  tree ATC A T TA TC; tree ALLT G W V S T TA; tree ALL3cT G W V S Ac Ff E T TA
  probe ATC bands-ATC-1 bands; probe ALLT bands-ALLT-1 bands; probe ALL3cT bands-ALL3cT-1 bands
  tree Ac Ac; tree Am Am; tree ALL3 G W V S A F E; tree ALL3c G W V S Ac Ff E; tree ALL3m G W V S Am Ff E
  for t in Ac Am ALL3 ALL3c ALL3m; do (cd "$S/$t" && npx vitest run tests/propagator.test.ts tests/msis.test.ts --maxWorkers=2 > "$OUT/unit-$t.log" 2>&1 || true); done ;;
tables)
  python3 "$HERE/air_tables.py" "$OUT" "$REPO" > "$HERE/tables.txt" ;;
esac; done
echo "done: $OUT"
