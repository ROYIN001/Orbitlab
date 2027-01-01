import { describe, expect, it, vi } from 'vitest';
import type { GuidanceParams, MissionConfig } from '../src/types';
import { orbitById } from '../src/data/orbits';
import { vehicleById } from '../src/data/vehicles';
import { designAscent } from '../src/physics/ascent-design';
import { DEFAULT_FAILURE, guidanceForVehicle } from '../src/physics/defaults';

/**
 * No mission is known any more on which the vehicle's own guidance ends on a target that no searched ascent does (TESS was one, until its parking orbit could
 * be at the target's perigee: S20-LV §24). So here every searched ascent is told that its mission missed, and only the vehicle's own is flown to its end.
 */
vi.mock('../src/physics/autotune', async (original) => {
  const real = await original<typeof import('../src/physics/autotune')>();
  return { ...real, flyToTarget: (cfg: MissionConfig, guidance: GuidanceParams, ...rest: number[]) => guidance.design ? { onOrbit: false } : real.flyToTarget(cfg, guidance, ...rest) };
});

describe('S20-LV: a searched ascent that misses', () => {
  it('gives way to the vehicle\'s own guidance on a transfer only that one ends on, once a parking orbit at the perigee has missed too', () => {
    const out = designAscent({
      vehicleId: 'falcon9', siteId: 'cape', satelliteId: 'earthObs', orbit: { ...orbitById('custom'), raanMode: 'free', perigee: 199e3, apogee: 269529e3, inclination: 28.5 },
      launchTime: new Date('2026-09-22T18:00:00Z'), payloadMassOverride: 362, guidance: guidanceForVehicle(vehicleById('falcon9')), guidanceResolved: true,
      failure: { ...DEFAULT_FAILURE }, boosterRecovery: false, dynamics: { model: 'pointMass', wind: 'calm', seed: 1 },
    });
    expect(out).toMatchObject({ config: null, best: null, reason: 'ownReaches' });
    expect(out.candidates.map((c) => [c.lowAltitude, c.reason, c.onTarget])).toEqual([[undefined, 'ok', false], [199e3, 'ok', false]]);
  }, 60_000);
});
