# An independent reference for the propagator's NRLMSISE-00 drag (PA-R)

Two generators write the two JSON files here; the files are written by the generators only, never by hand. The
plan is [S20-audit-followup.md](../../../../docs/development/plan/S20-audit-followup.md) section 4 (not yet on main when
this package was made); the budget and the reference's own numbers are in
[PA-R-drag-reference.md](../../../../docs/development/reports/PA-R-drag-reference.md); the test is
`tests/astro-propagate-drag.test.ts`.

- `make_msis_density.py` writes `msis-density.json`: NRLMSISE-00's total mass density (GTD7D) at 400 seeded points
  from the NRL Fortran (`pymsis`, version 0) and the C release (`nrlmsise00`), each given the app's input as it is
  (`MsisInput`: day of the year, seconds of the UTC day, geodetic height, latitude and longitude, local solar time
  UT + longitude / 15, F10.7, its average, the daily Ap), the two references' largest mutual difference, the
  bound it gives, two checks of pymsis's conventions, what GTD7 (without the anomalous oxygen) would change, and
  (review round) the Earth-fixed position (pyerfa `gd2gc`) and UTC date of 40 of the points for the input check.
  No argument; about a second.
- `make_drag_trajectories.py` writes `orekit-drag.json`: Orekit 13.1.9 with its `NRLMSISE00` atmosphere at ECSS
  moderate activity, given the app's convention (UTC, `LocalSolarTimeMode.MEAN`, the daily Ap); level H (PF-16's
  level D, the field to degree and order 20 and the Sun and the Moon, with this drag, no radiation pressure) for
  PF-16's `station` and `transfer` over one day from 2024-04-15 12:00 UTC, with level D beside it; the density
  ingredient measured along them; five lifetimes to the app's re-entry line; Orekit's Earth orientation every
  hour for 66 days; the TEME state of each lifetime object as the app defines TEME (pyerfa).

## The environment

As PF-16's ([../trajectories/README.md](../trajectories/README.md)), plus two packages. One environment outside the
repository:

    python3 -m venv pa-r-env
    pa-r-env/bin/pip install -r tests/fixtures/astro/drag/requirements-drag.txt

`requirements-drag.txt` includes `../trajectories/requirements-orekit.txt` (Orekit through `orekit_jpype` 13.1.9.0,
`jpype1` 1.7.1, and through it `../requirements.txt`: pyerfa, numpy and the rest) and pins `pymsis==0.13.0` and
`nrlmsise00==0.1.2`. A Java runtime of version 17 or later must be on the path (Java 21 was used); Python 3.13.

## The data set

The same as PF-16's: `orekit-data` at commit `2d6edc9118983d95c51303df05db16ada90b7ee2`, the archive of that commit
(see [../trajectories/README.md](../trajectories/README.md) for how it is fetched). The generator checks the archive's
comment and the hash of its contents (`4c509a3c…22e5e2`) and stops otherwise. Keep the archive outside the
repository.

## Running them

    pa-r-env/bin/python tests/fixtures/astro/drag/make_msis_density.py
    pa-r-env/bin/python tests/fixtures/astro/drag/make_drag_trajectories.py orekit-data.zip <a scratch folder>

The scratch folder receives the gravity excerpt Orekit reads, as PF-16's generator does. Both write the same bytes
each time on the same machine and archive; `versions.java` and `data.archive` may differ elsewhere.
