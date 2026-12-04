# Evidence scripts of the physics-foundation track (plan S20)

Measurements made by the orchestrating session, kept so that a claim in the plan can be
run again. They are not fixtures and no test reads them. They use the Python environment
of `../requirements.txt` (see `../README.md`) and are run by hand.

| Script | What it shows | Where it is cited |
|---|---|---|
| `erfa_inverse_accuracy.py` | ERFA's inverse geodetic transform against a 40-digit solution: off by up to 2.6e-11 rad near 20,000 km, while the inputs of its forward transform are right to 2.1e-16 rad | S20 amendment 7; `tests/astro-geodesy.test.ts` |
| `heldout_geodesy.py`, `check_geodesy.mjs` | a held-out set for the geodesy module (4,228 seeded points, hard points near the poles, the equator and the ±π seam) and its checker | the gate of PF-12 (`docs/development/reports/PF-12-geodesy.md`, HANDOVER-S20 §4) |
| `heldout_time.py`, `check_time.mjs` | a held-out set for the time module (seeded instants from pyerfa: 4,377 for TAI − UTC with both sides of every step, round trips, 2,000 for UTC→TT, 4,000 for TDB − TT, Earth-orientation instants) and its checker, which also compares the Earth orientation with today's arithmetic on the app's data file | the gate of PF-10 (`docs/development/reports/PF-10-time.md`) |
| `heldout_sun_moon.py`, `check_sun_moon.mjs` | a held-out set for the Sun and Moon module (3,012 seeded instants from pyerfa `moon98` and `plan94` over 1900 to 2100, the date split four ways, with the ends of `plan94`'s fitted span by hand; 2,000 instants from JPL DE421 over 1950 to 2050) and its checker | the gate of PF-14 (`docs/development/reports/PF-14-sun-moon.md`) |
| `heldout_kepler.py`, `check_kepler.mjs` | a held-out set for the Kepler module (1,509 cases: seeded ones from the 80-digit classical route of `pf15_kepler_precheck.py`, every conic, eccentricities to within 1e-13 of 1 on both sides, steps of 1 s to three days in both directions, with hard cases by hand; a case is kept only where the pre-check's own step in doubles is within a tenth of the bounds) and its checker, which also flies each case there and back | the gate of PF-15 (`docs/development/reports/PF-15-kepler.md`) |
| `heldout_gravity.py`, `check_gravity.mjs` | a held-out set for the gravity module (373 points from a seeded sampler where the fixture uses a Halton sequence, with hard points by hand: the spin axis, below the reference sphere, the cuts in degree and order) from the 40-digit route of `pf13_gravity_precheck.py`, and its checker: acceleration within 5.9e-16 relative (bound 1e-10), potential 2.2e-16 (bound 1e-12) | the gate of PF-13 (`docs/development/reports/PF-13-gravity.md`) |
| `pf16_gate_integration.mjs` | the equations of motion integrated with the base's own modules (order-10 collocation; the field in the Earth-fixed frame of `framesAt`; `sunState` and `moonState`; an exponential atmosphere turning with the Earth) and compared with Orekit's trajectories for `station` (levels A, B, C, D, G) and `gps` (A to D): every row inside its budget bound; the 6.7 mm of the low orbit is the 0.52 mas between the two Earth-fixed frames | the gate of PF-16 (`docs/development/reports/PF-16-trajectories.md`); S20 amendment 19 e |
| `wo_before_measure.mjs` | today's propagator of the app (`src/physics/propagator/`, unchanged, every state proved bit-identical to what `propagate()` carries) against Orekit's trajectories, levels A to E of the six orbits: 0.15 to 1.5 m at level A (step error at the default tolerance, and the GM), 26 m to 2.5 km at level B when it is handed GCRF states (0.30 to 4.5 m with the axis on the pole), 0.32 to 11 km at levels C to E (no field beyond J4); the same end states as the osculating elements `propagate()` reports | W-O's draft plan (`docs/development/plan/S20-WO.md` §2a) |
| `wo-integrator/` (`lib.mjs`, `sweep.mjs`, `verify.mjs`, `evalcost.mjs`, `longrun.mjs`, `analyze.mjs`, `run_all.sh`) | which integrator meets PF-16's rows A to D on the six orbits with the base's force model, and at what cost: today's Dormand-Prince 5(4) loop, the pair of order 8, the gate's collocation and an Adams-Störmer multistep method, each over a range of tolerances or steps; the cost of one evaluation part by part; a variant that interpolates the time-only part from hourly nodes; a 30-day run. The pair of order 8 at 1e-13 meets all 24 rows (worst factor 0.56) | W-O's draft plan (`docs/development/plan/S20-WO.md` §2c); `docs/development/reports/W-O-integrator.md` |
| `wo-eg/` (`lib.mjs`, `run.mjs`, `run_all.mjs`, `checks.mjs`, `tables.mjs`, and `tables.txt`, the output) | PF-16's rows E and G with the base's force model plus radiation pressure, the Earth's shadow (sphere and ellipsoid) and drag, DOP853 with and without the shadow's edges located: every usable row met at the end and in hourly position (0.010 to 0.28); hourly velocity on `molniya` D and E not (1.36 to 1.38, the base's Sun and Moon); the ellipsoid shadow agrees with Orekit's eclipse times to 0.08 s | W-O's draft plan (`docs/development/plan/S20-WO.md` §2e); `docs/development/reports/W-O-integrator.md` |
| `wo-lifetimes/` (`build.mjs`, `cases.mjs`, `run.mjs`, `merge.mjs`, `tables.mjs`, `pinned.mjs`, `offsets.mjs`, `entry.ts.txt`, `variant/*.ts.txt`, and `tables.txt`, the output) | how far the app's lifetimes move when the propagator takes the base's constants, frames, geodesy and rotation rate (and, for Cowell, its Sun, Moon, Moon's GM and radiation pressure), on twenty cases built with the callers' request builders, against each case's noise floor; mean against Cowell today; the pinned tests' own cases. Mean lifetimes move −1.8e-4 % to +6.8e-3 %; the eccentric re-entry −0.30 %. `offsets.mjs`: D-41's 1361/c against the reference's radiation pressure uses up to 43 % of a row E bound; DE441's Moon GM moves row D by 0.27 mm at most | W-O's draft plan (`docs/development/plan/S20-WO.md` §2d); `docs/development/reports/W-O-lifetimes.md` |
| `wl-refs/` (`build.mjs`, `record.mjs`, `entry.ts.txt`, `forces-wrap.ts.txt`, `refs_4a.py`, `reintegrate_4b.py`, `geodesy_4f.py`, `nozzle_4j.py`, `density_4k.py`, `run_all.sh`, and `tables.txt`, the output) | today's Launch seams against independent references: the 20 pads, the radial vertical, the Earth's angle and the Sun against ERFA and Skyfield; four flights re-integrated open loop with DOP853 under central gravity, J2 and EGM2008 to degree 20; the three WGS-84 codes; the nozzle law against an isentropic and Schmucker evaluation; Launch's against the lifetime model's air | W-L's draft plan (`docs/development/plan/S20-WL.md` §4a, b, f, j, k); `docs/development/reports/W-L-measure-refs.md` |
| `wl-flights/` (`apply_seams.py`, probes as `*.ts.txt`, table scripts, `run_all.sh`, and `tables.txt`, the output) | the Launch seams switched in scratch trees one at a time and together, and the recorded flights flown: how far each moves and which gates still pass; cost per call and per flight; size; the constants with two values; the `e >= 1` fallback (never reached) | W-L's draft plan (§4c, d, e, g, i); `docs/development/reports/W-L-measure-flights.md` |
| `wl-orbit/` (`apply.mjs`, `run-variants.sh`, `graph.mjs`, `pf04-instrument.mjs`, probes as `*.ts.txt`, `README.md`) | the Orbit tools' last old-base functions swapped for the base's and the tests that move; the files the heavy, fleet and worker runs reach against D-64's hash; `RIGID_DATA_ASSUMPTIONS` and the two PF-04 fallbacks today | W-L's draft plan (§4h, l, m); `docs/development/reports/W-L-measure-orbit.md` |
| `wl-air/` (`apply_air.py`, `air_tables.py`, `run_all.sh`, probes as `*.test.ts.txt`, `air-setup.ts.txt`, and `tables.txt`, the output) | after the owner's answers 4.ค, 5.ข and 8.ข: NRLMSISE-00 above 86 km in the flight, the EGM2008 field to 20 × 20 everywhere (a bit-identical faster routine), the Earth-orientation table imported or fetched; cost per call and per fleet, how far the flights move, size | W-L's draft plan (§4, after the owner's answers); `docs/development/reports/W-L-measure-air-field.md` |
| `pf15_fix_precheck.py` | the bounds of the cases PF-15's review added, before they were written: another gravitational parameter and orientation (heliocentric, 2.3e-13 relative) and steps of 1e-3 to 1 s (1.3e-9 m) | S20 amendment 17 a and b |
| `pf10_pf11_prechecks.py` | whether a correct implementation can meet three bounds of the next two packages: the check against today's `temeToItrf` (it could not at 1e-4 m), the velocity formula, the two-term TDB − TT | S20 amendment 8; S20-wave1 Tasks 2 and 3 |
| `pf11_chain_choice.py` | why PF-11 uses the IAU 2000B chain: it is within 1.1 mas of the full IAU 2006/2000A chain, where the 1976/1980 chain is 0.05 to 0.12 arcsecond off; and the planned TEME is within 0.6 mas of Skyfield's | S20 amendments 1 and 2 |
| `pf10_roundtrip_precheck.py` | the round trip UTC→TAI→UTC by the work plan's one correction pass, beside every step of TAI − UTC from 1961 to 2017: within 1e-11 s at the leap seconds, up to 3.2e-9 s in the seconds before a step of the drift table | S20 amendment 10; S20-wave1 Task 2 |
| `pf11_ut1_precheck.py` | which UT1 the frames fixture must use: ERFA's `utcut1` and this base's UTC + dut1 agree from 1972 on and differ by up to 2.3 ms at the fixture's two drift-year instants | S20 amendment 12; S20-wave1 Task 3 |
| `pf11_roundtrip_precheck.py` | what a state's round trip GCRF→ITRF→GCRF leaves on ERFA's own matrices (8.5e-9 m, 1.0e-11 m/s at orbital speed), and the velocity formula for a moving point (5.5e-5 m/s) | S20 amendment 12; S20-wave1 Task 3 |
| `pf13_gravity_precheck.py` | PF-13's bounds before the work: a Cunningham recursion in doubles against a 40-digit evaluation of EGM2008 to degree and order 20 (1.1e-15), the spin axis, a field cut at each degree, the potential, J2 and J2 to J4 against the app's two closed forms (5.1e-16, 6.5e-16), the numerical gradient and divergence, and what the bound cannot see | S20 amendment 14; S20-wave2 Task 1 |
| `pf14_sun_moon_precheck.py` | which series for the Sun and the Moon: ERFA `moon98` and `plan94` against DE421 over 1950 to 2050 (Moon 0.0051°, Sun 0.0022° at worst), and the Sun without the Moon's pull on the Earth (0.0039°) | S20 amendment 14; S20-wave2 Task 2 |
| `pf15_kepler_precheck.py`, `pf15_today_kepler_probe.ts.txt` | a universal-variable Kepler step in doubles against an 80-digit classical solution for every conic (3.2e-6 m with careful Stumpff functions, 2.4e-2 m with the textbook forms); today's fallback for e ≥ 1 (5.8 km in ten minutes); today's elliptic path as e nears 1 (29 m at 1 − e = 1e-6) | S20 amendment 14; S20-wave2 Task 3 |
| `pf15_integrator_precheck.ts.txt` | what today's integrators give against exact solutions: `rk4Step` is fourth order (ratios 16.0 to 16.5), Dormand–Prince answers to its tolerance, and the point-mass step schedule converges at about first order | S20 amendment 14; S20-wave2 Task 3 |
| `pf16_orekit_trial.py` | Orekit 13.1.9 runs here; its EGM2008 field, its Earth-fixed frame, its Sun and Moon against the reference tools the base is held to; the six orbits of the work plan at every level of force model, with the size of each term in position and velocity and the reference's own noise | S20 amendment 14; S20-wave2 Task 4 |
| `pf04_precheck.ts.txt` | PF-04's two suspects with the app's own code: the Lambert rendezvous planned and flown with one J2 flag arrives 15 to 60 km from its target; the station transfer's solver converges on sixteen nominal flights | S20 amendment 14; S20-wave2 Task 6 |

## How to run them

From this folder, with the virtual environment of `../README.md` (Python 3.13 was used) and
Node 22 for the `.mjs` files. Each script's first lines say what it found, on 2026-11-26, on 2026-11-27 for those of the second work plan, or on the date it names;
a run should print the same figures.

    VENV=/path/to/astro-venv/bin/python
    $VENV erfa_inverse_accuracy.py ../geodesy/erfa-geodesy.json    # about 10 s
    $VENV heldout_geodesy.py /tmp/heldout.json                     # writes 4,228 points
    node check_geodesy.mjs "$(git rev-parse --show-toplevel)" /tmp/heldout.json   # ends "all inside the bounds"
    $VENV heldout_time.py /tmp/heldout-time.json                   # a few seconds
    node check_time.mjs "$(git rev-parse --show-toplevel)" /tmp/heldout-time.json   # ends "all inside the bounds"
    $VENV heldout_sun_moon.py /path/to/the/folder/of/de421.bsp /tmp/heldout-sun-moon.json   # about a minute; the kernel as pf14_sun_moon_precheck.py downloads it
    node_modules/.bin/rolldown <an entry that re-exports src/astro/base/sun-moon.ts> --format esm --file /tmp/sun-moon.mjs   # from the repository root (HANDOVER-S20 section 5, trap 9)
    node check_sun_moon.mjs /tmp/sun-moon.mjs /tmp/heldout-sun-moon.json                    # ends "all inside the bounds"
    $VENV heldout_kepler.py /tmp/heldout-kepler.json                 # a few seconds; reads pf15_kepler_precheck.py beside it
    node_modules/.bin/rolldown <an entry that re-exports src/astro/base/kepler.ts> --format esm --file /tmp/kepler.mjs   # from the repository root
    node check_kepler.mjs /tmp/kepler.mjs /tmp/heldout-kepler.json   # ends "all inside the bounds"
    $VENV heldout_gravity.py ../gravity/EGM2008-to-20.gfc /tmp/heldout-gravity.json   # a few seconds; reads pf13_gravity_precheck.py beside it
    node_modules/.bin/rolldown <an entry that re-exports src/astro/base/gravity.ts and egm2008-20.ts> --format esm --file /tmp/gravity.mjs   # from the repository root
    node check_gravity.mjs /tmp/gravity.mjs /tmp/heldout-gravity.json   # ends "all inside the bounds"
    node_modules/.bin/rolldown <an entry that re-exports the ten names pf16_gate_integration.mjs lists in its first lines> --format esm --file /tmp/base.mjs   # from the repository root
    node pf16_gate_integration.mjs /tmp/base.mjs ../trajectories          # about 30 s; one table, every row "yes"
    node_modules/.bin/rolldown <an entry that re-exports the names wo_before_measure.mjs lists in its first lines> --format esm --file /tmp/app.mjs   # from the repository root
    node wo_before_measure.mjs /tmp/app.mjs ../trajectories               # about 6 s; first line ends "all bit-identical"
    # wo-integrator/: make the two bundles lib.mjs names in its first lines, in that folder, then from that folder:
    node verify.mjs                                                # under a second: the order conditions and the orders shown
    node sweep.mjs station B /tmp/station-B.json --env=both --runs=1 --only=dop853   # one row; run_all.sh does all 24 with every method (about half an hour)
    # wo-eg/: make base-bundle.mjs there as wo-integrator/lib.mjs says, mkdir rows, then node run.mjs station G (about 10 s) or node run_all.mjs (a few minutes); node tables.mjs
    # wo-lifetimes/: from that folder, node build.mjs (writes the .ts files and two bundles), mkdir parts,
    node offsets.mjs bundle-variant.mjs ../../trajectories          # about 2 s: the offsets of D-41 and the Moon's GM against PF-16's rows
    node run.mjs identity M14,C02                                  # about 1 minute: the variant copies give today's results bit for bit
    # node run.mjs <proofs|today|noise|variants-mean|variants-cowell|cowell-after> [cases]; node merge.mjs; node tables.mjs: all of it takes about an hour. Delete what build.mjs and run.mjs wrote.
    $VENV pf15_fix_precheck.py                                     # a second
    $VENV pf10_pf11_prechecks.py                                   # about 1 minute
    $VENV pf10_roundtrip_precheck.py                               # about 5 s
    $VENV pf11_ut1_precheck.py                                    # a second
    $VENV pf11_roundtrip_precheck.py                              # about two minutes
    $VENV pf11_chain_choice.py                                     # a few seconds; Skyfield's bundled timescale, no download
    $VENV pf13_gravity_precheck.py head.gfc                        # about 20 s; head.gfc is the first 60 kB of EGM2008.gfc (the script's first lines give the command)
    $VENV pf14_sun_moon_precheck.py                                # about a minute; downloads de421.bsp (17 MB) to the current folder
    $VENV pf15_kepler_precheck.py                                  # about 20 s
    OREKIT=/path/to/orekit-venv/bin/python                         # orekit_jpype 13.1.9.0 with the pins of ../requirements.txt, and Java 17 or later
    $OREKIT pf16_orekit_trial.py orekit-data-main.zip head.gfc /tmp/orekit-scratch   # about 20 s; the archive of orekit-data at the commit the script names

The three `.ts.txt` files are scratch tests of the app's own code, kept as text so that no suite picks
them up. Their first lines say how to run one: copy it to `tests/` under a `.test.ts` name, run that one
file with vitest, delete the copy.

A held-out set is useful only while the writers of a module have not seen it. For a new
module the orchestrating session writes a new one and commits it after the package merges.

`af-c1/` (2026-12-02, the audit follow-up, plan S20-audit-followup §3.1): `c1_precheck.test.ts.txt` measures the lifetime of a 400 km orbit at four inclinations by the Cowell method, by the mean method as it is, from numerically averaged elements, and with J2's short-period radius in the drag and a midpoint step; `c1_precheck.out.txt` is its output on main at `4f8c52f7`, with a third case of e = 0.02; `field_probe.out.txt` records that orbit's Cowell lifetime with the field cut at degree 2, 3, 4 and 20 (J3 carries about nine tenths of what the field beyond J2 does to it). The script's header says how to run it.

`af-i1/` (2026-12-02, plan S20-audit-followup §2, the amendment to I1): the Cowell core's two-body error after twelve hours at eight tolerances, with its radial and along-track parts and the steps taken. The along-track error changes sign between 1e-7 and 1e-9, which is why the ratio of the case in `tests/integrator-convergence.test.ts` is taken from 1e-10 to 1e-12.
