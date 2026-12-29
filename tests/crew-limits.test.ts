/**
 * The published limits for a crew's load (src/physics/crew-limits.ts) against
 * the tables they are read from, NASA-STD-3001 Vol. 2 Rev. F, Tables 6.5-1
 * and 6.5-2 (upper limits, seated), and the meter that says which of them a flight kept
 * within. Table 6.5-1's were taken before any abort was measured against them; the one
 * from the side was added when an abort near max q had been seen to need it.
 */
import { describe, expect, it } from 'vitest';
import { CREW_LIMITS, LoadMeter, allowedTime } from '../src/physics/crew-limits';
import { G0 } from '../src/physics/constants';

/** A load of `along` g from back to chest held for `seconds`, with `across` square to it, between stretches at 1 g, as the escape reports it. */
function held(...pulses: [along: number, seconds: number, across?: number][]): LoadMeter {
  const meter = new LoadMeter(), dt = 0.01;
  let t = 0;
  meter.add(t, 1);
  for (const [along, seconds, across] of pulses) {
    for (let k = 0, n = Math.round(seconds / dt); k <= n; k++) { t += dt; meter.add(t, along, across); }
    t += dt;
    meter.add(t, 1);
  }
  return meter;
}

describe('how long a crew may be held at a load', () => {
  it('gives the table\'s times at the table\'s loads, and falls between them on the logarithmic line', () => {
    for (const limit of [CREW_LIMITS.nominal, CREW_LIMITS.emergency, CREW_LIMITS.across]) {
      for (const [seconds, load] of limit) expect(allowedTime(limit, load)).toBeCloseTo(seconds, 9);
      for (let i = 1; i < limit.length; i++) {
        const [t0, a0] = limit[i - 1], [t1, a1] = limit[i];
        expect(allowedTime(limit, Math.sqrt(a0 * a1))).toBeCloseTo(Math.sqrt(t0 * t1), 9);
      }
      // the standard starts at half a second, and past its last point the limit stays
      expect(allowedTime(limit, 1000)).toBe(0.5);
      expect(allowedTime(limit, limit[limit.length - 1][1] * 0.999)).toBe(Infinity);
    }
  });

  it('tells a load a crew may be held at from one it may not, by its length', () => {
    // 16 g (157 m/s²) for 5 s is the table's own point for a normal flight
    const g16 = 157 / G0;
    expect(held([g16, 4.5]).load).toBe('nominal');
    expect(held([g16, 6]).load).toBe('emergency');
    // 21.3 g: 0.5 s at 19 g is the most a normal flight allows; the emergency's line allows 4.4 s
    expect(held([21.3, 0.3]).load).toBe('nominal');
    expect(held([21.3, 1]).load).toBe('emergency');
    expect(held([21.3, 5]).load).toBe('over');
    expect(held([45, 1]).load).toBe('over');
    // a tenth over the time allowed is over it: 18.1 g may last 0.94 s on a normal flight
    expect(held([18.1, 0.85]).load).toBe('nominal');
    expect(held([18.1, 1.04]).load).toBe('emergency');
    // past 300 s, where the normal limit's table ends, the emergency's goes on falling: 7 g may last 379 s
    expect(held([7, 600]).load).toBe('over');
  });

  it('says so when part of the load came from the side or along the spine, where the limits are far lower', () => {
    // 3 g from the side for half a second is the table's own point for a normal flight; 11 g from back to chest hides none of it
    expect(held([11, 1, 2.6]).load).toBe('nominal');
    expect(held([11, 0.4, 10]).load).toBe('nominal');
    expect(held([11, 1, 3.1]).load).toBe('across');
    expect(held([2, 1.4, 17.6]).load).toBe('across');
    expect(held([2, 1.4, 45]).load).toBe('across');
    // over the emergency's limit from back to chest, it is over any
    expect(held([45, 1, 45]).load).toBe('over');
  });

  it('counts one unbroken stretch at a time, and a load on the way to a higher one', () => {
    const g16 = 157 / G0;
    expect(held([g16, 3], [g16, 3]).load).toBe('nominal');
    // 6 s at 16 g, 0.4 s of them at 18.5 g: neither the higher load nor its end breaks the 16 g stretch
    const meter = new LoadMeter();
    for (let t = 0; t <= 6; t += 0.01) meter.add(t, t > 2 && t < 2.4 ? 18.5 : g16 * 1.001);
    expect(meter.load).toBe('emergency');
  });
});
