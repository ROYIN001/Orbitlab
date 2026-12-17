/**
 * Cases added after the review round of OE-8 Task 2 (`observe` of src/astro/tools/observe.ts;
 * docs/development/plan/S20-3B-OE8.md, section 7). The reviewer's deliberate breaks of the module that
 * tests/astro-tools-observe.test.ts let pass and that change a number: each case below pins one sentence of the text.
 * The acceptance rows themselves stay in that file.
 */
import { describe, expect, it } from 'vitest';
import exactFixture from './fixtures/astro/tools/observe/exact-observe.json';
import { observe, type ObservationField, type ObservingSite } from '../src/astro/tools/observe';
import type { State } from '../src/astro/base/frames';

const C = 299792458;
const GM = 3.986004418e14;
const FIELD: ObservationField = { gm: GM, j2: 0, radius: 6378137 };
const ZERO = { x: 0, y: 0, z: 0 };
const SITE: ObservingSite = {
  r: { x: 0, y: 0, z: 6378137 }, v: ZERO, a: ZERO,
  east: { x: 1, y: 0, z: 0 }, north: { x: 0, y: 1, z: 0 }, up: { x: 0, y: 0, z: 1 },
};
const allNaN = (a: number[]) => a.length > 0 && a.every((x) => Number.isNaN(x));
const allFinite = (a: number[]) => a.length > 0 && a.every((x) => Number.isFinite(x));

interface ExactKind { value: number[]; partials: number[]; differences: number[] }
interface Exact {
  field: ObservationField;
  cases: { site: string; orbit: string; elevation: number; sat: number[]; station: number[]; kinds: Record<string, ExactKind> }[];
}
const EXACT = exactFixture as unknown as Exact;
const v3 = (a: readonly number[], i: number) => ({ x: a[i], y: a[i + 1], z: a[i + 2] });

describe('observe: cases from the review round', () => {
  it('from the text: the down leg takes at most ten iterates after 0, and the delay is the tenth where the fixed point is not reached by then', () => {
    // A satellite 1,000 km overhead, receding along the line of sight at half the speed of light: each iterate
    // halves the distance to the fixed point, so ten iterates leave it 1e-3 of the delay away.
    const r = { x: 0, y: 0, z: 7378137 }, v = { x: 0, y: 0, z: C / 2 };
    const g = -GM / r.z ** 2;
    const taus = [0];
    for (let k = 0; k < 12; k++) {
      const t = taus[k];
      taus.push(Math.abs(r.z - SITE.r.z - v.z * t + 0.5 * g * t * t) / C);
    }
    const o = observe('range', false, { r, v }, SITE, FIELD);
    expect(Math.abs(o.delay / taus[10] - 1)).toBeLessThan(1e-14);
    expect(Math.abs(taus[9] / taus[10] - 1)).toBeGreaterThan(1e-4);
    expect(Math.abs(taus[11] / taus[10] - 1)).toBeGreaterThan(1e-4);
  });

  it('from the text: an azimuth that rounds to 2 pi is returned in [0, 2 pi)', () => {
    // East of the site by -1e-10 m at a million metres north: atan2 gives -1e-16, and 2 pi plus that is 2 pi.
    const sat: State = { r: { x: -1e-10, y: 1e6, z: 6378137 + 1e5 }, v: ZERO };
    const o = observe('azimuth-elevation', false, sat, SITE, FIELD);
    expect(o.value[0]).toBeGreaterThanOrEqual(0);
    expect(o.value[0]).toBeLessThan(2 * Math.PI);
  });

  it('from the text: c + u . v_e not above 0 is refused, in every kind; c - u_u . V_t not above 0 refuses the two-way kinds only', () => {
    // a satellite 500 km up and 100 km east of the zenith, and u its direction from the site
    const above = { x: 1e5, y: 0, z: 6878137 };
    const L = Math.hypot(above.x, above.z - SITE.r.z), u = { x: above.x / L, y: 0, z: (above.z - SITE.r.z) / L };
    const along = (s: number) => ({ x: s * u.x, y: 0, z: s * u.z });
    // the satellite approaching the site at twice the speed of light
    for (const [kind, two] of [['azimuth-elevation', false], ['range', false], ['range-rate', false], ['range', true], ['range-rate', true]] as const) {
      const o = observe(kind, two, { r: above, v: along(-2 * C) }, SITE, FIELD);
      expect(allNaN(o.value) && allNaN(o.partials) && Number.isNaN(o.delay), `${kind} ${two ? 'two-way' : 'one-way'}`).toBe(true);
    }
    // the site moving towards the satellite at twice the speed of light: the down leg is a good one
    const fast: ObservingSite = { ...SITE, v: along(2 * C) };
    for (const kind of ['range', 'range-rate'] as const) {
      const one = observe(kind, false, { r: above, v: ZERO }, fast, FIELD);
      expect(allFinite(one.value) && allFinite(one.partials) && Number.isFinite(one.delay), `${kind} one-way`).toBe(true);
      const two = observe(kind, true, { r: above, v: ZERO }, fast, FIELD);
      expect(allNaN(two.value) && allNaN(two.partials) && Number.isNaN(two.delay), `${kind} two-way`).toBe(true);
    }
  });

  it('from the text: the up leg\'s partial carries (u_u . V_t) dtau_d: the two-way partials within 1e-13 of their block against the formulas in 50 digits, below 85 deg', () => {
    // Doubles hold these rows to a few 1e-16 (the reviewer measured 3e-16 to 7e-16); leaving that term out moves
    // them by 9.9e-13 of the block, under O2's 1e-12.
    let worst = 0, where = '';
    for (const c of EXACT.cases) {
      if (c.elevation >= 85) continue;
      for (const [key, kind] of [['range2', 'range'], ['rangeRate2', 'range-rate']] as const) {
        const o = observe(kind, true, { r: v3(c.sat, 0), v: v3(c.sat, 3) }, {
          r: v3(c.station, 0), v: v3(c.station, 3), a: v3(c.station, 6), east: v3(c.station, 9), north: v3(c.station, 12), up: v3(c.station, 15),
        }, EXACT.field);
        const ref = c.kinds[key].partials;
        for (const b of [0, 3]) {
          const n = Math.hypot(ref[b], ref[b + 1], ref[b + 2]);
          const e = Math.max(...[0, 1, 2].map((j) => Math.abs(o.partials[b + j] - ref[b + j]))) / n;
          if (!(e <= worst)) { worst = e; where = `${c.orbit} from ${c.site} at ${c.elevation.toFixed(1)} deg, ${key}, ${b ? 'velocity' : 'position'} block`; }
        }
      }
    }
    expect(worst, where).toBeLessThanOrEqual(1e-13);
  });
});
