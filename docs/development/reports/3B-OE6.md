# OE-6 · Relative motion

## Try the same orbit with two linear models

Choose Orbit → Engineer → Maneuvers → **Relative motion → Ellipse**.
Two spacecraft start at perigee. One is 10 m above the other with zero
relative velocity in the rotating frame. The reference perigee is 400 km,
eccentricity is 0.1 and period T is 6,504.482 s. At ¼ T the two-body
separation is 67.400 m. Switch from **YA · elliptic** to **CW · assume
circular** at the same instant. The dashed prediction changes while
the solid path and the physical separation stay fixed.

| Time | YA position difference | CW position difference |
|---|---:|---:|
| ¼ T | < 1 mm | 15.478 m |
| T | 20.3 mm | 163.284 m |
| 5 T | 490.1 mm | 816.419 m |

In the circular **10 m higher** case the two linear models coincide.
After one period their position differs from the two-body prediction by
11.0 mm. Change the initial offset to 1 km. The difference is now
109.669 m. A small initial separation alone cannot tell you how long
the approximation will hold.

## What the tool computes

- A reference state and a second state in Earth-centred inertial space
  define the rotating R/S/W coordinates. R points out, W follows the
  reference angular momentum and S = W × R. The relative velocity is
  the inertial difference minus ω × Δr, resolved along R/S/W. Omitting
  the rotation would give a different starting orbit for the second
  craft. An absolute orientation and calendar epoch are unnecessary
  for this central-force experiment.
- [E-2](P3-E2-relative.md) supplies the two linear transition matrices
  and `relativeKepler`. The latter propagates the two orbits separately
  under point-mass gravity. The linear comparison uses Clohessy–Wiltshire
  for a circle and Yamanaka–Ankersen for an ellipse. For e > 0 the
  optional CW comparison assumes a circle with the **same period**.
  See [the derivation and references](../plan/S20-phase3-3A.md#task-3-relative-motion-p3-e2-for-oe-6).
- Earth's gravitational parameter is 398600441800000 m³/s². Heights
  use a sphere of radius 6,378,137 m. Enter 200–35,786 km at perigee,
  e from 0 to 0.7, starting true anomaly from 0° to 360° and ¼–5 turns
  in quarter turns. Each initial position and rate component is limited
  to ±10 km and ±10 m/s. The complete osculating orbit of the second
  craft must have perigee at or above 120 km, even if the displayed
  interval misses perigee. The threshold is a modelling choice. It
  does not establish operational clearance.
- The worker evaluates each time from the initial state at intervals of
  T/720. The plots connect samples. The cursor selects a computed state.
  The three plane projections use equal scales. Position histories can
  use different scales. The displayed difference is the Euclidean norm
  of all three position residuals. The maximum is over the samples only.
  Differences below 1 mm use a reporting floor because the two Kepler
  positions are subtracted after propagation.
- Both solutions omit oblateness, drag, other bodies, thrust and
  navigation uncertainty. Large offsets and long spans can put the
  linearized solution far outside its useful range. The result measures
  model disagreement. It is not a forecast of real flight accuracy.

## Verification

The [brief](../plan/S20-3B-OE6.md) records the numerical bounds,
[reference generator](../../../tests/fixtures/astro/tools/relative/make_oe6_fixture.py)
and initial probe. The generator propagates the two ellipses using
eccentric anomaly and differentiates the complete relative solution
in the direction of the input vector. None of the application's
transition matrix formulas enter that calculation. The check covers
84 sample times across twelve initial states and all six components
of each of the three results. The 80-digit and 110-digit reference
calculations agreed to within 7.45 × 10⁻³⁵ in all components.

The [tests](../../../tests/oe6.test.ts) failed first on the missing
job. All 19 passed with the job in place. In a separate copy substituting
CW for YA failed nine tests, including all eight non-circular reference
cases (3–6 and 8–11, zero-based). The four circular cases passed. The
original module was restored and compared byte for byte. The existing
E-2 tests also passed all 15 cases.

## Integration and size

[The owner's decisions](../../DECISIONS.md#s20-phase-3b-oe-6-15-december-2026)
followed “เริ่มงาน OE‑6 ตามแผน” on 15 December 2026. After the prototype the
owner answered “อนุมัติร่างและการย่อตารางตามที่เสนอ” and
“เปิด PR ให้เอเจนต์อิสระ 2 คนตรวจ รัน CI และ Heavy + Fleet หนึ่งรอบ รวมเมื่อผ่านครบ แล้วติดตาม Pages”.

The experiment uses the shared Orbit tools worker and opens on demand.
It does not set the planner's mode, inputs or spacecraft. No Launch
source, flight record, snapshot or dependency changes. For D-25, the
change exceeds 400 lines so the worker, acceptance reference, display
and three translations can be checked together. The build change keeps
the whole feature within existing D-38 ceilings.

The build packs the standard magnitude table using the existing signed
difference codec. Source data stay as supplied. The trial build reduced
the generated module from 37,452 to 7,143 bytes. The source credit,
catalogue keys and all 3,166 values matched. Unsupported inputs retain
the ordinary Vite JSON module.

Local production builds with committed data in decimal kB follow.
The initial page still references 41 files. The panel and the new
engine stay outside that set.

| Group | Base 0fedd1bf | Trial | Ceiling |
|---|---:|---:|---:|
| Initial including HTML | 3,894.3 | 3,894.9 | |
| Initial gzip | 1,207.1 | 1,207.4 | |
| Initial Brotli | 997.7 | 998.2 | |
| Orbit tools worker entry | 3.568 | 3.660 | 5 |
| Other chunks | 2,398.6 | 2,404.8 | 2,410 |
| Precached code | 11,333.8 | 11,340.5 | 11,362 |
| Entire precache | 12,452.6 | 12,459.2 | 12,706 |

The unconnected calculation in `08a93d39` kept the base D-64 hash
`4fcf1bb3`. The shared worker import changes it, so the release requires
fresh Heavy and Fleet evidence.

## Reproduction

Use Node 22.23.3, `npm ci`, `npm run build` and `npm run budget`.
Regenerate the reference outside CI using Python with mpmath 1.4.1.
Run the following checks from the checkout.

```sh
python tests/fixtures/astro/tools/relative/make_oe6_fixture.py
npm test -- tests/oe6.test.ts tests/oe6-panel.test.ts tests/astro-tools-relative.test.ts
node --test tests/verification/*.test.mjs tests/browser/shard.test.mjs
node tests/browser/run.mjs oe6-relative oe5-lambert
node scripts/verification/d64-hash.mjs HEAD
```
