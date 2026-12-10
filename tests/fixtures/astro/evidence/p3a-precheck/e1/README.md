# E-1 pre-check: Lambert, whole (reference side only)

Nothing here is the product. `dlambert.py` is a measuring device: a Lambert solver in plain Python floats that follows
the draft interface in `INTERFACE.md`. Everything else measures it, and the bounds a future test file could use,
against the many-digit catalogue of the earlier pre-check (`tests/fixtures/astro/evidence/p3-precheck/lambert/`).

Environment: `P3_REPO` (the repository, read only), `P3_OUT` (a scratch folder outside it; here `out/`), `P3_PY` (the
pinned python 3.13 with mpmath 1.4.1 and numpy 2.5.5; numpy is not used), Node v22 on the path, and
`PYTHONDONTWRITEBYTECODE=1` (the scripts import the repository's `mp_lambert.py`, `mp_kepler.py`, `common.py`,
`run_mp.py`; nothing is written there). `./run_all.sh` runs every row below in order, about 6 minutes on 4 cores; the
second run from an empty folder gave the same `cases.json`, `ref.json`, `meas.json` and the same seven `claim*`,
`misc`, `variants` outputs, byte for byte. Seeds: one, `random.Random(20261209)` (Python's Mersenne Twister) in
`sample_cases.py`; nothing else draws random numbers.

| Script | What it shows | Command | Output |
|---|---|---|---|
| the repository's `make_cases.py`, `run_mp.py` | the 188 problems and their many-digit catalogue, made again | `cd $P3_OUT && $P3_PY -B $L/make_cases.py && $P3_PY -B $L/run_mp.py` (`L` = the repository's lambert folder) | `raw/make_cases.txt`, `raw/run_mp.txt`; `$P3_OUT/cases.json`, `mp_catalogue.json` |
| `build_base.mjs` | bundles the base's `keplerUniversal` with the repository's rolldown | `node build_base.mjs` | `raw/build_base.txt`; `$P3_OUT/kepler-base.mjs` |
| `kepler_node.mjs` | runs `keplerUniversal` in doubles on a batch (called by `evalslots.py`) | `node kepler_node.mjs in.json out.json` | – |
| `dlambert.py` | the double implementation: `lambert`, `lambert_max_revolutions`, `way_for`, `arc_minimum_radius`; switches for two root finders, two cross products and the six wrong variants | imported | – |
| `e1common.py`, `bounds.py` | paths and slot lists; the proposed bounds, in one place | imported | – |
| `extra_cases.py` | 6 heliocentric problems; 5 geometries x 23 times within rounding of a minimum time; their many-digit answers | `$P3_PY -B extra_cases.py` | `raw/extra_cases.txt`; `$P3_OUT/extra_*.json` |
| `sample_cases.py` | 360 seeded random problems (2,220 slots) the bounds were not fitted to; their many-digit answers | `$P3_PY -B sample_cases.py` | `raw/sample_cases.txt`; `$P3_OUT/sample_*.json` |
| `mp_ref.py` | per answered slot, in many digits: the floor, the one-ulp moves, the 6x6 transition matrix, the sensitivities and condition numbers | `$P3_PY -B mp_ref.py` | `raw/mp_ref.txt`; `$P3_OUT/ref.json` |
| `mp_nmax.py` | the many-digit largest revolution count of every problem | `$P3_PY -B mp_nmax.py` | `raw/mp_nmax.txt`; `$P3_OUT/nmax.json` |
| `evalslots.py` | the double solver on every slot: 4 correct configurations and 6 wrong variants, each answer against the catalogue, flown by the many-digit Kepler step and by `keplerUniversal` | `$P3_PY -B evalslots.py` | `raw/evalslots.txt`; `$P3_OUT/meas.json` |
| `claim1.py` | claim 1: floor, one ulp, both flights, sensitivity, by group and by revolution count; the form of the arrival bound | `$P3_PY -B claim1.py` | `raw/claim1.txt` |
| `claim2.py` | claim 2: v1, v2 against the many-digit answers; forms A and B of the velocity bound; what each rule excludes | `$P3_PY -B claim2.py` | `raw/claim2.txt` |
| `claim34.py` | claims 3 and 4: minimumTime; lambertMaxRevolutions; the decision within rounding of a minimum time | `$P3_PY -B claim34.py` | `raw/claim34.txt` |
| `claim5.py` | claim 5: the closed form for x in many digits and in doubles; left below right | `$P3_PY -B claim5.py` | `raw/claim5.txt` |
| `claim67.py` | claim 6: arcMinimumRadius, the sentence for zero revolutions, the audit's 48 null rows; claim 7: 1 m and 1 mm/s on the audit's rows | `$P3_PY -B claim67.py` | `raw/claim67.txt` |
| `misc.py` | wayFor on the catalogue; the 'invalid' and 'no-unique-plane' statuses; nothing throws | `$P3_PY -B misc.py` | `raw/misc.txt` |
| `variants.py` | every proposed assertion against the 4 correct configurations (0 failures) and the 6 wrong variants | `$P3_PY -B variants.py` | `raw/variants.txt` |
