#!/usr/bin/env bash
# W-L 4h, 4l and 4m: the cheap runs of this folder again, their output written to tables.txt beside this file
# (added on 2026-12-01 after the independent review; the report names what it did not re-run).
#
#   bash tables.sh <repository root> <scratch folder>      about 5 minutes on four shared cores
#
# One throwaway worktree (detached at HEAD, node_modules linked; WL_NODE_MODULES overrides where from), in which:
#   graph.mjs (4l, read-only), probe-vulcan (4m), probe-geo and probe-recheck on a clean src, then after
#   `apply.mjs sun`; probe-4h after `apply.mjs all`; and run-variants.sh "base all" on the eight files that
#   failed under the swap, at a 300 s test timeout (the values; their wall times are not comparable with the
#   report's, which were taken on another load). Remove the worktree afterwards.
set -euo pipefail
REPO=$(cd "$1" && pwd); S=$(mkdir -p "$2" && cd "$2" && pwd); HERE=$(cd "$(dirname "$0")" && pwd)
NM=${WL_NODE_MODULES:-$REPO/node_modules}
T="$S/orbit-tables"; OUT="$S/orbit-out"; mkdir -p "$OUT"
[ -d "$T" ] || { git -C "$REPO" worktree add --detach "$T" HEAD >/dev/null; ln -s "$NM" "$T/node_modules"; }
clean() { (cd "$T" && git checkout -q -- src && rm -f src/orbit/wl-base.ts); }
probe() {  # probe <file stem> <log name> [env]: copy, run one file verbosely, delete the copy; stdout lines kept
  cp "$HERE/$1.ts.txt" "$T/tests/wl-$1.test.ts"
  (cd "$T" && env ${3:-} npx vitest run "tests/wl-$1.test.ts" --silent=false --reporter=verbose > "$OUT/$2.log" 2>&1 || true)
  rm -f "$T/tests/wl-$1.test.ts"
}
strip() { sed 's/\x1b\[[0-9;]*m//g' "$1"; }
clean
(cd "$T" && git rev-parse HEAD > "$OUT/head.txt" && node "$HERE/graph.mjs" > "$OUT/graph.txt" 2>&1)
probe probe-vulcan vulcan
probe probe-geo geo-main
probe probe-recheck recheck-main "WL_RECHECK_OUT=$OUT/recheck-main.json"
node "$HERE/apply.mjs" "$T" sun > /dev/null
probe probe-geo geo-sun
probe probe-recheck recheck-sun "WL_RECHECK_OUT=$OUT/recheck-sun.json"
clean; node "$HERE/apply.mjs" "$T" all > /dev/null
probe probe-4h 4h
clean
bash "$HERE/run-variants.sh" "$T" "$OUT/variants" 300000 "base all" tests/d06-satellite-date.test.ts tests/design-lessons.test.ts \
  tests/satellite-diagrams.test.ts tests/eclipse.test.ts tests/recheck.test.ts tests/earth-orientation.test.ts tests/real-sky.test.ts \
  tests/astro-time.test.ts > "$OUT/variants.txt" 2>&1
{
  echo "W-L 4h, 4l, 4m: the output of tables.sh, run on $(date -u +%Y-%m-%d) at $(cat "$OUT/head.txt") (src as main's d61d9654)."
  echo; echo "== 4l graph.mjs ==";            cat "$OUT/graph.txt"
  echo; echo "== 4m probe-vulcan (clean src) =="; strip "$OUT/vulcan.log" | grep -vE '^ *(✓|RUN|Test Files|Tests|Start at|Duration|stdout \|)' | sed '/^$/d'
  for g in main sun; do echo; echo "== 4h probe-geo ($g) =="; strip "$OUT/geo-$g.log" | grep -E '^worst' ; done
  echo; echo "== 4h probe-recheck: the records whose numbers differ between main and the sun group =="
  python3 - "$OUT/recheck-main.json" "$OUT/recheck-sun.json" <<'EOF'
import json, sys
a, b = (json.load(open(p)) for p in sys.argv[1:3])
def flat(x, p=''):
    if isinstance(x, dict):
        for k, v in x.items(): yield from flat(v, f'{p}.{k}')
    elif isinstance(x, list):
        for i, v in enumerate(x): yield from flat(v, f'{p}[{i}]')
    else: yield p, x
fa, fb = dict(flat(a)), dict(flat(b))
for k in fa:
    if fa[k] != fb.get(k): print(f'{k}: main {fa[k]!r} -> sun {fb.get(k)!r}')
print(f'({sum(1 for k in fa if fa[k] != fb.get(k))} differing leaves of {len(fa)})')
EOF
  echo; echo "== 4h probe-4h (apply.mjs all) =="; strip "$OUT/4h.log" | grep -vE '^ *(✓|RUN|Test Files|Tests|Start at|Duration|stdout \|)' | sed '/^$/d'
  echo; echo "== 4h run-variants.sh base / all on the eight files (300 s timeout) =="; cat "$OUT/variants.txt"
  for v in base all; do echo "-- $v"; python3 - "$OUT/variants/$v.json" <<'EOF'
import json, sys
r = json.load(open(sys.argv[1]))
print(f"tests {r['numTotalTests']}: passed {r['numPassedTests']}, failed {r['numFailedTests']}")
for f in r['testResults']:
    for t in f['assertionResults']:
        if t['status'] != 'passed':
            msg = (t.get('failureMessages') or [''])[0].split('\n')[0][:300]
            print(f"  FAIL {f['name'].split('/tests/')[-1]} > {t['fullName']}: {msg}")
EOF
  done
} > "$HERE/tables.txt"
echo "written $HERE/tables.txt"
