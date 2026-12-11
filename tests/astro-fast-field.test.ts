/**
 * `astro: the fast field is the general field` (plan S20-WL, Task 1; Task 2, item 2). The fast routine W-L puts in
 * place in src/astro/base/gravity.ts (two work arrays kept, the recursion's square roots and quotients tabled per field)
 * gives the doubles of today's general routine, kept as code in tests/fixtures/astro/wl/legacy-field.ts, every component
 * bit for bit, for (n, m) = (20, 20), (2, 0), (2, 2) and (0, 0), at 200,000 points of a Halton sequence in radius
 * (6,356 km to 42,164 km), sin(latitude) and longitude, whose bases and first index are in
 * tests/fixtures/astro/wl/samples.json. Reference: today's routine (air section 2: 600,000 of 600,000 components).
 * It passes today, the two routines being one; it guards item 2.
 */
import { describe, expect, it } from 'vitest';
import { fieldAcceleration } from '../src/astro/base/gravity';
import { EGM2008_20 } from '../src/astro/base/egm2008-20';
import { fieldAcceleration as legacyFieldAcceleration } from './fixtures/astro/wl/legacy-field';

interface FieldSamples {
  halton: { bases: number[]; start: number; count: number };
  radius: [number, number]; sinLat: [number, number]; lon: [number, number];
  degreeOrder: [number, number][];
}
const SAMPLES = Object.values(import.meta.glob('./fixtures/astro/wl/samples.json', { import: 'default', eager: true }) as Record<string, { field: FieldSamples }>)[0].field;

/** The radical inverse of i in base b. */
function halton(i: number, b: number): number {
  let f = 1, r = 0;
  while (i > 0) { f /= b; r += f * (i % b); i = Math.floor(i / b); }
  return r;
}

describe('astro: the fast field is the general field', () => {
  it('gives today\'s routine\'s doubles, bit for bit, at 200,000 points for four cuts', { timeout: 120_000 }, () => {
    const { bases, start, count } = SAMPLES.halton;
    expect(bases).toEqual([2, 3, 5]);
    expect(count).toBe(200000);
    expect(SAMPLES.degreeOrder).toEqual([[20, 20], [2, 0], [2, 2], [0, 0]]);
    const [r0, r1] = SAMPLES.radius, [s0, s1] = SAMPLES.sinLat, [l0, l1] = SAMPLES.lon;
    const misses: string[] = [];
    let compared = 0, differing = 0;
    for (let i = start; i < start + count; i++) {
      const rad = r0 + (r1 - r0) * halton(i, 2);
      const lat = Math.asin(s0 + (s1 - s0) * halton(i, 3));
      const lon = l0 + (l1 - l0) * halton(i, 5);
      const p = { x: rad * Math.cos(lat) * Math.cos(lon), y: rad * Math.cos(lat) * Math.sin(lon), z: rad * Math.sin(lat) };
      for (const [n, m] of SAMPLES.degreeOrder) {
        const got = fieldAcceleration(EGM2008_20, p, n, m), want = legacyFieldAcceleration(EGM2008_20, p, n, m);
        compared++;
        if (!(Object.is(got.x, want.x) && Object.is(got.y, want.y) && Object.is(got.z, want.z))) {
          differing++;
          if (misses.length < 10) misses.push(`point ${i} (${n}, ${m}): ${JSON.stringify(got)} against ${JSON.stringify(want)}`);
        }
      }
    }
    expect(compared).toBe(800000);
    expect({ differing, first: misses }).toEqual({ differing: 0, first: [] });
  });
});
