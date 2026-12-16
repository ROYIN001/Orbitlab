import type { Orbit } from './kepler';
import { porkchopAxes, porkchopMinimum } from './maneuver-setup';
import { porkchop, rendezvous, type Plan, type PlanError } from './maneuvers';

/** The axes and chosen departure are relative to the planner start.
 * The propagator takes seconds since the chaser's epoch instead. */
export interface RendezvousRequest {
  kind: 'rendezvous';
  chaser: Orbit;
  target: Orbit;
  j2: boolean;
  start: number;
  dep: number;
  tof: number;
  search: 'best' | 'grid' | 'point';
}
export interface RendezvousResult {
  plan: Plan | PlanError;
  dep: number;
  tof: number;
  grid?: number[][];
}

export function searchRendezvous(p: RendezvousRequest, progress: (fraction: number) => void): RendezvousResult {
  const { chaser, target, j2, start } = p;
  let { dep, tof } = p;
  let grid: number[][] | undefined;
  if (p.search !== 'point') {
    const { deps, tofs } = porkchopAxes(chaser, target);
    grid = deps.map((delay, i) => {
      const row = porkchop(chaser, target, [start+delay], tofs, j2, start)[0];
      progress((i+1)/(deps.length+1));
      return row;
    });
    if (p.search === 'best') {
      const best = porkchopMinimum(grid);
      if (best) { dep = deps[best.i]; tof = tofs[best.j]; }
    }
  }
  const plan = rendezvous(chaser, target, start+dep, tof, j2, start);
  progress(1);
  return { plan, dep, tof, grid };
}
