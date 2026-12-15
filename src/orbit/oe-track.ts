import type { State } from '../astro/base/frames';
import { DEG, R_EARTH, TWO_PI } from '../physics/constants';
import { dot, norm, type Vec3 } from '../physics/vec3';
import { sweep, type TransferRequest } from './oe-lambert';

export type Sample = State & { t: number };

/** Dense output from the verifier at intervals of at most 12 s and every
 * start and end of thrust. Never interpolate across an engine switch.
 * Preserve both position and its derivative when the user scrubs between nodes. */
export const trackSteps = (duration: number) => Math.max(360, Math.ceil(duration / 12));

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
  const arc = sweep(p);
  let angle = 0, prev = 0;
  for (let i = 0; i < track.length; i++) {
    const { r, v } = track[i];
    if (!Number.isFinite(norm(r) + norm(v))) return null;
    const theta = Math.atan2(c * r.y + s * r.z, r.x);
    const step = Math.atan2(Math.sin(theta - prev), Math.cos(theta - prev));
    if (Math.abs(step) > Math.PI / 2 || step * Math.sign(arc) < -1e-10) return null;
    angle += step;
    prev = theta;
  }
  if (Math.abs(angle - arc - Math.sign(arc) * TWO_PI * p.turns) > 2e-7) return null;
  return minimumHeight(track, p.seconds);
}

/** Refine every bracketed local minimum of |r| using the sign of r·v.
 * Also used for off-nominal paths, which should generally miss B. */
export function minimumHeight(track: Sample[], seconds: number) {
  let smallest = Infinity;
  for (let i = 0; i < track.length; i++) {
    const { r, v } = track[i];
    smallest = Math.min(smallest, norm(r));
    if (i && dot(track[i - 1].r, track[i - 1].v) < 0 && dot(r, v) >= 0) {
      let lo = track[i - 1].t, hi = track[i].t;
      for (let j = 0; j < 20; j++) {
        const mid = (lo + hi) / 2, state = sampleTrack(track, seconds, mid);
        if (dot(state.r, state.v) < 0) lo = mid; else hi = mid;
      }
      smallest = Math.min(smallest, norm(sampleTrack(track, seconds, (lo + hi) / 2).r));
    }
  }
  return smallest - R_EARTH;
}
