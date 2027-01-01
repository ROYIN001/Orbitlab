/**
 * The target plane PEG and IGM steer to turns no faster than 0.025 deg/s.
 *
 * `Simulation` hands the law, at every update, the plane of the ascent inclination through the vehicle's present
 * position. Through a position there are two such planes. They meet where the latitude reaches the inclination, and
 * there the nearer of the two jumps from one side to the other by degrees, and the out-of-plane command with it. The
 * rule under test (docs/development/reports/explicit-plane.md, section 11): the law is given a plane that turns
 * toward that one no faster than PLANE_TURN_RATE, whether or not it finds a solution. Where the plane through the
 * position turns more slowly it is the plane, to the bit.
 *
 * T1 pins the turning; L1 to L6 build `ExplicitGuidance` directly in a vacuum ascent (the style of
 * tests/explicit-guidance.test.ts); F1 to F7 fly whole point-mass missions. F6 holds what two reviews found of the
 * forms tried before (a plane held and released, a plane held for good), which missed a node set by hand. The swings are the law's
 * command (`yawDeg`): since #367 the ascent turns the nose itself by 1 deg/s at most.
 */
import { describe, expect, it } from 'vitest';
import { flightMath as Math } from '../src/astro/base/flight-math';
import { Simulation } from '../src/physics/simulation';
import { MU_EARTH, R_EARTH, DEG, RAD } from '../src/physics/constants';
import { gravityJ2 } from './fixtures/astro/wl/legacy/gravity';
import { elementsFromState, julianDate } from '../src/physics/orbital';
import { planeNormalThrough } from '../src/physics/guidance';
import { add, cross, dot, norm, normalize, scale, sub, v3, type Vec3 } from '../src/physics/vec3';
import { ExplicitGuidance, PLANE_TURN_RATE, insertionTarget, turnedToward, type BurnSegment, type ExplicitLaw } from '../src/physics/explicit-guidance';
import { LAUNCH_TIME, allCases, caseKey, fleetCases, flyCase, type FleetCase } from './fleet-harness';
import { DEFAULT_FAILURE, DEFAULT_GUIDANCE, guidanceForVehicle } from '../src/physics/defaults';
import { launchWindows } from '../src/physics/mission';
import { orbitById } from '../src/data/orbits';
import { siteById } from '../src/data/sites';
import { vehicleById } from '../src/data/vehicles';
import { flightEarth } from '../src/physics/flight-earth';
import { FLIGHT_DATA } from '../src/physics/flight-data';
import { fleetCaseConfig, referenceCase } from './heavy/flex-matrix';

const EARTH = flightEarth(julianDate(LAUNCH_TIME), FLIGHT_DATA);
const LAWS: readonly ExplicitLaw[] = ['peg', 'igm'];

const yawOf = (g: ExplicitGuidance): number => g.record!.yawDeg!;
/** The angle between the two planes of inclination `inc` through `r`, from the formula (not from the export), rad. */
function apartOf(r: Vec3, inc: number): number {
  const cosLat = Math.sqrt(r.x * r.x + r.y * r.y) / norm(r);
  return 2 * Math.acos(Math.min(1, Math.abs(Math.cos(inc)) / cosLat));
}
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

describe('the turning of the plane', () => {
  it('T1: turns by the angle allowed, in the plane of the two, and arrives to the bit', () => {
    expect(PLANE_TURN_RATE).toBe(0.025 * Math.PI / 180);
    const rand = seeded(424242), unit = () => normalize(v3(rand() - 0.5, rand() - 0.5, rand() - 0.5));
    for (let n = 0; n < 200; n++) {
      const from = unit(), axis = normalize(cross(from, unit())), angle = 10 ** (-6 + 6 * rand()), to = rotate(from, axis, angle);
      const part = turnedToward(from, to, angle * 0.3);
      expect(norm(sub(part, rotate(from, axis, angle * 0.3))), `case ${n}`).toBeLessThan(1e-9);
      expect(Math.abs(norm(part) - 1)).toBeLessThan(1e-15);
      expect(turnedToward(from, to, angle * 1.01)).toBe(to);
    }
    const x = v3(1, 0, 0);
    expect(turnedToward(x, x, 0)).toBe(x);
    expect(turnedToward(x, v3(-1, 0, 0), 1)).toEqual(v3(-1, 0, 0));
  });
});

describe('explicit guidance follows its target plane at the rate allowed', () => {
  for (const law of LAWS) {
    const name = law.toUpperCase();
    /** The normal given jumps by 4 degrees at 20 s, as it does between the two planes. */
    const jumped = (s: Sample) => (s.t < 20 ? s.iy0 : rotate(s.iy0, normalize(s.r), 4 * DEG));

    it(`L1 ${name}: a plane that jumps is followed at 0.025 deg/s whatever the steps, and the readout is the followed one's`, () => {
      // updates 0.02 to 0.24 s apart, as a flight's are; between them the last direction is held
      const gaps = [0.02, 0.24, 0.1, 0.06];
      let last: { iy: Vec3; t: number } | undefined, turned = 0, next = 0, n = 0;
      ascent(law, (s, g) => {
        if (s.t < next - 1e-9) return undefined;
        next = s.t + gaps[n++ % gaps.length];
        const iy = jumped(s), dir = call(g, s, iy)!, plane = g.plane!;
        expect(Math.abs(yawOf(g) - asinDeg(dot(dir, plane)))).toBeLessThan(1e-9);
        if (last && s.t > 20) {
          const step = angleDeg(plane, last.iy);
          expect(step, `t = ${s.t.toFixed(2)} s`).toBeLessThan(0.025 * (s.t - last.t) * 1.0001);
          expect(step).toBeGreaterThan(0.025 * (s.t - last.t) * 0.99);
          expect(angleDeg(plane, iy)).toBeLessThan(angleDeg(last.iy, iy) + 1e-3);
          turned += step;
        } else expect(plane).toEqual(iy);
        last = { iy: plane, t: s.t };
        return dir;
      }, (s) => s.t > 70);
      expect(turned).toBeGreaterThan(1.2);
      expect(turned).toBeLessThan(1.3);
    }, 120000);

    it(`L2 ${name}: a plane that turns more slowly than that is the plane, and nothing moves`, () => {
      let b: ExplicitGuidance | undefined, compared = 0;
      ascent(law, (s, a) => {
        b ??= s.make();
        // 0.01 deg/s about the vertical of the start
        const iy = rotate(s.iy0, v3(1, 0, 0), 0.01 * DEG * s.t), dir = call(a, s, iy);
        expect(a.plane).toEqual(iy);
        compared++;
        return dir;
      }, (s) => s.t > 60);
      expect(compared).toBeGreaterThan(2900);
    }, 120000);

    it(`L3 ${name}: nothing is followed before the law may take over, and the property and the caller's normal are copies`, () => {
      ascent(law, (s, g) => {
        expect(g.plane).toBeUndefined();
        call(g, s, s.iy0, s.profile, false);
        expect(g.record!.status).toBe('standby');
        expect(g.plane).toBeUndefined();
        const given = { ...s.iy0 }, dir = call(g, s, given);
        given.x += 0.5;
        const got = g.plane!;
        got.y += 0.5;
        expect(g.plane).toEqual(s.iy0);
        return dir;
      }, () => true);
    });

    it(`L4 ${name}: followed while the law finds no solution, so that it comes back to the plane of the flight`, () => {
      let last: Vec3 | undefined, lost = 0, back = false;
      ascent(law, (s, g) => {
        // from 20 s to 40 s the stages left cannot reach the target; the normal has jumped at 20 s
        const dir = call(g, s, jumped(s), s.t >= 20 && s.t < 40 ? s.shortProfile : s.profile);
        if (g.record!.status === 'short') {
          lost++;
          expect(dir).toBeUndefined();
          expect(angleDeg(g.plane!, last!), `t = ${s.t.toFixed(2)} s`).toBeGreaterThan(0);
        } else if (lost > 500 && s.t > 41) { back = true; expect(Math.abs(yawOf(g) - asinDeg(dot(dir!, g.plane!)))).toBeLessThan(1e-9); }
        last = g.plane;
        return dir;
      }, (s) => s.t > 45);
      expect(lost).toBeGreaterThan(500);
      expect(back).toBe(true);
    }, 120000);

    it(`L5 ${name}: with the same normal at every update the directions are the ones recorded before the change`, () => {
      expect(directionsRun(law, (s) => s.iy0)).toEqual(L5_DIRECTIONS[law]);
    }, 120000);

    it(`L6 ${name}: with the plane through the position, far from where the two meet, they are too`, () => {
      expect(directionsRun(law, (s) => planeNormalThrough(normalize(s.r), INC, normalize(cross(s.r, s.v))))).toEqual(L6_DIRECTIONS[law]);
    }, 120000);
  }
});

/**
 * A run on the equator start with the plane `iyFor` gives at every update: the direction at the first update, at steps
 * 1000, 2000, 3000 and 4000 (20 to 80 s) and at the last update whose status is `engaged` (the one before `terminal`).
 */
function directionsRun(law: ExplicitLaw, iyFor: (s: Sample) => Vec3): Vec3[] {
  const marks = new Set([0, 1000, 2000, 3000, 4000]), dirs: Vec3[] = [];
  let lastEngaged: Vec3 | undefined;
  ascent(law, (s, g) => {
    const dir = call(g, s, iyFor(s));
    if (dir && marks.has(s.k)) dirs.push(dir);
    if (dir && g.record!.status === 'engaged') lastEngaged = dir;
    return dir;
  });
  return [...dirs, lastEngaged!];
}

/**
 * IGM's recorded on commit f72179e, PEG's on main 84db95c0 after #367 wrote it anew, both without this rule (17 significant digits): the directions of
 * `directionsRun`, in the order first update, steps 1000, 2000, 3000, 4000, last update before `terminal`; with
 * the same normal at every update (the one of the first update).
 */
const L5_DIRECTIONS: Record<ExplicitLaw, Vec3[]> = {
  peg: [
    { x: 0.5119590002509449, y: 0.6846418903816057, z: 0.5188096606625154 },
    { x: 0.4833912734963622, y: 0.703673727043012, z: 0.5207457753808108 },
    { x: 0.4502644503565113, y: 0.724274276365823, z: 0.5221960334394665 },
    { x: 0.41581257532818217, y: 0.7441258377209975, z: 0.5228543198970137 },
    { x: 0.38007873517680696, y: 0.763119603660265, z: 0.5226744929454652 },
    { x: -0.13388070279550143, y: 0.8879142810389629, z: 0.4400956565862067 },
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
 * Recorded as L5's are: the directions of `directionsRun` when each
 * update is given the plane through the present position, in the same order as L5's.
 */
const L6_DIRECTIONS: Record<ExplicitLaw, Vec3[]> = {
  peg: [
    { x: 0.5119590002509449, y: 0.6846418903816057, z: 0.5188096606625154 },
    { x: 0.4835168387494105, y: 0.7083931147438056, z: 0.514189324694072 },
    { x: 0.450410429752118, y: 0.7334776015132782, z: 0.5090589875926371 },
    { x: 0.4158829688584209, y: 0.7566882441296856, z: 0.5044445037954512 },
    { x: 0.3800172591532652, y: 0.7779693079707498, z: 0.500350515739869 },
    { x: -0.13387331463969496, y: 0.869567263438656, z: 0.4753216910505857 },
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

describe('in flight: Falcon Heavy and Falcon 9 to low orbit, point mass, calm air', () => {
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

    it(`F2 ${name}: no jump, the out-of-plane readout changes by less than 0.5 deg/s`, () => {
      const rows = span(flyOf(vehicle, law));
      expect(rows.length).toBeGreaterThan(100);
      let prev = rows[0], worst = 0, worstAt = prev.t;
      for (const row of rows) {
        if (row.t - prev.t < 1) continue;
        const rate = Math.abs(row.yawDeg! - prev.yawDeg!) / (row.t - prev.t);
        if (rate > worst) { worst = rate; worstAt = row.t; }
        prev = row;
      }
      expect(worst, `largest change ${worst.toFixed(3)} deg/s at T+${worstAt.toFixed(0)} s`).toBeLessThan(0.5);
    }, 120000);

    // A sanity check: the bound was set after the first run (2.0 to 2.8 deg), three of the four pass without the rule, which promises only the rate
    it(`F3 ${name}: the out-of-plane readout stays below 3 deg`, () => {
      const rows = span(flyOf(vehicle, law));
      expect(rows.length).toBeGreaterThan(100);
      const worst = rows.reduce((a, b) => (Math.abs(b.yawDeg!) > Math.abs(a.yawDeg!) ? b : a));
      expect(Math.abs(worst.yawDeg!), `largest |yaw| ${Math.abs(worst.yawDeg!).toFixed(3)} deg at T+${worst.t.toFixed(0)} s`).toBeLessThan(3);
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

describe('a node set by hand is met where it was met before', () => {
  // Ariane 64 from Kourou at 5.3 deg: the two planes are close for most of the ascent. PEG as it was before #367 failed single
  // cycles there, and a plane held but dropped on a failed cycle ended 1.9 to 2.1 deg from the node; 1.5 deg is on target. Angara-A5 from
  // Plesetsk: the latitude stops just short of the inclination, and a plane held for good was the wrong one of the two
  // (1.6 to 2.1 deg). All are on target without the rule too; the Angara flights then swing by 4 to 5 deg/s.
  const direct = { guidance: { kickAngle: 17.32, kickDuration: 17.32, maxTurnRate: 1, parkingAltitude: 250e3, design: { handoverQ: 500, direct: true } }, explicitGuidance: { law: 'peg' as const, cycleS: 4 } };
  it.each([
    ['ariane64/leo/25', 'peg', undefined], ['ariane64/gto/90', 'peg', direct], ['angaraa5/gto/50', 'peg', undefined], ['angaraa5/gto/50', 'igm', undefined], ['angaraa5/gto/90', 'igm', undefined],
  ] as const)('F6 %s on %s', (key, law, design) => {
    const c = allCases().find((x) => caseKey(x) === key)!, orbit = { ...orbitById(c.orbit), raanMode: 'fixed' as const, raan: 100 };
    const window = launchWindows(orbit, siteById(c.site), LAUNCH_TIME, 1)[0];
    const sim = new Simulation({ vehicleId: c.vehicle, satelliteId: 'cubesats', siteId: c.site, orbit, launchTime: window.time, guidance: { ...guidanceForVehicle(vehicleById(c.vehicle), DEFAULT_GUIDANCE), ...design?.guidance },
      guidanceResolved: true, failure: { ...DEFAULT_FAILURE }, boosterRecovery: false, payloadMassOverride: c.mass, dynamics: { model: 'pointMass', wind: 'calm', seed: 0, explicitGuidance: design?.explicitGuidance ?? { law } } }, { headless: true });
    let prev: { t: number; yaw: number } | undefined, worst = 0;
    for (let n = 0; n < 400_000 && !sim.done && sim.state.t < 30 * 3600; n++) {
      sim.step(sim.suggestedDt());
      const x = sim.explicitGuidance!.record;
      if (sim.state.status !== 'ascent' || !sim.explicitGuidance!.engaged || x?.yawDeg === undefined || !(x.tGo! > 20)) continue;
      if (prev && sim.state.t - prev.t < 1) continue;
      if (prev) worst = Math.max(worst, Math.abs(x.yawDeg - prev.yaw) / (sim.state.t - prev.t));
      prev = { t: sim.state.t, yaw: x.yawDeg };
    }
    expect(sim.events.map((e) => e.key)).toContain('evt.targetOrbit');
    expect(worst, 'deg/s').toBeLessThan(1);
  }, 120000);
});

describe('a plane that turns fast far from where the two meet is still the plane', () => {
  // H3 to a sun-synchronous orbit leaves due east and turns into its plane late, with the two planes over 160 deg apart. Before
  // #367 the plane through its position turned at 0.021 to 0.022 deg/s, and a limit of 0.02 made this design miss (584 x 604 km).
  // On #367's ascent it turns at 0.018 to 0.019, so the case fails from a limit of 0.015 down; T1 pins 0.025.
  it('F7 h3/sso/90 on a pitch-over designed for it: the limit is never met', () => {
    const c = allCases().find((x) => caseKey(x) === 'h3/sso/90')!, design = { handoverQ: 500, direct: true, coreLeft: 0.051, azimuthDeg: 90.8, nodeShiftDeg: 3.75 };
    let lag = 0, updates = 0;
    const sim = flyCase(c, 'cubesats', { model: 'pointMass', wind: 'calm', seed: 0 }, (s) => {
      const plane = s.explicitGuidance?.plane;
      if (!plane || s.state.status !== 'ascent') return;
      const { r, v } = s.state;
      lag = Math.max(lag, angleDeg(plane, planeNormalThrough(normalize(r), s.plan.ascentInclination, normalize(cross(r, v)))));
      updates++;
    }, { guidance: { kickAngle: 7.48, kickDuration: 8, maxTurnRate: 1, parkingAltitude: 600e3, design }, explicitGuidance: { law: 'peg', cycleS: 4 } });
    expect(updates).toBeGreaterThan(500);
    // under 0.005 deg, a step's own turning
    expect(lag, 'deg between the plane followed and the plane through the position a step later').toBeLessThan(0.01);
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
 * Recorded on main 84db95c0, without this rule (to the last bit), after #367 wrote PEG and the ascents anew: the position, velocity and time at the end of the
 * ascent of falcon9/iss/50, point mass, calm air, on each law. Recorded again on 30 December 2026 with the FAA's propellant and a kick of 3.2° for Falcon 9
 * (docs/VALIDATION.md §10); the rule never engages on this flight, before or after.
 */
const F5_END: Record<ExplicitLaw, { r: Vec3; v: Vec3; t: number }> = {
  peg: { r: v3(3939251.5376458075, 3354368.2558713453, 4062354.649415046), v: v3(-6273.8621326928105, 2780.567045741859, 3787.1311181370615), t: 499.4500305503193 },
  igm: { r: v3(3940643.401419957, 3353938.0360224345, 4061323.498103352), v: v3(-6273.303228990795, 2781.192385832562, 3788.4923225198772), t: 499.5295046129843 },
};
