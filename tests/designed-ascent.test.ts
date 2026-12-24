import { describe, expect, it, vi } from 'vitest';
import { clearGuidance, DESIGNED_VEHICLES, designable, designSettings } from '../src/config/designed-ascent';
import { validateConfigInput, type ConfigInput } from '../src/config/validation';
import { TWO_BURN_INSERTION } from '../src/data/insertion-practice';
import { orbitById } from '../src/data/orbits';
import { vehicleById } from '../src/data/vehicles';
import { DEFAULT_FAILURE, guidanceForVehicle } from '../src/physics/defaults';
import { runDesignJob, type DesignReply, type DesignRequest, type DesignWorker } from '../src/physics/tune-job';
import type { MissionConfig } from '../src/types';

const mission = (more: Partial<ConfigInput> = {}): ConfigInput => ({
  vehicleId: 'h2a202', satelliteId: 'earthObs', siteId: 'tanegashima', orbit: { ...orbitById('sso') }, launchTime: new Date('2026-09-22T18:00:00Z'),
  payloadMass: 3500, guidanceOverrides: {}, failure: { ...DEFAULT_FAILURE }, boosterRecovery: false, dynamics: { model: 'pointMass', wind: 'calm', seed: 1 }, ...more,
});
const peg = { law: 'peg', cycleS: 4 } as const;
/** A designed mission's configuration, as `designAscent` returns it. */
const designed = (direct: boolean): MissionConfig => ({
  vehicleId: 'h2a202', satelliteId: 'earthObs', siteId: 'tanegashima', orbit: { ...orbitById('sso') }, launchTime: new Date('2026-09-22T18:00:00Z'),
  guidance: { ...guidanceForVehicle(vehicleById('h2a202')), kickAngle: 1.65, kickDuration: 12, maxTurnRate: 1, parkingAltitude: direct ? 600e3 : 0, design: { handoverQ: 500, ...(direct ? { direct } : {}), azimuthDeg: 110 } },
  guidanceResolved: true, failure: { ...DEFAULT_FAILURE }, boosterRecovery: false, payloadMassOverride: 3500,
  dynamics: { model: 'sixDof', wind: 'shear', seed: 7, explicitGuidance: peg },
});

describe('S20-LV: which missions fly an ascent designed for them', () => {
  it('takes the vehicles flown over the fleet, on guidance nobody has set', () => {
    expect(designable(mission())).toBe(true);
    for (const id of DESIGNED_VEHICLES) expect(vehicleById(id).id).toBe(id);
    for (const id of Object.keys(TWO_BURN_INSERTION)) expect(DESIGNED_VEHICLES).toContain(id);
    const own = structuredClone(vehicleById('h2a202'));
    for (const [why, more] of Object.entries<Partial<ConfigInput>>({
      'another vehicle': { vehicleId: 'protonm', siteId: 'baikonur' }, 'a vehicle of its own': { vehicleSpec: { ...own, id: 'mine' }, vehicleId: 'mine' },
      'a kick set by hand': { guidanceOverrides: { kickAngle: 3 } }, 'an explicit law set by hand': { dynamics: { model: 'pointMass', wind: 'calm', seed: 1, explicitGuidance: { law: 'igm' } } },
      'a crew': { vehicleId: 'falcon9', siteId: 'cape', satelliteId: 'crew' }, 'a flight to the station': { rendezvous: { profile: 'fast' } as unknown as ConfigInput['rendezvous'] },
      'a flight that comes back down': { orbit: { ...orbitById('sso'), suborbital: true } },
    })) expect(designable(mission(more)), why).toBe(false);
    expect(designable(mission({ vehicleId: 'falcon9', siteId: 'cape' }))).toBe(true);
    for (const [vehicleId, siteId] of [['h2a202', 'tanegashima'], ['falcon9', 'cape']]) expect(designable(mission({ vehicleId, siteId, orbit: { ...orbitById('gto') } }))).toBe(true);
  });

  it('keeps a design as figures a mission may carry, and takes back what it brought', () => {
    const low = designSettings(designed(false)), straight = designSettings(designed(true));
    expect(low).toEqual({ guidance: { kickAngle: 1.65, kickDuration: 12, maxTurnRate: 1, design: { handoverQ: 500, azimuthDeg: 110 } }, explicitGuidance: peg });
    expect(straight.guidance.parkingAltitude).toBe(600e3);
    // a low insertion at a height of its own is part of the design too (Vega-C)
    const cfg = designed(false);
    expect(designSettings({ ...cfg, guidance: { ...cfg.guidance, parkingAltitude: 276e3 } }).guidance.parkingAltitude).toBe(276e3);
    const s = mission({ guidanceOverrides: straight.guidance, dynamics: { model: 'sixDof', wind: 'shear', seed: 7, explicitGuidance: straight.explicitGuidance } });
    expect(validateConfigInput(s)).toEqual([]);
    expect(designable(s)).toBe(false);
    clearGuidance(s);
    expect(s.guidanceOverrides).toEqual({});
    expect(s.dynamics).toEqual({ model: 'sixDof', wind: 'shear', seed: 7 });
    expect(designable(s)).toBe(true);
    // a law chosen by hand after the design, or without one, stays
    for (const [law, overrides] of [[{ law: 'igm' }, straight.guidance], [{ law: 'peg', cycleS: 2 }, straight.guidance], [peg, { kickAngle: 3 }]] as const) {
      const kept = mission({ guidanceOverrides: { ...overrides }, dynamics: { model: 'pointMass', wind: 'calm', seed: 1, explicitGuidance: law } });
      clearGuidance(kept);
      expect(kept.guidanceOverrides).toEqual({});
      expect(kept.dynamics!.explicitGuidance).toEqual(law);
    }
  });

  it('asks the worker for a design, counts its flights and gives null where none was found', async () => {
    for (const result of [designSettings(designed(true)), null]) {
      const worker: DesignWorker = { onmessage: null, onerror: null, onmessageerror: null, postMessage: vi.fn<(request: DesignRequest) => void>(), terminate: vi.fn<() => void>() };
      const flights: number[] = [], cfg = designed(true);
      const job = runDesignJob(cfg, new AbortController().signal, (n) => flights.push(n), () => worker);
      expect(worker.postMessage).toHaveBeenCalledExactlyOnceWith({ design: cfg });
      const reply = (data: DesignReply): void => worker.onmessage!({ data } as MessageEvent<DesignReply>);
      reply({ type: 'progress', progress: 1 });
      reply({ type: 'progress', progress: 2 });
      reply({ type: 'result', result });
      expect(await job).toEqual(result);
      expect(flights).toEqual([1, 2]);
      expect(worker.terminate).toHaveBeenCalledOnce();
    }
  });
});
