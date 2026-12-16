/** A continuous coast or fixed-direction burn shared by the transfer
 * solvers. GCRF, SI. Split the arc wherever the engine switches. */
import type { State } from '../base/frames';
import { type Jd2, utcToTai } from '../base/time';
import { type CowellOptions, propagateCowell } from '../propagate/core';
import { utcAfter } from '../propagate/environment';

export function flySegment(s: State, epoch: Jd2, options: CowellOptions) {
  const { states, lifetime } = propagateCowell(s.r, s.v, epoch, options);
  if (lifetime !== null) return null;
  if (states.length !== options.times.length) throw Error('Incomplete transfer');
  const mass = options.body.mass - (options.thrust?.flow ?? 0) * options.times[states.length-1];
  if (!(mass > 0) || !Number.isFinite(mass)) throw Error('Invalid segment mass');
  for (const { r, v } of states) {
    if (!Number.isFinite(r.x+r.y+r.z+v.x+v.y+v.z)) throw Error('Non-finite state');
  }
  return { states, mass, end: states[states.length-1] };
}

/** Signed loss in the velocity part of the generalized impulse at the
 * midpoint. The two gravity-only coasts need not have identical positions
 * there. This comparison includes neither retargeting nor other burns. */
export function gravityLoss(start: State, end: State, epoch: Jd2, duration: number,
  dv: number, model: Pick<CowellOptions, 'forces' | 'body' | 'eop'>) {
  const { forces, body, eop } = model;
  const coast: CowellOptions = { forces, body, eop, times: [duration/2],
    stop: 'reentry', recordShadow: false, environment: 'exact' };
  const a = flySegment(start, epoch, coast);
  const cutoff = utcAfter(utcToTai(epoch), duration);
  const b = flySegment(end, cutoff, { ...coast, backwardGravity: true });
  if (!a || !b) throw RangeError('Incomplete equivalent coast');
  const u = a.end.v, v = b.end.v;
  return dv - Math.hypot(v.x-u.x, v.y-u.y, v.z-u.z);
}
