import '../src/physics/flight-data';
import { describe, expect, it } from 'vitest';
import { orbitById } from '../src/data/orbits';
import { missionLoads, vehicleById } from '../src/data/vehicles';
import { DEFAULT_FAILURE, guidanceForVehicle } from '../src/physics/defaults';
import { Simulation } from '../src/physics/simulation';
import type { FailureConfig, MissionConfig, OrbitSpec, SatelliteSpec } from '../src/types';

/**
 * How the last burns of a payload's own engine begin and end, in the point mass. Two of 1,560 missions drawn at random were "ready" and
 * missed for how they end (docs/VALIDATION.md, §10, "A low circle is corrected after the cut-off, and what the setup panel calls ready").
 */
function fly(vehicleId: string, perigee: number, apogee: number, inclination: number, kg: number, satelliteId: SatelliteSpec['id'], launch: number, siteId = 'baikonur',
  failure: Partial<FailureConfig> = {}) {
  const orbit: OrbitSpec = { ...orbitById('leo'), id: 'custom', perigee: perigee * 1e3, apogee: apogee * 1e3, inclination, raanMode: 'free' };
  const spec = missionLoads(vehicleById(vehicleId), { siteId, orbit });
  const cfg: MissionConfig = { vehicleId, siteId, satelliteId, launchTime: new Date(launch), payloadMassOverride: kg, orbit,
    guidance: guidanceForVehicle(spec, undefined, 'pointMass', kg), guidanceResolved: true,
    failure: { ...DEFAULT_FAILURE, ...failure }, boosterRecovery: false, dynamics: { model: 'pointMass', wind: 'calm', seed: 20260919 } };
  const sim = new Simulation(cfg, { headless: true, equations: false, stackOnly: true });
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
});
