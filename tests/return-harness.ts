/**
 * One mission flown with a recovery plan until every recovered body is down,
 * for the return tests (tests/recovery-return.test.ts,
 * tests/rigid-return.test.ts, tests/heavy/falcon-heavy-returns.test.ts).
 *
 * Every one of them also holds the nose still at the separations. The kick that brings a booster home is narrower than the
 * one the ascent alone would fly, and until December 2026 these flights swung by 24 to 26° in the point mass and 50 to 65°
 * in six-DOF where the first stage let go.
 */
import { expect } from 'vitest';
import { Simulation } from '../src/physics/simulation';
import { vehicleById } from '../src/data/vehicles';
import { DEFAULT_FAILURE, guidanceForVehicle } from '../src/physics/defaults';
import { defaultDynamics } from '../src/physics/rigid/config';
import type { MissionConfig, RecoveryPlan, VehicleSpec } from '../src/types';
import { NoseWatch } from './nose-swing';

export function flyWithReturns(p: {
  vehicleId: string; siteId?: string; payload: number; orbit: MissionConfig['orbit']; plan?: RecoveryPlan;
  model: 'pointMass' | 'sixDof'; tMax?: number;
  /** the catalogue vehicle with other figures of its own */
  change?: Partial<VehicleSpec>;
  /** longest step to take, s (a probe sampling the flight finely) */
  maxDt?: number;
}): Simulation {
  const spec = { ...vehicleById(p.vehicleId), ...p.change };
  const dynamics = p.model === 'sixDof' ? defaultDynamics(p.vehicleId) : undefined;
  const sim = new Simulation({
    vehicleId: p.vehicleId, ...(p.change ? { vehicleSpec: spec } : {}), satelliteId: 'cubesats', siteId: p.siteId ?? 'cape', orbit: p.orbit,
    launchTime: new Date('2026-09-22T15:00:00Z'), payloadMassOverride: p.payload,
    guidance: guidanceForVehicle(spec, undefined, dynamics?.model), guidanceResolved: true,
    failure: { ...DEFAULT_FAILURE }, boosterRecovery: true, recoveryPlan: p.plan, ...(dynamics ? { dynamics } : {}),
  }, { headless: true });
  const tMax = p.tMax ?? 1200, nose = new NoseWatch(sim);
  while (sim.state.t < tMax && !sim.isFailed()) {
    sim.step(Math.min(p.maxDt ?? Infinity, sim.suggestedDt()));
    nose.sample();
    const returning = sim.debris.filter((d) => d.recovery);
    if (returning.length && returning.every((d) => !d.alive) && sim.state.t > 300) break;
  }
  for (const s of nose.swings()) expect(s.deg, `the nose falls and rises around ${s.separation} at T+${s.at.toFixed(1)} s`).toBeLessThan(5);
  return sim;
}
