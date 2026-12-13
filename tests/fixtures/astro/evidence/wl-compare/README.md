# Optional W-L comparison of Node and Chromium

From the repository root with the project's locked dependencies installed, run

```
node tests/fixtures/astro/evidence/wl-compare/compare.mjs
```

Use an installed Playwright Chromium or point the `CHROMIUM` environment variable to a local Chromium executable. The 13 December 2026 run used Node 22.23.3, Vite 8.3.0, Playwright 1.63.0 and Chromium 154.0.8037.57. The test reads local files. It serves no site and uses a blank document with requests intercepted. The teaching tools remain held. This covers three point-mass records and three design records, leaving the page and six-DOF outside this measurement. Add `--worker` after building the same revision and snapshots with `npm run build` to check the production module worker in `dist/assets` as well. Every returned worker record must equal the direct browser calculation.

The Node side calls `check_results` on the results and scenario in `tests/fixtures/recheck/`. Chromium calls the underlying `checkResults` function. Both read the same data. The script verifies the student file checksum, counts, steps, statuses, verdicts and the per-field tolerances from `tests/recheck.test.ts`. It also fails if either raw difference exceeds S20-WL Task 4 item 3 (1.4e-12 s and 1.4e-11 m/s), or if a relative design difference exceeds 5.4e-15 (S07 EO-XENG-1). The previous [investigation](../../../../../docs/development/reports/W-L-engine-comparison.md) preserves the measurements made before the fix.

| Inputs | Match / borderline / differs / cannot refly | Maximum time difference (s) | Maximum Δv difference (m/s) |
|---|---|---:|---:|
| Committed | 3 / 2 / 1 / 0 | 0 | 0 |
| Refreshed | 2 / 1 / 3 / 0 | 0 | 0 |

## Inputs

Use the committed `public/data/` files for the first row. Reproducing the second row requires the snapshots fetched at 10:10 UTC on 13 December 2026. In a separate scratch copy place those files in `public/data/`, preserving the same scenario and results. The refreshed files are external inputs. The script prints their dates and SHA-256 values for comparison. A new refresh may yield different results.

| File | Data as of (UTC) | SHA-256 |
|---|---|---|
| earth-orientation.json | 2026-09-24 00:00 | `ee5b1a284767988ba04366909a7916aa53532849ba946f47857aed8112c06d3c` |
| space-weather.json | 2026-09-26 20:00 | `42619054678f795bf8197137ca738c9fa45a22cf28c3a2da2289a64dd2b0e3d8` |
| satellites.json | 2026-09-26 16:10:54.609 | `5ca3154426c6585ab6117e02fe59e9ca0c2fe2abbc99c6da095dccabffd0d319` |
| earth-orientation.json | 2026-12-10 00:00 | `4813baa4ae75c0f2a304fd7366692760d096d18551c3e632af41843926d0207d` |
| space-weather.json | 2026-12-13 06:00 | `23e342b88daa9362384d1849038ea7ecb5ad692e7b682ae2ec6ab63d51869a59` |
| satellites.json | 2026-12-13 06:01:19.871 | `59626d9c2773eaf3282dcb6b070c82402c062d431af30ef25223896fb81054de` |
