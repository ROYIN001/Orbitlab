#!/bin/sh
# Runs every script of this folder in order and keeps each standard output as raw/<name>.txt.
# Needs: P3_REPO (the repository root), P3_OUT (a scratch folder outside it), P3_DATA (the orekit-data archive),
# P3_PY (the pinned Python). Run from this folder. Nothing is written into the repository (no bytecode either).
set -u
export PYTHONDONTWRITEBYTECODE=1
mkdir -p raw "$P3_OUT"
run() { name=$1; shift; "$@" 2>&1 | grep -v '^Picked up' > "raw/$name.txt"; echo "$name: $(wc -l < "raw/$name.txt") lines"; }
run reflect "$P3_PY" reflect.py
run keywords "$P3_PY" keywords.py
run lines "$P3_PY" lines.py
run numtext "$P3_PY" numtext.py
run ref_numbers "$P3_PY" ref_numbers.py
run epochs "$P3_PY" epochs.py
run epochs_erfa "$P3_PY" epochs_erfa.py
run frames "$P3_PY" frames.py
run samples "$P3_PY" samples.py
run errors "$P3_PY" errors.py
run oem_rules "$P3_PY" oem_rules.py
run ref_writes "$P3_PY" ref_writes.py
run big "$P3_PY" big.py
run big_ref "$P3_PY" big_ref.py
run wrong "$P3_PY" wrong.py
run size "$P3_PY" -I size.py
run terms "$P3_PY" -I terms.py
