/**
 * The target plane PEG and IGM steer to is held from where it is ill-defined.
 *
 * `Simulation` hands the law, at every update, the plane of the ascent inclination
 * through the vehicle's present position. Through a position there are two such
 * planes, and the angle between them, `A(r, i) = 2 acos(min(1, |cos i| / cos lat))`,
 * goes to zero where the latitude reaches the inclination: there the plane
 * flips and its heading depends on the square root of a small difference, so
 * the out-of-plane command swings. The rule under test: the law takes the plane
 * of the first guidance cycle, with the law engaged, at which the two planes are
 * closer than 4 degrees, and holds it while the law stays engaged (also after the
 * planes part again); a solution that is not ok releases it. A flight that
 * never has such a cycle is steered as it always was.
 *
 * A1 to A3 pin the angle; L1 to L9 build `ExplicitGuidance` directly in a vacuum
 * ascent (the style of tests/explicit-guidance.test.ts); F1 to F5 fly whole
 * point-mass ascents. The new exports and the property `plane` are read through
 * casts, so that this file compiles whether or not they exist yet.
 */
import { describe, expect, it } from 'vitest';
import { flightMath as Math } from '../src/astro/base/flight-math';
import { Simulation } from '../src/physics/simulation';
import { MU_EARTH, R_EARTH, DEG, RAD } from '../src/physics/constants';
import { gravityJ2 } from './fixtures/astro/wl/legacy/gravity';
import { elementsFromState, julianDate } from '../src/physics/orbital';
import { planeNormalThrough } from '../src/physics/guidance';
import { add, cross, dot, norm, normalize, scale, v3, type Vec3 } from '../src/physics/vec3';
import { ExplicitGuidance, insertionTarget, type BurnSegment, type ExplicitLaw } from '../src/physics/explicit-guidance';
import { LAUNCH_TIME, allCases, caseKey, fleetCases, type FleetCase } from './fleet-harness';
import { DEFAULT_FAILURE, DEFAULT_GUIDANCE, guidanceForVehicle } from '../src/physics/defaults';
import { launchWindows } from '../src/physics/mission';
import { orbitById } from '../src/data/orbits';
import { siteById } from '../src/data/sites';
import { vehicleById } from '../src/data/vehicles';
import { flightEarth } from '../src/physics/flight-earth';
import { FLIGHT_DATA } from '../src/physics/flight-data';
import * as explicit from '../src/physics/explicit-guidance';
import { fleetCaseConfig, referenceCase } from './heavy/flex-matrix';

const EARTH = flightEarth(julianDate(LAUNCH_TIME), FLIGHT_DATA);
const LAWS: readonly ExplicitLaw[] = ['peg', 'igm'];

/** The held plane, read through a cast: the property is the interface of the change and may not exist yet. */
const planeOf = (g: ExplicitGuidance): Vec3 | undefined => (g as unknown as { plane?: Vec3 }).plane;
const yawOf = (g: ExplicitGuidance): number => g.record!.yawDeg!;
/** The angle between the two planes of inclination `inc` through `r`, from the formula (not from the export), rad. */
function apartOf(r: Vec3, inc: number): number {
  const cosLat = Math.sqrt(r.x * r.x + r.y * r.y) / norm(r);
  return 2 * Math.acos(Math.min(1, Math.abs(Math.cos(inc)) / cosLat));
}
const ANGLE = 4 * DEG;
const exported = <T,>(name: string): T => {
  const value = (explicit as unknown as Record<string, unknown>)[name];
  expect(value, `${name} is exported`).toBeDefined();
  return value as T;
};
const asinDeg = (x: number): number => Math.asin(Math.max(-1, Math.min(1, x))) * 180 / Math.PI;

/** A small seeded generator (mulberry32): the cases never use Math.random. */
function seeded(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** `n` turned about the unit axis by `angle` (Rodrigues). */
function rotate(n: Vec3, axis: Vec3, angle: number): Vec3 {
  const c = Math.cos(angle), s = Math.sin(angle);
  return add(add(scale(n, c), scale(cross(axis, n), s)), scale(axis, dot(axis, n) * (1 - c)));
}
/** The angle between two normals, deg. */
const angleDeg = (a: Vec3, b: Vec3): number => asinDeg(norm(cross(a, b)));

// ------------------------------------------------------------------ the law alone
interface Sample {
  k: number; t: number; r: Vec3; v: Vec3;
  /** the plane of the first update: the ascent inclination through the starting position */
  iy0: Vec3;
  /** the angle between the two planes of the ascent inclination through `r`, rad (the formula's) */
  apart: number;
  profile: () => BurnSegment[];
  /** a profile far too short to reach the target */
  shortProfile: () => BurnSegment[];
  make: () => ExplicitGuidance;
}
interface Ascent { guidance: ExplicitGuidance; steps: number; t: number }

const START = { altitude: 120e3, speed: 2500, climb: 800, a0: 8, ve: 3400, dry: 0.15 };
const TARGET = { pe: 200e3, ap: 200e3 };
const INC = 0.5;
const DT = 0.02;

/** Where a trajectory starts: position and velocity. */
type Start = () => { r: Vec3; v: Vec3 };
/**
 * The helper `fly`'s own start: on the equator, climbing, heading 26 degrees north of east. The planes through its
 * positions stay far apart (the cases that depend on it assert at least 8 degrees at every update).
 */
const EQUATOR: Start = () => ({
  r: v3(R_EARTH + START.altitude, 0, 0),
  v: add(v3(0, START.speed * Math.cos(0.45), START.speed * Math.sin(0.45)), v3(START.climb, 0, 0)),
});
/**
 * A start at a latitude `below` under the inclination, flying in the plane of the inclination there (towards the
 * latitude of the inclination, which it reaches within a few hundred kilometres). The two planes through it are
 * `apartOf` apart: 0.03 degrees below the inclination, about 3.3 degrees (inside the 4 degrees); 0.5 degrees, about 11.
 */
const startBelow = (below: number): Start => () => {
  const lat = INC - below, rr = R_EARTH + START.altitude;
  const rHat = v3(Math.cos(lat), 0, Math.sin(lat)), east = v3(0, 1, 0), north = v3(-Math.sin(lat), 0, Math.cos(lat));
  const alpha = Math.acos(Math.min(1, Math.cos(INC) / Math.cos(lat)));
  return { r: scale(rHat, rr), v: add(scale(rHat, START.climb), scale(add(scale(east, Math.cos(alpha)), scale(north, Math.sin(alpha))), START.speed)) };
};
const INSIDE = startBelow(0.03 * DEG);

/**
 * A single stage on a climbing trajectory (the helper `fly` of tests/explicit-guidance.test.ts), steered by what
 * `update` returns (the standard hold of the last direction when it returns nothing), until the target's energy is
 * reached or `until` says stop. `update` is called at every step, as `Simulation` calls the law.
 */
function ascent(law: ExplicitLaw, update: (s: Sample, g: ExplicitGuidance) => Vec3 | undefined, until: (s: Sample) => boolean = () => false, from: Start = EQUATOR): Ascent {
  let { r, v } = from();
  let m = 1, t = 0;
  const { a0, ve } = START, mdot = a0 / ve;
  const goal = insertionTarget(TARGET.pe, TARGET.ap, INC);
  const make = () => new ExplicitGuidance({ law, cycleS: 1, earth: EARTH }, goal, { periapsis: TARGET.pe, apoapsis: TARGET.ap });
  const guidance = make();
  const energy = goal.speed ** 2 / 2 - MU_EARTH / goal.radius;
  const iy0 = planeNormalThrough(normalize(r), INC, normalize(cross(r, v)));
  let last: Vec3 | undefined, k = 0;
  while (t < 2000) {
    const mass = m;
    const profile = (): BurnSegment[] => [{ kind: 'thrust', a0: a0 / mass, ve, tb: (mass - START.dry) / mdot }];
    const shortProfile = (): BurnSegment[] => [{ kind: 'thrust', a0: a0 / mass, ve, tb: 5 }];
    const sample: Sample = { k, t, r, v, iy0, apart: apartOf(r, INC), profile, shortProfile, make };
    const returned = update(sample, guidance);
    if (returned) last = returned;
    const dir = returned ?? last ?? normalize(v);
    if (norm(v) ** 2 / 2 - MU_EARTH / norm(r) >= energy || until(sample)) break;
    const acc = (rr: Vec3) => add(gravityJ2(rr), scale(dir, a0 / m));
    const a1 = acc(r), r2 = add(r, scale(v, DT / 2)), v2 = add(v, scale(a1, DT / 2));
    const a2 = acc(r2), r3 = add(r, scale(v2, DT / 2)), v3_ = add(v, scale(a2, DT / 2));
    const a3 = acc(r3), r4 = add(r, scale(v3_, DT)), v4 = add(v, scale(a3, DT)), a4 = acc(r4);
    r = add(r, scale(add(add(v, scale(add(v2, v3_), 2)), v4), DT / 6));
    v = add(v, scale(add(add(a1, scale(add(a2, a3), 2)), a4), DT / 6));
    m -= mdot * DT; t += DT; k++;
  }
  return { guidance, steps: k, t };
}

const call = (g: ExplicitGuidance, s: Sample, iy: Vec3, profile: () => BurnSegment[] = s.profile, ready = true) =>
  g.update({ t: s.t, r: s.r, v: s.v, ready, profile, iy, standardDir: normalize(s.v) });

describe('the angle between the two planes', () => {
  const planesApart = () => exported<(r: Vec3, inclination: number) => number>('planesApart');
  const at = (latDeg: number, lonDeg = 0): Vec3 => {
    const lat = latDeg * DEG, lon = lonDeg * DEG;
    return v3(R_EARTH * Math.cos(lat) * Math.cos(lon), R_EARTH * Math.cos(lat) * Math.sin(lon), R_EARTH * Math.sin(lat));
  };

  it('A1: matches the formula\'s hand values', () => {
    const f = planesApart();
    expect(Math.abs(f(at(0), 30 * DEG) - 60 * DEG), 'on the equator, 30 deg').toBeLessThan(1e-12);
    const retro = 2 * Math.acos(Math.abs(Math.cos(97.8 * DEG)) / Math.cos(30 * DEG));
    expect(Math.abs(f(at(30), 97.8 * DEG) - retro), 'retrograde, north').toBeLessThan(1e-12);
    expect(Math.abs(f(at(-30), 97.8 * DEG) - retro), 'retrograde, south').toBeLessThan(1e-12);
    expect(Math.abs(f(at(30, 70), 90 * DEG) - Math.PI), 'inclination 90 deg').toBeLessThan(1e-12);
    // Where the latitude reaches the inclination the two planes are one. The ratio there is 1 to within rounding,
    // and the arc cosine turns a rounding of 1e-16 into 1e-8, so these are held to 1e-6.
    expect(f(at(30), 30 * DEG), 'latitude equal to the inclination').toBeLessThan(1e-6);
    expect(f(at(45), 30 * DEG), 'latitude above the inclination').toBe(0);
    expect(f(at(-45), 30 * DEG), 'southern latitude above the inclination').toBe(0);
    // On the polar axis the formula's ratio is infinite, so it gives 0 (no plane of 30 deg reaches the pole).
    expect(f(v3(0, 0, R_EARTH), 30 * DEG), 'polar axis').toBe(0);
  });

  it('A2: is the angle between the two planes themselves', () => {
    const f = planesApart();
    const rand = seeded(424242);
    let n = 0;
    while (n < 200) {
      const lat = (rand() * 160 - 80) * DEG, lon = rand() * 2 * Math.PI, inc = (1 + rand() * 178) * DEG;
      if (Math.abs(Math.cos(inc)) >= Math.cos(lat)) continue;
      const r = scale(v3(Math.cos(lat) * Math.cos(lon), Math.cos(lat) * Math.sin(lon), Math.sin(lat)), R_EARTH + 200e3 * rand());
      const rHat = normalize(r), east = normalize(cross(v3(0, 0, 1), rHat));
      const na = planeNormalThrough(rHat, inc, v3(0, 0, 1));
      const m = add(na, scale(east, -2 * dot(na, east)));
      const nb = planeNormalThrough(rHat, inc, m);
      expect(norm(add(na, scale(nb, -1))), `case ${n}: the other candidate differs`).toBeGreaterThan(1e-6);
      const between = Math.atan2(norm(cross(na, nb)), dot(na, nb));
      expect(Math.abs(f(r, inc) - between), `case ${n}: lat ${(lat / DEG).toFixed(2)}, inc ${(inc / DEG).toFixed(2)}`).toBeLessThan(1e-9);
      n++;
    }
  });

  it('A3: the angle of the rule is 4 degrees', () => {
    expect(exported<number>('PLANE_HOLD_ANGLE')).toBe(4 * Math.PI / 180);
  });
});

describe('explicit guidance holds its target plane from where it is ill-defined', () => {
  for (const law of LAWS) {
    const name = law.toUpperCase();

    it(`L1 ${name}: held inside the angle, a normal that changes from cycle to cycle changes nothing the law returns`, () => {
      // The start is 0.03 deg under the inclination: planesApart about 3.3 deg at the first update (asserted below 4 deg).
      const rand = seeded(20261216);
      // One plane per second (a guidance cycle), up to 1 deg either way; the other candidate plane at three of them.
      const angles = Array.from({ length: 800 }, () => (rand() * 2 - 1) * DEG);
      const OTHER = new Set([7, 23, 41]);
      let b: ExplicitGuidance | undefined;
      let compared = 0, takeover = -1, lastT = 0;
      const run = ascent(law, (s, a) => {
        b ??= s.make();
        if (s.k === 0) expect(s.apart, 'planesApart at the takeover').toBeLessThan(ANGLE);
        const c = Math.floor(s.t + 1e-6);
        const rHat = normalize(s.r);
        let ib = s.iy0;
        if (s.k > 0) {
          ib = rotate(s.iy0, rHat, angles[c]);
          if (OTHER.has(c)) ib = planeNormalThrough(rHat, INC, scale(normalize(cross(s.r, s.v)), -1));
        }
        const dirA = call(a, s, s.iy0), dirB = call(b, s, ib);
        if (s.k === 0) expect(a.record!.status, 'both take over at the first update').toBe('engaged');
        if (takeover < 0 && a.engaged) takeover = s.t;
        expect(dirB, `t = ${s.t.toFixed(2)} s`).toEqual(dirA);
        compared++; lastT = s.t;
        return dirA;
      }, undefined, INSIDE);
      expect(run.guidance.record!.status).toBe('terminal');
      expect(compared).toBeGreaterThan(0);
      expect(lastT - takeover, 'at least 60 guidance cycles of 1 s after the takeover').toBeGreaterThanOrEqual(60);
    }, 120000);

    it(`L2 ${name}: the property is undefined until the takeover inside the angle, then the takeover's normal through to terminal`, () => {
      const rand = seeded(7);
      const fresh = (s: Sample) => ({ ...s.iy0 });
      let seenTerminal = false, takenCopy: Vec3 | undefined;
      ascent(law, (s, g) => {
        if (s.k === 0) {
          expect(s.apart, 'planesApart at the takeover').toBeLessThan(ANGLE);
          expect(planeOf(g), 'a new instance holds nothing').toBeUndefined();
          call(g, s, s.iy0, s.profile, false);
          expect(g.record!.status).toBe('standby');
          expect(planeOf(g), 'an update that is not ready holds nothing').toBeUndefined();
          takenCopy = fresh(s);
          const dir = call(g, s, takenCopy);
          expect(g.engaged).toBe(true);
          expect(planeOf(g)).toEqual(s.iy0);
          // The property returns a copy: changing what it returned must not move what is held.
          const got = planeOf(g)!;
          got.x += 0.5; got.y -= 0.25; got.z += 0.125;
          expect(planeOf(g), 'the property is a copy').toEqual(s.iy0);
          // The caller's object is theirs: changing it afterwards must not move the held plane.
          takenCopy.x += 0.5; takenCopy.y -= 0.25; takenCopy.z += 0.125;
          return dir;
        }
        const other = rotate(s.iy0, normalize(s.r), (rand() * 2 - 1) * DEG);
        const dir = call(g, s, other);
        if (g.record!.status === 'terminal') seenTerminal = true;
        expect(planeOf(g), `t = ${s.t.toFixed(2)} s`).toEqual(s.iy0);
        return dir;
      }, undefined, INSIDE);
      expect(seenTerminal).toBe(true);
    }, 120000);

    it(`L3 ${name}: nothing is held when the takeover, inside the angle, fails`, () => {
      const goal = insertionTarget(200e3, 35_786e3, INC);
      const g = new ExplicitGuidance({ law, cycleS: 1, earth: EARTH }, goal, { periapsis: 200e3, apoapsis: 35_786e3 });
      // 0.03 deg under the inclination, flying east: planesApart about 3.3 deg.
      const lat = INC - 0.03 * DEG;
      const r = scale(v3(Math.cos(lat), 0, Math.sin(lat)), R_EARTH + 150e3), v = v3(0, 3500, 0);
      expect(apartOf(r, INC)).toBeLessThan(ANGLE);
      const iy = planeNormalThrough(normalize(r), INC, normalize(cross(r, v)));
      const dir = g.update({ t: 0, r, v, ready: true, profile: () => [{ kind: 'thrust', a0: 10, ve: 3000, tb: 200 }], iy, standardDir: normalize(v) });
      expect(g.record!.status).toBe('short');
      expect(dir).toBeUndefined();
      expect(planeOf(g)).toBeUndefined();
    });

    it(`L4 ${name}: kept while the solution is short, and the next takeover steers to it (all inside the angle)`, () => {
      const rand = seeded(99);
      let phase: 'engaged' | 'lost' | 'retaken' = 'engaged', iy2: Vec3 | undefined, first: Vec3 | undefined, after = 0, checked = 0, retakenAt = -1;
      ascent(law, (s, g) => {
        // from the start to 3 s past the second takeover (about 25 s) the planes stay under 4 deg apart
        expect(s.apart, `planesApart at t = ${s.t.toFixed(2)} s`).toBeLessThan(ANGLE);
        if (s.k === 0) return call(g, s, s.iy0);
        const rHat = normalize(s.r);
        if (phase === 'engaged') {
          if (s.t < 20) return call(g, s, s.iy0);
          // The profile is read only at a guidance cycle: the first update that reads this one is a cycle at which
          // the stages left cannot reach the target.
          const dir = call(g, s, s.iy0, s.shortProfile);
          if (g.record!.status !== 'short') return dir;
          expect(dir).toBeUndefined();
          first = planeOf(g);
          expect(first, 'kept').toEqual(s.iy0);
          phase = 'lost';
          return dir;
        }
        if (phase === 'lost') {
          // the law gives no direction, and still holds; at the next cycle the stages can reach the target again, given another normal
          iy2 ??= rotate(s.iy0, rHat, (rand() < 0.5 ? -1 : 1) * 1.5 * DEG);
          const dir = call(g, s, iy2);
          expect(angleDeg(iy2, s.iy0)).toBeGreaterThan(0.5);
          expect(planeOf(g), 'the normal of before').toEqual(first);
          if (g.record!.status === 'short') return dir;
          expect(g.record!.status).toBe('engaged');
          phase = 'retaken'; retakenAt = s.t;
          return dir;
        }
        // after the new takeover: another normal at every update; the plane and the readout stay on the first
        const third = rotate(iy2!, rHat, (rand() < 0.5 ? -1 : 1) * 1.2 * DEG);
        const dir = call(g, s, third);
        expect(planeOf(g)).toEqual(first);
        expect(Math.abs(yawOf(g) - asinDeg(dot(dir!, first!))), `t = ${s.t.toFixed(2)} s`).toBeLessThan(1e-9);
        checked++; after = s.t - retakenAt;
        return dir;
      }, (s) => phase === 'retaken' && s.t - retakenAt > 3, INSIDE);
      expect(phase).toBe('retaken');
      expect(checked).toBeGreaterThan(100);
      expect(after).toBeGreaterThan(3);
    }, 120000);

    it(`L4b ${name}: kept when the solution diverges, and the next takeover steers to it`, () => {
      // One cycle at about 20 s is given a burn profile whose acceleration is infinite: the solve is not finite, so its
      // status is `diverged` on both laws (the law's own check of a non-finite solve). What did not work, on both laws:
      // a velocity or position that is not a number, infinite, or changed a lot gives `short` (the time to gain that
      // velocity is not finite or not reached), and a profile with a NaN or zero exhaust speed or a NaN burn time
      // also gives `short`; for PEG no moderate change of state or profile (velocity or radius scaled, velocity
      // turned or shifted, acceleration or exhaust speed scaled) gave `diverged`, only `short` or a still-converging
      // `terminal` or `engaged`. Inside the angle throughout (asserted).
      // IGM: the sound profile that follows is taken over again on a normal 1.5 deg from the first.
      // PEG: after this input it never recovers (its carried gravity displacement stays non-finite and every later
      // cycle is `diverged` again), so for PEG only that the plane is kept is asserted, over the 3 s that follow, and the
      // retake is not: no input that gives `diverged` and leaves PEG able to take over again was found.
      const rand = seeded(1234);
      let phase: 'engaged' | 'lost' | 'retaken' = 'engaged', iy2: Vec3 | undefined, first: Vec3 | undefined, retakenAt = -1, checked = 0, statusSeen = '', lostAt = 0, lostFor = 0;
      ascent(law, (s, g) => {
        expect(s.apart, `planesApart at t = ${s.t.toFixed(2)} s`).toBeLessThan(ANGLE);
        if (s.k === 0) return call(g, s, s.iy0);
        const rHat = normalize(s.r);
        if (phase === 'engaged') {
          if (s.t < 20) return call(g, s, s.iy0);
          const dir = call(g, s, s.iy0, () => [{ kind: 'thrust', a0: Infinity, ve: 3400, tb: 300 }]);
          if (g.record!.status === 'engaged') return dir;
          statusSeen = g.record!.status;
          expect(statusSeen).toBe('diverged');
          expect(dir).toBeUndefined();
          first = planeOf(g);
          expect(first, 'kept').toEqual(s.iy0);
          phase = 'lost'; lostAt = s.t;
          return dir;
        }
        if (phase === 'lost') {
          iy2 ??= rotate(s.iy0, rHat, (rand() < 0.5 ? -1 : 1) * 1.5 * DEG);
          const dir = call(g, s, iy2);
          expect(angleDeg(iy2, s.iy0)).toBeGreaterThan(0.5);
          expect(planeOf(g), 'the normal of before').toEqual(first);
          if (!g.engaged) { expect(dir).toBeUndefined(); lostFor = s.t - lostAt; return dir; }
          phase = 'retaken'; retakenAt = s.t;
          return dir;
        }
        const third = rotate(iy2!, rHat, 1.2 * DEG);
        const dir = call(g, s, third);
        expect(planeOf(g)).toEqual(first);
        checked++;
        return dir;
      }, (s) => (phase === 'retaken' && s.t - retakenAt > 3) || (law === 'peg' && phase === 'lost' && s.t - lostAt > 3), INSIDE);
      expect(statusSeen).toBe('diverged');
      if (law === 'peg') { expect(lostFor, 'kept for 3 s').toBeGreaterThanOrEqual(2.9); return; }
      expect(phase).toBe('retaken');
      expect(checked).toBeGreaterThan(100);
    }, 120000);

    it(`L4c ${name}: a takeover straight to terminal, inside the angle, holds its plane`, () => {
      // Six m/s short of the target's speed, in the plane, on the target's radius: the time to go is a fraction of a
      // second, under the law's terminal threshold (8 s for PEG, 3 s for IGM). 0.03 deg under the inclination.
      const goal = insertionTarget(200e3, 200e3, INC);
      const g = new ExplicitGuidance({ law, cycleS: 1, earth: EARTH }, goal, { periapsis: 200e3, apoapsis: 200e3 });
      const lat = INC - 0.03 * DEG;
      const rHat = v3(Math.cos(lat), 0, Math.sin(lat));
      const r = scale(rHat, goal.radius);
      const iy = planeNormalThrough(rHat, INC, normalize(cross(r, v3(0, 1, 0))));
      const v = scale(normalize(cross(iy, rHat)), goal.speed - 6);
      expect(apartOf(r, INC), 'planesApart at the takeover').toBeLessThan(ANGLE);
      const dir = g.update({ t: 0, r, v, ready: true, profile: () => [{ kind: 'thrust', a0: 10, ve: 3000, tb: 100 }], iy, standardDir: normalize(v) });
      expect(g.record!.status).toBe('terminal');
      expect(dir).toBeDefined();
      expect(planeOf(g)).toEqual(iy);
      // and a later update with another normal keeps it
      const other = rotate(iy, rHat, 1 * DEG);
      g.update({ t: 0.5, r, v, ready: true, profile: () => [{ kind: 'thrust', a0: 10, ve: 3000, tb: 100 }], iy: other, standardDir: normalize(v) });
      expect(planeOf(g)).toEqual(iy);
    });

    it(`L5 ${name}: the readout is the held plane's while one is held, the update's own normal's when none is`, () => {
      // Held: from the takeover inside the angle (the first 30 s stay inside it, asserted).
      const rand = seeded(5);
      let checked = 0;
      ascent(law, (s, g) => {
        expect(s.apart, `planesApart at t = ${s.t.toFixed(2)} s`).toBeLessThan(ANGLE);
        if (s.k === 0) return call(g, s, s.iy0);
        const iy1 = rotate(s.iy0, normalize(s.r), (rand() < 0.5 ? -1 : 1) * (1 + rand()) * DEG);
        expect(angleDeg(iy1, s.iy0)).toBeGreaterThan(0.5);
        const dir = call(g, s, iy1)!;
        expect(Math.abs(yawOf(g) - asinDeg(dot(dir, s.iy0))), `t = ${s.t.toFixed(2)} s`).toBeLessThan(1e-9);
        expect(Math.abs(yawOf(g) - asinDeg(dot(dir, iy1)))).toBeGreaterThan(0.1);
        checked++;
        return dir;
      }, (s) => s.k > 1500, INSIDE);
      expect(checked).toBeGreaterThan(1000);

      // Not held: a trajectory that stays outside the angle (8 deg or more, asserted), a different normal at every update.
      const rand2 = seeded(55);
      let outside = 0;
      ascent(law, (s, g) => {
        expect(s.apart, `planesApart at t = ${s.t.toFixed(2)} s`).toBeGreaterThanOrEqual(8 * DEG);
        const iy = rotate(s.iy0, normalize(s.r), (rand2() * 2 - 1) * 3 * DEG);
        const dir = call(g, s, iy);
        if (dir) {
          expect(Math.abs(yawOf(g) - asinDeg(dot(dir, iy))), `t = ${s.t.toFixed(2)} s`).toBeLessThan(1e-9);
          outside++;
        }
        return dir;
      });
      expect(outside).toBeGreaterThan(1000);
    }, 120000);

    it(`L6 ${name}: with the same normal at every update the directions are the ones recorded before the change`, () => {
      // The trajectory is far outside the angle: planesApart is above 8 deg at its start, at its smallest and at its end.
      const { dirs, stats } = directionsRun(law, (s) => s.iy0);
      expect(stats.first, 'planesApart at the start').toBeGreaterThan(8 * DEG);
      expect(stats.smallest, 'planesApart at its smallest').toBeGreaterThan(8 * DEG);
      expect(stats.last, 'planesApart at the end').toBeGreaterThan(8 * DEG);
      expect(dirs).toEqual(L6_DIRECTIONS[law]);
    }, 120000);

    it(`L7 ${name}: nothing is held outside the angle, and nothing moves`, () => {
      // The plane through the present position at every update, as Simulation gives it; planesApart is 8 deg or more throughout.
      const { dirs, stats } = directionsRun(law, (s) => planeNormalThrough(normalize(s.r), INC, normalize(cross(s.r, s.v))));
      expect(stats.smallest, 'planesApart at its smallest').toBeGreaterThanOrEqual(8 * DEG);
      expect(stats.held, 'updates at which a plane was held').toBe(0);
      expect(stats.terminal, 'the run goes through to terminal').toBe(true);
      expect(dirs).toEqual(L7_DIRECTIONS[law]);
    }, 120000);

    it(`L8 ${name}: held from the first guidance cycle inside the angle, not before`, () => {
      // Taken over 0.5 deg under the inclination (planesApart about 11 deg), the plane through the position at every
      // update; the planes come inside 4 deg a few hundred kilometres on.
      const rand = seeded(808);
      let b: ExplicitGuidance | undefined;
      let nextCycle = -Infinity, entered = -1, enteredAt = 0, held: Vec3 | undefined, enteredApart = 0, betweenInside = 0;
      ascent(law, (s, a) => {
        b ??= s.make();
        const rHat = normalize(s.r);
        const iy = planeNormalThrough(rHat, INC, normalize(cross(s.r, s.v)));
        if (s.k === 0) expect(s.apart, 'planesApart at the takeover').toBeGreaterThan(ANGLE);
        // the law's own clock: a cycle at the first update, then at the first update 1 s or more after the last one
        const cycle = s.t + 1e-9 >= nextCycle;
        if (cycle) nextCycle = s.t + 1;
        let ib = iy;
        if (entered >= 0) ib = rand() < 0.2 ? planeNormalThrough(rHat, INC, scale(normalize(cross(s.r, s.v)), -1)) : rotate(iy, rHat, (rand() * 2 - 1) * 1.5 * DEG);
        const dirA = call(a, s, iy), dirB = call(b, s, ib);
        if (entered < 0 && cycle && s.apart < ANGLE && a.engaged) { entered = s.k; enteredAt = s.t; held = iy; enteredApart = s.apart; }
        if (entered < 0) {
          expect(planeOf(a), `nothing held at t = ${s.t.toFixed(2)} s`).toBeUndefined();
          // an update between two cycles that is already inside the angle: still nothing held
          if (!cycle && s.apart < ANGLE) betweenInside++;
        } else expect(planeOf(a), `held at t = ${s.t.toFixed(2)} s`).toEqual(held);
        expect(dirB, `t = ${s.t.toFixed(2)} s`).toEqual(dirA);
        return dirA;
      }, undefined, startBelow(0.5 * DEG));
      expect(entered, 'the planes come inside the angle while the law is engaged').toBeGreaterThan(0);
      expect(enteredApart).toBeLessThan(ANGLE);
      expect(betweenInside, 'updates between cycles inside the angle before the entering cycle').toBeGreaterThanOrEqual(1);
      expect(enteredAt).toBeGreaterThan(5);
    }, 120000);

    it(`L9 ${name}: not released when the planes part again`, () => {
      // Held from the takeover (planesApart about 3.3 deg), the vehicle passes the latitude of the inclination and
      // goes on: planesApart is 4 deg or more again before the run ends, with the law still engaged.
      let held: Vec3 | undefined, left = false, apartAtEnd = 0;
      ascent(law, (s, g) => {
        const iy = planeNormalThrough(normalize(s.r), INC, normalize(cross(s.r, s.v)));
        const dir = call(g, s, iy);
        if (s.k === 0) {
          expect(s.apart, 'planesApart at the takeover').toBeLessThan(ANGLE);
          expect(g.engaged).toBe(true);
          held = iy;
        }
        expect(planeOf(g), `t = ${s.t.toFixed(2)} s, planesApart ${(s.apart / DEG).toFixed(2)} deg`).toEqual(held);
        if (s.apart > ANGLE && g.engaged) left = true;
        apartAtEnd = s.apart;
        return dir;
      }, undefined, INSIDE);
      expect(left, `planesApart goes back above 4 deg (it ends at ${(apartAtEnd / DEG).toFixed(2)} deg)`).toBe(true);
    }, 120000);
  }
});

/**
 * A run on the equator start with the plane `iyFor` gives at every update. Returns the direction at the first
 * update, at steps 1000, 2000, 3000 and 4000 (20 to 80 s) and at the last update whose status is `engaged` (the one
 * before `terminal`), with planesApart at the start, at its smallest and at the end, how many updates held a plane,
 * and whether the run reached `terminal`.
 */
function directionsRun(law: ExplicitLaw, iyFor: (s: Sample) => Vec3) {
  const marks = new Set([0, 1000, 2000, 3000, 4000]);
  const dirs: Vec3[] = [];
  let lastEngaged: Vec3 | undefined, held = 0, first = NaN, smallest = Infinity, last = NaN, terminal = false;
  ascent(law, (s, g) => {
    const dir = call(g, s, iyFor(s));
    if (dir && marks.has(s.k)) dirs.push(dir);
    if (dir && g.record!.status === 'engaged') lastEngaged = dir;
    if (g.record!.status === 'terminal') terminal = true;
    if (planeOf(g)) held++;
    if (s.k === 0) first = s.apart;
    smallest = Math.min(smallest, s.apart); last = s.apart;
    return dir;
  });
  dirs.push(lastEngaged!);
  return { dirs, stats: { first, smallest, last, held, terminal } };
}

/**
 * Recorded on the code of commit f72179e, before the plane was held (17 significant digits): the directions of
 * `directionsRun`, in the order first update, steps 1000, 2000, 3000, 4000, last update before `terminal`; with
 * the same normal at every update (the one of the first update).
 */
const L6_DIRECTIONS: Record<ExplicitLaw, Vec3[]> = {
  peg: [
    { x: 0.47279445425682443, y: 0.70730140331876612, z: 0.52553794238598550 },
    { x: 0.46329547813958005, y: 0.71591228168631027, z: 0.52232834966725583 },
    { x: 0.43781591361904587, y: 0.73151756415664959, z: 0.52268468421433778 },
    { x: 0.41045332200599088, y: 0.74725691584757303, z: 0.52262335593830811 },
    { x: 0.38107043748549663, y: 0.76303853890987483, z: 0.52207040694995888 },
    { x: -0.15759845821426247, y: 0.88559424691565014, z: 0.43690451565346644 },
  ],
  igm: [
    { x: 0.53090143891504693, y: 0.68204551865112262, z: 0.50294887677163935 },
    { x: 0.50287820043854414, y: 0.69924502538740563, z: 0.50810423142762517 },
    { x: 0.46949338581237576, y: 0.71850873850673469, z: 0.51314827620083880 },
    { x: 0.43343448740109286, y: 0.73795783130548198, z: 0.51725504767596175 },
    { x: 0.39470409509047594, y: 0.75733378274638763, z: 0.52024438375618798 },
    { x: -0.094812908319708969, y: 0.89237943894568039, z: 0.44121360967557566 },
  ],
};

/**
 * Recorded on the code of commit f72179e (17 significant digits): the directions of `directionsRun` when each
 * update is given the plane through the present position, in the same order as L6's.
 */
const L7_DIRECTIONS: Record<ExplicitLaw, Vec3[]> = {
  peg: [
    { x: 0.47279445425682443, y: 0.70730140331876612, z: 0.52553794238598550 },
    { x: 0.46367714067884824, y: 0.72005667775390680, z: 0.51625758109096487 },
    { x: 0.43842967594455179, y: 0.74003716374142814, z: 0.51002393623505371 },
    { x: 0.41107947706727482, y: 0.75922902315524277, z: 0.50456412271665929 },
    { x: 0.38154059996194883, y: 0.77753274070147482, z: 0.49986959071134646 },
    { x: -0.15681838439257667, y: 0.86656874243746684, z: 0.47377907187511936 },
  ],
  igm: [
    { x: 0.53090143891504693, y: 0.68204551865112262, z: 0.50294887677163935 },
    { x: 0.50321997971272858, y: 0.70362340399636147, z: 0.50168093183466145 },
    { x: 0.47002850202351942, y: 0.72733166840161689, z: 0.50006184760052108 },
    { x: 0.43396154438690587, y: 0.75037831347510098, z: 0.49860782651257574 },
    { x: 0.39505996128669940, y: 0.77243513719198020, z: 0.49726410067423726 },
    { x: -0.094241102398119600, y: 0.87352628232724350, z: 0.47756721904076743 },
  ],
};

// ------------------------------------------------------------------ in flight
interface Reading { t: number; lat: number; apart: number; status: string; tGo?: number; yawDeg?: number }
interface Flight { sim: Simulation; readings: Reading[]; tEnd: number }

const flights = new Map<string, Flight>();
/** A point-mass ascent of a vehicle's reference case in calm air, on a law (or the standard law), to the end of the ascent. */
function flyOf(vehicle: string, law?: ExplicitLaw, fleetCase: FleetCase = referenceCase(vehicle)!): Flight {
  const key = `${caseKey(fleetCase)}/${law ?? 'standard'}`;
  let flight = flights.get(key);
  if (flight) return flight;
  const base = fleetCaseConfig(fleetCase);
  const sim = new Simulation({ ...base, dynamics: { model: 'pointMass', wind: 'calm', seed: 20260919, ...(law ? { explicitGuidance: { law } } : {}) } }, { headless: true });
  const readings: Reading[] = [];
  while (!sim.done && (sim.state.status === 'prelaunch' || sim.state.status === 'ascent')) {
    sim.step(sim.suggestedDt());
    const rec = sim.explicitGuidance?.record;
    const r = sim.state.r;
    readings.push({ t: sim.state.t, lat: Math.asin(r.z / norm(r)) * RAD, apart: apartOf(r, sim.plan.ascentInclination), status: rec?.status ?? 'none', tGo: rec?.tGo, yawDeg: rec?.yawDeg });
  }
  flight = { sim, readings, tEnd: sim.state.t };
  flights.set(key, flight);
  return flight;
}

const FLEET: { vehicle: string; payload: number }[] = [{ vehicle: 'falconheavy', payload: 15950 }, { vehicle: 'falcon9', payload: 5700 }];

describe('the held plane in flight: Falcon Heavy and Falcon 9 to low orbit, point mass, calm air', () => {
  for (const { vehicle, payload } of FLEET) for (const law of LAWS) {
    const name = `${vehicle} ${law.toUpperCase()}`;
    /** The readings from the takeover while the law has more than 20 s to go. */
    const span = (f: Flight) => f.readings.filter((x) => (x.status === 'engaged' || x.status === 'terminal') && x.yawDeg !== undefined && x.tGo !== undefined && x.tGo > 20);

    it(`F1 ${name}: the flight does pass the point where the latitude equals the inclination`, () => {
      const f = flyOf(vehicle, law);
      expect(fleetCaseConfig(referenceCase(vehicle)!).payloadMassOverride, 'the fleet\'s reference payload').toBe(payload);
      const inc = f.sim.plan.ascentInclination * RAD;
      const top = f.readings.reduce((a, b) => (b.lat > a.lat ? b : a));
      const engaged = f.sim.events.find((e) => e.key === 'evt.guidanceEngaged')!;
      expect(Math.abs(top.lat - inc), 'largest latitude against the ascent inclination').toBeLessThan(0.02);
      expect(top.t - engaged.t).toBeGreaterThan(20);
      expect(f.tEnd - top.t).toBeGreaterThan(20);
    }, 120000);

    it(`F2 ${name}: no jump, the out-of-plane readout changes by less than 0.2 deg/s`, () => {
      const rows = span(flyOf(vehicle, law));
      expect(rows.length).toBeGreaterThan(100);
      let prev = rows[0], worst = 0, worstAt = prev.t;
      for (const row of rows) {
        if (row.t - prev.t < 1) continue;
        const rate = Math.abs(row.yawDeg! - prev.yawDeg!) / (row.t - prev.t);
        if (rate > worst) { worst = rate; worstAt = row.t; }
        prev = row;
      }
      expect(worst, `largest change ${worst.toFixed(3)} deg/s at T+${worstAt.toFixed(0)} s`).toBeLessThan(0.2);
    }, 120000);

    it(`F3 ${name}: small, the out-of-plane readout stays below 1.5 deg`, () => {
      const rows = span(flyOf(vehicle, law));
      expect(rows.length).toBeGreaterThan(100);
      const worst = rows.reduce((a, b) => (Math.abs(b.yawDeg!) > Math.abs(a.yawDeg!) ? b : a));
      expect(Math.abs(worst.yawDeg!), `largest |yaw| ${Math.abs(worst.yawDeg!).toFixed(3)} deg at T+${worst.t.toFixed(0)} s`).toBeLessThan(1.5);
    }, 120000);

    it(`F4 ${name}: the orbit is still reached, on no less propellant than the standard law's flight less 5 m/s`, () => {
      const f = flyOf(vehicle, law), standard = flyOf(vehicle);
      const el = elementsFromState(f.sim.state.r, f.sim.state.v);
      expect(Math.abs(el.i * RAD - f.sim.plan.ascentInclination * RAD)).toBeLessThan(0.005);
      const parking = f.sim.events.find((e) => e.key === 'evt.parkingOrbit')!;
      expect(Math.abs(Number(parking.params!.pe) - 200)).toBeLessThanOrEqual(3);
      expect(f.sim.vehicle.deltaVRemaining()).toBeGreaterThan(standard.sim.vehicle.deltaVRemaining() - 5);
      const keys = f.sim.events.map((e) => e.key);
      expect(keys).not.toContain('evt.guidanceShort');
      expect(keys).not.toContain('evt.guidanceDiverged');
    }, 120000);
  }
});

describe('a flight whose law fails for a cycle inside the angle keeps its plane', () => {
  // Kourou at 5.3 deg: the planes are within the angle for most of the ascent, PEG fails single cycles late in the core's
  // burn and at staging, and a small change of the plane is a large change of its node. A plane dropped there and taken
  // anew ended 1.9 to 2.1 deg from the node set (the review of 2026-12-24); 1.5 deg is on target.
  it.each([['ariane64/leo/25', undefined], ['ariane64/gto/90', { guidance: { kickAngle: 17.32, kickDuration: 17.32, maxTurnRate: 1, parkingAltitude: 250e3, design: { handoverQ: 500, direct: true } }, explicitGuidance: { law: 'peg' as const, cycleS: 4 } }]] as const)('F6 %s to a node set by hand, on PEG', (key, design) => {
    const c = allCases().find((x) => caseKey(x) === key)!, orbit = { ...orbitById(c.orbit), raanMode: 'fixed' as const, raan: 100 };
    const window = launchWindows(orbit, siteById(c.site), LAUNCH_TIME, 1)[0];
    const sim = new Simulation({ vehicleId: c.vehicle, satelliteId: 'cubesats', siteId: c.site, orbit, launchTime: window.time, guidance: { ...guidanceForVehicle(vehicleById(c.vehicle), DEFAULT_GUIDANCE), ...design?.guidance },
      guidanceResolved: true, failure: { ...DEFAULT_FAILURE }, boosterRecovery: false, payloadMassOverride: c.mass, dynamics: { model: 'pointMass', wind: 'calm', seed: 0, explicitGuidance: design?.explicitGuidance ?? { law: 'peg' } } }, { headless: true });
    let failed = 0, plane: Vec3 | undefined;
    for (let n = 0; n < 400_000 && !sim.done && sim.state.t < 30 * 3600; n++) {
      sim.step(sim.suggestedDt());
      const g = sim.explicitGuidance!, held = g.plane;
      if (plane) { expect(held).toEqual(plane); if (g.record?.status === 'short' || g.record?.status === 'diverged') failed++; }
      plane = held;
    }
    expect(failed, 'updates with the law failed and the plane held').toBeGreaterThan(0);
    expect(sim.events.map((e) => e.key)).toContain('evt.targetOrbit');
  }, 120000);
});

describe('a flight that never comes near is the flight it was', () => {
  const ISS = fleetCases().find((c) => caseKey(c) === 'falcon9/iss/50')!;
  for (const law of LAWS) {
    it(`F5 falcon9/iss/50 ${law.toUpperCase()}: to the station's orbit, the state at the end of the ascent is the recorded one`, () => {
      // The largest latitude is about 38 deg against 51.64 deg: planesApart stays above 30 deg while the law is engaged.
      const f = flyOf('falcon9', law, ISS);
      const engaged = f.readings.filter((x) => x.status === 'engaged' || x.status === 'terminal');
      expect(engaged.length).toBeGreaterThan(100);
      const nearest = engaged.reduce((a, b) => (b.apart < a.apart ? b : a));
      expect(nearest.apart, `smallest planesApart ${(nearest.apart / DEG).toFixed(1)} deg at T+${nearest.t.toFixed(0)} s`).toBeGreaterThan(30 * DEG);
      const { r, v, t } = f.sim.state;
      expect({ r, v, t }).toEqual(F5_END[law]);
    }, 120000);
  }
});

/**
 * Recorded on main ad3bfaa1, before the plane was held (17 significant digits), after Falcon 9's vehicle data moved in #356: the position, velocity and time at the end of the
 * ascent of falcon9/iss/50, point mass, calm air, on each law.
 */
const F5_END: Record<ExplicitLaw, { r: Vec3; v: Vec3; t: number }> = {
  peg: { r: v3(3933324.970149346, 3364961.7547500907, 4059417.736155605), v: v3(-6277.745159852034, 2763.539599004241, 3791.0434354649474), t: 514.821751580069 },
  igm: { r: v3(3934133.1472553285, 3364932.30293698, 4058457.0307488493), v: v3(-6276.268950563123, 2764.7563302012663, 3793.787634009939), t: 514.7820458178211 },
};
