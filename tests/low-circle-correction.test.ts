import '../src/physics/flight-data';
import { describe, expect, it } from 'vitest';
import { orbitById } from '../src/data/orbits';
import { vehicleById } from '../src/data/vehicles';
import { probeInsertion } from '../src/physics/autotune';
import { DEFAULT_FAILURE, guidanceForVehicle } from '../src/physics/defaults';
import { Simulation } from '../src/physics/simulation';
import type { DynamicsConfig, MissionConfig, SatelliteSpec } from '../src/types';
import { LAUNCH_TIME } from './fleet-harness';

/**
 * A circle of up to 300 km leaves no burn after the ascent: the engine is cut off on the ellipse of that instant, and the mission is
 * judged on the lowest and highest height of its next revolution, 10 to 23 km from it under the Earth's oblateness. Until 2026-12-31
 * the flight ended there on every rocket but Soyuz-2.1b, with kilometres a second left in a stage that can light again
 * (docs/VALIDATION.md, F22, and §10,
 * "A low circle is corrected after the cut-off, and what the setup panel calls ready").
 */
const missionTo = (vehicleId: string, siteId: string, km: number, inclination: number, kg: number, model: DynamicsConfig['model'] = 'pointMass', satelliteId: SatelliteSpec['id'] = 'cubesats', top = km): MissionConfig => ({
  vehicleId, siteId, satelliteId, launchTime: LAUNCH_TIME, payloadMassOverride: kg,
  orbit: { ...orbitById('leo'), id: 'custom', perigee: km * 1e3, apogee: top * 1e3, inclination, raanMode: 'free' },
  guidance: guidanceForVehicle(vehicleById(vehicleId), undefined, model, kg), guidanceResolved: true,
  failure: { ...DEFAULT_FAILURE }, boosterRecovery: false, dynamics: { model, wind: 'calm', seed: 20260919 },
});

function fly(cfg: MissionConfig) {
  const sim = new Simulation(cfg, { headless: true, equations: false, stackOnly: true });
  let guard = 0, cut = { t: -1, dv: 0 };
  while (!sim.done && sim.state.t < 12000 && guard++ < 2e6) {
    sim.step(sim.suggestedDt());
    if (cut.t < 0 && sim.state.liftoff && sim.state.status !== 'ascent') cut = { t: sim.state.t, dv: sim.vehicle.deltaVRemaining() };
  }
  const end = sim.events.find((e) => e.key === 'evt.targetOrbit' || e.key === 'evt.offTargetOrbit');
  return { reached: end?.key === 'evt.targetOrbit', pe: Number(end?.params?.peJudgedM) / 1e3, ap: Number(end?.params?.apJudgedM) / 1e3, after: (end?.t ?? NaN) - cut.t,
    spent: cut.dv - sim.vehicle.deltaVRemaining(), burns: sim.events.filter((e) => e.key === 'evt.burnStart').length, events: sim.events };
}

describe('a low circle that the ascent alone makes', { timeout: 60_000 }, () => {
  it.each([
    ['falcon9', 'ksc39a', 220, 28.6, 11400], ['atlasv551', 'cape', 180, 28.5, 14138], ['ariane64', 'kourou', 180, 5.2, 10800], ['ariane5g', 'kourou', 220, 5.2, 4000],
    ['longmarch5', 'wenchang', 180, 19.5, 18750], ['longmarch3be', 'xichang', 180, 29.6, 5750], ['h2a202', 'tanegashima', 260, 30.4, 2500], ['h3', 'tanegashima', 180, 96, 2500],
    ['starship', 'starbase', 200, 26, 50000], ['vulcan', 'cape', 280, 28.5, 16050], ['electron', 'mahia', 180, 71.2, 75], ['vegac', 'kourou', 200, 50.9, 825],
  ] as const)('is reached by a stage that can light again: %s from %s to %i km at %f°, %i kg', (vehicle, site, km, inclination, kg) => {
    const { reached, pe, ap, burns, spent } = fly(missionTo(vehicle, site, km, inclination, kg));
    expect(reached, `${pe.toFixed(1)} x ${ap.toFixed(1)} km`).toBe(true);
    expect(Math.abs((pe + ap) / 2 - km)).toBeLessThan(5);
    expect(burns).toBeGreaterThan(0);
    if (!['ariane5g', 'vegac', 'electron'].includes(vehicle)) expect(spent).toBeLessThan(20); // those three let a stage go first, with what is left in it
  });

  it('is corrected at once where that does it, and not a revolution later at the best point', () => {
    // the cut-off comes just past the top of the orbit, and for the next one these would wait 88 to 90 minutes
    for (const cfg of [missionTo('longmarch5', 'wenchang', 300, 53.2, 6250), missionTo('h2a202', 'tanegashima', 240, 30.4, 5000)]) {
      const { reached, after, burns } = fly(cfg);
      expect({ reached, burns }).toEqual({ reached: true, burns: 1 });
      expect(after).toBeLessThan(60);
    }
  });

  it('is left alone when its engine is lost before the correction', () => {
    const cfg = missionTo('ariane64', 'kourou', 180, 96.5, 19440), sound = fly(cfg);
    // the top of this one is too high: the stage turns round and brakes at the lowest point, a revolution later, and the event says so
    expect(sound).toMatchObject({ reached: true, burns: 1 });
    expect(sound.after).toBeGreaterThan(5000);
    expect(sound.events.find((e) => e.key === 'evt.burnScheduled')?.params).toMatchObject({ kind: 'raiseApoapsis', lowering: 1 });
    for (const mode of ['thrustLoss', 'engineOut'] as const) { // its only engine
      const lost = fly({ ...cfg, failure: { mode, time: 3000, stage: 1 } });
      expect(lost).toMatchObject({ reached: false, burns: 0 });
      expect(lost.after).toBeLessThan(2000);
    }
  });

  it('is corrected by what is left when an engine is lost on the way: the stage above, or the satellite itself', () => {
    const lost = (cfg: MissionConfig, time: number, stage: number) => fly({ ...cfg, failure: { mode: 'thrustLoss', time, stage } });
    // the core has shut down and is about to go: its engine is not the one that flies the correction, and the stage above does
    expect(lost(missionTo('ariane5g', 'kourou', 220, 5.2, 4000), 560.8, 0)).toMatchObject({ reached: true, burns: 1 });
    // that stage is lost before it lights: the communications satellite finishes, and a load with no engine stays where it is, at once
    expect(lost(missionTo('ariane5g', 'kourou', 220, 5.2, 4000, 'pointMass', 'comsat'), 560.8, 1).reached).toBe(true);
    const stays = lost(missionTo('ariane5g', 'kourou', 220, 5.2, 4000), 560.8, 1);
    expect(stays).toMatchObject({ reached: false, burns: 0 });
    expect(stays.after).toBeLessThan(20);
    expect(lost(missionTo('falcon9', 'ksc39a', 220, 28.6, 5500, 'pointMass', 'comsat'), 484.2, 1).reached).toBe(true);
  });

  it.each([
    ['h3', 'tanegashima', 185, 195, 30.6, 2500], ['pslvxl', 'sriharikota', 250, 260, 45, 1900], ['ariane64', 'kourou', 290, 310, 5.4, 10800], ['longmarch3be', 'xichang', 180, 185, 29, 5750],
  ] as const)('takes in an ellipse that is all but round: %s from %s to %i x %i km at %f°, %i kg', (vehicle, site, low, high, inclination, kg) => {
    const { reached, pe, ap, after } = fly(missionTo(vehicle, site, low, inclination, kg, 'pointMass', 'cubesats', high));
    expect(reached, `${pe.toFixed(1)} x ${ap.toFixed(1)} km`).toBe(true);
    expect(after).toBeLessThan(60);
  });

  it.each([
    ['soyuz21a', 'plesetsk', 157, 69.9, 2200, 'earthObs'], ['angaraa5leo', 'plesetsk', 240, 63, 2700, 'science'], ['vostok8k72k', 'baikonur', 180, 65, 2700, 'science'],
  ] as const)('is reached by the satellite on its own 22 N engine, however long that takes it, and the check flight says the same: %s from %s to %i km at %f°, %i kg', (vehicle, site, km, inclination, kg, satellite) => {
    const cfg = missionTo(vehicle, site, km, inclination, kg, 'pointMass', satellite), { reached, pe, ap, events } = fly(cfg);
    expect(reached, `${pe.toFixed(1)} x ${ap.toFixed(1)} km`).toBe(true);
    expect(events.some((e) => e.key === 'evt.burnPredictionUnavailable')).toBe(false);
    expect(probeInsertion(cfg).onTarget).toBe(true);
  });

  it('gets no burn where the cut-off is good enough, nor from a rocket that burns once', () => {
    expect(fly(missionTo('falcon9', 'cape', 200, 57.6, 11400))).toMatchObject({ reached: true, burns: 0 });
    const once = fly(missionTo('longmarch2d', 'jiuquan', 240, 72, 2625));
    expect(once).toMatchObject({ reached: false, burns: 0 });
    expect(once.pe).toBeLessThan(230);
  });

  it('is corrected in six degrees of freedom as well', () => {
    const { reached, pe, ap, spent } = fly(missionTo('falcon9', 'ksc39a', 220, 28.6, 11400, 'sixDof'));
    expect(reached, `${pe.toFixed(1)} x ${ap.toFixed(1)} km`).toBe(true);
    expect(spent).toBeLessThan(20);
  }, 180_000);

  it('is flown to from a core that runs out at the top of the climb, perigee still in the air', { timeout: 240_000 }, () => {
    // the next top is a revolution away, through the air: the mission ended there with a full second stage
    expect(fly(missionTo('longmarch5', 'wenchang', 180, 19.5, 6250, 'sixDof')).reached).toBe(true);
  });

  it('is what the check flight before launch waits for', () => {
    // Ariane 6 waits most of a revolution for the point its correction is made at
    const late = probeInsertion(missionTo('ariane64', 'kourou', 180, 96.5, 19440));
    expect(late.onTarget).toBe(true);
    expect(late.tInsertion).toBeLessThan(1500);
    expect(late.reachesOrbit).toBe(true);
    // a burn that the plan has already is not flown: the stack is in orbit, and that was the question
    expect(probeInsertion(missionTo('falcon9', 'cape', 420, 51.6, 11400)).onTarget).toBeNull();
  });
});
