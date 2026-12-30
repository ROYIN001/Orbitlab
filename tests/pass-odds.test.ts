/**
 * What a predicted approach is worth (S20 Phase 5, topic 7): the odds of a
 * near pass held to the closed forms for a round uncertainty and to a plain
 * sum over the plane for a long one, and the range of the probability of
 * collision to the single figures it is made of.
 */
import { describe, expect, it } from 'vitest';
import { collisionProbability, rtnAxes, rtnToFrame, type Approach, type Mat3 } from '../src/orbit/conjunction';
import { NEAR_PASS, passOdds, SLOWEST } from '../src/orbit/pass-odds';
import type { Sigma } from '../src/orbit/uncertainty';
import { v3 } from '../src/physics/vec3';

/** Two objects 7 000 km from the Earth's centre that cross at right angles, `up` m apart in height. */
const crossing = (up: number): Approach => {
  const a = { r: v3(7e6, 0, 0), v: v3(0, 7500, 0) }, b = { r: v3(7e6 + up, 0, 0), v: v3(0, 0, 7500) };
  return { tca: 2461400, miss: up, speed: 7500 * Math.SQRT2, rtn: { radial: up, along: 0, cross: 0 }, a, b };
};
const round = (s: number): Sigma => ({ radial: s, along: s, cross: s });
const both = (s: Sigma) => ({ self: s, other: s });

describe('the odds of a near pass', () => {
  it('head on with a round uncertainty: 1 − exp(−R²/2σ²)', () => {
    for (const s of [150, 800, 3000, 20000]) {
      const two = 2 * s * s; // both objects' variances
      expect(passOdds(crossing(0), both(round(s)), 10)!.near).toBeCloseTo(1 - Math.exp(-(NEAR_PASS ** 2) / (2 * two)), 6);
    }
  });

  it('with a miss and a long uncertainty: a plain sum over the plane', () => {
    const s: Sigma = { radial: 300, along: 5000, cross: 400 }, miss = 1500;
    // in the plane square to the relative velocity: up, and the other way, along which both the along-track and the cross-track errors count
    const su = Math.hypot(300, 300), sw = Math.sqrt((5000 ** 2 + 400 ** 2) / 2 * 2);
    let sum = 0;
    const h = 10;
    for (let u = -NEAR_PASS + h / 2; u < NEAR_PASS; u += h) for (let w = -NEAR_PASS + h / 2; w < NEAR_PASS; w += h) {
      if (u * u + w * w < NEAR_PASS ** 2) sum += Math.exp(-((u - miss) ** 2) / (2 * su * su) - (w * w) / (2 * sw * sw)) * h * h;
    }
    expect(passOdds(crossing(miss), both(s), 10)!.near).toBeCloseTo(sum / (2 * Math.PI * su * sw), 3);
  });

  it('with two boxes of their own and a slanting crossing: a plain sum over the plane', () => {
    // b flies at 150 degrees to a, 700 m higher and slower, so that neither the two boxes nor their axes can stand for each other
    const turn = 150 * Math.PI / 180, miss = 700, R = 2000, c = Math.cos(turn), d = Math.sin(turn);
    const a = { r: v3(7e6, 0, 0), v: v3(0, 7500, 0) }, b = { r: v3(7e6 + miss, 0, 0), v: v3(0, 5000 * c, 5000 * d) };
    const self: Sigma = { radial: 300, along: 5000, cross: 400 }, other: Sigma = { radial: 120, along: 900, cross: 150 };
    // the plane square to the relative velocity is spanned by up and by the level direction w; how far each one's errors along and across count along it
    const speed = Math.hypot(5000 * c - 7500, 5000 * d), w = [-5000 * d / speed, (5000 * c - 7500) / speed];
    const w2 = (s: Sigma, along: number[]) => (s.along * (along[0] * w[0] + along[1] * w[1])) ** 2 + (s.cross * (along[0] * w[1] - along[1] * w[0])) ** 2;
    const su = Math.hypot(self.radial, other.radial), sw = Math.sqrt(w2(self, [1, 0]) + w2(other, [c, d])), h = 10;
    let sum = 0;
    for (let u = -R + h / 2; u < R; u += h) for (let q = -R + h / 2; q < R; q += h) {
      if (u * u + q * q < R * R) sum += Math.exp(-((u - miss) ** 2) / (2 * su * su) - (q * q) / (2 * sw * sw)) * h * h;
    }
    const near = passOdds({ tca: 2461400, miss, speed, rtn: { radial: miss, along: 0, cross: 0 }, a, b }, { self, other }, 10)!.near;
    expect(near).toBeCloseTo(sum / (2 * Math.PI * su * sw), 3);
    expect(near).toBeGreaterThan(0.2);
    expect(near).toBeLessThan(0.95);
  });

  it('says nothing of pairs slower than 500 m/s, which the check on past approaches left out', () => {
    // both figures stand in the page's words
    expect(NEAR_PASS).toBe(2000);
    expect(SLOWEST).toBe(500);
    const beside = (speed: number): Approach => {
      const { a, b, ...c } = crossing(200);
      return { ...c, speed, a, b: { ...b, v: v3(0, 7500, speed) } };
    };
    // at 0 and 0.5 m/s two in company, as TerraSAR-X and TanDEM-X; the others cross
    for (const speed of [0, 0.5, 100, SLOWEST - 1]) expect(passOdds(beside(speed), both({ radial: 300, along: 5000, cross: 300 }), 10), `${speed} m/s`).toBeNull();
    expect(passOdds(beside(SLOWEST), both(round(500)), 10)!.near).toBeGreaterThan(0.9);
  });
});

describe('the range of the probability of collision', () => {
  const at = (a: Approach, s: Sigma, k: number, r: number): number => {
    const box: Mat3 = [[(k * s.radial) ** 2, 0, 0], [0, (k * s.along) ** 2, 0], [0, 0, (k * s.cross) ** 2]];
    return collisionProbability(a.a, rtnToFrame(box, rtnAxes(a.a)), a.b, rtnToFrame(box, rtnAxes(a.b)), r)!.log10;
  };

  it('holds the figures for half, one and two times the uncertainty', () => {
    for (const up of [0, 700, 2500]) {
      const a = crossing(up), s: Sigma = { radial: 120, along: 900, cross: 150 }, [lo, hi] = passOdds(a, both(s), 15)!.collision;
      for (const k of [0.5, 1, 2]) {
        expect(at(a, s, k, 15)).toBeGreaterThanOrEqual(lo);
        expect(at(a, s, k, 15)).toBeLessThanOrEqual(hi);
      }
    }
  });

  it('is wide for a pass outside the uncertainty and narrow for one inside it', () => {
    const width = (up: number) => { const [lo, hi] = passOdds(crossing(up), both(round(300)), 10)!.collision; return hi - lo; };
    // inside, twice as wide is a quarter of the density: a factor of 16 from half to double
    expect(width(0)).toBeCloseTo(Math.log10(16), 2);
    expect(width(3000)).toBeGreaterThan(8);
  });
});
