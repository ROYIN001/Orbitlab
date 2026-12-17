# OE-8 Task 2's gate: held-out cases for `observe` against 50 digits

This session's own check of `src/astro/tools/observe.ts` (brief [S20-3B-OE8.md](../../../../../docs/development/plan/S20-3B-OE8.md) §7, step 6), made before the module existed and run on it after the review round. None of its cases is in a fixture; the implementer and the reviewer did not see it.

| File | What it is | Output |
|---|---|---|
| `make_gate_cases.mjs` | 150 cases: five sites (Svalbard 78.2° N 15.4° E 500 m; Hobart 42.9° S 147.3° E 60 m; Kourou 5.2° N 52.8° W 15 m; Mauna Kea 19.8° N 155.5° W 4,200 m; the Dead Sea 31.5° N 35.5° E −420 m) by six orbits (250 km, sun-synchronous, transfer orbit e 0.73, e 0.85 at 45,000 km, lunar distance, e 0.2 at 12,000 km), five satellites each: two at 0.05° to 2.05°, two at 2° to 82°, one at 89.5° to 89.99°; on the eccentric orbits every other site takes the satellite near perigee. Epochs spread over 200 days. Seed 2026121877. The sites' states and axes in GCRF come from the app's frames through `base.mjs`, the pre-check's bundle (`../oe8-observe-precheck/entry.ts.txt`) | `cases.json` |
| `exact_gate.py` | The models and the partials of §7 in mpmath at 50 digits, by the text's formulas and by central differences (J2's acceleration held at r, step 1e-15 of the length of r or v) | `exact.json`, 590 kB, not committed: `python exact_gate.py` writes it again in about 30 s (sha256 `438c555a…c478340a`) |
| `run_gate.mjs` | `MODULE_REPO=<tree> node run_gate.mjs` bundles the tree's `observe` with rolldown into a temporary folder and measures it; `STANDIN=<file>` runs a coding of the pre-check's shape (`../oe8-observe-precheck/obs.mjs`) in its place | `raw/*.txt` |

**Bounds, fixed before the module:** O1's (range 1e-14 of itself, range rate 1e-10 m/s, elevation and azimuth on the sky 1e-14 rad, delay 1e-14 of itself) and the azimuth in [0, 2π). The partials against the 50-digit differences at 1e-13 of their block, ten times tighter than O3, except the angles' partials above 89.4°, where doubles lose as 1 / cos(elevation): there 1e-12 · cos(89.5°) / cos(elevation) (3.7e-11 at 89.99°).

**Results.**
- `raw/dry_gate.txt`: the pre-check's coding in the module's place, 0 failures (partials off the zenith 4.1e-15; at 89.99° 2.75e-12).
- `raw/gate_impl_dbc814d.txt`: the implementer's module as handed over, and `raw/gate.txt` the same module on this PR's head: 0 failures. Range 3.3e-16 of itself, range rate 1.8e-12 m/s, elevation 2.2e-16 rad, azimuth on the sky 8.9e-16 rad, delay 4.4e-16; partials off the zenith 8.4e-16 of their block at most; the angles' at 89.99° 3.5e-13.
- What the gate catches that O2 does not: dropped from the pre-check's coding, where the two-way range's row is c (dτ_d + dτ_u), the up leg's (û_u · V_t) dτ_d term moves that row's partials 7.2e-7 of their block; two other omissions of the up leg (V_t dτ_d in dd_u, A dτ_d in dV_t) 7.5e-7 and 1.7e-5. The module forms that row as û_u · dd_u, where the same omission is of second order (9.9e-13, the reviewer's figure), still over this gate's 1e-13.
