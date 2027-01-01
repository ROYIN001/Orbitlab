/**
 * A solid motor's published thrust history (`EngineSpec.thrustCurve`, src/physics/vehicle.ts `solidLevel`): its shape
 * alone is flown, so the mean, the burn time and every motor without one stay what they were.
 */
import { describe, expect, it } from 'vitest';
import { ALL_VEHICLES, vehicleById } from '../src/data/vehicles';
import { VehicleModel, engineMassFlow, liftoffThrust, solidLevel, solidPeak, solidProfile } from '../src/physics/vehicle';
import { vehicleSpecProblems } from '../src/config/vehicle-spec';

const booster = () => vehicleById('ariane5g').stages[0].boosters![0];
/** The published curve, read straight off its points: MN at `t` s. */
const published = (t: number) => {
  const curve = booster().engine.thrustCurve!, i = Math.max(1, curve.findIndex(([at]) => at >= t));
  const [[t0, f0], [t1, f1]] = [curve[i - 1], curve[i]];
  return f0 + (f1 - f0) * (t - t0) / (t1 - t0);
};
/** Its last second, its area in MN·s, and its mean in MN. */
const drawn = () => {
  const curve = booster().engine.thrustCurve!, last = curve.at(-1)![0];
  const area = curve.slice(1).reduce((sum, [t, f], i) => sum + (t - curve[i][0]) * (f + curve[i][1]) / 2, 0);
  return { last, area, mean: area / last };
};

describe('a solid motor with a published thrust history', () => {
  it('flies that history: the thrust at each second of the burn, about the same mean, for the same burn time', () => {
    const { engine, propellantMass } = booster();
    const burn = propellantMass / engineMassFlow(engine), { last, mean } = drawn();
    // burn the grain down in small steps on the level alone
    const dt = 0.01;
    let burned = 0, t = 0;
    while (burned < 1 - 1e-6 && t < 200) {
      const level = solidLevel(engine, burned);
      if (Math.round(t * 100) % 500 === 0 && t < burn - 1) expect(level, `T+${t.toFixed(0)} s`).toBeCloseTo(published(t * last / burn) / mean, 2);
      burned += Math.max(level, 1e-3) * dt / burn;
      t += dt;
    }
    expect(Math.abs(t - burn)).toBeLessThan(0.3);
    expect(solidPeak(engine)).toBeCloseTo(6.75 / mean, 3);
    expect(engine.peakFactor!).toBeCloseTo(6.0 / mean, 3);
  });

  it('is read off its graph right: the area under it and its highest are the ones published as numbers', () => {
    const { engine } = booster(), { area } = drawn();
    // Brügge: 641.8 MN·s in vacuum; ESA Bulletin 104: 6,709 kN at the most. Neither was used to read the graph.
    expect(Math.abs(area / 641.8 - 1)).toBeLessThan(0.01);
    expect(Math.abs(solidPeak(engine) * engine.thrustVac / 6709e3 - 1)).toBeLessThan(0.005);
    // the low as the top segment burns out: "between 30-40 s" (TU Delft M-712), and what the rest of the grain climbs back to
    const at = (t: number) => published(t) / published(16);
    expect(Math.min(...[20, 30, 41, 50, 60, 100].map(at))).toBe(at(41));
    expect(at(41)).toBeCloseTo(0.68, 2);
    expect(at(104)).toBeCloseTo(0.87, 2);
  });

  it('lifts the vehicle off on 5.3 MN a motor and runs it dry at its burn time', () => {
    const spec = vehicleById('ariane5g'), vm = new VehicleModel(spec, 5000), st = vm.stages[0], group = st.boosters[0];
    // two boosters, 5.4 MN each at sea level by ESA's round figure, and a Vulcain of 885 kN, 92 % of it theirs (ESA)
    const total = liftoffThrust(spec), core = spec.stages[0].engine.thrustSL;
    expect((total - core) / 2 / 1e6).toBeGreaterThan(5.4 * 0.97);
    expect((total - core) / 2 / 1e6).toBeLessThan(5.4);
    expect((total - core) / total).toBeCloseTo(0.92, 1);
    vm.igniteStage(st, 0);
    vm.igniteBooster(group, 0);
    let t = 0;
    while (!group.burnedOut && t < 200) { vm.consume(t, 1, 0.05); t += 0.05; }
    // 128.8 s of grain, less what the tail-off burns, and the start-up
    expect(t).toBeGreaterThan(125);
    expect(t).toBeLessThan(130);
  });

  it('is flown by a solid stage as by a strap-on', () => {
    const spec = structuredClone(vehicleById('ariane5g')), { engine, dryMass, propellantMass } = booster();
    Object.assign(spec.stages[0], { engine, dryMass, propellantMass, boosters: undefined });
    const vm = new VehicleModel(spec, 5000), st = vm.stages[0], burn = propellantMass / engineMassFlow(engine), { last, mean } = drawn();
    vm.igniteStage(st, 0);
    for (let step = 1; step <= 2000; step++) {
      vm.consume(step * 0.05, 1, 0.05);
      const t = step * 0.05;
      if (step % 400 === 0) expect(Math.abs(st.level - published(t * last / burn) / mean), `T+${t} s`).toBeLessThan(0.03);
    }
  });

  it('is a field of a vehicle file, checked', () => {
    const spec = structuredClone(vehicleById('ariane5g')) as any;
    spec.id = 'own';
    expect(vehicleSpecProblems(spec)).toEqual([]);
    const wrong = (curve: unknown) => {
      const s = structuredClone(spec);
      s.stages[0].boosters[0].engine.thrustCurve = curve;
      return vehicleSpecProblems(s).map((i) => i.path);
    };
    const at = 'stages[0].boosters[0].engine.thrustCurve';
    expect(wrong([[0, 1]])).toEqual([at]);
    expect(wrong([[0, 1], [10, 2], [5, 1]])).toEqual([`${at}[2]`]);
    expect(wrong([[1, 1], [10, 2]])).toEqual([`${at}[0]`]);
    expect(wrong([[0, 1], [10, 0], [20, 1]])).toEqual([`${at}[1]`]);
    expect(wrong([[0, 1], ['x', 2]])).toEqual([`${at}[1]`]);
    // what the flight cannot fly, or a slip: a step in no time and a motor of nothing (the mass was NaN), a level that underflows
    // (it never burned), a spike hundreds of times the mean, and 670 for 6.70 (six times it: the vehicle broke up)
    expect(wrong([[0, 6], [1e-310, 6.7], [129, 0]])).toEqual([`${at}[1]`]);
    expect(wrong([[0, 5e-324], [0.1, 0]])).toEqual([`${at}[0]`]);
    expect(wrong([[0, 1e-200], [100, 1e-200]])).toEqual([`${at}[0]`]);
    expect(wrong([[0, 1000], [1, 1], [1000, 1]])).toEqual([at]);
    expect(wrong([[0, 6], [20, 670], [40, 4], [110, 6], [129, 0]])).toEqual([at]);
    // the unit is free
    expect(wrong([[0, 6e6], [20, 6.7e6], [40, 4e6], [110, 6e6], [129, 0]])).toEqual([]);
    const liquid = structuredClone(spec);
    liquid.stages[0].engine.thrustCurve = [[0, 1], [10, 1]];
    expect(vehicleSpecProblems(liquid).map((i) => i.path)).toEqual(['stages[0].engine.thrustCurve']);
  });

  it('leaves every motor without one on its ramp, to the last bit', () => {
    let solids = 0;
    for (const v of ALL_VEHICLES) for (const st of v.stages) for (const e of [st.engine, ...(st.boosters ?? []).map((b) => b.engine)]) {
      if (!e.solid || e.thrustCurve) continue;
      solids++;
      for (let f = 0; f <= 1; f += 0.05) expect(solidLevel(e, f)).toBe(solidProfile(f, e.peakFactor));
    }
    expect(solids).toBeGreaterThan(8);
  });
});
