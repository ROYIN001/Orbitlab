/** Reject incomplete worker messages before enabling a burn or adoption.
 * Only check invariants and endpoint states here. Shooting stays off-page. */
import { MU_EARTH, R_EARTH } from '../physics/constants';
import { add, cross, dist, dot, norm, normalize, scale, type Vec3 } from '../physics/vec3';
import { budgetFor, exhaustSpeed } from './budget';
import { stateAt, type Orbit } from './kepler';
import { porkchopAxes, porkchopMinimum } from './maneuver-setup';
import { entersDuringCoast, ENTRY_ALTITUDE, isPlan, porkchop, usesVerifiedGrid } from './maneuvers';
import type { FiniteRequest, FiniteResult } from './oe-finite';
import type { RendezvousRequest, RendezvousResult } from './oe-rendezvous';
import { segmentTimes } from './oe-track';

const vector = (v: Vec3) => Number.isFinite(v.x) && Number.isFinite(v.y) && Number.isFinite(v.z);
const orbit = (o: Orbit) => [o.a, o.e, o.i, o.raan, o.argp, o.m0, o.jd0].every(Number.isFinite)
  && o.a !== 0 && o.e >= 0 && o.i >= 0 && o.i <= Math.PI;
const same = (a: Orbit, b: Orbit) => (['a','e','i','raan','argp','m0','jd0'] as const).every(k => a[k] === b[k]);

export function validRendezvous(r: RendezvousResult, p: RendezvousRequest) {
  const { grid, dep, tof, plan } = r;
  let delay = p.dep, flight = p.tof, minimum: number | undefined;
  if (p.search === 'point') {
    if (grid !== undefined) return false;
  } else {
    const { deps, tofs } = porkchopAxes(p.chaser, p.target);
    if (!Array.isArray(grid) || grid.length !== deps.length) return false;
    for (const row of grid) {
      if (!Array.isArray(row) || row.length !== tofs.length) return false;
      for (const dv of row) if (!Number.isNaN(dv) && !(Number.isFinite(dv) && dv >= 0)) return false;
    }
    const best = p.search === 'best' && porkchopMinimum(grid);
    if (best) { delay = deps[best.i]; flight = tofs[best.j]; minimum = best.dv; }
  }
  if (delay !== dep || flight !== tof) return false;
  if (!isPlan(plan)) return minimum === undefined && ['lambert','hitsEarth','badTarget'].includes(plan.error);
  const first = p.start+dep, last = first+tof;
  if (usesVerifiedGrid(p.chaser,p.target,p.j2) && entersDuringCoast(p.chaser,p.start,first,p.j2)) return false;
  // The original coplanar grid prices Lambert's arrival velocity. The
  // plan takes it from its osculating orbit, differing by roundoff. Check
  // the exact original grid price if an edited plane returns to coplanar.
  if (minimum !== undefined && !usesVerifiedGrid(p.chaser,p.target,p.j2)) {
    if (porkchop(p.chaser,p.target,[first],[tof],false)[0][0] !== minimum) return false;
    minimum = undefined;
  }
  if (plan.kind !== 'rendezvous' || plan.spiral || plan.burns.length !== 2 || plan.arrival !== last ||
      plan.segments.length !== 3 || plan.segments[0].t0 !== 0 || !same(plan.segments[0].orbit,p.chaser) ||
      !same(plan.final,plan.segments[2].orbit) || !plan.segments.every(s => orbit(s.orbit)) ||
      (minimum !== undefined && minimum !== plan.totalDv)) return false;
  let cost = 0;
  for (const [k,b] of plan.burns.entries()) {
    if (b.t !== (k ? last : first) || plan.segments[k+1].t0 !== b.t || b.point !== 'time' || !vector(b.dv) ||
        ![b.vnb.prograde,b.vnb.normal,b.vnb.radial].every(Number.isFinite)) return false;
    const before = stateAt(plan.segments[k].orbit, b.t-plan.segments[k].t0, p.j2);
    const after = stateAt(plan.segments[k+1].orbit, 0, p.j2);
    if (!(dist(before.r,after.r) < .1 && dist(add(before.v,b.dv),after.v) < .0001)) return false;
    cost += norm(b.dv);
  }
  const end = stateAt(plan.final, 0, p.j2);
  const aim = stateAt(p.target, last+(p.chaser.jd0-p.target.jd0)*86400, p.j2);
  return Number.isFinite(cost) && cost === plan.totalDv && dist(end.r, aim.r) < .1 && dist(end.v, aim.v) < .0001;
}

export function validFinite(f: FiniteResult, p: FiniteRequest) {
  if (f.status !== 'ok') return ['invalid','fuel','low','overlap','limit','unresolved'].includes(f.status);
  const expected = p.plan.kind === 'rendezvous' ? 'meet'
    : p.plan.kind === 'circularizeApogee' && p.plan.burns.length > 1 ? 'circle' : 'replay';
  if (f.mode !== expected || !Array.isArray(f.burns) || !f.burns.length || f.burns.length !== p.plan.burns.length ||
      !Number.isInteger(f.iterations) || f.iterations < 0 || f.iterations > 8 ||
      ![f.height,f.miss,f.speedError,f.arrival,f.totalDv].every(Number.isFinite) || f.height < ENTRY_ALTITUDE ||
      !(f.miss >= 0 && f.miss < 1 && f.speedError >= 0 && f.speedError < .001) ||
      !['none','held','predicted','data'].includes(f.orientation) || !orbit(f.final)) return false;
  const budget = budgetFor(f, p.craft);
  if (!budget.enough || f.totalDv !== budget.burns.reduce((x,b) => x+b.dv, 0)) return false;
  const first = f.burns[0].ignition, start = p.plan.segments[0].orbit;
  const path = f.track, span = f.arrival-first;
  if (!(span > 0 && span <= 7*86400) || !Array.isArray(path) || path.length < 2 ||
      path[0].t !== 0 || path[path.length-1].t !== span) return false;
  if (Math.abs(f.burns[0].t-p.plan.burns[0].t) > 1e-5 ||
      (f.mode === 'meet' && f.burns[1].t !== p.plan.burns[1].t) ||
      Math.abs(f.final.jd0-start.jd0-f.arrival/86400) > 2/86400) return false;
  let last = first, index = 1;
  for (const [k,b] of f.burns.entries()) {
    if (!vector(b.dv) || ![b.t,b.loss,b.ignition,b.cutoff].every(Number.isFinite) ||
        b.ignition < last || !(b.cutoff > b.ignition) || Math.abs((b.ignition+b.cutoff)/2-b.t) > 1e-6 ||
        Math.abs(b.cutoff-b.ignition-budget.burns[k].duration) > 1e-5 ||
        (f.mode === 'replay' && (b.t !== p.plan.burns[k].t || dist(b.dv, p.plan.burns[k].dv) !== 0))) return false;
    for (const until of [b.ignition,b.cutoff]) {
      const flow = until === b.ignition ? 0 : p.craft.thrust/exhaustSpeed(p.craft.isp)/budget.burns[k].massBefore;
      const times = segmentTimes(span,until-last,flow);
      for (const dt of times) {
        const row = path[index++];
        if (!row || !(Math.abs(row.t-((last-first)+dt)) < 1e-6)) return false;
      }
      last = until;
    }
  }
  if (f.arrival !== last || index !== path.length) return false;
  let prev = -1;
  for (const row of path) {
    if (!Number.isFinite(row.t) || !(row.t > prev) || !vector(row.r) || !vector(row.v) ||
        norm(row.r) < R_EARTH+f.height-1e-5) return false;
    prev = row.t;
  }
  const ignition = stateAt(start, first, p.j2);
  if (first > (p.planStart ?? 0) && entersDuringCoast(start,p.planStart ?? 0,first,p.j2)) return false;
  if (!(dist(ignition.r,path[0].r) < .001 && dist(ignition.v,path[0].v) < .000001)) return false;
  const end = path[path.length-1], carried = stateAt(f.final, 0, p.j2);
  if (f.mode === 'meet') {
    if (!p.target) return false;
    const aim = stateAt(p.target, last+(start.jd0-p.target.jd0)*86400,p.j2);
    if (!(dist(aim.r,end.r) < 1 && dist(aim.v,end.v) < .001)) return false;
  } else if (f.mode === 'circle') {
    // Reconstruct the required tangent from the requested plane and
    // received position. Do not rely on the solver's reported residual.
    const goal = stateAt(p.plan.final,0,p.j2);
    const normal = normalize(cross(goal.r,goal.v)), radius = norm(goal.r);
    const tangent = scale(normalize(cross(normal,end.r)), Math.sqrt(MU_EARTH/radius));
    const outer = norm(f.burns[0].dv)-norm(f.burns[f.burns.length-1].dv);
    if (!(Math.hypot(norm(end.r)-radius,dot(normal,end.r)) < 1 &&
        dot(normal,cross(end.r,end.v)) > 0 && Math.hypot(dist(end.v,tangent),outer) < .001)) return false;
  }
  return dist(f.end.r, end.r) === 0 && dist(f.end.v, end.v) === 0 &&
    dist(carried.r,end.r) < 1 && dist(carried.v,end.v) < .001;
}
