/**
 * `astro-wl: coasts past e = 1` (plan S20-WL, Task 1; group (c): `propagateKepler`'s `e >= 1` branch onto the base's
 * `keplerUniversal`, PF-15). `propagateKepler` (src/physics/orbital.ts) is within PF-15's bounds (1e-3 m, 1e-7 m/s,
 * tests/astro-kepler.test.ts) of `keplerUniversal` on the states of tests/fixtures/astro/kepler/mpmath-kepler.json that
 * its own routing test (`!(el.e < 1) || el.a <= 0` on `elementsFromState`) sends to the `e >= 1` branch: 390 of the 888,
 * every case of e > 1 and 30 of the 48 of e = 1.0. The 18 of e = 1.0 that the test sends to the elliptic branch are left
 * out, since (c) leaves that branch as it is (PF-15; tests/astro-kepler.test.ts pins it where it is sound).
 * It fails today: the branch is a chain of 10 s steps.
 * The deliberate break: the 10 s chain kept.
 */
import { describe, expect, it } from 'vitest';
import fixture from './fixtures/astro/kepler/mpmath-kepler.json';
import { keplerUniversal } from '../src/astro/base/kepler';
import { elementsFromState, propagateKepler } from '../src/physics/orbital';

type V3 = { x: number; y: number; z: number };
type Case = { e: number; rp: number; nu: number; r: number[]; v: number[]; dt: number };
const MU = fixture.mu;
const vec = (p: number[]): V3 => ({ x: p[0], y: p[1], z: p[2] });
const dist = (a: V3, b: V3) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
const label = (c: Case) => `e = ${c.e}, r_p = ${c.rp}, nu = ${c.nu}, dt = ${c.dt}`;

describe('astro-wl: coasts past e = 1', () => {
  const routed = (fixture.cases as Case[]).filter((c) => {
    const el = elementsFromState(vec(c.r), vec(c.v), MU);
    return !(el.e < 1) || el.a <= 0;
  });

  it('the routing test sends 390 cases to the e >= 1 branch: every e > 1, and 30 of the 48 of e = 1.0', () => {
    expect(MU).toBe(3.986004418e14);
    expect(routed).toHaveLength(390);
    expect(routed.filter((c) => c.e === 1)).toHaveLength(30);
    expect((fixture.cases as Case[]).filter((c) => c.e === 1)).toHaveLength(48);
    expect(routed.filter((c) => c.e > 1)).toHaveLength((fixture.cases as Case[]).filter((c) => c.e > 1).length);
  });

  it('propagateKepler is keplerUniversal there, within 1e-3 m and 1e-7 m/s', { timeout: 60_000 }, () => {
    const misses: string[] = [];
    for (const c of routed) {
      const want = keplerUniversal({ r: vec(c.r), v: vec(c.v) }, c.dt, MU);
      const got = propagateKepler(vec(c.r), vec(c.v), c.dt, MU);
      const dr = dist(got.r, want.r), dv = dist(got.v, want.v);
      if (!(dr <= 1e-3) || !(dv <= 1e-7)) misses.push(`${label(c)}: ${dr} m, ${dv} m/s`);
    }
    expect({ differing: misses.length, first: misses.slice(0, 5) }).toEqual({ differing: 0, first: [] });
  });
});
