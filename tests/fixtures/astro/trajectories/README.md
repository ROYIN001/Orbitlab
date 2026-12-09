# Reference trajectories from Orekit (PF-16)

`make_trajectories.py` writes the seven JSON files here: `orekit-<name>.json` for each of the six orbits of plan
S20 wave 2, Task 4 (`station`, `sun-synchronous`, `gps`, `geostationary`, `transfer`, `molniya`), and
`orekit-ties.json`, which `tests/astro-trajectories.test.ts` uses to tie the reference to the base's own modules.
The files are written by the script only, never by hand. The report is
[PF-16-trajectories.md](../../../../docs/development/reports/PF-16-trajectories.md).

## The environment

Orekit 13.1.9 runs in Java through the Python package `orekit_jpype` (which carries the Orekit and Hipparchus
jars). A Java runtime of version 17 or later must be on the path; Java 21 (21.0.13.1) and Python 3.13 (3.13.18) were used. Keep the environment, the
data set and the scratch folder outside the repository:

    python3 -m venv pf16-env
    pf16-env/bin/pip install -r tests/fixtures/astro/trajectories/requirements-orekit.txt

`requirements-orekit.txt` pins `orekit_jpype` and `jpype1` and includes the pins of `../requirements.txt`
(pyerfa is used for the dates in two parts).

## The data set

The data set is `orekit-data` at commit `2d6edc9118983d95c51303df05db16ada90b7ee2`, fetched as the archive of
that commit:

    C=2d6edc9118983d95c51303df05db16ada90b7ee2
    curl -L -o orekit-data.zip https://gitlab.orekit.org/orekit/orekit-data/-/archive/$C/orekit-data-$C.zip
    unzip -z orekit-data.zip        # prints the commit id: the archive's comment

The generator checks that the archive's comment is the commit id and stops otherwise. The host builds archives
on request, so the archive's own bytes and SHA-256 are recorded in the fixtures (`data.archive`) but are not
required to match: the archive fetched on 2026-11-28 had 21,179,832 bytes and SHA-256
`70c5b18fd33ac5f7131fd9442863910efb28056ab0b00c7633847e4a474a108c`; the plan records 21,153,768 bytes for the
archive named `orekit-data-main.zip`, whose top folder is named `orekit-data-main` instead of after the commit
(36 characters fewer in each of the 362 entries' two headers: 26,064 bytes). What does not depend on the
packing is `data.contentSha256`: the SHA-256 of the files sorted by path with the top folder removed (for each
file its path, a NUL, its own SHA-256 in hex, a newline). For this commit it is
`4c509a3ce19443585dd1db800a9ba535b2b4423eefa132ae14b73c717322e5e2` (352 files).

**Found on 2026-12-09: that hash does depend on the host.** One of the 352 files, `._version.py`, is marked
`export-subst` in the data set: the host fills in the names of the refs that point at the commit when it builds the
archive. The archive fetched on 2026-12-09 holds `git_refnames = ""` there and its content hash is
`cef4a23d2fd19772525fb1157ff7a1b2bf0b0c3e5db18fcab9e15857cc2ee781`. Orekit does not read that file, and a run of the
generator on that archive gave every state, tie and constant of the seven fixtures unchanged; only this one recorded
line differs. The hash of the other 351 files is `1ab4a0b7d9269a87451fa8910e1e54409e496f59256fb98b3f368f437aeaf5cb`.
The fixtures were not rewritten ([P3-precheck.md](../../../../docs/development/reports/P3-precheck.md) §1).

## Running it

    pf16-env/bin/python tests/fixtures/astro/trajectories/make_trajectories.py orekit-data.zip <a scratch folder>

The scratch folder receives `pf16-gravity/pf16-egm2008-to-20.gfc`: the gravity excerpt of PF-13
(`../gravity/EGM2008-to-20.gfc`, checked by its SHA-256) with `max_degree` rewritten to 20, which is the only
field Orekit is allowed to read. The run takes about 20 s and writes the same bytes each time on the same machine and archive. Elsewhere, `versions.java` and `data.archive` may differ while every number of the trajectories and ties stays the same. It prints the
noise of every trajectory and, for each orbit, the eclipses Orekit's own shadow geometry finds along level E
(a separate run with two `EclipseDetector`s; not stored, because event detection changes the integrator's steps).

## What the files hold

- `orekit-<name>.json`: the versions, the data set, the six elements under `a`, `e`, `i`, `raan`, `argp`, `nu`
  (metres and degrees, the anomaly true, in GCRF with the field's GM), the spacecraft, the ellipsoid and the
  atmosphere, the integrator, and for each level (`A` to `E`, and `F` and `G` for `station` and `transfer`; G is level D with the drag of F and no radiation pressure) the GCRF state
  `[x, y, z, vx, vy, vz]` (m, m/s) at the epoch 2024-03-20 12:00:00 UTC and every 3,600 s to the end of the span,
  with the level's `noise`: the distance between the end states at position tolerances 1e-9 m and 1e-7 m, in
  position and in velocity.
- `orekit-ties.json`: `field` (200 Earth-fixed points and the level-C field's acceleration there), `frames` (73
  hourly instants from the epoch: the UTC date in two parts, UT1 − UTC, the pole, and the GCRF → ITRF matrix,
  row-major, turning GCRF components into ITRF components), `sunMoon` (the TT date in two parts and Orekit's
  geocentric Sun and Moon in GCRF at the same instants), and `constants` (the GM of the Sun and of the Moon, and
  the reference pressure, Sun radius, occulting body and shadow model of the radiation term, each marked as read
  from the objects or quoted from the documentation of the pinned version).
