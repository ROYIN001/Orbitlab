/** OE-4. Fixed GCRF commands centred on the planner's impulsive times.
 * The planner supplies the ignition state and the moving target. Between
 * ignition and cutoff the entire flight, including coasts, is Cowell. */
import type { State } from '../astro/base/frames';
import { jd2, utcToTai, eopAt } from '../astro/base/time';
import { flySegment, gravityLoss } from '../astro/tools/burn';
import { correctTransfer } from '../astro/tools/correct';
import { utcAfter } from '../astro/propagate/environment';
import type { Forces } from '../astro/propagate/core';
import { MU_EARTH } from '../physics/constants';
import { cross, dist, dot, norm, normalize, scale, sub, type Vec3 } from '../physics/vec3';
import { budgetFor, craftProblem, type Craft } from './budget';
import { EOP_TABLE, tableEop } from './eop-table';
import { orbitFromState, stateAt, type Orbit } from './kepler';
import { circularizeAtApogee, entersDuringCoast, ENTRY_ALTITUDE, isPlan, toVnb, type Plan, type PlanBurn } from './maneuvers';
import { expenditure } from './oe-vessel';
import { minimumHeight, segmentTimes, type Sample } from './oe-track';

export interface FiniteRequest {
  kind: 'finite';
  plan: Plan;
  craft: Craft;
  j2: boolean;
  target?: Orbit;
  /** Planner start in seconds from epoch. A centred ignition can precede this. */
  planStart?: number;
}

export type FiniteBurn = PlanBurn & { ignition: number; cutoff: number; loss: number };
export interface FiniteFlight {
  status: 'ok';
  mode: 'replay' | 'circle' | 'meet';
  burns: FiniteBurn[];
  totalDv: number;
  arrival: number;
  end: State;
  final: Orbit;
  /** Seconds since first ignition. Burn and arrival times use the planner epoch. */
  track: Sample[];
  height: number;
  miss: number;
  speedError: number;
  iterations: number;
  orientation: 'data' | 'predicted' | 'held' | 'none';
}
type Issue = 'invalid' | 'overlap' | 'limit' | 'fuel' | 'low' | 'unresolved';
export type FiniteResult = FiniteFlight | { status: Issue };

const xyz = (v: Vec3) => [v.x, v.y, v.z];
const part = (x: number[], k: number) => ({ x: x[k], y: x[k+1], z: x[k+2] });
const maxSpan = 7 * 86400;

function solve({ plan, craft, target, j2, planStart = 0 }: FiniteRequest, progress: (fraction: number) => void): FiniteResult {
  const start = plan.segments[0].orbit;
  // Keep the original impulse timing visible for comparison. Finite
  // apogee burns have one centre per passage even in a drifting plane.
  const schedule = j2 && plan.kind === 'circularizeApogee' && plan.burns.length > 1
    ? circularizeAtApogee(start, plan.burns[0].t, plan.burns.length, true, true) : plan;
  if (!isPlan(schedule)) return { status: 'invalid' };
  const { burns } = schedule;
  const last = burns.length - 1;
  const mode = plan.kind === 'rendezvous' ? 'meet'
    : plan.kind === 'circularizeApogee' && last > 0 ? 'circle' : 'replay';
  if (craftProblem(craft) || !Number.isFinite(planStart) || last < 0 || last >= 8 || plan.spiral || (mode === 'meet' && (last !== 1 || !target))
      || burns.some((b, i) => !(norm(b.dv) > 0) || !Number.isFinite(b.t + norm(b.dv)) || (i && b.t < burns[i-1].t)))
    return { status: 'invalid' };
  const tai = utcToTai(jd2(start.jd0));
  const forces: Forces = { field: { degree: j2 ? 2 : 0, order: 0 }, drag: null, radiation: false, sun: false, moon: false };
  const seed = [...xyz(burns[0].dv), ...xyz(burns[last].dv)];
  const goal = stateAt(plan.final, 0, j2);
  const normal = normalize(cross(goal.r, goal.v));
  const radius = norm(goal.r);

  function simulate(x: number[], exact: boolean) {
    // Recompute durations AND first ignition in every finite-difference probe.
    let kg = craft.mass;
    const commands = burns.map((burn, i) => {
      const dv = i === 0 ? part(x, 0) : i === last ? part(x, 3) : burn.dv;
      const mass = kg, use = expenditure({ ...craft, mass }, norm(dv), 0);
      kg = use.coastMass;
      return { dv, mass, flow: use.flow, ignition: burn.t-use.secondsA/2, cutoff: burn.t+use.secondsA/2 };
    });
    const first = commands[0].ignition, arrival = commands[last].cutoff, span = arrival-first;
    const short = craft.mass-kg > craft.propellant + 1e-9;
    if (!(kg > 0) || (short && (exact || mode === 'replay'))) return 'fuel' as const;
    if (commands.some((a, i) => i && commands[i-1].cutoff > a.ignition)) return 'overlap' as const;
    if (!(span > 0 && span <= maxSpan) || commands.some(a => !(a.cutoff > a.ignition))) return 'limit' as const;
    if (first > planStart && entersDuringCoast(start,planStart,first,j2)) return 'low' as const;
    const initial = stateAt(start, first, j2);
    let s: State = { r: initial.r, v: initial.v }, t = first;
    const track: Sample[] = [{ ...s, t: 0 }], actual: FiniteBurn[] = [];
    for (const [i, command] of commands.entries()) {
      const { mass, flow, ignition, cutoff, dv } = command;
      const model = { forces, body: { mass, cd: 0, cr: 0, srpArea: 0, dragArea: 0 }, eop: tableEop };
      for (const powered of [false, true]) {
        const until = powered ? cutoff : ignition, dt = until-t;
        if (!dt) continue;
        const epoch = utcAfter(tai, t);
        const thrust = powered ? { force: scale(dv, craft.thrust/norm(dv)), flow } : undefined;
        const times = exact ? segmentTimes(span, dt, powered ? flow/mass : 0) : [dt];
        const run = flySegment(s, epoch, { ...model, thrust, times, stop: 'reentry',
          recordShadow: false, tolerance: exact ? 1e-13 : 1e-12, environment: exact ? 'exact' : 'interpolated' });
        if (!run) return 'low' as const;
        if (exact) {
          run.states.forEach((state, j) => track.push({ ...state, t: j === times.length-1 ? until-first : (t-first)+times[j] }));
          if (powered) actual.push({ ...burns[i], dv, vnb: toVnb(dv, s.r, s.v), ignition, cutoff,
            loss: gravityLoss(s, run.end, epoch, dt, norm(dv), model) });
        }
        s = run.end;
        t = until;
      }
    }
    const { r, v } = s;
    let residual: number[] = [];
    if (mode === 'meet' && target) {
      const aim = stateAt(target, arrival + (start.jd0-target.jd0)*86400, j2);
      residual = [...xyz(sub(r, aim.r)), ...xyz(scale(sub(v, aim.v), 1000))];
    }
    if (mode === 'circle') {
      // The final longitude is free. The sixth condition retains equal
      // expenditure in Δv at the first and last apogees.
      residual = [norm(r)-radius, dot(normal,r), 1000*dot(r,v)/radius,
        1000*(norm(v)-Math.sqrt(MU_EARTH/radius)), 1000*dot(normal,v),
        1000*(norm(commands[0].dv)-norm(commands[last].dv))];
    }
    return { actual, track, arrival, end: s, residual, short };
  }

  let x = seed, iterations = 0, trials = 0;
  if (mode !== 'replay') {
    const initial = simulate(seed, false);
    if (typeof initial === 'string') return { status: initial };
    const fit = correctTransfer(seed, initial.residual, v => {
      if (++trials % 4 === 0) progress(.8 * trials/(trials+16));
      const flight = simulate(v, false);
      return typeof flight === 'string' ? null : flight.residual;
    }, Math.max(100, plan.totalDv), .005);
    if (!fit) return { status: initial.short ? 'fuel' : 'unresolved' };
    x = fit.v;
    iterations = fit.iterations;
  }
  progress(.82);
  const check = simulate(x, true);
  if (typeof check === 'string') return { status: check };
  const { actual, track, arrival, end, residual } = check;
  const split = mode === 'circle' ? 2 : 3;
  const miss = Math.hypot(...residual.slice(0, split)), speedError = Math.hypot(...residual.slice(split))/1000;
  if (!(miss < 1 && speedError < .001) || (mode === 'circle' && !(dot(normal,cross(end.r,end.v)) > 0)))
    return { status: 'unresolved' };
  const height = minimumHeight(track);
  if (!(height >= ENTRY_ALTITUDE)) return { status: 'low' };
  const totalDv = actual.reduce((d, b) => d+norm(b.dv), 0);
  if (!budgetFor({ burns: actual, totalDv }, craft).enough) return { status: 'fuel' };
  const from = utcAfter(tai, actual[0].ignition), to = utcAfter(tai, arrival);
  const forecast = (EOP_TABLE as { predictedFrom?: string }).predictedFrom;
  const orientation = !j2 || from.a+from.b < 2458484.5 ? 'none'
    : eopAt(EOP_TABLE, to).quality === 'held' ? 'held'
    : forecast && Math.ceil(to.a+to.b-2440587.5) >= Date.parse(forecast)/86400000 ? 'predicted' : 'data';
  const final = orbitFromState(end.r, end.v, to.a+to.b);
  const restored = stateAt(final, 0, j2);
  if (!(dist(end.r, restored.r) < 1 && dist(end.v, restored.v) < .001)) return { status: 'unresolved' };
  progress(1);
  return { status: 'ok', mode, burns: actual, totalDv, arrival, end, final, track, height,
    miss, speedError, iterations, orientation };
}

export function finiteTransfer(p: FiniteRequest, progress: (fraction: number) => void = () => {}): FiniteResult {
  try {
    return solve(p, progress);
  } catch {
    return { status: 'unresolved' };
  }
}
