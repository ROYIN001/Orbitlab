# E-7 pre-check: orbit data messages (OPM, OEM) in KVN

Reference-side measurements for the plan of a new module `src/astro/tools/odm.ts`. Nothing here is the product and
nothing was written into the repository. The reference is Orekit 13.1.9 set up by the repository's
`tests/fixtures/astro/evidence/p3-precheck/ok.py`; the standard (CCSDS 502.0-B-3, and the historical 502.0-B-2) was
fetched from ccsds.org into `dl/` for reading only and is not part of what is handed on (delete `dl/` freely).

Environment for every command: `P3_REPO` (the repository root), `P3_OUT` (a scratch folder outside it; here `out/`),
`P3_DATA` (the orekit-data archive), `PYTHONDONTWRITEBYTECODE=1`, the pinned Python as `$P3_PY`. `./run_all.sh` runs
all of them in this order and keeps each standard output under `raw/`. Seed 20261209, Python's `random.Random`
(Mersenne Twister) everywhere; `sample.py` describes the 1,000,000 doubles.

| script | what it shows | command | output |
|---|---|---|---|
| `mock_odm.py` | the MOCK reader and writer (plain Python, proposed rules, wrong-variant switches); not run by itself | - | - |
| `e7ok.py`, `cases.py`, `sample.py` | shared set-up, base messages, the seeded sample; not run by themselves | - | - |
| `reflect.py` | the reference reader's own keyword lists (Key enums), patterns of its KVN lexer, its messages | `$P3_PY reflect.py` | `raw/reflect.txt` |
| `keywords.py` | point 1: every keyword of an OPM and an OEM, versions 3.0 and 2.0: removed, written twice, swapped, moved; reference and mock | `$P3_PY keywords.py` | `raw/keywords.txt` |
| `lines.py` | point 2: line forms, units, comments, blank lines, line ends, byte-order mark, number forms, version line | `$P3_PY lines.py` | `raw/lines.txt` |
| `numtext.py` (+ `numtext.mjs`) | point 3: the number-text rule on 1,000,000 doubles and edge forms; the naive way; 15, 16, 17 digits; the same rule in JavaScript (Node) | `$P3_PY numtext.py` | `raw/numtext.txt` |
| `ref_numbers.py` | point 3: 335,529 numbers written by the reference, read by the reference and by the mock | `$P3_PY ref_numbers.py` | `raw/ref_numbers.txt` |
| `epochs.py` | point 4: epoch forms, decimals, leap second, the fraction of a day, how many decimals a writer needs | `$P3_PY epochs.py` (about 4 minutes) | `raw/epochs.txt` |
| `epochs_erfa.py` | point 4: the mock's epoch text against ERFA `d2dtf` | `$P3_PY epochs_erfa.py` | `raw/epochs_erfa.txt` |
| `frames.py` | point 5: REF_FRAME, TIME_SYSTEM, CENTER_NAME names | `$P3_PY frames.py` | `raw/frames.txt` |
| `samples.py` | point 6: mock writer -> reference reader, reference writer -> mock reader; writes the four files of `samples/` | `$P3_PY samples.py` | `raw/samples.txt` |
| `errors.py` | point 7: one broken file per error code (`samples/broken/`), mock and reference; the writer's refusals | `$P3_PY errors.py` | `raw/errors.txt` |
| `terms.py` | point 8: where the standard was fetched, the reuse statement of ccsds.org | `$P3_PY -I terms.py` | `raw/terms.txt` |
| `oem_rules.py` | point 9: order of states, span, segments, accelerations, interpolation, covariance section | `$P3_PY oem_rules.py` | `raw/oem_rules.txt` |
| `size.py` | point 10: the mock's size by part and an estimate for TypeScript | `$P3_PY -I size.py` | `raw/size.txt` |
| `ref_writes.py` | point 11: what the reference writes (padding, blank lines, dates, exponent forms) and that the mock reads it | `$P3_PY ref_writes.py` | `raw/ref_writes.txt` |
| `big.py` (+ `big.mjs`), `big_ref.py` | point 12: OEMs of 1,441 and 259,201 states: size, line length, time in Python, Node and the reference | `$P3_PY big.py; $P3_PY big_ref.py` | `raw/big.txt`, `raw/big_ref.txt` |
| `wrong.py` | the deliberately wrong variants against the proposed assertions (after `ref_numbers.py`, `samples.py`, `errors.py`) | `$P3_PY wrong.py` | `raw/wrong.txt` |

`samples/`: `mock.opm`, `mock.oem` (written by the mock writer), `reference.opm`, `reference.oem` (the same content
written by Orekit after reading the mock's files); `samples/broken/`: 24 minimal broken files. All content was made
here (the station orbit of the project's reference trajectories, made-up covariance and maneuver); none of it is
taken from the standard's examples.

`out/` (this run's `P3_OUT`) keeps `seeded.oem` and `propagated.oem` (written by Orekit in `ref_numbers.py`, read again by
`wrong.py`), `reference-streaming.oem` and the run log. The large files of `big.py` (three OEMs, 120 MB) and of
`numtext.py` (the sample as binary, Node's output) were deleted after the run; the scripts write them again.
`dl/` holds the two PDFs of the standard and their text, fetched by curl for reading (SHA-256 in `raw/terms.txt`).
