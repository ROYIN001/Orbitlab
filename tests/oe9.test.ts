/**
 * The app's callers of the averaged rates (OE-9 step 2; docs/development/plan/S20-3B-OE9.md, section 9):
 * `secularRates`, `sunSynchronousInclination`, `repeatOrbit` and `orbitFromState` of src/orbit/kepler.ts,
 * `repeatGroundTrack` of src/orbit/playground-model.ts and `resolveInclination` of src/physics/mission.ts. Rows R4, R5,
 * R6, R9, R10 and R12 of the step's acceptance set, the rest of R8, and R11 measured and not asserted; R1, R2, R3 and
 * R7 are tests/astro-tools-drift.test.ts.
 *
 * R6 flies each answer with section 8's judge (coded again here from that section's paragraph, as in
 * tests/astro-tools-sunsync.test.ts): the state oscFromMean({ a, e: 0, i, raan: 0, argp: 0, M: 0 }) taken as TEME of
 * 2025-01-01T00:00 UTC, flown in the zonal field to degree 20 for days + 0.1 days, states every 30 s each turned to
 * TEME of its own instant, the upward crossings found on the cubic Hermite of z; the miss is the Earth-fixed longitude
 * of crossing revs + 1 less that of crossing 1, times 6,378.137 km.
 *
 * R10's record is tests/fixtures/astro/tools/drift/oe4-plans-main.json, made on main's code by record_oe4_plans.mjs
 * beside it with tests/oe4-defaults.test.ts's own loop and hash: one hash a plan and one a J2-off porkchop grid. The
 * OE thread ruled on 2026-12-22 that the sun-synchronous preset's grid moves too and is named, and added to R9 the
 * retrograde circle in the equator's plane (e 0, i 180°); a prograde one is not in the row.
 *
 * R12's own root is this file's: the section's condition F(a) = revs · 2π/(anomaly + perigee) · (OMEGA_EARTH − node −
 * PRECESSION_RATE) − 2π days on `driftRates`, which R1 holds, with i for a sun-synchronous orbit at each a the root of
 * node + PRECESSION_RATE = SUN_RATE by 60 halvings of [90°, 180°]. F rises with a, so the root lies between two
 * heights where F changes sign; no Newton step of the module's is used.
 *
 * Readings coded where the text allows two:
 * - R4: the sun-synchronous cycles compare the inclination too; the others only the axis (their inclination is given).
 * - R5: the answers are `repeatGroundTrack`'s orbits (whose axis is `repeatOrbit`'s), N is the cycle's revolutions,
 *   and the orbit is set at 2025-01-01T00:00 UTC. The drawn Earth turns by GMST 1982, whose rate at
 *   `repeatGroundTrack`'s own epoch, JD 0, is 7.4e-13 rad/s off OMEGA_EARTH: there the 30-day track closes to 12.2 m.
 * - R6: the cycles are R4's twelve.
 * - R8: 6,100 km is above 6,378,137 m.
 * - R9: the state is the position. The velocity comes back to 8.4e-5 m/s at e 0.6 and 2.3e-6 m/s at e 0.01, the true
 *   anomaly read by an arccosine near 0 and π; not asked.
 * - R10: the nine sun-synchronous plans are asked to differ from main's (their inclination moves), and the
 *   geostationary rendezvous to equal main's to 1e-15 of each number's size (exactly where it was 0).
 * - R12: "6 to 17 revolutions a day" is 6 days ≤ revs ≤ 17 days, revs and days coprime, days 1 to 60. This file's own
 *   checks besides: the answer's axis is the own root's within 1 m (F changes sign within 1 m of it), and a
 *   sun-synchronous answer's i is the root's at its a within 1e-9 rad.
 * Where this file was written (on a stand-in coded from the text) it took about 45 s.
 */
import { describe, expect, it } from 'vitest';
import plansMain from './fixtures/astro/tools/drift/oe4-plans-main.json';
import { driftRates } from '../src/astro/tools/drift';
import { PRECESSION_RATE, SUN_RATE } from '../src/astro/base/sun-rate';
import * as sunsync from '../src/astro/tools/sunsync';
import { framesAt, matVec, type State } from '../src/astro/base/frames';
import { type Jd2, utcToTai } from '../src/astro/base/time';
import { type EopAt, propagateCowell, temeToGcrfState } from '../src/astro/propagate/core';
import { utcAfter } from '../src/astro/propagate/environment';
import { oscFromMean } from '../src/astro/propagate/short-period';
import { MU_EARTH, OMEGA_EARTH, R_EARTH } from '../src/physics/constants';
import {
  orbitFacts, orbitFromState, repeatOrbit, secularRates, stateAt, sunSynchronousInclination,
} from '../src/orbit/kepler';
import { repeatGroundTrack } from '../src/orbit/playground-model';
import { resolveInclination } from '../src/physics/mission';
import { SITES } from '../src/data/sites';
import { presetOrbit, PLAYGROUND_PRESET_IDS } from '../src/orbit/presets';
import { porkchop, isPlan } from '../src/orbit/maneuvers';
import { makePlan, defaultSettings, ENGINEER_KINDS, porkchopAxes, porkchopMinimum, rendezvousTarget } from '../src/orbit/maneuver-setup';
import { budgetFor } from '../src/orbit/budget';
import { repeatCycles } from '../src/design/requirement-trades';

const LONG = 240_000;
const DEG = Math.PI / 180;
const TAU = 2 * Math.PI;
const EPOCH: Jd2 = { a: 2460676.5, b: 0 };
const ZERO: EopAt = () => ({ dut1: 0, xp: 0, yp: 0 });
const wrap = (x: number) => x - TAU * Math.round(x / TAU);

// ---------------------------------------------------------------------------------------------------------------
// Section 8's judge.

const herm = (u: number, h: number, p0: number, p1: number, d0: number, d1: number) =>
  (2 * u ** 3 - 3 * u ** 2 + 1) * p0 + (u ** 3 - 2 * u ** 2 + u) * h * d0 + (-2 * u ** 3 + 3 * u ** 2) * p1 + (u ** 3 - u ** 2) * h * d1;
/** The miss (m) after `revs` revolutions of the circular answer { a, i } flown days + 0.1 days. */
function flownMiss(a: number, i: number, revs: number, days: number): number {
  const s = oscFromMean({ a, e: 0, i, raan: 0, argp: 0, M: 0 });
  const g = temeToGcrfState({ r: { x: s.r[0], y: s.r[1], z: s.r[2] }, v: { x: s.v[0], y: s.v[1], z: s.v[2] } }, EPOCH, ZERO);
  const n = Math.round((days + 0.1) * 86400 / 30);
  const times = Array.from({ length: n + 1 }, (_, k) => 30 * k);
  const run = propagateCowell(g.r, g.v, EPOCH, {
    forces: { field: { degree: 20, order: 0 }, sun: false, moon: false, radiation: false, drag: null },
    body: { mass: 1000, srpArea: 1, cr: 1.5, dragArea: 1, cd: 2.2 }, eop: ZERO, times,
  });
  expect(run.states).toHaveLength(times.length);
  const tai = utcToTai(EPOCH);
  const utcOf = (t: number) => utcAfter(tai, t);
  const teme: State[] = run.states.map((x, k) => {
    const m = framesAt(utcOf(times[k]), ZERO(utcOf(times[k]))).gcrfToTeme;
    return { r: matVec(m, x.r), v: matVec(m, x.v) };
  });
  const tc: number[] = [], at: [number, number][] = [];
  for (let k = 0; k + 1 < teme.length && tc.length <= revs; k++) {
    const p = teme[k], q = teme[k + 1];
    if (!(p.r.z < 0 && q.r.z >= 0)) continue;
    let lo = 0, hi = 1;
    for (let h = 0; h < 60; h++) { const m = (lo + hi) / 2; if (herm(m, 30, p.r.z, q.r.z, p.v.z, q.v.z) < 0) lo = m; else hi = m; }
    const u = (lo + hi) / 2;
    tc.push(times[k] + 30 * u); at.push([k, u]);
  }
  expect(tc.length).toBeGreaterThan(revs);
  const longitude = (j: number) => {
    const [k, u] = at[j], p = run.states[k], q = run.states[k + 1];
    const pos = { x: herm(u, 30, p.r.x, q.r.x, p.v.x, q.v.x), y: herm(u, 30, p.r.y, q.r.y, p.v.y, q.v.y), z: herm(u, 30, p.r.z, q.r.z, p.v.z, q.v.z) };
    const e = matVec(framesAt(utcOf(tc[j]), ZERO(utcOf(tc[j]))).gcrfToItrf, pos);
    return Math.atan2(e.y, e.x);
  };
  let d = longitude(revs) - longitude(0);
  while (d > Math.PI) d -= TAU;
  while (d <= -Math.PI) d += TAU;
  return d * 6378137;
}

// ---------------------------------------------------------------------------------------------------------------
// R4 and R6: the answers of `repeatOrbit` against section 8's finished circular answer, and flown.

interface Cycle { name: string; revs: number; days: number; sso: boolean; i: number }
const S = (revs: number, days: number): Cycle => ({ name: `${revs} in ${days}, sun-synchronous`, revs, days, sso: true, i: 0 });
const G = (revs: number, days: number, deg: number): Cycle => ({ name: `${revs} in ${days} at ${deg}°`, revs, days, sso: false, i: deg * DEG });
const R4: Cycle[] = [
  S(233, 16), S(143, 10), S(43, 3), S(16, 1), S(13, 1), S(175, 12), S(10, 1),
  G(15, 1, 51.6), G(15, 1, 30), G(29, 2, 66), G(14, 1, 60), G(15, 1, 5),
];

describe('R4: repeatOrbit against section 8\'s finished circular answer', () => {
  for (const c of R4) {
    it(`${c.name}: axis within ${c.sso ? 3 : 20} m${c.sso ? ', inclination within 0.0001°' : ''}`, () => {
      const ours = repeatOrbit(c.revs, c.days, c.sso, c.i);
      const theirs = sunsync.repeatOrbit(c.revs, c.days, c.sso ? { sso: true } : { sso: false, i: c.i }, { shape: 'circular' });
      expect(theirs).not.toBeNull();
      expect(Number.isFinite(ours.a) && Number.isFinite(ours.i)).toBe(true);
      expect(Math.abs(ours.a - theirs!.a)).toBeLessThanOrEqual(c.sso ? 3 : 20);
      if (c.sso) expect(Math.abs(ours.i - theirs!.i) / DEG).toBeLessThanOrEqual(1e-4);
      else expect(ours.i).toBe(c.i);
    }, LONG);
  }
});

describe('R6: the flown miss of R4\'s answers, 0.25 km a cycle', () => {
  for (const c of R4) {
    it(c.name, () => {
      const o = repeatOrbit(c.revs, c.days, c.sso, c.i);
      expect(Math.abs(flownMiss(o.a, o.i, c.revs, c.days))).toBeLessThanOrEqual(250);
    }, LONG);
  }
});

describe('R5: the drawn track closes, 10 m', () => {
  for (const c of [...R4, S(385, 26), S(431, 30)]) {
    it(c.name, () => {
      const found = repeatGroundTrack(c.revs, c.days, c.sso, c.i);
      expect(found).not.toBeNull();
      const k = repeatOrbit(c.revs, c.days, c.sso, c.i);
      expect(found!.a).toBe(k.a);
      expect(found!.i).toBe(k.i);
      const o = { ...found!, jd0: EPOCH.a + EPOCH.b };
      const P = orbitFacts(o, true).nodalPeriod;
      const d = wrap(stateAt(o, c.revs * P, true).lon - stateAt(o, 0, true).lon);
      expect(Math.abs(d) * R_EARTH).toBeLessThanOrEqual(10);
    });
  }
});

// ---------------------------------------------------------------------------------------------------------------
// R8: nulls and refusals.

describe('R8: nulls and refusals of the callers, and nothing throws', () => {
  const site = SITES[0];
  it('no sun-synchronous orbit at 6,100 km: null, and 180° in Launch', () => {
    const a = R_EARTH + 6100e3;
    expect(sunSynchronousInclination({ a, e: 0 })).toBeNull();
    const spec = { id: 'x', name: 'x', description: 'x', perigee: 6100e3, apogee: 6100e3, inclination: 'sso' as const, argPerigee: 0, raanMode: 'free' as const };
    expect(resolveInclination(spec, site)).toBe(Math.PI);
  });
  it('sunSynchronousInclination for e 1, −0.1 and NaN is null; Launch\'s \'sso\' at 700 km is sunSyncByDrift\'s', () => {
    for (const e of [1, -0.1, NaN]) expect(sunSynchronousInclination({ a: R_EARTH + 700e3, e })).toBeNull();
    const spec = { id: 'x', name: 'x', description: 'x', perigee: 600e3, apogee: 800e3, inclination: 'sso' as const, argPerigee: 0, raanMode: 'free' as const };
    const a = R_EARTH + 700e3, e = 200e3 / (2 * a);
    expect(resolveInclination(spec, site)).toBe(sunSynchronousInclination({ a, e }));
    expect(sunSynchronousInclination({ a, e })! / DEG).toBeGreaterThan(98);
  });
  it('repeatGroundTrack is null on 6 in 1 and 17 in 1 sun-synchronous and 17 in 1 at 50°; repeatOrbit gives i NaN there', () => {
    for (const [revs, days, sso, i] of [[6, 1, true, 0], [17, 1, true, 0], [17, 1, false, 50 * DEG]] as const) {
      expect(repeatGroundTrack(revs, days, sso, i)).toBeNull();
      expect(Number.isNaN(repeatOrbit(revs, days, sso, i).i)).toBe(true);
    }
  });
  it('repeatOrbit answers from 100 to 6,000 km, where repeatGroundTrack keeps its own 150 to 5,000 km', () => {
    // this file's own cases: 7 in 1 lies between 5,000 and 6,000 km, 65 in 4 at 50° and 33 in 2 sun-synchronous
    // between 100 and 150 km, 50 in 3 at 50° below 100 km
    const cases: [number, number, boolean, number, number, number][] = [
      [7, 1, true, 0, 5000e3, 6000e3], [7, 1, false, 50 * DEG, 5000e3, 6000e3], [7, 1, false, 0, 5000e3, 6000e3],
      [65, 4, false, 50 * DEG, 100e3, 150e3], [33, 2, true, 0, 100e3, 150e3],
    ];
    for (const [revs, days, sso, i, lo, hi] of cases) {
      const o = repeatOrbit(revs, days, sso, i);
      expect(Number.isFinite(o.i)).toBe(true);
      expect(o.a - R_EARTH).toBeGreaterThan(lo);
      expect(o.a - R_EARTH).toBeLessThan(hi);
      expect(repeatGroundTrack(revs, days, sso, i)).toBeNull();
    }
    expect(Number.isNaN(repeatOrbit(50, 3, false, 50 * DEG).i)).toBe(true);
  });
  it('for e ≥ 1 secularRates gives drifts of 0 and the meanMotion it gives with J2 off (NaN for a below 0)', () => {
    for (const o of [{ a: 7e6, e: 1, i: 0.5 }, { a: -7e6, e: 1.5, i: 0.5 }, { a: -2e7, e: 3, i: 2 }, { a: 7e6, e: 1, i: 0 }]) {
      const on = secularRates(o, true), off = secularRates(o, false);
      expect(on.raanDot).toBe(0);
      expect(on.argpDot).toBe(0);
      expect(Object.is(on.meanMotion, off.meanMotion)).toBe(true);
      if (o.a < 0) expect(Number.isNaN(on.meanMotion)).toBe(true);
      else expect(Math.abs(on.meanMotion / Math.sqrt(MU_EARTH / o.a ** 3) - 1)).toBeLessThanOrEqual(1e-15);
    }
  });
  it('with J2 on an ellipse carries the drift and the precession; with J2 off nothing changes', () => {
    const o = { a: R_EARTH + 700e3, e: 0.01, i: 1.2 }, d = driftRates(o.a, o.e, o.i);
    expect(secularRates(o, true)).toEqual({ raanDot: d.node + PRECESSION_RATE, argpDot: d.perigee, meanMotion: d.anomaly });
    const off = secularRates(o, false);
    expect([off.raanDot, off.argpDot]).toEqual([0, 0]);
    expect(Math.abs(off.meanMotion / Math.sqrt(MU_EARTH / o.a ** 3) - 1)).toBeLessThanOrEqual(1e-15);
    // the polar orbit's node moves with the precession alone
    expect(secularRates({ a: R_EARTH + 700e3, e: 0, i: Math.PI / 2 }, true).raanDot).toBeCloseTo(PRECESSION_RATE, 20);
  });
  it('nothing throws', () => {
    expect(() => {
      for (const a of [NaN, -7e6, 0, R_EARTH, R_EARTH + 700e3, 4.2e7, Infinity]) {
        for (const e of [NaN, -0.1, 0, 0.5, 1, 1.5]) {
          for (const i of [NaN, 0, 1, Math.PI]) secularRates({ a, e, i }, true);
          sunSynchronousInclination({ a, e });
        }
      }
      for (const [revs, days] of [[0, 1], [1, 0], [1.5, 1], [NaN, 1], [6, 1], [17, 1], [500, 60], [1, 60], [1020, 60]]) {
        for (const sso of [true, false]) for (const i of [NaN, 0, 1, Math.PI, -1, 4]) {
          repeatOrbit(revs, days, sso, i);
          repeatGroundTrack(revs, days, sso, i);
        }
      }
    }).not.toThrow();
  });
});

// ---------------------------------------------------------------------------------------------------------------
// R9: orbitFromState in the equator's plane.

describe('R9: orbitFromState on equatorial orbits gives back the state, 1e-6 m', () => {
  /** The state on an equatorial ellipse, the perigee at longitude `lp`, the body `nu` from it, prograde or retrograde. */
  function equatorial(a: number, e: number, lp: number, nu: number, retro: boolean) {
    const s = retro ? -1 : 1, p = a * (1 - e * e), r = p / (1 + e * Math.cos(nu)), w = Math.sqrt(MU_EARTH / p);
    const ux = { x: Math.cos(lp), y: Math.sin(lp), z: 0 }, uy = { x: -s * Math.sin(lp), y: s * Math.cos(lp), z: 0 };
    const px = r * Math.cos(nu), py = r * Math.sin(nu), vx = -w * Math.sin(nu), vy = w * (e + Math.cos(nu));
    return {
      r: { x: px * ux.x + py * uy.x, y: px * ux.y + py * uy.y, z: 0 },
      v: { x: vx * ux.x + vy * uy.x, y: vx * ux.y + vy * uy.y, z: 0 },
    };
  }
  const ANGLES = [0, 1e-8, 1, 2.5, Math.PI - 1e-8, Math.PI, 4, 5.5];
  for (const retro of [false, true]) {
    for (const akm of [7000, 24400, 42164]) {
      it(`${retro ? 'retrograde' : 'prograde'}, a ${akm} km, e 2e-10 to 0.6`, () => {
        let worst = 0;
        for (const e of [2e-10, 1e-9, 1e-7, 1e-4, 0.01, 0.3, 0.6]) {
          for (const lp of [0, 0.7, 3, 5]) for (const nu of ANGLES) {
            const s = equatorial(akm * 1e3, e, lp, nu, retro);
            const o = orbitFromState(s.r, s.v, 2461309.5);
            expect(o.i).toBe(retro ? Math.PI : 0);
            for (const j2 of [false, true]) {
              const b = stateAt(o, 0, j2);
              worst = Math.max(worst, Math.hypot(b.r.x - s.r.x, b.r.y - s.r.y, b.r.z - s.r.z));
            }
          }
        }
        expect(worst).toBeLessThanOrEqual(1e-6);
      });
    }
  }
  it('a retrograde circle in the equator\'s plane (e 0, i 180°), the three sizes and the same body angles', () => {
    let worst = 0;
    for (const akm of [7000, 24400, 42164]) for (const lp of [0, 0.7, 3, 5]) for (const nu of ANGLES) {
      const s = equatorial(akm * 1e3, 0, lp, nu, true);
      const o = orbitFromState(s.r, s.v, 2461309.5);
      expect(o.i).toBe(Math.PI);
      for (const j2 of [false, true]) {
        const b = stateAt(o, 0, j2);
        worst = Math.max(worst, Math.hypot(b.r.x - s.r.x, b.r.y - s.r.y, b.r.z - s.r.z));
      }
    }
    expect(worst).toBeLessThanOrEqual(1e-6);
  });
});

// ---------------------------------------------------------------------------------------------------------------
// R10: the 99 default plans with J2 off.

describe('R10: J2 off, the 99 default plans against main\'s, one hash a plan', () => {
  const load = (name: string) => import(name);
  const view = new DataView(new ArrayBuffer(8));
  const bits = (_: string, x: unknown) => {
    if (typeof x !== 'number') return x;
    view.setFloat64(0, x);
    return '#' + view.getBigUint64(0).toString(16).padStart(16, '0');
  };
  const number = (h: string) => { view.setBigUint64(0, BigInt('0x' + h.slice(1))); return view.getFloat64(0); };
  interface Main { meta: { plansHash: string; gridsHash: string }; plans: [string, string, string, string][]; grids: [string, string, unknown][]; geoRendezvous: unknown }
  const M = plansMain as unknown as Main;
  const SSO_PLANS = ENGINEER_KINDS.map((k) => `${k}/sso`);

  it('the record is of tests/oe4-defaults.test.ts\'s plans as main gave them', async () => {
    const { createHash } = await load('node:crypto');
    const sha = (v: unknown) => createHash('sha256').update(JSON.stringify(v, bits)).digest('hex');
    expect(M.plans).toHaveLength(99);
    expect(M.grids).toHaveLength(11);
    expect(sha(M.plans)).toBe('05ff4fc1eb011311d6cd64561650c6a68a084a045684cfe5498fd63d7684b626');
    expect(sha(M.grids)).toBe('ab7bb8661cb554436b07bc894aae6e66d07635bf42071086b91cee08f53e13c9');
    expect(SSO_PLANS).toHaveLength(9);
  });

  it('bit for bit but for the ten named (the nine of the sun-synchronous preset move, geo / rendezvous within 1e-15 of itself) and the sun-synchronous grid', async () => {
    const { createHash } = await load('node:crypto');
    const sha = (v: unknown) => createHash('sha256').update(JSON.stringify(v, bits)).digest('hex');
    const moved: string[] = [], gridsMoved: string[] = [];
    let geo: unknown = null;
    let k = 0, g = 0;
    for (const id of PLAYGROUND_PRESET_IDS) {
      const start = presetOrbit(id, 2461309.5);
      for (const name of ENGINEER_KINDS) {
        let s = defaultSettings(name, start);
        if (name === 'rendezvous') {
          const target = rendezvousTarget(s, start), { deps, tofs } = porkchopAxes(start, target);
          const grid = porkchop(start, target, deps, tofs, false), best = porkchopMinimum(grid);
          if (sha(grid) !== M.grids[g][1]) gridsMoved.push(id);
          g++;
          if (best) s = { ...s, dep: deps[best.i], tof: tofs[best.j] };
        }
        const p = makePlan(s, start, 0, false);
        const budget = isPlan(p) ? sha(budgetFor(p, { mass: 1000, isp: 320, propellant: 650, thrust: 500 })) : p.error;
        const [kind, preset, planSha, budgetSha] = M.plans[k++];
        expect(`${kind}/${preset}`).toBe(`${name}/${id}`);
        if (sha(p) !== planSha || budget !== budgetSha) moved.push(`${name}/${id}`);
        if (name === 'rendezvous' && id === 'geo') geo = p;
      }
    }
    expect(k).toBe(99);
    // the nine of the sun-synchronous preset move with its inclination; nothing else but geo / rendezvous may
    expect(moved.filter((x) => !x.endsWith('/sso') && x !== 'rendezvous/geo')).toEqual([]);
    expect(SSO_PLANS.filter((x) => !moved.includes(x))).toEqual([]);
    // geo / rendezvous: the same shape, each number within 1e-15 of its size on main
    const bad: string[] = [];
    const walk = (now: unknown, was: unknown, path: string) => {
      if (typeof was === 'string' && was.startsWith('#')) {
        const w = number(was);
        if (typeof now !== 'number' || !(Math.abs(now - w) <= 1e-15 * Math.abs(w) || Object.is(now, w))) bad.push(`${path}: ${now} against ${w}`);
      } else if (Array.isArray(was)) {
        if (!Array.isArray(now) || now.length !== was.length) { bad.push(`${path}: shape`); return; }
        was.forEach((x, j) => walk(now[j], x, `${path}[${j}]`));
      } else if (was && typeof was === 'object') {
        if (!now || typeof now !== 'object') { bad.push(`${path}: shape`); return; }
        const keys = Object.keys(was as object);
        if (keys.join() !== Object.keys(now as object).join()) bad.push(`${path}: keys`);
        for (const key of keys) walk((now as Record<string, unknown>)[key], (was as Record<string, unknown>)[key], `${path}.${key}`);
      } else if (now !== was) bad.push(`${path}: ${String(now)} against ${String(was)}`);
    };
    walk(geo, M.geoRendezvous, 'geo/rendezvous');
    expect(bad).toEqual([]);
    // the eleven porkchop grids with J2 off: the sun-synchronous preset's alone moves, with its start
    expect(gridsMoved).toEqual(['sso']);
  }, LONG);
});

// ---------------------------------------------------------------------------------------------------------------
// R12: every cycle the reference root puts inside the tool's limits is answered.

/** This file's coding of the section's condition: F(a) rises with a and is 0 at the root. */
function condition(revs: number, days: number, sso: boolean, i: number) {
  const incOf = (a: number) => {
    if (!sso) return i;
    const f = (x: number) => driftRates(a, 0, x).node + PRECESSION_RATE - SUN_RATE;
    let p = Math.PI / 2, q = Math.PI;
    if (!(f(p) < 0 && f(q) > 0)) return NaN;
    for (let k = 0; k < 60; k++) { const m = (p + q) / 2; if (f(m) < 0) p = m; else q = m; }
    return (p + q) / 2;
  };
  const F = (a: number) => {
    const d = driftRates(a, 0, incOf(a));
    return revs * TAU / (d.anomaly + d.perigee) * (OMEGA_EARTH - d.node - PRECESSION_RATE) - TAU * days;
  };
  /** the root lies in [lo, hi] */
  const within = (lo: number, hi: number) => F(lo) < 0 && F(hi) > 0;
  return { incOf, within };
}
const gcd = (a: number, b: number): number => (b === 0 ? a : gcd(b, a % b));
const CYCLES: [number, number][] = [];
for (let days = 1; days <= 60; days++) for (let revs = 6 * days; revs <= 17 * days; revs++) if (gcd(revs, days) === 1) CYCLES.push([revs, days]);

describe('R12: repeatGroundTrack answers every coprime cycle up to 60 days whose own root lies from 152 to 4,998 km', () => {
  const targets: [string, boolean, number][] = [['sun-synchronous', true, 0],
    ...[0, 5, 28.5, 51.6, 63.4349, 90, 98, 120, 150, 170, 180].map((d) => [`${d}°`, false, d === 180 ? Math.PI : d * DEG] as [string, boolean, number])];
  for (const [name, sso, i] of targets) {
    it(`${name}: every cycle answered where the root is inside; its axis the root's within 1 m`, () => {
      const lost: string[] = [], apart: string[] = [];
      let inside = 0;
      for (const [revs, days] of CYCLES) {
        // the condition rises with a: the root is inside when it changes sign between the two heights
        const own = condition(revs, days, sso, i);
        const o = repeatGroundTrack(revs, days, sso, i);
        if (!own.within(R_EARTH + 152e3, R_EARTH + 4998e3)) continue;
        inside++;
        if (!o) { lost.push(`${revs} in ${days}`); continue; }
        if (!own.within(o.a - 1, o.a + 1)) apart.push(`${revs} in ${days}: a ${o.a}`);
        if (sso && !(Math.abs(o.i - own.incOf(o.a)) <= 1e-9)) apart.push(`${revs} in ${days}: i ${o.i - own.incOf(o.a)} rad`);
      }
      expect(inside).toBeGreaterThan(5000);
      expect(lost).toEqual([]);
      expect(apart).toEqual([]);
    }, LONG);
  }
  it('the cycles counted are those of the row', () => {
    expect(CYCLES).toHaveLength(CYCLES.filter(([r, d]) => r >= 6 * d && r <= 17 * d && gcd(r, d) === 1).length);
    expect(CYCLES.filter(([, d]) => d === 1).map(([r]) => r)).toEqual([6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17]);
    expect(Math.max(...CYCLES.map(([, d]) => d))).toBe(60);
  });
});

// ---------------------------------------------------------------------------------------------------------------
// R11: time, reported and not asserted.

describe('R11: time (measured, not asserted)', () => {
  it('a call of driftRates, one repeat answer, Build\'s 2,578 cycles', ({ annotate }) => {
    let t = performance.now(), sum = 0;
    for (let k = 0; k < 100_000; k++) sum += driftRates(7e6 + k, 0.001, 1.7).node;
    const call = (performance.now() - t) / 100_000 * 1e3;
    t = performance.now();
    for (let k = 0; k < 200; k++) sum += repeatOrbit(233, 16, true, 0).a;
    const one = (performance.now() - t) / 200;
    t = performance.now();
    const build = repeatCycles(30, true, 0);
    const all = performance.now() - t;
    void annotate(`R11: driftRates ${call.toFixed(3)} µs a call; repeatOrbit(233, 16, sso) ${one.toFixed(3)} ms; repeatCycles(30, true, 0) ${build.length} cycles in ${all.toFixed(0)} ms`);
    expect(Number.isFinite(sum)).toBe(true);
    expect(build.length).toBeGreaterThan(0);
  }, LONG);
});
