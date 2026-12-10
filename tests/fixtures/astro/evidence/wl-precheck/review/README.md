# W-L pre-checks A and B: two measurements made in their review

Made on 2026-12-05/06 by the independent review of [`W-L-precheck-A.md`](../../../../../../docs/development/reports/W-L-precheck-A.md)
and [`W-L-precheck-B.md`](../../../../../../docs/development/reports/W-L-precheck-B.md), against main `c27b3754`. `<tree>` is a
detached worktree of `c27b3754` outside the repository with `node_modules` linked from the main checkout
(`git -C <repo> worktree add --detach <tree> c27b3754`; `ln -s <repo>/node_modules <tree>/node_modules`; removed
afterwards). `<wl>` is a checkout of the repository, read only (PF-13's field script and the EGM2008 file). `<b>` is
`tests/fixtures/astro/evidence/wl-precheck/b/` (its `probe_B.json` and `coast_ref.json`). Python 3.13 with pyerfa 2.0.1.5,
SciPy 1.18.1, NumPy 2.5.3 and mpmath 1.4.1; Node v22.23.5, tsx 4.23.15.

| File | What it checks | Command | Output |
|---|---|---|---|
| `axis_check.ts.txt` | `astro-wl: the contact` (i), the axis check \|axis × `earth.vertical`\| ≤ 1e-11: a correctly placed stack (axis on the ellipsoid normal through `targetAttitude`'s quaternion, the vertical at its CG 28.701 m up) and a stack levelled on the radial, at the 20 sites | copy to `<tree>/wlprobe/axis_check.ts`; from `<tree>`: `npx tsx wlprobe/axis_check.ts > axis_check.txt` (under a second) | `axis_check.txt`: correct stack at most 4.61e-16; levelled on the radial at least 6.087e-4 (Kourou) |
| `tol_check.py` | `astro-wl: the gates' measure`, the clause "a test that passes its own `timeToleranceS` takes that as the bound": the stand-in's `nextApsis` at stepS 10 s with tolerances 1e-5 to 1e-7 s against the DOP853 apsis times (coast_ref.py's field, RK4 and search, copied unchanged) | `PYTHONDONTWRITEBYTECODE=1 python3 tol_check.py <b>/probe_B.json <wl> <b>/coast_ref.json > tol_check.txt` (about 17 s) | `tol_check.txt`: at 1e-6 s the periapsis is 9.15e-7 s off (0.91 of the tolerance), at 1e-7 s 1.03e-6 s off (10.3 times): RK4's root shift at 10 s, about 1e-6 s, is a floor |
