/**
 * The target plane PEG and IGM steer to is held from the takeover.
 *
 * Today `Simulation` hands the law, at every update, the plane of the ascent
 * inclination through the vehicle's present position. That plane is ill-defined
 * where the latitude equals the inclination (a minimum-inclination ascent passes
 * that point while the law steers), so the out-of-plane command swings. The rule
 * under test: once the law takes over (status `engaged` or `terminal`) everything
 * it does with the plane uses the plane of the update that took over, until a
 * cycle's solution is not ok (`short` or `diverged`), which releases it.
 *
 * L1 to L6 build `ExplicitGuidance` directly in a vacuum ascent (the style of
 * tests/explicit-guidance.test.ts); F1 to F4 fly whole point-mass ascents.
 * The read-only property `plane` is read through a cast, so that this file
 * compiles whether or not the property exists yet.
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
import { LAUNCH_TIME } from './fleet-harness';
import { flightEarth } from '../src/physics/flight-earth';
import { FLIGHT_DATA } from '../src/physics/flight-data';
import { fleetCaseConfig, referenceCase } from './heavy/flex-matrix';

const EARTH = flightEarth(julianDate(LAUNCH_TIME), FLIGHT_DATA);
const LAWS: readonly ExplicitLaw[] = ['peg', 'igm'];

/** The held plane, read through a cast: the property is the interface of the change and may not exist yet. */
const planeOf = (g: ExplicitGuidance): Vec3 | undefined => (g as unknown as { plane?: Vec3 }).plane;
const yawOf = (g: ExplicitGuidance): number => g.record!.yawDeg!;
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

/**
 * A single stage on a climbing trajectory (the helper `fly` of tests/explicit-guidance.test.ts), steered by what
 * `update` returns (the standard hold of the last direction when it returns nothing), until the target's energy is
 * reached or `until` says stop. `update` is called at every step, as `Simulation` calls the law.
 */
function ascent(law: ExplicitLaw, update: (s: Sample, g: ExplicitGuidance) => Vec3 | undefined, until: (s: Sample) => boolean = () => false): Ascent {
  let r = v3(R_EARTH + START.altitude, 0, 0);
  let v = add(v3(0, START.speed * Math.cos(0.45), START.speed * Math.sin(0.45)), v3(START.climb, 0, 0)), m = 1, t = 0;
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
    const sample: Sample = { k, t, r, v, iy0, profile, shortProfile, make };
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

describe('explicit guidance holds its target plane from the takeover', () => {
  for (const law of LAWS) {
    const name = law.toUpperCase();

    it(`L1 ${name}: held, a normal that changes from cycle to cycle changes nothing the law returns`, () => {
      const rand = seeded(20261216);
      // One plane per second (a guidance cycle), up to 1 deg either way; the other candidate plane at three of them.
      const angles = Array.from({ length: 400 }, () => (rand() * 2 - 1) * DEG);
      const OTHER = new Set([7, 23, 41]);
      let b: ExplicitGuidance | undefined;
      let compared = 0, takeover = -1, lastT = 0;
      const run = ascent(law, (s, a) => {
        b ??= s.make();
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
      });
      expect(run.guidance.record!.status).toBe('terminal');
      expect(compared).toBeGreaterThan(0);
      expect(lastT - takeover, 'at least 60 guidance cycles of 1 s after the takeover').toBeGreaterThanOrEqual(60);
    }, 120000);

    it(`L2 ${name}: the property is undefined until the takeover, then the takeover's normal through to terminal`, () => {
      const rand = seeded(7);
      const fresh = (s: Sample) => ({ ...s.iy0 });
      let seenTerminal = false, takenCopy: Vec3 | undefined;
      ascent(law, (s, g) => {
        if (s.k === 0) {
          expect(planeOf(g), 'a new instance holds nothing').toBeUndefined();
          call(g, s, s.iy0, s.profile, false);
          expect(g.record!.status).toBe('standby');
          expect(planeOf(g), 'an update that is not ready holds nothing').toBeUndefined();
          takenCopy = fresh(s);
          const dir = call(g, s, takenCopy);
          expect(g.engaged).toBe(true);
          expect(planeOf(g)).toEqual(s.iy0);
          // The caller's object is theirs: changing it afterwards must not move the held plane.
          takenCopy.x += 0.5; takenCopy.y -= 0.25; takenCopy.z += 0.125;
          return dir;
        }
        const other = rotate(s.iy0, normalize(s.r), (rand() * 2 - 1) * DEG);
        const dir = call(g, s, other);
        if (g.record!.status === 'terminal') seenTerminal = true;
        expect(planeOf(g), `t = ${s.t.toFixed(2)} s`).toEqual(s.iy0);
        return dir;
      });
      expect(seenTerminal).toBe(true);
    }, 120000);

    it(`L3 ${name}: nothing is held when the takeover fails`, () => {
      const goal = insertionTarget(200e3, 35_786e3, 0.5);
      const g = new ExplicitGuidance({ law, cycleS: 1, earth: EARTH }, goal, { periapsis: 200e3, apoapsis: 35_786e3 });
      const r = v3(R_EARTH + 150e3, 0, 0), v = v3(0, 3500, 0);
      const dir = g.update({ t: 0, r, v, ready: true, profile: () => [{ kind: 'thrust', a0: 10, ve: 3000, tb: 200 }], iy: v3(0, 0, 1), standardDir: normalize(v) });
      expect(g.record!.status).toBe('short');
      expect(dir).toBeUndefined();
      expect(planeOf(g)).toBeUndefined();
    });

    it(`L4 ${name}: released when the solution is short, and the next takeover holds its own normal`, () => {
      const rand = seeded(99);
      let phase: 'engaged' | 'released' | 'waiting' | 'retaken' = 'engaged', iy2: Vec3 | undefined, after = 0, checked = 0, retakenAt = -1;
      ascent(law, (s, g) => {
        if (s.k === 0) return call(g, s, s.iy0);
        const rHat = normalize(s.r);
        if (phase === 'engaged') {
          if (s.t < 20) return call(g, s, s.iy0);
          // The profile is read only at a guidance cycle: the first update that reads this one is a cycle at which
          // the stages left cannot reach the target.
          const dir = call(g, s, s.iy0, s.shortProfile);
          if (g.record!.status !== 'short') return dir;
          expect(dir).toBeUndefined();
          expect(planeOf(g), 'released').toBeUndefined();
          phase = 'released';
          return dir;
        }
        if (phase === 'released' || phase === 'waiting') {
          // between the cycles nothing is held; at the next cycle the stages can reach the target again, on a new normal
          iy2 ??= rotate(s.iy0, rHat, (rand() < 0.5 ? -1 : 1) * 1.5 * DEG);
          const dir = call(g, s, iy2);
          if (g.record!.status === 'short') { expect(planeOf(g), 'still released').toBeUndefined(); phase = 'waiting'; return dir; }
          expect(g.record!.status).toBe('engaged');
          expect(angleDeg(iy2, s.iy0)).toBeGreaterThan(0.5);
          expect(planeOf(g), 'holds the takeover\'s own normal').toEqual(iy2);
          phase = 'retaken'; retakenAt = s.t;
          return dir;
        }
        // after the new takeover: another normal at every update; the plane and the readout stay on iy2
        const third = rotate(iy2!, rHat, (rand() < 0.5 ? -1 : 1) * 1.2 * DEG);
        const dir = call(g, s, third);
        expect(planeOf(g)).toEqual(iy2);
        expect(Math.abs(yawOf(g) - asinDeg(dot(dir!, iy2!))), `t = ${s.t.toFixed(2)} s`).toBeLessThan(1e-9);
        checked++; after = s.t - retakenAt;
        return dir;
      }, (s) => phase === 'retaken' && s.t - retakenAt > 3);
      expect(phase).toBe('retaken');
      expect(checked).toBeGreaterThan(100);
      expect(after).toBeGreaterThan(3);
    }, 120000);

    it(`L5 ${name}: the readout is the held plane's, not the present one's`, () => {
      const rand = seeded(5);
      let checked = 0;
      ascent(law, (s, g) => {
        if (s.k === 0) return call(g, s, s.iy0);
        const iy1 = rotate(s.iy0, normalize(s.r), (rand() < 0.5 ? -1 : 1) * (1 + rand()) * DEG);
        expect(angleDeg(iy1, s.iy0)).toBeGreaterThan(0.5);
        const dir = call(g, s, iy1)!;
        expect(Math.abs(yawOf(g) - asinDeg(dot(dir, s.iy0))), `t = ${s.t.toFixed(2)} s`).toBeLessThan(1e-9);
        expect(Math.abs(yawOf(g) - asinDeg(dot(dir, iy1)))).toBeGreaterThan(0.1);
        checked++;
        return dir;
      }, (s) => s.k > 1500);
      expect(checked).toBeGreaterThan(1000);
    }, 120000);

    it(`L6 ${name}: with the same normal at every update the directions are the ones recorded before the change`, () => {
      const wanted = L6_DIRECTIONS[law];
      const { dirs } = sameNormalRun(law);
      expect(dirs).toEqual(wanted);
    }, 120000);
  }
});

/**
 * L6's run: every update is given the plane computed at the first. Returns the direction at the first update, at
 * steps 1000, 2000, 3000 and 4000 (20 to 80 s) and at the last update whose status is `engaged` (the one before
 * `terminal`).
 */
function sameNormalRun(law: ExplicitLaw): { dirs: Vec3[] } {
  const marks = new Set([0, 1000, 2000, 3000, 4000]);
  const dirs: Vec3[] = [];
  let lastEngaged: Vec3 | undefined;
  ascent(law, (s, g) => {
    const dir = call(g, s, s.iy0);
    if (dir && marks.has(s.k)) dirs.push(dir);
    if (dir && g.record!.status === 'engaged') lastEngaged = dir;
    return dir;
  });
  dirs.push(lastEngaged!);
  return { dirs };
}

/**
 * Recorded on the code of commit f72179e, before the plane was held (17 significant digits): the directions of
 * `sameNormalRun`, in the order first update, steps 1000, 2000, 3000, 4000, last update before `terminal`.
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

// ------------------------------------------------------------------ in flight
interface Reading { t: number; lat: number; status: string; tGo?: number; yawDeg?: number }
interface Flight { sim: Simulation; readings: Reading[]; tEnd: number }

const flights = new Map<string, Flight>();
/** A point-mass ascent of a vehicle's reference case in calm air, on a law (or the standard law), to the end of the ascent. */
function flyOf(vehicle: string, law?: ExplicitLaw): Flight {
  const key = `${vehicle}/${law ?? 'standard'}`;
  let flight = flights.get(key);
  if (flight) return flight;
  const base = fleetCaseConfig(referenceCase(vehicle)!);
  const sim = new Simulation({ ...base, dynamics: { model: 'pointMass', wind: 'calm', seed: 20260919, ...(law ? { explicitGuidance: { law } } : {}) } }, { headless: true });
  const readings: Reading[] = [];
  while (!sim.done && (sim.state.status === 'prelaunch' || sim.state.status === 'ascent')) {
    sim.step(sim.suggestedDt());
    const rec = sim.explicitGuidance?.record;
    const r = sim.state.r;
    readings.push({ t: sim.state.t, lat: Math.asin(r.z / norm(r)) * RAD, status: rec?.status ?? 'none', tGo: rec?.tGo, yawDeg: rec?.yawDeg });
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
