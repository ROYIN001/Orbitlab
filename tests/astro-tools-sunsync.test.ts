/**
 * The sun-synchronous and repeat-ground-track solver (OE-9 step 1; docs/development/plan/S20-3B-OE9.md, section 8):
 * `nodeRate`, `latitudeRate`, `frozenEccentricity`, `sunSyncInclination` and `repeatOrbit` of
 * src/astro/tools/sunsync.ts. Rows S1 to S8 of the step's acceptance set; S9 is measured and not asserted.
 *
 * An answer is judged as the state it flies (`judge` below, coded from the section's "The judge" paragraph): the
 * state oscFromMean({ a, e, i, raan: 0, argp, M: 0 }) taken as TEME of the epoch, flown in the zonal field for days +
 * 0.1 days, states every 30 s each turned to TEME of its own instant, its upward crossings of that equator found on
 * the cubic Hermite of z. The miss is the Earth-fixed longitude of crossing revs + 1 less that of crossing 1 times
 * 6,378.137 km; the node of date is the least-squares slope of the crossings' right ascensions against their instants.
 *
 * The reference tool's figures (S1, S6) are tests/fixtures/astro/tools/sunsync/orekit-sunsync.json, made by
 * make_orekit_fixture.py beside it (Orekit 13.1.9, the zonals to J20, no Earth-orientation data). S1's node rates are
 * read on **the true equator of the run's middle instant, held** (2025-01-16T00:00 UTC), the equator `nodeRate` speaks
 * of ("against an equinox held still"), as the reference pre-check's section 7 read them; the fixture's first states
 * are the app's oscFromMean of the same mean elements, which the first case here checks.
 *
 * Readings coded where the text allows two: the judge's instants are `utcAfter(utcToTai(epoch), t)`, as the
 * propagator forms its own; a judge's "crossing revs + 1" is the crossing of index revs, counted from 1 at the
 * first upward crossing after the epoch; the limits of size are not reached at their edges here. S7's check of a
 * sun-synchronous answer's `nodeRate` against `SUN_RATE` (0.001 %, S5's bound) is this file's own, not the row's.
 * Where this file was written (on a stand-in coded from the text) it took about 37 s; the cases that fly have
 * limits of their own.
 */
import { describe, expect, it } from 'vitest';
import fixture from './fixtures/astro/tools/sunsync/orekit-sunsync.json';
import {
  PRECESSION_RATE, SUN_RATE, frozenEccentricity, latitudeRate, nodeRate, repeatOrbit, sunSyncInclination,
  type RepeatAnswer, type RepeatTarget,
} from '../src/astro/tools/sunsync';
import { EGM2008_20 } from '../src/astro/base/egm2008-20';
import { EARTH_ROTATION_RATE, framesAt, matVec, type State } from '../src/astro/base/frames';
import { type Jd2, utcToTai } from '../src/astro/base/time';
import { type EopAt, propagateCowell, secularRates, temeToGcrfState } from '../src/astro/propagate/core';
import { utcAfter } from '../src/astro/propagate/environment';
import { j2SecondRates } from '../src/astro/propagate/j2-second';
import { zonalRates } from '../src/astro/propagate/zonal-rates';
import { oscFromMean } from '../src/astro/propagate/short-period';

const LONG = 240_000;
const DEG = Math.PI / 180;
const TAU = 2 * Math.PI;
const R0 = 6378137;
const EPOCH: Jd2 = { a: 2460676.5, b: 0 };
const ZERO: EopAt = () => ({ dut1: 0, xp: 0, yp: 0 });

interface Fixture {
  s1: { orbits: { name: string; mean: { a: number; e: number; i: number; argp: number }; firstState: number[]; nodeRate: number; nodeRateOfDate: number }[] };
  s6: { cycles: { revs: number; days: number; answer: { a: number; i: number; e: number; argp: number; nodalPeriod: number; nodeRateOfDate: number } }[] };
}
const F = fixture as unknown as Fixture;

// ---------------------------------------------------------------------------------------------------------------
// The judge, coded from section 8's "The judge".

const herm = (u: number, h: number, p0: number, p1: number, d0: number, d1: number) =>
  (2 * u ** 3 - 3 * u ** 2 + 1) * p0 + (u ** 3 - 2 * u ** 2 + u) * h * d0 + (-2 * u ** 3 + 3 * u ** 2) * p1 + (u ** 3 - u ** 2) * h * d1;
function slope(xs: number[], ys: number[]): number {
  const n = xs.length;
  const mx = xs.reduce((p, q) => p + q, 0) / n, my = ys.reduce((p, q) => p + q, 0) / n;
  let sxy = 0, sxx = 0;
  for (let k = 0; k < n; k++) { sxy += (xs[k] - mx) * (ys[k] - my); sxx += (xs[k] - mx) ** 2; }
  return sxy / sxx;
}
interface Judged { miss: number; nodeOfDate: number; crossings: number }
/** The state of `RepeatAnswer`'s comment flown days + 0.1 days; the miss (m) after `revs` revolutions and the node of date (rad/s). */
function judge(o: { a: number; e: number; i: number; argp: number }, revs: number, days: number, epoch: Jd2 = EPOCH, eop: EopAt = ZERO): Judged {
  const s = oscFromMean({ a: o.a, e: o.e, i: o.i, raan: 0, argp: o.argp, M: 0 });
  const g = temeToGcrfState({ r: { x: s.r[0], y: s.r[1], z: s.r[2] }, v: { x: s.v[0], y: s.v[1], z: s.v[2] } }, epoch, eop);
  const n = Math.round((days + 0.1) * 86400 / 30);
  const times = Array.from({ length: n + 1 }, (_, k) => 30 * k);
  const run = propagateCowell(g.r, g.v, epoch, {
    forces: { field: { degree: 20, order: 0 }, sun: false, moon: false, radiation: false, drag: null },
    body: { mass: 1000, srpArea: 1, cr: 1.5, dragArea: 1, cd: 2.2 }, eop, times,
  });
  expect(run.states).toHaveLength(times.length);
  const tai = utcToTai(epoch);
  const utcOf = (t: number) => utcAfter(tai, t);
  const teme: State[] = run.states.map((x, k) => {
    const m = framesAt(utcOf(times[k]), eop(utcOf(times[k]))).gcrfToTeme;
    return { r: matVec(m, x.r), v: matVec(m, x.v) };
  });
  const tc: number[] = [], ra: number[] = [], at: [number, number][] = [];
  for (let k = 0; k + 1 < teme.length; k++) {
    const p = teme[k], q = teme[k + 1];
    if (!(p.r.z < 0 && q.r.z >= 0)) continue;
    let lo = 0, hi = 1;
    for (let h = 0; h < 60; h++) { const m = (lo + hi) / 2; if (herm(m, 30, p.r.z, q.r.z, p.v.z, q.v.z) < 0) lo = m; else hi = m; }
    const u = (lo + hi) / 2;
    let r = Math.atan2(herm(u, 30, p.r.y, q.r.y, p.v.y, q.v.y), herm(u, 30, p.r.x, q.r.x, p.v.x, q.v.x));
    if (ra.length) r = ra[ra.length - 1] + ((((r - ra[ra.length - 1] + Math.PI) % TAU) + TAU) % TAU) - Math.PI;
    tc.push(times[k] + 30 * u); ra.push(r); at.push([k, u]);
  }
  const longitude = (j: number) => {
    const [k, u] = at[j], p = run.states[k], q = run.states[k + 1];
    const pos = { x: herm(u, 30, p.r.x, q.r.x, p.v.x, q.v.x), y: herm(u, 30, p.r.y, q.r.y, p.v.y, q.v.y), z: herm(u, 30, p.r.z, q.r.z, p.v.z, q.v.z) };
    const e = matVec(framesAt(utcOf(tc[j]), eop(utcOf(tc[j]))).gcrfToItrf, pos);
    return Math.atan2(e.y, e.x);
  };
  let miss = NaN;
  if (tc.length > revs) {
    let d = longitude(revs) - longitude(0);
    while (d > Math.PI) d -= TAU;
    while (d <= -Math.PI) d += TAU;
    miss = d * 6378137;
  }
  return { miss, nodeOfDate: slope(tc, ra), crossings: tc.length };
}

// ---------------------------------------------------------------------------------------------------------------
// The answers of S4, each found once.

type Shape = 'frozen' | 'circular';
interface Cycle { name: string; revs: number; days: number; target: RepeatTarget; shapes: Shape[] }
const SSO: RepeatTarget = { sso: true };
const at = (deg: number): RepeatTarget => ({ sso: false, i: deg * DEG });
const CYCLES: Cycle[] = [
  { name: '233 in 16, sun-synchronous', revs: 233, days: 16, target: SSO, shapes: ['frozen', 'circular'] },
  { name: '143 in 10, sun-synchronous', revs: 143, days: 10, target: SSO, shapes: ['frozen', 'circular'] },
  { name: '43 in 3, sun-synchronous', revs: 43, days: 3, target: SSO, shapes: ['frozen', 'circular'] },
  { name: '16 in 1, sun-synchronous', revs: 16, days: 1, target: SSO, shapes: ['frozen', 'circular'] },
  { name: '13 in 1, sun-synchronous', revs: 13, days: 1, target: SSO, shapes: ['frozen', 'circular'] },
  { name: '15 in 1 at 51.6 deg', revs: 15, days: 1, target: at(51.6), shapes: ['frozen', 'circular'] },
  { name: '15 in 1 at 30 deg', revs: 15, days: 1, target: at(30), shapes: ['frozen', 'circular'] },
  { name: '29 in 2 at 66 deg', revs: 29, days: 2, target: at(66), shapes: ['frozen', 'circular'] },
  { name: '14 in 1 at 60 deg', revs: 14, days: 1, target: at(60), shapes: ['frozen', 'circular'] },
  { name: '1387 in 91 at 92 deg', revs: 1387, days: 91, target: at(92), shapes: ['frozen'] },
];
const answers = new Map<string, { answer: RepeatAnswer | null; ms: number }>();
function answerOf(c: Cycle, shape: Shape): RepeatAnswer {
  const key = `${c.name}, ${shape}`;
  if (!answers.has(key)) {
    const t = performance.now();
    const answer = repeatOrbit(c.revs, c.days, c.target, { shape });
    answers.set(key, { answer, ms: performance.now() - t });
  }
  const a = answers.get(key)!.answer;
  if (!a) throw new Error(`${key}: no answer`);
  return a;
}
const judged = new Map<string, Judged>();
function judgedOf(c: Cycle, shape: Shape): Judged {
  const key = `${c.name}, ${shape}`;
  if (!judged.has(key)) judged.set(key, judge(answerOf(c, shape), c.revs, c.days));
  return judged.get(key)!;
}

// ---------------------------------------------------------------------------------------------------------------

describe('the constants and the closed rates (from the text)', () => {
  it('SUN_RATE is 2 pi in 365.2422 days; PRECESSION_RATE 5028.796195 arc seconds a Julian century', () => {
    expect(Math.abs(SUN_RATE / (TAU / (365.2422 * 86400)) - 1)).toBeLessThanOrEqual(1e-15);
    expect(Math.abs(PRECESSION_RATE / ((5028.796195 / 3600) * DEG / (36525 * 86400)) - 1)).toBeLessThanOrEqual(1e-15);
  });
  it('nodeRate\'s three models are the propagator\'s rates added as written; zonals is the default', () => {
    for (const o of [{ a: R0 + 705e3, e: 0.001, i: 98.2 * DEG, argp: Math.PI / 2 }, { a: R0 + 420e3, e: 0.004, i: 51.6 * DEG, argp: 1.1 }]) {
      const el = { ...o, raan: 0, M: 0 };
      const first = secularRates(o.a, o.e, o.i).node, second = first + j2SecondRates(el).node;
      expect(nodeRate(o, 'first')).toBe(first);
      expect(nodeRate(o, 'second')).toBe(second);
      expect(nodeRate(o, 'zonals')).toBe(second + zonalRates(el).sNode / Math.sin(o.i));
      expect(nodeRate(o)).toBe(nodeRate(o, 'zonals'));
    }
  });
  it('latitudeRate is J2\'s first-order rate of the mean argument of latitude, with the field\'s constants', () => {
    const GM = EGM2008_20.gm, R = EGM2008_20.radius, J2 = -Math.sqrt(5) * EGM2008_20.c[3];
    for (const o of [{ a: R0 + 705e3, e: 0.001, i: 98.2 * DEG, argp: 0 }, { a: R0 + 1336e3, e: 0.01, i: 66.04 * DEG, argp: 2 }]) {
      const n = Math.sqrt(GM / o.a ** 3), p = o.a * (1 - o.e ** 2), k = 0.75 * J2 * (R / p) ** 2 * n, s2 = Math.sin(o.i) ** 2;
      const want = n + k * (Math.sqrt(1 - o.e ** 2) * (2 - 3 * s2) + (4 - 5 * s2));
      expect(Math.abs(latitudeRate(o) / want - 1)).toBeLessThanOrEqual(1e-14);
    }
  });
  it('frozenEccentricity zeroes the eccentricity vector\'s averaged rate; none near the critical inclination', () => {
    for (const [h, deg] of [[705e3, 98.2], [420e3, 51.6], [1336e3, 66.04], [800e3, 92]]) {
      const a = R0 + h, i = deg * DEG;
      const f = frozenEccentricity(a, i);
      expect(f, `${h} m, ${deg} deg`).not.toBeNull();
      if (!f) continue;
      expect([Math.PI / 2, 3 * Math.PI / 2]).toContain(f.argp);
      const ey = f.argp === Math.PI / 2 ? f.e : -f.e;
      const el = { a, e: ey, i, raan: 0, argp: Math.PI / 2, M: 0 };
      const g = -(secularRates(a, ey, i).perigee + j2SecondRates(el).turn - Math.cos(i) * zonalRates(el).sNode / Math.sin(i)) * ey
        + j2SecondRates(el).fx + zonalRates(el).fx;
      const scale = Math.abs(zonalRates({ ...el, e: 0 }).fx) + Math.abs(j2SecondRates({ ...el, e: 0 }).fx);
      expect(Math.abs(g)).toBeLessThanOrEqual(1e-8 * scale);
      expect(f.e).toBeGreaterThan(0);
      expect(f.e).toBeLessThan(0.01);
    }
    expect(frozenEccentricity(R0 + 700e3, 63.43 * DEG)).toBeNull();
    expect(frozenEccentricity(NaN, 98 * DEG)).toBeNull();
    // Either side of the critical inclination at 700 km the secant ends at |ey| 0.0151 (63.2 deg) and 0.0166 (63.6 deg,
    // ey below 0): 0.01 or more, so null; 0.0094 at 63.05 deg and 0.0085 at 63.75 deg (the perigee at 270 deg) are taken.
    expect(frozenEccentricity(R0 + 700e3, 63.2 * DEG)).toBeNull();
    expect(frozenEccentricity(R0 + 700e3, 63.6 * DEG)).toBeNull();
    const below = frozenEccentricity(R0 + 700e3, 63.05 * DEG), above = frozenEccentricity(R0 + 700e3, 63.75 * DEG);
    expect(below?.argp).toBe(Math.PI / 2);
    expect(below?.e).toBeGreaterThan(0.009);
    expect(above?.argp).toBe(3 * Math.PI / 2);
    expect(above?.e).toBeGreaterThan(0.008);
  });
  it('sunSyncInclination keeps the Sun\'s rate against the equinox of date in the closed model; its refusals', () => {
    for (const [h, e, argp] of [[705e3, 0, Math.PI / 2], [705e3, 0.001, Math.PI / 2], [800e3, 0.01, 3 * Math.PI / 2], [3000e3, 0, 0]]) {
      const s = sunSyncInclination(R0 + h, e, argp);
      expect(s).not.toBeNull();
      if (!s) continue;
      expect(s.model).toBe('zonals');
      expect(s.i).toBeGreaterThan(90 * DEG);
      expect(s.i).toBeLessThan(179 * DEG);
      const rate = nodeRate({ a: R0 + h, e, i: s.i, argp }) + PRECESSION_RATE;
      expect(Math.abs(rate / SUN_RATE - 1)).toBeLessThanOrEqual(1e-12);
    }
    // The defaults: e 0 and the perigee at 90 deg.
    expect(sunSyncInclination(R0 + 705e3)).toEqual(sunSyncInclination(R0 + 705e3, 0, Math.PI / 2));
    expect(sunSyncInclination(R0 + 705e3, 0.001)).toEqual(sunSyncInclination(R0 + 705e3, 0.001, Math.PI / 2));
    // The perigee's place moves the answer at e 0.001 (by 9.5e-5 deg between 90 and 0 deg), so the default is seen.
    expect(sunSyncInclination(R0 + 705e3, 0.001)).not.toEqual(sunSyncInclination(R0 + 705e3, 0.001, 0));
    for (const [a, e, argp] of [[R0 + 6000e3, 0, 0], [R0 + 700e3, -0.001, 0], [R0 + 700e3, 0.05, 0],
      [NaN, 0, 0], [R0 + 700e3, NaN, 0], [R0 + 700e3, 0, Infinity], [6528137, 0, 0]]) {
      expect(sunSyncInclination(a, e, argp), `${a} ${e} ${argp}`).toBeNull();
    }
    expect(sunSyncInclination(6528137 * 1.0000001, 0, 0)).not.toBeNull();
  });
});

describe('S1: nodeRate against the reference tool\'s 30-day node rates in the zonal field', () => {
  it('within 0.005 % on the four orbits (the equator held at the run\'s middle instant)', () => {
    expect(F.s1.orbits).toHaveLength(4);
    for (const o of F.s1.orbits) {
      // The state the reference flew is the app's own conversion of the mean elements.
      const s = oscFromMean({ ...o.mean, raan: 0, M: 0 });
      expect(Math.hypot(s.r[0] - o.firstState[0], s.r[1] - o.firstState[1], s.r[2] - o.firstState[2]), o.name).toBeLessThanOrEqual(1e-6);
      expect(Math.hypot(s.v[0] - o.firstState[3], s.v[1] - o.firstState[4], s.v[2] - o.firstState[5]), o.name).toBeLessThanOrEqual(1e-9);
      expect(Math.abs(nodeRate(o.mean, 'zonals') / o.nodeRate - 1), o.name).toBeLessThanOrEqual(5e-5);
    }
  });
});

describe('S2: sunSyncInclination, judged by the node of date over 30 days', () => {
  for (const h of [300, 500, 705, 800, 1000, 1500, 3000, 5000]) {
    it(`${h} km: within 0.01 % of SUN_RATE`, () => {
      const a = R0 + h * 1e3;
      const i0 = sunSyncInclination(a, 0, 0);
      expect(i0).not.toBeNull();
      const f = frozenEccentricity(a, (i0 as { i: number }).i);
      expect(f).not.toBeNull();
      const { e, argp } = f as { e: number; argp: number };
      const s = sunSyncInclination(a, e, argp);
      expect(s).not.toBeNull();
      const j = judge({ a, e, i: (s as { i: number }).i, argp }, 1, 30);
      expect(Math.abs(j.nodeOfDate / SUN_RATE - 1)).toBeLessThanOrEqual(1e-4);
    }, LONG);
  }
});

describe('S3: the Landsat orbit, 233 revolutions in 16 days', () => {
  it('the inclination within 0.01 deg of the design figure 98.2096 deg, frozen and circular', () => {
    for (const shape of ['frozen', 'circular'] as const) {
      const a = answerOf(CYCLES[0], shape);
      expect(Math.abs(a.i / DEG - 98.2096), shape).toBeLessThanOrEqual(0.01);
    }
  }, LONG);
});

describe('S4: the judge\'s miss of each answer', () => {
  for (const c of CYCLES) {
    for (const shape of c.shapes) {
      it(`${c.name}, ${shape}: within ${c.days <= 16 ? '0.05' : '0.2'} km`, () => {
        const j = judgedOf(c, shape);
        expect(j.crossings).toBeGreaterThan(c.revs);
        expect(Math.abs(j.miss)).toBeLessThanOrEqual(c.days <= 16 ? 50 : 200);
      }, LONG);
    }
  }
});

describe('S5: the node of date of the sun-synchronous answers', () => {
  for (const c of CYCLES.filter((x) => x.target.sso)) {
    for (const shape of c.shapes) {
      it(`${c.name}, ${shape}: within 0.001 % of SUN_RATE`, () => {
        expect(Math.abs(judgedOf(c, shape).nodeOfDate / SUN_RATE - 1)).toBeLessThanOrEqual(1e-5);
      }, LONG);
    }
  }
});

describe('S6: against the reference tool\'s own answer to the same conditions', () => {
  for (const ref of F.s6.cycles) {
    it(`${ref.revs} in ${ref.days}, sun-synchronous, frozen: a within 2 m, i within 0.0005 deg`, () => {
      const a = repeatOrbit(ref.revs, ref.days, { sso: true });
      expect(a).not.toBeNull();
      if (!a) return;
      expect(Math.abs(a.a - ref.answer.a)).toBeLessThanOrEqual(2);
      expect(Math.abs(a.i - ref.answer.i) / DEG).toBeLessThanOrEqual(0.0005);
      // The reference's first state had the frozen eccentricity of section 8's text at its own a and i.
      const f = frozenEccentricity(ref.answer.a, ref.answer.i);
      expect(Math.abs((f as { e: number }).e - ref.answer.e)).toBeLessThanOrEqual(1e-9);
    }, LONG);
  }
});

describe('S7: what each answer says of itself', () => {
  for (const c of CYCLES) {
    for (const shape of c.shapes) {
      it(`${c.name}, ${shape}`, () => {
        const a = answerOf(c, shape);
        expect(a.model).toBe('zonals-cowell');
        if (c.target.sso) expect(Math.abs(a.nodalPeriod - 86400 * c.days / c.revs)).toBeLessThanOrEqual(0.002);
        else expect(a.i).toBe(c.target.i);
        expect(Math.abs(a.miss)).toBeLessThanOrEqual(10);
        expect(a.runs).toBeGreaterThanOrEqual(2);
        expect(a.runs).toBeLessThanOrEqual(6);
        expect(Number.isInteger(a.runs)).toBe(true);
        expect(a.span).toBe(shape === 'frozen' ? 86400 : 86400 * c.days);
        expect([a.a, a.e, a.i, a.argp, a.nodalPeriod, a.nodeRate, a.miss].every(Number.isFinite)).toBe(true);
        if (shape === 'frozen') {
          const f = frozenEccentricity(a.a, a.i);
          expect(f).not.toBeNull();
          expect(Math.abs(a.e - (f as { e: number }).e)).toBeLessThanOrEqual(1e-7);
          expect(a.argp).toBe((f as { argp: number }).argp);
        } else {
          expect(a.e).toBe(0);
          expect(a.argp).toBe(0);
        }
        if (c.target.sso) expect(Math.abs(a.nodeRate / SUN_RATE - 1)).toBeLessThanOrEqual(1e-5);
        // This file's own: miss is R r1 of the answer's own P and held node, with r1's sign (rounding about 1e-7 m).
        const r1 = c.revs * a.nodalPeriod * (EARTH_ROTATION_RATE - (a.nodeRate - PRECESSION_RATE)) - TAU * c.days;
        expect(Math.abs(a.miss - EGM2008_20.radius * r1)).toBeLessThanOrEqual(1e-5);
      }, LONG);
    }
  }
});

describe('the finish\'s right ascensions unwrapped (this file\'s own case)', () => {
  it('451 in 30 at 20 deg, circular: the node turns past 180 deg over the 30 days the finish reads', () => {
    const c: Cycle = { name: '451 in 30 at 20 deg', revs: 451, days: 30, target: at(20), shapes: ['circular'] };
    const a = answerOf(c, 'circular');
    expect(a.span).toBe(86400 * 30);
    expect(a.nodeRate * a.span).toBeLessThan(-Math.PI);
    expect(Math.abs(a.miss)).toBeLessThanOrEqual(10);
    expect(Math.abs(judgedOf(c, 'circular').miss)).toBeLessThanOrEqual(200);
  }, LONG);
});

describe('S8: refusals and nulls', () => {
  it('no sun-synchronous inclination: at 6,000 km, and for 6 in 1', () => {
    expect(sunSyncInclination(R0 + 6000e3)).toBeNull();
    expect(repeatOrbit(6, 1, { sso: true })).toBeNull();
  });
  it('sunSyncInclination\'s perigee test: 17 in 1, sun-synchronous', () => {
    expect(repeatOrbit(17, 1, { sso: true })).toBeNull();
    expect(repeatOrbit(17, 1, { sso: true }, { shape: 'circular' })).toBeNull();
  });
  it('the limits of size: below 150 km (17 in 1 at 50 deg), above 5,000 km (6 in 1 at 50 deg)', () => {
    expect(repeatOrbit(17, 1, at(50))).toBeNull();
    expect(repeatOrbit(17, 1, at(50), { shape: 'circular' })).toBeNull();
    expect(repeatOrbit(6, 1, at(50))).toBeNull();
    expect(repeatOrbit(6, 1, at(50), { shape: 'circular' })).toBeNull();
    // Nearer the limits (the closed stage's a on a stand-in coded from the text): 65 in 4 at 127 km and 20 in 3 at
    // 5,512 km are outside; 113 in 7 at 157 km and 36 in 5 at 4,914 km are inside.
    expect(repeatOrbit(65, 4, at(50))).toBeNull();
    expect(repeatOrbit(20, 3, at(50))).toBeNull();
    for (const [revs, days, h] of [[113, 7, 156.7e3], [36, 5, 4914.4e3]]) {
      const x = repeatOrbit(revs, days, at(50));
      expect(x, `${revs} in ${days}`).not.toBeNull();
      expect(Math.abs((x as RepeatAnswer).a - R0 - h), `${revs} in ${days}`).toBeLessThan(1e3);
    }
  }, LONG);
  it('no frozen orbit near the critical inclination: 14 in 1 at 63.43 deg, which circular answers', () => {
    expect(repeatOrbit(14, 1, at(63.43))).toBeNull();
    const c = repeatOrbit(14, 1, at(63.43), { shape: 'circular' });
    expect(c).not.toBeNull();
    expect(c?.e).toBe(0);
  }, LONG);
  it('the arguments: NaN, revs 15.5, days 0, an inclination outside 1 to 179 deg, an unknown shape', () => {
    const cases: [string, () => RepeatAnswer | null][] = [
      ['revs NaN', () => repeatOrbit(NaN, 1, SSO)], ['days NaN', () => repeatOrbit(15, NaN, SSO)],
      ['i NaN', () => repeatOrbit(15, 1, at(NaN))], ['i Infinity', () => repeatOrbit(15, 1, { sso: false, i: Infinity })],
      ['revs 15.5', () => repeatOrbit(15.5, 1, SSO)], ['days 0', () => repeatOrbit(15, 0, SSO)], ['revs 0', () => repeatOrbit(0, 1, SSO)],
      ['days 1.5', () => repeatOrbit(22, 1.5, SSO)], ['revs -15', () => repeatOrbit(-15, 1, SSO)],
      ['i 0.5 deg', () => repeatOrbit(15, 1, at(0.5))], ['i 179.5 deg', () => repeatOrbit(15, 1, at(179.5))],
      ['an unknown shape', () => repeatOrbit(15, 1, SSO, { shape: 'elliptic' as unknown as 'frozen' })],
    ];
    for (const [name, call] of cases) {
      expect(call, name).not.toThrow();
      expect(call(), name).toBeNull();
    }
    // The edges that are taken: 1 deg and 179 deg are inside.
    expect(() => repeatOrbit(15, 1, at(1), { shape: 'circular' })).not.toThrow();
  }, LONG);
  it('frozen arguments give the same numbers twice', () => {
    const target = Object.freeze({ sso: true as const });
    const options = Object.freeze({ shape: 'frozen' as const, epoch: Object.freeze({ a: 2460676.5, b: 0 }), eop: ZERO });
    const a = repeatOrbit(43, 3, target, options), b = repeatOrbit(43, 3, target, options);
    expect(a).not.toBeNull();
    expect(a).toEqual(b);
    expect(a).toEqual(answerOf(CYCLES[2], 'frozen'));
  }, LONG);
});

describe('S9: the time of one answer (measured, not asserted)', () => {
  it('each frozen answer of S4, this machine', ({ annotate }) => {
    const lines: string[] = [];
    for (const c of CYCLES) {
      answerOf(c, 'frozen');
      lines.push(`${c.name}: ${answers.get(`${c.name}, frozen`)!.ms.toFixed(0)} ms`);
    }
    void annotate(`S9, frozen answers: ${lines.join('; ')}`);
    expect(lines).toHaveLength(CYCLES.length);
  }, LONG);
});
