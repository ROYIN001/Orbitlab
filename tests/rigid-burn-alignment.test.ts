import { describe, expect, it } from 'vitest';
import { Simulation } from '../src/physics/simulation';
import { rigidMission } from './rigid-harness';
import { buildRigidVehicle } from '../src/physics/rigid/mass';
import { quatRotate } from '../src/physics/rigid/math';
import { elementsFromState } from '../src/physics/orbital';
import type { BurnPlan } from '../src/physics/mission';
import { DEG, MU_EARTH, R_EARTH } from '../src/physics/constants';
import { addScaled, angleBetween, normalize, scale, sub, v3 } from '../src/physics/vec3';
import { desiredVelocity } from '../src/physics/guidance';

const boundary = (sim: Simulation) => sim.burns;

function exhaustedCoast() {
  const sim = new Simulation(rigidMission('leo'), { headless: true });
  sim.state.t = 0; sim.step(0); // drain launch actions before injecting the orbital fixture
  sim.vehicle.stages[0].attached = false; sim.vehicle.activeIndex = 1; sim.vehicle.fairingAttached = false;
  sim.vehicle.stages[1].propellant = 20000;
  let snapshot = buildRigidVehicle(sim.vehicle, { pressure: 0, coreThrottle: 0, boosterThrottle: 0, time: 100 });
  for (const gas of snapshot.rcs) sim.rigidRuntime!.consumed[gas.stageId] = gas.initialPropellantKg;
  snapshot = buildRigidVehicle(sim.vehicle, { pressure: 0, coreThrottle: 0, boosterThrottle: 0, time: 100,
    rcsConsumedKgByStage: sim.rigidRuntime!.consumed });
  const radius = R_EARTH + 490000;
  const body = { r: v3(radius, 0, 0), v: v3(0, 0.999 * Math.sqrt(MU_EARTH / radius), 0),
    attitudeQ: { w: 1, x: 0, y: 0, z: 0 }, omegaBody: v3(0.02, 0, 0) };
  Object.assign(sim.state, { t: 100, status: 'coast', liftoff: true, r: body.r, v: body.v,
    dir: quatRotate(body.attitudeQ, v3(1, 0, 0)), altitude: 490000, altitudeAGL: 490000, mass: snapshot.mass,
    elements: elementsFromState(body.r, body.v), rigid: sim.rigidRuntime!.telemetry(body, 100, snapshot) });
  sim.rigidRuntime!.snapshot = snapshot;
  const burn: BurnPlan = { id: 'small-trim', kind: 'shapeAtApoapsis', atU: 'asap', targetPeriapsis: 500000,
    dvEstimate: 8, maxDuration: 600, done: false };
  sim.plan.burns = [burn]; boundary(sim).startBurn(burn);
  return sim;
}

describe('physical burn-pointing timeout', () => {
  it('ends an unignited small trim after 240 s with a truthful off-target result and no state snap', () => {
    const sim = exhaustedCoast(), start = sim.state.burnStartTime;
    expect(sim.state.rigid!.rcsPropellantKg).toBe(0);
    // Integrate two real rigid ticks at the wait boundary: fuel/attitude cannot
    // be conjured by mission guidance even when a small correction is required.
    sim.state.t = start + 239.98;
    const fuel = sim.vehicle.active!.propellant;
    sim.step(0.01);
    expect(sim.state.status).toBe('burn'); expect(sim.state.thrust).toBe(0);
    expect(sim.state.burnDvRemaining).toBeGreaterThan(0.05); expect(sim.state.burnDvRemaining).toBeLessThan(40);
    sim.state.t = start + 240;
    const physical = structuredClone({ r: sim.state.r, v: sim.state.v, rigid: sim.state.rigid, mass: sim.state.mass });
    boundary(sim).checkBurn(sim.state.elements);
    expect({ r: sim.state.r, v: sim.state.v, rigid: sim.state.rigid, mass: sim.state.mass }).toEqual(physical);
    expect(sim.state.status).toBe('orbit'); expect(sim.state.note).toBe('orbitOffTarget');
    expect(sim.state.currentBurn).toBeNull(); expect(sim.state.nextBurnTime).toBe(-1);
    expect(sim.state.burnPlaneNormal).toBeNull(); expect(sim.plan.burns.every(burn => burn.done)).toBe(true);
    expect(sim.vehicle.active!.cutoff).toBe(true); expect(sim.vehicle.active!.propellant).toBe(fuel);
    expect(sim.events.slice(-2).map(event => event.key)).toEqual(['evt.burnAlignmentTimeout', 'evt.offTargetOrbit']);
    expect(sim.events.at(-2)!.params).toEqual({ seconds: 240 });
    expect(sim.events.some(event => ['evt.insufficientDv', 'evt.outOfPropellant', 'evt.targetOrbit'].includes(event.key))).toBe(false);
    sim.step(0.01);
    expect(sim.state.status).toBe('orbit'); expect(sim.state.thrust).toBe(0);
    expect(sim.events.filter(event => event.key === 'evt.burnAlignmentTimeout')).toHaveLength(1);
  });

  it('does not apply the alignment guard to a lit burn or manual control', () => {
    for (const condition of ['lit', 'manual'] as const) {
      const sim = exhaustedCoast(); sim.state.t = sim.state.burnStartTime + 241;
      if (condition === 'lit') boundary(sim).burnIgnited = true;
      else sim.setRigidCommand({ mode: 'manual', rates: v3(), throttle: 0 });
      boundary(sim).checkBurn(sim.state.elements);
      expect(sim.state.status).toBe('burn');
      expect(sim.events.some(event => event.key === 'evt.burnAlignmentTimeout')).toBe(false);
    }
  });

  it('keeps the legacy point-mass small-trim behavior unchanged', () => {
    const cfg = rigidMission('leo'); cfg.dynamics = { model: 'pointMass', wind: 'calm', seed: 0 };
    const sim = new Simulation(cfg, { headless: true });
    const radius = R_EARTH + 490000;
    sim.state.r = v3(radius, 0, 0); sim.state.v = v3(0, Math.sqrt(MU_EARTH / radius), 0);
    sim.state.elements = elementsFromState(sim.state.r, sim.state.v);
    const burn: BurnPlan = { id: 'legacy-trim', kind: 'shapeAtApoapsis', atU: 'asap', dvEstimate: 8, done: false };
    boundary(sim).startBurn(burn); sim.state.t = sim.state.burnStartTime + 241;
    boundary(sim).checkBurn(sim.state.elements);
    expect(sim.state.status).toBe('burn');
    expect(sim.events.some(event => event.key === 'evt.burnAlignmentTimeout')).toBe(false);
  });

  /** Falcon 9's second stage a minute past the perigee of a 200 x 6,660 km orbit, its nose along its path and turning with it (or at `degPerS`), with `gasKg` of attitude gas and the burn to its mission's 500 km, at the next perigee, half a turn away. */
  function coastToPerigee(gasKg: number, apogeeKm = 6660, degPerS?: number): Simulation {
    const sim = new Simulation(rigidMission('leo'), { headless: true, equations: false });
    sim.state.t = 0; sim.step(0);
    sim.vehicle.stages[0].attached = false; sim.vehicle.activeIndex = 1; sim.vehicle.fairingAttached = false;
    sim.vehicle.stages[1].propellant = 12000; sim.vehicle.stages[1].ignited = true; sim.vehicle.stages[1].cutoff = true;
    const build = () => buildRigidVehicle(sim.vehicle, { pressure: 0, coreThrottle: 0, boosterThrottle: 0, time: 1000, rcsConsumedKgByStage: sim.rigidRuntime!.consumed });
    const own = build().rcs.find((r) => r.stageId === build().rcsThrusters[0].stageId)!;
    sim.rigidRuntime!.consumed[own.stageId] = own.initialPropellantKg - gasKg;
    const snapshot = build(), perigee = R_EARTH + 200e3, a = R_EARTH + (200e3 + apogeeKm * 1e3) / 2, speed = Math.sqrt(MU_EARTH * (2 / perigee - 1 / a)), h = Math.SQRT1_2;
    // the nose along +y, the way it flies
    const body = { r: v3(perigee, 0, 0), v: v3(0, speed, 0), attitudeQ: { w: h, x: 0, y: 0, z: h }, omegaBody: v3(0, 0, degPerS === undefined ? speed / perigee : degPerS * Math.PI / 180) };
    Object.assign(sim.state, { t: 1000, status: 'coast', liftoff: true, r: body.r, v: body.v, dir: quatRotate(body.attitudeQ, v3(1, 0, 0)), altitude: 200e3, altitudeAGL: 200e3,
      mass: snapshot.mass, elements: elementsFromState(body.r, body.v), rigid: sim.rigidRuntime!.telemetry(body, 1000, snapshot) });
    sim.rigidRuntime!.snapshot = snapshot;
    sim.plan.burns = [{ id: 'shape', kind: 'shapeAtApoapsis', atU: 'asap', targetPeriapsis: 500e3, dvEstimate: 900, maxDuration: 600, done: false }];
    sim.burns.scheduleNextBurn(sim.state.elements);
    return sim;
  }

  it('turns slowly to a far burn when the gas is short, and lights it', () => {
    const sim = coastToPerigee(6);
    expect(sim.burns.preorientS).toBeGreaterThan(400);
    expect(sim.burns.coastRate()).toBeLessThan(0.2 * Math.PI / 180);
    while (!sim.done && sim.state.t < 13000 && !sim.events.some((e) => /burnComplete|burnAlignmentTimeout/.test(e.key))) sim.step(sim.suggestedDt());
    expect(sim.events.map((e) => e.key)).toContain('evt.burnComplete');
  }, 120_000);

  it('leaves a turn alone that has gas to spare', () => {
    // gas for a hundred times the rate
    const sim = coastToPerigee(30), rate = sim.rigidRuntime!.turnRate.bind(sim.rigidRuntime!);
    sim.rigidRuntime!.turnRate = (snapshot, share) => 100 * rate(snapshot, share);
    sim.burns.scheduleNextBurn(sim.state.elements);
    expect(sim.burns.coastRate()).toBe(Infinity);
    expect(sim.burns.preorientS).toBe(240);
  });

  it('follows its path to a burn along it when the gas is short, and lights it with gas left', () => {
    // Falcon Heavy to 500 km began its turn half an orbit early, 180 degrees off, at 0.02 deg/s against the path's 0.07, and never arrived.
    const sim = coastToPerigee(3, 521);
    expect(sim.state.nextBurnTime - sim.state.t).toBeGreaterThan(2000);
    expect(sim.burns.preorientS).toBe(20);
    while (!sim.done && !sim.events.some((e) => /burnComplete|burnAlignmentTimeout/.test(e.key))) sim.step(sim.suggestedDt());
    expect(sim.events.map((e) => e.key)).toContain('evt.burnComplete');
    expect(sim.state.rigid!.rcsPropellantKg).toBeGreaterThan(1.5);
  }, 120_000);

  it('lets its path catch up with it when a short burn has left it turning ahead', () => {
    // Falcon Heavy's burn of 3 m/s after its insertion leaves 0.3 deg/s: the stage turned back to meet its path and round again, on most of its gas.
    const sim = coastToPerigee(6, 521, 1), offPath = () => angleBetween(sim.state.dir, sim.state.v) * 180 / Math.PI;
    let least = Infinity, furthest = 0;
    while (sim.state.t < 1700) {
      sim.step(sim.suggestedDt());
      least = Math.min(least, sim.state.rigid!.omegaBody.z);
      furthest = Math.max(furthest, offPath());
    }
    expect(furthest).toBeGreaterThan(10);
    expect(offPath()).toBeLessThan(1);
    // never back against the path, which costs its gas twice: 3.1 kg are left, where 2.4 were
    expect(least).toBeGreaterThan(0);
    expect(sim.state.rigid!.rcsPropellantKg).toBeGreaterThan(2.9);
  }, 120_000);

  it('starts a slow turn as early as its gas asks for, and turns the usual way when the gas is not enough', () => {
    /** The lead, s, and the rate through the turn, deg/s, of a stage whose turns may reach `degPerS` on a quarter of its gas. */
    const plan = (degPerS: number): { lead: number; rate: number } => {
      const sim = coastToPerigee(6);
      sim.rigidRuntime!.turnRate = (_, share) => share / 0.25 * degPerS * Math.PI / 180;
      sim.burns.scheduleNextBurn(sim.state.elements);
      const lead = sim.burns.preorientS;
      sim.state.t = sim.state.nextBurnTime - 1;
      return { lead, rate: sim.burns.coastRate() * 180 / Math.PI };
    };
    const quick = plan(0.5), slow = plan(0.05), late = plan(0.01), none = plan(0.002);
    expect(slow.lead).toBeGreaterThan(quick.lead);
    expect(slow.rate).toBeLessThanOrEqual(0.0501);
    expect(late.rate).toBeGreaterThan(0.01);
    expect(late.rate).toBeLessThan(0.032);
    expect(none).toEqual({ lead: 240, rate: Infinity });
  });

  it('turns before a plane change to the plane the burn then flies', () => {
    // apoapsis a quarter of a turn from the node, where turning the plane about the node and turning it about the stage are far apart
    const sim = coastToPerigee(30), burns = sim.burns;
    const at = { r: v3(R_EARTH + 6660e3, 0, 0), v: v3(0, 4000 * Math.cos(0.5), 4000 * Math.sin(0.5)) };
    const tilted = { r: v3(at.r.x * Math.cos(0.2), 0, at.r.x * Math.sin(0.2)), v: at.v };
    const burn = { id: 'shape', kind: 'shapeAtApoapsis' as const, atU: 'asap' as const, targetPeriapsis: 500e3, targetInclination: 0.3, dvEstimate: 900, maxDuration: 600, done: false };
    burns.rigidBurnForecast = null;
    const before = burns.burnAttitude(burn, tilted, v3(1, 0, 0));
    Object.assign(sim.state, { r: tilted.r, v: tilted.v, currentBurn: null, nextBurnTime: sim.state.t });
    burns.rigidScheduledContext = null;
    burns.startBurn(burn);
    const during = normalize(sub(desiredVelocity(tilted.r, tilted.v, burn.kind, undefined, burn.targetPeriapsis, burn.targetInclination, sim.state.burnPlaneNormal!), tilted.v));
    expect(angleBetween(before, during)).toBeLessThan(1e-9);
    const other = normalize(sub(desiredVelocity(tilted.r, tilted.v, burn.kind, undefined, burn.targetPeriapsis, burn.targetInclination), tilted.v));
    expect(angleBetween(other, during)).toBeGreaterThan(3 * Math.PI / 180);
  });

  it('starts a transfer whose plane changes at the apoapsis from the node of a round or a slightly elliptic parking orbit', () => {
    // Falcon 9's 165 x 335 km, its perigee at the northernmost point: the apoapsis of a transfer begun there turns no plane
    const orbit = (apogee: number) => {
      const sim = coastToPerigee(30), rp = R_EARTH + 165e3, inc = 28.6 * Math.PI / 180, speed = Math.sqrt(MU_EARTH * (2 / rp - 2 / (rp + R_EARTH + apogee)));
      const r = v3(rp * Math.cos(inc), 0, rp * Math.sin(inc)), v = v3(0, speed, 0);
      Object.assign(sim.state, { r, v, altitude: 165e3, elements: elementsFromState(r, v), currentBurn: null, nextBurnTime: -1 });
      sim.plan.burns = [{ id: 'raise', kind: 'raiseApoapsis', atU: 'node', targetApoapsis: 20000e3, dvEstimate: 2000, done: false }];
      sim.burns.scheduleNextBurn(sim.state.elements);
      return { wait: sim.state.nextBurnTime - sim.state.t, period: sim.state.elements.period };
    };
    const round = orbit(166e3), near = orbit(335e3), far = orbit(900e3);
    // without its apsides too: it was lit at once from there until 2026-12-25 (docs/VALIDATION.md, F18)
    for (const o of [round, near]) {
      expect(o.wait / o.period).toBeGreaterThan(0.22);
      expect(o.wait / o.period).toBeLessThan(0.27);
    }
    expect(far.wait).toBeLessThan(60); // at the perigee: there the transfer is cheaper by more
  });

  /** On an ellipse from `perigee` to `apogee` whose apoapsis is at the argument of latitude `apoapsisU`, coasting at the argument of latitude `u`, deg. */
  const onEllipse = (perigee: number, apogee: number, inclination: number, apoapsisU: number, u: number, burn: BurnPlan, target: number, thrust = 1) => {
    const sim = coastToPerigee(30), a = R_EARTH + (perigee + apogee) / 2, e = (apogee - perigee) / (2 * a), i = inclination * DEG;
    const nu = (u - apoapsisU + 180) * DEG, p = a * (1 - e * e), radius = p / (1 + e * Math.cos(nu)), k = Math.sqrt(MU_EARTH / p);
    const along = (x: number) => v3(Math.cos(x), Math.sin(x) * Math.cos(i), Math.sin(x) * Math.sin(i));
    const r = scale(along(u * DEG), radius), v = addScaled(scale(along(u * DEG), k * e * Math.sin(nu)), along((u + 90) * DEG), k * (1 + e * Math.cos(nu)));
    Object.assign(sim.state, { r, v, altitude: radius - R_EARTH, elements: elementsFromState(r, v), currentBurn: null, nextBurnTime: -1 });
    Object.assign(sim.plan.target, { perigee: target, apogee: target, inclination: 0 });
    sim.plan.burns = [burn];
    sim.vehicle.stages[1].engineFraction = thrust;
    sim.burns.scheduleNextBurn(sim.state.elements);
    const middle = sim.state.nextBurnTime - sim.state.t + sim.vehicle.burnTimeFor(burn.dvEstimate, true) / 2;
    return { burn: sim.plan.burns[0], degrees: middle / sim.state.elements.period * 360 };
  };

  it('takes the other node of a round orbit when the one ahead is too near to centre the burn on it', () => {
    const raise = (u: number, thrust = 1) => onEllipse(200e3, 201e3, 63, 90, u, { id: 'raise', kind: 'raiseApoapsis', atU: 'node', targetApoapsis: 20000e3, dvEstimate: 2000, done: false }, 20000e3, thrust).degrees;
    expect(raise(-90)).toBeCloseTo(90, 0);
    expect(raise(-0.5), 'seconds ahead: it was lit at once').toBeCloseTo(180.5, 0);
    expect(raise(-6, 0.1), 'less than half of its length ahead: it waited a revolution').toBeCloseTo(186, 0);
    const turn = (u: number) => onEllipse(541e3, 542e3, 10, 90, u, { id: 'shape', kind: 'shapeAtApoapsis', atU: 0, targetPeriapsis: 541e3, targetInclination: 0, dvEstimate: 1322, done: false }, 541e3).degrees;
    expect(turn(-90)).toBeCloseTo(90, -1);
    expect(turn(-0.5), 'the change of the plane itself').toBeCloseTo(180.5, -1);
  });

  it('waits a whole revolution when the highest point is too near for the last trim, which is aimed there and not at a node', () => {
    const trim = (thrust: number) => onEllipse(536e3, 546e3, 0.05, 90, 45, { id: 'shape', kind: 'shapeAtApoapsis', atU: 0, targetPeriapsis: 541e3, targetInclination: 0, dvEstimate: 3, done: false }, 541e3, thrust);
    const short = trim(0.01), long = trim(0.00013);
    expect(short.burn.physicalObjective).toBeDefined();
    expect(short.degrees).toBeLessThan(20);
    expect(long.degrees - short.degrees).toBeCloseTo(360, -1);
  });

  it('does not wait for the node with a trim that leaves the orbit round', () => {
    const raise = (targetApoapsis: number, dvEstimate: number) => onEllipse(541e3, 542e3, 63, 90, -90, { id: 'raise', kind: 'raiseApoapsis', atU: 'node', targetApoapsis, dvEstimate, done: false }, targetApoapsis).degrees;
    expect(raise(550e3, 5)).toBeLessThan(1);
    expect(raise(600e3, 16)).toBeCloseTo(90, 0);
  });

  // the plane change behind such a trim was dropped with it: Angara-A5 with 5.1 t to the station from Plesetsk (docs/VALIDATION.md, F18)
  it('gives a burn that moved nothing one more round while the plane is still to be turned, and none when it is not', () => {
    const after = (inclination: number) => {
      const sim = coastToPerigee(30), el = { ...sim.state.elements, e: 3e-4, periapsisAlt: 541e3, apoapsisAlt: 545e3, i: inclination * DEG };
      Object.assign(sim.plan.target, { perigee: 560e3, apogee: 560e3, inclination: 53 * DEG });
      for (const noOp of [false, true]) sim.burns.replanRemainingBurns(el, noOp);
      return [sim.burns.stalledReplans, sim.burns.planeToNode, sim.plan.burns.some((b) => !b.done)];
    };
    expect(after(63)).toEqual([1, false, true]);
    expect(after(53)).toEqual([2, false, false]);
  });

  it('turns the plane at the node beside the apoapsis of a nearly round orbit', () => {
    const shape = (perigee: number, apoapsisU: number, inclination = 23) => {
      const { burn, degrees } = onEllipse(perigee, 35720e3, inclination, apoapsisU, 0, { id: 'shape', kind: 'shapeAtApoapsis', atU: 'asap', targetPeriapsis: 35720e3, targetInclination: 0, dvEstimate: 1200, done: false }, 35720e3);
      expect(burn.id).toBe('shape');
      return degrees;
    };
    // a trim at a node of Long March 3B/E's orbit left the apoapsis 15 degrees short of the other node, and the change there left 5 of its 23 degrees (docs/VALIDATION.md, F18)
    for (const apoapsisU of [165, 175, 195]) expect(shape(35600e3, apoapsisU), `apoapsis at ${apoapsisU}`).toBeCloseTo(180, 0);
    // at the apoapsis still: far from the node, on an orbit that is not round, and with less of the plane to turn than of the orbit to round
    expect(shape(35600e3, 120)).toBeCloseTo(120, -1);
    expect(shape(30000e3, 165)).toBeCloseTo(165, -1);
    expect(shape(34500e3, 165, 0.5)).toBeCloseTo(165, 0);
  });
});
