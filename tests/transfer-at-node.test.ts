import '../src/physics/flight-data';
import { describe, expect, it } from 'vitest';
import { orbitById } from '../src/data/orbits';
import { vehicleById } from '../src/data/vehicles';
import { missesTarget } from '../src/physics/autotune';
import { DEFAULT_FAILURE, guidanceForVehicle } from '../src/physics/defaults';
import { LONGEST_MISSION } from '../src/physics/mission';
import { Simulation } from '../src/physics/simulation';
import { watchMissionSettings } from '../src/ui/watch-missions';
import type { MissionConfig } from '../src/types';
import { LAUNCH_TIME } from './fleet-harness';

/**
 * Transfers to geostationary orbit from a round parking orbit (docs/VALIDATION.md, F18). The plane is turned at the apoapsis,
 * so the transfer has to start at a node. Until 2026-12-25 the burn on a round orbit was lit at once: Angara-A5's and Proton-M's
 * where the ascent had ended, Atlas V's trim before its second plane change. These flights finished 20 to 31 degrees off the plane. The scheduling itself is in tests/rigid-burn-alignment.test.ts.
 */
function fly(orbit: string, vehicleId: string, siteId: string, payloadMassOverride: number, over: Partial<MissionConfig> = {}) {
  const sim = new Simulation({
    vehicleId, siteId, satelliteId: 'cubesats', orbit: orbitById(orbit), launchTime: LAUNCH_TIME, payloadMassOverride,
    guidance: guidanceForVehicle(vehicleById(vehicleId), undefined, 'pointMass', payloadMassOverride), guidanceResolved: true,
    failure: { ...DEFAULT_FAILURE }, boosterRecovery: false, dynamics: { model: 'pointMass', wind: 'calm', seed: 0 }, ...over,
  }, { headless: true, equations: false });
  let guard = 0;
  while (!sim.done && !sim.isFailed() && sim.state.t < LONGEST_MISSION && guard++ < 400000) {
    sim.step(sim.suggestedDt());
    if (sim.events.some((e) => e.key === 'evt.targetOrbit' || e.key === 'evt.offTargetOrbit')) break;
  }
  return { reached: sim.events.some((e) => e.key === 'evt.targetOrbit'), el: sim.state.elements, t: sim.state.t,
    burns: sim.events.filter((e) => e.key === 'evt.burnStart').length, tanks: sim.events.filter((e) => e.key === 'evt.tankSep').length, dv: sim.vehicle.deltaVRemaining() };
}

const flyToGeo = (vehicleId: string, siteId: string, payloadMassOverride: number, over: Partial<MissionConfig> = {}) => fly('geo', vehicleId, siteId, payloadMassOverride, over);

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

  // ILS's Proton Mission Planner's Guide (Rev. 7, 2009): tables 2.2-1, F.2-1 and F.3-1. A tenth over each is out of reach (docs/VALIDATION.md F21)
  it.each([['gto', 4120, 35786, 23.2, 6150, 1.1], ['gto', 2175, 35786, 31.1, 6920, 1.1], ['gto', 20000, 20000, 51.5, 5843, 1.1], ['gto', 27000, 44572, 55, 5150, 1.1]] as const)(
    'Proton-M with its published payload to %s %i x %i km at %f deg, %i kg, and not with a tenth more', (id, pe, ap, inclination, kg, over) => {
      const orbit = { ...orbitById(id), perigee: pe * 1e3, apogee: ap * 1e3, inclination, raanMode: 'free' as const };
      expect(fly(id, 'protonm', 'baikonur', kg, { orbit }).reached).toBe(true);
      expect(fly(id, 'protonm', 'baikonur', kg * over, { orbit }).reached).toBe(false);
    });

  // The trim that waits for the node leaves the apoapsis 5 degrees off the other node; the plane was then turned there, 2.5 degrees short, and a third burn six hours later took what was left
  it('turns the plane of Long March 3B/E in one burn after its trim', () => {
    const { reached, t, burns, dv } = flyToGeo('longmarch3be', 'xichang', 1700);
    expect(reached).toBe(true);
    expect(burns).toBe(4);
    expect(t).toBeLessThan(24 * 3600);
    expect(dv).toBeGreaterThan(100);
  });

  // 541 km round, 9 km short of the shell: a trim that waited for the node from there came to it with an osculating apoapsis of 566 km, cut off at once, and the mission ended 10 degrees off its plane
  it('does not wait with a trim that leaves the orbit round: Soyuz-2.1b from Plesetsk to the 53 degree shell', () => {
    const { reached, el, dv } = fly('starlink', 'soyuz21b', 'plesetsk', 3100);
    expect(reached).toBe(true);
    expect(el.i * 180 / Math.PI).toBeCloseTo(53, 0);
    expect(dv).toBeGreaterThan(400); // over 1 000 while the third stage burnt 2.6 t more than the real one (F22)
  });

  // 550 km round but for the field, which moves the next apex by more than the trim: no speed puts it on the target. Or the plane change is flown at the top of that orbit, far from a node, twice, to no effect.
  // The mission ended there either way, 8 to 11 degrees off its plane with 1.6 to 4 km/s left (docs/VALIDATION.md, F22)
  it.each([['a trim with no solution', 'starlink', 2950, 53], ['a trim with no solution', 'iss', 2600, 51.6], ['a top far from the nodes', 'starlink', 1210, 53]] as const)(
    'goes on to the plane change after %s: Soyuz-2.1b from Plesetsk to %s with %i kg', (_why, orbit, kg, inclination) => {
      const { reached, el } = fly(orbit, 'soyuz21b', 'plesetsk', kg, { orbit: { ...orbitById(orbit), raanMode: 'free' }, launchTime: new Date(Date.UTC(2026, 8, 15, 12)) });
      expect(reached).toBe(true);
      expect(Math.abs(el.i * 180 / Math.PI - inclination)).toBeLessThan(0.2);
    });

  it('goes on to the plane change after a trim that found nothing to do: Angara-A5 to the plane of the ISS', () => {
    const { reached, el } = fly('iss', 'angaraa5', 'plesetsk', 5145, { orbit: { ...orbitById('iss'), raanMode: 'free' } });
    expect(reached).toBe(true);
    expect(el.i * 180 / Math.PI).toBeCloseTo(51.6, 0);
  });
});

// the longest: an inert payload that the upper stage takes all the way, and a satellite that does the last of it on its own 490 N engine
it.each([['angaraa5', 'vostochny', 'cubesats', 1700, 39], ['angaraa5', 'plesetsk', 'comsat', 5500, 73], ['protonm', 'baikonur', 'comsat', 5500, 50]] as const)('%s from %s with %s, %i kg, ends within the time a flight is followed', (vehicle, site, satelliteId, kg, hours) => {
  const { reached, t } = flyToGeo(vehicle, site, kg, { satelliteId });
  expect(reached).toBe(true);
  expect(t).toBeGreaterThan(hours * 3600);
  expect(t).toBeLessThan(0.9 * LONGEST_MISSION);
}, 30_000); // 5.2 s on a slow CI runner

it('the check behind "the standard ascent misses this orbit" follows a mission to its end', () => {
  const mission = (payloadMassOverride: number, vehicleId = 'h3', siteId = 'tanegashima', orbit = 'geo'): MissionConfig => ({
    vehicleId, siteId, satelliteId: 'cubesats', orbit: { ...orbitById(orbit) }, launchTime: LAUNCH_TIME, payloadMassOverride,
    guidance: guidanceForVehicle(vehicleById(vehicleId), undefined, 'sixDof', payloadMassOverride), guidanceResolved: true,
    failure: { ...DEFAULT_FAILURE, mode: 'engineOut' }, boosterRecovery: false, dynamics: { model: 'sixDof', wind: 'shear', seed: 0 },
  });
  // on its orbit 23 hours after launch: six hours after it the flight is still coasting, its plane not yet turned
  expect(missesTarget(mission(2000))).toBe(false);
  expect(missesTarget(mission(5000))).toBe(true);
  // on the guidance of the point mass it flies: Angara-A5's kick for six-DOF is twice as wide, and a point mass breaks up on it
  expect(missesTarget(mission(2600, 'angaraa5', 'plesetsk', 'gto'))).toBe(false);
}, 30_000);
