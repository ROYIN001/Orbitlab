/**
 * `astro-wl: the contact` (plan S20-WL, Task 1; group (b): the six-DOF's contact and the stack on the ellipsoid). At
 * each of the 20 sites of src/data/sites.ts, a six-DOF `Simulation` of `falcon9/leo/50`'s vehicle (tests/fleet-harness.ts's
 * row: its payload, flown by flyCase's configuration from that site), its orbit's inclination set to the site's
 * `minInclination` (retrograde where the site allows only that, as Palmachim's 141.5°):
 *   (i) at the clock's start, T-10 s (simulation.ts:287), the stack's contact,
 *       `rigidContactMetrics(state, snapshot, length, radius, ground, earth, t).clearance`, is 0 ± 1e-5 m, with the
 *       length and the radius formed as simulation.ts:1268-1276 forms them (copied below); and its axis is on the
 *       ellipsoid normal, |axis x earth.vertical(t, s.r)| ≤ 1e-11, s.r the state's position (the centre of mass), the
 *       axis the body x axis of the state's attitude quaternion (not `tiltRad`, whose acos resolves only 2.1e-8 rad);
 *   (ii) stepped from T-10 s to T-8 s, before any engine lights (liquid ignition at T-2.5 s), it logs no break-up.
 * The bounds are set by geometry: a stack placed and levelled correctly shows +5.3e-7 m (the curvature across its 2.6 m
 * radius) and an axis 4.6e-16 off the normal; one levelled on the radial shows -1.58 to -8.73 mm when the contact takes
 * the normal, and an axis at least 6.1e-4 off it (W-L-precheck-B.md section 4 and its review,
 * evidence/wl-precheck/review/axis_check.txt).
 * Today (i) fails (no `earth` argument; the stack on the sphere); (ii) passes, and guards Task 3 (b).
 */
import { describe, expect, it } from 'vitest';
import { Simulation } from '../src/physics/simulation';
import { rigidContactMetrics } from '../src/physics/rigid/debris-runtime';
import { quatRotate } from '../src/physics/rigid/math';
import { cross, norm, sub, v3, type Vec3 } from '../src/physics/vec3';
import { DEFAULT_FAILURE, DEFAULT_GUIDANCE, guidanceForVehicle } from '../src/physics/defaults';
import { orbitById } from '../src/data/orbits';
import { SITES } from '../src/data/sites';
import { VEHICLES } from '../src/data/vehicles';
import type { MissionConfig } from '../src/types';
import { allCases, caseKey, LAUNCH_TIME } from './fleet-harness';

const ROW = allCases().find((c) => caseKey(c) === 'falcon9/leo/50')!;

/** falcon9/leo/50's vehicle and payload from `site`, six-DOF, its orbit at the site's own lowest inclination. */
function stackAt(site: (typeof SITES)[number]): Simulation {
  const spec = VEHICLES.find((v) => v.id === ROW.vehicle)!;
  const cfg: MissionConfig = {
    vehicleId: ROW.vehicle, satelliteId: 'cubesats', siteId: site.id, orbit: { ...orbitById('leo'), inclination: site.minInclination },
    launchTime: LAUNCH_TIME, guidance: guidanceForVehicle(spec, DEFAULT_GUIDANCE, 'sixDof'), guidanceResolved: true,
    failure: { ...DEFAULT_FAILURE }, boosterRecovery: false, payloadMassOverride: ROW.mass,
    dynamics: { model: 'sixDof', wind: 'calm', seed: 1 },
  };
  return new Simulation(cfg, { headless: true });
}

/** The contact of the stack as the flight forms it (simulation.ts:1268-1276, copied), at the flight's Earth and clock. */
function contactOf(sim: Simulation) {
  const s = sim.state, snapshot = sim.rigidRuntime!.snapshot!;
  let radius = sim.satellite.size ? Math.max(sim.satellite.size.width, sim.satellite.size.depth) / 2 : 1;
  for (const stage of sim.vehicle.stages) if (stage.attached) {
    radius = Math.max(radius, stage.spec.diameter / 2);
    for (const booster of stage.boosters) if (booster.attached) radius = Math.max(radius, stage.spec.diameter / 2 + booster.spec.diameter);
  }
  if (sim.vehicle.fairingAttached && sim.vehicleSpec.fairing) radius = Math.max(radius, sim.vehicleSpec.fairing.diameter / 2);
  if (sim.vehicle.payloadAttached && sim.vehicleSpec.exposedPayload) radius = Math.max(radius, sim.vehicleSpec.exposedPayload.diameter / 2);
  return rigidContactMetrics({ r: s.r, v: s.v, attitudeQ: s.rigid!.attitudeQ, omegaBody: s.rigid!.omegaBody },
    { ...snapshot, cg: sub(snapshot.cg, snapshot.activeBase) }, snapshot.aero.referenceLength, radius, (r: Vec3) => sim.groundElevation(r),
    sim.earth, s.t);
}

describe('astro-wl: the contact', () => {
  it('the row and the sites are the ones the case names', () => {
    expect(ROW).toMatchObject({ vehicle: 'falcon9', orbit: 'leo', percent: 50 });
    expect(SITES).toHaveLength(20);
    expect(SITES.find((s) => s.id === 'palmachim')!.minInclination).toBe(141.5);
  });

  it('(i) at T-10 s the stack stands on the ellipsoid: clearance 0 ± 1e-5 m, its axis on the normal within 1e-11', { timeout: 120_000 }, () => {
    const rows: string[] = [];
    for (const site of SITES) {
      const sim = stackAt(site);
      expect(sim.rigidRuntime, site.id).toBeTruthy();
      expect(sim.state.t, site.id).toBe(-10);
      const s = sim.state;
      const clearance = contactOf(sim).clearance;
      const axis = quatRotate(s.rigid!.attitudeQ, v3(1, 0, 0));
      const off = norm(cross(axis, sim.earth.vertical(s.t, s.r)));
      if (!(Math.abs(clearance) <= 1e-5) || !(off <= 1e-11)) rows.push(`${site.id}: clearance ${clearance} m, |axis x vertical| ${off}`);
    }
    expect(rows).toEqual([]);
  });

  it('(ii) stepped from T-10 s to T-8 s, before any engine lights, it logs no break-up', { timeout: 120_000 }, () => {
    const rows: string[] = [];
    for (const site of SITES) {
      const sim = stackAt(site);
      let guard = 0;
      while (sim.state.t < -8 - 1e-9 && guard++ < 10_000) sim.step(Math.min(sim.suggestedDt(), -8 - sim.state.t));
      expect(sim.state.t, site.id).toBeCloseTo(-8, 9);
      const fails = sim.events.filter((e) => e.severity === 'fail').map((e) => e.key);
      if (fails.length || sim.isFailed() || sim.state.status !== 'prelaunch') rows.push(`${site.id}: ${sim.state.status} ${fails.join(', ')}`);
      expect(sim.state.thrust, site.id).toBe(0);
    }
    expect(rows).toEqual([]);
  });
});
