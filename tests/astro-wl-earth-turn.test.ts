/**
 * `astro-wl: the Orbit tools' Earth turn` (plan S20-WL, Task 3 (h): the Orbit tools' last old functions; the interface of
 * its one new module, src/orbit/earth-turn.ts, and its one new function, kepler.ts's `nodeLocalTimeAtFrame`, as ruled at
 * group (h)'s hand-off; §8, reader 2, point 9 and rule 3: a non-finite-input case for every new module). Both are for
 * speed: the Orbit tools ask for the Earth's turn and the Sun at every step of a search.
 *   - The turn, bit for bit, at the 1,688 instants of refs 4a, 1957 to 2049 (sun.json; they cross the committed table's
 *     start in 2019 and its end), with jd the instant as one number and u = jd2(jd):
 *     `temeToItrfMatrix(jd)` is `framesAt(u, tableEop(u)).temeToItrf` in all nine numbers; `temeToItrfAt(r, jd)` is
 *     `matVec` of that matrix on ordinary positions; `earthAngleAt(jd)` is `gmst1982(utcToUt1(u, tableEop(u).dut1))`;
 *     `siderealAngle(jd)` is `gmst1982(u)`. Every number is compared with Object.is, so that the sign of a zero counts
 *     too ("bit for bit") and the first difference is named. The instants where the table's dut1 is not zero are counted
 *     and held above zero, so that the case cannot pass on zero orientation alone.
 *   - The frame's local time: `nodeLocalTimeAtFrame(raan, jd)`, from the cheap Sun `sunTrack(tableEop)`, is within
 *     1e-10 / cos(23.45°) rad × 12/π h (4.164e-10 h) of `nodeLocalTime(raan, jd)` (the cheap route's 1e-10 rad of
 *     `astro: the Sun of date` on the Sun's direction, as right ascension at the obliquity, as hours), the
 *     difference taken on the 24 h circle, for six nodes at the 10,000 seeded instants that case uses for the cheap route
 *     (samples.json's sunTrack.quiet: uniform in 1990 to 2060, the four nodes between the same two steps of TAI - UTC),
 *     each instant taken as one number a + b; and every value is in [0, 24).
 *   - Non-finite input: each function with its jd in turn NaN, +Infinity and -Infinity (and raan likewise for
 *     `nodeLocalTimeAtFrame`) returns NaN in every number and does not throw, where the ordinary values are finite.
 * It fails at its commit: src/orbit/earth-turn.ts and `nodeLocalTimeAtFrame` do not exist yet.
 */
import { describe, expect, it } from 'vitest';
import { earthAngleAt, siderealAngle, temeToItrfAt, temeToItrfMatrix } from '../src/orbit/earth-turn';
import { nodeLocalTime, nodeLocalTimeAtFrame } from '../src/orbit/kepler';
import { framesAt, gmst1982, matVec } from '../src/astro/base/frames';
import { jd2, utcToUt1 } from '../src/astro/base/time';
import { tableEop } from '../src/orbit/eop-table';
import type { Vec3 } from '../src/physics/vec3';

// the fixtures' JSON, read as its tables are
const FIXTURES = import.meta.glob('./fixtures/astro/wl/{sun,samples}.json', { import: 'default', eager: true }) as Record<string, any>;
const fixture = (name: string) => FIXTURES[`./fixtures/astro/wl/${name}`];
const ROWS = fixture('sun.json').rows as { ms: number; utc: [number, number] }[];
const QUIET = fixture('samples.json').sunTrack.quiet as [number, number][];

const BAD = [NaN, Infinity, -Infinity];
const JD = 2461299.0;   // 2026-09-15 12:00 UTC, inside the committed table
/** Ordinary TEME positions, m: 400 km up at 28.7° N, a GPS-like radius, a geostationary radius. */
const POSITIONS: Vec3[] = [
  { x: 6778137 * 0.6, y: 6778137 * 0.64, z: 6778137 * 0.48 },
  { x: -1.2e7, y: 2.1e7, z: -1.1e7 },
  { x: 42164000, y: 0, z: 0 },
];
/** Nodes, rad, around the circle. */
const NODES = [0, 0.7, 2.1, Math.PI, 4.4, 6.2];

/** Every number in a returned value (a number, a vector, a matrix, an object of numbers). */
function numbers(x: unknown): number[] {
  if (typeof x === 'number') return [x];
  if (Array.isArray(x)) return x.flatMap(numbers);
  if (x && typeof x === 'object') return Object.values(x).flatMap(numbers);
  return [];
}
const allNaN = (x: unknown) => { const n = numbers(x); return n.length > 0 && n.every((v) => Number.isNaN(v)); };
const allFinite = (x: unknown) => { const n = numbers(x); return n.length > 0 && n.every((v) => Number.isFinite(v)); };
/** The first place where two lists of numbers differ by Object.is, or '' when they are the same bits. */
function firstDiff(got: number[], want: number[]): string {
  if (got.length !== want.length) return `${got.length} numbers, want ${want.length}`;
  for (let k = 0; k < got.length; k++) if (!Object.is(got[k], want[k])) return `[${k}] ${got[k]}, want ${want[k]}`;
  return '';
}
/** |a - b| on the 24 h circle, hours. */
const onCircle = (a: number, b: number) => { const d = (((a - b) % 24) + 24) % 24; return Math.min(d, 24 - d); };

describe("astro-wl: the Orbit tools' Earth turn", () => {
  it('the turn, the Earth angle and the sidereal angle are framesAt\'s and gmst1982\'s on the table, bit for bit, at the 1,688 instants', () => {
    expect(ROWS).toHaveLength(1688);
    let matrixOff = 0, pointOff = 0, angleOff = 0, siderealOff = 0, withDut1 = 0;
    let firstMatrix = '', firstPoint = '', firstAngle = '', firstSidereal = '';
    for (const r of ROWS) {
      const jd = r.utc[0] + r.utc[1];
      const u = jd2(jd);
      const e = tableEop(u);
      if (e.dut1 !== 0) withDut1++;
      const when = `${new Date(r.ms).toISOString()} (jd ${jd})`;

      const want = framesAt(u, e).temeToItrf;
      const m = temeToItrfMatrix(jd);
      const dm = firstDiff([...m], [...want]);
      if (dm) { matrixOff++; if (!firstMatrix) firstMatrix = `temeToItrfMatrix at ${when}: ${dm}`; }

      for (const p of POSITIONS) {
        const w = matVec(want, p), g = temeToItrfAt(p, jd);
        const dp = firstDiff([g.x, g.y, g.z], [w.x, w.y, w.z]);
        if (dp) { pointOff++; if (!firstPoint) firstPoint = `temeToItrfAt((${p.x}, ${p.y}, ${p.z})) at ${when}: ${dp}`; }
      }

      const da = firstDiff([earthAngleAt(jd)], [gmst1982(utcToUt1(u, e.dut1))]);
      if (da) { angleOff++; if (!firstAngle) firstAngle = `earthAngleAt at ${when}: ${da}`; }

      const ds = firstDiff([siderealAngle(jd)], [gmst1982(u)]);
      if (ds) { siderealOff++; if (!firstSidereal) firstSidereal = `siderealAngle at ${when}: ${ds}`; }
    }
    // the table is read: not every instant is zero orientation
    expect(withDut1, 'instants where the table\'s dut1 is not zero').toBeGreaterThan(0);
    expect(matrixOff, firstMatrix).toBe(0);
    expect(pointOff, firstPoint).toBe(0);
    expect(angleOff, firstAngle).toBe(0);
    expect(siderealOff, firstSidereal).toBe(0);
  });

  it("the frame's local time is within 1e-10 / cos(23.45°) rad (4.164e-10 h) of nodeLocalTime on the 24 h circle, at the cheap route's 10,000 instants, and in [0, 24)", () => {
    expect(QUIET).toHaveLength(10000);
    let worst = 0, at = '', outside = 0, firstOutside = '';
    for (const [a, b] of QUIET) {
      const jd = a + b;
      for (const raan of NODES) {
        const got: number = nodeLocalTimeAtFrame(raan, jd);
        if (!(got >= 0 && got < 24)) { outside++; if (!firstOutside) firstOutside = `nodeLocalTimeAtFrame(${raan}, ${jd}) = ${got}`; }
        const d = onCircle(got, nodeLocalTime(raan, jd));
        if (!(d <= worst)) { worst = d; at = `node ${raan} at jd ${jd}`; }
      }
    }
    expect(outside, firstOutside).toBe(0);
    // a direction off by at most 1e-10 rad moves the right ascension by at most 1e-10 / cos δ rad, |δ| at most the obliquity (23.45°); × 12/π as hours
    const BOUND = (1e-10 / Math.cos((23.45 * Math.PI) / 180)) * (12 / Math.PI);
    expect(worst, `worst at ${at}`).toBeLessThanOrEqual(BOUND);
  }, 30_000);

  it('a non-finite jd (or raan) gives NaN in every number, and no throw', () => {
    const R = POSITIONS[0];
    const calls: [string, (jd: number) => unknown, number][] = [
      ['temeToItrfMatrix', (jd) => temeToItrfMatrix(jd), 9],
      ['temeToItrfAt', (jd) => temeToItrfAt(R, jd), 3],
      ['earthAngleAt', (jd) => earthAngleAt(jd), 1],
      ['siderealAngle', (jd) => siderealAngle(jd), 1],
      ['nodeLocalTimeAtFrame, jd', (jd) => nodeLocalTimeAtFrame(1, jd), 1],
    ];
    // the ordinary values are numbers, so a NaN below is the input's
    for (const [name, f, n] of calls) {
      const ok = f(JD);
      expect(numbers(ok), `${name} ordinary`).toHaveLength(n);
      expect(allFinite(ok), `${name} ordinary`).toBe(true);
    }
    for (const bad of BAD) {
      for (const [name, f, n] of calls) {
        let out: unknown;
        expect(() => { out = f(bad); }, `${name}(${bad}) threw`).not.toThrow();
        expect(numbers(out), `${name}(${bad})`).toHaveLength(n);
        expect(allNaN(out), `${name}(${bad}) returned ${numbers(out).join(', ')}`).toBe(true);
      }
      let out: unknown;
      expect(() => { out = nodeLocalTimeAtFrame(bad, JD); }, `nodeLocalTimeAtFrame raan ${bad} threw`).not.toThrow();
      expect(numbers(out)).toHaveLength(1);
      expect(allNaN(out), `nodeLocalTimeAtFrame raan ${bad} returned ${out}`).toBe(true);
    }
  });
});
