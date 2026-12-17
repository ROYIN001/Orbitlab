/** OE-7: what the page and the worker share. Nothing here flies an orbit. */
import type { State } from '../astro/base/frames';

export const HOURS = [6, 24, 72, 168] as const;
export const intervalOf = (hours: number) => hours <= 6 ? 300 : hours <= 24 ? 600 : hours <= 72 ? 1800 : 3600;
/** Earth's GM of the field the arc is flown in (EGM2008), m³/s². */
export const GM = 3.986004415e14;

const J2 = 1.0826267e-3, RE = 6378136.3;

/**
 * A first covariance from what a person can type: three position sigmas (m) and how fast the along-track
 * one grows (m a day). The velocity block is the one the orbit's own motion makes, in axes held:
 * a set along the track is the same flight a little earlier or later (the state's own rate, with the central
 * term and J2), the radial sigma is an error of the eccentricity in both of its parts, so that it keeps its
 * size round the orbit (its second part takes twice its length along the track, as far as the typed along-track
 * sigma has room for), the growth is an independent error of the semi-major axis (3π of it a revolution),
 * and the cross-track swing keeps its size. 36 numbers, row-major.
 * Prototype: nothing checks it beyond the browser journey's figures.
 */
export function typedFirst(radial: number, along: number, cross: number, growthPerDay: number, at: State): number[] {
  const { r, v } = at;
  const R = Math.hypot(r.x, r.y, r.z), V = Math.hypot(v.x, v.y, v.z);
  const a = 1 / (2 / R - V * V / GM), n = Math.sqrt(GM / a ** 3);
  const k = 1.5 * J2 * GM * RE * RE / R ** 5, z2 = 5 * r.z * r.z / (R * R);
  const g = [-GM * r.x / R ** 3 - k * r.x * (1 - z2), -GM * r.y / R ** 3 - k * r.y * (1 - z2), -GM * r.z / R ** 3 - k * r.z * (3 - z2)];
  const er = [r.x / R, r.y / R, r.z / R];
  const h = [r.y * v.z - r.z * v.y, r.z * v.x - r.x * v.z, r.x * v.y - r.y * v.x], H = Math.hypot(h[0], h[1], h[2]);
  const ew = h.map(x => x / H);
  const es = [ew[1] * er[2] - ew[2] * er[1], ew[2] * er[0] - ew[0] * er[2], ew[0] * er[1] - ew[1] * er[0]];
  const dot = (p: number[], q: number[]) => p[0] * q[0] + p[1] * q[1] + p[2] * q[2];
  const vel = [v.x, v.y, v.z], vr = dot(vel, er), vs = dot(vel, es);
  const axis = growthPerDay / (3 * Math.PI * (86400 * n / (2 * Math.PI)));
  const second = Math.min(radial, along / 2), phase = Math.sqrt(Math.max(0, along * along - 4 * second * second));
  const energy = GM / (2 * a * a) * axis / V;
  // one second later along the flight, in the axes: position then velocity
  const flight = [vr / V, vs / V, 0, dot(g, er) / V, dot(g, es) / V, dot(g, ew) / V];
  // columns: eccentricity (two parts), along-track, cross-track, semi-major axis, cross-track rate
  const columns = [
    [radial, 0, 0, 0, dot(g, er) * radial / vs, 0],
    flight.map((x, i) => 2 * second * x + (i === 3 ? n * second : 0)),
    flight.map(x => phase * x),
    [0, 0, cross, 0, 0, 0],
    [0, 0, 0, energy * vr / V, energy * vs / V, 0],
    [0, 0, 0, 0, 0, n * cross],
  ];
  const m = [0, 1, 2, 3, 4, 5].map(i => columns.map(column => column[i]));
  const p = new Array<number>(36);
  for (let i = 0; i < 6; i++) for (let j = 0; j < 6; j++) p[6 * i + j] = m[i].reduce((sum, x, c) => sum + x * m[j][c], 0);
  return p;
}
