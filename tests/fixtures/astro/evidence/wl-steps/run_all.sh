#!/usr/bin/env bash
# S20 step-order measurement: how every output in this folder was made (2026-12-04, main at c27b3754).
# Run from this folder. It makes a throwaway detached worktree, applies the scratch switches, runs the probes, and
# leaves the worktree for the caller to remove (git -C <repo> worktree remove --force <tree>).
set -euo pipefail
REPO=${REPO:-/home/user/Orbitlab}
OUT=$(cd "$(dirname "$0")" && pwd)
TREE=${TREE:-$OUT/../steps}

git -C "$REPO" worktree add --detach "$TREE" c27b3754
ln -s "$REPO/node_modules" "$TREE/node_modules"
python3 "$OUT/apply_probe.py" "$TREE"          # every switch defaults off: today's flights bit for bit
cp "$OUT/probe-lib.ts.txt" "$TREE/tests/zz-probe-lib.ts"
for f in conv events errtime fleet liftoff; do cp "$OUT/$f.test.ts.txt" "$TREE/tests/zz-$f.test.ts"; done
cd "$TREE"

# 0. the switches off fly today's flights: the 27 D01 hashes and the convergence test pass on the instrumented tree
npx vitest run tests/d01-fleet-fingerprint.test.ts tests/integrator-convergence.test.ts

# 1. convergence at T+60, 120, 300, 500 s against k = 64, three rows
CASES=f9iss,ariane64/gto/50,vegac/sso/50
PROBE_OUT=$OUT/conv-final-test.txt PROBE_CASES=$CASES PROBE_VARIANTS=base PROBE_HARNESS=test PROBE_KS=1,2,4,8,16,32,64 npx vitest run tests/zz-conv.test.ts
PROBE_OUT=$OUT/conv-final.txt PROBE_CASES=$CASES PROBE_VARIANTS=base,L,S,LS,P,DE,G,F,Q,LSDEGFPQ,LSDEGFPQB,LSDEGFPQA,LSDEGFPQR,LSDEGFPQBAR,X \
  PROBE_HARNESS=inside PROBE_KS=1,2,4,8,16,32,64 npx vitest run tests/zz-conv.test.ts
PROBE_OUT=$OUT/conv-sub.txt PROBE_CASES=$CASES PROBE_VARIANTS=base,LS PROBE_HARNESS=sub PROBE_KS=1,2,4,8,16,32,64 npx vitest run tests/zz-conv.test.ts
# no drag force: the integrator alone at the round-off floor (added after the independent review of 2026-12-05)
PROBE_OUT=$OUT/conv-sub-N.txt PROBE_CASES=$CASES PROBE_VARIANTS=N PROBE_HARNESS=sub PROBE_KS=1,2,4,8,16,32,64 npx vitest run tests/zz-conv.test.ts
(cd "$OUT" && python3 conv_tables.py conv-final-test.txt conv-final.txt > conv-tables.txt)   # bare names: the tables print them as headers
(cd "$OUT" && python3 conv_tables.py conv-sub.txt > conv-sub-tables.txt) || true   # ratios at the round-off floor may divide by zero
(cd "$OUT" && python3 conv_tables.py conv-sub-N.txt > conv-sub-N-tables.txt) || true

# 2. what falls inside a step (today's code, k = 1)
PROBE_OUT=$OUT/events-base.jsonl PROBE_CASES=$CASES PROBE_VARIANT=base PROBE_UNTIL=200000 npx vitest run tests/zz-events.test.ts
python3 "$OUT/classify_events.py" "$OUT/events-base.jsonl" 900 > "$OUT/events-base-classified.txt"
python3 "$OUT/classify_events.py" "$OUT/events-base.jsonl" 1e9 > "$OUT/events-base-classified-all.txt"
PROBE_OUT=$OUT/liftoff.txt npx vitest run tests/zz-liftoff.test.ts

# 3. the error against time (where the order goes)
PROBE_OUT=$OUT/errtime-final.txt PROBE_CASES=f9iss PROBE_VARIANT=base PROBE_UNTIL=525 PROBE_EVERY=5 npx vitest run tests/zz-errtime.test.ts
PROBE_OUT=$OUT/errtime-final.txt PROBE_CASES=f9iss PROBE_VARIANT=LPEGFBAS PROBE_UNTIL=525 PROBE_EVERY=5 npx vitest run tests/zz-errtime.test.ts
PROBE_OUT=$OUT/errtime-final.txt PROBE_CASES=f9iss PROBE_VARIANT=LPEGFBASN PROBE_UNTIL=525 PROBE_EVERY=5 npx vitest run tests/zz-errtime.test.ts
for c in vegac/sso/50 ariane64/gto/50 f9iss; do
  PROBE_OUT=$OUT/errtime-final.txt PROBE_CASES=$c PROBE_VARIANT=LSDEGFPQAR PROBE_FROM=10 PROBE_UNTIL=60 PROBE_EVERY=5 npx vitest run tests/zz-errtime.test.ts
done

# 4. the 27 rows: each variant at today's schedule; base, LS, LSDEGFPQ at k = 2, 4, 8; a second wall-time order; the small set
PROBE_OUT=$OUT/fleet-k1.jsonl PROBE_VARIANTS=base,L,S,LS,P,DE,G,F,Q,LSDEGFPQ,base PROBE_K=1 npx vitest run tests/zz-fleet.test.ts
for k in 2 4 8; do PROBE_OUT=$OUT/fleet-kn.jsonl PROBE_VARIANTS=base,LS,LSDEGFPQ PROBE_K=$k npx vitest run tests/zz-fleet.test.ts; done
PROBE_OUT=$OUT/fleet-k1-order2.jsonl PROBE_VARIANTS=base,LSDEGFPQ,DE,LS,G,base PROBE_K=1 npx vitest run tests/zz-fleet.test.ts
PROBE_OUT=$OUT/fleet-k1-small.jsonl PROBE_VARIANTS=base,H,F,LSH,LSHF,base PROBE_K=1 npx vitest run tests/zz-fleet.test.ts
python3 "$OUT/analyze_fleet.py" "$OUT/fleet-k1.jsonl" "$OUT/fleet-kn.jsonl" > "$OUT/fleet-tables.txt"
python3 "$OUT/analyze_fleet.py" "$OUT/fleet-k1-small.jsonl" > "$OUT/fleet-tables-small.txt"

git diff -- src > "$OUT/scratch-src.diff"
