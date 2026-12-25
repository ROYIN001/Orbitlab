import { describe, expect, it } from 'vitest';
import { missionConfigFromState } from '../src/lessons/config';
import { satelliteById } from '../src/data/satellites';
import { orbitById } from '../src/data/orbits';
import { ALL_VEHICLES, payloadVehicle, vehicleById } from '../src/data/vehicles';
import { readiness } from '../src/design/readiness';
import { reviewMission } from '../src/design/review-model';
import { probeForVerdict, probeInsertion } from '../src/physics/autotune';
import { guidanceForVehicle, pointMassGuidance, withOverrides } from '../src/physics/defaults';
import { SetupPanel } from '../src/ui/panel';
import { watchMissionSettings } from '../src/ui/watch-missions';
import type { MissionConfig } from '../src/types';
import { LAUNCH_TIME } from './fleet-harness';

/**
 * The pages fly the insertion probe as a point mass whatever model the mission flies in, so the probe needs the point mass's
 * guidance. It had the rigid body's: Angara-A5's kick of 7 degrees where the point mass has 3.5 broke the probe up, and the
 * setup panel, which opens on six-DOF, called every payload above 1.3 t beyond a rocket that delivers 5 t.
 */
describe('the guidance of the insertion probe', () => {
  it('is the point mass\'s own for every vehicle, whatever model the mission flies in', () => {
    for (const v of ALL_VEHICLES) for (const spec of new Set([v, payloadVehicle(v, satelliteById('crew')), payloadVehicle(v, { crewed: false, cargoShip: true })])) {
      expect(pointMassGuidance(guidanceForVehicle(spec, undefined, 'sixDof', 2600), spec, 2600), v.id).toEqual(guidanceForVehicle(spec, undefined, 'pointMass', 2600));
    }
  });

  it('keeps an operator\'s values, and the share an operator\'s kick has of the vehicle\'s', () => {
    const angara = vehicleById('angaraa5'), rigid = guidanceForVehicle(angara, undefined, 'sixDof', 2600), own = guidanceForVehicle(angara, undefined, 'pointMass', 2600);
    expect([rigid.kickAngle, own.kickAngle]).toEqual([7, 3.5]);
    expect(pointMassGuidance(withOverrides(rigid, { maxTurnRate: 0.3, pitchMax: 20 }), angara, 2600)).toEqual({ ...own, maxTurnRate: 0.3, pitchMax: 20 });
    expect(pointMassGuidance(withOverrides(rigid, { kickAngle: 6 }), angara, 2600)).toEqual({ ...own, kickAngle: 3 });
    // a vehicle with one kick for both keeps what was typed
    const f9 = vehicleById('falcon9');
    expect(pointMassGuidance(withOverrides(guidanceForVehicle(f9, undefined, 'sixDof'), { kickAngle: 2.2 }), f9).kickAngle).toBe(2.2);
  });

  it('gives a mission one verdict in either model, on the panel and in the builder\'s review', () => {
    const angara = vehicleById('angaraa5');
    const at = (model: 'pointMass' | 'sixDof', payloadMass: number) => {
      const state = { ...watchMissionSettings('angaraA5Flight1', LAUNCH_TIME), orbitId: 'gto', orbit: { ...orbitById('gto') }, guidanceOverrides: {}, payloadMass, dynamics: { model, wind: 'calm', seed: 20260919 } } as Parameters<typeof missionConfigFromState>[0];
      const panel = Object.create(SetupPanel.prototype) as SetupPanel;
      panel.state = state as SetupPanel['state'];
      const verdict = (panel as unknown as { verdictAt(c: MissionConfig, mass: number): { level: string; cause: string } }).verdictAt(missionConfigFromState(state), payloadMass);
      const review = readiness(angara, reviewMission(angara, { orbitId: 'gto', siteId: 'plesetsk', payloadKg: payloadMass, sixDof: model === 'sixDof' }, LAUNCH_TIME));
      return { verdict: [verdict.level, verdict.cause], review: [review.verdict?.level, review.insertion?.reachesOrbit, review.insertion?.tInsertion] };
    };
    for (const kg of [1500, 5000]) {
      const rigid = at('sixDof', kg);
      expect(rigid, `${kg} kg`).toEqual(at('pointMass', kg));
      expect(rigid.verdict[0], `${kg} kg`).not.toBe('fail');
      expect(rigid.review[0], `${kg} kg`).not.toBe('fail');
      expect(rigid.review[1], `${kg} kg`).toBe(true);
    }
    // the probe as it was: the rigid body's guidance flown as a point mass
    const cfg = missionConfigFromState({ ...watchMissionSettings('angaraA5Flight1', LAUNCH_TIME), guidanceOverrides: {}, dynamics: { model: 'sixDof', wind: 'calm', seed: 20260919 } } as Parameters<typeof missionConfigFromState>[0]);
    expect(probeInsertion({ ...cfg, dynamics: { ...cfg.dynamics!, model: 'pointMass' } }).endedWith).toBe('evt.vehicleLost');
    expect(probeForVerdict(cfg).reachesOrbit).toBe(true);
  }, 60_000);
});
