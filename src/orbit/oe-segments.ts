/** Force-model runs for OE-5. Fixed GCRF endpoints and SI seconds.
 * In finite mode engines start at A and stop at B. Both burns fit within
 * the specified flight time. Direction is fixed in GCRF during each burn. */
import { propagateCowell, type CowellOptions, type Forces } from '../astro/propagate/core';
import { utcAfter } from '../astro/propagate/environment';
import { eopAt, utcToTai, type Jd2 } from '../astro/base/time';
import { dist, norm, scale, sub, type Vec3 } from '../physics/vec3';
import { EOP_TABLE } from './eop-table';
import { refinePosition } from './oe-ephemeris';
import { circles, endpoints, type Arc, type TransferRequest } from './oe-lambert';
import { trackSteps, type Sample } from './oe-track';
import { expenditure } from './oe-vessel';
import type { ForceSettings } from './oe-flight';

const xyz = (v: Vec3) => [v.x, v.y, v.z];
const part = (x: number[], i = 0) => ({ x: x[i], y: x[i + 1], z: x[i + 2] });

export interface Powered {
  a: Vec3; b: Vec3; // velocity increments integrated from thrust alone
  secondsA: number; secondsB: number;
  velocityMiss: number;
}

export function coastModel(p: TransferRequest, m: ForceSettings, epoch: Jd2, forces: Forces) {
  const { a, b } = endpoints(p);
  const { start, end } = circles(p, a, b);
  const craft = m.vessel, tai = utcToTai(epoch);
  const steps = trackSteps(p.seconds);
  const seed = (arc: Arc) => m.finite ? [...xyz(sub(arc.v1, start)), ...xyz(sub(end, arc.v2))] : xyz(arc.v1);
  // 1000 seconds scales the velocity residual to the position tolerance.
  const residual = ({r,v}: Sample) => [
    ...xyz(sub(r, b)), ...(m.finite ? xyz(scale(sub(v, end), 1000)) : []),
  ];
  function simulate(x: number[], exact: boolean, scaleTime = 1, initialYError = 0) {
    const A = part(x), B = m.finite ? part(x, 3) : { x: 0, y: 0, z: 0 };
    const departure = m.finite ? norm(A) : dist(A, start);
    const use = expenditure(craft, departure, m.finite ? norm(B) : 0);
    // Search in commanded increments. A seed or finite-difference probe may
    // need more propellant than the eventual fit. Never accept or replay such
    // a command, and never propagate through zero mass, even in a trial.
    if (use.short && (exact || !(craft.mass > use.used))) return 'fuel' as const;
    const t1 = m.finite ? scaleTime * use.secondsA : 0, t2 = m.finite ? p.seconds - scaleTime * use.secondsB : p.seconds;
    if (t1 >= t2) return 'overlap' as const;
    const track: Sample[] = [];
    let state: Sample = { r: a, v: m.finite ? start : A, t: 0 };
    // An initial state error leaves the commanded impulses, durations and
    // propellant load unchanged. +Y follows the reference circle at A.
    if (initialYError) state.v = { ...state.v, y: state.v.y + initialYError };
    if (exact) track.push(state);
    const segment = (until: number, kg: number, burn?: Vec3) => {
      const t0 = state.t, dt = until - t0;
      if (!dt) return true;
      const n = exact ? Math.ceil(steps * (dt / p.seconds)) : 1;
      const times = Array.from({ length: n }, (_, j) => j === n - 1 ? dt : dt * (j + 1) / n);
      const thrust: CowellOptions['thrust'] = burn && {
        force: scale(burn, craft.thrust / (scaleTime * norm(burn))), flow: use.flow / scaleTime,
      };
      const run = propagateCowell(state.r, state.v, t0 === 0 ? epoch : utcAfter(tai, t0), {
        forces, times, thrust, refinePosition: m.sun || m.moon || m.radiation ? refinePosition : undefined,
        eop: t => eopAt(EOP_TABLE, t),
        body: { mass: kg, cd: craft.cd, cr: craft.cr, dragArea: craft.area, srpArea: craft.area },
        tolerance: exact ? 1e-13 : 1e-12, environment: exact ? 'exact' : 'interpolated',
        stop: 'reentry', recordShadow: false,
      });
      if (run.lifetime !== null) return false;
      if (run.states.length !== times.length) throw Error('Incomplete transfer');
      for (let i = 0; i < times.length; i++) {
        const { r, v } = run.states[i];
        if (!Number.isFinite(norm(r) + norm(v))) throw Error('Non-finite state');
        state = { r, v, t: i === times.length - 1 ? until : t0 + times[i] };
        if (exact) track.push(state);
      }
      return true;
    };
    if (!segment(t1, craft.mass, A) || !segment(t2, use.coastMass)
      || !segment(p.seconds, use.coastMass, B)) return 'low' as const;
    const powered: Powered | undefined = m.finite ? {
      a: A, b: B, secondsA: t1, secondsB: p.seconds - t2, velocityMiss: dist(state.v, end),
    } : undefined;
    return { state, track, powered, short: use.short, departure };
  }
  return { seed, simulate, residual };
}
