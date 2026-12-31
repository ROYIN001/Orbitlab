import type { MissionConfig, OrbitSpec } from '../src/types';
import { orbitById } from '../src/data/orbits';
import { vehicleById } from '../src/data/vehicles';
import { DEFAULT_FAILURE, guidanceForVehicle } from '../src/physics/defaults';
import { Simulation } from '../src/physics/simulation';

/** A mission in the point mass, on the vehicle's own guidance. */
export function mission(vehicleId: string, siteId: string, orbit: Partial<OrbitSpec>, payload: number, more: Partial<MissionConfig> = {}): MissionConfig {
  return {
    vehicleId, siteId, satelliteId: 'earthObs', orbit: { ...orbitById('custom'), raanMode: 'free', ...orbit },
    launchTime: new Date('2026-09-22T18:00:00Z'), payloadMassOverride: payload,
    guidance: guidanceForVehicle(vehicleById(vehicleId)), guidanceResolved: true, failure: { ...DEFAULT_FAILURE },
    boosterRecovery: false, dynamics: { model: 'pointMass', wind: 'calm', seed: 1 }, ...more,
  };
}

/** The flight step by step to its insertion and the end of the tail-off. */
export function toInsertion(cfg: MissionConfig, each?: (sim: Simulation) => void): Simulation {
  const sim = new Simulation(cfg, { headless: true, equations: false });
  while (!sim.done && sim.state.t < 2400 && !sim.events.some((e) => e.key === 'evt.parkingOrbit')) {
    sim.step(sim.suggestedDt());
    each?.(sim);
  }
  while (sim.vehicle.inTransient(sim.state.t)) sim.step(sim.suggestedDt());
  return sim;
}
