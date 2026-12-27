/**
 * The flights of a search (src/physics/autotune.ts, src/physics/ascent-design.ts) leave what they let go of where it was let go
 * (`Simulation`'s `stackOnly`): the stack's own flight has to be the same number for number, or a search would grade another flight
 * than the one it hands over.
 */
import { describe, expect, it } from 'vitest';
import '../src/physics/flight-data';
import { guidanceForVehicle } from '../src/physics/defaults';
import { Simulation } from '../src/physics/simulation';
import { vehicleById } from '../src/data/vehicles';
import { watchMissionSettings, type WatchMissionId } from '../src/ui/watch-missions';
import type { MissionConfig } from '../src/types';
import { rigidMission } from './rigid-harness';

function watched(id: WatchMissionId): MissionConfig {
  const s = watchMissionSettings(id, new Date('2026-09-15T12:00:00Z'));
  return { vehicleId: s.vehicleId, satelliteId: s.satelliteId, siteId: s.siteId, orbit: s.orbit, padId: s.padId, launchTime: s.launchTime,
    payloadMassOverride: s.payloadMass, guidance: { ...guidanceForVehicle(vehicleById(s.vehicleId), undefined, 'pointMass'), ...s.guidanceOverrides },
    guidanceResolved: true, failure: s.failure, boosterRecovery: s.boosterRecovery, recoveryPlan: s.recoveryPlan,
    dynamics: { wind: 'calm', seed: 1, ...s.dynamics, model: 'pointMass' } };
}

/** What the stack is and where, in numbers. */
function flown({ state: s, vehicle }: Simulation): number[] {
  const { r, v, dir, elements: e, rigid } = s;
  return [s.t, r.x, r.y, r.z, v.x, v.y, v.z, dir.x, dir.y, dir.z, s.mass, s.q, s.maxQ.value, s.maxQ.t, e.periapsisAlt, e.apoapsisAlt, e.i, e.raan, vehicle.deltaVRemaining(),
    ...(rigid ? [rigid.attitudeQ.w, rigid.attitudeQ.x, rigid.attitudeQ.y, rigid.attitudeQ.z, rigid.omegaBody.x, rigid.omegaBody.y, rigid.omegaBody.z] : [])];
}

/** Both flights of `cfg` until `ends`, step beside step, with the first step after which the stacks differ by a bit (null: none). */
function flyBoth(cfg: MissionConfig, ends: (sim: Simulation) => boolean) {
  const options = { headless: true, equations: false, rigidOptions: { recordLoop: false } };
  const whole = new Simulation(cfg, options), alone = new Simulation(cfg, { ...options, stackOnly: true });
  let differs: unknown = null;
  while (!ends(whole) && !differs) {
    whole.step(whole.suggestedDt());
    alone.step(alone.suggestedDt());
    const a = flown(whole), b = flown(alone);
    if (whole.state.status !== alone.state.status || a.some((x, i) => !Object.is(x, b[i]))) differs = { t: whole.state.t, a, b };
  }
  return { whole, alone, differs };
}

/** The whole flight's events that the stack's own lacks, in order; the rest have to be the same. */
function beyond(whole: Simulation, alone: Simulation): string[] {
  const text = (e: Simulation['events'][number]) => JSON.stringify([e.t, e.key, e.severity, e.params]);
  const extra: string[] = [];
  let next = 0;
  for (const e of whole.events) {
    if (next < alone.events.length && text(e) === text(alone.events[next])) next++;
    else extra.push(e.key);
  }
  expect(next, 'an event of the stack alone that the whole flight lacks').toBe(alone.events.length);
  return extra;
}

describe('a flight of the stack alone', () => {
  it('is the whole flight\'s own, with strap-ons, stages and fairing dropped on the way', () => {
    const { whole, alone, differs } = flyBoth(watched('soyuzIss'), (sim) => sim.state.t > 1200);
    expect(differs).toBeNull();
    expect(alone.debris.length).toBe(whole.debris.length);
    expect(alone.debris.length).toBeGreaterThan(5);
    expect(new Set(beyond(whole, alone))).toEqual(new Set(['evt.stageImpact']));
    // left where they were let go
    expect(alone.debris.every((d) => d.alive)).toBe(true);
  }, 30_000);

  it('is the whole flight\'s own as a rigid body', () => {
    // a first stage let go early, by the failure the mission may set, so that a body falls beside the stack within seconds
    const { whole, alone, differs } = flyBoth({ ...rigidMission('leo'), failure: { mode: 'prematureSep', time: 15, stage: 0 } }, (sim) => sim.done || sim.state.t > 25);
    expect(differs).toBeNull();
    expect(whole.debris.length).toBeGreaterThan(0);
    expect(whole.debris[0].r).not.toEqual(alone.debris[0].r);
    // the stack keeps its own warning, that it has left what its air tables cover
    expect(alone.events.map((e) => e.key)).toContain('evt.aeroEnvelopeExceeded');
    expect(new Set(beyond(whole, alone))).toEqual(new Set(['evt.debrisSeparated']));
  }, 60_000);

  it('still brings a crew down that has left its cabin', () => {
    // Vostok-1's pilot comes down on his own parachute, and the flight ends with him
    const alone = new Simulation(watched('vostok1'), { headless: true, equations: false, stackOnly: true });
    let waited = false;
    while (!alone.isFailed() && alone.state.t < 8000 && alone.state.status !== 'landed') {
      alone.step(alone.suggestedDt());
      waited ||= alone.escape.crewAloft;
    }
    expect(waited).toBe(true);
    expect(alone.state.status).toBe('landed');
  }, 60_000);
});
