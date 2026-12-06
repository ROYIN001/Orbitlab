# W-L pre-check A: scripts and raw output

The report is [`docs/development/reports/W-L-precheck-A.md`](../../../../../../docs/development/reports/W-L-precheck-A.md). Everything here was run on 2026-12-05 against main `c27b3754`, in a
detached worktree `<tree>` outside the repository (removed afterwards) with `node_modules` linked from the main checkout.
The probes wrote their raw output to `raw/`; three large files are not committed and are made again by the commands
below: `raw/turn.json` (18.5 MB), `raw/sun.json` (1.0 MB) and `raw/sun-dense.json` (29.7 MB).

TypeScript probes are kept here as `.ts.txt`. To run one, copy it to `<tree>/wlprobe/<name>.ts` (with
`standin.ts.txt` as `<tree>/wlprobe/standin.ts`) and run from `<tree>`: `npx tsx wlprobe/<name>.ts …`, where `<out>` is a copy of this folder (the probes write
`<out>/raw/`, and the Python scripts read `raw/` from it)
(tsx 4.23.15, Node v22.23.5). Python scripts run from this folder, `python -I`, in an environment with the packages of
`tests/fixtures/astro/requirements.txt` (Python 3.13.18: pyerfa 2.0.1.5, Skyfield 1.55, numpy 2.5.5, mpmath 1.4.1).
`<de421>` is a folder holding JPL's `de421.bsp`, loaded as `wl-refs/refs_4a.py` loads it; `<refs4a-sun.json>` is the
`sun.json` that `wl-refs/record.mjs` writes, used to check that the 1,688 instants are the same.

| File | Bound | What it does | Command | Output |
|---|---|---|---|---|
| `standin.ts.txt` | all | stand-ins for `flight-earth.ts` (utc, eop, angle, turn, height, density, indices, sun) and `ltan.ts` (sunOfDate, raanForLtan, sunTrack), built from the base exactly as the plan's interface defines them | (imported by the probes) | — |
| `turn.ts.txt` | 1 | 20,000 instants seeded uniform in UTC 2019-01-01 .. 2028-01-01, three date splits: the base's `framesAt(utc, tableEop(utc)).temeToItrf`, and the stand-in `earth.turn(t)` against it bit for bit | `npx tsx wlprobe/turn.ts <out>/raw/turn.json 20000` | `raw/turn.json` |
| `turn.py` | 1 | ERFA `pom00(xp, yp, 0)`·`rz(gmst82(ut1))` on the same dut1, xp, yp and UT1 as the base forms it; also with `sp00`; mpmath (60 digits) on 2,000 | `python -I turn.py raw/turn.json` | `raw/turn.txt` |
| `vallado.ts.txt` | 2 | the inputs of `tests/earth-orientation.test.ts:25-45` through `framesAt`, three splits, the example's, zero, and the one-day table's orientation; today's Orbit function | `npx tsx wlprobe/vallado.ts` | `raw/vallado.txt` |
| `vallado_erfa.py` | 2 | the same example by ERFA alone (`dtf2d`, `utcut1`, `gmst82`, `pom00`) | `python -I vallado_erfa.py` | `raw/vallado_erfa.txt` |
| (the test file) | 2 | today's `tests/earth-orientation.test.ts`, unchanged | `npx vitest run tests/earth-orientation.test.ts` | `raw/earth-orientation-test.txt` |
| `sun.ts.txt` | 3 (a), 4 | the 1,688 instants of refs 4a (made as `wl-refs/record.mjs` makes them), `sunOfDate`, `raanForLtan(12)`, `gcrfToTeme`, the GCRF `sunState`, with `tableEop` | `npx tsx wlprobe/sun.ts <out>/raw/sun.json` | `raw/sun.json`, `raw/sun-ts.txt` |
| `sun.py` | 3 (a), 4 | Skyfield's geometric (and, for comparison, apparent) Sun turned by `skyfield.sgp4lib.TEME`, at Skyfield's UTC instant and at the base's TT; the angle; the right ascension; the two TEME frames; the base's TEME against ERFA | `python -I sun.py raw/sun.json <de421> <refs4a-sun.json>` | `raw/sun.txt` |
| `sun-dense.ts.txt`, `sun_dense.py` | 3 (a), 4 (information) | the same at 100,000 instants evenly spread over 1957 .. 2049 | `npx tsx wlprobe/sun-dense.ts <out>/raw/sun-dense.json 100000`; `python -I sun_dense.py raw/sun-dense.json <de421>` | `raw/sun-dense.txt` (`raw/sun-dense.json` 30 MB) |
| `sun-eop.ts.txt` | 3 (a), 4 (information) | how far the Earth orientation moves `sunOfDate` (table vs zero, dut1 + 1 s) | `npx tsx wlprobe/sun-eop.ts <out>/raw/sun.json` | `raw/sun-eop.txt` |
| `track.ts.txt` | 3 (b) | `sunTrack(tableEop)` against `sunOfDate(·, tableEop(·))` at N instants seeded uniform in 1990 .. 2060 | `npx tsx wlprobe/track.ts 10000`; `… 200000` | `raw/track-10000.txt`, `raw/track-200000.txt` |
| `track-leap.ts.txt` | 3 (b) | the same, every second of the three hours around each of the 13 leap seconds of 1990 .. 2060, and a day earlier | `npx tsx wlprobe/track-leap.ts` | `raw/track-leap.txt` |
| `track-linear.ts.txt` | 3 (b) | two wrong cheap routes (linear; one-sided slopes) at the same 10,000 instants: what the bound must catch | `npx tsx wlprobe/track-linear.ts` | `raw/track-linear.txt` |
| `track-nodes.ts.txt` | 3 (b) | the cheap route with its nodes as one rounded Julian date: implementation latitude | `npx tsx wlprobe/track-nodes.ts` | `raw/track-nodes.txt` |
| `air.ts.txt` | 5 | stand-in `earth.density(t, r)` against `airDensity(r, utc(t), indices(t), tableEop)` at 10,000 Halton states, three clocks, FLIGHT_DATA's indices; a re-split variant; the bands below 86 km and above 1,000 km; the edges | `npx tsx wlprobe/air.ts 10000` | `raw/air.txt` |
| `air-ulp.ts.txt` | 5 | `airDensity` with r moved by one ulp per component: the scale of an equivalent order of arithmetic | `npx tsx wlprobe/air-ulp.ts 10000` | `raw/air-ulp.txt` |
