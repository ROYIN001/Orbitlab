import { describe, expect, it } from 'vitest';
import { Simulation } from '../src/physics/simulation';
import { launchWindows } from '../src/physics/mission';
import { DEFAULT_FAILURE, guidanceForVehicle } from '../src/physics/defaults';
import { orbitById } from '../src/data/orbits';
import { siteById } from '../src/data/sites';
import { vehicleById } from '../src/data/vehicles';
import { DEG } from '../src/physics/constants';
import FLIGHT from './fixtures/r7-flight.json';

/**
 * The mission that the browser journey r7-cross-system reviews, launches and hands to Orbit (tests/browser/journeys/r7-cross-system.mjs).
 * The journey runs on Pages only, after a merge: on 2026-12-31 lighter stages took its spacecraft past what the rocket lifts, and
 * the site was not published. Flown here, a change of the rocket shows in its own pull request.
 */
describe('the flight of the browser journey r7-cross-system', () => {
  const spec = vehicleById(FLIGHT.rocket), site = siteById(FLIGHT.site), orbit = { ...orbitById(FLIGHT.orbit) };
  const fly = (satelliteId: string, kg: number, launchTime: Date) => {
    const sim = new Simulation({
      vehicleId: spec.id, siteId: site.id, satelliteId, orbit, launchTime, payloadMassOverride: kg,
      guidance: guidanceForVehicle(spec, undefined, 'pointMass', kg), guidanceResolved: true,
      failure: { ...DEFAULT_FAILURE }, boosterRecovery: false,
    }, { headless: true });
    const outcome = () => sim.events.find((e) => e.key === 'evt.targetOrbit' || e.key === 'evt.offTargetOrbit' || e.severity === 'fail');
    for (let step = 0; !sim.done && !outcome() && sim.state.t < 12_000 && step < 200_000; step++) sim.step(sim.suggestedDt());
    return { sim, outcome: outcome()?.key };
  };

  it('brings the reviewed payload to the station\'s orbit in a window', () => {
    const [window] = launchWindows(orbit, site, new Date(`${FLIGHT.offWindow}:00Z`), 1);
    expect(fly('cubesats', FLIGHT.reviewKg, window!.time).outcome).toBe('evt.targetOrbit');
  });

  it('leaves the crewed spacecraft off its plane only, with some of its own propellant used', () => {
    const { sim, outcome } = fly('crew', FLIGHT.crewKg, new Date(`${FLIGHT.offWindow}:00Z`));
    expect(outcome).toBe('evt.offTargetOrbit');
    const own = sim.vehicle.stages.find((stage) => stage.spec.isSpacecraft)!;
    expect(own.propellant).toBeGreaterThan(0.2 * own.spec.propellantMass);
    expect(own.propellant).toBeLessThan(0.9 * own.spec.propellantMass);
    const el = sim.state.elements;
    expect(Math.abs(el.i - Number(orbit.inclination) * DEG)).toBeLessThan(0.2 * DEG);
    expect(el.periapsisAlt).toBeGreaterThan(orbit.perigee - 10e3);
    expect(el.apoapsisAlt).toBeLessThan(orbit.apogee + 10e3);
  });
});
