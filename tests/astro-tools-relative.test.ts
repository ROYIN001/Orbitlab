/**
 * Relative motion (P3-E2, Task 3): src/astro/tools/relative.ts against the exact linearization and the exact two-body
 * answer in many digits (tests/fixtures/astro/tools/relative/mpmath-relative.json, made by make_relative_fixture.py
 * there): 360 `ya`, 8 `yaBackwards`, 48 `cw`, 120 `coordinates` and 144 `kepler` cases on four families, the Earth's
 * mu and the Moon's; and, from the review round, 8 `yaShort` (n dt = 1e-9) and 16 `keplerBackwards` (-1 revolution).
 *
 * A relative state is [x, y, z, vx, vy, vz] in the target's turning frame: the components along r^, s^, w^ (rswBasis of
 * the base) of r_c - r_t and of (v_c - v_t) - omega x (r_c - r_t), omega = (r_t x v_t) / |r_t|^2.
 * Form S, the measure of a matrix: with n the target's mean motion (the case's stored n), the position-from-rate block
 * times n and the rate-from-position block over n; per 3 x 3 block, the largest |M - reference| over max(1, the largest
 * |reference|); S the largest of the four. A step is one step of a double: 2^-52 times the power of two at or below the
 * quantity. "Within x" of a vector is the length of the difference. Metres, seconds, m/s, rad/s, m^3/s^2.
 */
import { describe, expect, it } from 'vitest';
import fixture from './fixtures/astro/tools/relative/mpmath-relative.json';
import {
  absoluteState, cwMatrix, relativeKepler, relativeState, yaMatrix, type Rel6,
} from '../src/astro/tools/relative';
import type { State } from '../src/astro/base/frames';
import type { V3 } from '../src/astro/base/geodesy';

interface Family { name: string; mu: number; perigeeRadius?: number; semiMajorAxis?: number }
interface MatrixCase {
  family: string; e: number; anomalyDeg: number; nDtLabel: string; nDt: number; mu: number; target: State;
  dt: number; n: number; matrix: number[];
}
interface CwCase { family: string; nDtLabel: string; nDt: number; n: number; dt: number; matrix: number[] }
interface CoordCase {
  family: string; e: number; anomalyDeg: number; separation: number; mu: number; target: State; chaser: State;
  rel: number[]; chaserOfRel: State;
}
interface KeplerCase {
  family: string; e: number; anomalyDeg: number; start: string; revolutions: number; mu: number; target: State;
  rel: number[]; dt: number; n: number; exact: number[];
}

const F = fixture as unknown as {
  families: Family[]; ya: MatrixCase[]; yaBackwards: MatrixCase[]; cw: CwCase[]; coordinates: CoordCase[];
  kepler: KeplerCase[]; yaShort: MatrixCase[]; keplerBackwards: KeplerCase[];
};
const FAMILIES = F.families;
const YA = F.ya;
const BACK = F.yaBackwards;
const CW = F.cw;
const COORDS = F.coordinates;
const KEPLER = F.kepler;
const SHORT = F.yaShort;
const KBACK = F.keplerBackwards;
const MU_EARTH = 3.986004415e14;
const MU_MOON = 4.9028e12;
const NON_FINITE = [NaN, Infinity, -Infinity];
const E_HIGH = 0.728312;

// local arithmetic, so that a reference value never goes through the module under test
const norm = (a: V3) => Math.hypot(a.x, a.y, a.z);
const dist = (a: V3, b: V3) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
const cross = (a: V3, b: V3): V3 => ({ x: a.y * b.z - a.z * b.y, y: a.z * b.x - a.x * b.z, z: a.x * b.y - a.y * b.x });
const dot = (a: V3, b: V3) => a.x * b.x + a.y * b.y + a.z * b.z;
const sub = (a: V3, b: V3): V3 => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z });
const pos = (q: readonly number[]): V3 => ({ x: q[0], y: q[1], z: q[2] });
const rate = (q: readonly number[]): V3 => ({ x: q[3], y: q[4], z: q[5] });
const nums = (s: State): number[] => [s.r.x, s.r.y, s.r.z, s.v.x, s.v.y, s.v.z];
const stateOf = (q: readonly number[]): State => ({ r: pos(q), v: rate(q) });
const rel6 = (q: readonly number[]): Rel6 => [q[0], q[1], q[2], q[3], q[4], q[5]];

/** One step of a double at q > 0: 2^-52 times the power of two at or below q (read from the exponent bits). */
function stepAt(q: number): number {
  const b = new DataView(new ArrayBuffer(8));
  b.setFloat64(0, q);
  const ex = (b.getUint16(0) >> 4) & 0x7ff;
  expect(ex > 0 && ex < 0x7ff, `a step at ${q}`).toBe(true);
  return 2 ** (ex - 1023 - 52);
}

/** Form S, as the task's text defines it, with the case's stored n. A NaN anywhere makes it infinite. */
function formS(M: readonly number[], R: readonly number[], n: number): number {
  let w = 0;
  for (const [a, b] of [[0, 0], [0, 3], [3, 0], [3, 3]]) {
    const k = a === 0 && b === 3 ? n : a === 3 && b === 0 ? 1 / n : 1;
    let d = 0, m = 0;
    for (let i = 0; i < 3; i++) {
      for (let j = 0; j < 3; j++) {
        const x = M[6 * (a + i) + b + j], r = R[6 * (a + i) + b + j];
        if (Number.isNaN(x) || Number.isNaN(r)) return Infinity;
        d = Math.max(d, Math.abs(x - r) * k);
        m = Math.max(m, Math.abs(r) * k);
      }
    }
    w = Math.max(w, d / Math.max(1, m));
  }
  return w;
}

const IDENTITY: number[] = Array.from({ length: 36 }, (_, i) => (i % 7 === 0 ? 1 : 0));
/** The 16 entries outside the in-plane 4 x 4 (indices 0, 1, 3, 4) and the cross-track 2 x 2 (indices 2, 5). */
const ZERO16: number[] = [];
for (let i = 0; i < 6; i++) {
  for (let j = 0; j < 6; j++) if ((i === 2 || i === 5) !== (j === 2 || j === 5)) ZERO16.push(6 * i + j);
}

const lab = (blk: string, k: number, c: { family: string }, more: string) => `${blk}[${k}] (${c.family}, ${more})`;
const matLabel = (blk: string, k: number, c: MatrixCase) =>
  lab(blk, k, c, `e ${c.e}, anomaly ${c.anomalyDeg} deg, n dt ${c.nDtLabel}`);
const cwLabel = (k: number, c: CwCase) => lab('cw', k, c, `n dt ${c.nDtLabel}`);
const coLabel = (k: number, c: CoordCase) => lab('coordinates', k, c, `e ${c.e}, separation ${c.separation} m`);
const kLabel = (blk: string, k: number, c: KeplerCase) => lab(blk, k, c, `e ${c.e}, ${c.start}, ${c.revolutions} rev`);

function expectMatrix(M: number[], what: string) {
  expect(M, what).toHaveLength(36);
}
function expectAllNaN(x: readonly number[], length: number, what: string) {
  expect(x, what).toHaveLength(length);
  for (let i = 0; i < length; i++) expect(x[i], `${what}: number ${i}`).toBeNaN();
}
function expectAllFinite(x: readonly number[], length: number, what: string) {
  expect(x, what).toHaveLength(length);
  for (let i = 0; i < length; i++) expect(Number.isFinite(x[i]), `${what}: number ${i} = ${x[i]}`).toBe(true);
}

/** `the eccentric matrix equals the exact linearization`: the bound of the case's e. */
const yaBound = (c: MatrixCase) => (c.e === 0.9 ? 5e-10 : 1e-11);
function expectYa(blk: string, k: number, c: MatrixCase, bound: number) {
  const M = yaMatrix(c.target, c.dt, c.mu);
  expectMatrix(M, matLabel(blk, k, c));
  expect(formS(M, c.matrix, c.n), `${matLabel(blk, k, c)}: form S`).toBeLessThanOrEqual(bound);
}
function expectCircular(k: number, c: MatrixCase) {
  const M = yaMatrix(c.target, c.dt, c.mu), C = cwMatrix(c.n, c.dt);
  expectMatrix(M, matLabel('ya', k, c));
  expectMatrix(C, `${matLabel('ya', k, c)}: cwMatrix`);
  expect(formS(M, C, c.n), `${matLabel('ya', k, c)}: form S against cwMatrix(n, dt)`).toBeLessThanOrEqual(2e-12);
}
/** `the exact two-body answer`: 2e-5 m and 2e-9 m/s for e <= 0.1; 5e-4 m and 2e-7 m/s for e = 0.728312. */
function expectKepler(blk: string, k: number, c: KeplerCase) {
  const out = relativeKepler(c.target, rel6(c.rel), c.dt, c.mu);
  expect(out, kLabel(blk, k, c)).toHaveLength(6);
  const high = c.e === E_HIGH;
  expect(c.e === E_HIGH || c.e <= 0.1, kLabel(blk, k, c)).toBe(true);
  expect(dist(pos(out), pos(c.exact)), `${kLabel(blk, k, c)}: position`).toBeLessThanOrEqual(high ? 5e-4 : 2e-5);
  expect(dist(rate(out), rate(c.exact)), `${kLabel(blk, k, c)}: rate`).toBeLessThanOrEqual(high ? 2e-7 : 2e-9);
}

describe('astro tools relative', () => {
  it('the fixture is whole', () => {
    expect(FAMILIES).toHaveLength(4);
    expect(YA).toHaveLength(360);
    expect(BACK).toHaveLength(8);
    expect(CW).toHaveLength(48);
    expect(COORDS).toHaveLength(120);
    expect(KEPLER).toHaveLength(144);
    expect(SHORT).toHaveLength(8);
    expect(KBACK).toHaveLength(16);
    expect(FAMILIES[0].mu).toBe(MU_EARTH);
    expect(FAMILIES[1].mu).toBe(MU_EARTH);
    expect(FAMILIES[2].mu).toBe(MU_MOON);
    expect(FAMILIES[3].mu).toBe(MU_MOON);
    const muOf = new Map(FAMILIES.map((f) => [f.name, f.mu]));
    for (const [blk, cases] of [['ya', YA], ['yaBackwards', BACK], ['coordinates', COORDS], ['kepler', KEPLER],
      ['yaShort', SHORT], ['keplerBackwards', KBACK]] as const) {
      for (const [k, c] of (cases as readonly { family: string; mu: number }[]).entries()) {
        expect(c.mu, `${blk}[${k}] (${c.family}): mu`).toBe(muOf.get(c.family));
      }
    }
    for (const [k, c] of CW.entries()) expect(muOf.has(c.family), `cw[${k}] (${c.family})`).toBe(true);
  });

  it('Clohessy–Wiltshire equals the exact linearization', () => {
    for (const [k, c] of CW.entries()) {
      const M = cwMatrix(c.n, c.dt);
      expectMatrix(M, cwLabel(k, c));
      expect(formS(M, c.matrix, c.n), `${cwLabel(k, c)}: form S`).toBeLessThanOrEqual(1e-13);
    }
  });

  it('the printed zeros are zeros', () => {
    expect(ZERO16).toHaveLength(16);
    for (const [k, c] of CW.entries()) {
      const M = cwMatrix(c.n, c.dt);
      expectMatrix(M, cwLabel(k, c));
      for (const i of ZERO16) expect(M[i] === 0, `${cwLabel(k, c)}: cwMatrix entry ${i} = ${M[i]}`).toBe(true);
    }
    for (const [blk, cases] of [['ya', YA], ['yaBackwards', BACK], ['yaShort', SHORT]] as const) {
      for (const [k, c] of cases.entries()) {
        const M = yaMatrix(c.target, c.dt, c.mu);
        expectMatrix(M, matLabel(blk, k, c));
        for (const i of ZERO16) expect(M[i] === 0, `${matLabel(blk, k, c)}: yaMatrix entry ${i} = ${M[i]}`).toBe(true);
      }
    }
  });

  it('the eccentric matrix equals the exact linearization', () => {
    let low = 0, high = 0;
    for (const [k, c] of YA.entries()) {
      expect(c.e <= E_HIGH || c.e === 0.9, matLabel('ya', k, c)).toBe(true);
      if (c.e === 0.9) high++; else low++;
      expectYa('ya', k, c, yaBound(c));
    }
    expect([low, high]).toEqual([312, 48]);
  });

  it('backwards in time', () => {
    for (const [k, c] of BACK.entries()) {
      expect(c.dt < 0, matLabel('yaBackwards', k, c)).toBe(true);
      expectYa('yaBackwards', k, c, 1e-11);
    }
  });

  it('a very short span', () => {
    for (const [k, c] of SHORT.entries()) {
      expect(c.nDt, matLabel('yaShort', k, c)).toBe(1e-9);
      // the stored matrix is not the identity at a level the bound can see, so a module returning it cannot pass
      expect(formS(c.matrix, IDENTITY, c.n), `${matLabel('yaShort', k, c)}: the stored matrix against the identity`)
        .toBeGreaterThan(1e-10);
      expectYa('yaShort', k, c, 1e-11);
    }
  });

  it('a zero span is the identity', () => {
    for (const f of FAMILIES) {
      const k = YA.findIndex((c) => c.family === f.name && c.e === 0.9);
      expect(k, f.name).toBeGreaterThanOrEqual(0);
      const c = YA[k];
      const M = yaMatrix(c.target, 0, c.mu), C = cwMatrix(c.n, 0);
      expectMatrix(M, `${matLabel('ya', k, c)}: yaMatrix, dt = 0`);
      expectMatrix(C, `${matLabel('ya', k, c)}: cwMatrix, dt = 0`);
      for (let i = 0; i < 36; i++) {
        expect(M[i], `${matLabel('ya', k, c)}: yaMatrix(target, 0, mu) entry ${i}`).toBe(IDENTITY[i]);
        expect(C[i], `${matLabel('ya', k, c)}: cwMatrix(n, 0) entry ${i}`).toBe(IDENTITY[i]);
      }
    }
  });

  it('a circular target built from a state gives Clohessy–Wiltshire', () => {
    let count = 0;
    for (const [k, c] of YA.entries()) {
      if (c.e !== 0) continue;
      count++;
      expectCircular(k, c);
    }
    expect(count).toBe(48);
  });

  it('relativeState equals the many-digit one', () => {
    for (const [k, c] of COORDS.entries()) {
      const t = c.target, ch = c.chaser;
      const sep = dist(ch.r, t.r);
      const omega = norm(cross(t.r, t.v)) / dot(t.r, t.r);
      const dv = norm(sub(ch.v, t.v));
      const got = relativeState(t, ch);
      expect(got, coLabel(k, c)).toHaveLength(6);
      expect(dist(pos(got), pos(c.rel)), `${coLabel(k, c)}: position`).toBeLessThanOrEqual(4e-15 * sep);
      expect(dist(rate(got), rate(c.rel)), `${coLabel(k, c)}: rate`).toBeLessThanOrEqual(4e-15 * (omega * sep + dv));
    }
  });

  it('absoluteState equals the many-digit one', () => {
    for (const [k, c] of COORDS.entries()) {
      const t = c.target;
      const got = absoluteState(t, rel6(c.rel));
      expectAllFinite(nums(got), 6, coLabel(k, c));
      expect(dist(got.r, c.chaserOfRel.r), `${coLabel(k, c)}: position`).toBeLessThanOrEqual(16 * stepAt(norm(t.r)));
      expect(dist(got.v, c.chaserOfRel.v), `${coLabel(k, c)}: velocity`).toBeLessThanOrEqual(64 * stepAt(norm(t.v)));
    }
  });

  it('round trips', () => {
    for (const [k, c] of COORDS.entries()) {
      const t = c.target, sr = stepAt(norm(t.r)), sv = stepAt(norm(t.v));
      const back = absoluteState(t, relativeState(t, c.chaser));
      expectAllFinite(nums(back), 6, `${coLabel(k, c)}: chaser -> rel -> chaser`);
      expect(dist(back.r, c.chaser.r), `${coLabel(k, c)}: chaser -> rel -> chaser, position`).toBeLessThanOrEqual(16 * sr);
      expect(dist(back.v, c.chaser.v), `${coLabel(k, c)}: chaser -> rel -> chaser, velocity`).toBeLessThanOrEqual(64 * sv);
      const again = relativeState(t, absoluteState(t, rel6(c.rel)));
      expectAllFinite(again, 6, `${coLabel(k, c)}: rel -> chaser -> rel`);
      expect(dist(pos(again), pos(c.rel)), `${coLabel(k, c)}: rel -> chaser -> rel, position part`).toBeLessThanOrEqual(16 * sr);
      expect(dist(rate(again), rate(c.rel)), `${coLabel(k, c)}: rel -> chaser -> rel, rate part`).toBeLessThanOrEqual(64 * sv);
    }
  });

  it('the exact two-body answer', () => {
    const fams = new Set<string>();
    for (const [k, c] of KEPLER.entries()) {
      fams.add(c.family);
      expectKepler('kepler', k, c);
    }
    expect(fams.size).toBe(4);
    // a negative span: -1 revolution, e of 0 and 0.1, the bounds of e <= 0.1
    for (const [k, c] of KBACK.entries()) {
      expect(c.dt < 0 && c.e <= 0.1, kLabel('keplerBackwards', k, c)).toBe(true);
      expectKepler('keplerBackwards', k, c);
    }
  });

  it('mu is used', () => {
    // the Moon's cases are inside the bounds above; nothing more is asserted
    let ya = 0, back = 0, circ = 0, kep = 0;
    for (const [k, c] of YA.entries()) {
      if (c.mu !== MU_MOON) continue;
      ya++;
      expectYa('ya', k, c, yaBound(c));
      if (c.e === 0) { circ++; expectCircular(k, c); }
    }
    for (const [k, c] of BACK.entries()) if (c.mu === MU_MOON) { back++; expectYa('yaBackwards', k, c, 1e-11); }
    for (const [k, c] of KEPLER.entries()) if (c.mu === MU_MOON) { kep++; expectKepler('kepler', k, c); }
    let kb = 0;
    for (const [k, c] of KBACK.entries()) if (c.mu === MU_MOON) { kb++; expectKepler('keplerBackwards', k, c); }
    expect([ya, back, circ, kep, kb]).toEqual([180, 4, 24, 72, 8]);
  });

  it('not an ellipse, and a bad mean motion', () => {
    const r: V3 = { x: 8e6, y: 0, z: 0 };
    // the first state's energy is exactly 0 in doubles
    expect(2 / 8e6 - (1e4 * 1e4) / 4e14).toBe(0);
    const bad: [string, V3, number][] = [
      ['v = (0, 1e4, 0), mu = 4e14 (a parabola)', { x: 0, y: 1e4, z: 0 }, 4e14],
      ['v = (0, 1.1e4, 0), mu = 4e14 (a hyperbola)', { x: 0, y: 1.1e4, z: 0 }, 4e14],
      ['v = (1e3, 0, 0), mu = 4e14 (r parallel to v)', { x: 1e3, y: 0, z: 0 }, 4e14],
      ['v = (0, 7e3, 0), mu = 0', { x: 0, y: 7e3, z: 0 }, 0],
      ['v = (0, 7e3, 0), mu = -4e14', { x: 0, y: 7e3, z: 0 }, -4e14],
    ];
    for (const dt of [1000, 0]) {
      // preceded by good calls that return finite numbers
      expectAllFinite(yaMatrix({ r, v: { x: 0, y: 7e3, z: 0 } }, dt, 4e14), 36, `yaMatrix, an ellipse, dt = ${dt}`);
      expectAllFinite(cwMatrix(1e-3, dt), 36, `cwMatrix(1e-3, ${dt})`);
      for (const [name, v, mu] of bad) expectAllNaN(yaMatrix({ r, v }, dt, mu), 36, `yaMatrix, ${name}, dt = ${dt}`);
      expectAllNaN(cwMatrix(0, dt), 36, `cwMatrix(0, ${dt})`);
      expectAllNaN(cwMatrix(-1e-3, dt), 36, `cwMatrix(-1e-3, ${dt})`);
    }
    // a matrix with a non-finite entry in it is returned as NaN in all 36 numbers: the true [1][4] entry of
    // cwMatrix(1e-300, 1e308), (4s - 3 n dt) / n, overflows while others are finite
    expectAllFinite(cwMatrix(1e-3, 1e3), 36, 'cwMatrix(1e-3, 1e3)');
    expectAllNaN(cwMatrix(1e-300, 1e308), 36, 'cwMatrix(1e-300, 1e308)');
  });

  it('a non-finite input gives NaN in every number returned', () => {
    const ck = 21;                                   // an eccentric target (e = 0.3) and a chaser 1 km away
    const c = COORDS[ck];
    expect([c.e, c.separation], `coordinates[${ck}]`).toEqual([0.3, 1000]);
    const T = nums(c.target), CH = nums(c.chaser), REL = c.rel.slice();
    const tgt = stateOf(T), chs = stateOf(CH), rel = rel6(REL);
    const dt = 1000, mu = c.mu, n = 1.1e-3;
    const poke = (q: number[], i: number, x: number) => q.map((y, j) => (j === i ? x : y));
    const names = ['r.x', 'r.y', 'r.z', 'v.x', 'v.y', 'v.z'];
    const relNames = ['x', 'y', 'z', 'vx', 'vy', 'vz'];
    let count = 0;
    const nan = (x: readonly number[], len: number, what: string) => { expectAllNaN(x, len, what); count++; };

    // relativeState(target, chaser)
    expectAllFinite(relativeState(tgt, chs), 6, `relativeState, coordinates[${ck}]`);
    for (const x of NON_FINITE) {
      for (let i = 0; i < 6; i++) {
        nan(relativeState(stateOf(poke(T, i, x)), chs), 6, `relativeState, target.${names[i]} = ${x}`);
        nan(relativeState(tgt, stateOf(poke(CH, i, x))), 6, `relativeState, chaser.${names[i]} = ${x}`);
      }
    }
    // absoluteState(target, rel)
    expectAllFinite(nums(absoluteState(tgt, rel)), 6, `absoluteState, coordinates[${ck}]`);
    for (const x of NON_FINITE) {
      for (let i = 0; i < 6; i++) {
        nan(nums(absoluteState(stateOf(poke(T, i, x)), rel)), 6, `absoluteState, target.${names[i]} = ${x}`);
        nan(nums(absoluteState(tgt, rel6(poke(REL, i, x)))), 6, `absoluteState, rel.${relNames[i]} = ${x}`);
      }
    }
    // cwMatrix(n, dt)
    expectAllFinite(cwMatrix(n, dt), 36, `cwMatrix(${n}, ${dt})`);
    for (const x of NON_FINITE) {
      nan(cwMatrix(x, dt), 36, `cwMatrix, n = ${x}`);
      nan(cwMatrix(n, x), 36, `cwMatrix, dt = ${x}`);
    }
    // yaMatrix(target, dt, mu)
    expectAllFinite(yaMatrix(tgt, dt, mu), 36, `yaMatrix, coordinates[${ck}]`);
    for (const x of NON_FINITE) {
      for (let i = 0; i < 6; i++) nan(yaMatrix(stateOf(poke(T, i, x)), dt, mu), 36, `yaMatrix, target.${names[i]} = ${x}`);
      nan(yaMatrix(tgt, x, mu), 36, `yaMatrix, dt = ${x}`);
      nan(yaMatrix(tgt, dt, x), 36, `yaMatrix, mu = ${x}`);
    }
    // relativeKepler(target, rel, dt, mu)
    expectAllFinite(relativeKepler(tgt, rel, dt, mu), 6, `relativeKepler, coordinates[${ck}]`);
    for (const x of NON_FINITE) {
      for (let i = 0; i < 6; i++) {
        nan(relativeKepler(stateOf(poke(T, i, x)), rel, dt, mu), 6, `relativeKepler, target.${names[i]} = ${x}`);
        nan(relativeKepler(tgt, rel6(poke(REL, i, x)), dt, mu), 6, `relativeKepler, rel.${relNames[i]} = ${x}`);
      }
      nan(relativeKepler(tgt, rel, x, mu), 6, `relativeKepler, dt = ${x}`);
      nan(relativeKepler(tgt, rel, dt, x), 6, `relativeKepler, mu = ${x}`);
    }
    expect(count).toBe(3 * (12 + 12 + 2 + 8 + 14));

    // the guards come before the branch for dt = 0: a bad n, mu or target gives NaN at dt = 0 too
    expectAllFinite(yaMatrix(tgt, 0, mu), 36, `yaMatrix, coordinates[${ck}], dt = 0`);
    expectAllFinite(cwMatrix(n, 0), 36, `cwMatrix(${n}, 0)`);
    for (const x of NON_FINITE) {
      for (let i = 0; i < 6; i++) nan(yaMatrix(stateOf(poke(T, i, x)), 0, mu), 36, `yaMatrix, dt = 0, target.${names[i]} = ${x}`);
      nan(yaMatrix(tgt, 0, x), 36, `yaMatrix, dt = 0, mu = ${x}`);
      nan(cwMatrix(x, 0), 36, `cwMatrix, dt = 0, n = ${x}`);
    }
    expect(count).toBe(3 * (12 + 12 + 2 + 8 + 14) + 3 * 8);

    // a target with no frame: r = 0, and r parallel to v (r x v exactly 0 in doubles)
    const noFrame: [string, State][] = [
      ['r = 0', { r: { x: 0, y: 0, z: 0 }, v: { x: 0, y: 7e3, z: 0 } }],
      ['r parallel to v', { r: { x: 6e6, y: 8e6, z: 0 }, v: { x: 600, y: 800, z: 0 } }],
    ];
    for (const [name, t] of noFrame) {
      const h = cross(t.r, t.v);
      expect([h.x, h.y, h.z], name).toEqual([0, 0, 0]);
      expectAllFinite(relativeState(tgt, chs), 6, `relativeState, before ${name}`);
      nan(relativeState(t, chs), 6, `relativeState, target ${name}`);
      expectAllFinite(nums(absoluteState(tgt, rel)), 6, `absoluteState, before ${name}`);
      nan(nums(absoluteState(t, rel)), 6, `absoluteState, target ${name}`);
      expectAllFinite(relativeKepler(tgt, rel, dt, mu), 6, `relativeKepler, before ${name}`);
      nan(relativeKepler(t, rel, dt, mu), 6, `relativeKepler, target ${name}`);
      expectAllFinite(yaMatrix(tgt, dt, mu), 36, `yaMatrix, before ${name}`);
      nan(yaMatrix(t, dt, mu), 36, `yaMatrix, target ${name}`);
    }
    // relativeKepler with mu = 0 and mu < 0
    expectAllFinite(relativeKepler(tgt, rel, dt, mu), 6, 'relativeKepler, before mu <= 0');
    nan(relativeKepler(tgt, rel, dt, 0), 6, 'relativeKepler, mu = 0');
    nan(relativeKepler(tgt, rel, dt, -mu), 6, `relativeKepler, mu = ${-mu}`);
    expect(count).toBe(3 * (12 + 12 + 2 + 8 + 14) + 3 * 8 + 2 * 4 + 2);
  });
});
