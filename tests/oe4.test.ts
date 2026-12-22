import { afterEach, describe, expect, it, vi } from 'vitest';
import { jd2, utcToTai } from '../src/astro/base/time';
import { utcAfter } from '../src/astro/propagate/environment';
import { flySegment } from '../src/astro/tools/burn';
import { DEG, R_EARTH } from '../src/physics/constants';
import { dist, norm } from '../src/physics/vec3';
import { budgetFor, craftAfter, defaultCraft } from '../src/orbit/budget';
import { tableEop } from '../src/orbit/eop-table';
import { isBound, orbitFacts, orbitFromState, secularRates, stateAt, type Orbit } from '../src/orbit/kepler';
import { defaultSettings, makePlan, porkchopAxes, porkchopMinimum, rendezvousTarget } from '../src/orbit/maneuver-setup';
import { circularizeAtApogee, isPlan, manual, porkchop, rendezvous, stateOnPlan, type Plan, type PlanError } from '../src/orbit/maneuvers';
import { finiteTransfer, type FiniteRequest } from '../src/orbit/oe-finite';
import { validFinite, validRendezvous } from '../src/orbit/oe-plan-check';
import { searchRendezvous, type RendezvousRequest } from '../src/orbit/oe-rendezvous';
import { sampleTrack } from '../src/orbit/oe-track';
import { runOrbitTool } from '../src/orbit/oe-tools-job';
import { plannerJobsIn } from '../src/ui/orbit/oe4/runner';
import { presetOrbit } from '../src/orbit/presets';

const jd = 2461309.5;
function circle(h: number, inc: number, phase = 0, node = 0): Orbit {
  return { a: R_EARTH+h, e: 0, i: inc*DEG, raan: node*DEG, argp: 0, m0: phase*DEG, jd0: jd };
}
function ok(p: Plan | PlanError) {
  if (!isPlan(p)) throw Error(p.error);
  return p;
}
const leo = circle(400e3, 51.6), target = circle(800e3, 52.6, -6, 2);
const fast = { mass: 800, propellant: 500, isp: 350, thrust: 5000 };
const comsat = { mass: 5500, propellant: 2475, isp: 321, thrust: 490 };
const request: RendezvousRequest = { kind: 'rendezvous', chaser: leo, target,
  search: 'best', start: 0, dep: 600, tof: 2800, j2: true };
const single = (dv: number, start = leo) => ok(manual(start, 0,
  [{ point: 'now', vnb: { prograde: dv, normal: 0, radial: 0 } }], false));

function fly(p: FiniteRequest) {
  const ticks: number[] = [];
  const f = finiteTransfer(p, x => ticks.push(x));
  if (f.status !== 'ok') throw Error(f.status);
  expect(validFinite(structuredClone(f), p)).toBe(true);
  expect(ticks.at(-1)).toBe(1);
  expect(ticks.every((x,j) => x > (ticks[j-1] ?? 0))).toBe(true);
  return f;
}

describe('OE-4 timing grid and in-plane and out-of-plane targets', () => {
  // with J2 on, the costs of OE-9 step 2's drift rates (229.464783, 270.188281, 229.890541 and 426.788808 before)
  for (const [i, offset, j2, bestI, bestJ, bestCost] of [
    [0, 0, true, 60, 22, 229.191072], [51.6, 0, true, 61, 19, 270.163870],
    [98, 0, true, 61, 18, 229.867347], [51.6, 1, true, 61, 15, 426.787277],
    [51.6, 1, false, 61, 15, 384.018515],
  ] as const) {
    it(`replays every selectable cell · i=${i}°, Δi=${offset}°, J2=${j2}`, () => {
      const a = circle(400e3, i), b = circle(800e3, i+offset, -6, 2*offset);
      const input = { ...request, chaser: a, target: b, j2 };
      const ticks: number[] = [];
      const result = searchRendezvous(input, f => ticks.push(f));
      expect(validRendezvous(structuredClone(result), input)).toBe(true);
      expect(ticks.at(-1)).toBe(1);
      expect(ticks.every((x,j) => x > (ticks[j-1] ?? 0))).toBe(true);
      const { deps, tofs } = porkchopAxes(a,b);
      const grid = result.grid!;
      const best = porkchopMinimum(grid)!;
      expect([best.i,best.j]).toEqual([bestI,bestJ]);
      expect(Math.abs(best.dv-bestCost)).toBeLessThan(.0001);
      expect(ok(result.plan).totalDv).toBe(best.dv);
      let misses = 0, speeds = 0, count = 0, low = Infinity;
      for (const [col, row] of grid.entries()) for (const [j, cost] of row.entries()) {
        const d = deps[col], dt = tofs[j];
        const p = rendezvous(a,b,d,dt,j2);
        if (!isPlan(p)) {
          if (!Number.isNaN(cost)) throw Error(`Invalid transfer at ${col},${j}`);
          continue;
        }
        if (p.totalDv !== cost) throw Error(`Different cost at ${col},${j}`);
        const actual = stateOnPlan(p, d+dt, j2), goal = stateAt(b, d+dt, j2);
        const before = stateAt(p.segments[1].orbit, dt, j2);
        misses = Math.max(misses, dist(actual.r,goal.r), dist(before.r,goal.r));
        speeds = Math.max(speeds, dist(actual.v,goal.v));
        for (let k = 0; k <= 20; k++) low = Math.min(low, norm(stateOnPlan(p, d+dt*k/20, j2).r)-R_EARTH);
        count++;
      }
      expect(count).toBeGreaterThan(1000);
      expect(misses).toBeLessThan(.1);
      expect(speeds).toBeLessThan(.0001);
      expect(low).toBeGreaterThanOrEqual(100000);
    });
  }

  it('uses the node, inclination and argument-of-latitude offset at epoch, then elapsed seconds from Now', () => {
    const s = { ...defaultSettings('rendezvous',leo), targetPhase: -6*DEG, targetAlt: 800000,
      targetPlane: { i: target.i, raan: target.raan }, dep: 570, tof: 2800 };
    expect(rendezvousTarget(s,leo)).toEqual(target);
    const input = { ...request, search: 'point' as const, start: 30, dep: s.dep };
    const manual = searchRendezvous(input, () => {});
    expect(manual.plan).toEqual(makePlan(s,leo,30,true));
    expect(validRendezvous(manual,input)).toBe(true);
    expect(ok(manual.plan).arrival).toBe(3400);
    expect(validRendezvous({ ...manual, dep: 600 }, input)).toBe(false);
    const shifted = { ...target, jd0: jd+120/86400 };
    const p = ok(rendezvous(leo, shifted, 600, 2800, true));
    expect(dist(stateOnPlan(p,3400,true).r,stateAt(shifted,3400+(jd-shifted.jd0)*86400,true).r)).toBeLessThan(.1);
  });

  it('rejects degenerate endpoints, open secular solutions and incomplete replies', () => {
    expect(isPlan(rendezvous(leo,leo,0,0,true))).toBe(false);
    expect(isPlan(rendezvous(leo,target,0,1,true))).toBe(false);
    const r = searchRendezvous({ ...request, search: 'grid' }, () => {});
    expect(validRendezvous(r, { ...request, search: 'grid' })).toBe(true);
    expect(validRendezvous(r, request)).toBe(false);
    r.grid![0][1] = Infinity;
    expect(validRendezvous(r, { ...request, search: 'grid' })).toBe(false);
  });

  it('can return to the original J2-off plane, including 360 degrees, without changing its grid', () => {
    let previous: number[][] | undefined;
    for (const node of [0,360]) {
      const input = { ...request, target: circle(800e3,51.6,-6,node), j2: false };
      const result = searchRendezvous(input, () => {});
      expect(validRendezvous(result,input)).toBe(true);
      if (previous) expect(result.grid).toEqual(previous);
      previous = result.grid;
    }
  });

  it('checks the coast from plan start, including a perigee between safe endpoints', () => {
    const chaser = { ...leo, e: 400000/leo.a, m0: Math.PI };
    const aim = { ...leo, a: R_EARTH+800000, m0: Math.PI-6*DEG };
    const T = 2*Math.PI/secularRates(chaser,true).meanMotion;
    expect(rendezvous(chaser,aim,T,2800,true)).toEqual({error:'hitsEarth'});
    expect(porkchop(chaser,aim,[T],[2800],true)[0][0]).toBeNaN();
    const input = { ...request, chaser, target:aim, start:T-30, dep:30, search:'point' as const };
    const late = searchRendezvous(input, () => {});
    expect(ok(late.plan).arrival).toBe(T+2800);
    expect(validRendezvous(late,input)).toBe(true);
    expect(validRendezvous({ ...late, dep:T },{ ...input, start:0, dep:T })).toBe(false);
    const push = ok(manual(chaser,T,[{point:'now',vnb:{prograde:10,normal:0,radial:0}}],true));
    const arc = { kind:'finite' as const, plan:push, craft:fast, j2:true };
    expect(finiteTransfer(arc).status).toBe('low');
    expect(fly({ ...arc, planStart:T-30 }).mode).toBe('replay');
  });
});

describe('OE-4 centred engine burns', () => {
  it('can preview an escape but cannot treat the cutoff as a bound orbit', () => {
    const f = fly({ kind:'finite', plan:single(4000), j2:false,
      craft: { mass:200, propellant:150, thrust:5000, isp:450 } });
    expect(isBound(f.final)).toBe(false);
    expect(f.mode).toBe('replay');
  });

  it('recomputes the circle constraints from the received state, even for a self-consistent orbit and track', () => {
    const plan = ok(circularizeAtApogee(presetOrbit('gto',jd),0,3,false));
    const p: FiniteRequest = {kind:'finite',plan,craft:comsat,j2:false};
    const f = fly(p);
    for (const change of ['radial','normal','reverse','height'] as const) {
      const wrong = structuredClone(f);
      const { r,v } = wrong.end;
      if (change==='radial') v.x += 100;
      if (change==='normal') v.z += 100;
      if (change==='reverse') { v.x *= -1; v.y *= -1; v.z *= -1; }
      if (change==='height') r.x -= 100;
      wrong.final = orbitFromState(r,v,f.final.jd0);
      wrong.track[wrong.track.length-1] = { ...wrong.end,t:f.track.at(-1)!.t };
      expect(validFinite(wrong,p),change).toBe(false);
    }
    const replay = fly({ ...p, plan:{...plan,kind:'manual'} });
    expect(validFinite({ ...replay, mode:'circle' },p)).toBe(false);
  });
  for (const j2 of [false, true]) {
    it(`hits a moving target in a different plane at actual cutoff · J2=${j2}`, () => {
      const plan = ok(rendezvous(leo, target, 600, 2800, j2));
      const p: FiniteRequest = { kind: 'finite', plan, target, craft: fast, j2 };
      const f = fly(p);
      const aim = stateAt(target, f.arrival, j2);
      expect(f.mode).toBe('meet');
      expect(f.arrival).toBeGreaterThan(plan.arrival);
      expect(f.iterations).toBeGreaterThan(0);
      expect(dist(f.end.r,aim.r)).toBeLessThan(1);
      expect(dist(f.end.v,aim.v)).toBeLessThan(.001);
      const budget = budgetFor(f, fast);
      expect(Math.abs(budget.used-budgetFor(plan,fast).used)).toBeGreaterThan(.1);
      expect(craftAfter(budget).mass).toBeCloseTo(fast.mass*Math.exp(-f.totalDv/(fast.isp*9.80665)), 9);
      expect(craftAfter(budget).propellant).toBe(budget.left);
      const first = f.burns[0].ignition;
      for (const [k,b] of f.burns.entries()) {
        expect((b.ignition+b.cutoff)/2).toBeCloseTo(plan.burns[k].t, 9);
        expect(b.cutoff-b.ignition).toBeCloseTo(budget.burns[k].duration, 8);
        for (const time of [b.ignition,b.cutoff]) {
          const s = f.track.find(row => row.t === time-first)!;
          const view = sampleTrack(f.track,f.arrival-first,time-first);
          expect(dist(view.r,s.r)).toBeLessThan(1e-6);
          expect(dist(view.v,s.v)).toBeLessThan(1e-6);
        }
      }
      expect(validFinite({ ...f, track: f.track.slice(1) },p)).toBe(false);
      expect(validFinite({ ...f, totalDv: plan.totalDv },p)).toBe(false);
      expect(validFinite({ ...f, arrival: plan.arrival },p)).toBe(false);
      expect(validFinite({ ...f, speedError: .001 },p)).toBe(false);
    });
  }

  it('uses one apogee per revolution with drift and retains the original planner times', () => {
    const plan = ok(circularizeAtApogee(presetOrbit('gto',jd), 0, 3, true));
    const frozen = structuredClone(plan);
    const f = fly({ kind:'finite', plan, craft: comsat, j2:true });
    expect(plan).toEqual(frozen);
    expect(f.burns[2].ignition-f.burns[1].cutoff).toBeGreaterThan(30000);
    expect(f.final.e).toBeLessThan(1e-6);
    expect(f.height).toBeGreaterThan(100000);
  });

  it('centres even a burn at epoch and approaches the impulse as thrust rises from 1 N', () => {
    const plan = single(.1);
    let loss = Infinity, miss = Infinity;
    for (const thrust of [1,10,100,1000]) {
      const f = fly({ kind:'finite', plan, craft: { ...fast, thrust }, j2:false });
      expect(f.burns[0].ignition).toBe(-f.arrival);
      const expected = stateOnPlan(plan, f.arrival, false);
      const delta = dist(expected.v, f.end.v);
      expect(delta).toBeLessThan(miss);
      expect(Math.abs(f.burns[0].loss)).toBeLessThan(loss);
      loss = Math.abs(f.burns[0].loss);
      miss = delta;
    }
    expect(miss).toBeLessThan(1e-6);
  });

  it('refuses missing, colliding, starved, excessively long and already low arcs', () => {
    const trial = (plan: Plan, patch = {}) => finiteTransfer({ kind:'finite', plan,
      craft: { ...defaultCraft(), ...patch }, j2:false }).status;
    const push = { point:'now' as const, vnb: { prograde: 100, normal: 0, radial: 0 } };
    expect(trial(ok(manual(leo, 0, [push,push], false)))).toBe('overlap');
    expect(trial(single(0))).toBe('invalid');
    expect(trial(single(100), { propellant:0 })).toBe('fuel');
    expect(trial(single(100), { thrust:.01 })).toBe('limit');
    expect(trial(single(100), { isp:NaN })).toBe('invalid');
    expect(trial(single(10, circle(90000,0)))).toBe('low');
    expect(trial(ok(rendezvous(leo,target,600,2800,true)))).toBe('invalid');
  });

  it('inverts the gravity-only flow at the correct absolute orientation and refuses reversed thrust', () => {
    const epoch = jd2(2460390), span = orbitFacts(leo,false).period/3;
    const options = { body: { mass: 1000, cr: 1, cd: 2, srpArea: 1, dragArea: 1 },
      forces: { field: { degree: 2, order: 0 }, drag: null, moon: false, sun: false, radiation: false },
      times: [span], eop: tableEop, environment: 'exact' as const };
    const start = stateAt(leo, 0, false);
    const a = flySegment(start, epoch, options)!;
    const back = { ...options, backwardGravity: true };
    const b = flySegment(a.end, utcAfter(utcToTai(epoch),span), back)!;
    expect(dist(start.r,b.end.r)).toBeLessThan(.001);
    expect(dist(start.v,b.end.v)).toBeLessThan(.000001);
    expect(() => flySegment(start, epoch, { ...back, thrust: { force:{ x:1,y:0,z:0 }, flow:.01 } })).toThrow(RangeError);
  });
});

class WorkerStub extends EventTarget {
  static latest: WorkerStub;
  constructor() { super(); WorkerStub.latest = this; }
  onmessage!: (event: { data: unknown }) => void;
  postMessage = vi.fn();
  terminate = vi.fn();
}

describe('OE-4 worker lifetime', () => {
  it('accepts named and generated namespaces on a fresh module retry', async () => {
    const jobs = await import('../src/orbit/oe-tools-job');
    expect(plannerJobsIn(jobs)).toBe(jobs);
    expect(plannerJobsIn({ r:jobs, s:jobs.FRAMES })).toBe(jobs);
    expect(() => plannerJobsIn({ unrelated:() => {} })).toThrow();
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });
  const point: RendezvousRequest = { ...request, search: 'point' };
  const arc: FiniteRequest = { kind: 'finite', plan: single(100), craft: fast, j2: false };
  function launch(input: FiniteRequest | RendezvousRequest) {
    vi.stubGlobal('Worker', WorkerStub);
    const ctrl = new AbortController(), progress = vi.fn();
    const promise = input.kind === 'finite' ? runOrbitTool(input,ctrl.signal,progress)
      : runOrbitTool(input,ctrl.signal,progress);
    const worker = WorkerStub.latest;
    expect(worker.postMessage).toHaveBeenCalledExactlyOnceWith(input);
    return { worker, ctrl, progress, promise };
  }
  it('only accepts complete results for this flight, then releases the job', async () => {
    const f = fly(arc);
    const r = searchRendezvous(point, () => {});
    const short = structuredClone(f);
    short.track.splice(5,1);
    const throughEarth = structuredClone(f);
    throughEarth.track[5].r.x = throughEarth.track[5].r.y = throughEarth.track[5].r.z = 0;
    const different = structuredClone(r);
    ok(different.plan).burns[0].dv.x += 20;
    for (const [input, data, pass] of [
      [arc, f, true], [point, r, true], [arc, { status: 'fuel' }, true],
      [arc, null, false], [point,{ progress: Infinity },false],
      [arc,short,false], [arc,throughEarth,false], [arc,{ ...f, height:NaN },false],
      [point,different,false], [point,{ ...r, tof: 2801 },false],
    ] as const) {
      const {worker,promise} = launch(input);
      worker.onmessage({ data });
      if (pass) await expect(promise).resolves.toBe(data);
      else await expect(promise).rejects.toThrow('Orbit worker failed');
      expect(worker.terminate).toHaveBeenCalledOnce();
    }
  });
  it('ignores a late result and progress after Stop, including during a search', async () => {
    for (const input of [request, arc]) {
      const {worker,ctrl,progress,promise} = launch(input);
      const send = worker.onmessage;
      send({ data: { progress:.5 } });
      ctrl.abort();
      send({ data: { progress:1 } });
      send({ data: { status:'ok' } });
      await expect(promise).rejects.toBe(ctrl.signal.reason);
      expect(progress).toHaveBeenCalledExactlyOnceWith(.5);
      expect(worker.terminate).toHaveBeenCalledOnce();
    }
  });
  it('terminates a silent job at the existing timeout', async () => {
    vi.useFakeTimers();
    const {worker,promise} = launch(arc);
    const checked = expect(promise).rejects.toThrow('Orbit worker failed');
    await vi.advanceTimersByTimeAsync(60000);
    await checked;
    expect(worker.terminate).toHaveBeenCalledOnce();
  });
});
