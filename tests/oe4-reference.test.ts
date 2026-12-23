import { describe, expect, it } from 'vitest';
import reference from './fixtures/astro/tools/finite/oe4.json';
// The secular rows are of section 9's rates of S20-3B-OE9 (OE-9 step 2), made by make_oe4_secular.py beside the file.
import drift from './fixtures/astro/tools/drift/oe4-secular.json';
import { G0, DEG, R_EARTH } from '../src/physics/constants';
import { addScaled, dist, norm, normalize, scale } from '../src/physics/vec3';
import { jd2, eopAt, utcToTai, type Jd2 } from '../src/astro/base/time';
import { utcAfter } from '../src/astro/propagate/environment';
import { flySegment, gravityLoss } from '../src/astro/tools/burn';
import { EOP_TABLE } from '../src/orbit/eop-table';
import { budgetFor } from '../src/orbit/budget';
import { finiteTransfer } from '../src/orbit/oe-finite';
import { circularizeAtApogee, isPlan, rendezvous, stateOnPlan } from '../src/orbit/maneuvers';
import { presetOrbit } from '../src/orbit/presets';
import { stateAt } from '../src/orbit/kepler';

const vec = (x: number[], k = 0) => ({ x: x[k], y: x[k+1], z: x[k+2] });
const state = (x: number[]) => ({ r: vec(x), v: vec(x, 3) });
const utc = jd2(reference.epoch);
const options = (mass: number, j2: boolean, dt: number) => ({
  body: { mass, cr: 1, cd: 2, srpArea: 1, dragArea: 1 },
  forces: { field: { degree: j2 ? 2 : 0, order: 0 }, drag: null, moon: false, sun: false, radiation: false },
  times: [dt], environment: 'exact' as const, eop: (u: Jd2) => eopAt(EOP_TABLE, u),
});

describe('OE-4 numerical witnesses', () => {
  for (const test of reference.orekit) {
    it(`Orekit · ${test.name} · ${test.arcs[0].seconds} s · J2=${test.j2}`, () => {
      let y = state(test.initial), mass = test.mass, time = 0;
      for (const row of test.arcs) {
        const epoch = utcAfter(utcToTai(utc), time);
        const opts = options(mass, test.j2, row.seconds);
        const force = row.force && vec(row.force);
        const thrust = force ? { force, flow: norm(force)/(test.isp*G0) } : undefined;
        const arc = flySegment(y, epoch, { ...opts, thrust });
        if (!arc) throw Error('Stopped');
        expect(dist(arc.end.r, vec(row.end))).toBeLessThan(.02);
        expect(dist(arc.end.v, vec(row.end, 3))).toBeLessThan(.00002);
        expect(Math.abs(arc.mass - row.mass)).toBeLessThan(1e-7);
        if (force) {
          const dv = G0*test.isp*Math.log(mass/arc.mass);
          const loss = gravityLoss(y, arc.end, epoch, row.seconds, dv, opts);
          expect(Math.abs(loss - row.loss!)).toBeLessThan(.00002);
          if (test.robbins !== undefined) expect(Math.abs(loss/test.robbins - 1)).toBeLessThan(.10);
        }
        y = arc.end;
        mass = arc.mass;
        time += row.seconds;
      }
    });
  }

  it('Curtis, 480 km · approximate continuous velocity steering by 128 short GCRF arcs', () => {
    const p = reference.curtis, dt = p.duration/128;
    let mass = p.mass, y = state(p.start);
    for (let j = 0; j < 128; j++) {
      // Predictor for the midpoint direction. Its axial acceleration
      // does not turn the velocity to first order.
      const mid = addScaled(y.v, y.r, -398600e9 * dt / (2 * norm(y.r)**3));
      const thrust = { force: scale(normalize(mid), p.thrust), flow: p.thrust/p.c };
      const a = flySegment(y, utcAfter(utcToTai(utc), dt*j), { ...options(mass, false, dt), thrust });
      if (!a) throw Error('Stopped');
      y = a.end;
      mass = a.mass;
    }
    expect(Math.abs(p.c*Math.log(p.mass/mass)/p.dv - 1)).toBeLessThan(.01);
    expect(Math.abs(norm(y.v)/norm(vec(p.end, 3))-1)).toBeLessThan(.0001);
    expect(dist(y.v, vec(p.end, 3))).toBeLessThan(.1);
  });

  for (const test of reference.gto) {
    it(`GTO · comsat, ${test.count} apogee(s) vs SciPy`, () => {
      const craft = { mass: 5500, propellant: 2475, isp: 321, thrust: 490 };
      const plan = circularizeAtApogee(presetOrbit('gto', reference.epoch), 0, test.count, false);
      if (!isPlan(plan)) throw Error(plan.error);
      const f = finiteTransfer({ kind: 'finite', plan, craft, j2: false });
      if (f.status !== 'ok') throw Error(f.status);
      const { r, v } = f.end;
      const budget = budgetFor(f, craft);
      expect(budget.enough).toBe(true);
      expect(Math.abs(f.totalDv / test.dv - 1)).toBeLessThan(.01);
      expect(Math.abs(craft.mass-budget.used-test.mass)).toBeLessThan(.1);
      expect(f.burns).toHaveLength(test.count);
      f.burns.forEach(({ dv }, k) => expect(dist(dv, vec(test.commands[k]))).toBeLessThan(.1));
      if (test.count === 1) {
        expect(f.mode).toBe('replay');
        expect(dist(r, vec(test.end))).toBeLessThan(1);
        expect(dist(v, vec(test.end, 3))).toBeLessThan(.001);
      } else {
        expect(f.mode).toBe('circle');
        expect(Math.abs(norm(r)-42164137)).toBeLessThan(1);
        expect(Math.abs(r.z)).toBeLessThan(1);
        expect(Math.abs(v.z)).toBeLessThan(.001);
        expect(Math.abs(norm(v)-Math.sqrt(398600441800000/42164137))).toBeLessThan(.001);
        expect(Math.abs((v.x*r.x + v.y*r.y + v.z*r.z)/norm(r))).toBeLessThan(.001);
        expect(r.x*v.y-r.y*v.x).toBeGreaterThan(0);
      }
    });
  }

  for (const row of drift.secular) {
    it(`independent secular solution · i=${row.inc}, offset=${row.di}°, node=${row.node}°`, () => {
      const start = { a: R_EARTH+400000, e: 0, i: row.inc*DEG, raan: 0, argp: 0, m0: 0, jd0: 2461309.5 };
      const target = { ...start, a: R_EARTH+800000, i: (row.inc+row.di)*DEG, raan: row.node*DEG, m0: -6*DEG };
      const plan = rendezvous(start, target, 600, 2800, true);
      if (!isPlan(plan)) throw Error(plan.error);
      expect(dist(plan.burns[0].dv, vec(row.first))).toBeLessThan(.0001);
      expect(dist(plan.burns[1].dv, vec(row.last))).toBeLessThan(.0001);
      const end = stateOnPlan(plan, 3400, true), aim = stateAt(target, 3400, true);
      expect(dist(end.r, aim.r)).toBeLessThan(.1);
      expect(dist(end.v, aim.v)).toBeLessThan(.0001);
    });
  }
});
