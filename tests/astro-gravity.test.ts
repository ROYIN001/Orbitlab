/**
 * The EGM2008 field (tide free, degree and order 20) of src/astro/base (PF-13) against an evaluation in mpmath
 * at 40 digits by fully normalized Legendre functions and a spherical gradient
 * (tests/fixtures/astro/gravity/, made by make_gravity_fixture.py there from the excerpt EGM2008-to-20.gfc),
 * and its zonal fields against the app's closed forms.
 */
import { describe, expect, it } from 'vitest';
import fixture from './fixtures/astro/gravity/mpmath-gravity.json';
import { fieldAcceleration, fieldPotential, zonalField, type GravityField } from '../src/astro/base/gravity';
import { EGM2008_20 } from '../src/astro/base/egm2008-20';
import type { V3 } from '../src/astro/base/geodesy';
import { J2_EARTH, MU_EARTH, R_EARTH } from '../src/physics/constants';
import { gravityJ2 } from './fixtures/astro/wl/legacy/gravity';
import { J3_EARTH, J4_EARTH, gravityAcceleration } from './fixtures/astro/legacy-zonal';

const F = EGM2008_20;
const len = (a: V3) => Math.hypot(a.x, a.y, a.z);
const relV = (a: V3, ref: V3) => Math.hypot(a.x - ref.x, a.y - ref.y, a.z - ref.z) / len(ref);
const relU = (u: number, ref: number) => Math.abs((u - ref) / ref);
const idx = (n: number, m: number) => (n * (n + 1)) / 2 + m;
const halton = (i: number, b: number) => {
  let f = 1, r = 0;
  while (i > 0) { f /= b; r += f * (i % b); i = Math.floor(i / b); }
  return r;
};
/** The 2,000 points of the app's cases: direction from H₂ and H₃, distance R_EARTH + 150 km + 39.85e6·H₅. */
const appPoints: V3[] = Array.from({ length: 2000 }, (_, k) => {
  const i = k + 1;
  const lat = Math.asin(2 * halton(i, 2) - 1), lon = Math.PI * (2 * halton(i, 3) - 1), d = R_EARTH + 150e3 + 39.85e6 * halton(i, 5);
  return { x: d * Math.cos(lat) * Math.cos(lon), y: d * Math.cos(lat) * Math.sin(lon), z: d * Math.sin(lat) };
});
/** The committed excerpt of the source file, read as text (the project has no Node types). */
const GFC = Object.values(import.meta.glob('./fixtures/astro/gravity/EGM2008-to-20.gfc', { query: '?raw', import: 'default', eager: true }) as Record<string, string>)[0];
const nums = (o: unknown): number[] => (typeof o === 'number' ? [o] : Object.values(o as object).flatMap(nums));

describe('astro gravity', () => {
  it('the table is the source\'s', () => {
    expect(F.gm).toBe(3.986004415e14);
    expect(F.radius).toBe(6378136.3);
    expect(F.degree).toBe(20);
    expect(fixture.table.count).toBe(231);
    expect(F.c).toHaveLength(231);
    expect(F.s).toHaveLength(231);
    expect(F.c[0]).toBe(1);
    for (const m of [0, 1]) {
      expect(F.c[idx(1, m)]).toBe(0);
      expect(F.s[idx(1, m)]).toBe(0);
    }
    for (let n = 0; n <= 20; n++) expect(F.s[idx(n, 0)], `s(${n}, 0)`).toBe(0);
    let sumC = 0, sumS = 0;
    for (let n = 2; n <= 20; n++)
      for (let m = 0; m <= n; m++) {
        sumC += (n * (m + 1)) * F.c[idx(n, m)];
        sumS += (n * (m + 1)) * F.s[idx(n, m)];
      }
    expect(sumC).toBe(fixture.table.sumC);
    expect(sumS).toBe(fixture.table.sumS);
  });

  it("every entry is the source's", () => {
    const num = (t: string) => Number(t.replace(/[dD]/g, 'e'));
    let seen = 0;
    for (const line of GFC.split('\n')) {
      const p = line.trim().split(/\s+/);
      if (p[0] !== 'gfc') continue;
      const n = Number(p[1]), m = Number(p[2]);
      expect(F.c[idx(n, m)], `C(${n}, ${m})`).toBe(num(p[3]));
      expect(F.s[idx(n, m)], `S(${n}, ${m})`).toBe(num(p[4]));
      seen++;
    }
    expect(seen).toBe(229);
  });

  it('acceleration equals the 40-digit evaluation', () => {
    expect(fixture.points).toHaveLength(16);
    for (const p of fixture.points) expect(relV(fieldAcceleration(F, p.r), p.a), JSON.stringify(p.r)).toBeLessThanOrEqual(1e-10);
  });

  it('potential equals the 40-digit evaluation', () => {
    expect(fixture.points).toHaveLength(16);
    for (const p of fixture.points) expect(relU(fieldPotential(F, p.r), p.u), JSON.stringify(p.r)).toBeLessThanOrEqual(1e-12);
  });

  it('on the spin axis', () => {
    expect(fixture.axis).toHaveLength(2);
    for (const p of fixture.axis) {
      expect(p.r.x).toBe(0);
      expect(p.r.y).toBe(0);
      const a = fieldAcceleration(F, p.r);
      for (const v of [a.x, a.y, a.z]) expect(Number.isFinite(v), JSON.stringify(a)).toBe(true);
      expect(relV(a, p.a)).toBeLessThanOrEqual(1e-10);
    }
  });

  it('below the reference sphere the series is still summed', () => {
    expect(fixture.below).toHaveLength(2);
    for (const p of fixture.below) {
      const a = fieldAcceleration(F, p.r), u = fieldPotential(F, p.r);
      for (const v of [a.x, a.y, a.z, u]) expect(Number.isFinite(v), `${JSON.stringify(a)}, ${u}`).toBe(true);
      expect(relV(a, p.a), JSON.stringify(p.r)).toBeLessThanOrEqual(1e-10);
      expect(relU(u, p.u), JSON.stringify(p.r)).toBeLessThanOrEqual(1e-12);
    }
  });

  it('each degree, and a cut in order', () => {
    expect(fixture.cuts).toHaveLength(4);
    for (const c of fixture.cuts) {
      expect(c.rows).toHaveLength(22);
      for (const w of c.rows)
        expect(relV(fieldAcceleration(F, c.r, w.degree, w.order), w.a), `(${c.lat}, ${c.lon}, ${c.h}) degree ${w.degree} order ${w.order}`).toBeLessThanOrEqual(1e-10);
    }
  });

  it('the acceleration is the gradient of the potential and has no divergence', () => {
    const h = 1000;
    const axes: V3[] = [{ x: 1, y: 0, z: 0 }, { x: 0, y: 1, z: 0 }, { x: 0, y: 0, z: 1 }];
    const at = (r: V3, e: V3, k: number): V3 => ({ x: r.x + k * h * e.x, y: r.y + k * h * e.y, z: r.z + k * h * e.z });
    const d4 = (f: (q: V3) => number, r: V3, e: V3) => (-f(at(r, e, 2)) + 8 * f(at(r, e, 1)) - 8 * f(at(r, e, -1)) + f(at(r, e, -2))) / (12 * h);
    for (const p of fixture.points) {
      const a = fieldAcceleration(F, p.r);
      const [gx, gy, gz] = axes.map((e) => d4((q) => fieldPotential(F, q), p.r, e));
      expect(relV({ x: gx, y: gy, z: gz }, a), JSON.stringify(p.r)).toBeLessThanOrEqual(1e-9);
      const div = d4((q) => fieldAcceleration(F, q).x, p.r, axes[0]) + d4((q) => fieldAcceleration(F, q).y, p.r, axes[1]) + d4((q) => fieldAcceleration(F, q).z, p.r, axes[2]);
      expect(Math.abs(div), JSON.stringify(p.r)).toBeLessThanOrEqual(1e-9 * F.gm / len(p.r) ** 3);
    }
  });

  it("J2 alone equals the app's closed form", () => {
    const f = zonalField(MU_EARTH, R_EARTH, [J2_EARTH]);
    for (const r of appPoints) expect(relV(fieldAcceleration(f, r), gravityJ2(r)), JSON.stringify(r)).toBeLessThanOrEqual(1e-13);
  });

  it("J2, J3 and J4 equal the propagator's zonal terms", () => {
    const f = zonalField(MU_EARTH, R_EARTH, [J2_EARTH, J3_EARTH, J4_EARTH]);
    for (const r of appPoints) {
      const [x, y, z] = gravityAcceleration([r.x, r.y, r.z], true, true);
      expect(relV(fieldAcceleration(f, r), { x, y, z }), JSON.stringify(r)).toBeLessThanOrEqual(1e-13);
    }
  });

  it('zonalField', () => {
    const f: GravityField = zonalField(MU_EARTH, R_EARTH, [J2_EARTH, J3_EARTH, J4_EARTH]);
    expect(f.gm).toBe(MU_EARTH);
    expect(f.radius).toBe(R_EARTH);
    expect(f.degree).toBe(4);
    expect(f.c).toHaveLength(15);
    expect(f.s).toHaveLength(15);
    expect(f.c[0]).toBe(1);
    const zonal: [number, number][] = [[2, -J2_EARTH / Math.sqrt(5)], [3, -J3_EARTH / Math.sqrt(7)], [4, -J4_EARTH / 3]];
    for (const [n, v] of zonal) expect(relU(f.c[idx(n, 0)], v), `C(${n}, 0)`).toBeLessThanOrEqual(1e-15);
    for (let n = 1; n <= 4; n++)
      for (let m = 0; m <= n; m++) {
        if (m > 0 || n === 1) expect(f.c[idx(n, m)], `C(${n}, ${m})`).toBe(0);
        expect(f.s[idx(n, m)], `S(${n}, ${m})`).toBe(0);
      }
  });

  it('truncation', () => {
    for (const p of fixture.points) {
      const r = p.r, d = len(r), k = -F.gm / d ** 3;
      for (const n of [0, 1]) {
        expect(relV(fieldAcceleration(F, r, n), { x: k * r.x, y: k * r.y, z: k * r.z }), `degree ${n}`).toBeLessThanOrEqual(1e-15);
        expect(relU(fieldPotential(F, r, n), F.gm / d), `degree ${n}`).toBeLessThanOrEqual(1e-15);
      }
    }
    const r = fixture.points[0].r;
    const bad: [number | undefined, number | undefined][] = [
      [21, undefined], [21, 21], [21, 0],
      [20, 21], [10, 11], [2, 3],
      [-1, undefined], [20, -1],
      [2.5, undefined], [20, 2.5],
    ];
    for (const [n, m] of bad) {
      const out = [...nums(fieldAcceleration(F, r, n, m)), fieldPotential(F, r, n, m)];
      expect(out.every(Number.isNaN), `degree ${n}, order ${m}: ${out.join(', ')}`).toBe(true);
    }
  });

  it('a non-finite input gives NaN in every number returned', () => {
    const base = [4e6, 3e6, 5e6, 20, 20];
    const fns: [string, (a: number[]) => unknown][] = [
      ['fieldAcceleration', (a) => fieldAcceleration(F, { x: a[0], y: a[1], z: a[2] }, a[3], a[4])],
      ['fieldPotential', (a) => fieldPotential(F, { x: a[0], y: a[1], z: a[2] }, a[3], a[4])],
    ];
    for (const [name, f] of fns) {
      for (const bad of [NaN, Infinity, -Infinity])
        base.forEach((_, i) => {
          const args = base.map((v, j) => (j === i ? bad : v));
          const r = nums(f(args));
          expect(r.every(Number.isNaN), `${name}(${args.join(', ')}) returned ${r.join(', ')}`).toBe(true);
        });
      for (const r of [nums(f([0, 0, 0, 20, 20])), nums(f([0, 0, 0]))])
        expect(r.every(Number.isNaN), `${name} at r = 0 returned ${r.join(', ')}`).toBe(true);
    }
  });
});
