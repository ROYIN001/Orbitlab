/**
 * The speed options the owner chose at the plan's speed stop (plan S20-WL, Task 3, "Then", item 2; docs/DECISIONS.md,
 * "Decided 2026-12-11": K2), written to the interface before the code exists. K2 lowers no model: it changes how often
 * and how finely things are asked. Its six parts and what holds each here:
 *   G         a forecast's ground check by the sphere of the equatorial radius first: exact by construction, no case;
 *   Q         the raise burn's apex (`BurnSequencer.apexOf`) asked of the field only when it can matter: N1;
 *   S30, Sa   a forecast's step 30 s, times max(1, (|r| / (R + 200 km))^1.5) at most 600 s, at the forecast sites only
 *             (`J2CoastOptions.forecast`): N2, at the functions;
 *   Da1, Va1  the debris's and the vehicle's NRLMSISE-00 asked once per undivided step, at its start, held over its stages
 *             at or above 86 km: N3.
 *
 * The interface (none of it exists at this file's base; the typed casts are in one place, below):
 *   `new Simulation(cfg, { ..., apexEveryStep: true })`  the planner asks the field for the apex at every step, as before K2;
 *   `sim.burns.apexAsks`                                 how many times `apexOf` has asked the field in this flight;
 *   `new Simulation(cfg, { ..., airEachStage: true })`   the vehicle and its debris ask NRLMSISE-00 at every stage, as
 *                                                        before K2, in both flight models;
 *   `J2CoastOptions.forecast?: boolean`                  30 s when no `stepS` is given (the given one otherwise), lengthened
 *                                                        by the factor at each step's start; without it, as today.
 *
 * `astro-wl: the apex asked when it can matter (Q)`: `ariane64/gto/50`, `soyuz21b/gto/50`, `protonm/gto/50` and lesson A1
 *   flown to the end with and without `apexEveryStep`. With it, the steps that ask form one run, one ask each; without it,
 *   at least one ask and at most a third as many, all inside that run, the first at its first step. The two flights the
 *   same bit for bit: the end state, the mass, every event's key and time (measured so under the rest of K2 in the
 *   prediction tree: `WL_OPT=K2` against `WL_OPT=G,S30,Sa,Da1,Va1`, 10, 7, 8, 8 asks against 81, 31, 39, 61).
 * `astro-wl: the forecast rule (S30, Sa)`: `propagateCoast`, `nextApsis`, `physicalApsides` and `shootApsisVelocity` on
 *   seven states at the flight's Earth: `{ forecast: true }` against `{ stepS: 1 }` within bounds of about three times the
 *   prediction tree's figures (beside each bound); the gain in field evaluations; the default as it is.
 * `astro-wl: the air held over a step (Da1, Va1)`: `protonm/gto/50`, `electron/leo/50`, `soyuz21b/leo/50`,
 *   `pslvxl/sso/50` flown to the end with and without `airEachStage`: the vehicle's end time, state and osculating
 *   apsides, each debris piece's outcome, impact point and time, within one bound per figure for every row (the fleet's
 *   largest figure times three, rounded up: an end apsis 6 m, the end time 0.25 s, an impact point 1 km, an impact time
 *   1.5 s); live on at least one row; a sub-stepped flight bit for bit; the six-DOF within 1 cm. `angaraa5/leo/25` is
 *   left out (its default guidance is to be adjusted after the speed work, docs/DECISIONS.md, "Decided 2026-12-10",
 *   second row): the largest impact-point change measured, its URM-2's 284 m, stands in the report's tables only.
 *
 * At the base the options are ignored and `apexAsks` is undefined: the counts, the gain and the "live" assertions fail;
 * the bounds, the bit-for-bit equalities and the default's cases pass.
 */
import { describe, expect, it } from 'vitest';
import { Simulation } from '../src/physics/simulation';
import {
  nextApsis, physicalApsides, propagateCoast, shootApsisVelocity,
  type ApsisKind, type J2ApsisOptions, type J2CoastOptions, type J2ShootingOptions,
} from '../src/physics/rigid/orbit-prediction';
import { flightEarth, type FlightEarth } from '../src/physics/flight-earth';
import { FLIGHT_DATA } from '../src/physics/flight-data';
import { MU_EARTH, R_EARTH } from '../src/physics/constants';
import { elementsFromState, julianDate } from '../src/physics/orbital';
import { DEFAULT_FAILURE, DEFAULT_GUIDANCE, guidanceForVehicle } from '../src/physics/defaults';
import { launchWindows } from '../src/physics/mission';
import { orbitById } from '../src/data/orbits';
import { siteById } from '../src/data/sites';
import { VEHICLES } from '../src/data/vehicles';
import { lessonConfig } from '../src/lessons/config';
import { flightEnded } from '../src/lessons/grader';
import { BUNDLED_PACKS, packLessons, packPath, readPackText } from '../src/lessons/packs';
import { isFlightLesson } from '../src/lessons/types';
import { allCases, caseKey, LAUNCH_TIME } from './fleet-harness';
import { v3, type Vec3 } from '../src/physics/vec3';
import type { PointState } from '../src/physics/integrator';
import type { DynamicsConfig, MissionConfig } from '../src/types';

// ---- the interface K2 adds, typed here in one place. None of it exists at this file's base; the casts typecheck
// before and after it is made, so the implementer removes nothing here.

type SimOptions = NonNullable<ConstructorParameters<typeof Simulation>[1]>;
interface K2SimOptions { apexEveryStep?: boolean; airEachStage?: boolean }
const newSim = (cfg: MissionConfig, opts: SimOptions & K2SimOptions): Simulation => new Simulation(cfg, opts as SimOptions);
/** `sim.burns.apexAsks` (undefined at the base) */
const apexAsks = (sim: Simulation): number => (sim.burns as unknown as { apexAsks: number }).apexAsks;
interface Forecast { forecast?: boolean }
const coastK = propagateCoast as (earth: FlightEarth, s: PointState, t0: number, d: number, o?: J2CoastOptions & Forecast) => PointState | null;
const apsisK = nextApsis as (earth: FlightEarth, s: PointState, t0: number, kind: ApsisKind, o?: J2ApsisOptions & Forecast) => ReturnType<typeof nextApsis>;
const physicalK = physicalApsides as (earth: FlightEarth, s: PointState, t0: number, o?: J2CoastOptions & Forecast) => ReturnType<typeof physicalApsides>;
const shotK = shootApsisVelocity as (earth: FlightEarth, s: PointState, t0: number, direction: Vec3, targetRadiusM: number, kind: ApsisKind,
  o: J2ShootingOptions & Forecast) => ReturnType<typeof shootApsisVelocity>;

// ---- the flights

/** A fleet row by `flyCase`'s configuration (tests/fleet-harness.ts), as tests/astro-wl-steps.test.ts builds it. */
function fleetRow(key: string, dynamics?: DynamicsConfig): MissionConfig {
  const c = allCases().find((x) => caseKey(x) === key);
  if (!c) throw new Error(`no fleet row ${key}`);
  const spec = VEHICLES.find((v) => v.id === c.vehicle)!;
  const orbit = orbitById(c.orbit);
  const window = orbit.raanMode === 'free' ? undefined : launchWindows(orbit, siteById(c.site), LAUNCH_TIME, 1)[0];
  return {
    vehicleId: c.vehicle, satelliteId: 'cubesats', siteId: c.site, orbit,
    launchTime: window?.time ?? LAUNCH_TIME,
    guidance: guidanceForVehicle(spec, DEFAULT_GUIDANCE, dynamics?.model, c.mass),
    guidanceResolved: true,
    failure: { ...DEFAULT_FAILURE }, boosterRecovery: false, payloadMassOverride: c.mass,
    ...(dynamics ? { dynamics } : {}),
  };
}

/** Lesson A1 (`ipst-a-kepler3`), its worked solution, as tests/lesson-packs.test.ts flies it, to the lesson's end. */
function lessonA1(): { cfg: MissionConfig; ended: (sim: Simulation) => boolean } {
  const files = import.meta.glob('../public/lessons/packs/*.json', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;
  const packs = BUNDLED_PACKS.map((id) => readPackText(files[`../public/${packPath(id)}`], packPath(id))!);
  const l = packLessons(packs).find((x) => x.id === 'ipst-a-kepler3');
  if (!l || !isFlightLesson(l)) throw new Error('no flight lesson ipst-a-kepler3');
  return { cfg: lessonConfig(l.mission), ended: (sim) => flightEnded(l, sim) };
}

interface Flown {
  sim: Simulation;
  steps: number;
  /** per step, how many asks `apexOf` made in it (NaN while `apexAsks` is not a number) */
  asksPerStep: number[];
}

/** Flown as `flyCase` flies a row (30 h for a transfer, 10 h otherwise, 400,000 steps), or to `end` (then within 200,000 s). */
function fly(cfg: MissionConfig, opts: K2SimOptions, end?: (sim: Simulation) => boolean): Flown {
  const sim = newSim(cfg, { headless: true, ...opts });
  const maxTime = end ? 200_000 : cfg.orbit.id === 'gto' ? 30 * 3600 : 10 * 3600;
  end ??= () => false;
  const asksPerStep: number[] = [];
  let steps = 0;
  while (!sim.done && !end(sim) && sim.state.t < maxTime && steps < 400_000) {
    const before = apexAsks(sim);
    sim.step(sim.suggestedDt());
    steps++;
    asksPerStep.push(apexAsks(sim) - before);
  }
  return { sim, steps, asksPerStep };
}

const dist = (a: Vec3, b: Vec3) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);

// ---- N1: the apex asked when it can matter (Q)

const Q_ROWS: { name: string; cfg: () => MissionConfig; end?: () => (sim: Simulation) => boolean; measured: [number, number] }[] = [
  { name: 'ariane64/gto/50', cfg: () => fleetRow('ariane64/gto/50'), measured: [81, 10] },
  { name: 'soyuz21b/gto/50', cfg: () => fleetRow('soyuz21b/gto/50'), measured: [31, 7] },
  { name: 'protonm/gto/50', cfg: () => fleetRow('protonm/gto/50'), measured: [39, 8] },
  { name: 'lesson A1 (ipst-a-kepler3)', cfg: () => lessonA1().cfg, end: () => lessonA1().ended, measured: [61, 8] },
];

describe('astro-wl: the apex asked when it can matter (Q)', () => {
  for (const row of Q_ROWS) {
    it(`${row.name}: asked in one run of steps with apexEveryStep, a third or fewer without, and the flight the same bit for bit (measured ${row.measured[0]} and ${row.measured[1]} asks)`, { timeout: 120_000 }, () => {
      const every = fly(row.cfg(), { apexEveryStep: true }, row.end?.());
      const kept = fly(row.cfg(), {}, row.end?.());

      // the flight, bit for bit
      const a = every.sim, b = kept.sim;
      expect(b.state.status).toBe(a.state.status);
      expect(b.state.status, 'the row reaches orbit').toBe('orbit');
      expect(kept.steps).toBe(every.steps);
      expect(b.state.t).toBe(a.state.t);
      expect(b.state.r).toEqual(a.state.r);
      expect(b.state.v).toEqual(a.state.v);
      expect(b.state.mass).toBe(a.state.mass);
      expect(b.events.map((e) => [e.key, e.t])).toEqual(a.events.map((e) => [e.key, e.t]));

      // the count
      expect.soft(typeof apexAsks(every.sim), 'sim.burns.apexAsks is a number').toBe('number');
      const nEvery = Number(apexAsks(every.sim)), nKept = Number(apexAsks(kept.sim));
      const asking = (f: Flown) => f.asksPerStep.flatMap((n, i) => (n > 0 ? [i] : []));
      const run = asking(every);
      expect.soft(run.length, 'with apexEveryStep: steps that ask').toBeGreaterThan(0);
      expect.soft(run.every((i, k) => k === 0 || i === run[k - 1] + 1), 'with apexEveryStep: the asking steps are one run').toBe(true);
      expect.soft(every.asksPerStep.every((n) => n === 0 || n === 1), 'with apexEveryStep: one ask per step at most').toBe(true);
      expect.soft(nEvery, 'with apexEveryStep: the asks are the run\'s steps').toBe(run.length);
      expect.soft(nKept, 'without: at least one ask').toBeGreaterThanOrEqual(1);
      expect.soft(nKept, 'without: at most a third of the asks with apexEveryStep').toBeLessThanOrEqual(nEvery / 3);
      const keptSteps = asking(kept);
      expect.soft(keptSteps[0], 'without: the first ask at the run\'s first step').toBe(run[0]);
      expect.soft(keptSteps.every((i) => i >= run[0] && i <= run[run.length - 1]), 'without: every ask inside the run').toBe(true);
    });
  }
});

// ---- N2: the forecast rule (S30, Sa), at the functions

const EARTH = flightEarth(julianDate(new Date(Date.UTC(2026, 8, 15, 12, 0, 0))), FLIGHT_DATA);
const T0 = 0;
const DEG = Math.PI / 180;
/** At perigee (or apogee) on the x axis, the velocity inclined by `incDeg` about it, at the conic's speed. */
function orbit(rp: number, ra: number, incDeg: number, atApogee = false): PointState {
  const a = (rp + ra) / 2, r = atApogee ? ra : rp, s = Math.sqrt(MU_EARTH * (2 / r - 1 / a)), i = incDeg * DEG;
  return { r: v3(r, 0, 0), v: v3(0, s * Math.cos(i), s * Math.sin(i)) };
}
function conicPeriod(s: PointState): number {
  const r = Math.hypot(s.r.x, s.r.y, s.r.z), v2 = s.v.x ** 2 + s.v.y ** 2 + s.v.z ** 2, a = -MU_EARTH / (2 * (v2 / 2 - MU_EARTH / r));
  return 2 * Math.PI * Math.sqrt(a ** 3 / MU_EARTH);
}
/** A counting wrapper of a flight's Earth: every answer its own, `gravity` counted and its times kept. */
function counting(e: FlightEarth) {
  const times: number[] = [];
  const earth: FlightEarth = {
    get jd0() { return e.jd0; }, get record() { return e.record; },
    utc: (t) => e.utc(t), eop: (t) => e.eop(t), angle: (t) => e.angle(t), turn: (t) => e.turn(t),
    gravity: (t, r) => { times.push(t); return e.gravity(t, r); },
    height: (t, r) => e.height(t, r), density: (t, r) => e.density(t, r), indices: (t) => e.indices(t), sun: (t) => e.sun(t),
    vertical: (t, r) => e.vertical(t, r),
  };
  return { earth, times };
}

/** [bound, measured]: `{ forecast: true }` against `{ stepS: 1 }`; the measured figure is the prediction tree's
 * (`forecastEarth(earth)` under `WL_OPT=S30,Sa` against the flight's Earth at `stepS: 1`). m, m/s and s. */
type B = [number, number];
interface StateBounds {
  state: PointState;
  /** the end position of a coast of 600 s, one revolution (the conic's period) and, for a transfer, half of one */
  coast: { d600: B; rev: B; half?: B };
  /** nextApsis: [radius, time] for each kind; null: none both ways */
  apoapsis: [B, B] | null;
  periapsis: [B, B] | null;
  /** physicalApsides: [lowest radius, highest radius, its time, its time]; null: none both ways */
  physical: [B, B, B, B] | null;
}
const STATES: Record<string, StateBounds> = {
  'a circle at 200 km': {
    state: orbit(R_EARTH + 200e3, R_EARTH + 200e3, 51.6),
    coast: { d600: [0.18, 0.0602], rev: [5.5, 1.832] },
    apoapsis: [[0.2, 0.0656], [7e-4, 2.28e-4]], periapsis: [[1.1, 0.361], [0.016, 5.28e-3]],
    physical: [[1.1, 0.361], [1e-3, 0], [0.016, 5.28e-3], [1e-6, 0]],
  },
  'a circle at 500 km': {
    state: orbit(R_EARTH + 500e3, R_EARTH + 500e3, 51.6),
    coast: { d600: [0.18, 0.0576], rev: [5.7, 1.897] },
    apoapsis: [[0.21, 0.0678], [5e-4, 1.66e-4]], periapsis: [[1.13, 0.375], [0.018, 5.73e-3]],
    physical: [[1.13, 0.375], [1e-3, 0], [0.018, 5.73e-3], [1e-6, 0]],
  },
  'a Sun-synchronous circle at 600 km': {
    state: orbit(R_EARTH + 600e3, R_EARTH + 600e3, 97.8),
    coast: { d600: [0.18, 0.0579], rev: [5.8, 1.921] },
    apoapsis: [[1.14, 0.380], [0.019, 6.05e-3]], periapsis: [[0.85, 0.284], [0.1, 0.0328]],
    physical: [[0.96, 0.318], [0.21, 0.0685], [0.082, 0.0273], [7.4e-4, 2.46e-4]],
  },
  'a geostationary transfer from its perigee': {
    state: orbit(R_EARTH + 250e3, R_EARTH + 35786e3, 28),
    coast: { d600: [0.37, 0.1224], rev: [820, 271.9], half: [105, 34.99] },
    apoapsis: [[72, 23.79], [0.041, 0.01344]], periapsis: [[0.31, 0.103], [0.081, 0.02687]],
    physical: [[1e-3, 0], [72, 23.79], [1e-6, 0], [0.041, 0.01344]],
  },
  'a geostationary transfer from its apogee': {
    state: orbit(R_EARTH + 250e3, R_EARTH + 35786e3, 28, true),
    coast: { d600: [3.4e-3, 1.13e-3], rev: [27, 8.838], half: [2.1, 0.701] },
    apoapsis: [[1.8, 0.589], [6.6e-4, 2.18e-4]], periapsis: [[1.92, 0.640], [3.1e-4, 1.02e-4]],
    physical: [[1.92, 0.640], [1e-3, 0], [3.2e-4, 1.06e-4], [1e-6, 0]],
  },
  'a circle at 20,000 km': {
    state: orbit(R_EARTH + 20000e3, R_EARTH + 20000e3, 55),
    coast: { d600: [0.076, 0.0252], rev: [22, 7.256] },
    // the near-circle's periapsis time is ill-conditioned: 1.41 s apart, the radius 1.44 m
    apoapsis: [[0.78, 0.2595], [0.036, 0.01195]], periapsis: [[4.4, 1.438], [4.3, 1.411]],
    physical: [[4.4, 1.438], [0.78, 0.2595], [4.3, 1.411], [0.036, 0.01195]],
  },
  'a suborbital arc that meets the ground': {
    state: { r: v3(R_EARTH + 100e3, 0, 0), v: v3(1000, 2500 * Math.cos(28 * DEG), 2500 * Math.sin(28 * DEG)) },
    coast: { d600: [NaN, NaN], rev: [NaN, NaN] },
    // it climbs to an apex at t = 118 s before it falls: that apsis is found both ways
    // its time: the bisection's own resolution (the default timeToleranceS, 1e-5 s) and three times the measured
    apoapsis: [[0.022, 7.2e-3], [1.4e-5, 1.19e-6]], periapsis: null, physical: null,
  },
};
const SUBORBITAL = 'a suborbital arc that meets the ground';

describe('astro-wl: the forecast rule (S30, Sa), at the functions', () => {
  for (const [name, b] of Object.entries(STATES)) {
    it(`${name}: { forecast: true } against { stepS: 1 }`, { timeout: 120_000 }, () => {
      const s = b.state, fine = { stepS: 1 }, fc = { forecast: true };
      const P = conicPeriod(s);
      const within = (what: string, got: number, [bound, measured]: B) =>
        expect.soft(Math.abs(got), `${what} (measured ${measured}, bound ${bound})`).toBeLessThanOrEqual(bound);
      // the coasts
      const durations: [string, number, B][] = name === SUBORBITAL ? [['600 s', 600, b.coast.d600], ['6,000 s', 6000, b.coast.rev]]
        : [['600 s', 600, b.coast.d600], ['one revolution', P, b.coast.rev], ...(b.coast.half ? [['half a revolution', P / 2, b.coast.half] as [string, number, B]] : [])];
      for (const [what, d, bound] of durations) {
        const f = coastK(EARTH, s, T0, d, fc), r = coastK(EARTH, s, T0, d, fine);
        if (name === SUBORBITAL) {
          expect.soft(f, `propagateCoast over ${what}: null with the forecast's step`).toBeNull();
          expect.soft(r, `propagateCoast over ${what}: null at 1 s`).toBeNull();
          continue;
        }
        expect(f && r, `propagateCoast over ${what}: both found`).toBeTruthy();
        within(`propagateCoast over ${what}: the end position, m`, dist(f!.r, r!.r), bound);
      }
      // the apsides
      for (const kind of ['apoapsis', 'periapsis'] as const) {
        const f = apsisK(EARTH, s, T0, kind, fc), r = apsisK(EARTH, s, T0, kind, fine), bound = b[kind];
        if (!bound) {
          expect.soft(f, `nextApsis ${kind}: null with the forecast's step`).toBeNull();
          expect.soft(r, `nextApsis ${kind}: null at 1 s`).toBeNull();
          continue;
        }
        expect(f && r, `nextApsis ${kind}: both found`).toBeTruthy();
        expect.soft(f!.kind).toBe(kind);
        within(`nextApsis ${kind}: the radius, m`, f!.radiusM - r!.radiusM, bound[0]);
        within(`nextApsis ${kind}: the time, s`, f!.timeS - r!.timeS, bound[1]);
      }
      // the physical apsides
      const f = physicalK(EARTH, s, T0, fc), r = physicalK(EARTH, s, T0, fine);
      if (!b.physical) {
        expect.soft(f, 'physicalApsides: null with the forecast\'s step').toBeNull();
        expect.soft(r, 'physicalApsides: null at 1 s').toBeNull();
      } else {
        expect(f && r, 'physicalApsides: both found').toBeTruthy();
        within('physicalApsides: the lowest radius, m', f!.periapsisAlt - r!.periapsisAlt, b.physical[0]);
        within('physicalApsides: the highest radius, m', f!.apoapsisAlt - r!.apoapsisAlt, b.physical[1]);
        within('physicalApsides: the lowest point\'s time, s', f!.periapsisTimeS - r!.periapsisTimeS, b.physical[2]);
        within('physicalApsides: the highest point\'s time, s', f!.apoapsisTimeS - r!.apoapsisTimeS, b.physical[3]);
      }
    });
  }

  it('shootApsisVelocity from the 200 km circle to an apex at 500 km: the speed within 3.3e-4 m/s of the shot at 1 s (measured 1.08e-4)', { timeout: 120_000 }, () => {
    const s = STATES['a circle at 200 km'].state, speed = Math.hypot(s.v.x, s.v.y, s.v.z);
    const o = { minSpeedMS: speed - 30, maxSpeedMS: speed + 200, radiusToleranceM: 1e-3 };
    const f = shotK(EARTH, s, T0, s.v, R_EARTH + 500e3, 'apoapsis', { ...o, forecast: true });
    const r = shotK(EARTH, s, T0, s.v, R_EARTH + 500e3, 'apoapsis', { ...o, stepS: 1 });
    expect(f && r, 'both shots found').toBeTruthy();
    expect(Math.abs(f!.speedMS - r!.speedMS)).toBeLessThanOrEqual(3.3e-4);
    expect(Math.abs(f!.missM)).toBeLessThanOrEqual(1e-3);
  });

  it('the gain, and that the option is live: the field asked at most 40 % as often over a revolution at 500 km, 15 % over a transfer\'s', { timeout: 120_000 }, () => {
    // measured in the prediction tree: at 500 km 712 of 2,272 (0.313) for the coast, 814 of 2,362 (0.345) for the
    // physical apsides; over the transfer's revolution 840 of 15,172 (0.055) and 954 of 15,262 (0.063)
    for (const [name, limit] of [['a circle at 500 km', 0.4], ['a geostationary transfer from its perigee', 0.15]] as const) {
      const s = STATES[name].state, P = conicPeriod(s);
      const asked = (forecast: boolean, fn: (e: FlightEarth, o: Forecast) => unknown) => {
        const c = counting(EARTH);
        fn(c.earth, forecast ? { forecast: true } : {});
        return c.times.length;
      };
      for (const [what, fn] of [
        ['propagateCoast over one revolution', (e: FlightEarth, o: Forecast) => coastK(e, s, T0, P, o)],
        ['physicalApsides', (e: FlightEarth, o: Forecast) => physicalK(e, s, T0, o)],
      ] as const) {
        const withF = asked(true, fn), without = asked(false, fn);
        expect.soft(without, `${name}, ${what}: the default asks the field`).toBeGreaterThan(0);
        expect.soft(withF / without, `${name}, ${what}: ${withF} of ${without} evaluations`).toBeLessThanOrEqual(limit);
      }
    }
  });

  it('the default stays: no stepS is stepS 10 bit for bit, and a stepS given is taken as it is', { timeout: 120_000 }, () => {
    // no stepS against stepS 10, and forecast: false against nothing, on three states, for each of the four functions
    // (the shot raises the conic's apoapsis by 20 km, within its bracket on each state)
    for (const name of ['a circle at 500 km', 'a geostationary transfer from its perigee', 'a circle at 20,000 km']) {
      const s = STATES[name].state, P = conicPeriod(s);
      const r0 = Math.hypot(s.r.x, s.r.y, s.r.z), a = (MU_EARTH * P * P / (4 * Math.PI * Math.PI)) ** (1 / 3), target = 2 * a - r0 + 20e3;
      const sp = Math.hypot(s.v.x, s.v.y, s.v.z), bracket = { minSpeedMS: sp - 20, maxSpeedMS: sp + 20 };
      const at10 = {
        coast: coastK(EARTH, s, T0, 3000, { stepS: 10 }), apsis: apsisK(EARTH, s, T0, 'periapsis', { stepS: 10 }),
        physical: physicalK(EARTH, s, T0, { stepS: 10 }), shot: shotK(EARTH, s, T0, s.v, target, 'apoapsis', { ...bracket, stepS: 10 }),
      };
      expect([at10.coast, at10.apsis, at10.physical, at10.shot].every((x) => x !== null), `${name}: each found at stepS 10`).toBe(true);
      for (const o of [{}, { forecast: false }]) {
        const how = `${name}, ${JSON.stringify(o)}`;
        expect(coastK(EARTH, s, T0, 3000, o), `${how}: propagateCoast`).toEqual(at10.coast);
        expect(apsisK(EARTH, s, T0, 'periapsis', o), `${how}: nextApsis`).toEqual(at10.apsis);
        expect(physicalK(EARTH, s, T0, o), `${how}: physicalApsides`).toEqual(at10.physical);
        expect(shotK(EARTH, s, T0, s.v, target, 'apoapsis', { ...bracket, ...o }), `${how}: shootApsisVelocity`).toEqual(at10.shot);
      }
    }
    // a stepS given, at 20,000 km (where the forecast's factor would be 7.6): the field asked at the RK4 stages of steps
    // of exactly that length, from t0
    const s = STATES['a circle at 20,000 km'].state, P = conicPeriod(s);
    const rk4 = (times: number[], from: number, steps: number, h: number, what: string) => {
      for (let k = 0; k < steps; k++) {
        const at = times.slice(from + 4 * k, from + 4 * k + 4), t = T0 + k * h;
        expect(at, `${what}: step ${k}`).toEqual([t, t + h / 2, t + h / 2, t + h]);
      }
    };
    for (const h of [5, 20, 60]) {
      let c = counting(EARTH);
      coastK(c.earth, s, T0, 50 * h, { stepS: h });
      expect(c.times.length, `propagateCoast, stepS ${h}: evaluations`).toBe(200);
      rk4(c.times, 0, 50, h, `propagateCoast, stepS ${h}`);
      // no apoapsis within 40 steps of a circle's start: the search steps through its horizon
      c = counting(EARTH);
      const none = apsisK(c.earth, s, T0, 'periapsis', { stepS: h, maxTimeS: 40 * h });
      if (none === null) {
        expect(c.times.length, `nextApsis, stepS ${h}: evaluations`).toBe(1 + 4 * 40);
        rk4(c.times, 1, 40, h, `nextApsis, stepS ${h}`);
      } else rk4(c.times, 1, 1, h, `nextApsis, stepS ${h}`);
      c = counting(EARTH);
      physicalK(c.earth, s, T0, { stepS: h });
      const n = Math.ceil(P / h) - 1;
      rk4(c.times, 0, n, h, `physicalApsides, stepS ${h}`);
      c = counting(EARTH);
      const sp = Math.hypot(s.v.x, s.v.y, s.v.z);
      shotK(c.earth, s, T0, s.v, Math.hypot(s.r.x, s.r.y, s.r.z) + 1000e3, 'apoapsis', { minSpeedMS: sp - 20, maxSpeedMS: sp + 20, stepS: h, maxTimeS: 40 * h });
      rk4(c.times, 1, 20, h, `shootApsisVelocity, stepS ${h}`);
    }
  });
});

// ---- N3: the air held over a step (Da1, Va1)

/**
 * One bound per figure for every row: the largest figure measured over the fleet (the second menu's 27 rows under Va1
 * and Da1, and the prediction tree's `WL_OPT=K2` against `WL_OPT=G,Q,S30,Sa` on the rows below), times three, rounded up.
 * A bound of three times one row's own figure would break on any later change to that vehicle's flight with nothing
 * wrong in the held air.
 */
const AIR = {
  /** the osculating perigee and apogee at the end, m: the fleet's largest 1.94 m (`protonm/gto/50`'s apogee, Va1) */
  apsis: 6,
  /** the end time, s: the fleet's largest 0.075 s (Va1; 0.061 s under K2, `electron/leo/50`) */
  time: 0.25,
  /** an impact point apart along the ground, m: the fleet's largest 0.29 km (`angaraa5/leo/25`'s URM-2, Da1; 95th
   * percentile 29 m) */
  impact: 1000,
  /** an impact time, s: the fleet's largest 0.5 s (a fairing of `vegac/sso/50`, K2 against the head: one 0.5 s debris
   * sub-step below 60 km); on these rows at most 2.1e-4 s */
  impactTime: 1.5,
};
/**
 * The rows and what the prediction tree measured on each (`WL_OPT=K2` against `WL_OPT=G,Q,S30,Sa`): the end position
 * (m), velocity (m/s) and time (s), the osculating perigee and apogee (m), the largest impact point apart (m) and
 * impact time apart (s). The end position and velocity follow the end time (Electron's end is 0.027 s apart, so its
 * end positions are 200 m apart along the orbit): they are bounded by the end time's bound times the end speed and the
 * field's pull at the end, each with the apsis bound's 6 m (0.01 m/s) beside it.
 *
 * `angaraa5/leo/25` is left out: its default guidance is to be adjusted once after the speed work (docs/DECISIONS.md,
 * "Decided 2026-12-10 (the S20 track: W-L after its last group; chat)", second row), so a figure of today's flight would
 * hold a flight that will no longer exist. The largest impact-point change measured, its URM-2's 284 m (Da1; 1.72 m,
 * 1.9e-3 m/s, 2.2e-4 s, 0.018 and 0.004 m for its end), stands in the report's tables only.
 */
const AIR_ROWS: { key: string; measured: string }[] = [
  // Va1's largest end-apsis change of the second menu (1.94 m)
  { key: 'protonm/gto/50', measured: 'end 7.008 m, 2.66e-4 m/s, 1.66e-3 s; perigee 7.37e-3, apogee 1.94 m; impact 64.89 m, 1.43e-5 s' },
  { key: 'electron/leo/50', measured: 'end 200.1 m, 0.2215 m/s, 0.0272 s; perigee 0.519, apogee 0.237 m; impact 3.458 m, 2.28e-7 s' },
  { key: 'soyuz21b/leo/50', measured: 'end 0.669 m, 7.19e-4 m/s, 1.40e-4 s; perigee 4.34e-3, apogee 0.2175 m; impact 93.2 m (Blok I), 0 s' },
  { key: 'pslvxl/sso/50', measured: 'end 0.852 m, 7.27e-4 m/s, 2.86e-4 s; perigee 0.798, apogee 0.0110 m; impact 29.03 m, 4.89e-5 s' },
];
/** The great-circle distance between two impact points on a sphere of the equatorial radius, m. */
function along(a: { lat: number; lon: number }, b: { lat: number; lon: number }): number {
  const p1 = a.lat * DEG, p2 = b.lat * DEG, dl = (b.lon - a.lon) * DEG;
  const h = Math.sin((p2 - p1) / 2) ** 2 + Math.cos(p1) * Math.cos(p2) * Math.sin(dl / 2) ** 2;
  return 2 * R_EARTH * Math.asin(Math.min(1, Math.sqrt(h)));
}
/** each row's end position apart, filled by the rows below and read by the "live" case */
const apart: Record<string, number> = {};

describe('astro-wl: the air held over a step (Da1, Va1)', () => {
  for (const row of AIR_ROWS) {
    it(`${row.key}: with airEachStage and without, the vehicle and every debris piece within the fleet's bounds (measured: ${row.measured})`, { timeout: 120_000 }, () => {
      const each = fly(fleetRow(row.key), { airEachStage: true }).sim, held = fly(fleetRow(row.key), {}).sim;
      const within = (what: string, got: number, bound: number) =>
        expect.soft(Math.abs(got), `${what} (bound ${bound}; measured on this row: ${row.measured})`).toBeLessThanOrEqual(bound);
      // the vehicle
      expect(held.state.status, 'the status').toBe(each.state.status);
      expect(held.state.status, 'the row reaches orbit').toBe('orbit');
      expect.soft(held.events.map((e) => e.key), 'the event keys').toEqual(each.events.map((e) => e.key));
      apart[row.key] = dist(held.state.r, each.state.r);
      within('the end time, s', held.state.t - each.state.t, AIR.time);
      const speed = Math.hypot(each.state.v.x, each.state.v.y, each.state.v.z);
      const pull = MU_EARTH / (each.state.r.x ** 2 + each.state.r.y ** 2 + each.state.r.z ** 2);
      within('the end position, m (the end time\'s bound times the end speed, and 6 m)', apart[row.key], AIR.time * speed + AIR.apsis);
      within('the end velocity, m/s (the end time\'s bound times the field\'s pull, and 0.01 m/s)', dist(held.state.v, each.state.v), AIR.time * pull + 0.01);
      const a = elementsFromState(each.state.r, each.state.v), b = elementsFromState(held.state.r, held.state.v);
      within('the osculating perigee, m', b.periapsisAlt - a.periapsisAlt, AIR.apsis);
      within('the osculating apogee, m', b.apoapsisAlt - a.apoapsisAlt, AIR.apsis);
      // the debris
      expect(held.debris.map((d) => [d.id, d.name, d.outcome ?? null, d.alive]), 'every piece, its outcome')
        .toEqual(each.debris.map((d) => [d.id, d.name, d.outcome ?? null, d.alive]));
      let impacts = 0;
      each.debris.forEach((d, i) => {
        const e = held.debris[i];
        expect.soft(!!e.impact, `${d.name} (${d.id}): an impact point both ways or neither`).toBe(!!d.impact);
        if (!d.impact || !e.impact) return;
        impacts++;
        within(`${d.name} (${d.id}): the impact point apart, m`, along(d.impact, e.impact), AIR.impact);
        expect.soft(e.impact.t === undefined, `${d.name} (${d.id}): an impact time both ways or neither`).toBe(d.impact.t === undefined);
        if (d.impact.t !== undefined && e.impact.t !== undefined) within(`${d.name} (${d.id}): the impact time apart, s`, e.impact.t - d.impact.t, AIR.impactTime);
      });
      expect(impacts, 'the row has debris that comes down').toBeGreaterThan(0);
    });
  }

  it('live: on at least one row the two flights end more than 1e-6 m apart (an option that is ignored gives 0)', { timeout: 10_000 }, () => {
    expect(Object.keys(apart).length, 'the rows above were flown').toBe(AIR_ROWS.length);
    // measured: 7.0, 200, 0.67 and 0.85 m
    expect(Math.max(...Object.values(apart))).toBeGreaterThan(1e-6);
  });

  it('a sub-stepped flight asks the air at each stage: pointMassSubsteps 8, falcon9/leo/50 to T+490 s, the vehicle the same bit for bit both ways', { timeout: 120_000 }, () => {
    const a = newSim(fleetRow('falcon9/leo/50'), { headless: true, pointMassSubsteps: 8, airEachStage: true });
    const b = newSim(fleetRow('falcon9/leo/50'), { headless: true, pointMassSubsteps: 8 });
    // to T+500 s until the FAA's propellant (30 December 2026) put the cut-off before it: the coast after it is not sub-stepped
    let steps = 0, above = 0;
    while (!a.done && a.state.t < 490 - 1e-9 && steps++ < 1_000_000) {
      a.step(Math.min(a.suggestedDt(), 490 - a.state.t));
      b.step(Math.min(b.suggestedDt(), 490 - b.state.t));
      expect(b.state.t).toBe(a.state.t);
      expect(b.state.r).toEqual(a.state.r);
      expect(b.state.v).toEqual(a.state.v);
      expect(b.state.mass).toBe(a.state.mass);
      if (a.state.altitude >= 86e3) above++;
    }
    expect(a.state.t).toBeCloseTo(490, 9);
    expect(a.state.status, 'still powered or coasting in the air\'s reach, not done').not.toBe('failed');
    expect(above, 'steps flown at or above 86 km').toBeGreaterThan(100);
  });

  it('the six-DOF: falcon9/leo/50 to T+250 s, the position within 6 cm both ways (measured 1.94e-2 m; three times, rounded up) and not equal', { timeout: 120_000 }, () => {
    const dynamics: DynamicsConfig = { model: 'sixDof', wind: 'calm', seed: 20260919 };
    const until = (s: Simulation) => s.state.t >= 250;
    const each = fly(fleetRow('falcon9/leo/50', dynamics), { airEachStage: true }, until).sim;
    const held = fly(fleetRow('falcon9/leo/50', dynamics), {}, until).sim;
    expect(held.state.t).toBe(each.state.t);
    expect(each.state.t).toBeGreaterThanOrEqual(250);
    expect(held.state.status).toBe(each.state.status);
    const d = dist(held.state.r, each.state.r);
    // 1.35e-3 m until S20-LV's vehicle data: the second stage now lights 8 s after the separation, not 4, in the air
    // held over the step (above 86 km), and its first seconds under the attitude loop leave 2.6e-4 m/s between the two flights
    expect.soft(d, 'the position apart, m (measured 1.94e-2)').toBeLessThanOrEqual(0.06);
    expect.soft(d, 'live: the position apart, m').toBeGreaterThan(0);
  });
});
