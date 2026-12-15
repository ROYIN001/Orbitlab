import type { State } from '../astro/base/frames';
import { DEG, R_EARTH, TWO_PI } from '../physics/constants';
import { addScaled, dot, norm, type Vec3 } from '../physics/vec3';
import { sweep, type TransferRequest } from './oe-lambert';

export type Sample = State & { t: number };

/** Local output times for one continuous segment. Include both burn
 * midpoints and cap each interval at 12 s and 0.5% of the current mass.
 * The thrust acceleration can vary rapidly even in a very short burn.
 * The adaptive integrator still chooses its own internal steps. */
export function segmentTimes(duration: number, span: number, flowPerKg = 0) {
  if (span === 0) return [];
  if (!(span > 0 && span <= duration && flowPerKg >= 0 && flowPerKg * span < 1)) throw Error('Invalid segment');
  const steps = Math.max(360, Math.ceil(duration / 12));
  const count = steps * (span / duration);
  const n = flowPerKg ? 2 * Math.ceil(count / 2) : Math.ceil(count);
  const times: number[] = [];
  function interval(a: number, b: number) {
    if (flowPerKg * (b-a) <= .005 * (1 - flowPerKg * a)) { times.push(b); return; }
    const mid = (a+b)/2;
    if (!(a < mid && mid < b)) throw Error('Unresolved burn');
    interval(a,mid);
    interval(mid,b);
  }
  for (let i = 1; i <= n; i++) interval(times.at(-1) ?? 0, span * (i / n));
  return times;
}

/** Cubic Hermite interpolation never crosses an engine switch. */
export function sampleTrack(track: Sample[], duration: number, t: number): State {
  const count = track.length - 1;
  if (t <= 0) return track[0];
  if (t >= duration) return track[count];
  let i = 0, hi = count;
  while (hi - i > 1) {
    const mid = (i + hi) >> 1;
    if (track[mid].t <= t) i = mid; else hi = mid;
  }
  const l = track[i], r = track[hi], h = r.t - l.t, u = (t - l.t) / h, d = u * u;
  const axis = (k: keyof Vec3) => {
    const delta = r.r[k] - l.r[k];
    const c = l.v[k] * h, b = 3 * delta - 2 * c - h * r.v[k], a = -2 * delta + c + h * r.v[k];
    return [l.r[k] + u * (c + u * (b + u * a)), (c + 2 * b * u + 3 * a * d) / h];
  };
  const x = axis('x'), y = axis('y'), z = axis('z');
  return { r: { x: x[0], y: y[0], z: z[0] }, v: { x: x[1], y: y[1], z: z[1] } };
}

/** Verify the signed sweep on the seed plane, including each full turn. */
export function inspectTrack(track: Sample[], p: TransferRequest) {
  const c = Math.cos(p.tilt * DEG), s = Math.sin(p.tilt * DEG);
  const arc = sweep(p), direction = Math.sign(arc);
  let angle = 0, prev = 0;
  for (let i = 0; i < track.length; i++) {
    const { r, v } = track[i];
    const radius = norm(r), speed = norm(v);
    if (!Number.isFinite(radius + speed)) return null;
    const y = c * r.y + s * r.z;
    // A positive net step can mask a brief reversal at ignition or cutoff.
    const angularMomentum = r.x * (c * v.y + s * v.z) - y * v.x;
    if (direction * angularMomentum < -64 * Number.EPSILON * radius * speed) return null;
    const theta = Math.atan2(y, r.x);
    const step = Math.atan2(Math.sin(theta - prev), Math.cos(theta - prev));
    if (Math.abs(step) > Math.PI / 2 || step * direction < -1e-10) return null;
    angle += step;
    prev = theta;
  }
  if (Math.abs(angle - arc - direction * TWO_PI * p.turns) > 2e-7) return null;
  return minimumHeight(track);
}

/** Bernstein coefficients bound a polynomial over the whole interval.
 * Subdivide only where its lower bound could improve the minimum. Keep
 * the lower bound at roundoff or the depth limit, rounding conservatively. */
function lowerMinimum(b: number[], best: number, depth = 0): number {
  const lo = Math.min(...b);
  if (!Number.isFinite(lo) || !Number.isFinite(best)) return NaN;
  if (best <= 0) return 0;
  if (lo >= best) return best;
  best = Math.min(best,b[0],b[6]);
  if (depth >= 24 || best - lo <= 32 * Number.EPSILON * best) return lo;
  const left = [b[0]], right = [b[6]];
  for (let n = 6; n > 0; n--) {
    for (let i = 0; i < n; i++) b[i] = (b[i] + b[i+1]) / 2;
    left.push(b[0]);
    right.push(b[n-1]);
  }
  return lowerMinimum(right.reverse(), lowerMinimum(left, best, depth+1), depth+1);
}

/** Bound |r|² on the same cubics used by playback. Checking only endpoint
 * signs of r·v misses a dip after a tangential departure or two extrema
 * in a single interval. Also used for off-nominal sensitivity paths. */
export function minimumHeight(track: Sample[]) {
  let smallest = Infinity;
  for (const { r } of track) smallest = Math.min(smallest, dot(r,r));
  for (let i = 1; i < track.length; i++) {
    const l = track[i-1], r = track[i], h = (r.t-l.t)/3;
    // Position has cubic Bézier controls a,b,c,d. Dotting the Bézier
    // polynomial with itself gives these seven degree-six coefficients.
    const a = l.r, b = addScaled(a,l.v,h), d = r.r, c = addScaled(d,r.v,-h);
    smallest = lowerMinimum([dot(a,a), dot(a,b), (2*dot(a,c)+3*dot(b,b))/5,
      (dot(a,d)+9*dot(b,c))/10, (2*dot(b,d)+3*dot(c,c))/5, dot(c,d), dot(d,d)], smallest);
  }
  return Math.sqrt(Math.max(0,smallest)) - R_EARTH;
}
