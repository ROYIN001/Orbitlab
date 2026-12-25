import '../src/physics/flight-data';
import { describe, expect, it } from 'vitest';
import { orbitById } from '../src/data/orbits';
import { vehicleById } from '../src/data/vehicles';
import { DEFAULT_FAILURE, guidanceForVehicle } from '../src/physics/defaults';
import { Simulation } from '../src/physics/simulation';
import { watchMissionSettings } from '../src/ui/watch-missions';
import type { MissionConfig } from '../src/types';
import { LAUNCH_TIME } from './fleet-harness';

/**
 * Transfers to geostationary orbit from a round parking orbit (docs/VALIDATION.md, F18). The plane is turned at the apoapsis,
 * so the transfer has to start at a node. Until 2026-12-25 the burn on a round orbit was lit at once: Angara-A5's and Proton-M's
 * where the ascent had ended, Atlas V's trim before its second plane change. These flights finished 20 to 31 degrees off the plane. The scheduling itself is in tests/rigid-burn-alignment.test.ts.
 */
function flyToGeo(vehicleId: string, siteId: string, payloadMassOverride: number, over: Partial<MissionConfig> = {}) {
  const sim = new Simulation({
    vehicleId, siteId, satelliteId: 'cubesats', orbit: orbitById('geo'), launchTime: LAUNCH_TIME, payloadMassOverride,
    guidance: guidanceForVehicle(vehicleById(vehicleId), undefined, 'pointMass', payloadMassOverride), guidanceResolved: true,
    failure: { ...DEFAULT_FAILURE }, boosterRecovery: false, dynamics: { model: 'pointMass', wind: 'calm', seed: 0 }, ...over,
  }, { headless: true, equations: false });
  let guard = 0;
  while (!sim.done && !sim.isFailed() && sim.state.t < 48 * 3600 && guard++ < 400000) {
    sim.step(sim.suggestedDt());
    if (sim.events.some((e) => e.key === 'evt.targetOrbit' || e.key === 'evt.offTargetOrbit')) break;
  }
  return { reached: sim.events.some((e) => e.key === 'evt.targetOrbit'), el: sim.state.elements };
}

describe('a transfer that changes the plane, from a round parking orbit', () => {
  it('brings Angara-A5\'s first flight to geostationary orbit, as it is flown in Watch', () => {
    const s = watchMissionSettings('angaraA5Flight1', LAUNCH_TIME);
    const { reached, el } = flyToGeo(s.vehicleId, s.siteId, s.payloadMass!, { satelliteId: s.satelliteId, orbit: s.orbit });
    expect(reached).toBe(true);
    expect(el.i * 180 / Math.PI).toBeLessThan(0.2);
    expect(Math.abs(el.periapsisAlt - 35786e3)).toBeLessThan(150e3);
    expect(Math.abs(el.apoapsisAlt - 35786e3)).toBeLessThan(150e3);
  });

  it.each([['protonm', 'baikonur', 1730], ['atlasv551', 'cape', 2230]] as const)('and %s from %s with %i kg', (vehicle, site, kg) => {
    const { reached, el } = flyToGeo(vehicle, site, kg);
    expect(reached).toBe(true);
    expect(el.i * 180 / Math.PI).toBeLessThan(0.2);
  });
});
