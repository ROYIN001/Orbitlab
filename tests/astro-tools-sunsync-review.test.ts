/**
 * The reviewer's cases for src/astro/tools/sunsync.ts (OE-9 step 1; docs/development/plan/S20-3B-OE9.md, section 8).
 * They hold the module to sentences of section 8 that tests/astro-tools-sunsync.test.ts does not see broken: in the
 * review's mutation run they failed on 37 breaks of the module that the reference file passes, and they pass on it.
 *
 * The first block is a second coding of `repeatOrbit` from section 8's text alone ("The repeat orbit", steps 2 and
 * 3), on the module's exported closed functions (which the reference file holds to the text) and main's propagator.
 * The two codings take the same steps on the same numbers, so they agree to rounding: what the reference file's
 * bounds (tens of metres of track, 0.002 s of period) leave free, the closed stage's start, difference and end, the
 * finish's Jacobian and 2 x 2 step, its Hermite, its times, its ends, the answer taken after the last step, e held
 * after step 2, the epoch and orientation passed through, is fixed here to about 5e-5 m of axis. What moves an
 * answer by no more than the two codings' own rounding (a 30 s sampling, 1e-4 rad for the difference in i, the
 * least-squares slope taken the other way, the radius of `miss`) no case written from the text can see.
 */
import { describe, expect, it } from 'vitest';
import {
  PRECESSION_RATE, SUN_RATE, frozenEccentricity, latitudeRate, nodeRate, repeatOrbit, sunSyncInclination,
  type MeanOrbit, type RepeatAnswer, type RepeatTarget,
} from '../src/astro/tools/sunsync';
import { EGM2008_20 } from '../src/astro/base/egm2008-20';
import { EARTH_ROTATION_RATE, type State } from '../src/astro/base/frames';
import type { Jd2 } from '../src/astro/base/time';
import { type EopAt, gcrfToTemeState, propagateCowell, secularRates, temeToGcrfState } from '../src/astro/propagate/core';
import { j2SecondRates } from '../src/astro/propagate/j2-second';
import { oscFromMean } from '../src/astro/propagate/short-period';
import { zonalRates } from '../src/astro/propagate/zonal-rates';

const LONG = 240_000;
const DEG = Math.PI / 180;
const TAU = 2 * Math.PI;
const DAY = 86400;
const R0 = 6378137;
const EPOCH: Jd2 = { a: 2460676.5, b: 0 };
const ZERO: EopAt = () => ({ dut1: 0, xp: 0, yp: 0 });
const SSO: RepeatTarget = { sso: true };
const at = (deg: number): RepeatTarget => ({ sso: false, i: deg * DEG });
type Shape = 'frozen' | 'circular';

// ---------------------------------------------------------------------------------------------------------------
// Section 8, "The repeat orbit", steps 2 and 3, coded from the text.

/** Step 2, "The closed stage": a, i, e and argp as it leaves them, or null. */
function closedStage(revs: number, days: number, target: RepeatTarget, shape: Shape, limits = true) {
  const GM = EGM2008_20.gm;
  let a = Math.cbrt(GM * ((DAY * days / revs) / TAU) ** 2);
  let e = 0, argp = 0;
  let i = target.sso ? NaN : target.i;
  const F = (x: number, y: number) => revs * TAU / latitudeRate({ a: x, e, i: y, argp }) * (EARTH_ROTATION_RATE - nodeRate({ a: x, e, i: y, argp })) - TAU * days;
  for (let k = 1; k <= 50; k++) {
    if (target.sso) {
      const s = sunSyncInclination(a, e, argp);
      if (!s) return null;
      i = s.i;
    }
    if (shape === 'frozen') {
      const f = frozenEccentricity(a, i);
      if (!f) return null;
      e = f.e; argp = f.argp;
    }
    const step = F(a, i) / ((F(a + 1, i) - F(a - 1, i)) / 2);
    a = a - step;
    if (!Number.isFinite(a)) return null;
    if (Math.abs(step) < 1e-4) {
      if (limits && !(a > R0 + 150e3 && a < R0 + 5000e3)) return null;
      return { a, i, e, argp, F };
    }
  }
  return null;
}

const h3 = (u: number, h: number, p0: number, p1: number, d0: number, d1: number) =>
  p0 * (1 - 3 * u * u + 2 * u * u * u) + h * d0 * (u - 2 * u * u + u * u * u) + p1 * (3 * u * u - 2 * u * u * u) + h * d1 * (u * u * u - u * u);
/** Least squares: the slope of y on x. */
function fit(x: number[], y: number[]): number {
  const n = x.length;
  let sx = 0, sy = 0;
  for (let k = 0; k < n; k++) { sx += x[k]; sy += y[k]; }
  const xm = sx / n, ym = sy / n;
  let num = 0, den = 0;
  for (let k = 0; k < n; k++) { num += (x[k] - xm) * (y[k] - ym); den += (x[k] - xm) * (x[k] - xm); }
  return num / den;
}

/** Step 3, one run: P and the held node's rate from the upward crossings, or null. */
function run(o: MeanOrbit, span: number, epoch: Jd2, eop: EopAt): { P: number; node: number } | null {
  const s = oscFromMean({ a: o.a, e: o.e, i: o.i, raan: 0, argp: o.argp, M: 0 });
  const g = temeToGcrfState({ r: { x: s.r[0], y: s.r[1], z: s.r[2] }, v: { x: s.v[0], y: s.v[1], z: s.v[2] } }, epoch, eop);
  const times: number[] = [];
  for (let t = 0; t <= 60 * Math.ceil(span / 60); t += 60) times.push(t);
  const out = propagateCowell(g.r, g.v, epoch, {
    forces: { field: { degree: 20, order: 0 }, sun: false, moon: false, radiation: false, drag: null },
    body: { mass: 1000, srpArea: 1, cr: 1.5, dragArea: 1, cd: 2.2 }, eop, times,
  });
  const st: State[] = out.states.map((x) => gcrfToTemeState(x, epoch, eop));
  const tc: number[] = [], ra: number[] = [];
  for (let k = 0; k + 1 < st.length; k++) {
    const p = st[k], q = st[k + 1];
    if (!(p.r.z < 0 && q.r.z >= 0)) continue;
    let lo = 0, hi = 1;
    for (let h = 0; h < 60; h++) {
      const mid = (lo + hi) / 2;
      if (h3(mid, 60, p.r.z, q.r.z, p.v.z, q.v.z) < 0) lo = mid; else hi = mid;
    }
    const u = (lo + hi) / 2;
    let r = Math.atan2(h3(u, 60, p.r.y, q.r.y, p.v.y, q.v.y), h3(u, 60, p.r.x, q.r.x, p.v.x, q.v.x));
    if (ra.length) {
      const prev = ra[ra.length - 1];
      while (r - prev > Math.PI) r -= TAU;
      while (r - prev < -Math.PI) r += TAU;
    }
    tc.push(times[k] + 60 * u); ra.push(r);
  }
  if (tc.length < 3) return null;
  return { P: fit(tc.map((_, j) => j), tc), node: fit(tc, ra) };
}

/** Section 8's `repeatOrbit`, coded from the text. */
function textRepeat(revs: number, days: number, target: RepeatTarget, shape: Shape, epoch: Jd2 = EPOCH, eop: EopAt = ZERO, limits = true): RepeatAnswer | null {
  const c = closedStage(revs, days, target, shape, limits);
  if (!c) return null;
  const { e, argp, F } = c;
  let { a, i } = c;
  const span = shape === 'frozen' ? DAY : DAY * days;
  const G = (x: number, y: number) => nodeRate({ a: x, e, i: y, argp }) + PRECESSION_RATE - SUN_RATE;
  for (let runs = 1; runs <= 6; runs++) {
    const r = run({ a, e, i, argp }, span, epoch, eop);
    if (!r) return null;
    const r1 = revs * r.P * (EARTH_ROTATION_RATE - r.node) - TAU * days;
    const Fa = (F(a + 1, i) - F(a, i)) / 1;
    let da = -r1 / Fa, di = 0;
    if (target.sso) {
      const r2 = r.node + PRECESSION_RATE - SUN_RATE;
      const Fi = (F(a, i + 1e-6) - F(a, i)) / 1e-6, Ga = (G(a + 1, i) - G(a, i)) / 1, Gi = (G(a, i + 1e-6) - G(a, i)) / 1e-6;
      // [Fa Fi; Ga Gi] (da, di) = −(r1, r2), by Cramer's rule
      const D = Fa * Gi - Fi * Ga;
      da = (-r1 * Gi - Fi * -r2) / D;
      di = (Fa * -r2 - -r1 * Ga) / D;
    }
    a += da; i += di;
    if (Math.abs(da) < 0.01 && Math.abs(di) < 1e-9) {
      if (limits && !(a > R0 + 150e3 && a < R0 + 5000e3)) return null;
      return { a, e, i, argp, nodalPeriod: r.P, nodeRate: r.node + PRECESSION_RATE, miss: EGM2008_20.radius * r1, span, runs, model: 'zonals-cowell' };
    }
  }
  return null;
}

// ---------------------------------------------------------------------------------------------------------------

/** Section 8's `frozenEccentricity`, coded from the text. */
function textFrozen(a: number, i: number): { e: number; argp: number } | null {
  const g = (ey: number) => {
    const el = { a, e: ey, i, raan: 0, argp: Math.PI / 2, M: 0 };
    const j2 = j2SecondRates(el), z = zonalRates(el);
    return -(secularRates(a, ey, i).perigee + j2.turn - Math.cos(i) * z.sNode / Math.sin(i)) * ey + j2.fx + z.fx;
  };
  const x = [0, 1e-3];
  for (let n = 0; n < 30; n++) {
    const [p, q] = [x[x.length - 2], x[x.length - 1]];
    const next = q - g(q) * (q - p) / (g(q) - g(p));
    if (!Number.isFinite(next)) return null;
    x.push(next);
    if (Math.abs(next - q) <= 1e-12) {
      if (Math.abs(next) >= 0.01) return null;
      return next >= 0 ? { e: next, argp: Math.PI / 2 } : { e: -next, argp: 3 * Math.PI / 2 };
    }
  }
  return null;
}

/** A date and an Earth orientation that are not the defaults: 2031-01-01T09:00 UTC, UT1 − UTC drifting, the pole off. */
const EPOCH2: Jd2 = { a: 2462868.5, b: 0.375 };
const EOP2: EopAt = (utc) => ({ dut1: -0.21 + 1e-3 * (utc.a + utc.b - 2462868.5), xp: 0.18 / 206264.806, yp: 0.31 / 206264.806 });

describe('repeatOrbit against a second coding of section 8\'s steps 2 and 3', () => {
  // The two codings part by rounding alone: at most 1.5e-6 m of axis, 1.6e-13 rad, 1.9e-9 s of period, 1.8e-12 of the
  // node's rate and 3.7e-5 m of miss (the sun-synchronous ones, whose 2 x 2 step is the noisiest), measured on these
  // cases; the bounds are about 30 times that. e and argp are set in step 2 and the same numbers in both.
  // 15 in 1 at 1 deg takes three runs, the only cycle found that takes more than two; 1 deg and 179 deg are the
  // edges step 1 takes.
  const cases: [string, number, number, RepeatTarget, Shape, Jd2?, EopAt?][] = [
    ['43 in 3, sun-synchronous, frozen', 43, 3, SSO, 'frozen'],
    ['43 in 3, sun-synchronous, circular', 43, 3, SSO, 'circular'],
    ['15 in 1 at 51.6 deg, frozen', 15, 1, at(51.6), 'frozen'],
    ['14 in 1 at 60 deg, circular', 14, 1, at(60), 'circular'],
    ['15 in 1 at 1 deg, circular (three runs; the lower edge)', 15, 1, at(1), 'circular'],
    ['14 in 1 at 179 deg, circular (the upper edge)', 14, 1, at(179), 'circular'],
    ['43 in 3, sun-synchronous, frozen, another epoch and orientation', 43, 3, SSO, 'frozen', EPOCH2, EOP2],
    ['15 in 1 at 51.6 deg, circular, another epoch and orientation', 15, 1, at(51.6), 'circular', EPOCH2, EOP2],
  ];
  for (const [name, revs, days, target, shape, epoch, eop] of cases) {
    it(name, () => {
      const want = textRepeat(revs, days, target, shape, epoch, eop);
      expect(want, 'the text\'s coding').not.toBeNull();
      const got = repeatOrbit(revs, days, target, epoch ? { shape, epoch, eop } : { shape });
      expect(got).not.toBeNull();
      if (!want || !got) return;
      expect(got.model).toBe('zonals-cowell');
      expect(got.runs).toBe(want.runs);
      expect(got.span).toBe(want.span);
      expect(got.e).toBe(want.e);
      expect(got.argp).toBe(want.argp);
      expect(Math.abs(got.a - want.a)).toBeLessThanOrEqual(5e-5);
      expect(Math.abs(got.i - want.i)).toBeLessThanOrEqual(5e-12);
      expect(Math.abs(got.nodalPeriod - want.nodalPeriod)).toBeLessThanOrEqual(5e-8);
      expect(Math.abs(got.nodeRate / want.nodeRate - 1)).toBeLessThanOrEqual(5e-11);
      expect(Math.abs(got.miss - want.miss)).toBeLessThanOrEqual(1e-3);
    }, LONG);
  }
});

describe('the closed functions where the reference file does not reach', () => {
  it('frozenEccentricity: the secant as written, to rounding (an end looser than 1e-12 is seen)', () => {
    // Below and above the critical inclination (the perigee at 270 deg there), and on the reference's orbits.
    for (const [h, deg] of [[705e3, 98.2], [420e3, 51.6], [1336e3, 66.04], [700e3, 63.05], [700e3, 63.75], [700e3, 70], [3000e3, 30], [160e3, 120]]) {
      const a = R0 + h, i = deg * DEG;
      const want = textFrozen(a, i), got = frozenEccentricity(a, i);
      expect(want, `${h} m, ${deg} deg`).not.toBeNull();
      expect(got?.argp, `${h} m, ${deg} deg`).toBe(want?.argp);
      expect(Math.abs((got?.e ?? NaN) - (want?.e ?? NaN)), `${h} m, ${deg} deg`).toBeLessThanOrEqual(1e-16);
    }
  });
  it('sunSyncInclination: an answer between 170 and 179 deg (5,950 km), inside the bracket of [90 deg, 179 deg]', () => {
    const a = R0 + 5950e3;
    const s = sunSyncInclination(a);
    expect(s).not.toBeNull();
    if (!s) return;
    expect(s.i / DEG).toBeGreaterThan(170);
    expect(s.i / DEG).toBeLessThan(179);
    expect(Math.abs((nodeRate({ a, e: 0, i: s.i, argp: Math.PI / 2 }) + PRECESSION_RATE) / SUN_RATE - 1)).toBeLessThanOrEqual(1e-12);
  });
  it('sunSyncInclination: the perigee test is on a (1 - e), not on a', () => {
    // a 10 km above the line and e 0.01: the perigee is 55 km under it
    expect(sunSyncInclination(6528137 + 10e3, 0.01)).toBeNull();
    expect(sunSyncInclination(6528137 + 10e3, 0.01, 0)).toBeNull();
    expect(sunSyncInclination(6528137 + 10e3, 0)).not.toBeNull();
  });
});

describe('repeatOrbit: the edges and the defaults', () => {
  it('the inclination\'s edges 1 deg and 179 deg are taken, frozen as well as circular', () => {
    expect(repeatOrbit(15, 1, at(1))).not.toBeNull();
    expect(repeatOrbit(14, 1, at(179))).not.toBeNull();
  }, LONG);
  it('the default shape is frozen, to the last digit', () => {
    expect(repeatOrbit(16, 1, SSO)).toEqual(repeatOrbit(16, 1, SSO, { shape: 'frozen', epoch: EPOCH, eop: ZERO }));
    expect(repeatOrbit(15, 1, at(51.6))).toEqual(repeatOrbit(15, 1, at(51.6), { shape: 'frozen' }));
  }, LONG);
  it('the limits of size, 150 km and 5,000 km above 6,378,137 m, nearer than the reference\'s cases', () => {
    // At 50 deg the closed stage puts 178 in 11 at 145.8 km and 64 in 9 at 5,008.8 km: outside, both shapes.
    for (const shape of ['frozen', 'circular'] as const) {
      expect(repeatOrbit(178, 11, at(50), { shape }), `178 in 11, ${shape}`).toBeNull();
      expect(repeatOrbit(64, 9, at(50), { shape }), `64 in 9, ${shape}`).toBeNull();
    }
  }, LONG);
  it('the limits after each stage: the closed stage\'s a outside and the finish\'s inside, and the reverse', () => {
    // 97 in 6 at 49.9613 deg, circular: the closed stage ends 4.0 m under 150 km, and the finish would raise it to
    // 8.1 m above; step 2's test refuses it. 57 in 8 at 77.4019 deg, circular: the closed stage ends 1.1 m under
    // 5,000 km and the finish raises it to 0.4 m above; step 3's test refuses it. (Both by the coding above.)
    for (const [revs, days, deg, edge, closedOff, finishOff] of [[97, 6, 49.9613, R0 + 150e3, -3.98, 8.06], [57, 8, 77.4019, R0 + 5000e3, -1.11, 0.375]]) {
      expect(repeatOrbit(revs, days, at(deg), { shape: 'circular' }), `${revs} in ${days}`).toBeNull();
      // the coding's own stages, without their limits, put a where the comment says
      const c = closedStage(revs, days, at(deg), 'circular', false);
      expect(Math.abs((c?.a ?? NaN) - edge - closedOff)).toBeLessThan(0.05);
      const f = textRepeat(revs, days, at(deg), 'circular', EPOCH, ZERO, false);
      expect(Math.abs((f?.a ?? NaN) - edge - finishOff)).toBeLessThan(0.05);
    }
  }, LONG);
  it('nothing throws: an Earth orientation that throws gives null', () => {
    const eop: EopAt = () => { throw new Error('no orientation for this date'); };
    expect(() => repeatOrbit(43, 3, SSO, { eop })).not.toThrow();
    expect(repeatOrbit(43, 3, SSO, { eop })).toBeNull();
  });
});
