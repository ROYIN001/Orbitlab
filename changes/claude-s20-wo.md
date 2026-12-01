## CHANGELOG

- Orbit (W-O of S20, M-PHYSICS): the Orbit section's propagator now runs on the physics base (`src/astro/propagate/`): a Dormand–Prince 8(7) core, the EGM2008 field to degree and order 20, the base's Sun, Moon, frames and ellipsoid shadow; heights and latitudes of a point are measured on the WGS-84 ellipsoid, with labels that say so. Checked against Orekit's reference trajectories (PF-16); lifetimes move by at most 0.73 %.

## PROGRESS

| W-O (S20, the Orbit side onto the physics base) | Merged, waiting for publish (PR #287, CI run on `66390e1`) | `src/astro/propagate/` replaces `src/physics/propagator/`; the Orbit callers switched; PF-16 rows A–D worst 0.559 of their bounds, E and G 0.010 to 0.275, shadow within 0.08 s of Orekit. Re-record table signed by the owner (2026-11-30 "3.ก"; 2026-12-01 answers 1–7): `ref/propagator.json`, the imager's design re-check recorded as `differs`, activity, power, integrator-convergence and the other rows; a new test of the step-rejection path. Ceilings under D-38: `other chunks` 2279, `precache code` 11223, `precache` 12622, `th-*.js` 765. Heavy and fleet run 46642901056 on `6104d38` green (42 jobs), run again because main's AF-8 changed a D-64 path. Independent review passed after fixes | [re-record table](reports/W-O-rerecord.md) |
