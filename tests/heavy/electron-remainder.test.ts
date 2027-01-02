/**
 * The heaviest of Electron's flights read off its webcasts (docs/VALIDATION.md §3, "Electron against its webcasts"): F34, 224 kg to 600 km from
 * Wallops. With the published remainder left in its first stage it has too little to spare: on the model of 2026-12-28 the six-DOF second stage ran dry a little
 * short of the insertion, the kick stage finished the climb on 120 N and had too little left to raise the perigee, 198 × 362 km. A smaller remainder comes first
 * there, and wherever less than 100 m/s would be left over (`REMAINDER_RESERVE`, src/physics/ascent-design.ts): 3 % of the load on this flight, for 5.
 */
import { expect, it } from 'vitest';
import type { MissionConfig } from '../../src/types';
import { CORE_LEFT } from '../../src/data/insertion-practice';
import { orbitById } from '../../src/data/orbits';
import { vehicleById } from '../../src/data/vehicles';
import { designAscent } from '../../src/physics/ascent-design';
import { DEFAULT_FAILURE, guidanceForVehicle } from '../../src/physics/defaults';
import { defaultDynamics } from '../../src/physics/rigid/config';
import { Simulation } from '../../src/physics/simulation';

it('leaves less in the first stage of a six-DOF Electron whose kick stage could not pay the burns it still owes', () => {
  const cfg: MissionConfig = { vehicleId: 'electron', satelliteId: 'cubesats', siteId: 'wallops', payloadMassOverride: 224,
    orbit: { ...orbitById('custom'), perigee: 600e3, apogee: 600e3, inclination: 44, raanMode: 'free' }, launchTime: new Date('2026-09-22T18:00:00Z'),
    guidance: guidanceForVehicle(vehicleById('electron'), undefined, 'sixDof'), guidanceResolved: true, failure: { ...DEFAULT_FAILURE }, boosterRecovery: false,
    dynamics: { ...defaultDynamics('electron'), model: 'sixDof' } };
  const { config } = designAscent(cfg);
  expect(CORE_LEFT.electron.less).toContain(config!.guidance.design!.coreLeft);
  const sim = new Simulation(config!, { headless: true, equations: false });
  while (!sim.done && !sim.isFailed() && sim.state.t < 12 * 3600) sim.step(sim.suggestedDt());
  expect(sim.events.map((e) => e.key)).toContain('evt.targetOrbit');
}, 1_800_000);
