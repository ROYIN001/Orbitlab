import { describe, expect, it } from 'vitest';
import { missionConfigFromState } from '../src/lessons/config';
import { DEFAULT_FAILURE, DEFAULT_GUIDANCE, guidanceForVehicle, turnRateFor } from '../src/physics/defaults';
import { Simulation } from '../src/physics/simulation';
import { remix, REMIX_TURN_RATE } from '../src/design/remix';
import { orbitById } from '../src/data/orbits';
import { satelliteById } from '../src/data/satellites';
import { VEHICLES, vehicleById } from '../src/data/vehicles';
import { watchMissionSettings } from '../src/ui/watch-missions';
import { SetupPanel } from '../src/ui/panel';
import type { MissionConfig } from '../src/types';
import { LAUNCH_TIME } from './fleet-harness';

/**
 * A vehicle that turns over by what it carries (`VehicleSpec.turnRateByPayload`): Angara-A5, whose stages have zones to fall
 * in (docs/VALIDATION.md, F17). What is asked here is that one rate is worked out for one payload and that every caller
 * flies it; which rates they are was measured on the drop zones.
 */
const angara = vehicleById('angaraa5');
const mission = (over: Partial<MissionConfig>): MissionConfig => ({ vehicleId: 'angaraa5', satelliteId: 'cubesats', siteId: 'plesetsk', orbit: orbitById('gto'),
  launchTime: LAUNCH_TIME, guidance: { ...DEFAULT_GUIDANCE }, failure: { ...DEFAULT_FAILURE }, boosterRecovery: false, ...over });
const flown = (over: Partial<MissionConfig>) => new Simulation(mission(over), { headless: true }).cfg.guidance.maxTurnRate;

describe('the turn by payload', () => {
  it('goes straight between the points, to a hundredth, and holds the ends', () => {
    // within a hundredth of the fastest turn that keeps the URM-2 inside its zone, but for 3 t: 0.44 there, and 0.41 is held
    for (const [kg, rate] of [[0, 0.18], [100, 0.19], [300, 0.21], [500, 0.22], [1000, 0.26], [1500, 0.31], [1830, 0.33], [2000, 0.35], [2250, 0.37], [2500, 0.39], [2750, 0.41], [3000, 0.41]]) {
      expect(turnRateFor(angara, kg), `${kg} kg`).toBe(rate);
    }
    expect([5200, 24500].map((kg) => turnRateFor(angara, kg))).toEqual([0.41, 0.41]);
    expect([500, 1000, 1500, 2500].map((kg) => turnRateFor({ turnRateByPayload: [[1000, 0.2], [2000, 0.4]] }, kg))).toEqual([0.2, 0.2, 0.3, 0.4]);
    expect(turnRateFor({ turnRateByPayload: [[1000, 0.3]] }, 2000)).toBe(0.3);
    expect(turnRateFor({ turnRateByPayload: [] }, 2000)).toBeUndefined();
  });

  it('is what the vehicle flies in either model, and only the turn of it', () => {
    const own = guidanceForVehicle(angara);
    expect(own.maxTurnRate, 'without a payload to go by').toBe(0.33);
    expect(guidanceForVehicle(angara, undefined, 'pointMass', 5200)).toEqual({ ...own, maxTurnRate: 0.41 });
    expect(guidanceForVehicle(angara, undefined, 'sixDof', 5200)).toEqual({ ...guidanceForVehicle(angara, undefined, 'sixDof'), maxTurnRate: 0.41 });
    for (const v of VEHICLES) if (v.id !== 'angaraa5') expect(guidanceForVehicle(v, undefined, 'pointMass', 1000), v.id).toEqual(guidanceForVehicle(v));
  });

  it('reaches a flight whose caller gave no guidance of its own, by the payload flown', () => {
    expect(flown({ payloadMassOverride: 5200 })).toBe(0.41);
    expect(flown({ payloadMassOverride: 1000 })).toBe(0.26);
    expect(flown({ satelliteId: 'comsat' }), 'the satellite\'s own mass').toBe(turnRateFor(angara, satelliteById('comsat').mass));
    // a rate that was set is flown, the vehicle's one rate too
    expect(flown({ payloadMassOverride: 5200, guidance: { ...DEFAULT_GUIDANCE, maxTurnRate: 0.5 } })).toBe(0.5);
    expect(flown({ payloadMassOverride: 5200, guidance: { ...guidanceForVehicle(angara), maxTurnRate: 0.33 }, guidanceResolved: true })).toBe(0.33);
  });

  it('is the same in the setup panel, a lesson and the flight', () => {
    const state = { ...watchMissionSettings('angaraA5Flight1', LAUNCH_TIME), guidanceOverrides: {} };
    for (const payloadMass of [900, 2000, 4000]) {
      const panel = Object.create(SetupPanel.prototype) as SetupPanel;
      panel.state = { ...state, payloadMass } as SetupPanel['state'];
      const cfg = missionConfigFromState({ ...state, payloadMass } as Parameters<typeof missionConfigFromState>[0]);
      expect(cfg.guidance.maxTurnRate, `${payloadMass} kg`).toBe(turnRateFor(angara, payloadMass));
      expect(panel.guidance.maxTurnRate, `${payloadMass} kg`).toBe(cfg.guidance.maxTurnRate);
      expect(new Simulation(cfg, { headless: true }).cfg.guidance.maxTurnRate, `${payloadMass} kg`).toBe(cfg.guidance.maxTurnRate);
    }
  });

  it('stays with the stack it was measured on', () => {
    const longer = remix(angara, [{ op: 'stretch', target: { stage: 0 }, factor: 1.1 }], 'custom-a', 'A').spec;
    expect(longer.turnRateByPayload).toBeUndefined();
    expect(guidanceForVehicle(longer, undefined, 'pointMass', 5200).maxTurnRate).toBeLessThanOrEqual(REMIX_TURN_RATE);
  });
});
