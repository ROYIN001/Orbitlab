/**
 * `astro: NRLMSISE-00 moved` (plan S20-WL, Task 1; Task 2, item 3). The case itself is held by three files that pass today
 * and must keep passing unchanged (tests/eo-phy-6/msis-order.test.ts, tests/msis.test.ts and tests/activity.test.ts, the
 * last with its imports of `gmst` and `geodeticToEcef` on their frozen copies), with W-O's reference
 * tests/eo-phy-6/ref/msis.json unmoved. This file adds what the interface says of the move: msis.ts, msis-data.ts and
 * activity.ts live in src/astro/base/ and the old paths under src/astro/propagate/ are re-exports of them (one-line
 * `export * from '../base/…'`), so that a test or caller of either path reads the same functions; `msisInputEarthFixed`
 * lives in the new src/astro/base/air.ts and density.ts re-exports it. The move is byte for byte: that is the reviewer's
 * diff to read, not a hash here, since Task 3's speed work may still change NRLMSISE-00's allocations bit for bit.
 * It fails today: the base's modules do not exist yet.
 */
import { describe, expect, it } from 'vitest';
import * as baseMsis from '../src/astro/base/msis';
import * as baseMsisData from '../src/astro/base/msis-data';
import * as baseActivity from '../src/astro/base/activity';
import * as baseAir from '../src/astro/base/air';
import * as oldMsis from '../src/astro/propagate/msis';
import * as oldMsisData from '../src/astro/propagate/msis-data';
import * as oldActivity from '../src/astro/propagate/activity';
import * as density from '../src/astro/propagate/density';

/** Each module's exports, as [name, value] pairs sorted by name. */
const exportsOf = (m: Record<string, unknown>) => Object.keys(m).sort().map((k) => [k, m[k]]);

describe('astro: NRLMSISE-00 moved', () => {
  it('the old paths re-export the base\'s NRLMSISE-00, its coefficients and its activity, the same objects', () => {
    for (const [old, now] of [[oldMsis, baseMsis], [oldMsisData, baseMsisData], [oldActivity, baseActivity]] as const) {
      const a = exportsOf(old as Record<string, unknown>), b = exportsOf(now as Record<string, unknown>);
      expect(a.map(([k]) => k)).toEqual(b.map(([k]) => k));
      for (let i = 0; i < a.length; i++) expect(Object.is(a[i][1], b[i][1]), String(a[i][0])).toBe(true);
    }
    expect(typeof baseMsis.msisDensity).toBe('function');
    expect(typeof baseActivity.indicesAt).toBe('function');
  });

  it('msisInputEarthFixed lives in src/astro/base/air.ts, and density.ts re-exports it', () => {
    expect(typeof baseAir.msisInputEarthFixed).toBe('function');
    expect(Object.is(density.msisInputEarthFixed, baseAir.msisInputEarthFixed)).toBe(true);
  });

  it('W-O\'s reference, tests/eo-phy-6/ref/msis.json, is unmoved', async () => {
    const text = Object.values(import.meta.glob('./eo-phy-6/ref/msis.json', { query: '?raw', import: 'default', eager: true }) as Record<string, string>)[0];
    const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)));
    const sha = [...digest].map((b) => b.toString(16).padStart(2, '0')).join('');
    expect(sha).toBe('f70f007b82cb67dfc5e666a18290f06875e8722fbda8671fb815996a420a6610');
  });
});
