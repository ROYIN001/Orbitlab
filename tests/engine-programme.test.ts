/**
 * The engine programme of a stage as its owner publishes it (`StageSpec.throttleWithBoostersRamp`,
 * `throttleUpAfterBoosters`, `finalThrust`) and the tank a stage drops (`dropTank`), on Angara-A5
 * (docs/VALIDATION.md, F17; Proton-M's Briz-M drops the same tank, F21). The times are flight 2's published plan; what is
 * held to a closed form here is that the engine does what the fields say, at any step.
 */
import { describe, expect, it } from 'vitest';
import { VehicleModel, engineMassFlow, engineTailoffS } from '../src/physics/vehicle';
import { vehicleById } from '../src/data/vehicles';
import { phaseBudgets, totalDv } from '../src/design/budget';
import { G0 } from '../src/physics/constants';
import type { VehicleSpec } from '../src/types';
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
