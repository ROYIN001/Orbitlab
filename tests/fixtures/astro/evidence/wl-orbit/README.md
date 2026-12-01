# wl-orbit: measurements 4h, 4l and 4m of W-L's draft plan

The scripts behind [`docs/development/reports/W-L-measure-orbit.md`](../../../../../docs/development/reports/W-L-measure-orbit.md).
They are not fixtures and no suite reads them (the `.ts.txt` files are kept as text so that no suite picks
them up). Every script that edits source does so in a scratch tree, a detached worktree of main with
`node_modules` linked from the main checkout; none of them is ever run on the repository's own `src/`.

    git worktree add --detach <tree> <main's commit>; ln -s <checkout>/node_modules <tree>/node_modules

| File | Item | What it does |
|---|---|---|
| `wl-base.ts.txt` | 4h | The base's equivalents of the old functions in the old shapes (one-number UTC Julian dates, `Vec3`): `gmst1982`, the base Sun in TEME of date, the Sun's distance, TEME to ITRF on `gmst1982` and `polarMotion` |
| `apply.mjs` | 4h | `node apply.mjs <tree> <eo,gmst,sun,power\|all>`: copies `wl-base.ts.txt` to `src/orbit/wl-base.ts` and points the Orbit callers' imports at it (passes, overflights, real sky through `earth-orientation.ts`; coverage, the ground track, `kepler.ts`, `maneuvers.ts`; eclipse; power) |
| `run-variants.sh` | 4h | `bash run-variants.sh <tree> <out> <timeout-ms> "base all eo gmst sun power" <test files>`: each variant from a clean `src`, vitest's JSON report per variant, two workers |
| `probe-4h.ts.txt` | 4h | The direct differences (Sun direction and distance, sidereal angle, TEME to ITRF) at the tests' dates and over 1990-2060; run after `apply.mjs <tree> all` |
| `probe-geo.ts.txt` | 4h | The numbers of `tests/eclipse.test.ts`'s GEO case, before and after `apply.mjs <tree> sun` |
| `probe-recheck.ts.txt` | 4h | The re-check fixtures' records criterion by criterion, before and after `apply.mjs <tree> sun` |
| `graph.mjs` | 4l | `node tests/fixtures/astro/evidence/wl-orbit/graph.mjs [--all] [--chain <entry> <prefix>]` from the repository root, read-only: the runtime import graph from `tests/heavy/**`, `tests/sixdof-fleet/**`, their two configs and the twelve worker entries, against D-64's hashed paths, with the shortest chain to each path not covered |
| `probe-vulcan.ts.txt` | 4m | Vulcan's fleet rows flown by `flyCase` in point mass on an unmodified tree, and its two 90 % rows with the guidance the parked comment says it had before |
| `pf04-instrument.mjs`, `pf04-setup.ts.txt`, `vitest.pf04.config.ts.txt` | 4m | `node pf04-instrument.mjs <tree>`: a hook at each of the two PF-04 fallbacks (one call per solve, solved or not), a setup file that logs each call with the test's name to `PF04_LOG`, and a config that adds it to the repository's own |
| `probe-pf04.ts.txt` | 4m | The station-rendezvous flights of `tests/heavy/rendezvous.test.ts` and `tests/heavy/historical-docking.test.ts`, flown without their assertions in the instrumented tree |
| `tables.sh`, `tables.txt` | 4h, 4l, 4m | Added after the independent review (2026-12-01): `bash tables.sh <repository root> <scratch folder>` re-runs the cheap runs above (the graph, the Vulcan, GEO, re-check and 4h probes, the eight failing files with `base` and `all`) in one throwaway worktree; `tables.txt` is its output. What it does not re-run is listed in the report's header |

Each probe's first lines say how to run it: copy it to `tests/` under a `.test.ts` name in the scratch tree,
run that one file with `npx vitest run --silent=false --reporter=verbose`, delete the copy.
