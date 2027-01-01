import '../src/physics/flight-data';
import { describe, expect, it } from 'vitest';
import { orbitById } from '../src/data/orbits';
import { missionLoads, vehicleById } from '../src/data/vehicles';
import { DEFAULT_FAILURE, guidanceForVehicle } from '../src/physics/defaults';
import { Simulation } from '../src/physics/simulation';
import type { FailureConfig, MissionConfig, OrbitSpec, SatelliteSpec } from '../src/types';

/**
 * How the last burns of a payload's own engine begin and end, in the point mass but for the last of these tests. Two of 1,560 missions drawn at random were "ready" and
 * missed for how they end (docs/VALIDATION.md, §10, "A low circle is corrected after the cut-off, and what the setup panel calls ready").
 */
function start(vehicleId: string, perigee: number, apogee: number, inclination: number, kg: number, satelliteId: SatelliteSpec['id'], launch: number, siteId = 'baikonur',
  failure: Partial<FailureConfig> = {}, model: 'pointMass' | 'sixDof' = 'pointMass') {
  const orbit: OrbitSpec = { ...orbitById('leo'), id: 'custom', perigee: perigee * 1e3, apogee: apogee * 1e3, inclination, raanMode: 'free' };
  const spec = missionLoads(vehicleById(vehicleId), { siteId, orbit });
  const cfg: MissionConfig = { vehicleId, siteId, satelliteId, launchTime: new Date(launch), payloadMassOverride: kg, orbit,
    guidance: guidanceForVehicle(spec, undefined, model, kg), guidanceResolved: true,
    failure: { ...DEFAULT_FAILURE, ...failure }, boosterRecovery: false, dynamics: { model, wind: 'calm', seed: 20260919 } };
  return { sim: new Simulation(cfg, { headless: true, equations: false, stackOnly: true }) };
}

/** The same, flown to its end in the point mass. */
function fly(...mission: Parameters<typeof start>) {
  const { sim } = start(...mission);
  let guard = 0;
  while (!sim.done && sim.state.t < 12 * 3600 && guard++ < 2e6) sim.step(sim.suggestedDt());
  return { sim, said: (key: string) => sim.events.find((e) => e.key === key), left: sim.vehicle.spacecraftDeltaV() };
}

describe('a payload’s last burn', () => {
  it('takes over what the dry stage left of it, and does not fly the whole of it again', { timeout: 30_000 }, () => {
    // 139 m/s to go when the crew ship's engine took over: it flew 1,019, and the top of the orbit ended at 10,345 km
    const { said } = fly('ariane5g', 7000, 7000, 28.6, 7150, 'crew', 1798761600000, 'kourou');
    const { peJudgedM, apJudgedM } = said('evt.targetOrbit')!.params!;
    expect(Number(peJudgedM) / 1e3).toBeGreaterThan(6900);
    expect(Number(apJudgedM) / 1e3).toBeLessThan(7100);
  });

  it('ends past the least speed to go, and does not burn on until the tank is dry', () => {
    const { said, left } = fly('sputnik8k71ps', 317, 982, 73.1, 74, 'science', 1856326545000);
    expect(said('evt.spacecraftPropellantOut')).toBeUndefined();
    expect(left).toBeGreaterThan(80); // of 184 m/s, for a burn of 36
    expect(Math.abs(Number(said('evt.targetOrbit')!.params!.peJudgedM) / 1e3 - 317)).toBeLessThan(10);
  });

  it('calls an orbit inside every band the target orbit, though the last trim of it ran dry', () => {
    const { said } = fly('vostokk', 843, 875, 69.1, 4127, 'crew', 1799204129000);
    expect(said('evt.spacecraftPropellantOut')).toBeDefined();
    expect(said('evt.insufficientDv')).toBeUndefined();
    const { peJudgedM, apJudgedM } = said('evt.targetOrbit')!.params!;
    expect(Math.abs(Number(peJudgedM) / 1e3 - 843)).toBeLessThan(10);
    expect(Math.abs(Number(apJudgedM) / 1e3 - 875)).toBeLessThan(10);
  });
});

/**
 * What an engine lost after the ascent leaves undone, the next stage or the payload's own engine flies, and a dead one never lights. The
 * missions and the moments are an independent reader's, who flew some 700 such failures.
 */
describe('an engine lost on the way', () => {
  const day = Date.UTC(2027, 0, 15, 12);

  it('leaves its burns to the satellite’s own engine, aimed anew', { timeout: 30_000 }, () => {
    // the burn kept the height that it had been aimed at for Fregat, for which an engine of 200 N has no solution: 200 x 600 km, tanks full
    const { said } = fly('soyuz21b', 600, 600, 62.8, 3000, 'weather', day, 'baikonur', { mode: 'thrustLoss', time: 1377.9, stage: 2 });
    const { peJudgedM, apJudgedM } = said('evt.targetOrbit')!.params!;
    expect(Number(peJudgedM) / 1e3).toBeGreaterThan(590);
    expect(Number(apJudgedM) / 1e3).toBeLessThan(610);
  });

  it('does not light again when the stage it is on lets go too early', () => {
    // it "burned" for 640 s with no thrust, and the log called that burn complete
    const { sim, said } = fly('ariane5g', 220, 220, 5.2, 4000, 'cubesats', day, 'kourou', { mode: 'prematureSep', time: 566.3, stage: 1 });
    expect(said('evt.prematureSep')!.t).toBeCloseTo(566.3, 0);
    expect(sim.events.filter((e) => e.t > 566.3 && /ignition|burnStart|burnComplete/i.test(e.key))).toEqual([]);
    expect(sim.state.t).toBeLessThan(600);
  });

  it('does not light when it was lost before the stage under it ran dry, nor in the seconds before it was to', () => {
    for (const time of [13600, 13804.5]) {
      const { sim } = fly('ariane5g', 7000, 7000, 28.6, 7150, 'crew', 1798761600000, 'kourou', { mode: 'thrustLoss', time, stage: 2 });
      expect(sim.events.filter((e) => e.t > 13804 && /ignition|burnStart|burnComplete/i.test(e.key)), `${time}`).toEqual([]);
      expect(sim.state).toMatchObject({ status: 'orbit', note: 'orbitOffTarget' });
    }
  });

  it('ends the ascent where the path stays up without it', () => {
    // Vega-C's third stage, 1 s from its end, under a full fourth: the flight was "in ascent" on 204 x 487 km for good
    const vegac = fly('vegac', 700, 700, 60, 1400, 'navigation', day, 'kourou', { mode: 'thrustLoss', time: 372.2, stage: 2 });
    expect(vegac.said('evt.targetOrbit')).toBeDefined();
    const falcon = fly('falcon9', 220, 220, 28.6, 5500, 'cubesats', day, 'cape', { mode: 'thrustLoss', time: 482.3, stage: 1 });
    expect(falcon.sim.state.status).not.toBe('ascent');
    expect(falcon.sim.state.t).toBeLessThan(6000);
  });

  it('hands the burn on, aimed anew, where the stage that is flying it lets go too early', { timeout: 30_000 }, () => {
    // the satellite's engine went on with the aim and the allowances of the stage's burn: 891 x 941 km, 2.9 t left in its tanks
    const { said } = fly('ariane64', 941, 941, 30.9, 10865, 'navigation', 1831569990000, 'kourou', { mode: 'prematureSep', time: 3774.8, stage: 1 });
    expect(said('evt.prematureSep')!.t).toBeCloseTo(3774.8, 0);
    const { peJudgedM, apJudgedM } = said('evt.targetOrbit')!.params!;
    expect(Number(peJudgedM) / 1e3).toBeGreaterThan(930);
    expect(Number(apJudgedM) / 1e3).toBeLessThan(952);
  });

  it('ends the ascent in orbit as well where its last stage lets go too early on a path that stays up', { timeout: 30_000 }, () => {
    // 167 x 194 km, 1.7 km/s in the satellite, and the flight was called failed for its apogee, short of the cut-off's
    const { sim, said } = fly('ariane5g', 413, 1687, 52.5, 10345, 'science', 1794263426000, 'kourou', { mode: 'prematureSep', time: 681.6, stage: 1 });
    expect(said('evt.outOfPropellant')).toBeUndefined();
    expect(sim.state.status).not.toBe('failed');
    expect(sim.state.elements.apoapsisAlt / 1e3).toBeGreaterThan(200);
  });

  it('goes on from a last stage that runs dry on its way only where an engine is left above it', { timeout: 30_000 }, () => {
    // dry short of the cut-off on a path that stays up: the satellite flies the rest itself, a payload without an engine does not reach its orbit
    const own = fly('sputnik8k71ps', 300, 900, 81.9, 385, 'earthObs', 1781956800000);
    const { peJudgedM, apJudgedM } = own.said('evt.targetOrbit')!.params!;
    expect(Number(peJudgedM) / 1e3).toBeGreaterThan(290);
    expect(Number(apJudgedM) / 1e3).toBeGreaterThan(890);
    const inert = fly('sputnik8k71ps', 300, 900, 81.9, 385, 'cubesats', 1781956800000);
    expect(inert.said('evt.outOfPropellant')).toBeDefined();
    expect(inert.sim.state.status).toBe('failed');
  });

  it('does not announce a stage lit whose engine was lost before, or that has gone', { timeout: 30_000 }, () => {
    const hot = fly('soyuz21b', 500, 500, 51.8, 4000, 'earthObs', 1784548800000, 'baikonur', { mode: 'thrustLoss', time: 150, stage: 1 });
    const third = hot.sim.vehicle.stages[1].spec.name;
    expect(hot.sim.events.some((e) => e.key === 'evt.ignition' && e.params?.stage === third)).toBe(false);
  });
});

/** In six degrees of freedom, where the operator can take the controls. */
it('flies only the rest of a burn of which the operator gave a part by hand', { timeout: 400_000 }, () => {
  // 34 of 112 m/s were flown, 31 more given by hand, and the guidance then flew 79 where 47 were left
  const { sim } = start('soyuz21b', 600, 600, 62.8, 3000, 'weather', Date.UTC(2027, 0, 15, 12), 'baikonur', {}, 'sixDof');
  const transfer = () => sim.burns.rigidTransfer;
  while (!sim.done && !(sim.state.status === 'burn' && sim.burns.rigidAim && transfer() && transfer()!.deliveredDv > 0.3 * transfer()!.requiredDv)) sim.step(sim.suggestedDt());
  const { requiredDv, deliveredDv } = transfer()!, from = sim.state.t;
  sim.setRigidCommand({ mode: 'manual', rates: { x: 0, y: 0, z: 0 }, throttle: 1 });
  let given = 0;
  while (sim.state.t < from + 10) {
    const push = sim.state.thrust / sim.state.mass, t = sim.state.t;
    sim.step(sim.suggestedDt());
    given += push * (sim.state.t - t);
  }
  sim.setRigidCommand({ mode: 'auto', rates: { x: 0, y: 0, z: 0 }, throttle: 0 });
  expect(given).toBeGreaterThan(20);
  expect(sim.burns.rigidAim!.requiredDv).toBeCloseTo(requiredDv - deliveredDv - given, -1);
});
