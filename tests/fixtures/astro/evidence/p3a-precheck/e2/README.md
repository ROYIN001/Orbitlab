# E-2 (relative motion) pre-check: reference-side scripts

Environment: `P3_REPO` = the repository (read only), `P3_OUT` = a scratch folder outside it (here `out/`), `PY` = the pinned
Python (3.13, mpmath 1.4.1, numpy 2.5.5). Node v22. Everything at once: `./run.sh`. Python is always run with
`PYTHONDONTWRITEBYTECODE=1` (the Lambert folder of the repository is imported; nothing may be written there).
Seeded samples: numpy `default_rng(20261209)` (PCG64). No package was installed.

| script | what it shows | command | output |
|---|---|---|---|
| relmp.py | library (many digits): frames, exact change of coordinates, exact linearization by difference quotient of exact Kepler steps, the Clohessy-Wiltshire matrix as printed, the eccentric closed form in the plan's convention (`ya`), the paper's form as recalled (`ya_paper`) | imported | - |
| reld.py | library: a correct implementation in plain Python floats (ports of the base's keplerUniversal and rswBasis; the matrices; wrong variants) | imported | - |
| rel.mjs | the same measuring device in JavaScript on the product's own base (bundle in `$P3_OUT/base.mjs`) | imported | - |
| grid.py | the case families and orientations shared by the scripts | imported | - |
| c1_cw.py | claim 1: the printed Clohessy-Wiltshire matrix equals the exact linearization, entry by entry (32 cases) | `$PY c1_cw.py` | raw/c1_cw.txt |
| refcheck.py | accuracy of the reference: step size x 1e5, symplectic invariant, group property, Kepler step by two methods, dt < 0, a hyperbolic target | `$PY refcheck.py` | raw/refcheck.txt |
| c2_ya.py | claim 2: both eccentric closed forms equal the exact linearization (1320 cases); the paper's inverse at theta0 | `$PY c2_ya.py` | raw/c2_ya.txt |
| c8_printed.py | the numbered formulas of the report, coded a second time literally, against the exact linearization and in floats | `$PY c8_printed.py` | raw/c8_printed.txt |
| build.mjs | bundles keplerUniversal and rswBasis of the base into `$P3_OUT/base.mjs` | `node build.mjs` | raw/build.txt |
| c3_cases.py | claim 3 grid as doubles (1650 + 48 cases) | `$PY c3_cases.py` | raw/c3_cases.txt, `$P3_OUT/c3_cases.json` |
| c3_node.mjs | the matrices in doubles, JavaScript on the base | `node c3_node.mjs` | raw/c3_node.txt, `$P3_OUT/c3_node.json` |
| c3_ref.py | the many-digit matrices at exactly those doubles | `$PY c3_ref.py` | raw/c3_ref.txt, `$P3_OUT/c3_ref.json` |
| c3_measure.py | claim 3: what correct doubles leave, in each form of bound | `$PY c3_measure.py` | raw/c3_measure.txt |
| c3_variants.py | claim 3: the wrong variants against the proposed bounds | `$PY c3_variants.py` | raw/c3_variants.txt |
| c4_cases.py, c4_node.mjs, c4_measure.py | claim 4: relativeState, absoluteState, round trips in doubles; wrong variants | in this order | raw/c4_cases.txt, raw/c4_node.txt, raw/c4_measure.txt |
| c5_cases.py, c5_node.mjs, c5_ref.py | claim 5: cases, doubles (JavaScript), many digits | in this order | raw/c5_*.txt, `$P3_OUT/c5_*.json` |
| c5_table.py | claim 5: the full table (360 rows) and the noise of relativeKepler in doubles | `$PY c5_table.py` | raw/c5_table.txt |
| c5_compact.py | claim 5: the table in the shape a plan can print | `$PY c5_compact.py` | raw/c5_compact.txt |
| c6_node.mjs, c6_circ.py | claim 6: yaMatrix against cwMatrix for circular targets built from a state | in this order | raw/c6_node.txt, raw/c6_circ.txt |
| c7_misc.py, c7_node.mjs | edges: dt = 0, dt < 0, e near 1, n <= 0, non-finite input without a guard | each | raw/c7_misc.txt, raw/c7_node.txt |
| fixture_cases.py | the cases of the plan's Task 3 (P3-E2), Step 1, built literally (360 `ya`, 8 `yaBackwards`, 48 `cw`, 120 `coordinates`, 144 `kepler`) with many-digit reference values; asserts formulas (1)-(10) equal the exact linearization to 1e-60 in form S; lists every guess the plan's text forced | `$PY fixture_cases.py` | raw/fixture_cases.txt, `$P3_OUT/fixture.json` |
| fixture_measure.mjs | the JavaScript measuring device on those cases: measured worst against each bound of the plan's Step 2 table, with margins; the rate of relativeKepler; six wrong variants, cases failing per row | `node fixture_measure.mjs` | raw/fixture_measure.txt |
