/**
 * Lambert's problem, whole (P3-E1, Task 2): src/astro/tools/lambert.ts against a many-digit solution of Izzo's equation
 * (tests/fixtures/astro/tools/lambert/mpmath-lambert.json, made by make_lambert_fixture.py there): 309 problems, 868 slots,
 * every revolution count and branch, both ways round, three values of mu.
 *
 * The bounds are scaled per slot (the task's text): with u = 2^-52 and the fixture's |v1|, |v2|, sens, cond1, cond2,
 *   q  = max(0, max(|r1|, |r2|) (|v1|^2 / mu - 2 / |r1|)),
 *   sd = (1 + q) (sens |v1| + |v2| dt + |r2|) u;
 * an answer flown by the base's keplerUniversal arrives within 64 sd of r2, and v_i is within 32 u (|v_i| + cond_i) of the
 * fixture's. Within 128 u (relative) of a minimum time a double cannot say on which side dt is, and either status is
 * accepted under three consistency rules. Metres, seconds, m/s, m^3/s^2.
 */
import { describe, expect, it } from 'vitest';
import fixture from './fixtures/astro/tools/lambert/mpmath-lambert.json';
import {
  arcMinimumRadius, lambert as lambertOfModule, lambertMaxRevolutions, wayFor, type LambertAnswer,
} from '../src/astro/tools/lambert';
import { keplerUniversal } from '../src/astro/base/kepler';
import type { State } from '../src/astro/base/frames';
import type { V3 } from '../src/astro/base/geodesy';

type Way = 'short' | 'long';
type Branch = 'left' | 'right';
type Status = 'ok' | 'no-unique-plane' | 'below-minimum-time' | 'invalid';
interface Slot {
  revolutions: number; branch: Branch | null; status: Status;
  v1?: number[]; v2?: number[]; sens?: number; cond1?: number; cond2?: number;
  minRadius?: number; passesPeriapsis?: boolean; minimumTime?: number;
}
interface Problem {
  id: string; group: string; mu: number; r1: number[]; r2: number[]; dt: number; way: Way; degrees?: number;
  maxRevolutions: number | null; edgeTimes: [number | null, number] | null; slots: Slot[];
}

const PROBLEMS = fixture.problems as unknown as Problem[];
const U = 2 ** -52;
const BAND = 128 * U;
const R_SURFACE = 6378137;
const MU_EARTH_APP = 3.986004418e14;
const MU_EARTH_B = 3.986004415e14;
const MU_SUN = 1.32712440018e20;
const NON_FINITE = [NaN, Infinity, -Infinity];

// local arithmetic, so that a reference value never goes through the module under test
const vec = (p: number[]): V3 => ({ x: p[0], y: p[1], z: p[2] });
const norm = (a: V3) => Math.hypot(a.x, a.y, a.z);
const dist = (a: V3, b: V3) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
const dot = (a: V3, b: V3) => a.x * b.x + a.y * b.y + a.z * b.z;
const cross = (a: V3, b: V3): V3 => ({ x: a.y * b.z - a.z * b.y, y: a.z * b.x - a.x * b.z, z: a.x * b.y - a.y * b.x });
const scale = (k: number, a: V3): V3 => ({ x: k * a.x, y: k * a.y, z: k * a.z });
const label = (p: Problem, s: Slot) => `${p.id} (${p.group}) N = ${s.revolutions} ${s.branch ?? ''}`.trim();
const numbers = (a: LambertAnswer) => [a.v1.x, a.v1.y, a.v1.z, a.v2.x, a.v2.y, a.v2.z, a.minimumTime];

/** Every call of the module's lambert goes through here: an answer is never 'ok' with a non-finite number in it. */
function lambert(...args: Parameters<typeof lambertOfModule>): LambertAnswer {
  const a = lambertOfModule(...args);
  if (a.status === 'ok') {
    const x = numbers(a);
    for (let k = 0; k < x.length; k++) expect(Number.isFinite(x[k]), `an 'ok' answer, number ${k} = ${x[k]}`).toBe(true);
  }
  return a;
}

/** The module's answer for a slot, asked once. */
const answers = new Map<string, LambertAnswer>();
function ask(p: Problem, revolutions: number, branch: Branch | null): LambertAnswer {
  const key = `${p.id}|${revolutions}|${branch}`;
  let a = answers.get(key);
  if (!a) {
    a = branch === null
      ? lambert(vec(p.r1), vec(p.r2), p.dt, p.mu, p.way, revolutions)
      : lambert(vec(p.r1), vec(p.r2), p.dt, p.mu, p.way, revolutions, branch);
    answers.set(key, a);
  }
  return a;
}
const answerOf = (p: Problem, s: Slot) => ask(p, s.revolutions, s.branch);

/** Outside the band: zero revolutions, no plane, or dt more than 128 u (relative) from the slot's own minimum time. */
function slotOutside(p: Problem, s: Slot): boolean {
  if (s.revolutions === 0 || s.status === 'no-unique-plane') return true;
  return Math.abs(p.dt / (s.minimumTime as number) - 1) > BAND;
}
/** Outside the band: no count, or dt more than 128 u (relative) from each edge time that is not null. */
function problemOutside(p: Problem): boolean {
  if (p.maxRevolutions === null) return true;
  return (p.edgeTimes as (number | null)[]).every((e) => e === null || Math.abs(p.dt / e - 1) > BAND);
}

/** sd, the scale of the arrival bound, from the fixture's numbers. */
function sdOf(p: Problem, s: Slot): number {
  const R1 = norm(vec(p.r1)), R2 = norm(vec(p.r2));
  const V1 = norm(vec(s.v1 as number[])), V2 = norm(vec(s.v2 as number[]));
  const q = Math.max(0, Math.max(R1, R2) * ((V1 * V1) / p.mu - 2 / R1));
  return (1 + q) * ((s.sens as number) * V1 + V2 * p.dt + R2) * U;
}
const fly = (p: Problem, v1: V3): State => keplerUniversal({ r: vec(p.r1), v: v1 }, p.dt, p.mu);

/** `every answer arrives`: the module's v1, flown by keplerUniversal, within 64 sd of r2. */
function expectArrives(p: Problem, s: Slot, a: LambertAnswer) {
  const miss = dist(fly(p, a.v1).r, vec(p.r2));
  expect(miss, `${label(p, s)}: arrival, sd = ${sdOf(p, s)} m`).toBeLessThanOrEqual(64 * sdOf(p, s));
}
/** `velocities equal the many-digit answer`: |v_i - the fixture's| <= 32 u (|v_i| + cond_i). */
function expectVelocities(p: Problem, s: Slot, a: LambertAnswer) {
  const f1 = vec(s.v1 as number[]), f2 = vec(s.v2 as number[]);
  expect(dist(a.v1, f1), `${label(p, s)}: v1`).toBeLessThanOrEqual(32 * U * (norm(f1) + (s.cond1 as number)));
  expect(dist(a.v2, f2), `${label(p, s)}: v2`).toBeLessThanOrEqual(32 * U * (norm(f2) + (s.cond2 as number)));
}
/** `the least time of a revolution count`: |minimumTime / the fixture's - 1| <= 64 u. */
function expectMinimumTime(p: Problem, s: Slot, a: LambertAnswer) {
  expect(Math.abs(a.minimumTime / (s.minimumTime as number) - 1), `${label(p, s)}: minimumTime ${a.minimumTime}`)
    .toBeLessThanOrEqual(64 * U);
}
function expectEmpty(a: LambertAnswer, what: string) {
  for (const [k, x] of [a.v1.x, a.v1.y, a.v1.z, a.v2.x, a.v2.y, a.v2.z].entries()) {
    expect(x, `${what}: velocity number ${k}`).toBeNaN();
  }
}
function expectInvalid(a: LambertAnswer, what: string) {
  expect(a.status, what).toBe('invalid');
  expectEmpty(a, what);
  expect(a.minimumTime, `${what}: minimumTime`).toBeNaN();
}

/** Izzo's x from an answer, by the closed form of the task's text, in doubles. */
function izzoX(p: Problem, v1: V3): number {
  const r1 = vec(p.r1), r2 = vec(p.r2);
  const R1 = norm(r1), R2 = norm(r2);
  const c = dist(r2, r1), s = (R1 + R2 + c) / 2;
  const lam = (p.way === 'short' ? 1 : -1) * Math.sqrt(1 - c / s);
  const gamma = Math.sqrt((p.mu * s) / 2), rho = (R1 - R2) / c, sigma = Math.sqrt(1 - rho * rho);
  const vr = dot(v1, r1) / R1;
  const vt = norm({ x: v1.x - (vr * r1.x) / R1, y: v1.y - (vr * r1.y) / R1, z: v1.z - (vr * r1.z) / R1 });
  const A = (vt * R1) / (gamma * sigma), B = (vr * R1) / gamma;
  return (lam * (1 - rho) * A - B) / (lam * lam * (1 - rho) + (1 + rho));
}
const angleDeg = (p: Problem) => {
  const r1 = vec(p.r1), r2 = vec(p.r2);
  return (Math.atan2(norm(cross(r1, r2)), dot(r1, r2)) * 180) / Math.PI;
};

const slotsOf = (pred: (p: Problem) => boolean) =>
  PROBLEMS.filter(pred).flatMap((p) => p.slots.map((s) => ({ p, s })));
const ALL_SLOTS = slotsOf(() => true);

describe('astro tools lambert', () => {
  it('the fixture is whole', () => {
    const groups = ['audit', 'catalogue', 'other-centre', 'minimum-time'];
    const count = (g: string) => PROBLEMS.filter((p) => p.group === g).length;
    expect(groups.map(count)).toEqual([120, 68, 6, 115]);
    expect(PROBLEMS).toHaveLength(309);
    expect([...new Set(PROBLEMS.map((p) => p.mu))].sort((a, b) => a - b)).toEqual([MU_EARTH_B, MU_EARTH_APP, MU_SUN]);
    expect(ALL_SLOTS).toHaveLength(868);
    const statuses = ['ok', 'below-minimum-time', 'no-unique-plane'];
    const by = (g: string | null, st: string) =>
      ALL_SLOTS.filter(({ p, s }) => (g === null || p.group === g) && s.status === st).length;
    expect(statuses.map((st) => by(null, st))).toEqual([550, 292, 26]);
    expect(statuses.map((st) => by('audit', st))).toEqual([108, 0, 12]);
    expect(statuses.map((st) => by('catalogue', st))).toEqual([308, 154, 14]);
    expect(statuses.map((st) => by('other-centre', st))).toEqual([18, 24, 0]);
    expect(statuses.map((st) => by('minimum-time', st))).toEqual([116, 114, 0]);
    for (const { p, s } of ALL_SLOTS) {
      if (s.status === 'ok') {
        expect(s.v1, label(p, s)).toHaveLength(3);
        expect(s.v2, label(p, s)).toHaveLength(3);
        for (const k of ['sens', 'cond1', 'cond2', 'minRadius'] as const) expect(Number.isFinite(s[k]), `${label(p, s)} ${k}`).toBe(true);
      }
      if (s.revolutions >= 1 && s.status !== 'no-unique-plane') {
        expect(Number.isFinite(s.minimumTime), `${label(p, s)} minimumTime`).toBe(true);
      }
    }
  });

  it('every answer arrives', () => {
    let n = 0;
    for (const { p, s } of ALL_SLOTS) {
      if (s.status !== 'ok') continue;
      const a = answerOf(p, s);
      if (slotOutside(p, s)) expect(a.status, label(p, s)).toBe('ok');
      if (a.status !== 'ok') continue;
      expectArrives(p, s, a);
      n++;
    }
    expect(n).toBeGreaterThanOrEqual(474); // every 'ok' slot outside the band, and those inside it that the module answers
  });

  it('velocities equal the many-digit answer', () => {
    let n = 0;
    for (const { p, s } of ALL_SLOTS) {
      if (s.status !== 'ok' || !slotOutside(p, s)) continue;
      const a = answerOf(p, s);
      expect(a.status, label(p, s)).toBe('ok');
      expectVelocities(p, s, a);
      n++;
    }
    expect(n).toBe(474);
  });

  it('the least time of a revolution count', () => {
    let n = 0;
    for (const { p, s } of ALL_SLOTS) {
      if (s.revolutions < 1 || s.status === 'no-unique-plane') continue;
      expectMinimumTime(p, s, answerOf(p, s));
      n++;
    }
    expect(n).toBe(662);
  });

  it('status and count, away from an edge', () => {
    let ns = 0, np = 0;
    for (const { p, s } of ALL_SLOTS) {
      if (!slotOutside(p, s)) continue;
      expect(answerOf(p, s).status, label(p, s)).toBe(s.status);
      ns++;
    }
    for (const p of PROBLEMS) {
      if (!problemOutside(p)) continue;
      const n = lambertMaxRevolutions(vec(p.r1), vec(p.r2), p.dt, p.mu, p.way);
      if (p.maxRevolutions === null) expect(n, `${p.id}: lambertMaxRevolutions`).toBeNaN();
      else expect(n, `${p.id}: lambertMaxRevolutions`).toBe(p.maxRevolutions);
      np++;
    }
    expect([ns, np]).toEqual([718, 234]);
  });

  it('status and count, at an edge', () => {
    // (1) 'below-minimum-time' exactly when dt < the minimumTime returned, for every count of one or more
    for (const { p, s } of ALL_SLOTS) {
      if (s.revolutions < 1 || s.status === 'no-unique-plane') continue;
      const a = answerOf(p, s);
      expect(['ok', 'below-minimum-time'], label(p, s)).toContain(a.status);
      expect(a.status === 'below-minimum-time', `${label(p, s)}: below exactly when dt < ${a.minimumTime}`)
        .toBe(p.dt < a.minimumTime);
    }
    // (2) lambertMaxRevolutions >= N exactly when the status for N is 'ok' on some branch
    let nRule2 = 0;
    for (const p of PROBLEMS) {
      if (p.maxRevolutions === null) continue;
      const counts = new Set<number>();
      if (!problemOutside(p)) { counts.add(p.maxRevolutions); counts.add(p.maxRevolutions + 1); }
      for (const s of p.slots) if (!slotOutside(p, s)) counts.add(s.revolutions);
      counts.delete(0);
      if (counts.size === 0) continue;
      const nmax = lambertMaxRevolutions(vec(p.r1), vec(p.r2), p.dt, p.mu, p.way);
      for (const N of counts) {
        const some = ask(p, N, 'left').status === 'ok' || ask(p, N, 'right').status === 'ok';
        expect(nmax >= N, `${p.id}: lambertMaxRevolutions ${nmax} >= ${N} exactly when N answers`).toBe(some);
        nRule2++;
      }
    }
    expect(nRule2).toBe(135);
    // (3) an 'ok' inside the band arrives: within 64 sd where the fixture has an answer, within 1e-4 m where it has none
    let inside = 0;
    for (const { p, s } of ALL_SLOTS) {
      if (slotOutside(p, s)) continue;
      inside++;
      const a = answerOf(p, s);
      if (a.status !== 'ok') continue;
      if (s.status === 'ok') expectArrives(p, s, a);
      else expect(dist(fly(p, a.v1).r, vec(p.r2)), `${label(p, s)}: arrival, no stored scale`).toBeLessThanOrEqual(1e-4);
    }
    expect(inside).toBe(150);
  });

  it('left has the smaller x', () => {
    let n = 0;
    for (const p of PROBLEMS) {
      if (angleDeg(p) < 0.01) continue;
      for (const N of [1, 2, 3]) {
        const L = p.slots.find((s) => s.revolutions === N && s.branch === 'left');
        const R = p.slots.find((s) => s.revolutions === N && s.branch === 'right');
        if (!L || !R || L.status !== 'ok' || R.status !== 'ok') continue;
        if (!(p.dt >= (1 + 1e-6) * (L.minimumTime as number))) continue;
        const a = ask(p, N, 'left'), b = ask(p, N, 'right');
        expect([a.status, b.status], `${p.id} N = ${N}`).toEqual(['ok', 'ok']);
        const xl = izzoX(p, a.v1), xr = izzoX(p, b.v1);
        expect(xl, `${p.id} N = ${N}: x left ${xl}, x right ${xr}`).toBeLessThan(xr);
        n++;
      }
    }
    expect(n).toBe(116);
  });

  it('the least radius on the arc', () => {
    let nRel = 0, nMin = 0, nUnder = 0;
    for (const { p, s } of ALL_SLOTS) {
      if (s.status !== 'ok') continue;
      const r1 = vec(p.r1), r2 = vec(p.r2);
      const least = Math.min(norm(r1), norm(r2));
      const threshold = 0.001 * least;
      const got = arcMinimumRadius(r1, vec(s.v1 as number[]), r2, vec(s.v2 as number[]), p.mu, s.revolutions);
      const want = s.minRadius as number;
      if (want >= threshold) {
        expect(Math.abs(got / want - 1), `${label(p, s)}: ${got} against ${want}`).toBeLessThanOrEqual(1e-12);
        nRel++;
      }
      if (!s.passesPeriapsis) {
        expect(got, `${label(p, s)}: does not pass periapsis`).toBe(least);
        nMin++;
      } else if (want < threshold) {
        expect(got, `${label(p, s)}: through the centre's neighbourhood`).toBeLessThan(threshold);
        nUnder++;
      }
    }
    expect(nRel + nUnder).toBe(550);
    expect(nMin).toBeGreaterThan(0);
    expect(nUnder).toBeGreaterThan(0);
  });

  it("the audit's 120 rows", () => {
    const rows = PROBLEMS.filter((p) => p.group === 'audit');
    expect(rows).toHaveLength(120);
    let noPlane = 0, ok = 0, above = 0, below = 0, closest = Infinity, above180 = 0, below180 = 0;
    for (const p of rows) {
      const a = ask(p, 0, null);
      if (p.degrees === 0) {
        expect(a.status, p.id).toBe('no-unique-plane');
        noPlane++;
        continue;
      }
      expect(a.status, p.id).toBe('ok');
      ok++;
      const least = arcMinimumRadius(vec(p.r1), a.v1, vec(p.r2), a.v2, p.mu, 0);
      const fixtureAbove = (p.slots[0].minRadius as number) >= R_SURFACE;
      expect(least >= R_SURFACE, `${p.id}: least radius ${least} on the same side of the surface as the fixture's`)
        .toBe(fixtureAbove);
      if (least >= R_SURFACE) { above++; closest = Math.min(closest, least); } else below++;
      if (p.degrees === 180) { if (least >= R_SURFACE) above180++; else below180++; }
    }
    expect([noPlane, ok, above, below]).toEqual([12, 108, 64, 44]);
    expect(Math.round(closest)).toBe(6707681);
    expect([above180, below180]).toEqual([8, 4]);
  });

  it("the audit's acceptance, where an arc can be flown", () => {
    let n = 0;
    for (const p of PROBLEMS) {
      if (p.group !== 'audit' || p.slots[0].status !== 'ok' || (p.slots[0].minRadius as number) < R_SURFACE) continue;
      const a = ask(p, 0, null);
      expect(a.status, p.id).toBe('ok');
      const st = fly(p, a.v1);
      expect(dist(st.r, vec(p.r2)), `${p.id}: within 1 m of r2`).toBeLessThanOrEqual(1);
      expect(dist(st.v, a.v2), `${p.id}: within 1 mm/s of v2`).toBeLessThanOrEqual(1e-3);
      n++;
    }
    expect(n).toBe(64);
  });

  it('another centre', () => {
    const helio = PROBLEMS.filter((p) => p.group === 'other-centre');
    expect(helio).toHaveLength(6);
    let n = 0;
    for (const p of helio) {
      expect(p.mu).toBe(MU_SUN);
      expect(lambertMaxRevolutions(vec(p.r1), vec(p.r2), p.dt, p.mu, p.way), p.id).toBe(p.maxRevolutions);
      for (const s of p.slots) {
        const a = answerOf(p, s);
        expect(a.status, label(p, s)).toBe(s.status);
        if (s.revolutions >= 1) expectMinimumTime(p, s, a);
        if (s.status !== 'ok') continue;
        expectArrives(p, s, a);
        expectVelocities(p, s, a);
        n++;
      }
    }
    expect(n).toBe(18);
  });

  it('wayFor', () => {
    const r1: V3 = { x: 7e6, y: 1e5, z: 2e6 };
    const plus: V3 = { x: -1e6, y: 8e6, z: -3e6 };   // (r1 x r2).z > 0
    const minus: V3 = { x: 1e6, y: -8e6, z: 3e6 };   // (r1 x r2).z < 0
    const flat: V3 = { x: 0, y: 0, z: 9e6 };         // (r1 x r2).z = 0, the cross product is not zero
    expect(cross(r1, plus).z).toBeGreaterThan(0);
    expect(cross(r1, minus).z).toBeLessThan(0);
    expect(cross(r1, flat).z).toBe(0);
    expect(wayFor(r1, plus, true), 'z > 0, prograde').toBe('short');
    expect(wayFor(r1, plus, false), 'z > 0, retrograde').toBe('long');
    expect(wayFor(r1, minus, true), 'z < 0, prograde').toBe('long');
    expect(wayFor(r1, minus, false), 'z < 0, retrograde').toBe('short');
    expect(wayFor(r1, flat, true), 'z = 0, prograde').toBe('short');
    expect(wayFor(r1, flat, false), 'z = 0, retrograde').toBe('short');
    expect(wayFor(r1, { ...plus, x: NaN }, false), 'non-finite').toBe('short');
    expect(wayFor({ ...r1, z: Infinity }, minus, true), 'non-finite').toBe('short');
  });

  it('defaults and empty answers', () => {
    const ten = ['B000', 'B002', 'B016', 'B020', 'B028', 'B036', 'B042', 'B046', 'B058', 'B062'];
    let nBelow = 0;
    for (const id of ten) {
      const p = PROBLEMS.find((q) => q.id === id) as Problem;
      expect(p.group, id).toBe('catalogue');
      const r1 = vec(p.r1), r2 = vec(p.r2);
      const same = (a: LambertAnswer, b: LambertAnswer, what: string) => {
        expect(a.status, `${id} ${what}`).toBe(b.status);
        const x = numbers(a), y = numbers(b);
        for (let k = 0; k < x.length; k++) expect(Object.is(x[k], y[k]), `${id} ${what}: number ${k}, ${x[k]} and ${y[k]}`).toBe(true);
      };
      const zero = lambert(r1, r2, p.dt, p.mu, p.way, 0);
      same(lambert(r1, r2, p.dt, p.mu, p.way), zero, 'no revolutions given and 0');
      same(lambert(r1, r2, p.dt, p.mu, p.way, 0, 'left'), zero, "0 'left' and 0");
      same(lambert(r1, r2, p.dt, p.mu, p.way, 0, 'right'), zero, "0 'right' and 0");
      expect(zero.status, id).toBe('ok');
      expect(zero.minimumTime, `${id}: minimumTime at zero revolutions`).toBe(0);
      for (const N of [1, 2, 3]) {
        const left = lambert(r1, r2, p.dt, p.mu, p.way, N, 'left');
        same(lambert(r1, r2, p.dt, p.mu, p.way, N), left, `${N} without a branch and ${N} 'left'`);
        for (const a of [left, lambert(r1, r2, p.dt, p.mu, p.way, N, 'right')]) {
          if (a.status !== 'below-minimum-time') continue;
          expectEmpty(a, `${id} N = ${N}, below the minimum time`);
          expect(Number.isFinite(a.minimumTime), `${id} N = ${N}: minimumTime`).toBe(true);
          nBelow++;
        }
      }
    }
    expect(nBelow).toBeGreaterThan(0);
    // and over the whole fixture: an answer that is not 'ok' has NaN in v1 and v2; zero revolutions has minimumTime 0
    for (const { p, s } of ALL_SLOTS) {
      const a = answerOf(p, s);
      if (a.status !== 'ok') expectEmpty(a, `${label(p, s)} ${a.status}`);
      if (a.status === 'below-minimum-time') expect(Number.isFinite(a.minimumTime), label(p, s)).toBe(true);
      if (a.status === 'ok' && s.revolutions === 0) expect(a.minimumTime, label(p, s)).toBe(0);
    }
  });

  it('invalid and no plane', () => {
    const p = PROBLEMS.find((q) => q.id === 'B002') as Problem;
    const r1 = vec(p.r1), r2 = vec(p.r2), { dt, mu, way } = p;
    expect(lambert(r1, r2, dt, mu, way, 1, 'left').status).toBe('ok');
    const Z: V3 = { x: 0, y: 0, z: 0 };
    const bad = (u: unknown) => u as never;
    const cases: [string, () => LambertAnswer, (() => number) | null][] = [
      ['mu = 0', () => lambert(r1, r2, dt, 0, way, 1, 'left'), () => lambertMaxRevolutions(r1, r2, dt, 0, way)],
      ['mu < 0', () => lambert(r1, r2, dt, -mu, way, 1, 'left'), () => lambertMaxRevolutions(r1, r2, dt, -mu, way)],
      ['dt = 0', () => lambert(r1, r2, 0, mu, way, 1, 'left'), () => lambertMaxRevolutions(r1, r2, 0, mu, way)],
      ['dt < 0', () => lambert(r1, r2, -dt, mu, way, 1, 'left'), () => lambertMaxRevolutions(r1, r2, -dt, mu, way)],
      ['dt < 0 at zero revolutions', () => lambert(r1, r2, -dt, mu, way, 0), null],
      ['r1 = 0', () => lambert(Z, r2, dt, mu, way, 1, 'left'), () => lambertMaxRevolutions(Z, r2, dt, mu, way)],
      ['r1 = 0 at zero revolutions, not no-unique-plane', () => lambert(Z, r2, dt, mu, way), null],
      ['r2 = 0', () => lambert(r1, Z, dt, mu, way, 1, 'left'), () => lambertMaxRevolutions(r1, Z, dt, mu, way)],
      ['r1 = 0 and r2 = 0', () => lambert(Z, Z, dt, mu, way), () => lambertMaxRevolutions(Z, Z, dt, mu, way)],
      ['revolutions = -1', () => lambert(r1, r2, dt, mu, way, -1, 'left'), null],
      ['revolutions = 1.5', () => lambert(r1, r2, dt, mu, way, 1.5, 'left'), null],
      ['revolutions = 0.5 without a branch', () => lambert(r1, r2, dt, mu, way, 0.5), null],
      ['way not short or long', () => lambert(r1, r2, dt, mu, bad('prograde'), 1, 'left'),
        () => lambertMaxRevolutions(r1, r2, dt, mu, bad('prograde'))],
      ['way not short or long, zero revolutions', () => lambert(r1, r2, dt, mu, bad(undefined)), null],
      ['branch not left or right, one revolution', () => lambert(r1, r2, dt, mu, way, 1, bad('middle')), null],
      ['branch not left or right, zero revolutions', () => lambert(r1, r2, dt, mu, way, 0, bad('middle')), null],
      ['a non-finite number', () => lambert(r1, r2, NaN, mu, way, 1, 'left'), () => lambertMaxRevolutions(r1, r2, NaN, mu, way)],
    ];
    for (const [name, call, count] of cases) {
      expectInvalid(call(), name);
      if (count) expect(count(), `${name}: lambertMaxRevolutions`).toBeNaN();
    }
    // no plane: the cross product is exactly zero in doubles (each scaling below is by a power of 2, so exact)
    const a: V3 = { x: 6778137.25, y: -1234567.5, z: 3456789.125 };
    const pairs: [string, V3][] = [['equal', { ...a }], ['parallel', scale(4, a)], ['exactly opposite', scale(-1, a)],
      ['exactly opposite, other length', scale(-0.5, a)]];
    for (const [name, b] of pairs) {
      expect(cross(a, b), name).toEqual({ x: 0, y: 0, z: 0 });
      for (const w of ['short', 'long'] as const) {
        for (const [N, br] of [[0, undefined], [1, 'left'], [2, 'right']] as const) {
          const got = lambert(a, b, 20000, MU_EARTH_B, w, N, br);
          const what = `${name}, ${w}, N = ${N}`;
          expect(got.status, what).toBe('no-unique-plane');
          expectEmpty(got, what);
          expect(got.minimumTime, `${what}: minimumTime`).toBeNaN();
        }
        expect(lambertMaxRevolutions(a, b, 20000, MU_EARTH_B, w), `${name}, ${w}: lambertMaxRevolutions`).toBeNaN();
      }
    }
    // 'invalid' is decided before 'no-unique-plane': an invalid branch, dt = 0 or mu = 0 on a pair without a plane
    for (const [name, b] of pairs) {
      for (const w of ['short', 'long'] as const) {
        const forms: [string, () => LambertAnswer, (() => number) | null][] = [
          ['branch not left or right, one revolution', () => lambert(a, b, 20000, MU_EARTH_B, w, 1, bad('middle')), null],
          ['dt = 0', () => lambert(a, b, 0, MU_EARTH_B, w, 1, 'left'), () => lambertMaxRevolutions(a, b, 0, MU_EARTH_B, w)],
          ['mu = 0', () => lambert(a, b, 20000, 0, w, 1, 'left'), () => lambertMaxRevolutions(a, b, 20000, 0, w)],
        ];
        for (const [form, call, count] of forms) {
          const what = `${name}, ${w}, ${form}: invalid, not no-unique-plane`;
          expectInvalid(call(), what);
          if (count) expect(count(), `${what}: lambertMaxRevolutions`).toBeNaN();
        }
      }
    }
    // a problem whose own quantities overflow a double is 'invalid'
    {
      const o1: V3 = { x: 1e160, y: 0, z: 0 }, o2: V3 = { x: 0, y: 1e160, z: 0 };
      expectInvalid(lambert(o1, o2, 1e240, 1e14, 'short'), 'overflow: |r|^2 and the cross product are not finite');
      expect(lambertMaxRevolutions(o1, o2, 1e240, 1e14, 'short'), 'overflow: lambertMaxRevolutions').toBeNaN();
    }
    // arcMinimumRadius
    const s = p.slots.find((q) => q.revolutions === 1 && q.branch === 'left') as Slot;
    const v1 = vec(s.v1 as number[]), v2 = vec(s.v2 as number[]);
    expect(Number.isFinite(arcMinimumRadius(r1, v1, r2, v2, mu, 1))).toBe(true);
    expect(arcMinimumRadius(r1, v1, r2, v2, 0, 1), 'arcMinimumRadius, mu = 0').toBeNaN();
    expect(arcMinimumRadius(r1, v1, r2, v2, -mu, 1), 'arcMinimumRadius, mu < 0').toBeNaN();
    expect(arcMinimumRadius(Z, v1, r2, v2, mu, 1), 'arcMinimumRadius, r1 = 0').toBeNaN();
    expect(arcMinimumRadius(r1, v1, Z, v2, mu, 1), 'arcMinimumRadius, r2 = 0').toBeNaN();
    expect(arcMinimumRadius(r1, v1, Z, v2, mu, 0), 'arcMinimumRadius, r2 = 0, zero revolutions').toBeNaN();
    expect(arcMinimumRadius(r1, v1, r2, v2, mu, -1), 'arcMinimumRadius, revolutions = -1').toBeNaN();
    expect(arcMinimumRadius(r1, v1, r2, v2, mu, 1.5), 'arcMinimumRadius, revolutions = 1.5').toBeNaN();
  });

  it('a pair a hair from opposite is solved', () => {
    const r1: V3 = { x: 6778137, y: 0, z: 0 }, r2: V3 = { x: -7078137, y: 1e-12, z: 0 };
    const mu = 3.986004418e14, dt = 3000;
    expect(cross(r1, r2).z).not.toBe(0);
    for (const w of ['short', 'long'] as const) {
      const a = lambert(r1, r2, dt, mu, w);
      expect(a.status, w).toBe('ok');
      const st = keplerUniversal({ r: r1, v: a.v1 }, dt, mu);
      expect(dist(st.r, r2), `${w}: within 1 m of r2`).toBeLessThanOrEqual(1);
      expect(dist(st.v, a.v2), `${w}: within 1 mm/s of v2`).toBeLessThanOrEqual(1e-3);
    }
  });

  it('the count of revolutions for a very long time', () => {
    const geometries: [V3, V3, number, number][] = [
      [{ x: 1, y: 0, z: 0 }, { x: 0, y: 1, z: 0 }, 1, 1e17],
      [{ x: 7e6, y: 0, z: 0 }, { x: 0, y: 7e6, z: 0 }, MU_EARTH_B, 1e22],
    ];
    for (const [r1, r2, mu, dt] of geometries) {
      const what = `|r1| = ${norm(r1)}, mu = ${mu}, dt = ${dt}`;
      const N = lambertMaxRevolutions(r1, r2, dt, mu, 'short');
      expect(Number.isInteger(N), `${what}: N = ${N}`).toBe(true);
      expect(N, what).toBeGreaterThanOrEqual(0);
      const left = lambert(r1, r2, dt, mu, 'short', N, 'left'), right = lambert(r1, r2, dt, mu, 'short', N, 'right');
      expect(left.status === 'ok' || right.status === 'ok', `${what}: N = ${N} answers on some branch`).toBe(true);
      const s = (norm(r1) + norm(r2) + dist(r2, r1)) / 2;
      const T = dt * Math.sqrt((2 * mu) / s ** 3);
      expect(Math.abs(N / (T / Math.PI) - 1), `${what}: N = ${N}, T / pi = ${T / Math.PI}`).toBeLessThanOrEqual(1e-9);
    }
    const huge = lambertMaxRevolutions({ x: 1, y: 0, z: 0 }, { x: 0, y: 1, z: 0 }, 1e300, 1, 'short');
    expect(Number.isInteger(huge), `dt = 1e300: N = ${huge}`).toBe(true);
  });

  it("a non-finite input gives the status 'invalid' and NaN in every number", () => {
    const p = PROBLEMS.find((q) => q.id === 'B002') as Problem;
    const s1 = p.slots.find((q) => q.revolutions === 1 && q.branch === 'left') as Slot;
    const s0 = p.slots.find((q) => q.revolutions === 0) as Slot;
    const comps = ['x', 'y', 'z'] as const;
    const poke = (v: V3, c: (typeof comps)[number], x: number): V3 => ({ ...v, [c]: x });
    const r1 = vec(p.r1), r2 = vec(p.r2);
    // the walk starts from calls that answer
    expect(lambert(r1, r2, p.dt, p.mu, p.way, 1, 'left').status).toBe('ok');
    expect(lambertMaxRevolutions(r1, r2, p.dt, p.mu, p.way)).toBe(p.maxRevolutions);
    let n = 0;
    for (const x of NON_FINITE) {
      // lambert: r1, r2 (each component), dt, mu, revolutions
      const lam: [string, () => LambertAnswer][] = [];
      for (const c of comps) {
        lam.push([`r1.${c}`, () => lambert(poke(r1, c, x), r2, p.dt, p.mu, p.way, 1, 'left')]);
        lam.push([`r2.${c}`, () => lambert(r1, poke(r2, c, x), p.dt, p.mu, p.way, 1, 'left')]);
        lam.push([`r1.${c}, zero revolutions`, () => lambert(poke(r1, c, x), r2, p.dt, p.mu, p.way)]);
        lam.push([`r2.${c}, zero revolutions`, () => lambert(r1, poke(r2, c, x), p.dt, p.mu, p.way)]);
      }
      lam.push(['dt', () => lambert(r1, r2, x, p.mu, p.way, 1, 'left')]);
      lam.push(['mu', () => lambert(r1, r2, p.dt, x, p.way, 1, 'left')]);
      lam.push(['dt, zero revolutions', () => lambert(r1, r2, x, p.mu, p.way)]);
      lam.push(['mu, zero revolutions', () => lambert(r1, r2, p.dt, x, p.way)]);
      lam.push(['revolutions', () => lambert(r1, r2, p.dt, p.mu, p.way, x, 'left')]);
      lam.push(['revolutions without a branch', () => lambert(r1, r2, p.dt, p.mu, p.way, x)]);
      for (const [name, call] of lam) { expectInvalid(call(), `lambert, ${name} = ${x}`); n++; }
      // lambertMaxRevolutions: r1, r2, dt, mu
      const cnt: [string, () => number][] = [];
      for (const c of comps) {
        cnt.push([`r1.${c}`, () => lambertMaxRevolutions(poke(r1, c, x), r2, p.dt, p.mu, p.way)]);
        cnt.push([`r2.${c}`, () => lambertMaxRevolutions(r1, poke(r2, c, x), p.dt, p.mu, p.way)]);
      }
      cnt.push(['dt', () => lambertMaxRevolutions(r1, r2, x, p.mu, p.way)]);
      cnt.push(['mu', () => lambertMaxRevolutions(r1, r2, p.dt, x, p.way)]);
      for (const [name, call] of cnt) { expect(call(), `lambertMaxRevolutions, ${name} = ${x}`).toBeNaN(); n++; }
      // arcMinimumRadius: r1, v1, r2, v2 (each component), mu, revolutions; from an arc of one and of zero revolutions
      for (const [s, N] of [[s1, 1], [s0, 0]] as const) {
        const v1 = vec(s.v1 as number[]), v2 = vec(s.v2 as number[]);
        expect(Number.isFinite(arcMinimumRadius(r1, v1, r2, v2, p.mu, N))).toBe(true);
        const arc: [string, () => number][] = [];
        for (const c of comps) {
          arc.push([`r1.${c}`, () => arcMinimumRadius(poke(r1, c, x), v1, r2, v2, p.mu, N)]);
          arc.push([`v1.${c}`, () => arcMinimumRadius(r1, poke(v1, c, x), r2, v2, p.mu, N)]);
          arc.push([`r2.${c}`, () => arcMinimumRadius(r1, v1, poke(r2, c, x), v2, p.mu, N)]);
          arc.push([`v2.${c}`, () => arcMinimumRadius(r1, v1, r2, poke(v2, c, x), p.mu, N)]);
        }
        arc.push(['mu', () => arcMinimumRadius(r1, v1, r2, v2, x, N)]);
        arc.push(['revolutions', () => arcMinimumRadius(r1, v1, r2, v2, p.mu, x)]);
        for (const [name, call] of arc) { expect(call(), `arcMinimumRadius (N = ${N}), ${name} = ${x}`).toBeNaN(); n++; }
      }
      // wayFor: r1, r2 (each component); from calls that give 'long'
      const longWhen = !(cross(r1, r2).z > 0);
      expect(wayFor(r1, r2, longWhen)).toBe('long');
      for (const prograde of [true, false]) {
        for (const c of comps) {
          expect(wayFor(poke(r1, c, x), r2, prograde), `wayFor, r1.${c} = ${x}, prograde ${prograde}`).toBe('short');
          expect(wayFor(r1, poke(r2, c, x), prograde), `wayFor, r2.${c} = ${x}, prograde ${prograde}`).toBe('short');
          n += 2;
        }
      }
    }
    expect(n).toBe(3 * (18 + 8 + 2 * 14 + 12));
  });
});
