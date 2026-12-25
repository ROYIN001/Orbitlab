import { flightMath as Math } from '../astro/base/flight-math';
/**
 * Minimal 3-vector helpers on plain objects. Kept free of Three.js so the
 * physics can run in Node (tests, autotune workers) without a DOM.
 */
export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export const v3 = (x = 0, y = 0, z = 0): Vec3 => ({ x, y, z });
export const clone = (a: Vec3): Vec3 => ({ x: a.x, y: a.y, z: a.z });
export const add = (a: Vec3, b: Vec3): Vec3 => ({ x: a.x + b.x, y: a.y + b.y, z: a.z + b.z });
export const sub = (a: Vec3, b: Vec3): Vec3 => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z });
export const scale = (a: Vec3, s: number): Vec3 => ({ x: a.x * s, y: a.y * s, z: a.z * s });
export const dot = (a: Vec3, b: Vec3): number => a.x * b.x + a.y * b.y + a.z * b.z;
export const cross = (a: Vec3, b: Vec3): Vec3 => ({
  x: a.y * b.z - a.z * b.y,
  y: a.z * b.x - a.x * b.z,
  z: a.x * b.y - a.y * b.x,
});
export const norm = (a: Vec3): number => Math.sqrt(a.x * a.x + a.y * a.y + a.z * a.z);
export const norm2 = (a: Vec3): number => a.x * a.x + a.y * a.y + a.z * a.z;
export const normalize = (a: Vec3): Vec3 => {
  const n = norm(a);
  return n > 0 ? scale(a, 1 / n) : v3(0, 0, 0);
};
/** a + b*s */
export const addScaled = (a: Vec3, b: Vec3, s: number): Vec3 => ({
  x: a.x + b.x * s,
  y: a.y + b.y * s,
  z: a.z + b.z * s,
});
export const dist = (a: Vec3, b: Vec3): number => norm(sub(a, b));
export const negate = (a: Vec3): Vec3 => ({ x: -a.x, y: -a.y, z: -a.z });
export const lerp = (a: Vec3, b: Vec3, t: number): Vec3 => ({
  x: a.x + (b.x - a.x) * t,
  y: a.y + (b.y - a.y) * t,
  z: a.z + (b.z - a.z) * t,
});
/** x held to [lo, hi]: lo for x below it, hi above it (NaN stays NaN). */
export const clamp = (x: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, x));
/** Angle between two vectors, radians */
export const angleBetween = (a: Vec3, b: Vec3): number => {
  const d = dot(a, b) / (norm(a) * norm(b));
  return Math.acos(Math.max(-1, Math.min(1, d)));
};
/** Rotate vector v about unit axis k by angle theta (Rodrigues). */
export const rotateAxis = (v: Vec3, k: Vec3, theta: number): Vec3 => {
  const c = Math.cos(theta);
  const s = Math.sin(theta);
  const kxv = cross(k, v);
  const kdv = dot(k, v);
  return {
    x: v.x * c + kxv.x * s + k.x * kdv * (1 - c),
    y: v.y * c + kxv.y * s + k.y * kdv * (1 - c),
    z: v.z * c + kxv.z * s + k.z * kdv * (1 - c),
  };
};
/**
 * Slew unit vector `from` toward unit vector `to` by at most `maxAngle` radians.
 */
export const slerpLimited = (from: Vec3, to: Vec3, maxAngle: number): Vec3 => {
  const ang = angleBetween(from, to);
  if (ang <= maxAngle || ang < 1e-9) return normalize(to);
  let axis = cross(from, to);
  if (norm(axis) < 1e-12) {
    // anti-parallel: pick any perpendicular axis
    axis = Math.abs(from.x) < 0.9 ? cross(from, v3(1, 0, 0)) : cross(from, v3(0, 1, 0));
  }
  return normalize(rotateAxis(from, normalize(axis), maxAngle));
};
/**
 * The same with the elevation above the horizon and the heading turned side by side, `share` of the way at most: between two headings
 * far apart the shortest way, over which `slerpLimited` goes, climbs above both ends.
 */
export const turnLimited = (from: Vec3, to: Vec3, maxAngle: number, up: Vec3, share = 1): Vec3 => {
  const a = Math.asin(clamp(dot(from, up), -1, 1)), b = Math.asin(clamp(dot(to, up), -1, 1));
  const level = sub(from, scale(up, dot(from, up))), other = sub(to, scale(up, dot(to, up)));
  // near the vertical there is no heading to turn
  if (norm(level) < 0.1 || norm(other) < 0.1) return slerpLimited(from, to, Math.min(maxAngle, share * angleBetween(from, to)));
  const turn = Math.atan2(dot(cross(level, other), up), dot(level, other));
  const way = Math.hypot(b - a, turn * (a * b > 0 ? Math.cos(Math.min(Math.abs(a), Math.abs(b))) : 1));
  const part = way * share > maxAngle ? maxAngle / way : share;
  if (part >= 1) return normalize(to);
  const pitch = a + (b - a) * part;
  return normalize(add(scale(up, Math.sin(pitch)), scale(rotateAxis(normalize(level), up, turn * part), Math.cos(pitch))));
};
