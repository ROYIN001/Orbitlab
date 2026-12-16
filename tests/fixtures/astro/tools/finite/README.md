# OE-4 independent references

Reproduce on Python 3.12 with OpenJDK 21 from the repository root.
This uses [the PF-16 versions](../../trajectories/requirements-orekit.txt)
and [the pre-check's reference environment](../../evidence/p3-precheck/ok.py).
Keep the archive and temporary files outside the repository.

```sh
work=$(mktemp -d)
python -m venv "$work/python"
"$work/python/bin/python" -m pip install -r tests/fixtures/astro/trajectories/requirements-orekit.txt
C=2d6edc9118983d95c51303df05db16ada90b7ee2
curl -fL -o "$work/data.zip" "https://gitlab.orekit.org/orekit/orekit-data/-/archive/$C/orekit-data-$C.zip"
export P3_DATA="$work/data.zip" P3_OUT="$work/out" PYTHONDONTWRITEBYTECODE=1 OPENBLAS_NUM_THREADS=1
dir=tests/fixtures/astro/tools/finite
"$work/python/bin/python" "$dir/make_oe4.py" > "$work/oe4.json"
diff "$dir/oe4.json" "$work/oe4.json"
```

All inputs are SI. Orekit uses 2024-03-20 at noon UTC (JD 2460390),
GCRF and its own IERS table. The EGM2008 field and coefficients are
pinned by the pre-check. Arc boundaries, including the backward
coast to the burn centre, are exact dates. Check the end mass against
linear flow. The separate short-burn approximation uses 60 digits.
The secular model rotates an eccentricity triad with SciPy, using
Brent's method for the eccentric anomaly and MINPACK for the two-point
problem. It needs no Lambert starting velocity. For GTO, construct the
apogee sequence with vis-viva, propagate backwards from apogee on the
planner orbit to ignition and shoot the two outer commanded vectors by
MINPACK with numerical integration. Verify with a different integrator
(RK45). Last bits can differ across math libraries.

See [the brief](../../../../../docs/development/plan/S20-3B-OE4.md)
for the scope of the published cases and the predeclared limits.
The 480 km example uses the constants of the companion calculation.
GTO is a separately specified experiment. The off-path digest test
contains the generator of the three pre-change digests. Run its code
against the base to repeat those numbers (Node 22.23.3).
