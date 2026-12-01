#!/usr/bin/env bash
# W-L measurement 4h: run a list of test files under each group of apply.mjs alone and all together, in a scratch
# tree that is a clean detached worktree of main (it is reset with `git checkout -- src` between variants).
#   bash run-variants.sh <scratch-tree> <out-dir> <timeout-ms> <variants, e.g. "eo gmst sun power all"> <test files...>
# Writes <out-dir>/<variant>.json (vitest's JSON reporter) and <out-dir>/<variant>.log. Two workers.
set -euo pipefail
tree=$1; out=$2; tmo=$3; variants=$4; shift 4
here=$(cd "$(dirname "$0")" && pwd)
mkdir -p "$out"
cd "$tree"
for v in $variants; do
  git checkout -q -- src && rm -f src/orbit/wl-base.ts
  if [ "$v" != base ]; then node "$here/apply.mjs" . "$v" > /dev/null; fi
  npx tsc --noEmit
  start=$(date +%s)
  npx vitest run --maxWorkers=2 --testTimeout="$tmo" --reporter=json --outputFile="$out/$v.json" "$@" > "$out/$v.log" 2>&1 || true
  echo "$v: $(( $(date +%s) - start )) s"
done
git checkout -q -- src && rm -f src/orbit/wl-base.ts
