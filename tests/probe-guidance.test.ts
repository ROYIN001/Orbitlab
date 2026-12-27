import { describe, expect, it } from 'vitest';
import { missionConfigFromState } from '../src/lessons/config';
import { satelliteById } from '../src/data/satellites';
import { orbitById } from '../src/data/orbits';
import { siteById } from '../src/data/sites';
import { ALL_VEHICLES, payloadVehicle, vehicleById } from '../src/data/vehicles';
import { readiness } from '../src/design/readiness';
import { reviewMission } from '../src/design/review-model';
import { probeForVerdict, probeInsertion } from '../src/physics/autotune';
import { DEFAULT_FAILURE, guidanceForVehicle, pointMassGuidance, withOverrides } from '../src/physics/defaults';
import { planMission } from '../src/physics/mission';
import { SetupPanel } from '../src/ui/panel';
import { watchMissionSettings } from '../src/ui/watch-missions';
import type { GuidanceParams, MissionConfig } from '../src/types';
import { LAUNCH_TIME } from './fleet-harness';

/**
 * The pages fly the insertion probe as a point mass whatever model the mission flies in, so the probe needs the point mass's
 * guidance. It had the rigid body's: Angara-A5's kick of 7 degrees where the point mass has 3.5 broke the probe up, and the
 * setup panel, which opens on six-DOF, called every payload above 1.3 t beyond a rocket that delivers 5 t.
 */
const flight = (vehicleId: string, satelliteId: string, siteId: string, orbitId: string, payloadMassOverride: number, over: Partial<GuidanceParams> = {}, model: 'pointMass' | 'sixDof' = 'sixDof'): MissionConfig => ({
  vehicleId, satelliteId, siteId, orbit: orbitById(orbitId), launchTime: LAUNCH_TIME, payloadMassOverride, boosterRecovery: false, failure: { ...DEFAULT_FAILURE },
  guidance: withOverrides(guidanceForVehicle(payloadVehicle(vehicleById(vehicleId), satelliteById(satelliteId)), undefined, model, payloadMassOverride), over),
  guidanceResolved: true, dynamics: { model, wind: 'calm', seed: 20260919 },
});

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

  // A wide kick takes a second a degree. Halved with the rigid body's 14 s left on it, it was so gentle that the probe reached orbit where the six-DOF flight breaks up.
  it('gives an operator\'s kick the time it takes, or the time the operator set', () => {
    const angara = vehicleById('angaraa5'), rigid = guidanceForVehicle(angara, undefined, 'sixDof', 2600), own = guidanceForVehicle(angara, undefined, 'pointMass', 2600);
    expect(withOverrides(rigid, { kickAngle: 14 }).kickDuration).toBe(14);
    expect(pointMassGuidance(withOverrides(rigid, { kickAngle: 14 }), angara, 2600)).toEqual({ ...own, kickAngle: 7, kickDuration: 8 });
    expect(pointMassGuidance(withOverrides(rigid, { kickAngle: 20 }), angara, 2600)).toEqual({ ...own, kickAngle: 10, kickDuration: 10 });
    expect(pointMassGuidance(withOverrides(rigid, { kickAngle: 14, kickDuration: 20 }), angara, 2600)).toEqual({ ...own, kickAngle: 7, kickDuration: 20 });
    expect(probeForVerdict(flight('angaraa5', 'cubesats', 'plesetsk', 'gto', 2600, { kickAngle: 10 })).reachesOrbit).toBe(true);
    expect(probeForVerdict(flight('angaraa5', 'cubesats', 'plesetsk', 'gto', 2600, { kickAngle: 14 })).endedWith).toBe('evt.vehicleLost');
  });

  // Soyuz-2.1a flies a stored programme until an operator's pitch-over puts it aside. Its rigid body turns at 0.5 deg/s and the point mass at 0.3:
  // an operator's 0.3 looked like no edit once converted, and the probe flew the programme where the flight runs dry.
  it('puts a stored programme aside where the operator\'s values do, though they be the point mass\'s own', () => {
    const crewed = payloadVehicle(vehicleById('soyuz21a'), satelliteById('crew')), rigid = guidanceForVehicle(crewed, undefined, 'sixDof', 7150);
    expect(pointMassGuidance(rigid, crewed, 7150).pitchProgram).toBeDefined();
    for (const over of [{ maxTurnRate: 0.3 }, { pitchOverAltitude: 200 }, { kickDuration: 8 }]) {
      expect(pointMassGuidance(withOverrides(rigid, over), crewed, 7150).pitchProgram, JSON.stringify(over)).toBeUndefined();
      expect(probeForVerdict(flight('soyuz21a', 'crew', 'baikonur', 'iss', 7150, over)).endedWith, JSON.stringify(over)).toBe('evt.outOfPropellant');
    }
    expect(probeForVerdict(flight('soyuz21a', 'crew', 'baikonur', 'iss', 7150)).reachesOrbit).toBe(true);
  });

  it('counts a crew that left its rocket on the way up as in no orbit', () => {
    const lost = probeForVerdict({ ...flight('soyuz21a', 'crew', 'baikonur', 'iss', 7150, { kickAngle: 30 }, 'pointMass') });
    expect(lost).toMatchObject({ reachesOrbit: false, tInsertion: -1, endedWith: 'evt.abort' });
  });

  it('gives a mission one verdict in either model, on the panel and in the builder\'s review', () => {
    const angara = vehicleById('angaraa5');
    const at = (model: 'pointMass' | 'sixDof', payloadMass: number) => {
      const state = { ...watchMissionSettings('angaraA5Flight1', LAUNCH_TIME), orbitId: 'gto', orbit: { ...orbitById('gto') }, guidanceOverrides: {}, payloadMass, dynamics: { model, wind: 'calm', seed: 20260919 } } as Parameters<typeof missionConfigFromState>[0];
      const panel = Object.create(SetupPanel.prototype) as SetupPanel;
      panel.state = state as SetupPanel['state'];
      const verdict = (panel as unknown as { verdictAt(c: MissionConfig, mass: number): { level: string; cause: string } }).verdictAt(missionConfigFromState(state), payloadMass);
      // as `refresh()` leaves it before each verdict on the page
      Object.assign(panel, { inputIssues: new Map(), probeCache: null, probedFor: '', siteReassigned: false });
      Object.assign(panel, { planCache: planMission(panel.getConfig(), siteById('plesetsk'), angara) });
      (panel as unknown as { refreshInsertionProbe(): void }).refreshInsertionProbe();
      const live = panel.feasibility();
      const review = readiness(angara, reviewMission(angara, { orbitId: 'gto', siteId: 'plesetsk', payloadKg: payloadMass, sixDof: model === 'sixDof' }, LAUNCH_TIME));
      return { verdict: [verdict.level, verdict.cause], live: [live.level, live.cause], review: [review.verdict?.level, review.insertion?.reachesOrbit, review.insertion?.tInsertion] };
    };
    for (const kg of [1500, 5000]) {
      const rigid = at('sixDof', kg);
      expect(rigid, `${kg} kg`).toEqual(at('pointMass', kg));
      expect(rigid.verdict[0], `${kg} kg`).not.toBe('fail');
      expect(rigid.live, `${kg} kg`).toEqual(rigid.verdict);
      expect(rigid.review[0], `${kg} kg`).not.toBe('fail');
      expect(rigid.review[1], `${kg} kg`).toBe(true);
    }
    // the probe as it was: the rigid body's guidance flown as a point mass
    const cfg = missionConfigFromState({ ...watchMissionSettings('angaraA5Flight1', LAUNCH_TIME), guidanceOverrides: {}, dynamics: { model: 'sixDof', wind: 'calm', seed: 20260919 } } as Parameters<typeof missionConfigFromState>[0]);
    expect(probeInsertion({ ...cfg, dynamics: { ...cfg.dynamics!, model: 'pointMass' } }).endedWith).toBe('evt.vehicleLost');
    expect(probeForVerdict(cfg).reachesOrbit).toBe(true);
  }, 60_000);
});
