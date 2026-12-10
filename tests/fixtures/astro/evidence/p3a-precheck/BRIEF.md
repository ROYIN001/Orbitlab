# Common rules for the four pre-checks (read first)

You are making a measurement for a work plan. You are NOT implementing anything in the product.

## Hard limits
- Do not create, change or delete any file inside <repository>. Read only there. Do not use git. Push nothing.
- Work only in your own folder under <scratch>/p3a/ (named in your brief).
- Do not pip-install into <scratch>/env. If you truly need another package, make a venv inside your own folder and record `pip freeze`.

## What a pre-check is (the repository's rule, docs/development/HANDOVER-S20.md section 5, rule 1)
Before a package is dispatched, every bound its tests will use is checked with reference tools only, because three kinds of
ill-posed bound were found in earlier plans: below what a double can carry; tighter than the reference itself; tighter than
the present code it is compared with. For each bound answer: (1) the size of the quantity and one step of a double there;
(2) how accurate the reference is, measured against something better (many-digit arithmetic, a closed form, an exact
invariant); (3) what a CORRECT implementation in IEEE doubles leaves (write that implementation yourself in plain Python
floats, or in JavaScript run by Node, as reference-side scratch code: it is a measuring device, not the product);
(4) a margin: propose the bound clear of rounding (ten times the measured worst or more) and not looser than it needs to be;
(5) a WRONG implementation the bound must catch: make at least the deliberately wrong variants your brief names, run them,
and show the proposed bound fails them. A bound that a wrong variant passes is a defect: say so and propose another form.
Also: every prose claim in the interface text given to you is a claim to check (rule 9). If the interface text is wrong,
ambiguous or cannot be met, say exactly where; propose the corrected sentence. Do not silently fix it.

## Tools that exist
- Pinned Python: <scratch>/env/bin/python (3.13; numpy 2.5.5, mpmath 1.4.1, pyerfa 2.0.1.5,
  skyfield 1.55, sgp4 2.27, jplephem 2.24, orekit_jpype 13.1.9.0 with jpype1 1.7.1). Java 21 is on the path (it prints two
  "Picked up ..." lines on stderr: filter them from kept output). No scipy.
- Orekit 13.1.9 set up exactly as the project's reference trajectories use it: import the module
  <repository>/tests/fixtures/astro/evidence/p3-precheck/ok.py (put that folder on PYTHONPATH; it needs the
  environment variables P3_DATA=<scratch>/orekit-data.zip and P3_OUT=<a folder of yours>).
  It gives gcrf, itrf, utc, tt, t0, earth, GM, orbit(), cart(), pv6(), propagator(), levels(), mat() and the usual imports.
  Other scripts in that folder show working calls (stm.py, cov.py, od.py, burn.py, ccsds.py).
- The product's existing base (already merged, tested, you may RUN it and read it, never edit it): <repository>/src/astro/base/
  (time.ts, frames.ts, geodesy.ts, kepler.ts, gravity.ts, sun-moon.ts). Node v22 cannot import these directly (extension-less
  imports): bundle first with the repository's rolldown, as
  <repository>/tests/fixtures/astro/evidence/p3-precheck/node/build.mjs does (write the bundle into your own folder).
- Many-digit Lambert solver and Kepler steps (mpmath): <repository>/tests/fixtures/astro/evidence/p3-precheck/lambert/
  (mp_lambert.py, mp_kepler.py, common.py, make_cases.py, run_mp.py). You may import and reuse them.
- Earlier pre-check scripts of the same track, as models of form: <repository>/tests/fixtures/astro/evidence/ (README.md there).

## How to leave your work
- Every script in your folder; no absolute path inside a script: take the repository root from the environment variable
  P3_REPO (=<repository>), a scratch output folder from P3_OUT, the Orekit data archive from P3_DATA.
- Keep each script's standard output as raw/<name>.txt (plain text, small). Large intermediate files go to P3_OUT, not raw/.
- Seeds: 20261209 for any seeded sample; say which generator.
- A README.md in your folder: one table, script -> what it shows -> command -> output file.
- Units: metres, seconds, radians, m^3/s^2; a vector is {x, y, z}; a two-part Julian date is {a, b}.
- "Within x m" of a vector means the length of the difference.

## What to hand back (your final message)
Plain prose under 700 words plus tables. For each proposed bound: the case, the quantity's size, the double's step, the
reference's own accuracy and how you measured it, the measured worst of your correct double implementation, the proposed
bound and its margin, and which wrong variants it catches (measured). Then: every place the interface text was wrong or
unclear, with the corrected sentence; what you did NOT check; anything that did not run, with the error. Do not round a
failure into a success. If something was not run, write "not run".
