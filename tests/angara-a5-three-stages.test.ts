/**
 * S20-LV's LV-4: Angara-A5 without an upper stage (docs/VALIDATION.md, F20).
 *
 * No flight and no flight plan of the three stages alone is published, so what is held here is that it is the same rocket
 * as Angara-A5 with its Briz-M, what it carries in the model beside the published payloads, and that the setup panel says
 * the same as the flight. The published payloads chose nothing: the turn rate stands on dispersed flights.
 */
import { describe, expect, it } from 'vitest';
import { marginalMission, missionVerdict } from '../src/ui/panel';
import { orbitById } from '../src/data/orbits';
import { satelliteById } from '../src/data/satellites';
import { siteById } from '../src/data/sites';
import { RATING_ORBITS, vehicleById } from '../src/data/vehicles';
import { DEFAULT_FAILURE, guidanceForVehicle } from '../src/physics/defaults';
import { RAD } from '../src/physics/constants';
import { launchWindows, planMission } from '../src/physics/mission';
import { probeForVerdict } from '../src/physics/autotune';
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
const has = (sim: Simulation, key: string): boolean => sim.events.some((e) => e.key === key);
/** The stack alone: its flight is the same without the stages it dropped. */
function fly(cfg: MissionConfig, watch: (sim: Simulation) => void = () => {}, until: (sim: Simulation) => boolean = () => false, hours = 3): Simulation {
  const sim = new Simulation(cfg, { headless: true, equations: false, stackOnly: true });
  while (!sim.done && sim.state.t < hours * 3600 && !until(sim)) { sim.step(sim.suggestedDt()); watch(sim); }
  return sim;
}
/** Whether it reaches the mission's orbit, flown until it says so or names another. */
const reaches = (cfg: MissionConfig, hours = 3): boolean => has(fly(cfg, () => {}, (sim) => has(sim, 'evt.targetOrbit') || has(sim, 'evt.offTargetOrbit'), hours), 'evt.targetOrbit');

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
    expect(reaches(mission(24500, 'plesetsk', 63))).toBe(false);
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

  it('counts it in flight as well: the readout at T+120 s is what the tanks hold, by hand', () => {
    let at = 0, byHand = 0, readout = 0;
    fly(mission(22000, 'plesetsk', 63), (sim) => {
      if (at || sim.state.t < 120) return;
      at = sim.state.t; readout = sim.vehicle.deltaVRemaining();
      const [core, upper] = sim.vehicle.stages, strap = core.boosters[0], g = 9.80665, flow = (e: typeof core.spec.engine): number => e.count * e.thrustVac / (g * e.ispVac);
      const burn = (isp: number, m0: number, kg: number): number => g * isp * Math.log(m0 / (m0 - kg));
      // the strap-ons to their end with the core at 30 %, the core at full thrust without them, the URM-2 without the fairing
      const strapsKg = strap.spec.count * strap.propellant, coreKg = 0.3 * flow(core.spec.engine) * strap.propellant / flow(strap.spec.engine), left = core.propellant - coreKg;
      let m = sim.vehicle.totalMass();
      byHand = burn((strapsKg * strap.spec.engine.ispVac + coreKg * core.spec.engine.ispVac) / (strapsKg + coreKg), m, strapsKg + coreKg);
      m -= strapsKg + coreKg + strap.spec.count * strap.spec.dryMass;
      byHand += burn(core.spec.engine.ispVac, m, left);
      m -= left + core.spec.dryMass + three.fairing!.mass;
      byHand += burn(upper.spec.engine.ispVac, m, upper.propellant);
    });
    expect(at).toBeLessThan(125);
    expect(Math.abs(readout - byHand), `${readout} and ${byHand} m/s`).toBeLessThan(1);
  });

  // The panel's own gate and probe, against the flight to its end. The last 0.1 t of what flies is a caution: less in reserve than the plan asks for.
  it.each([
    [10000, 'plesetsk', 63, 200, 'ok', true], [18000, 'plesetsk', 63, 200, 'ok', true], [21500, 'plesetsk', 63, 200, 'ok', true], [23000, 'plesetsk', 63, 200, 'warn', true],
    [23700, 'plesetsk', 63, 200, 'warn', true], [24500, 'plesetsk', 63, 200, 'fail', false], [24500, 'vostochny', 51.93, 200, 'warn', true],
    [300, 'vostochny', 51.93, 300, 'warn', false], [2000, 'vostochny', 51.93, 300, 'ok', true],
  ] as const)('says of %i kg from %s at %s° to %i km what the flight does: %s', (kg, siteId, inc, km, level, arrives) => {
    const cfg = mission(kg, siteId, inc, km), site = siteById(siteId), plan = planMission(cfg, site, three), cubesats = satelliteById('cubesats');
    expect(marginalMission(three, cubesats, kg, plan, cfg.orbit)).toBe(true);
    const verdict = missionVerdict({ spec: three, site, orbit: cfg.orbit, satellite: cubesats, payloadMass: kg, inclinationDeg: inc,
      plan, insertion: probeForVerdict(cfg), failureMode: 'none', siteReassigned: false });
    expect(verdict.level, verdict.text).toBe(level);
    expect(reaches(cfg), verdict.text).toBe(arrives);
    if (kg === 23700) expect(verdict.text).toContain('reaches this orbit with 1 m/s left');
    if (kg === 300) expect(verdict.text).toContain('ends in an orbit beside this one');
  });

  it.each([
    // 490 N on 5.5 t: a quarter of an hour of burning, and it arrives
    ['comsat', 5500, 500, 'ok', 'Ready', true],
    // 22 N on 2.2 t: more than two hours, in passes, and the flight ends on 418 × 498 km
    ['earthObs', 2200, 500, 'warn', 'the payload’s own engine has to finish the way, and can miss it', false],
    // the three stages do it out of their reserve, with nothing for the engine on top to make up; what they have left goes in the tail-off
    ['comsat', 23700, 200, 'warn', 'reaches this orbit with 0 m/s left', true],
    // a little less, and the tail-off carries it 12 km past the circle: the engine on top takes that back half a revolution later
    ['comsat', 23640, 200, 'warn', 'reaches this orbit with 0 m/s left', true],
    // a hundred kilograms more and the engine on top has to
    ['comsat', 23800, 200, 'warn', 'the payload’s own engine has to make up the difference', true],
  ] as const)('says of a payload with an engine, %s with %i kg to %i km, what is left to it: %s, %s', (id, kg, km, level, says, arrives) => {
    const cfg: MissionConfig = { ...mission(kg, 'plesetsk', 63, km), satelliteId: id }, site = siteById('plesetsk');
    const verdict = missionVerdict({ spec: three, site, orbit: cfg.orbit, satellite: satelliteById(id), payloadMass: kg, inclinationDeg: 63,
      plan: planMission(cfg, site, three), insertion: probeForVerdict(cfg), failureMode: 'none', siteReassigned: false });
    expect(verdict.level, verdict.text).toBe(level);
    expect(verdict.text).toContain(says);
    expect(reaches(cfg, 30)).toBe(arrives);
  }, 30_000); // the 22 N engine is flown for most of a day: 1.5 s here, and a slow runner takes up to three times as long

  it.each([[0, true], [6, false]])('does not call an orbit another one for its node: that is the launch time, %i min late', (late, arrives) => {
    const orbit: OrbitSpec = { ...mission(20000, 'plesetsk', 63).orbit, raanMode: 'fixed', raan: 90 }, site = siteById('plesetsk');
    const window = launchWindows(orbit, site, LAUNCH_TIME, 1)[0].time;
    const cfg: MissionConfig = { ...mission(20000, 'plesetsk', 63), orbit, launchTime: new Date(window.getTime() + late * 60e3) };
    expect(probeForVerdict(cfg).onTarget).toBe(true);
    expect(reaches(cfg)).toBe(arrives);
  });
});

describe('Angara-A5 / Briz-M with its core counted right', () => {
  // With 600 m/s more to its name the first stages reach an ellipse, 200 × 420 km, whose apogee lies away from the node:
  // the Briz-M then turned the plane badly and ended on 409 × 420 km. It parks round where the plane has to turn far.
  it.each([100, 500, 800])('parks round on the way from Plesetsk to the station with %i kg, and arrives', (kg) => {
    const site = siteById('plesetsk'), orbit = orbitById('iss');
    const cfg: MissionConfig = { ...mission(kg, 'plesetsk', 51.6), vehicleId: withBriz.id, orbit, launchTime: launchWindows(orbit, site, LAUNCH_TIME, 1)[0].time,
      guidance: guidanceForVehicle(withBriz, undefined, undefined, kg) };
    const plan = planMission(cfg, site, withBriz);
    expect(plan.ascentMargin).toBeGreaterThan(300);
    expect(plan.insertionApoapsis).toBe(plan.insertionAltitude);
    const sim = fly(cfg, () => {}, undefined, 8), el = achievedElements(sim), log = `${el.periapsisAlt} x ${el.apoapsisAlt}`;
    expect(has(sim, 'evt.targetOrbit'), log).toBe(true);
    expect(el.i * RAD).toBeCloseTo(51.6, 0);
  });
});
