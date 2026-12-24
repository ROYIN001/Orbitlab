import { afterEach, describe, expect, it, vi } from 'vitest';
import { lambert } from '../src/astro/tools/lambert';
import { correctTransfer } from '../src/astro/tools/correct';
import { parseIso } from '../src/astro/tools/calendar';
import { keplerUniversal } from '../src/astro/base/kepler';
import { EGM2008_20 } from '../src/astro/base/egm2008-20';
import { moonState, sunState } from '../src/astro/base/sun-moon';
import { propagateCowell, type CowellOptions } from '../src/astro/propagate/core';
import { G0, R_EARTH as R, MU_EARTH as mu } from '../src/physics/constants';
import { dist, norm } from '../src/physics/vec3';
import { budgetFor, CRAFT_LIMITS } from '../src/orbit/budget';
import { circles, endpoints, transfer, type TransferRequest } from '../src/orbit/oe-lambert';
import { experiment, type ForceSettings } from '../src/orbit/oe-flight';
import { refinePosition } from '../src/orbit/oe-ephemeris';
import { runOrbitTool } from '../src/orbit/oe-tools-job';
import { inspectTrack, minimumHeight, sampleTrack, segmentTimes } from '../src/orbit/oe-track';
import { expenditure, VESSEL_BOUNDS, validVessel } from '../src/orbit/oe-vessel';
import sky from './fixtures/astro/sun-moon/de421-sun-moon.json';

const ship = { mass: 1000, propellant: 750, area: 4, cd: 2.2, cr: 1.3, isp: 450, thrust: 5000 };
const all: ForceSettings = { finite: false, utc: '2025-03-20T00:00:00Z', degree: 20, drag: true,
  sun: true, moon: true, radiation: true, activity: 'daily', vessel: ship };
const j2: ForceSettings = { ...all, degree: 2, drag: false, sun: false, moon: false, radiation: false };
const one: TransferRequest = { kind: 'lambert', from: 1200, to: 4500, angle: 145, tilt: 22,
  seconds: 12900, turns: 1, way: 'short' };
const low: TransferRequest = { ...one, from: 400, to: 700, angle: 120, tilt: 0, turns: 0, seconds: 1900 };
function ok(p: TransferRequest, model?: ForceSettings) {
  const progress: number[] = [];
  const r = experiment({ ...p, model }, f => progress.push(f));
  if (r.status !== 'ok') throw Error(r.status);
  if (model) {
    expect(progress.at(-1)).toBe(1);
    expect(progress.every((f,i) => f > (progress[i-1] ?? 0) && f <= 1)).toBe(true);
  }
  return r;
}
function fitted(p: TransferRequest, model: ForceSettings, index = 0) {
  const a = ok(p,model).arcs[index];
  const f = a.flight;
  if (f?.status !== 'corrected') throw Error(f?.status ?? a.status);
  return f;
}

describe('OE-5 independent analytic cases', () => {
  it('matches the existing Skyfield DE421 positions at every in-range reference instant', () => {
    let compared = 0;
    for (const row of sky.instants) {
      const [a,b] = row.tt, tt = { a,b };
      if (a+b < 2458484.5 || a+b > 2458484.5+8039) continue;
      for (const body of ['sun', 'moon'] as const) {
        const r = (body === 'sun' ? sunState(tt) : moonState(tt)).r;
        const [x,y,z] = row[body].r;
        const fixed = refinePosition(tt,body,r);
        expect(dist(fixed,{ x,y,z })).toBeLessThan(body === 'sun' ? 1000 : 100);
      }
      compared++;
    }
    expect(compared).toBe(88);
    const zero = { x:0, y:0, z:0 };
    for (const b of [0, 1.25, 8039]) expect(Number.isFinite(norm(refinePosition({ a:2458484.5, b },'moon',zero)))).toBe(true);
    for (const b of [-0.1,8040,NaN]) expect(() => refinePosition({ a:2458484.5, b },'sun',zero)).toThrow(RangeError);
  });
  it('matches circular quarter turns in either direction with 0–4 extra revolutions', () => {
    const r = R + 700000, v = Math.sqrt(mu / r);
    for (let turns = 0; turns <= 4; turns++) for (const sign of [1,-1]) {
      const seconds = (turns + 0.25) * 2 * Math.PI * r / v;
      const t = ok({ ...low, from: 700, angle: sign === 1 ? 90 : 270, turns, seconds });
      const a = t.arcs.find(x => dist(x.v1,{ x:0,y:sign*v,z:0 }) < 1e-5);
      if (!a) throw Error('circular branch absent');
      expect(a.status).toBe('clear');
      expect(dist(a.v2,{ x:-v,y:0,z:0 })).toBeLessThan(1e-5);
      for (const dv of [a.departure, a.arrival]) expect(Math.abs(dv - (1-sign)*v)).toBeLessThan(1e-5);
      expect(Math.abs(a.height-700000)).toBeLessThan(.001);
      expect(t.direction).toBe(sign === 1 ? 'pro' : 'retro');
    }
  });
  it('matches vis-viva on an exact half ellipse without perturbing the input angle', () => {
    const ra = R + 400000, rb = R + 700000, sma = (ra + rb) / 2;
    const seconds = Math.PI * Math.sqrt(sma ** 3 / mu);
    const p = { ...low, angle:180, seconds, usePlane:true };
    const a = ok(p).arcs[0];
    expect(endpoints(p).b).toEqual({ x:-rb,y:0,z:0 });
    const speed = (r: number) => Math.sqrt(mu * (2/r - 1/sma));
    expect(Math.abs(a.departure - (speed(ra) - Math.sqrt(mu/ra)))).toBeLessThan(1e-5);
    expect(Math.abs(a.arrival - (Math.sqrt(mu/rb) - speed(rb)))).toBeLessThan(1e-5);
    expect(a.height).toBeCloseTo(400000,5);
    for (const way of ['short','long'] as const) {
      const arc = ok({ ...p, way, tilt:90 }).arcs[0];
      expect(arc.v1.z).toBeCloseTo((way==='long' ? -1 : 1) * speed(ra),7);
      expect(Math.abs(arc.v1.y)).toBe(0);
      expect(arc.miss).toBeLessThan(.001);
    }
    for (const normal of [undefined, {x:0,y:0,z:0}, {x:1,y:0,z:1}, {x:0,y:0,z:NaN}]) {
      const { a,b } = endpoints(p);
      expect(lambert(a,b,seconds,mu,'short',0,'left',normal).status).toBe('no-unique-plane');
    }
    for (const angle of [0,360]) expect(transfer({ ...p,angle }).status).toBe('no-unique-plane');
  });
  it('coalesces branches exactly at the least time and suppresses out-of-domain speeds', () => {
    const seconds = ok(one).minimum;
    expect(ok({ ...one, seconds }).arcs).toHaveLength(1);
    const fast = ok({ ...low, from:100000, to:100000, angle:35, seconds:1 }, all).arcs[0];
    expect(fast).toMatchObject({ status:'fast', line:[] });
    expect(fast.flight).toBeUndefined();
  });
  it('finds periapsis on nearly closed long arcs even when endpoint radii round to the same value', () => {
    for (const [angle,seconds] of [[1e-6,4998],[1e-7,3332],[360-1e-6,4998]]) {
      const p: TransferRequest = { ...low, to:400, angle, seconds, way:'long' };
      const arc = ok(p).arcs[0];
      // On an equal-radius ellipse, halfway in time is the opposite apsis.
      const mid = keplerUniversal({ r:endpoints(p).a, v:arc.v1 }, seconds/2, mu);
      expect(norm(mid.r)).toBeLessThan(R-500000);
      expect(arc.height).toBeCloseTo(norm(mid.r)-R,3);
      expect(arc.status).toBe('earth');
      expect(arc.line).toHaveLength(0);
    }
  });
  it('rejects singular, non-finite, stalled and out-of-radius changes', () => {
    const v = [0,0,0], r = [1,2,3];
    for (const fn of [() => r, () => null, () => [Infinity,0,0], (x:number[]) => x.map((y,i) => y+r[i])])
      expect(correctTransfer(v,r,fn,1,.01)).toBeNull();
    const solution = correctTransfer(v,r,x => [1+x[1],2+x[2],3+x[0]],5,.01);
    solution?.v.forEach((u,i) => expect(u).toBeCloseTo([-3,-1,-2][i],8));
    expect(solution?.iterations).toBe(1);
  });
});
describe('OE-5 mass, engine and force integration', () => {
  it('agrees with the existing two-burn budget and a fixed exhaust velocity', () => {
    expect(VESSEL_BOUNDS).toMatchObject(CRAFT_LIMITS);
    expect(validVessel({ ...ship,propellant:999 })).toBe(true);
    expect(validVessel({ ...ship,propellant:999.5 })).toBe(false);
    const burns = [3170,1124].map((x,i) => ({ t:i * one.seconds, dv:{x,y:0,z:0},
      point:'time' as const, vnb:{ prograde:x,normal:0,radial:0 } }));
    const a = budgetFor({ burns,totalDv:4294 }, ship), b = expenditure(ship,3170,1124);
    expect(b.used).toBeCloseTo(a.used,10);
    expect(b.coastMass).toBeCloseTo(a.burns[0].massAfter,10);
    expect(b.secondsB).toBeCloseTo(a.burns[1].duration,10);
    expect(ship.isp * G0 * Math.log(ship.mass / (ship.mass - b.used))).toBeCloseTo(4294,8);
    expect(expenditure(ship,1e-14,0).used).toBeGreaterThan(0);
  });
  it('recovers the rocket equation after subtracting the integrated central acceleration', () => {
    const times = Array.from({ length: 241 }, (_,i) => i / 2);
    const thrust = { force:{x:0,y:5000,z:0}, flow:5000 / (G0 * ship.isp) };
    const opt: CowellOptions = { times, thrust, body:{ ...ship, dragArea:0, srpArea:0 },
      forces:{ field:{degree:0,order:0}, sun:false,moon:false,radiation:false,drag:null },
      eop:() => ({ dut1:0,xp:0,yp:0 }) };
    const epoch = parseIso(all.utc), r = {x:R+400000,y:0,z:0}, v = {x:0,y:7650,z:0};
    const { states } = propagateCowell(r,v,epoch,opt);
    const last = states.at(-1)!;
    const g = states.reduce((sum,s,i) => sum - (i === 0 || i === 240 ? 1 : i%2 ? 4 : 2)
      * EGM2008_20.gm * s.r.y / norm(s.r) ** 3,0) / 6;
    const expected = ship.isp * G0 * Math.log(ship.mass/(ship.mass - 120*thrust.flow));
    expect(Math.abs(last.v.y - v.y - g - expected)).toBeLessThan(1e-7);
    for (const flow of [-1, 10, NaN]) {
      expect(() => propagateCowell(r,v,epoch,{ ...opt,thrust:{ ...thrust,flow } })).toThrow('Invalid powered segment');
    }
  });
  it('closes both one-turn solutions after the uncorrected miss and retains the correct turn sign', () => {
    const t = ok(one,all);
    expect(t.sources).toMatchObject({ held:false, predicted:false, mixed:false });
    for (const [i,a] of t.arcs.entries()) {
      const f = a.flight;
      if (f?.status !== 'corrected') throw Error(f?.status);
      expect(f.rawMiss).toBeGreaterThan(150000);
      expect(f.rawMiss).toBeLessThan(170000);
      expect(f.miss).toBeLessThan(1);
      expect(f.speedError).toBeLessThan(.001);
      expect(f.positionDelta).toBeLessThan(1);
      expect(f.sensitivity).toHaveLength(2);
      for (const miss of f.sensitivity) {
        expect(miss).toBeGreaterThan(i ? 3600 : 3200);
        expect(miss).toBeLessThan(i ? 3700 : 3350);
      }
      expect(f.height).toBeGreaterThan(i ? 1100000 : 350000);
      expect(f.height).toBeLessThan(i ? 1120000 : 370000);
      expect(inspectTrack(f.track,{ ...one, turns:0 })).toBeNull();
      expect(inspectTrack(f.track,{ ...one, way:'long' })).toBeNull();
      expect(sampleTrack(f.track,one.seconds,one.seconds).v).toEqual(f.v2);
    }
  }, 20000);
  it('solves both burn vectors with mass loss and has knots at ignition and cutoff', () => {
    const f = fitted(low,{ ...all,finite:true });
    const power = f.powered!;
    const { a,b } = endpoints(low), target = circles(low,a,b);
    expect(dist(f.v1,target.start)).toBe(0);
    expect(dist(f.v2,target.end)).toBeLessThan(.001);
    expect(f.miss).toBeLessThan(1);
    const cost = expenditure(ship, norm(power.a), norm(power.b));
    expect(cost.used).toBeCloseTo(cost.flow*(power.secondsA+power.secondsB),8);
    for (const t of [power.secondsA,low.seconds-power.secondsB]) {
      const knot = f.track.find(s => Math.abs(s.t-t) < 1e-9)!;
      expect(knot).toBeDefined();
      expect(dist(knot.v,sampleTrack(f.track,low.seconds,t).v)).toBeLessThan(1e-7);
    }
    expect(power.secondsA).toBeGreaterThan(22);
    expect(power.secondsB).toBeGreaterThan(29);
  });
  it('resolves rapid mass loss and rejects an initially reversed projected sweep', () => {
    const vessel = { ...ship, mass:10, propellant:9, isp:580 };
    const m = { ...j2, finite:true, vessel };
    const f = fitted({ ...one, tilt:89 },m);
    const mid = sampleTrack(f.track,one.seconds,f.powered!.secondsA/2);
    // Independent SciPy DOP853 replay with analytic J2 and constant propellant flow.
    expect(norm(mid.r)-R).toBeCloseTo(1200986.435,2);
    expect(norm(mid.v)).toBeCloseTo(5659.869,2);
    const reverse = ok({ ...one, tilt:105 },{ ...m, vessel:{ ...vessel, isp:700 } });
    expect(reverse.arcs.map(a => a.flight?.status)).toEqual(['unresolved','unresolved']);
  }, 20000);
  it('limits interpolation intervals in time and fractional mass, including a nearly empty tank', () => {
    const duration = 172800;
    for (const [span, fraction] of [[12,.9],[107521,.5],[470.123,15000/15001],[.001,.01]]) {
      const rate = fraction / span;
      const times = segmentTimes(duration,span,rate);
      expect(times).toContain(span/2);
      expect(times.at(-1)).toBe(span);
      expect(times.every((t,i) => {
        const start = times[i-1] ?? 0;
        return t > start && t-start <= 12.000001 && rate * (t-start) <= .005 * (1-rate*start);
      })).toBe(true);
    }
    expect(segmentTimes(duration,0)).toEqual([]);
    expect(() => segmentTimes(duration,1,1)).toThrow('Invalid segment');
  });
  it('catches a clearance breach between knots, including a tangential departure', () => {
    // r(t) = R + 120001 + 18(t³ − t²) along X. Both ends are above 120 km.
    const r = { x:R+120001, y:0, z:0 };
    const samples = [{ r, v:{x:0,y:0,z:0}, t:0 },{ r, v:{x:18,y:0,z:0}, t:1 }];
    expect(minimumHeight(samples)).toBeCloseTo(120001-8/3,5);
    const vessel = { ...ship, mass:10, propellant:9, isp:700 };
    const p = { ...low, from:120.002, to:12000, angle:145, tilt:88, seconds:4416 };
    const f = ok(p,{ ...j2, finite:true, vessel }).arcs[0].flight;
    expect(f?.status).toBe('low'); // independent minimum 119997.045 m
    expect(f).not.toHaveProperty('track');
  });
  it('approaches the impulsive coast as the burns shorten', () => {
    const impulse = fitted(low,j2);
    const cost = (v: typeof impulse) => v.departure + v.arrival;
    const change = (mass: number) => {
      const f = fitted(low, { ...j2,finite:true,vessel:{ ...ship,mass,propellant:0.75*mass } });
      return Math.abs(cost(f) - cost(impulse));
    };
    const short = change(10);
    expect(short).toBeLessThan(.1);
    expect(short).toBeLessThan(change(1000) / 50);
  });
  it('continues the eccentric branch through two days at the requested thrust', () => {
    const seconds = 172800;
    const from = (Math.cbrt(mu*(seconds/(1.75*2*Math.PI))**2) - R)/1000;
    const request: TransferRequest = { ...one, from, to:from, angle:270, tilt:3, way:'long', seconds };
    const f = fitted(request,{ ...j2, finite:true },1);
    expect(f.rawMiss).toBeGreaterThan(3e7);
    expect(f.miss).toBeLessThan(1);
    expect(f.powered!.velocityMiss).toBeLessThan(.001);
    const burn = expenditure(ship,f.departure,f.arrival);
    expect(burn.short).toBe(false);
    expect(f.powered!.secondsA).toBeCloseTo(burn.secondsA,8);
    expect(f.powered!.secondsB).toBeCloseTo(burn.secondsB,8);
    const beyond = ok({ ...request, seconds:seconds+1 },{ ...j2, finite:true });
    expect(beyond.arcs.map(a => a.flight?.status)).toEqual(['limit','limit']);
  }, 20000);
  it('distinguishes the force models, including rotating air and solar radiation pressure', () => {
    const p = { ...low,from:240,to:325,seconds:1800 };
    const check = (m: ForceSettings) => fitted(p,m).rawMiss!;
    const a = check(all);
    expect(Math.abs(a - check({ ...all, drag:false }))).toBeGreaterThan(1);
    expect(Math.abs(a - check({ ...all, activity:'low' }))).toBeGreaterThan(1);
    expect(Math.abs(a - check({ ...all, radiation:false }))).toBeGreaterThan(1e-4);
    expect(Math.abs(a - check({ ...all, sun:false, moon:false }))).toBeGreaterThan(.1);
    expect(Math.abs(a - check(j2))).toBeGreaterThan(10);
  }, 15000);
  it('blocks inadequate fuel, overlapping thrust, unverified heights and out-of-range durations', () => {
    const limited = (propellant:number) => ({ ...j2, vessel:{ ...ship,propellant } });
    const status = (p:TransferRequest,m:ForceSettings) => ok(p,m).arcs[0].flight?.status;
    expect(status(low,limited(0))).toBe('shortfall');
    expect(status(one,limited(0))).toBe('fuel');
    expect(status(low,limited(35))).toBe('reserve');
    expect(status(low,{ ...j2,finite:true,vessel:{ ...ship,thrust:1 } })).toBe('overlap');
    expect(status({ ...low,from:100 },j2)).toBe('low');
    expect(status({ ...low,seconds:172801 },j2)).toBe('limit');
    expect(ok({ ...low,seconds:1250 },j2).arcs[0].flight).toBeUndefined();
  });
  it('uses the fitted propellant demand even if the initial guess needs more than the tank holds', () => {
    const finite = (propellant:number) => ({ ...all,finite:true,vessel:{ ...ship,propellant } });
    const f = fitted(one,finite(600),1);
    expect(f.seedIssue).toBe('fuel');
    expect(f.rawMiss).toBeNull();
    const required = expenditure(ship,f.departure,f.arrival).used;
    expect(required).toBeGreaterThan(586);
    expect(required).toBeLessThan(588);
    const near = ok(one,finite(required - 1e-5)).arcs[1].flight;
    expect(near?.status).toBe('shortfall');
    expect(near).not.toHaveProperty('track');
    expect(near).not.toHaveProperty('miss');
  }, 90000); // up to 17 s on CI
  it('distinguishes forecast inputs, table boundaries and invalid data', () => {
    const future = '2040-02-29T00:00:00Z';
    expect(ok(low,{ ...all,utc:future }).sources).toMatchObject({ held:true, mixed:true });
    expect(ok(low,{ ...j2,utc:future }).sources).toMatchObject({ held:true, mixed:false });
    for (const m of [{ utc:'2025-02-29T00:00:00Z' },{ utc:'2041-01-01T00:00:00Z' },
      { vessel:{ ...ship,propellant:1000 } },{ vessel:{ ...ship,cd:NaN } },{ vessel:{ ...ship,thrust:0 } }]) {
      expect(experiment({ ...one,model:{ ...all,...m } }).status).toBe('invalid');
    }
  });
});
class TestWorker extends EventTarget {
  static instance: TestWorker;
  constructor() { super(); TestWorker.instance=this; }
  onmessage!: (event:{data:unknown}) => void;
  postMessage = vi.fn();
  terminate = vi.fn();
}

describe('OE-5 worker boundary', () => {
  afterEach(() => vi.unstubAllGlobals());
  function launch(model = j2) {
    vi.stubGlobal('Worker',TestWorker);
    const ctrl = new AbortController(), progress = vi.fn();
    const promise = runOrbitTool({ ...low,model },ctrl.signal,progress);
    return { ctrl,progress,promise,worker:TestWorker.instance };
  }
  it('rejects malformed data, missing physics and incomplete samples', async () => {
    const t = ok(low,j2), a = t.arcs[0], f = a.flight!;
    if (f.status !== 'corrected') throw Error(f.status);
    const reply = (flight:unknown) => ({ ...t,arcs:[{ ...a,flight }] });
    for (const data of [null,{progress:NaN},{progress:2},reply(undefined),{...t,sources:undefined},
      reply({ ...f,miss:1.01 }),reply({ ...f,track:f.track.slice(1) }),reply({ ...f,speedError:.0011 }),
      reply({ ...f,sensitivity:[0,NaN] }),reply({ ...f,sensitivity:[1] }),
      reply({ ...f,track:[...f.track.slice(0,-1),f.track[0]] })]) {
      const { worker,promise } = launch();
      worker.onmessage({data});
      await expect(promise).rejects.toThrow('Orbit worker failed');
      expect(worker.terminate).toHaveBeenCalledOnce();
    }
    const { worker,promise } = launch();
    worker.onmessage({ data:t });
    await expect(promise).resolves.toBe(t);
  });
  it('rechecks the burn timing, clearance, direction and endpoint velocities in the reply', async () => {
    const model = { ...j2, finite:true }, good = ok(low,model);
    for (const fault of ['durationA','durationB','height','centre','direction','start','end','grid','none']) {
      const data = structuredClone(good);
      const f = data.arcs[0].flight;
      if (f?.status !== 'corrected') throw Error(f?.status);
      if (fault === 'durationA') f.powered!.secondsA = 0;
      if (fault === 'durationB') f.powered!.secondsB += 1;
      if (fault === 'height') f.height += 10;
      if (fault === 'centre') f.track[100].r = { x:0,y:0,z:0 };
      if (fault === 'direction') f.track[10].v.y *= -1;
      if (fault === 'start') f.v1.x += 400;
      if (fault === 'end') f.v2.y += 400;
      if (fault === 'grid') f.track[1].t *= .9;
      const { worker,promise } = launch(model);
      worker.onmessage({data});
      if (fault === 'none') await expect(promise).resolves.toBe(data);
      else await expect(promise,fault).rejects.toThrow('Orbit worker failed');
      expect(worker.terminate).toHaveBeenCalledOnce();
    }
  });
  it('discards late progress and results after cancel', async () => {
    const { worker,promise,ctrl,progress } = launch(), send = worker.onmessage;
    send({data:{progress:.5}});
    ctrl.abort();
    send({data:{progress:1}});
    send({data:ok(low,j2)});
    await expect(promise).rejects.toBe(ctrl.signal.reason);
    expect(progress).toHaveBeenCalledExactlyOnceWith(.5);
    expect(worker.terminate).toHaveBeenCalledOnce();
  });
});
