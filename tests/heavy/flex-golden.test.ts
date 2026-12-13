import { describe, expect, it } from 'vitest';
import { flightFingerprint, GOLDEN, GOLDEN_FLIGHTS } from '../flex-golden-harness';

// Whole missions with the P05 options off, re-recorded for W-L.
describe('six-DOF missions without the flexible-body options', () => {
  it.each(GOLDEN_FLIGHTS.map((f) => [f.vehicle, f] as const))('%s flies its mission exactly as recorded', async (_id, flight) => {
    expect(await flightFingerprint(flight, 30 * 3600)).toBe(GOLDEN[flight.vehicle].mission);
  }, 600_000);
});
