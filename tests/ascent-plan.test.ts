/**
 * The ascent plan (src/physics/ascent-plan.ts) and what it is for: a staging that does not move the nose.
 *
 * Until December 2026 the closed loop planned on the burning stage alone, and the nose fell by 20° at the median before a
 * separation and rose again after it (docs/PHYSICS.md §5.1). `NoseWatch` measures that on a flight.
 */
import '../src/physics/flight-data';
import { describe, expect, it } from 'vitest';
import { VEHICLES, vehicleById } from '../src/data/vehicles';
import { apoapsisOf, burnAhead, flyPlan, planAscent, plannedPitch, speedAhead, timeFor, type PlanEnd, type PlanSegment, type PlanState, type PlanTarget } from '../src/physics/ascent-plan';
import { DEG, G0, MU_EARTH, R_EARTH } from '../src/physics/constants';
import { orbitById } from '../src/data/orbits';
import { siteById } from '../src/data/sites';
import { DEFAULT_FAILURE, DEFAULT_GUIDANCE, guidanceForVehicle } from '../src/physics/defaults';
import { burnProfile } from '../src/physics/explicit-guidance';
import { launchWindows } from '../src/physics/mission';
import { ellipseVelocityAt, pitchLimitOn } from '../src/physics/guidance';
import { designedPitchOver } from '../src/physics/ascent-design';
import { Simulation } from '../src/physics/simulation';
import { angleBetween, norm, slerpLimited, sub, turnLimited, v3, type Vec3 } from '../src/physics/vec3';
import { VehicleModel } from '../src/physics/vehicle';
import type { DesignSettings } from '../src/config/designed-ascent';
import type { VehicleSpec } from '../src/types';
import { ARCHITECTURE, LAUNCH_TIME, acceptanceFailures, allCases, caseKey, flyCase } from './fleet-harness';
import { NoseWatch, pitchAbove, type NoseSwing } from './nose-swing';

const dist = (a: Vec3, b: Vec3): number => norm(sub(a, b));
const target = (altitude: number): PlanTarget => ({ r: R_EARTH + altitude, at: () => ({ vz: 0, vh: Math.sqrt(MU_EARTH / (R_EARTH + altitude)) }) });
/** No speed ends the burn: it runs to the last segment's end. */
const BURN_OUT = (): number => 1e5;
/** A two-stage launcher's burn at T+100 s: a first stage near its cut-off, the gap, and a second stage of a quarter of its acceleration. */
const TWO_STAGES: readonly PlanSegment[] = [
  { a0: 22, ve: 3050, tb: 45, held: false }, { a0: 0, ve: 0, tb: 7, held: false }, { a0: 7.5, ve: 3410, tb: 380, held: false }];
const AT_100_S: PlanState = { r: R_EARTH + 35e3, vz: 700, vh: 1350 };

describe('the burn ahead', () => {
  it('gives the ideal speed of every stage left, strap-ons and fairing counted', () => {
    for (const spec of VEHICLES) {
      const vehicle = new VehicleModel(spec, spec.payloadLEO / 2);
      const burn = burnAhead(vehicle, 0, 0), given = speedAhead(burn, 0, Infinity);
      // The vehicle's own sum takes a stage with its strap-ons at one mean exhaust speed; the plan burns them out group by group.
      expect(given / vehicle.deltaVRemaining(), spec.id).toBeGreaterThan(0.93);
      expect(given / vehicle.deltaVRemaining(), spec.id).toBeLessThan(1.07);
    }
  });

  it('holds the acceleration limit, and tells how long a speed takes', () => {
    const vehicle = new VehicleModel(vehicleById('falcon9'), 8000), free = burnAhead(vehicle, 0, 0), held = burnAhead(vehicle, 0, 40);
    expect(free.some((g) => g.held)).toBe(false);
    const limited = held.filter((g) => g.held);
    expect(limited.length).toBeGreaterThan(0);
    for (const g of limited) expect(g.a0).toBe(40);
    // the same propellant, so the same speed, over a longer time
    expect(speedAhead(held, 0, Infinity)).toBeCloseTo(speedAhead(free, 0, Infinity), 3);
    expect(held.reduce((sum, g) => sum + g.tb, 0)).toBeGreaterThan(free.reduce((sum, g) => sum + g.tb, 0));
    for (const dv of [500, 3000, 7000]) expect(speedAhead(held, 0, timeFor(held, dv))).toBeCloseTo(dv, 3);
  });

  it('holds it only where the engines throttle, and no lower than they go', () => {
    const spec = structuredClone(vehicleById('falcon9')), of = (least?: number): PlanSegment[] => {
      spec.stages[1].engine.minThrottle = least;
      return burnAhead(new VehicleModel(spec, 2000), 0, 40);
    };
    const total = (b: readonly PlanSegment[]): number => speedAhead(b, 0, Infinity);
    // an engine that cannot be throttled ends its burn far over the limit
    const fixed = of(undefined).at(-1)!;
    expect(fixed.held).toBe(false);
    expect(fixed.a0 / (1 - fixed.tb * fixed.a0 / fixed.ve)).toBeGreaterThan(80);
    // one that goes to 60 % is held for a while, then climbs past the limit at 60 % of its thrust; the propellant gives the same speed
    const some = of(0.6);
    expect(some.at(-2)!.held).toBe(true);
    expect(some.at(-1)!.held).toBe(false);
    expect(some.at(-1)!.a0).toBeCloseTo(40, 9);
    expect(total(some)).toBeCloseTo(total(of(undefined)), 6);
    expect(total(of(0.1))).toBeCloseTo(total(of(undefined)), 6);
  });

  it('counts on the thrust the flight will have: engines shut down on the way, and a last stage held at half thrust', () => {
    // Apollo 11's S-II lost its centre engine by plan at 295 s of its burn, and shifted to a leaner, weaker mixture at 332 s.
    const second = burnAhead(new VehicleModel(vehicleById('saturnv506'), 45e3), 0, 0).filter((g) => g.a0 > 0).slice(2, 5);
    expect(second[0].tb).toBeCloseTo(294.9, 6);
    const before = second[0].a0 / (1 - second[0].tb * second[0].a0 / second[0].ve);
    expect(second[1].a0 / before).toBeCloseTo(4 / 5, 6);
    expect(second[1].tb).toBeCloseTo(332.32 - 294.9, 6);
    expect(second[2].ve).toBeCloseTo(427 * G0, 6);
    const whole = burnAhead(new VehicleModel(vehicleById('falcon9'), 8000), 0, 0), half = burnAhead(new VehicleModel(vehicleById('falcon9'), 8000), 0, 0, { share: 0.5 });
    expect(half.at(-1)!.tb).toBeCloseTo(2 * whole.at(-1)!.tb, 6);
    expect(half[0]).toEqual(whole[0]);
    // held from a time on, 100 s after the last stage lights: both walks have the full stretch, then the held one, with the same load
    const vehicle = new VehicleModel(vehicleById('falcon9'), 8000), lights = whole.slice(0, -1).reduce((t, g) => t + g.tb, 0);
    const late = burnAhead(vehicle, 0, 0, { share: 0.5, from: lights + 100 }), peg = burnProfile(vehicle, 0, { excludeWeakFinal: false, maxAccel: 0, last: { share: 0.5, from: lights + 100 } })!;
    for (const burn of [late, peg]) {
      expect(burn.at(-2)!.tb).toBeCloseTo(100, 6);
      expect(burn.at(-1)!.tb).toBeCloseTo(2 * (whole.at(-1)!.tb - 100), 6);
    }
  });
});

describe('the burn ahead, where something is still to happen', () => {
  /** A launcher just off the pad: its core lit, and the strap-ons that are lit there. */
  const lit = (spec: VehicleSpec, payload: number): VehicleModel => {
    const vehicle = new VehicleModel(spec, payload), core = vehicle.stages[0];
    vehicle.igniteStage(core, 0);
    for (const b of core.boosters) if (!b.spec.igniteAt) vehicle.igniteBooster(b, 0);
    return vehicle;
  };
  /** When each stretch of the burn ends, s from now. */
  const ends = (burn: readonly PlanSegment[]): number[] => burn.reduce<number[]>((out, g) => [...out, (out.at(-1) ?? 0) + g.tb], []);
  /** How long the stages burn before the first gap, s. */
  const toGap = (burn: readonly PlanSegment[]): number => ends(burn)[burn.findIndex((g) => g.a0 === 0) - 1];

  it('does not change when the fairing goes, on the first stage or later', () => {
    for (const id of ['atlasv551', 'falcon9']) {
      const vehicle = new VehicleModel(vehicleById(id), 5000), before = burnAhead(vehicle, 0, 0);
      vehicle.fairingAttached = false;
      expect(burnAhead(vehicle, 0, 0), id).toEqual(before);
    }
  });

  it('counts a commanded cut-off from lift-off, for a stage not lit yet too', () => {
    const spec = structuredClone(vehicleById('longmarch3be'));
    spec.stages[1].cutoffAt = 260;
    const burn = burnAhead(lit(spec, 5000), 0, 0), gaps = burn.flatMap((g, i) => (g.a0 === 0 ? [i] : []));
    expect(ends(burn)[gaps[1] - 1]).toBeCloseTo(260, 6);
  });

  it('lights strap-ons when they are lit, and lets them go with a core that runs dry first', () => {
    const spec = structuredClone(vehicleById('pslvxl'));
    spec.stages[0].boosters![1].igniteAt = 100;
    const own = burnAhead(lit(vehicleById('pslvxl'), 1000), 0, 0), late = burnAhead(lit(spec, 1000), 0, 0);
    expect(ends(own).some((t) => Math.abs(t - 25) < 1e-6)).toBe(true);
    const at = ends(late).findIndex((t) => Math.abs(t - 100) < 1e-6);
    expect(at).toBeGreaterThanOrEqual(0);
    // more thrust from there, until the core's own burnout and no longer, though the pair has 40 s left to burn
    expect(late[at + 1].a0).toBeGreaterThan(late[at].a0 / (1 - late[at].tb * late[at].a0 / late[at].ve));
    expect(toGap(late)).toBeCloseTo(toGap(own), 6);
    expect(toGap(late)).toBeLessThan(115);
  });

  it('cuts a group of strap-ons off by its clock, its load left in it', () => {
    const spec = structuredClone(vehicleById('longmarch3be')), group = spec.stages[0].boosters![0];
    group.thrustSteps = [{ t: 90, level: 0 }];
    expect(ends(burnAhead(lit(spec, 5000), 0, 0))[0]).toBeCloseTo(90, 6);
  });

  it('flies a core\'s programme as the engine does: strap-ons and core dry when they are, whenever it is asked', () => {
    // Angara-A5 burnt step by step on the clock, no throttle but its own programme's
    const vehicle = lit(vehicleById('angaraa5'), 2600), [core] = vehicle.stages, [group] = core.boosters, dt = 0.05;
    const asked: { t: number; out: number; dry: number; pegDry?: number }[] = [];
    let out = NaN, dry = NaN;
    for (let i = 0; Number.isNaN(dry); i++) {
      const t = i * dt;
      if (i > 60 / dt && i % (30 / dt) === 0) {
        const burn = burnAhead(vehicle, t, 0), at = ends(burn), peg = burnProfile(vehicle, t, { excludeWeakFinal: false, maxAccel: 0 });
        // the strap-ons' last stretch is the last whose thrust falls by more than the core's own programme takes away
        asked.push({ t, out: t + at[2], dry: t + toGap(burn), ...(peg ? { pegDry: t + peg.slice(0, peg.findIndex((g) => g.kind === 'coast')).reduce((sum, g) => sum + g.tb, 0) } : {}) });
      }
      const used = vehicle.consume(t, 1, dt);
      if (used.boosterBurnout.length) out = t + dt;
      if (group.attached && group.burnedOut && t + dt >= group.burnoutTime + group.spec.sepDelay!) vehicle.jettisonBooster(group, t + dt);
      if (used.coreBurnout) dry = t + dt;
    }
    expect(out).toBeCloseTo(209.1, 0);
    // within a second: the plan has no start-up and burns the tail-off's propellant at the level before it
    for (const a of asked) {
      if (a.t < out) expect(Math.abs(a.out - out), `strap-ons, asked at T+${a.t} s`).toBeLessThan(1);
      expect(Math.abs(a.dry - dry), `core, asked at T+${a.t} s`).toBeLessThan(1);
      if (a.t > out) expect(a.pegDry, `both walks at T+${a.t} s`).toBeCloseTo(a.dry, 9);
    }
    expect(asked.filter((a) => a.pegDry !== undefined).length).toBeGreaterThan(2);
  });

  it('lets a drop tank go when it is empty, and gives the Δv the vehicle counts', () => {
    const vehicle = lit(vehicleById('angaraa5'), 2600), [core, upper, kick] = vehicle.stages;
    vehicle.separateStage(core, 0);
    vehicle.separateStage(upper, 0);
    vehicle.jettisonFairing();
    vehicle.igniteStage(kick, 0);
    const burn = burnAhead(vehicle, 0, 0), peg = burnProfile(vehicle, 0, { excludeWeakFinal: false, maxAccel: 0 })!;
    expect(burn).toHaveLength(2);
    // a tonne lighter where the second stretch begins
    expect(burn[1].a0).toBeGreaterThan(burn[0].a0 / (1 - burn[0].tb * burn[0].a0 / burn[0].ve) * 1.05);
    expect(speedAhead(burn, 0, Infinity)).toBeCloseTo(vehicle.deltaVRemaining(), 6);
    expect(peg.map((g) => g.a0)).toEqual(burn.map((g) => g.a0));
    expect(peg.map((g) => g.tb)).toEqual(burn.map((g) => g.tb));
  });

  it('counts a staging gap down as it is flown, as PEG and IGM do', () => {
    const vehicle = lit(vehicleById('h2a202'), 4000), [core, second] = vehicle.stages;
    const part = second.spec.sepDelay!, light = second.spec.ignitionDelay!;
    for (const b of core.boosters) b.attached = false;
    vehicle.cutoffStage(core, 300);
    const gaps = (t: number): number[] => [burnAhead(vehicle, t, 0)[0].tb, burnProfile(vehicle, t, { excludeWeakFinal: false, maxAccel: 0 })![0].tb];
    for (const gap of gaps(300)) expect(gap).toBeCloseTo(part + light, 9);
    for (const gap of gaps(303)) expect(gap).toBeCloseTo(part + light - 3, 9);
    vehicle.separateStage(core, 300 + part);
    for (const gap of gaps(300 + part)) expect(gap).toBeCloseTo(light, 9);
    for (const gap of gaps(300 + part + 4)) expect(gap).toBeCloseTo(light - 4, 9);
  });

  // The Zefiro 9 burns out with 45 m/s of its tail-off still to give. The plan made then counted them as nothing and asked them of the AVUM+, a minute more of its
  // burn. A stage let go after a second or two takes the end of its tail-off with it, and that is not counted either.
  it.each([['vegac', 2, 40], ['vegac', 0, 15], ['pslvxl', 0, 10], ['pslvxl', 2, 15]] as const)('%s, stage %i: counts the tail-off of a solid motor as the flight has it, in the staging gap', (id, index, least) => {
    const vehicle = new VehicleModel(vehicleById(id), 1500), stage = vehicle.stages[index], { sepDelay = 2, ignitionDelay = 2 } = vehicle.stages[index + 1].spec, dt = 0.01;
    for (const below of vehicle.stages.slice(0, index)) vehicle.separateStage(below, 0);
    for (const b of stage.boosters) b.attached = false;
    vehicle.jettisonFairing();
    vehicle.igniteStage(stage, 0);
    stage.propellant *= 0.05;
    let t = 0, given = 0;
    const step = (): void => { given += vehicle.thrust(t, 0, 1, dt).thrust / vehicle.totalMass() * dt; vehicle.consume(t, 1, dt); t += dt; };
    const ahead = (): number => speedAhead(burnAhead(vehicle, t, 0), 0, Infinity);
    /** When the stage above lights, s from now. */
    const lights = (): number => { const burn = burnAhead(vehicle, t, 0); return ends(burn)[burn.findIndex((g) => g.a0 === 0)]; };
    while (!stage.burnedOut) step();
    const atBurnOut = ahead();
    given = 0;
    while (t < stage.cutoffTime + sepDelay - dt / 2) {
      expect(lights()).toBeCloseTo(stage.cutoffTime + sepDelay + ignitionDelay - t, 6);
      expect(Math.abs(ahead() + given - atBurnOut), `${(t - stage.cutoffTime).toFixed(2)} s after the burn-out`).toBeLessThan(1);
      step();
    }
    vehicle.separateStage(stage, t);
    expect(given).toBeGreaterThan(least);
    expect(Math.abs(ahead() + given - atBurnOut)).toBeLessThan(1);
  });
});

describe('the ascent plan', () => {
  const min = -15 * DEG, max = 35 * DEG;

  it('flies a vacuum burn as the rocket equation and free fall have it', () => {
    // level over a burn too short for the horizon to turn: the speed gained is the ideal one, the climb rate lost is gravity's less the centrifugal share
    const from: PlanState = { r: R_EARTH + 200e3, vz: 0, vh: 3000 }, burn: PlanSegment[] = [{ a0: 10, ve: 3400, tb: 20, held: false }];
    const end = flyPlan(from, burn, { p0: 0, p1: 0, span: 20, min: -1, max: 1 }, BURN_OUT);
    const dv = 3400 * -Math.log(1 - 20 * 10 / 3400), fall = (MU_EARTH / from.r - (3000 + dv / 2) ** 2) / from.r * 20;
    // and a sinking stack gains a little forward speed, its angular momentum kept
    expect(end.vh - from.vh - dv).toBeGreaterThan(0);
    expect(end.vh - from.vh - dv).toBeLessThan(1);
    expect(end.vz).toBeGreaterThan(-fall);
    expect(end.vz + fall).toBeLessThan(3);
    expect(end.t).toBeCloseTo(20, 9);
    expect(apoapsisOf({ r: target(200e3).r, ...target(200e3).at(0) })).toBeCloseTo(200e3, 0);
  });

  it('knows the lowest point it falls back to, and that a plan which only climbs has none', () => {
    const coast = (vz: number, tb: number): PlanEnd => flyPlan({ r: R_EARTH + 70e3, vz, vh: 2000 }, [{ a0: 0, ve: 0, tb, held: false }], { p0: 0, p1: 0, span: tb, min, max }, BURN_OUT);
    expect(coast(500, 40).low).toBe(Infinity);
    const fallen = coast(500, 180);
    expect(fallen.low).toBe(fallen.r);
    expect(fallen.lowSpeed).toBe(fallen.vh);
    // a second climb leaves the low point where it was
    const saved = flyPlan({ r: R_EARTH + 70e3, vz: -100, vh: 2000 }, [{ a0: 15, ve: 3400, tb: 60, held: false }], { p0: 90 * DEG, p1: 90 * DEG, span: 60, min, max: 90 * DEG }, BURN_OUT);
    expect(saved.vz).toBeGreaterThan(0);
    expect(saved.low - R_EARTH).toBeGreaterThan(65e3);
    expect(saved.low - R_EARTH).toBeLessThan(70e3);
    expect(saved.low).toBeLessThan(saved.r);
  });

  it('brings two unlike stages to the height and the climb rate asked for', () => {
    const plan = planAscent(100, AT_100_S, TWO_STAGES, target(200e3), min, max);
    expect(plan.end.short).toBe(0);
    expect(Math.abs(plan.end.r - R_EARTH - 200e3)).toBeLessThan(200);
    expect(Math.abs(plan.end.vz)).toBeLessThan(2);
  });

  it('keeps to its line: planned again as the stages burn, through the separation, the nose turns on without a step', () => {
    let plan = planAscent(100, AT_100_S, TWO_STAGES, target(200e3), min, max), state = AT_100_S, burn = [...TWO_STAGES];
    const nose = [plannedPitch(plan, 100)];
    for (let t = 101; t <= 220; t++) {
      // a second of the plan's own flight
      const line = { ...plan.line, span: Math.max(1, plan.line.span) }, first: PlanSegment[] = [];
      let left = 1;
      while (left > 1e-9) {
        const g = burn[0], tb = Math.min(left, g.tb);
        first.push({ ...g, tb });
        burn = tb < g.tb ? [{ ...g, a0: g.a0 / (1 - tb * g.a0 / (g.ve || Infinity)), tb: g.tb - tb }, ...burn.slice(1)] : burn.slice(1);
        left -= tb;
      }
      const { r, vz, vh } = flyPlan(state, first, line, BURN_OUT);
      state = { r, vz, vh };
      plan = planAscent(t, state, burn, target(200e3), min, max, plan);
      nose.push(plannedPitch(plan, t));
    }
    for (let i = 1; i < nose.length; i++) expect(Math.abs(nose[i] - nose[i - 1]) / DEG, `T+${100 + i} s`).toBeLessThan(0.3);
  });

  it('finds the way from any line it is given: a plan gone astray is looked for afresh', () => {
    const good = planAscent(100, AT_100_S, TWO_STAGES, target(200e3), min, max);
    // the nose straight up, then far down: a line that ends hundreds of kilometres off
    const astray = { ...good, line: { ...good.line, p0: max, p1: -2 }, sought: 0 };
    const found = planAscent(100, AT_100_S, TWO_STAGES, target(200e3), min, max, astray);
    expect(Math.abs(found.end.r - R_EARTH - 200e3)).toBeLessThan(5e3);
    expect(plannedPitch(found, 100) / DEG).toBeCloseTo(plannedPitch(good, 100) / DEG, 0);
  });

  // Vega-C at T+285 s with 1.5 t for 650 km, its Zefiro 9 burning for another 93 s: the plan in hand comes to end 5 km under its height, just past what counts as
  // lost. The best of the lines looked for afresh ended nearer and began 17° higher; the nose rose by 8.5° for it and came down again.
  it('does not throw the nose about for a plan that is only just lost', () => {
    const line = { p0: -0.0352, p1: -0.9419, span: 218.6, min: -15 * DEG, max: 35 * DEG }, from: PlanState = { r: 6593713, vz: 978.6, vh: 4746.04 }, nose = -0.0372, rate = 1 * DEG;
    const burn: PlanSegment[] = [{ a0: 20.3446, ve: 2901.8, tb: 92.706, held: false }, { a0: 0, ve: 0, tb: 42, held: false }, { a0: 0.81252, ve: 3096.9, tb: 947, held: false }];
    const before = { t0: 283.834, line, turn: 7.165e-4, end: { r: 6649347, vz: 1.26, vh: 7739.7, t: 218.6, short: 0, turned: 0.22858, low: Infinity, lowSpeed: 0 }, sought: 93.2, miss: 0.96 };
    const plan = planAscent(284.834, from, burn, target(276e3), line.min, line.max, before, nose, rate);
    expect(plan.sought).toBe(284.834); // it was lost, and another looked for
    expect(plan.miss).toBeLessThan(2);
    expect(Math.abs(plannedPitch(plan, 284.834) - plannedPitch(before, 284.834)) / DEG).toBeLessThan(3);
    // with none in hand the search is free to
    const fresh = planAscent(284.834, from, burn, target(276e3), line.min, line.max, undefined, nose, rate);
    expect(fresh.miss).toBeLessThan(0.5);
    expect((plannedPitch(fresh, 284.834) - plannedPitch(before, 284.834)) / DEG).toBeGreaterThan(10);
  });

  // Vega-C from T+140 s with 2 t for a sun-synchronous orbit. Its Zefiro 9 only just had the orbit; the first plan that needed the AVUM+, 42 s after it and
  // at a twentieth of its acceleration, stretched the line over the wait, needed more of the AVUM+ for that, and ended 800 km too high.
  it('keeps its turn when the burn comes to end on a weak stage beyond a coast', () => {
    const from: PlanState = { r: R_EARTH + 63e3, vz: 770, vh: 1700 }, wait = (tb: number): PlanSegment => ({ a0: 0, ve: 0, tb, held: false });
    const burn = (third: number): PlanSegment[] => [{ a0: 23.5, ve: 2878, tb: 90, held: false }, wait(33), { a0: 17.9, ve: 2902, tb: third, held: false }, wait(42), { a0: 0.7, ve: 3097, tb: 900, held: false }];
    const plenty = planAscent(140, from, burn(120), target(200e3), min, max), third = plenty.line.span - 123;
    expect(plenty.miss).toBeLessThan(0.01);
    for (const short of [0.2, 1]) {
      const plan = planAscent(140, from, burn(third - short), target(200e3), min, max, plenty);
      expect(plan.miss, `${short} s short`).toBeLessThan(0.1);
      expect(plan.end.short).toBe(0);
      expect(Math.abs(plannedPitch(plan, 140) - plannedPitch(plenty, 140)) / DEG, `${short} s short`).toBeLessThan(1);
    }
    // and looked for with no plan before it
    for (const short of [0.2, 1, 5]) expect(planAscent(140, from, burn(third - short), target(200e3), min, max).miss, `${short} s short, afresh`).toBeLessThan(0.1);
  });

  // Electron at its first stage's cut-off with 285 kg for 180 × 500 km, a dispersed flight (seed 1, run 9). Its second stage just lacks the orbit and the kick
  // stage, at 0.35 m/s², has to end the climb. Of the lines looked for afresh one came to the height by way of the ground: the nose went from 29° to 15° below
  // the horizon and the flight was lost.
  it('takes no way to the orbit that sinks through the air', () => {
    const line = { p0: 0.527969, p1: -0.203312, span: 435.506, min: -15 * DEG, max: 60 * DEG }, from: PlanState = { r: 6443336.4, vz: 1060.1435, vh: 2536.451 }, nose = 0.454776, rate = 1 * DEG;
    const burn: PlanSegment[] = [{ a0: 0, ve: 0, tb: 7, held: false }, { a0: 7.17517, ve: 3354.511, tb: 234, held: false }, { a0: 12.415619, ve: 3354.511, tb: 165.15939, held: false },
      { a0: 0, ve: 0, tb: 7, held: false }, { a0: 0.3487104, ve: 3140.7935, tb: 519.62757, held: false }];
    const before = { t0: 153.71, line, turn: 3.883891e-4, end: { r: 6557951.7, vz: 0.037, vh: 7796.12, t: 435.538, short: 0, turned: 0.310945, low: 6557953.4, lowSpeed: 7792.39 }, sought: 101.45, miss: 0.0014 };
    const plan = planAscent(154.71758, from, burn, target(180e3), line.min, line.max, before, nose, rate);
    expect(plan.sought).toBe(154.71758); // the one in hand was lost, and another looked for
    expect(plan.miss).toBeLessThan(0.1);
    expect(plan.end.low).toBeGreaterThan(R_EARTH + 170e3);
    expect(Math.abs(plannedPitch(plan, 154.71758) - plannedPitch(before, 154.71758)) / DEG).toBeLessThan(2);
  });

  it('counts on the nose being swung no faster than it is: a plan from far off its line still arrives', () => {
    const rate = 1 * DEG, nose = 5 * DEG, free = planAscent(100, AT_100_S, TWO_STAGES, target(200e3), min, max);
    expect(Math.abs(plannedPitch(free, 100) - nose)).toBeGreaterThan(20 * DEG);
    // the plan that does not know it ends 60 km low, sinking; the one that does, on its height
    const blind = flyPlan(AT_100_S, TWO_STAGES, { ...free.line, nose, rate }, () => target(200e3).at(0).vh);
    expect(blind.r - R_EARTH).toBeLessThan(150e3);
    expect(blind.vz).toBeLessThan(-100);
    const held = planAscent(100, AT_100_S, TWO_STAGES, target(200e3), min, max, undefined, nose, rate);
    expect(Math.abs(held.end.r - R_EARTH - 200e3)).toBeLessThan(5e3);
    expect(Math.abs(held.end.vz)).toBeLessThan(2);
  });

  it('leaves a line whose two ends lie past the same limit', () => {
    // sinking at 60 m/s near orbital speed, the height out of reach: the nose down makes it worse, and the plan before asked for that
    const from: PlanState = { r: R_EARTH + 135e3, vz: -60, vh: 7300 }, burn: PlanSegment[] = [{ a0: 40, ve: 3400, tb: 40, held: true }];
    const down = planAscent(400, from, burn, target(200e3), min, max);
    const pinned = { ...down, line: { ...down.line, p0: -45 * DEG, p1: -45 * DEG }, sought: 400 };
    const plan = planAscent(401, from, burn, target(200e3), min, max, pinned);
    expect(plan.end.vz).toBeGreaterThan(flyPlan(from, burn, pinned.line, () => target(200e3).at(0).vh).vz + 30);
  });

  it('meets a suborbital ellipse at the height it gets to', () => {
    // Mercury-Redstone 3: cut off at 60 km on an ellipse that passes 150 km at another speed and another climb
    const a = (R_EARTH - 6214e3 + R_EARTH + 187.5e3) / 2, e = (187.5e3 + 6214e3) / (2 * a), p = a * (1 - e * e);
    const from: PlanState = { r: R_EARTH + 30e3, vz: 900, vh: 1000 }, burn: PlanSegment[] = [{ a0: 25, ve: 2450, tb: 60, held: false }];
    const at = (r: number): { vz: number; vh: number } => { const v = ellipseVelocityAt(r, { a, p }); return { vz: v.radial, vh: v.horizontal }; };
    const plan = planAscent(100, from, burn, { r: R_EARTH + 150e3, off: 150e3, at }, -15 * DEG, 80 * DEG);
    expect(plan.end.short).toBe(0);
    expect(plan.end.r - R_EARTH).toBeLessThan(100e3);
    expect(Math.abs(plan.end.vz - at(plan.end.r).vz)).toBeLessThan(5);
  });

  it('hands a kick stage of 0.07 g a climbing arc', () => {
    const burn: PlanSegment[] = [{ a0: 8, ve: 3200, tb: 200, held: false }, { a0: 0, ve: 0, tb: 10, held: false }, { a0: 0.07 * G0, ve: 3200, tb: 2500, held: false }];
    const from: PlanState = { r: R_EARTH + 130e3, vz: 500, vh: 5300 };
    const plan = planAscent(300, from, burn, target(200e3), min, max);
    expect(Math.abs(plan.end.r - R_EARTH - 200e3)).toBeLessThan(5e3);
    const handed = flyPlan(from, burn.slice(0, 2), plan.line, BURN_OUT);
    expect(handed.vz).toBeGreaterThan(50);
  });
});

describe('the turn of a stack that has lost an engine', () => {
  const F9 = 'falcon9';
  const onPad = (id: string): VehicleModel => { const v = new VehicleModel(vehicleById(id), 10_000); v.igniteStage(v.stages[0], -10); return v; };

  it('knows the share its climb has left, and does not count an engine shut down as planned', () => {
    const v = onPad(F9), st = v.stages[0], whole = v.thrust(0, 101_325, 1).thrust, weight = v.totalMass() * G0;
    expect(v.climbShare(whole, 101_325)).toBeUndefined();
    st.engineFraction = 8 / 9;
    const left = v.thrust(0, 101_325, 1).thrust, share = v.climbShare(left, 101_325)!;
    expect(left).toBeCloseTo(whole * 8 / 9, 0);
    // an engine fewer is a ninth of the thrust and two fifths of the climb
    expect(share).toBeCloseTo((left - weight) / (whole - weight), 6);
    expect(share).toBeGreaterThan(0.55);
    expect(share).toBeLessThan(0.7);
    // less thrust than weight: no turn at all
    st.engineFraction = 3 / 9;
    expect(v.climbShare(v.thrust(0, 101_325, 1).thrust, 101_325)).toBe(0);
    const apollo = new VehicleModel(vehicleById('saturnv506'), 40_000), sic = apollo.stages[0], events = sic.spec.engineEvents!;
    apollo.igniteStage(sic, -10);
    sic.engineFraction = 4 / 5;
    sic.engineEventsDone = events.findIndex((e) => e.shutdown?.length) + 1;
    expect(apollo.climbShare(3e7, 0)).toBeUndefined();
    expect(apollo.enginesLeft()).toBeUndefined();
    // one more, failed: three left of the four that should run
    sic.engineFraction = 3 / 5;
    expect(apollo.enginesLeft()).toBeCloseTo(3 / 4, 9);
    sic.engineFraction = 4 / 5;
    sic.engineEventsDone = 0;
    expect(apollo.climbShare(3e7, 0)).toBeLessThan(1);
  });

  it('may hold the nose as high as the engines left need to lift what all of them do at the limit, and no higher than 60°', () => {
    expect(pitchLimitOn(1, 35)).toBeCloseTo(35, 9);
    expect(Math.sin(pitchLimitOn(8 / 9, 35) * DEG) * 8 / 9).toBeCloseTo(Math.sin(35 * DEG), 9);
    expect(pitchLimitOn(1 / 2, 15)).toBeCloseTo(31.17, 2);
    expect(pitchLimitOn(1 / 2, 35)).toBe(60);
    expect(pitchLimitOn(0, 35)).toBe(60);
    // a designed ascent's own is not lowered
    expect(pitchLimitOn(1 / 2, 60)).toBe(60);
  });

  // Falcon 9's first two ended in the sea with a pitch floor that fell at the whole stack's rate. H3 and Long March 5 have two engines and are left with
  // one: held at 35°, H3 sank from 71 km with 8.9 km/s unused. After T+100 s its plan still ended at the height, by way of 50 km, where the air
  // presses the nose down.
  it.each([[F9, 3], [F9, 10], [F9, 30], ['h3', 60], ['h3', 90], ['h3', 100], ['longmarch5', 90]] as const)('brings %s and half its rated payload to orbit with an engine out at T+%i s', (id, time) => {
    const c = allCases().find((x) => caseKey(x) === `${id}/leo/50`)!;
    const sim = new Simulation({ vehicleId: id, satelliteId: 'cubesats', siteId: c.site, orbit: orbitById('leo'), launchTime: LAUNCH_TIME, guidance: guidanceForVehicle(vehicleById(id)), guidanceResolved: true,
      failure: { ...DEFAULT_FAILURE, mode: 'engineOut', time, stage: 0 }, boosterRecovery: false, payloadMassOverride: c.mass, dynamics: { model: 'pointMass', wind: 'calm', seed: 1 } }, { headless: true });
    let guard = 0;
    while (!sim.done && (sim.state.t < 60 || sim.state.status === 'ascent') && guard++ < 1e6) sim.step(sim.suggestedDt());
    expect(sim.events.some((e) => e.key === 'evt.parkingOrbit'), sim.events.map((e) => e.key).join(' ')).toBe(true);
    expect(sim.vehicle.deltaVRemaining()).toBeGreaterThan(1000);
  }, 60_000);

  // Sinking at 73 km with an engine out, H3 has no way on that does not go lower: with every such line refused its nose stayed at 35° and both were lost.
  it.each([[1800, 95], [2700, 97]] as const)('brings H3 with %i kg to orbit with an engine out at T+%i s, by way of 73 km', (payload, time) => {
    const sim = new Simulation({ vehicleId: 'h3', satelliteId: 'cubesats', siteId: 'tanegashima', orbit: orbitById('leo'), launchTime: LAUNCH_TIME, guidance: guidanceForVehicle(vehicleById('h3')), guidanceResolved: true,
      failure: { ...DEFAULT_FAILURE, mode: 'engineOut', time, stage: 0 }, boosterRecovery: false, payloadMassOverride: payload, dynamics: { model: 'pointMass', wind: 'calm', seed: 1 } }, { headless: true });
    let guard = 0;
    while (!sim.done && (sim.state.t < 60 || sim.state.status === 'ascent') && guard++ < 1e6) sim.step(sim.suggestedDt());
    expect(sim.events.some((e) => e.key === 'evt.parkingOrbit'), sim.events.map((e) => e.key).join(' ')).toBe(true);
  }, 60_000);

  it('does not take a kick stage with more in it down through the air, though the plan is first made at 20 km', () => {
    // An Electron with 35 kg in the kick stage and 304 kg: the first line sank to 22 km, those after it to 59 and 67, and it was lost where 303 kg reached orbit.
    // On its thrust of before 2027-01-02, with which that was found: with today's its plan sinks at no payload tried
    const spec = structuredClone(vehicleById('electron')), [first, second, kick] = spec.stages;
    spec.id = 'custom-kick'; kick.propellantMass = 35; kick.engine.ispVac = 320;
    Object.assign(first.engine, { thrustSL: 24910, thrustVac: 27470, ispSL: 282, ispVac: 311 });
    second.engineEvents = [[0, 17900, 12500], [234, 15100, 10500]].map(([t, thrustVac, thrustSL]) => ({ t, mixture: { thrustVac, thrustSL, ispVac: 343, ispSL: 260 } }));
    spec.boostThrottle = [[0, 0.77], [20, 0.77], [40, 0.78], [60, 0.79], [80, 0.795], [100, 0.78], [110, 0.755], [120, 0.72], [130, 0.67], [140, 0.625], [150, 0.58]];
    const sim = new Simulation({ vehicleId: spec.id, vehicleSpec: spec, satelliteId: 'cubesats', siteId: 'mahia', orbit: { ...orbitById('custom'), raanMode: 'free', perigee: 180e3, apogee: 500e3, inclination: 52 }, launchTime: LAUNCH_TIME,
      guidance: guidanceForVehicle(vehicleById('electron'), undefined, 'pointMass', 304), guidanceResolved: true, failure: DEFAULT_FAILURE, boosterRecovery: false, payloadMassOverride: 304, dynamics: { model: 'pointMass', wind: 'calm', seed: 1 } }, { headless: true });
    let guard = 0;
    while (!sim.done && sim.state.t < 1800 && guard++ < 1e6) {
      sim.step(sim.suggestedDt());
      if (sim.state.t > 200) expect(sim.state.altitude).toBeGreaterThan(100e3);
    }
    expect(sim.state.elements.periapsisAlt).toBeGreaterThan(150e3);
  }, 60_000);
});

describe('the nose at a separation', () => {
  const swings = (key: string, design?: DesignSettings): NoseSwing[] => {
    const c = allCases().find((x) => caseKey(x) === key)!;
    let watch: NoseWatch | undefined;
    const sim = flyCase(c, undefined, { model: 'pointMass', wind: 'calm', seed: 1 }, (s) => (watch ??= new NoseWatch(s)).sample(), design);
    expect(sim.state.status, key).not.toBe('failed');
    return watch!.swings();
  };
  const largest = (s: readonly NoseSwing[]): number => Math.max(0, ...s.map((x) => x.deg));

  // 3.6° on Soyuz-2.1a and 6 to 39° on the others with the law before the plan; Proton-M and Angara-A5 at the payload they
  // fly to a transfer orbit. A nose that only rises counts nothing here: Soyuz-2.1b's did, below.
  it.each(VEHICLES.filter((v) => v.sites.length > 0).map((v) => v.id))('%s: does not fall and rise again by more than 5° on its own guidance', (id) => {
    const seen = swings(id === 'protonm' || id === 'angaraa5' ? `${id}/gto/50` : `${id}/leo/50`);
    expect(largest(seen), JSON.stringify(seen)).toBeLessThan(5);
  }, 60_000);

  // The Zefiro 9 just has these two orbits, or just lacks them, and in the middle of its burn the plan comes to end on the AVUM+. With the coasts and masses of
  // Vega-C's manual on the plan as it was before, it was lost there for up to a minute: the nose swung by 3.9 and 15.5°, and the second never reached its orbit.
  it.each(['vegac/iss/90', 'vegac/sso/90'])('%s: nor when its last solid falls short of the orbit', (key) => {
    const seen = swings(key);
    expect(largest(seen), JSON.stringify(seen)).toBeLessThan(2); // 0.0° now
  }, 60_000);

  // With 1.5 t the Zefiro 9 leaves the AVUM+ the last 74 m/s, and the plan has to know what the burnt-out motor still gives. With neither that counted nor the turn
  // charged for, the plan was lost at the burn-out and turned the nose up by 16° and down again before the AVUM+ lit, with no thrust at all; with the turn charged
  // for alone, by 1.1°; now 0.5°. That is no fall and rise, which is what is counted above.
  it('of Vega-C does not rise and sink again while it waits for the AVUM+', () => {
    let lowest = 90, rise = 0;
    const sim = new Simulation({ vehicleId: 'vegac', satelliteId: 'cubesats', siteId: 'kourou', orbit: { ...orbitById('custom'), perigee: 600e3, apogee: 600e3, inclination: 97.8, argPerigee: 0, raanMode: 'free' }, launchTime: LAUNCH_TIME,
      guidance: { ...guidanceForVehicle(vehicleById('vegac')), ...designedPitchOver(DEFAULT_GUIDANCE, 13.2, 'vegac'), parkingAltitude: 276e3, design: { handoverQ: 500 } }, guidanceResolved: true,
      failure: { ...DEFAULT_FAILURE }, boosterRecovery: false, payloadMassOverride: 1500, dynamics: { model: 'pointMass', wind: 'calm', seed: 1, explicitGuidance: { law: 'peg', cycleS: 4 } } }, { headless: true });
    const avum = sim.vehicle.stages[3];
    while (!sim.done && !avum.ignited) {
      sim.step(sim.suggestedDt());
      if (sim.state.t < 200) continue;
      const pitch = pitchAbove(sim.state.dir, sim.state.r);
      lowest = Math.min(lowest, pitch);
      rise = Math.max(rise, pitch - lowest);
    }
    expect(sim.state.status).toBe('ascent');
    expect(rise).toBeLessThan(1);
  }, 30_000);

  // Soyuz-2.1b's nose rose by 24° in the half minute after its core parted, from 11° to the pitch limit, while the core flew the
  // programme fitted to Soyuz-2.1a's crews; the plan flies the core now, and it rises by 0.0 to 0.5°. So it does on Soyuz-2.1a with any payload but a
  // crew or a Progress, where it rose by 21.5° with 90 % of its payload. Those two rows end short of their orbit, before as after: Blok I lights once.
  it.each(['soyuz21b/leo/25', 'soyuz21b/leo/50', 'soyuz21b/iss/50', 'soyuz21b/gto/50', 'soyuz21b/gto/90', 'soyuz21a/leo/50', 'soyuz21a/leo/90'])('%s: does not lift it after the core has gone', (key) => {
    const c = allCases().find((x) => caseKey(x) === key)!;
    let lowest = 90, rise = 0;
    const sim = flyCase(c, undefined, { model: 'pointMass', wind: 'calm', seed: 1 }, ({ state: s }) => {
      if (s.t < 130 || s.t > 340) return;
      const pitch = pitchAbove(s.dir, s.r);
      lowest = Math.min(lowest, pitch);
      rise = Math.max(rise, pitch - lowest);
    });
    if (!ARCHITECTURE[key]) expect(acceptanceFailures(sim, c)).toEqual([]);
    expect(rise).toBeLessThan(2);
  }, 60_000);

  // What the search finds for each. The gravity turn of a designed ascent once ended at its own hand-over, 500 Pa, and the nose
  // fell and rose by 18° at the median, 51° at the most, before PEG had it. H-IIA and H3 leave on another heading than their plane's and turn it by up to
  // 100° on the way (`turnLimited`). H-IIA straight to 420 km rose by 10° from the vehicle's own pitch limit, 36°, when PEG took over; allowed as much as
  // PEG is before that, PSLV-XL rose by 24°, on a plan that did not know its coast. Vega-C, held to the published height at its first
  // stage's separation, rose by 10° while it lit each solid as soon as the last was out, by 5° with the coasts of its manual and by 4° with its masses too (docs/PHYSICS.md §5.3).
  it.each([
    ['h2a202/leo/50', 5, { parkingAltitude: 500e3 }, { direct: true, azimuthDeg: 93 }, 5],
    ['h2a202/iss/50', 12.53, { parkingAltitude: 420e3 }, { direct: true }, 5],
    ['h3/sso/50', 7.81, { parkingAltitude: 600e3 }, { direct: true, coreLeft: 0.051, azimuthDeg: 90.8 }, 5],
    ['ariane64/leo/50', 12.78, {}, {}, 5],
    ['pslvxl/gto/50', 25.79, { parkingAltitude: 250e3 }, { direct: true, coastS: 60, cutoffAnomalyDeg: 20 }, 5],
    ['vegac/leo/50', 14.51, { parkingAltitude: 276e3 }, {}, 5],
  ] as const)('%s: nor on a designed ascent', (key, kick, own, design, most) => {
    const id = key.split('/')[0];
    const seen = swings(key, { guidance: { ...guidanceForVehicle(vehicleById(id)), ...designedPitchOver(DEFAULT_GUIDANCE, kick, id), ...own, design: { handoverQ: 500, ...design } },
      explicitGuidance: { law: 'peg', cycleS: 4 } });
    expect(largest(seen), JSON.stringify(seen)).toBeLessThan(most);
  }, 60_000);
});

describe('the load relief between two stages (six-DOF)', () => {
  it('has thrust to trim with only where an engine burns past its start-up', () => {
    const vehicle = new VehicleModel(vehicleById('vegac'), 1150), [first, second] = vehicle.stages;
    expect(vehicle.inThrust(0)).toBe(false);
    Object.assign(first, { ignited: true, startTime: 0 });
    expect(vehicle.inThrust(0.1)).toBe(false);
    expect(vehicle.inThrust(1)).toBe(true);
    first.burnedOut = true;
    expect(vehicle.inThrust(136)).toBe(false);
    vehicle.activeIndex = 1;
    Object.assign(second, { ignited: true, startTime: 137 });
    expect(vehicle.inThrust(137.1)).toBe(false);
    expect(vehicle.inThrust(138)).toBe(true);
  });

  // Vega-C drops its P120C at 1.1 kPa, 12° above the airflow. The limit is a share of the trim torque, nothing without thrust: it left the command on the
  // airflow, and the nose went from 35° to 26° at T+142 s and came back at 1°/s.
  it('does not turn Vega-C to the airflow', () => {
    const v = vehicleById('vegac'), orbit = orbitById('sso');
    const sim = new Simulation({ vehicleId: 'vegac', satelliteId: 'cubesats', siteId: 'kourou', orbit, launchTime: launchWindows(orbit, siteById('kourou'), LAUNCH_TIME, 1)[0].time,
      guidance: { ...guidanceForVehicle(v, DEFAULT_GUIDANCE, 'sixDof'), ...designedPitchOver(DEFAULT_GUIDANCE, 17.5, 'vegac'), parkingAltitude: 276e3, design: { handoverQ: 500 } },
      guidanceResolved: true, failure: { ...DEFAULT_FAILURE }, boosterRecovery: false, payloadMassOverride: 1150,
      dynamics: { model: 'sixDof', wind: 'calm', seed: 1, explicitGuidance: { law: 'peg', cycleS: 4 } } }, { headless: true });
    let lowest = 90;
    while (!sim.done && sim.state.t < 150) {
      sim.step(sim.suggestedDt());
      if (sim.state.t > 130) lowest = Math.min(lowest, pitchAbove(sim.state.dir, sim.state.r));
    }
    expect(sim.vehicle.active!.spec.id).toBe('z40');
    expect(lowest).toBeGreaterThan(33);
  }, 60_000);
});

describe('a turn between two headings far apart', () => {
  const up = v3(0, 0, 1), to = (pitch: number, heading: number): Vec3 =>
    v3(Math.cos(pitch * DEG) * Math.cos(heading * DEG), Math.cos(pitch * DEG) * Math.sin(heading * DEG), Math.sin(pitch * DEG));
  const pitchOf = (d: Vec3): number => Math.asin(d.z) / DEG;

  it('keeps the elevation between its two ends, where the shortest way climbs above both', () => {
    const from = to(40, 0), end = to(30, 100);
    expect(pitchOf(slerpLimited(from, end, 0.5 * angleBetween(from, end)))).toBeGreaterThan(45);
    for (const share of [0.25, 0.5, 0.75]) {
      const d = turnLimited(from, end, Infinity, up, share);
      expect(pitchOf(d)).toBeCloseTo(40 - 10 * share, 9);
      expect(Math.atan2(d.y, d.x) / DEG).toBeCloseTo(100 * share, 9);
      expect(norm(d)).toBeCloseTo(1, 12);
    }
    expect(dist(turnLimited(from, end, Infinity, up), end)).toBeLessThan(1e-12);
  });

  it('never turns further than it may, and gets there', () => {
    const end = to(-5, -130);
    let d = to(70, 20), n = 0;
    for (; n < 500 && dist(d, end) > 1e-9; n++) {
      const next = turnLimited(d, end, DEG, up);
      expect(angleBetween(d, next)).toBeLessThan(DEG * (1 + 1e-9));
      d = next;
    }
    expect(n).toBeLessThan(180);
    // straight up there is no heading: the shortest way
    expect(dist(turnLimited(up, end, DEG, up), slerpLimited(up, end, DEG))).toBe(0);
  });
});
