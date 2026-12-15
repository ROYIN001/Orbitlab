/** OE-5. A Lambert solution between prescribed GCRF positions. The playground
 * planner and its J2 switch have no dependency on this experiment. */
import { arcMinimumRadius, lambert, lambertMaxRevolutions } from '../astro/tools/lambert';
import { keplerUniversal } from '../astro/base/kepler';
import { DEG, MU_EARTH as mu, R_EARTH as earth } from '../physics/constants';
import { cross, dist, dot, norm, scale, sub, type Vec3 } from '../physics/vec3';
import type { Flight, ForceSettings, Sources } from './oe-flight';

export interface TransferRequest {
  kind: 'lambert';
  from: number; to: number; angle: number; tilt: number;
  seconds: number; turns: number; way: 'short' | 'long';
  /** For exact antipodes only. Explicitly use B's orbital normal. */
  usePlane?: boolean;
  model?: ForceSettings;
}
export interface Impulses {
  v1: Vec3; v2: Vec3; departure: number; arrival: number;
}
export type Arc = Impulses & {
  status: 'clear' | 'earth' | 'unverified' | 'fast';
  height: number; miss: number; speedError: number;
  line: [number, number][];
  flight?: Flight;
};
export type Transfer =
  | { status: 'invalid' | 'no-unique-plane' | 'failed' }
  | { status: 'below-minimum-time'; minimum: number; maximum: number }
  | { status: 'ok'; minimum: number; maximum: number; arcs: Arc[]; direction: 'pro' | 'retro' | 'polar'; sources?: Sources };

const same = (v: Vec3, w: Vec3) => v.x === w.x && v.y === w.y && v.z === w.z;
const sin = (d: number) => d % 180 === 0 ? 0 : Math.sin(d * DEG);
const cos = (d: number) => d % 180 === 90 ? 0 : Math.cos(d * DEG);

export function endpoints(p: TransferRequest) {
  const b = earth + 1000 * p.to, s = b * sin(p.angle);
  return {
    a: { x: earth + p.from * 1000, y: 0, z: 0 },
    b: { x: b * cos(p.angle), y: s * cos(p.tilt), z: s * sin(p.tilt) },
  };
}

/** The reference orbits are instantaneous osculating circles, even when the
 * transfer between the endpoints is integrated in the full force model. */
export function circles(p: TransferRequest, a: Vec3, b: Vec3) {
  const vb = Math.sqrt(mu / norm(b)), y = vb * cos(p.angle);
  return {
    start: { x: 0, y: Math.sqrt(mu / a.x), z: 0 },
    end: { x: -vb * sin(p.angle), y: y * cos(p.tilt), z: y * sin(p.tilt) },
  };
}

export function impulses(p: TransferRequest, a: Vec3, b: Vec3, v1: Vec3, v2: Vec3): Impulses {
  const { start, end } = circles(p, a, b);
  return { v1, v2, departure: dist(v1, start), arrival: dist(v2, end) };
}

export function sweep(p: TransferRequest) {
  const short = Math.min(p.angle, 360 - p.angle);
  const sign = (p.angle > 180 ? -1 : 1) * (p.way === 'long' ? -1 : 1);
  return sign * (p.way === 'long' ? 360 - short : short) * DEG;
}

/** Equal angles keep the line smooth near periapsis even for a long-period
 * ellipse. A complete turn retraces the same conic. The cursor uses time. */
function conic(p: TransferRequest, a: Vec3, v: Vec3) {
  const h = cross(a, v), l = dot(h, h) / mu;
  const e = sub(scale(cross(v, h), 1 / mu), { x: 1, y: 0, z: 0 });
  const ey = e.y * cos(p.tilt) + e.z * sin(p.tilt);
  const angle = p.turns ? Math.sign(sweep(p)) * 2 * Math.PI : sweep(p);
  const line: [number, number][] = [];
  for (let i = 0; i <= 360; i++) {
    // On a nearly radial arc the numerator and denominator of the polar
    // equation can both be below rounding noise. Use a time step there.
    if (!p.turns && l < 0.001 * a.x) {
      const { r } = keplerUniversal({ r: a, v }, p.seconds * i / 360, mu);
      if (!Number.isFinite(norm(r))) return [];
      line.push([r.x, r.y * cos(p.tilt) + r.z * sin(p.tilt)]);
      continue;
    }
    const th = angle * i / 360, x = Math.cos(th), y = Math.sin(th);
    const r = l / (1 + e.x * x + ey * y);
    if (!Number.isFinite(r) || !(r > 0)) return [];
    line.push([r * x, r * y]);
  }
  return line;
}

/** +X is the common node. B is given at arrival in its own inclined circular
 * orbit. An exact half turn stays collinear, unlike an almost opposite vector. */
export function transfer(p: TransferRequest): Transfer {
  const { from, to, tilt, angle, seconds, turns, way } = p;
  if (![from, to, tilt, angle, seconds, turns].every(Number.isFinite)
      || from < 1 || from > 100000 || to < 1 || to > 100000 || tilt < 0 || tilt > 180
      || angle < 0 || angle > 360 || seconds < 1 || seconds > 2592000
      || !Number.isInteger(turns) || turns < 0 || turns > 10000 || !['short', 'long'].includes(way)
      || (p.usePlane !== undefined && typeof p.usePlane !== 'boolean')) return { status: 'invalid' };
  const { a, b } = endpoints(p);
  return solveEndpoints(p, a, b);
}

/** The audit passes the original Cartesian doubles, without rounding angles. */
export function solveEndpoints(p: TransferRequest, a: Vec3, b: Vec3): Transfer {
  const { way, seconds, turns, tilt } = p;
  const normal = p.usePlane && p.angle === 180 ? { x: 0, y: -sin(tilt), z: cos(tilt) } : undefined;
  const left = lambert(a, b, seconds, mu, way, turns, 'left', normal);
  if (left.status === 'no-unique-plane') return { status: left.status };
  if (left.status === 'invalid') return { status: 'failed' };
  const minimum = left.minimumTime, maximum = lambertMaxRevolutions(a, b, seconds, mu, way, normal);
  if (!Number.isFinite(maximum)) return { status: 'failed' };
  if (left.status === 'below-minimum-time') return { status: left.status, minimum, maximum };
  const roots = [left];
  if (turns) {
    const right = lambert(a, b, seconds, mu, way, turns, 'right', normal);
    if (right.status !== 'ok') return { status: 'failed' };
    if (!same(left.v1, right.v1) || !same(left.v2, right.v2)) roots.push(right);
  }
  const arcs: Arc[] = [];
  for (const { v1, v2 } of roots) {
    const radius = arcMinimumRadius(a, v1, b, v2, mu, turns);
    const height = radius - earth;
    const cost = impulses(p, a, b, v1, v2);
    if (![height, cost.departure, cost.arrival].every(Number.isFinite)) return { status: 'failed' };
    const end = keplerUniversal({ r: a, v: v1 }, seconds, mu);
    const miss = dist(end.r, b), speedError = dist(end.v, v2);
    // Even a perfectly closing Newtonian arc can be outside the model. At
    // 0.01 c the leading relativistic correction to momentum is about 50 ppm.
    const vMax2 = dot(v1, v1) + 2 * mu * (1 / radius - 1 / a.x);
    const status = height < 0 ? 'earth' : vMax2 >= (0.01 * 299792458) ** 2 ? 'fast'
      : miss <= 1 && speedError <= 1e-3 ? 'clear' : 'unverified';
    const line = status === 'clear' ? conic(p, a, v1) : [];
    if (status === 'clear' && !line.length) return { status: 'failed' };
    arcs.push({ status, ...cost, height, miss, speedError, line });
  }
  const z = cross(a, left.v1).z;
  return { status: 'ok', minimum, maximum, arcs, direction: z === 0 ? 'polar' : z > 0 ? 'pro' : 'retro' };
}
