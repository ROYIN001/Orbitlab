/**
 * The engine programme of a stage as its owner publishes it (`StageSpec.throttleWithBoostersRamp`,
 * `throttleUpAfterBoosters`, `finalThrust`) and the tank a stage drops (`dropTank`), on Angara-A5
 * (docs/VALIDATION.md, F17; Proton-M's Briz-M drops the same tank, F21). The times are flight 2's published plan; what is
 * held to a closed form here is that the engine does what the fields say, at any step. And the two throttle
 * settings of Electron's second stage, as its webcasts show them (`engineEvents`, F7).
 */
import { describe, expect, it } from 'vitest';
import { VehicleModel, engineMassFlow, engineTailoffS } from '../src/physics/vehicle';
import { vehicleById } from '../src/data/vehicles';
import { phaseBudgets, totalDv } from '../src/design/budget';
import { G0 } from '../src/physics/constants';
import type { FailureConfig, MissionConfig, VehicleSpec } from '../src/types';
import { burnAhead } from '../src/physics/ascent-plan';
import { burnProfile } from '../src/physics/explicit-guidance';
import { DEFAULT_FAILURE, guidanceForVehicle } from '../src/physics/defaults';
import { defaultDynamics } from '../src/physics/rigid/config';
import { Simulation } from '../src/physics/simulation';
import { boostThrottleFor, CORE_LEFT, NOSE_UP } from '../src/data/insertion-practice';
import { orbitById } from '../src/data/orbits';
import { allCases, caseKey, flyCase } from './fleet-harness';

const angara = (): VehicleSpec => structuredClone(vehicleById('angaraa5'));

interface Sample { t: number; core: number; strap: number; coreLeft: number }
/** The first stage burnt at a fixed step on the ground's clock, its strap-ons let go when their delay is over; levels per step. */
function burn(spec: VehicleSpec, dt: number): { samples: Sample[]; strapsOut: number; strapsOff: number; coreOut: number } {
  const vm = new VehicleModel(spec, 2000), st = vm.stages[0], group = st.boosters[0];
  vm.igniteStage(st, 0);
  vm.igniteBooster(group, 0);
  const samples: Sample[] = [];
  let strapsOut = NaN, strapsOff = NaN, coreOut = NaN;
  for (let i = 0; i < 400 / dt; i++) {
    const t = i * dt, r = vm.thrust(t, 0, 1, dt), used = vm.consume(t, 1, dt);
    samples.push({ t, core: r.coreLevel, strap: r.boosterLevels[0] ?? 0, coreLeft: st.propellant });
    if (used.boosterBurnout.length) strapsOut = t + dt;
    if (group.attached && group.burnedOut && t + dt >= group.burnoutTime + group.spec.sepDelay! - 1e-9) { vm.jettisonBooster(group, t + dt); strapsOff = t + dt; }
    if (used.coreBurnout) { coreOut = t + dt; break; }
  }
  return { samples, strapsOut, strapsOff, coreOut };
}

describe('the published engine programme (docs/VALIDATION.md, F17)', () => {
  const spec = angara(), core = spec.stages[0], strap = core.boosters![0];
  const from = core.throttleWithBoostersAfter!, down = core.throttleWithBoostersRamp!, up = core.throttleUpAfterBoosters!, last = core.finalThrust!;

  it('takes the core down a ramp beside its strap-ons, up again after them, and to its final thrust stage', () => {
    const dt = 0.05, { samples, strapsOff, coreOut } = burn(spec, dt);
    const level = (t: number) => samples.find((s) => s.t >= t - 1e-9)!.core;
    expect(level(from - 1)).toBe(1);
    expect(level(from + down / 2)).toBeCloseTo((1 + 0.3) / 2, 2);
    expect(level(from + down + dt)).toBe(0.3);
    expect(level(strapsOff + up.delay - dt)).toBe(0.3);
    expect(level(strapsOff + up.delay + up.ramp / 2)).toBeCloseTo((1 + 0.3) / 2, 2);
    expect(level(strapsOff + up.delay + up.ramp + dt)).toBe(1);
    expect(level(coreOut - last.hold - last.ramp - 1)).toBe(1);
    expect(level(coreOut - last.hold - last.ramp / 2)).toBeCloseTo((1 + last.level) / 2, 1);
    expect(level(coreOut - last.hold / 2)).toBe(last.level);
  });

  it.each([0.02, 0.1, 0.5])('holds the strap-ons at their final thrust stage for its time and burns the whole load, at a step of %f s', (dt) => {
    const { samples, strapsOut } = burn(spec, dt), e = strap.engine;
    const low = samples.filter((s) => s.strap <= strap.finalThrust!.level + 1e-9 && s.t > 100 && s.t < strapsOut).length * dt;
    expect(Math.abs(low - strap.finalThrust!.hold)).toBeLessThan(0.15 + dt);
    const falling = samples.filter((s) => s.strap < 1 && s.t > 100 && s.t < strapsOut).length * dt;
    expect(Math.abs(falling - strap.finalThrust!.hold - strap.finalThrust!.ramp)).toBeLessThan(0.15 + dt);
    // what the engine burnt over its levels is the load less what the tail-off keeps
    const burnt = samples.filter((s) => s.t < strapsOut).reduce((sum, s) => sum + s.strap, 0) * dt * e.count * engineMassFlow(e);
    const tail = strap.finalThrust!.level * engineTailoffS(e) * engineMassFlow(e);
    expect(Math.abs(burnt + tail - strap.propellantMass)).toBeLessThan(0.002 * strap.propellantMass);
  });

  it('keeps the old steps where a vehicle has none of the fields', () => {
    const plain = angara();
    for (const p of [plain.stages[0], plain.stages[0].boosters![0]]) delete p.finalThrust;
    delete plain.stages[0].throttleWithBoostersRamp;
    delete plain.stages[0].throttleUpAfterBoosters;
    const { samples, strapsOut } = burn(plain, 0.05);
    const between = samples.filter((s) => s.t > 5 && s.t < strapsOut);
    expect(new Set(between.map((s) => s.core))).toEqual(new Set([1, 0.3]));
    expect(samples.find((s) => s.t >= strapsOut)!.core).toBe(1);
  });

  it('brings the core up from the level it had come down to, however early the strap-ons run dry', () => {
    // strap-ons that run dry before the core is throttled, on its way down, and after it: the level never jumps by more than its fastest ramp takes in two steps
    const dt = 0.05, most = 0.7 / Math.min(down, up.ramp) * 2 * dt + 1e-9;
    for (const [load, held] of [[0.2, 1], [0.225, null], [0.5, 0.3]] as const) {
      const short = angara();
      delete short.stages[0].finalThrust;
      short.stages[0].boosters![0].propellantMass *= load;
      const { samples, strapsOut } = burn(short, dt), flown = samples.filter((s) => s.t > 5);
      const at = flown.find((s) => s.t >= strapsOut)!.core;
      if (held === null) { expect(at).toBeGreaterThan(0.35); expect(at).toBeLessThan(0.95); } else expect(at).toBe(held);
      expect(Math.max(...flown.slice(1).map((s, i) => Math.abs(s.core - flown[i].core))), `${load}`).toBeLessThan(most);
    }
  });

  it('waits for the strap-ons to go as long as the flight does where they have no delay of their own', () => {
    const plain = angara(), st = plain.stages[0];
    delete st.boosters![0].sepDelay;
    st.throttleUpAfterBoosters = { delay: 1, ramp: 2 };
    const vm = new VehicleModel(plain, 2000), stage = vm.stages[0], group = stage.boosters[0];
    vm.igniteStage(stage, 0);
    vm.igniteBooster(group, 0);
    group.burnedOut = true;
    group.burnoutTime = 200;
    // `Staging.onBoosterBurnout` lets them go two seconds after they run dry
    expect(vm.throttleUp(stage)).toEqual({ at: 203, from: 0.3 });
    vm.jettisonBooster(group, 202);
    expect(vm.throttleUp(stage)).toEqual({ at: 203, from: 0.3 });
  });

  it('never takes an engine to its final thrust stage below what it throttles to', () => {
    const fixed = angara(), { engine } = fixed.stages[0].boosters![0];
    delete engine.minThrottle;
    const { samples, strapsOut } = burn(fixed, 0.05);
    expect(new Set(samples.filter((s) => s.t > 5 && s.t < strapsOut - 0.01).map((s) => s.strap))).toEqual(new Set([1]));
  });
});

describe('a tank dropped on the way (StageSpec.dropTank)', () => {
  const briz = () => {
    const spec = angara(), vm = new VehicleModel(spec, 2600);
    vm.separateStage(vm.stages[0], 0); vm.separateStage(vm.stages[1], 0); vm.jettisonFairing();
    vm.igniteStage(vm.stages[2], 0);
    return vm;
  };
  const tank = angara().stages[2].dropTank!;

  it('counts in the Δv and the burn time that are left, and the two walks agree', () => {
    const vm = briz(), st = vm.stages[2], m = vm.totalMass(), v = st.spec.engine.ispVac * G0;
    const rest = vm.usablePropellant(st) - tank.propellant, after = m - tank.propellant - tank.mass;
    const dv = v * (Math.log(m / (m - tank.propellant)) + Math.log(after / (after - rest)));
    expect(vm.deltaVRemaining()).toBeCloseTo(dv, 9);
    expect(totalDv(phaseBudgets(vm))).toBe(vm.deltaVRemaining());
    expect(phaseBudgets(vm).map((p) => p.phase)).toEqual(['tank', 'serial']);
    const flow = engineMassFlow(st.spec.engine);
    // to the last of it the time is the load's, whatever is dropped on the way
    expect(vm.burnTimeFor(dv - 1e-6)).toBeCloseTo(vm.usablePropellant(st) / flow, 3);
    // a burn that ends in the tank does not see it go
    expect(vm.burnTimeFor(500)).toBeCloseTo((m / flow) * (1 - Math.exp(-500 / v)), 9);
  });

  it('comes off once, when it is empty, and the Δv left does not jump', () => {
    // each step of the flight to transfer orbit: the stack and its Δv, and the first step without the tank
    const steps: { t: number; mass: number; left: number; dv: number; tank: boolean }[] = [];
    const sim = flyCase(allCases().find((c) => caseKey(c) === 'angaraa5/gto/90')!, 'cubesats', undefined, ({ state, vehicle }) => {
      const st = vehicle.stages[2];
      if (st.ignited && steps.at(-1)?.tank !== false) steps.push({ t: state.t, mass: vehicle.totalMass(), left: st.propellant, dv: vehicle.deltaVRemaining(), tank: !!st.spec.dropTank });
    });
    const [before, after] = steps.slice(-2), bottom = angara().stages[2].propellantMass - tank.propellant, step = (after.t - before.t) * engineMassFlow(sim.vehicle.stages[2].spec.engine);
    expect([before.tank, after.tank]).toEqual([true, false]);
    // empty by the end of the step before, and by no more than a step burns
    expect(before.left).toBeLessThanOrEqual(bottom);
    expect(steps.at(-3)!.left).toBeGreaterThan(bottom);
    expect(before.mass - after.mass).toBeCloseTo(tank.mass + (before.left - after.left), 6);
    expect(before.left - after.left).toBeLessThan(step * 1.001);
    // and from one step to the next the Δv only falls, by what the step burns
    for (let i = steps.length - 6; i < steps.length; i++) {
      expect(steps[i].dv).toBeLessThanOrEqual(steps[i - 1].dv + 1e-6);
      expect(steps[i - 1].dv - steps[i].dv).toBeLessThan(20);
    }
    const gone = sim.events.filter((e) => e.key === 'evt.tankSep'), st = sim.vehicle.stages[2];
    expect(gone).toHaveLength(1);
    expect(gone[0].severity).toBe('success');
    expect(st.spec.dropTank).toBeUndefined();
    expect(st.spec.dryMass).toBe(angara().stages[2].dryMass - tank.mass);
    expect(st.propellant).toBeLessThan(st.spec.propellantMass - tank.propellant);
  }, 60_000);
});

describe('Electron\'s second stage on its batteries (docs/VALIDATION.md, F7)', () => {
  const { stages } = vehicleById('electron'), e2 = stages[1], levels = e2.engineEvents!, packs = e2.jettisons![0];
  const [first] = levels, dropped = levels.find((l) => l.t === packs.t)!;

  it('burns the guide\'s load in the time its flights take, at the average thrust the guide\'s own profile asks for', () => {
    const flow = (thrust: number) => thrust / (e2.engine.ispVac * G0);
    const last = levels[levels.length - 1], burnt = levels.slice(1).reduce((sum, l, i) => sum + (l.t - levels[i].t) * flow(levels[i].mixture!.thrustVac), 0);
    const burn = last.t + (e2.propellantMass - burnt) / flow(last.mixture!.thrustVac);
    // 2 000 kg; 382 to 406 s on fourteen of the webcasts read (459 on F26), 387 s in the press kit of "No Time Toulouse"
    expect(e2.propellantMass).toBe(2000);
    expect(burn).toBeGreaterThan(382);
    expect(burn).toBeLessThan(406);
    // the guide's 373 s at 343 s of specific impulse are 70 % of its 25.8 kN: the flights burn 2 to 9 % longer than it prints
    const mean = e2.propellantMass / burn * e2.engine.ispVac * G0 / e2.engine.thrustVac;
    expect(mean).toBeGreaterThan(0.64);
    expect(mean).toBeLessThan(0.7);
    for (const e of levels) expect(e.mixture!.thrustVac / e2.engine.thrustVac).toBeGreaterThan(e2.engine.minThrottle!);
  });

  it('steps the thrust down level by level, and records the drop of the spent batteries alone', () => {
    const seen: { t: number; thrust: number; dry: number }[] = [];
    const sim = flyCase(allCases().find((c) => caseKey(c) === 'electron/leo/50')!, 'cubesats', undefined, ({ state, vehicle }) => {
      const st = vehicle.stages[1];
      if (st.ignited && !st.cutoff && !st.burnedOut) seen.push({ t: state.t - st.ignitionTime, thrust: st.spec.engine.thrustVac, dry: st.spec.dryMass });
    });
    for (const l of levels) expect(seen.find((s) => s.t >= l.t + 5)).toMatchObject({ thrust: l.mixture!.thrustVac, dry: e2.dryMass - (l.t < packs.t ? 0 : packs.mass) });
    const gone = sim.events.filter((e) => e.key === 'evt.batterySep');
    expect(gone).toHaveLength(1);
    expect(gone[0]).toMatchObject({ severity: 'success', params: { kn: Math.round(dropped.mixture!.thrustVac / 1000) } });
    expect(gone[0].t - sim.vehicle.stages[1].ignitionTime).toBeCloseTo(packs.t, 6);
    // the engine's mixture did not change
    expect(sim.events.some((e) => e.key === 'evt.mixtureShift')).toBe(false);
  }, 60_000);

  it('counts the drop and the next level in what is left to fly, in every walk of the stages, without a jump when they come', () => {
    const steps: { t: number; dv: number; dry: number; budget: number }[] = [];
    flyCase(allCases().find((c) => caseKey(c) === 'electron/leo/50')!, 'cubesats', undefined, ({ state, vehicle }) => {
      const st = vehicle.stages[1];
      if (st.ignited && !st.cutoff && !st.burnedOut && Math.abs(state.t - st.ignitionTime - packs.t) < 5) steps.push({ t: state.t, dv: vehicle.deltaVRemaining(), dry: st.spec.dryMass, budget: totalDv(phaseBudgets(vehicle)) });
    });
    expect(new Set(steps.map((s) => s.dry)).size).toBe(2);
    for (let i = 1; i < steps.length; i++) {
      // 15 to 19 m/s² at most: the Δv only falls, by what the step burns (30 kg uncounted made it jump by 180 m/s)
      expect(steps[i].dv - steps[i - 1].dv).toBeLessThanOrEqual(1e-6);
      expect(steps[i - 1].dv - steps[i].dv).toBeLessThan(25 * (steps[i].t - steps[i - 1].t) + 1e-6);
      expect(steps[i].budget).toBe(steps[i].dv);
    }
  }, 60_000);

  it.each([[0, 0], [150, 0], [150, 100]])('is planned alike by every walk: lit at T+%d s, %d s into its burn', (lit, since) => {
    // the plan ahead, PEG's profile and the budget take the same time and give the same Δv, and all expect each level at its time after the ignition, whenever that was
    const vm = new VehicleModel(vehicleById('electron'), 100), st = vm.stages[1], t = lit + since;
    vm.separateStage(vm.stages[0], 0); vm.jettisonFairing();
    vm.igniteStage(st, lit);
    st.propellant -= since * first.mixture!.thrustVac / (e2.engine.ispVac * G0);
    st.commandClock += since;
    // the first level is set at the ignition
    if (since) { st.spec = { ...st.spec, engine: { ...st.spec.engine, ...first.mixture! } }; st.engineEventsDone = 1; }
    const phase = phaseBudgets(vm)[0], plan = burnAhead(vm, t, 0).filter((g) => g.a0 > 0), profile = burnProfile(vm, t, { excludeWeakFinal: true, maxAccel: 0 })!.filter((g) => g.kind !== 'coast');
    const gives = (a0: number, ve: number, tb: number) => -ve * Math.log(1 - a0 * tb / ve);
    expect(phase.burnTime).toBeGreaterThan(380 - since);
    for (const part of [plan.slice(0, levels.length), profile]) {
      expect(part).toHaveLength(levels.length);
      levels.slice(1).forEach((l, i) => expect(part[i].tb).toBeCloseTo(l.t - levels[i].t - (i ? 0 : since), 6));
      expect(part.reduce((sum, g) => sum + g.tb, 0)).toBeCloseTo(phase.burnTime, 6);
      expect(part.reduce((sum, g) => sum + gives(g.a0, g.ve, g.tb), 0)).toBeCloseTo(phase.dv, 6);
    }
    expect(vm.burnTimeFor(phase.dv - 1e-6)).toBeCloseTo(phase.burnTime, 3);
  });

  /** 100 kg to a circle of 500 km on the ascent the app searches for, with an engine or a thrust failure on the way. */
  const failing = (failure: Partial<FailureConfig>): Simulation => {
    const spec = vehicleById('electron');
    const cfg: MissionConfig = { vehicleId: 'electron', satelliteId: 'cubesats', siteId: 'mahia', payloadMassOverride: 100, launchTime: new Date('2026-09-22T18:00:00Z'),
      orbit: { ...orbitById('custom'), perigee: 500e3, apogee: 500e3, inclination: 97.4, raanMode: 'free' }, boosterRecovery: false, failure: { ...DEFAULT_FAILURE, ...failure },
      guidance: { ...guidanceForVehicle(spec, undefined, 'pointMass', 100), kickAngle: 2.51, kickDuration: 8, maxTurnRate: 1, parkingAltitude: 190e3,
        design: { handoverQ: 500, coreLeft: CORE_LEFT.electron.share, noseUp: NOSE_UP.electron, boostThrottle: boostThrottleFor('electron', { kg: 100, spare: 1250, inclination: 97.4 })! } }, guidanceResolved: true,
      dynamics: { ...defaultDynamics('electron'), model: 'pointMass', explicitGuidance: { law: 'peg', cycleS: 4 } } };
    const sim = new Simulation(cfg, { headless: true, equations: false });
    while (!sim.done && !sim.isFailed() && sim.state.t < 3 * 3600) sim.step(sim.suggestedDt());
    return sim;
  };

  it.each([1, 10, 30, 100])('still reaches the orbit with one of nine engines out at T+%d s: the others make up the thrust its programme sets', (time) => {
    const sim = failing({ mode: 'engineOut', stage: 0, time });
    expect(sim.vehicle.stages[0].engineFraction).toBeCloseTo(8 / 9, 9);
    expect(sim.events.map((e) => e.key)).toContain('evt.targetOrbit');
  }, 60_000);

  it('keeps its batteries on a stage whose engine is dead', () => {
    const sim = failing({ mode: 'engineOut', stage: 1, time: 250 });
    expect(sim.vehicle.stages[1].engineFraction).toBe(0);
    expect(sim.events.some((e) => e.key === 'evt.batterySep')).toBe(false);
  }, 60_000);

  it('leaves the pad at the thrust its programme starts with', () => {
    const lift = failing({}).events.find((e) => e.key === 'evt.liftoff')!;
    // 0.77 of 9 engines at 24.91 kN over 12 964 kg with 100 kg on board: 1.36, and 1.33 as the flight reports it at the release
    expect(lift.params!.twr).toBeGreaterThan(1.25);
    expect(lift.params!.twr).toBeLessThan(1.4);
  }, 60_000);
});
