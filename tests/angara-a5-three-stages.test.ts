/**
 * S20-LV's LV-4: Angara-A5 without an upper stage (docs/VALIDATION.md, F20).
 *
 * No flight and no flight plan of the three stages alone is published, so what is held here is that it is the same rocket
 * as Angara-A5 with its Briz-M, what it carries in the model beside the published payloads, and that the setup panel says
 * the same as the flight. The published payloads chose nothing: the turn rate stands on dispersed flights.
 */
import { describe, expect, it } from 'vitest';
import { missionVerdict } from '../src/ui/panel';
import { orbitById } from '../src/data/orbits';
import { satelliteById } from '../src/data/satellites';
import { siteById } from '../src/data/sites';
import { RATING_ORBITS, vehicleById } from '../src/data/vehicles';
import { DEFAULT_FAILURE, guidanceForVehicle } from '../src/physics/defaults';
import { RAD } from '../src/physics/constants';
import { planMission } from '../src/physics/mission';
import { probeInsertion } from '../src/physics/autotune';
import { Simulation } from '../src/physics/simulation';
import { VehicleModel } from '../src/physics/vehicle';
import type { MissionConfig, OrbitSpec } from '../src/types';
import { LAUNCH_TIME, achievedElements } from './fleet-harness';

const three = vehicleById('angaraa5leo'), withBriz = vehicleById('angaraa5');

/** `kg` to a circle at `km`, on the vehicle's own guidance. */
function mission(kg: number, siteId: string, inclination: number, km = 200): MissionConfig {
  const orbit: OrbitSpec = { ...orbitById('leo'), id: 'custom', perigee: km * 1e3, apogee: km * 1e3, inclination, raanMode: 'free' };
  return { vehicleId: three.id, satelliteId: 'cubesats', siteId, orbit, launchTime: LAUNCH_TIME,
    guidance: guidanceForVehicle(three, undefined, undefined, kg), guidanceResolved: true,
    failure: { ...DEFAULT_FAILURE }, boosterRecovery: false, payloadMassOverride: kg };
}
function fly(cfg: MissionConfig, watch: (sim: Simulation) => void = () => {}): Simulation {
  const sim = new Simulation(cfg, { headless: true });
  while (!sim.done && sim.state.t < 3 * 3600) { sim.step(sim.suggestedDt()); watch(sim); }
  return sim;
}
const has = (sim: Simulation, key: string): boolean => sim.events.some((e) => e.key === key);

describe('Angara-A5 without an upper stage', () => {
  it('is Angara-A5 with its Briz-M left off', () => {
    expect(withBriz.stages.map((s) => s.id)).toEqual(['urm1core', 'urm2', 'brizm']);
    expect(three.stages).toEqual(withBriz.stages.slice(0, 2));
    for (const key of ['fairing', 'sites', 'maxQ', 'maxAccel', 'payloadLEO', 'guidanceDefaultsSixDof', 'country', 'manufacturer'] as const) {
      expect(three[key], key).toEqual(withBriz[key]);
    }
    expect(three.guidanceDefaults).toEqual({ ...withBriz.guidanceDefaults, maxTurnRate: 0.41 });
    // the rate its heavy payloads fly with the Briz-M; the rule by payload is about where the URM-2 falls, and here it reaches orbit
    expect(Math.max(...withBriz.turnRateByPayload!.map(([, rate]) => rate))).toBe(0.41);
    expect(three.turnRateByPayload).toBeUndefined();
    expect(three.height).toBeCloseTo(withBriz.height - withBriz.stages[2].length, 9);
    // its rating stands with the orbit it is published for
    expect(RATING_ORBITS.angaraa5leo).toMatchObject([{ rating: 'LEO', perigeeKm: 200, apogeeKm: 200, inclinationDeg: 63, siteId: 'plesetsk' }]);
  });

  // [kg, site, inclination, what is left in the URM-2]
  it.each([
    [10000, 'plesetsk', 63, 11875], [22000, 'plesetsk', 63, 1573], [23500, 'plesetsk', 63, 192], [24000, 'vostochny', 51.93, 531],
  ] as const)('takes %i kg from %s to 200 km at %s°', (kg, siteId, inc, left) => {
    const sim = fly(mission(kg, siteId, inc)), el = achievedElements(sim);
    expect(has(sim, 'evt.targetOrbit')).toBe(true);
    expect(Math.abs(el.periapsisAlt / 1e3 - 200), 'periapsis').toBeLessThan(5);
    expect(Math.abs(el.apoapsisAlt / 1e3 - 200), 'apoapsis').toBeLessThan(5);
    expect(Math.abs(el.i * RAD - inc), 'inclination').toBeLessThan(0.05);
    expect(Math.abs(sim.vehicle.stages[1].propellant - left), `${sim.vehicle.stages[1].propellant.toFixed(0)} kg left`).toBeLessThan(150);
  });

  it.each([[5000, 300], [20000, 300]])('closes a higher circle with one burn too: %i kg to %i km', (kg, km) => {
    const sim = fly(mission(kg, 'plesetsk', 63, km)), el = achievedElements(sim), log = `${el.periapsisAlt} x ${el.apoapsisAlt}`;
    expect(has(sim, 'evt.targetOrbit'), log).toBe(true);
    expect(Math.abs(el.periapsisAlt / 1e3 - km), log).toBeLessThan(6);
    expect(Math.abs(el.apoapsisAlt / 1e3 - km), log).toBeLessThan(6);
  });

  it('does not take the 24.5 t of the environmental statement from Plesetsk: the maker has 24 t there', () => {
    expect(has(fly(mission(24500, 'plesetsk', 63)), 'evt.targetOrbit')).toBe(false);
  });

  it('counts in its Δv what the core saves beside its strap-ons, as the flight leaves it', () => {
    const { propellantMass, engine } = three.stages[0], full = structuredClone(three);
    delete full.stages[0].throttleWithBoosters;
    // at full thrust beside them the core would run dry with them, and 22 t would look 600 m/s short of what they are
    const gained = new VehicleModel(three, 22000).deltaVRemaining() - new VehicleModel(full, 22000).deltaVRemaining();
    expect(gained).toBeGreaterThan(550);
    expect(gained).toBeLessThan(700);
    let left = 0;
    fly(mission(22000, 'plesetsk', 63), (sim) => { if (!left && has(sim, 'evt.boosterBurnout')) left = sim.vehicle.stages[0].propellant; });
    // by hand (tests/design-stage-table.test.ts): 96.3 s of full flow in the strap-ons' 204.4 s
    const byHand = propellantMass - 96.3 * engine.count * engine.thrustVac / (9.80665 * engine.ispVac);
    expect(Math.abs(left - byHand) / byHand).toBeLessThan(0.015);
  });

  it.each([[10000, 'ok'], [18000, 'ok'], [21500, 'ok'], [23000, 'warn'], [24500, 'fail']] as const)('says of %i kg what the flight does: %s', (kg, level) => {
    const cfg = mission(kg, 'plesetsk', 63), site = siteById('plesetsk'), insertion = probeInsertion(cfg);
    const verdict = missionVerdict({ spec: three, site, orbit: cfg.orbit, satellite: satelliteById('cubesats'), payloadMass: kg, inclinationDeg: 63,
      plan: planMission(cfg, site, three), insertion, failureMode: 'none', siteReassigned: false });
    expect(insertion?.reachesOrbit).toBe(level !== 'fail');
    expect(verdict.level, verdict.text).toBe(level);
  });
});
